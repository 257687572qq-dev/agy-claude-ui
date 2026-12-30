// topbar-telemetry.js — Pure Claude Native Topbar Telemetry Strip
// Live tok/s + Context Window Progress Bar + All-Dates Token Total & 26-Week Daily Heatmap Popover
// Zero-jank adaptive polling (1.2s streaming / 12s idle / 0ms hidden) with render-key diffing.

function createTopbarTelemetry(registry, initialData) {
  let analyticsData = initialData || window.__agClaudeSkinData || null;
  let activePeriod = 'all';
  let popoverOpen = false;
  let liveState = null; // { convId, tps, e2eTps, ttft, stepOut, used, budget, pct, cacheHit, model, streaming }
  let lastConvId = '';
  let lastBarKey = '';
  let lastPopoverKey = '';
  let pollTimer = null;
  let scanInFlight = false;

  const strip = markPluginEl(document.createElement('div'));
  strip.id = 'ag-claude-topbar-metrics';
  strip.setAttribute('data-ag-live', '1');
  strip.innerHTML =
    '<div class="ag-tb-item ag-tb-speed" data-streaming="0">' +
      '<svg class="ag-tb-bolt" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9.2 1.8L3.6 9h4.1l-0.9 5.2L12.4 7H8.3l0.9-5.2z"/>' +
      '</svg>' +
      '<span class="ag-tb-speed-val">— tok/s</span>' +
    '</div>' +
    '<span class="ag-tb-sep ag-tb-ctx-sep"></span>' +
    '<div class="ag-tb-item ag-tb-ctx">' +
      '<div class="ag-tb-ctx-track"><div class="ag-tb-ctx-fill" data-sev="normal" style="width:0%"></div></div>' +
      '<span class="ag-tb-ctx-val">—</span>' +
    '</div>' +
    '<span class="ag-tb-sep"></span>' +
    '<button type="button" class="ag-tb-item ag-tb-usage-btn" aria-expanded="false">' +
      claudeSparkSvg('ag-tb-spark') +
      '<span class="ag-tb-total-val">—</span>' +
      '<svg class="ag-tb-caret" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M3 4.5L6 7.5L9 4.5"/>' +
      '</svg>' +
    '</button>';

  const speedEl = strip.querySelector('.ag-tb-speed');
  const speedValEl = strip.querySelector('.ag-tb-speed-val');
  const ctxSepEl = strip.querySelector('.ag-tb-ctx-sep');
  const ctxEl = strip.querySelector('.ag-tb-ctx');
  const ctxFillEl = strip.querySelector('.ag-tb-ctx-fill');
  const ctxValEl = strip.querySelector('.ag-tb-ctx-val');
  const usageBtn = strip.querySelector('.ag-tb-usage-btn');
  const totalValEl = strip.querySelector('.ag-tb-total-val');

  const popover = markPluginEl(document.createElement('div'));
  popover.id = 'ag-claude-heatmap-popover';
  popover.className = 'ag-hidden';
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', 'Token Usage & Daily Heatmap');
  document.body.appendChild(popover);

  function isEnabled() {
    if (!isSkinActive()) return false;
    const root = document.documentElement;
    return !(root && root.getAttribute('data-ag-topbar-metrics') === '0');
  }

  function getCurrentConvId() {
    const m = /\/c\/([0-9a-f-]+)/i.exec(location.pathname || '');
    return m ? m[1] : '';
  }

  function isGeneratingNow() {
    const cancel = document.querySelector('[data-testid="input-cancel-button"]');
    if (cancel && isElementVisible(cancel)) return true;
    const shimmer = document.querySelector('.animate-shimmer-text');
    return Boolean(shimmer && isElementVisible(shimmer));
  }

  function formatK(n) {
    const v = Math.max(0, Number(n) || 0);
    if (v >= 1e6) return (v / 1e6).toFixed(v >= 10e6 ? 1 : 2).replace(/\.0+$/, '') + 'M';
    if (v >= 1e3) return (v / 1e3).toFixed(v >= 100e3 ? 0 : 1).replace(/\.0$/, '') + 'K';
    return String(Math.round(v));
  }

  function severityForPct(pct) {
    const p = Number(pct) || 0;
    if (p >= 92) return 'critical';
    if (p >= 85) return 'warning';
    return 'normal';
  }

  function closePopover() {
    if (!popoverOpen) return;
    popoverOpen = false;
    popover.classList.add('ag-hidden');
    usageBtn.setAttribute('aria-expanded', 'false');
  }

  function positionPopover() {
    if (!popoverOpen || !usageBtn.isConnected) return;
    const r = usageBtn.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const pw = Math.min(496, vw - 24);
    const left = Math.max(12, Math.min(vw - pw - 12, r.right - pw));
    popover.style.top = Math.round(r.bottom + 8) + 'px';
    popover.style.left = Math.round(left) + 'px';
  }

  function formatModelDisplay(raw) {
    const s = String(raw || '').trim();
    if (!s || s === 'Unknown' || s === '—') return '—';
    let clean = s
      .replace(/^gemini-4-/i, 'Gemini ')
      .replace(/^gemini-/i, 'Gemini ')
      .replace(/^claude-/i, 'Claude ')
      .replace(/-(?:high|xhigh|medium|low|tiered)$/i, '')
      .replace(/-(?:high|xhigh|medium|low|tiered)\b/gi, '')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    clean = clean.replace(/\b([a-z])([a-z]*)/g, function (_, first, rest) {
      return first.toUpperCase() + rest;
    });
    return clean || '—';
  }

  function buildMonthMarkers(heatmap, isZh) {
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const labels = [];
    // Snap each month label to the exact week column containing day 01 of that month
    for (let col = 0; col < 26; col++) {
      for (let row = 0; row < 7; row++) {
        const cell = heatmap[col * 7 + row];
        if (!cell || !cell.date || cell.date === '—') continue;
        const parts = cell.date.split('-');
        const m = Number(parts[1]) - 1;
        const day = Number(parts[2]);
        if (day === 1 && Number.isFinite(m) && m >= 0 && m < 12) {
          labels.push({ col: col, text: isZh ? (m + 1) + '月' : monthsEn[m] });
          break;
        }
      }
    }
    // Add col 0 label only if there is >= 3 columns clearance before the first day-1 marker
    const firstCell = heatmap[0];
    if (firstCell && firstCell.date && firstCell.date !== '—') {
      const m0 = Number(firstCell.date.split('-')[1]) - 1;
      if (Number.isFinite(m0) && m0 >= 0 && m0 < 12 && (!labels.length || labels[0].col >= 3)) {
        labels.unshift({ col: 0, text: isZh ? (m0 + 1) + '月' : monthsEn[m0] });
      }
    }
    return labels;
  }

  function renderPopover(force) {
    if (!popoverOpen || registry.isDisposed()) return;
    if (!popover.isConnected && document.body) document.body.appendChild(popover);
    const dupPops = document.querySelectorAll('#ag-claude-heatmap-popover');
    for (let dp = 0; dp < dupPops.length; dp++) {
      if (dupPops[dp] !== popover) dupPops[dp].remove();
    }
    const isZh = detectLocale() === 'zh';
    const d = analyticsData || window.__agClaudeSkinData || {};
    const ds = d.dailySummary || {};
    const periods = d.periods || {};
    const p = periods[activePeriod] || periods.all || {};
    const allP = periods.all || {};

    const allTimeTotal = Math.max(0, Number(ds.allTimeTotalTokens || allP.totalTokens) || 0);
    const periodTotal = Math.max(0, Number(p.totalTokens) || 0);
    const todayTotal = Math.max(0, Number(ds.todayTokens) || 0);
    const todaySteps = Math.max(0, Number(ds.todaySteps) || 0);
    const activeDaysAll = Math.max(0, Number(ds.allTimeActiveDays || allP.activeDays) || 0);
    const cache = Math.max(0, Number(p.cacheReadTokens) || 0);
    const promptTotal = Math.max(0, (Number(p.inputTokens) || 0) + cache);
    const cacheRate = promptTotal > 0 ? ((cache / promptTotal) * 100).toFixed(1).replace(/\.0$/, '') + '%' : '0%';
    const topRec = Array.isArray(p.models) && p.models[0] ? p.models[0] : null;
    const topModel = formatModelDisplay(p.topModel);
    const topModelFull = p.topModel && p.topModel !== 'Unknown' ? p.topModel : topModel;
    const topModelSub = topRec && topRec.sharePct > 0
      ? (isZh ? '占比 ' + Math.round(topRec.sharePct) + '%' : Math.round(topRec.sharePct) + '% share')
      : (isZh ? '最高频' : 'Primary');

    const key = [activePeriod, isZh ? 'zh' : 'en', d.generatedAt || 0, allTimeTotal, todayTotal].join(':');
    if (!force && key === lastPopoverKey) {
      positionPopover();
      return;
    }
    lastPopoverKey = key;

    popover.innerHTML = '';

    // 1. Hero All-Dates Grand Total Banner + Period Pills
    const hero = document.createElement('div');
    hero.className = 'ag-hm-hero';

    const heroLeft = document.createElement('div');
    heroLeft.className = 'ag-hm-hero-left';
    const dateRange = ds.firstDate
      ? (isZh ? ds.firstDate + ' 至今 · ' + activeDaysAll + ' 活跃天' : 'Since ' + ds.firstDate + ' · ' + activeDaysAll + ' active days')
      : (isZh ? activeDaysAll + ' 活跃天' : activeDaysAll + ' active days');
    heroLeft.innerHTML =
      '<div class="ag-hm-hero-kicker">' +
        claudeSparkSvg('ag-hm-hero-spark') +
        '<span>' + (isZh ? '全部日期 Token 总计' : 'All-Time Total Tokens') + '</span>' +
      '</div>' +
      '<div class="ag-hm-hero-num-row">' +
        '<span class="ag-hm-hero-num">' + formatCompactTokens(allTimeTotal) + '</span>' +
        '<span class="ag-hm-hero-exact">' + Math.round(allTimeTotal).toLocaleString('en-US') + '</span>' +
      '</div>' +
      '<div class="ag-hm-hero-sub">' + dateRange + '</div>';
    hero.appendChild(heroLeft);

    const heroRight = document.createElement('div');
    heroRight.className = 'ag-hm-controls';
    const pills = document.createElement('div');
    pills.className = 'ag-hm-pills';
    const periodDefs = isZh
      ? [['all', '全部'], ['30d', '30天'], ['7d', '7天']]
      : [['all', 'All'], ['30d', '30d'], ['7d', '7d']];
    for (let i = 0; i < periodDefs.length; i++) {
      const pid = periodDefs[i][0];
      const lbl = periodDefs[i][1];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-hm-pill';
      btn.textContent = lbl;
      if (pid === activePeriod) btn.setAttribute('data-active', '1');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        activePeriod = pid;
        renderPopover(true);
      });
      pills.appendChild(btn);
    }
    heroRight.appendChild(pills);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ag-hm-close';
    closeBtn.textContent = 'Esc';
    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closePopover();
    });
    heroRight.appendChild(closeBtn);
    hero.appendChild(heroRight);
    popover.appendChild(hero);

    // 2. Compact 4-Card KPI Strip (reflects selected period + Today highlight)
    const kpis = isZh
      ? [
          [activePeriod === 'all' ? '今日用量' : (activePeriod === '30d' ? '近 30 天' : '近 7 天'),
            formatCompactTokens(activePeriod === 'all' ? todayTotal : periodTotal),
            activePeriod === 'all' ? (todaySteps + ' 步') : ((p.activeDays || 0) + ' 活跃天')],
          ['缓存命中', cacheRate, formatCompactTokens(cache) + ' 命中'],
          ['会话 / 步数', String(p.sessions || 0), formatK(p.messages || 0) + ' 步'],
          ['主力模型', topModel, topModelSub, topModelFull],
        ]
      : [
          [activePeriod === 'all' ? 'Today' : (activePeriod === '30d' ? 'Last 30d' : 'Last 7d'),
            formatCompactTokens(activePeriod === 'all' ? todayTotal : periodTotal),
            activePeriod === 'all' ? (todaySteps + ' steps') : ((p.activeDays || 0) + 'd active')],
          ['Cache Hit', cacheRate, formatCompactTokens(cache)],
          ['Sessions', String(p.sessions || 0), formatK(p.messages || 0) + ' steps'],
          ['Top Model', topModel, topModelSub, topModelFull],
        ];

    const grid4 = document.createElement('div');
    grid4.className = 'ag-hm-grid4';
    for (let k = 0; k < kpis.length; k++) {
      const card = document.createElement('div');
      card.className = 'ag-hm-stat';
      const tipTitle = String(kpis[k][3] || kpis[k][1]).replace(/"/g, '&quot;');
      card.innerHTML =
        '<div class="ag-hm-stat-label">' + kpis[k][0] + '</div>' +
        '<div class="ag-hm-stat-val" title="' + tipTitle + '">' + kpis[k][1] + '</div>' +
        '<div class="ag-hm-stat-sub">' + (kpis[k][2] || '—') + '</div>';
      grid4.appendChild(card);
    }
    popover.appendChild(grid4);

    // 3. Daily Usage Heatmap (26 Weeks x 7 Days with Month & Weekday labels + rich day hover breakdown)
    const hmData = Array.isArray(d.heatmap) && d.heatmap.length ? d.heatmap : [];
    const hmBox = document.createElement('div');
    hmBox.className = 'ag-hm-heatmap-box';

    const hmTop = document.createElement('div');
    hmTop.className = 'ag-hm-heatmap-top';
    const hmTitle = document.createElement('span');
    hmTitle.textContent = isZh ? '每日使用热力图 · 近 26 周' : 'Daily Token Heatmap · 26 Weeks';
    const legend = document.createElement('div');
    legend.className = 'ag-hm-legend';
    legend.innerHTML =
      '<span>' + (isZh ? '少' : 'Less') + '</span>' +
      '<span class="ag-hm-swatch" data-lv="0"></span>' +
      '<span class="ag-hm-swatch" data-lv="1"></span>' +
      '<span class="ag-hm-swatch" data-lv="2"></span>' +
      '<span class="ag-hm-swatch" data-lv="3"></span>' +
      '<span class="ag-hm-swatch" data-lv="4"></span>' +
      '<span>' + (isZh ? '多' : 'More') + '</span>';
    hmTop.appendChild(hmTitle);
    hmTop.appendChild(legend);
    hmBox.appendChild(hmTop);

    // Month axis row
    const monthLabels = buildMonthMarkers(hmData, isZh);
    if (monthLabels.length) {
      const monthRow = document.createElement('div');
      monthRow.className = 'ag-hm-months';
      for (let m = 0; m < monthLabels.length; m++) {
        const sp = document.createElement('span');
        sp.className = 'ag-hm-month-lbl';
        sp.style.gridColumnStart = String(monthLabels[m].col + 1);
        sp.textContent = monthLabels[m].text;
        monthRow.appendChild(sp);
      }
      hmBox.appendChild(monthRow);
    }

    const hmBody = document.createElement('div');
    hmBody.className = 'ag-hm-body';

    const wdCol = document.createElement('div');
    wdCol.className = 'ag-hm-weekdays';
    wdCol.innerHTML = isZh
      ? '<span></span><span>一</span><span></span><span>三</span><span></span><span>五</span><span></span>'
      : '<span></span><span>M</span><span></span><span>W</span><span></span><span>F</span><span></span>';
    hmBody.appendChild(wdCol);

    const cellsWrap = document.createElement('div');
    cellsWrap.className = 'ag-hm-cells';

    const foot = document.createElement('div');
    foot.className = 'ag-hm-foot';
    const peakText = ds.peakDay && ds.peakDay.tokens > 0
      ? (isZh
        ? '峰值日 ' + ds.peakDay.date + ' · ' + formatCompactTokens(ds.peakDay.tokens)
        : 'Peak ' + ds.peakDay.date + ' · ' + formatCompactTokens(ds.peakDay.tokens))
      : '';
    const bookText = isZh ? (p.bookZh && p.bookZh.text) : (p.bookEn && p.bookEn.text);
    const defaultFoot = peakText || bookText || (isZh ? '悬停任意方格查看当日用量' : 'Hover any day to inspect tokens');
    const footLeft = document.createElement('span');
    footLeft.className = 'ag-hm-foot-main';
    footLeft.textContent = defaultFoot;
    foot.appendChild(footLeft);

    for (let c = 0; c < hmData.length; c++) {
      const item = hmData[c];
      const cell = document.createElement('div');
      cell.className = 'ag-hm-cell';
      const lv = Math.max(0, Math.min(4, Number(item.level) || 0));
      if (lv > 0) cell.setAttribute('data-lv', String(lv));
      if (item.date && item.date === ds.todayDate) cell.setAttribute('data-today', '1');
      if (item.date && item.date !== '—') {
        const tokStr = formatCompactTokens(item.tokens || 0);
        const detail = item.tokens > 0
          ? (isZh
            ? item.date + ' · ' + tokStr + '（输入 ' + formatK(item.inputTokens || 0) + ' · 缓存 ' + formatK(item.cacheReadTokens || 0) + ' · 输出 ' + formatK(item.outputTokens || 0) + ' · ' + (item.steps || 0) + ' 步）'
            : item.date + ' · ' + tokStr + ' (in ' + formatK(item.inputTokens || 0) + ' · cache ' + formatK(item.cacheReadTokens || 0) + ' · out ' + formatK(item.outputTokens || 0) + ')')
          : (isZh ? item.date + ' · 无使用记录' : item.date + ' · 0 tokens');
        cell.title = detail;
        cell.addEventListener('mouseenter', function () {
          footLeft.textContent = detail;
        });
        cell.addEventListener('mouseleave', function () {
          footLeft.textContent = defaultFoot;
        });
      }
      cellsWrap.appendChild(cell);
    }

    hmBody.appendChild(cellsWrap);
    hmBox.appendChild(hmBody);
    hmBox.appendChild(foot);
    popover.appendChild(hmBox);

    positionPopover();
  }

  function renderStrip() {
    if (registry.isDisposed()) {
      if (strip.isConnected) strip.remove();
      closePopover();
      return;
    }
    const existingStrips = document.querySelectorAll('#ag-claude-topbar-metrics');
    for (let e = 0; e < existingStrips.length; e++) {
      if (existingStrips[e] !== strip) existingStrips[e].remove();
    }
    if (!isEnabled()) {
      if (strip.isConnected) strip.remove();
      closePopover();
      return;
    }

    const toolbar = document.querySelector('[data-testid="pane-titlebar-toolbar"]');
    const titlebar = toolbar && toolbar.parentElement;
    if (!toolbar || !titlebar || !isElementVisible(titlebar)) {
      if (strip.isConnected) strip.remove();
      closePopover();
      return;
    }
    const barW = titlebar.getBoundingClientRect().width;
    if (barW < 580) {
      if (strip.isConnected) strip.remove();
      closePopover();
      return;
    }

    const convId = getCurrentConvId();
    const streaming = isGeneratingNow();
    const d = analyticsData || window.__agClaudeSkinData || {};
    const allTotal = Math.max(
      0,
      Number((d.dailySummary && d.dailySummary.allTimeTotalTokens) || (d.periods && d.periods.all && d.periods.all.totalTokens)) || 0,
    );

    // Fallback context info from own local SQLite session snapshot if live API unavailable
    let used = liveState && liveState.convId === convId ? liveState.used : null;
    let budget = liveState && liveState.convId === convId ? liveState.budget : null;
    let pct = liveState && liveState.convId === convId ? liveState.pct : null;
    let cacheHit = liveState && liveState.convId === convId ? liveState.cacheHit : null;
    let model = liveState && liveState.convId === convId ? liveState.model : '';
    let tps = liveState && liveState.convId === convId ? liveState.tps : null;
    let e2eTps = liveState && liveState.convId === convId ? liveState.e2eTps : null;
    let ttft = liveState && liveState.convId === convId ? liveState.ttft : null;
    let stepOut = liveState && liveState.convId === convId ? liveState.stepOut : null;

    if (convId && (used === null || budget === null) && d.sessionsById && d.sessionsById[convId]) {
      const s = d.sessionsById[convId];
      used = Number(s.contextTokens) || 0;
      budget = Number(s.contextWindow) || 200000;
      pct = Number(s.contextPct) || (budget > 0 ? (used / budget) * 100 : 0);
      cacheHit = Number.isFinite(s.lastCacheHitRate) ? Math.round(s.lastCacheHitRate * 1000) / 10 : null;
      model = s.model || '';
    }

    const hasCtx = Boolean(convId && budget && budget > 0);
    const showSpeed = Boolean(convId || streaming || (Number.isFinite(tps) && tps > 0));
    const speedTxt = Number.isFinite(tps) && tps > 0
      ? (tps >= 100 ? Math.round(tps) : tps.toFixed(1)) + ' tok/s'
      : '— tok/s';
    const pctClamped = hasCtx ? Math.max(0, Math.min(100, Number(pct) || 0)) : 0;
    const ctxTxt = hasCtx
      ? formatK(used) + '/' + formatK(budget) + ' · ' + (pctClamped >= 10 ? Math.round(pctClamped) : pctClamped.toFixed(1).replace(/\.0$/, '')) + '%'
      : '';
    const totalTxt = allTotal > 0 ? formatCompactTokens(allTotal) : '—';
    const compactMode = barW < 840 ? '1' : '0';
    const usageSolo = !showSpeed && !hasCtx ? '1' : '0';

    const renderKey = [streaming ? 1 : 0, showSpeed ? 1 : 0, speedTxt, hasCtx ? 1 : 0, ctxTxt, totalTxt, compactMode, usageSolo].join('|');
    if (renderKey !== lastBarKey) {
      lastBarKey = renderKey;
      strip.setAttribute('data-compact', compactMode);
      speedEl.style.display = showSpeed ? '' : 'none';
      speedEl.setAttribute('data-streaming', streaming ? '1' : '0');
      speedValEl.textContent = speedTxt;
      usageBtn.setAttribute('data-solo', usageSolo);

      const isZh = detectLocale() === 'zh';
      const speedTips = [];
      if (Number.isFinite(tps) && tps > 0) speedTips.push((isZh ? '流式输出 ' : 'Stream ') + tps.toFixed(1) + ' tok/s');
      if (Number.isFinite(e2eTps) && e2eTps > 0) speedTips.push((isZh ? '端到端 ' : 'E2E ') + e2eTps.toFixed(1) + ' tok/s');
      if (Number.isFinite(ttft) && ttft > 0) speedTips.push('TTFT ' + ttft.toFixed(1) + 's');
      if (Number.isFinite(stepOut) && stepOut > 0) speedTips.push((isZh ? '输出 ' : 'Out ') + stepOut + ' tok');
      speedEl.title = speedTips.length ? speedTips.join(' · ') : (isZh ? '实时生成速度 (tok/s)' : 'Live generation speed');

      ctxSepEl.style.display = hasCtx ? '' : 'none';
      ctxEl.style.display = hasCtx ? '' : 'none';
      if (hasCtx) {
        ctxFillEl.style.width = pctClamped.toFixed(1) + '%';
        ctxFillEl.setAttribute('data-sev', severityForPct(pctClamped));
        ctxValEl.textContent = ctxTxt;
        const ctxTips = [
          (isZh ? '上下文 ' : 'Context ') + Math.round(used).toLocaleString('en-US') + ' / ' + Math.round(budget).toLocaleString('en-US') + ' (' + pctClamped.toFixed(1) + '%)',
        ];
        if (Number.isFinite(cacheHit)) ctxTips.push((isZh ? '缓存命中 ' : 'Cache ') + cacheHit + '%');
        if (model) ctxTips.push(model);
        ctxEl.title = ctxTips.join(' · ');
      }

      totalValEl.textContent = totalTxt;
      usageBtn.title = isZh
        ? '全部日期总计 ' + Math.round(allTotal).toLocaleString('en-US') + ' Token · 点击查看每日使用热力图'
        : 'All-time ' + Math.round(allTotal).toLocaleString('en-US') + ' tokens · Click for daily heatmap';
    }

    if (strip.parentElement !== titlebar || strip.nextElementSibling !== toolbar) {
      titlebar.insertBefore(strip, toolbar);
    }
    if (popoverOpen) positionPopover();
  }

  function pollLiveMetrics() {
    if (registry.isDisposed() || !isEnabled() || document.hidden) return;
    const convId = getCurrentConvId();
    const api = window.contextMeterAPI;
    if (!convId || !api || typeof api.scan !== 'function') {
      renderStrip();
      return;
    }
    if (scanInFlight) return;
    scanInFlight = true;

    Promise.resolve()
      .then(function () { return api.scan(convId); })
      .then(function (res) {
        scanInFlight = false;
        if (registry.isDisposed()) return;
        const latest = res && res.data && res.data.latest;
        if (!latest) return;
        const sp = latest.speed || {};
        const displayTps = Number(sp.displayTps || sp.streamingTps || sp.streamSpeed || sp.tps || 0);
        liveState = {
          convId: convId,
          tps: displayTps > 0 ? displayTps : null,
          e2eTps: Number(sp.tps) > 0 ? Number(sp.tps) : null,
          ttft: Number(sp.ttft) > 0 ? Number(sp.ttft) : null,
          stepOut: Number(sp.outputTokens || latest.output) || 0,
          used: Number(latest.used || latest.actual || 0),
          budget: Number(latest.budget || 0),
          pct: Number(latest.percent) || 0,
          cacheHit: Number.isFinite(Number(latest.cacheHitRate)) ? Number(latest.cacheHitRate) : null,
          model: String(latest.model || ''),
        };
        renderStrip();
      })
      .catch(function () {
        scanInFlight = false;
      });
  }

  function schedulePoll() {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    if (registry.isDisposed() || !isEnabled() || document.hidden) return;
    const delay = isGeneratingNow() ? 1200 : 12000;
    pollTimer = registry.setTimeoutTracked(function () {
      pollTimer = null;
      if (registry.isDisposed()) return;
      pollLiveMetrics();
      schedulePoll();
    }, delay);
  }

  usageBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (registry.isDisposed()) return;
    popoverOpen = !popoverOpen;
    usageBtn.setAttribute('aria-expanded', popoverOpen ? 'true' : 'false');
    if (popoverOpen) {
      if (!popover.isConnected && document.body) document.body.appendChild(popover);
      popover.classList.remove('ag-hidden');
      renderPopover(true);
    } else {
      popover.classList.add('ag-hidden');
    }
  });

  registry.addListener(document, 'click', function (e) {
    if (!popoverOpen) return;
    if (popover.contains(e.target) || usageBtn.contains(e.target)) return;
    closePopover();
  });

  registry.addListener(document, 'keydown', function (e) {
    if (e.key === 'Escape' && popoverOpen) closePopover();
  });

  registry.addListener(window, 'resize', function () {
    renderStrip();
    if (popoverOpen) positionPopover();
  });

  registry.onCleanup(function () {
    if (pollTimer) clearTimeout(pollTimer);
    strip.removeAttribute('data-ag-live');
    strip.remove();
    popover.remove();
  });

  function sync() {
    if (registry.isDisposed()) return;
    const convId = getCurrentConvId();
    const convChanged = convId !== lastConvId;
    lastConvId = convId;
    renderStrip();
    if (convChanged || !liveState) {
      pollLiveMetrics();
    }
    schedulePoll();
  }

  function setData(nextData) {
    if (registry.isDisposed()) return;
    analyticsData = nextData;
    renderStrip();
    if (popoverOpen) renderPopover(true);
  }

  sync();

  return { sync: sync, setData: setData };
}

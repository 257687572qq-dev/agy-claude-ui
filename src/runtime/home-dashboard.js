// home-dashboard.js — Pure Claude 12-Point Spark Greeting + Compact Usage Capsule
// + Esc-Closable 6-Grid & 26-Week Token Activity Heatmap Popover

function createHomeDashboard(registry, initialData) {
  function emptyAnalytics() {
    const emptyPeriod = {
      sessions: 0,
      messages: 0,
      totalTokens: 0,
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      activeDays: 0,
      topModel: '—',
      models: [],
      bookZh: { text: '你的 Token 用量相当于 0.00 本《时间机器》' },
      bookEn: { text: 'Your tokens equal 0.00× The Time Machine' },
    };
    const heatmap = [];
    for (let col = 0; col < 26; col++) {
      for (let row = 0; row < 7; row++) {
        heatmap.push({ date: '—', col: col, row: row, tokens: 0, level: 0 });
      }
    }
    return {
      periods: { all: emptyPeriod, '30d': emptyPeriod, '7d': emptyPeriod },
      heatmap: heatmap,
    };
  }

  let data = initialData || window.__agClaudeSkinData || emptyAnalytics();
  let activePeriod = 'all';
  let popoverOpen = false;
  let greetingHostEl = null;
  let greetingWrapEl = null;
  let lastGreetingKey = '';
  let lastPanelKey = '';
  let hoverHintText = '';

  const capsule = markPluginEl(document.createElement('button'));
  capsule.id = 'ag-claude-home-capsule';
  capsule.type = 'button';
  capsule.className = 'ag-hidden';
  capsule.setAttribute('aria-expanded', 'false');
  document.body.appendChild(capsule);

  const panel = markPluginEl(document.createElement('div'));
  panel.id = 'ag-claude-home-panel';
  panel.className = 'ag-hidden';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Token Usage Analytics');
  document.body.appendChild(panel);

  registry.onCleanup(function () {
    clearGreeting();
    capsule.remove();
    panel.remove();
  });

  function pickClaudeGreeting(now, firstName, isZh) {
    const h = now.getHours();
    const name = String(firstName || '').trim();
    if (isZh) {
      const base = h < 5 ? '夜深了' : h < 9 ? '早安' : h < 12 ? '上午好' : h < 18 ? '下午好' : '晚上好';
      return name ? base + '，' + name : base;
    }
    const baseEn = h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    return name ? baseEn + ', ' + name : baseEn;
  }

  function readNativeGreetingText(el) {
    if (!el) return '';
    let out = '';
    for (let i = 0; i < el.childNodes.length; i++) {
      const n = el.childNodes[i];
      if (n.nodeType === 1 && n.classList && n.classList.contains('ag-claude-greeting-wrap')) continue;
      if (n.textContent) out += ' ' + n.textContent;
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function clearHomeStage() {
    const attrs = ['data-ag-home-stage', 'data-ag-home-hero', 'data-ag-home-composer-wrap', 'data-ag-home-composer-card'];
    for (let i = 0; i < attrs.length; i++) {
      const nodes = document.querySelectorAll('[' + attrs[i] + ']');
      for (let j = 0; j < nodes.length; j++) nodes[j].removeAttribute(attrs[i]);
    }
  }

  function syncHomeStage(greetingEl, composerEl) {
    if (!greetingEl || !composerEl) {
      clearHomeStage();
      return;
    }
    const gAnc = new Set();
    let cur = greetingEl;
    while (cur && cur !== document.body) {
      gAnc.add(cur);
      cur = cur.parentElement;
    }
    let lca = null;
    cur = composerEl;
    while (cur && cur !== document.body) {
      if (gAnc.has(cur)) {
        lca = cur;
        break;
      }
      cur = cur.parentElement;
    }
    if (!lca) {
      clearHomeStage();
      return;
    }

    if (lca.getAttribute('data-ag-home-stage') !== '1') {
      clearHomeStage();
      lca.setAttribute('data-ag-home-stage', '1');
    }

    // Collapse intermediate flex-grow/full-height wrappers above greeting so greeting + composer unite at optical center
    cur = greetingEl;
    while (cur && cur !== lca) {
      if (cur.getAttribute('data-ag-home-hero') !== '1') {
        cur.setAttribute('data-ag-home-hero', '1');
      }
      cur = cur.parentElement;
    }

    // Mark composer's direct child under lca and the composer card itself
    let compWrap = composerEl;
    while (compWrap && compWrap.parentElement && compWrap.parentElement !== lca) {
      compWrap = compWrap.parentElement;
    }
    if (compWrap && compWrap !== lca && compWrap.getAttribute('data-ag-home-composer-wrap') !== '1') {
      compWrap.setAttribute('data-ag-home-composer-wrap', '1');
    }
    if (composerEl.getAttribute('data-ag-home-composer-card') !== '1') {
      composerEl.setAttribute('data-ag-home-composer-card', '1');
    }
  }

  function clearGreeting() {
    clearHomeStage();
    if (greetingWrapEl) {
      greetingWrapEl.remove();
      greetingWrapEl = null;
    }
    if (greetingHostEl) {
      greetingHostEl.removeAttribute('data-ag-claude-greeting');
      greetingHostEl = null;
    }
    lastGreetingKey = '';
  }

  function syncGreeting(greetingEl) {
    const isZh = detectLocale() === 'zh';
    const nativeTxt = readNativeGreetingText(greetingEl);
    const firstName = getAntigravityUserFirstName(nativeTxt);
    const now = new Date();
    const key = [isZh ? 'zh' : 'en', firstName, now.getHours()].join(':');

    if (greetingHostEl !== greetingEl) {
      clearGreeting();
      greetingHostEl = greetingEl;
    }
    if (!greetingWrapEl || !greetingWrapEl.isConnected) {
      greetingWrapEl = markPluginEl(document.createElement('span'));
      greetingWrapEl.className = 'ag-claude-greeting-wrap';
      greetingEl.appendChild(greetingWrapEl);
    }
    greetingEl.setAttribute('data-ag-claude-greeting', '1');

    if (key !== lastGreetingKey) {
      lastGreetingKey = key;
      const text = pickClaudeGreeting(now, firstName, isZh);
      greetingWrapEl.innerHTML =
        claudeSparkSvg('ag-claude-spark-icon') +
        '<span class="ag-claude-greeting-text"></span>';
      const textEl = greetingWrapEl.querySelector('.ag-claude-greeting-text');
      const commaIdx = text.indexOf('，');
      if (isZh && commaIdx > 0 && commaIdx < text.length - 1) {
        textEl.textContent = '';
        textEl.appendChild(document.createTextNode(text.slice(0, commaIdx)));
        const commaSpan = document.createElement('span');
        commaSpan.className = 'ag-greeting-comma';
        commaSpan.textContent = '，';
        textEl.appendChild(commaSpan);
        textEl.appendChild(document.createTextNode(text.slice(commaIdx + 1)));
      } else {
        textEl.textContent = text;
      }
    }
  }

  function getHomeMode() {
    return document.documentElement.getAttribute('data-ag-home-mode') || 'capsule';
  }

  function renderCapsuleText() {
    const isZh = detectLocale() === 'zh';
    const p = (data && data.periods && data.periods.all) || emptyAnalytics().periods.all;
    const tok = formatCompactTokens(p.totalTokens || 0);
    const sess = Number(p.sessions) || 0;
    const msgs = Number(p.messages) || 0;
    const days = Number(p.activeDays) || 0;

    const parts = isZh
      ? [sess + ' 会话', msgs + ' 消息', tok + ' Token', days + ' 活跃天']
      : [sess + ' sessions', msgs + ' msgs', tok + ' tokens', days + ' active days'];

    capsule.innerHTML =
      claudeSparkSvg('ag-cap-spark') +
      '<span>' + parts.join(' <span class="ag-cap-dot">·</span> ') + '</span>' +
      '<span class="ag-cap-caret">▲</span>';
    capsule.setAttribute('aria-expanded', popoverOpen ? 'true' : 'false');
  }

  function renderPanel(force) {
    const isZh = detectLocale() === 'zh';
    const mode = getHomeMode();
    const key = [activePeriod, isZh ? 'zh' : 'en', mode, data.generatedAt || 0, data.eventCount || 0].join(':');
    if (!force && key === lastPanelKey) return;
    lastPanelKey = key;

    const p = (data && data.periods && data.periods[activePeriod]) || emptyAnalytics().periods.all;
    const total = Math.max(0, Number(p.totalTokens) || 0);
    const cache = Math.max(0, Number(p.cacheReadTokens) || 0);
    const promptTotal = Math.max(0, (Number(p.inputTokens) || 0) + cache);
    const cacheRate = promptTotal > 0 ? Math.round((cache / promptTotal) * 100) + '%' : '0%';
    const topModel = (p.topModel && p.topModel !== 'Unknown' ? p.topModel : '—').replace(/^Gemini\s+/i, '');

    const periodLabels = isZh
      ? [['all', '全部'], ['30d', '30天'], ['7d', '7天']]
      : [['all', 'All'], ['30d', '30d'], ['7d', '7d']];

    const stats = isZh
      ? [
          ['总 Token', formatCompactTokens(total)],
          ['会话总数', String(p.sessions || 0)],
          ['交互步数', String(p.messages || 0)],
          ['缓存命中', cacheRate],
          ['活跃天数', (p.activeDays || 0) + ' 天'],
          ['主力模型', topModel],
        ]
      : [
          ['Total Tokens', formatCompactTokens(total)],
          ['Sessions', String(p.sessions || 0)],
          ['Messages', String(p.messages || 0)],
          ['Cache Hit', cacheRate],
          ['Active Days', (p.activeDays || 0) + 'd'],
          ['Top Model', topModel],
        ];

    panel.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'ag-hm-header';
    const title = document.createElement('div');
    title.className = 'ag-hm-title';
    title.innerHTML = claudeSparkSvg('') + '<span>' + (isZh ? '用量统计与 26 周热力图' : 'Usage & 26-Week Activity') + '</span>';
    header.appendChild(title);

    const controls = document.createElement('div');
    controls.className = 'ag-hm-controls';
    const pills = document.createElement('div');
    pills.className = 'ag-hm-pills';
    for (let i = 0; i < periodLabels.length; i++) {
      const id = periodLabels[i][0];
      const lbl = periodLabels[i][1];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-hm-pill';
      btn.textContent = lbl;
      if (id === activePeriod) btn.setAttribute('data-active', '1');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        activePeriod = id;
        renderPanel(true);
      });
      pills.appendChild(btn);
    }
    controls.appendChild(pills);

    if (mode === 'capsule') {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'ag-hm-close';
      closeBtn.textContent = 'Esc';
      closeBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        popoverOpen = false;
        syncLayout();
      });
      controls.appendChild(closeBtn);
    }
    header.appendChild(controls);
    panel.appendChild(header);

    // 6-Grid Stats
    const grid = document.createElement('div');
    grid.className = 'ag-hm-grid6';
    for (let s = 0; s < stats.length; s++) {
      const card = document.createElement('div');
      card.className = 'ag-hm-stat';
      const l = document.createElement('div');
      l.className = 'ag-hm-stat-label';
      l.textContent = stats[s][0];
      const v = document.createElement('div');
      v.className = 'ag-hm-stat-val';
      v.textContent = stats[s][1];
      v.title = stats[s][1];
      card.appendChild(l);
      card.appendChild(v);
      grid.appendChild(card);
    }
    panel.appendChild(grid);

    // 26-Week Heatmap
    const hmBox = document.createElement('div');
    hmBox.className = 'ag-hm-heatmap-box';
    const hmTop = document.createElement('div');
    hmTop.className = 'ag-hm-heatmap-top';
    const hmTitle = document.createElement('span');
    hmTitle.textContent = isZh ? '近 26 周 Token 热力分布' : 'Last 26 Weeks Token Heatmap';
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

    const cellsWrap = document.createElement('div');
    cellsWrap.className = 'ag-hm-cells';
    const hmData = (data && Array.isArray(data.heatmap) && data.heatmap.length ? data.heatmap : emptyAnalytics().heatmap);

    const foot = document.createElement('div');
    foot.className = 'ag-hm-foot';
    const defaultFoot = isZh
      ? ((p.bookZh && p.bookZh.text) || '悬停热力格查看单日 Token 明细')
      : ((p.bookEn && p.bookEn.text) || 'Hover a cell to inspect daily tokens');
    const footLeft = document.createElement('span');
    footLeft.textContent = hoverHintText || defaultFoot;
    foot.appendChild(footLeft);

    for (let c = 0; c < hmData.length; c++) {
      const item = hmData[c];
      const cell = document.createElement('div');
      cell.className = 'ag-hm-cell';
      const lv = Math.max(0, Math.min(4, Number(item.level) || 0));
      if (lv > 0) cell.setAttribute('data-lv', String(lv));
      const label = item.date && item.date !== '—'
        ? item.date + ' · ' + formatCompactTokens(item.tokens || 0) + ' Token'
        : '';
      if (label) {
        cell.title = label;
        cell.addEventListener('mouseenter', function () {
          footLeft.textContent = label;
        });
        cell.addEventListener('mouseleave', function () {
          footLeft.textContent = defaultFoot;
        });
      }
      cellsWrap.appendChild(cell);
    }

    hmBox.appendChild(cellsWrap);
    hmBox.appendChild(foot);
    panel.appendChild(hmBox);
  }

  function hideAll() {
    capsule.classList.add('ag-hidden');
    panel.classList.add('ag-hidden');
  }

  function syncLayout() {
    if (!isSkinActive() || document.hidden) {
      if (!isSkinActive()) clearGreeting();
      hideAll();
      return;
    }

    const greeting = document.querySelector('[data-testid="home-greeting"]');
    if (!greeting || !isElementVisible(greeting)) {
      clearHomeStage();
      hideAll();
      return;
    }

    syncGreeting(greeting);
    const composer = findActiveComposer();
    if (composer && composer.el) {
      syncHomeStage(greeting, composer.el);
    }

    if (isModalOpen()) {
      hideAll();
      return;
    }

    const mode = getHomeMode();
    if (mode === 'minimal') {
      popoverOpen = false;
      hideAll();
      return;
    }

    if (!composer || !composer.rect) {
      hideAll();
      return;
    }

    if (mode === 'expanded') {
      capsule.classList.add('ag-hidden');
      renderPanel(false);
      panel.classList.remove('ag-hidden');
      const pw = Math.min(468, window.innerWidth - 32);
      const left = Math.round(composer.rect.left + (composer.rect.width - pw) / 2);
      const gRect = greeting.getBoundingClientRect();
      panel.style.width = pw + 'px';
      panel.style.left = Math.max(16, left) + 'px';
      panel.style.top = Math.round(gRect.bottom + 14) + 'px';
      return;
    }

    // Optional 'capsule' mode — positioned cleanly BELOW composer (never overlaps workspace bar above composer!)
    renderCapsuleText();
    capsule.classList.remove('ag-hidden');
    const capRect = capsule.getBoundingClientRect();
    const capW = capRect.width || 240;
    const capLeft = Math.round(composer.rect.left + (composer.rect.width - capW) / 2);
    const capTop = Math.round(composer.rect.bottom + 14);
    capsule.style.left = Math.max(16, capLeft) + 'px';
    capsule.style.top = Math.min(window.innerHeight - 36, capTop) + 'px';

    if (popoverOpen) {
      renderPanel(false);
      panel.classList.remove('ag-hidden');
      const pw = Math.min(468, window.innerWidth - 32);
      panel.style.width = pw + 'px';
      const pRect = panel.getBoundingClientRect();
      const ph = pRect.height || 265;
      const pLeft = Math.round(composer.rect.left + (composer.rect.width - pw) / 2);
      const pTop = Math.max(44, Math.round(capTop - ph - 10));
      panel.style.left = Math.max(16, pLeft) + 'px';
      panel.style.top = pTop + 'px';
    } else {
      panel.classList.add('ag-hidden');
    }
  }

  capsule.addEventListener('click', function (e) {
    e.stopPropagation();
    popoverOpen = !popoverOpen;
    if (popoverOpen) renderPanel(true);
    syncLayout();
  });

  registry.addListener(document, 'keydown', function (e) {
    if (e.key === 'Escape' && popoverOpen) {
      popoverOpen = false;
      syncLayout();
    }
  });

  registry.addListener(document, 'pointerdown', function (e) {
    if (!popoverOpen) return;
    const t = e.target;
    if (t && (panel.contains(t) || capsule.contains(t))) return;
    popoverOpen = false;
    syncLayout();
  });

  registry.addListener(window, 'resize', syncLayout);
  registry.setIntervalTracked(function () {
    // Fast O(1) idle skip when in minimal mode or inside an active conversation without home greeting
    if (getHomeMode() === 'minimal') return;
    if (!document.querySelector('[data-testid="home-greeting"]')) {
      hideAll();
      return;
    }
    syncLayout();
  }, 600);

  syncLayout();

  return {
    sync: syncLayout,
    setData: function (next) {
      if (!next || typeof next !== 'object') return;
      data = next;
      window.__agClaudeSkinData = next;
      lastPanelKey = '';
      renderCapsuleText();
      if (popoverOpen || getHomeMode() === 'expanded') renderPanel(true);
      syncLayout();
    },
  };
}

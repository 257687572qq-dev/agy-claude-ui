// sidebar-quota.js — Native 360px Context/Quota Popover Enhancer
// + Quiet Bottom-Left Sidebar 5h / 7d Live Gemini & Claude Quota Progress Bars

function createSidebarQuota(registry) {
  let cachedDomGroups = null;
  let lastSidebarHtml = '';

  const sidebarCard = markPluginEl(document.createElement('div'));
  sidebarCard.id = 'ag-claude-sidebar-quota';

  const brandBar = markPluginEl(document.createElement('div'));
  brandBar.id = 'ag-claude-brand-bar';
  brandBar.innerHTML =
    claudeSparkSvg('ag-brand-spark') +
    '<span class="ag-brand-word">Claude</span>';

  function restoreHiddenLogo() {
    const branded = document.querySelectorAll('[data-ag-claude-brand="1"]');
    for (let i = 0; i < branded.length; i++) branded[i].removeAttribute('data-ag-claude-brand');
    const hidden = document.querySelectorAll('[data-ag-brand-hidden="1"]');
    for (let i = 0; i < hidden.length; i++) hidden[i].removeAttribute('data-ag-brand-hidden');
  }

  function syncBrandHeader() {
    if (!isSkinActive()) {
      if (brandBar.isConnected) brandBar.remove();
      restoreHiddenLogo();
      return;
    }

    // Replace the stock Antigravity 'A' SVG directly inside [data-testid="app-logo-menu-trigger"]
    // keeping its dropdown chevron and native app menu click 100% functional
    const logoBtn = document.querySelector('[data-testid="app-logo-menu-trigger"]');
    if (logoBtn && isElementVisible(logoBtn)) {
      logoBtn.setAttribute('data-ag-claude-brand', '1');
      if (brandBar.parentElement !== logoBtn || logoBtn.firstElementChild !== brandBar) {
        logoBtn.insertBefore(brandBar, logoBtn.firstElementChild);
      }
      return;
    }

    // Fallback: top of sidebar navigation
    const navItems = document.querySelector('[data-testid="sidebar-navigation-items"]');
    const navWrap = navItems && navItems.parentElement;
    if (!navWrap || !isElementVisible(navWrap) || navWrap.getBoundingClientRect().width < 160) {
      if (brandBar.isConnected) brandBar.remove();
      return;
    }
    if (brandBar.parentElement !== navWrap || navWrap.firstElementChild !== brandBar) {
      navWrap.insertBefore(brandBar, navWrap.firstElementChild);
    }
  }

  registry.onCleanup(function () {
    sidebarCard.remove();
    brandBar.remove();
    restoreHiddenLogo();
    const btn = document.querySelector('[data-testid="context-usage-indicator"]');
    if (btn) btn.removeAttribute('data-ag-ctx-severity');
    const rows = document.querySelectorAll('[data-ag-quota-row="1"]');
    for (let i = 0; i < rows.length; i++) {
      rows[i].removeAttribute('data-ag-quota-row');
      rows[i].removeAttribute('data-ag-quota-severity');
      rows[i].style.removeProperty('--ag-quota-used');
    }
  });

  function severityForUsed(usedPct) {
    const p = Number(usedPct) || 0;
    if (p >= 90) return 'critical';
    if (p >= 75) return 'warning';
    return 'normal';
  }

  function parsePercentFromCircle(circle) {
    if (!circle) return null;
    const da = Number(circle.getAttribute('stroke-dasharray'));
    const dOff = Number(circle.getAttribute('stroke-dashoffset'));
    if (!Number.isFinite(da) || da <= 0 || !Number.isFinite(dOff)) return null;
    const usedRatio = Math.max(0, Math.min(1, dOff / da));
    return Math.round(usedRatio * 1000) / 10;
  }

  function parseUsedFromLeftText(text) {
    const s = String(text || '');
    const mLeft = /(\d+(?:\.\d+)?)\s*%\s*(?:left|剩余)/i.exec(s);
    if (mLeft) return Math.round((100 - Math.max(0, Math.min(100, Number(mLeft[1])))) * 10) / 10;
    const mUsed = /(\d+(?:\.\d+)?)\s*%\s*(?:used|已用)/i.exec(s);
    if (mUsed) return Math.max(0, Math.min(100, Number(mUsed[1])));
    return null;
  }

  function syncNativeTriggerAndPopover() {
    const btn = document.querySelector('[data-testid="context-usage-indicator"]');
    if (btn && isSkinActive()) {
      const label = btn.getAttribute('aria-label') || '';
      const m = /(\d+(?:\.\d+)?)\s*%/i.exec(label);
      if (m) {
        btn.setAttribute('data-ag-ctx-severity', severityForUsed(Number(m[1])));
      }
    }

    const panels = document.querySelectorAll('[data-testid="model-quota-panel"]');
    for (let p = 0; p < panels.length; p++) {
      const groups = panels[p].querySelectorAll('[role="group"]');
      const parsedSnapshot = [];
      for (let g = 0; g < groups.length; g++) {
        const grp = groups[g];
        const titleEl = grp.querySelector('[role="presentation"]');
        const gTitle = titleEl ? titleEl.textContent.trim() : '';
        const rows = grp.querySelectorAll(':scope > div.grid');
        const rowItems = [];
        for (let r = 0; r < rows.length; r++) {
          const row = rows[r];
          if (!isSkinActive()) continue;
          const circle = row.querySelector('[data-testid="quota-progress-circle"]');
          let usedPct = parsePercentFromCircle(circle);
          if (usedPct === null) usedPct = parseUsedFromLeftText(row.textContent);
          if (usedPct === null) usedPct = 0;
          const sev = severityForUsed(usedPct);
          row.setAttribute('data-ag-quota-row', '1');
          row.setAttribute('data-ag-quota-severity', sev);
          row.style.setProperty('--ag-quota-used', usedPct.toFixed(1).replace(/\.0$/, '') + '%');

          const spans = row.querySelectorAll(':scope > span');
          const winLabel = spans[0] ? spans[0].textContent.trim() : '';
          const resetLabel = spans[2] ? spans[2].textContent.trim() : '';
          rowItems.push({
            win: /5|hour|小时/i.test(winLabel) ? '5h' : '7d',
            leftPct: Math.max(0, Math.min(100, Math.round(100 - usedPct))),
            usedPct: usedPct,
            reset: resetLabel,
          });
        }
        if (rowItems.length) {
          parsedSnapshot.push({ title: gTitle, rows: rowItems });
        }
      }
      if (parsedSnapshot.length) cachedDomGroups = parsedSnapshot;
    }
  }

  function formatResetTime(tsMs, isZh) {
    if (!tsMs || !Number.isFinite(Number(tsMs))) return '';
    const diff = Number(tsMs) - Date.now();
    if (diff <= 0) return '';
    const mins = Math.ceil(diff / 60000);
    if (mins < 24 * 60) {
      const h = Math.floor(mins / 60);
      const m = String(mins % 60).padStart(2, '0');
      return isZh ? h + ':' + m + ' 后重置' : 'resets in ' + h + 'h ' + m + 'm';
    }
    const d = new Date(Number(tsMs));
    const daysZh = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return isZh
      ? daysZh[d.getDay()] + ' ' + hh + ':' + mm + ' 重置'
      : daysEn[d.getDay()] + ' ' + hh + ':' + mm;
  }

  function extractQuotasFromRedux(isZh) {
    try {
      const store = findAntigravityReduxStore();
      if (!store || typeof store.getState !== 'function') return null;
      const st = store.getState();
      const queries = st && st.modelQuotaApi && st.modelQuotaApi.queries;
      if (!queries || typeof queries !== 'object') return null;

      const buckets = [];
      const visit = function (obj, depth) {
        if (!obj || typeof obj !== 'object' || depth > 5) return;
        if (Array.isArray(obj)) {
          for (let i = 0; i < obj.length; i++) visit(obj[i], depth + 1);
          return;
        }
        const hasFrac =
          typeof obj.remainingFraction === 'number' ||
          typeof obj.remainingPercentage === 'number' ||
          typeof obj.usedPercentage === 'number' ||
          typeof obj.remainingPct === 'number';
        if (hasFrac) {
          let leftPct = 100;
          if (typeof obj.remainingFraction === 'number') leftPct = Math.round(obj.remainingFraction * 100);
          else if (typeof obj.remainingPercentage === 'number') leftPct = Math.round(obj.remainingPercentage);
          else if (typeof obj.remainingPct === 'number') leftPct = Math.round(obj.remainingPct);
          else if (typeof obj.usedPercentage === 'number') leftPct = Math.round(100 - obj.usedPercentage);
          leftPct = Math.max(0, Math.min(100, leftPct));

          const rawName = String(obj.label || obj.title || obj.modelFamily || obj.group || obj.id || obj.window || '');
          const rawReset = obj.resetTime || obj.resetsAt || obj.resetAt || obj.nextResetTime || '';
          const resetMs = typeof rawReset === 'number'
            ? (rawReset < 1e11 ? rawReset * 1000 : rawReset)
            : (rawReset ? Date.parse(String(rawReset)) : NaN);

          buckets.push({
            rawName: rawName,
            windowSec: Number(obj.windowSeconds || obj.durationSeconds || 0),
            leftPct: leftPct,
            usedPct: 100 - leftPct,
            reset: Number.isFinite(resetMs) ? formatResetTime(resetMs, isZh) : '',
          });
        }
        for (const k in obj) {
          if (k === 'originalArgs' || k === 'endpointName') continue;
          visit(obj[k], depth + 1);
        }
      };

      const qKeys = Object.keys(queries);
      for (let i = 0; i < qKeys.length; i++) {
        const q = queries[qKeys[i]];
        if (q && q.data) visit(q.data, 0);
      }
      if (!buckets.length) return null;

      const geminiRows = [];
      const claudeRows = [];
      for (let b = 0; b < buckets.length; b++) {
        const item = buckets[b];
        const is5h = item.windowSec === 18000 || /5\s*h|5-hour|five/i.test(item.rawName);
        const win = is5h ? '5h' : '7d';
        if (/claude|anthropic|third|gpt/i.test(item.rawName)) {
          if (!claudeRows.some(function (r) { return r.win === win; })) claudeRows.push({ win: win, leftPct: item.leftPct, usedPct: item.usedPct, reset: item.reset });
        } else {
          if (!geminiRows.some(function (r) { return r.win === win; })) geminiRows.push({ win: win, leftPct: item.leftPct, usedPct: item.usedPct, reset: item.reset });
        }
      }

      const out = [];
      if (geminiRows.length) out.push({ title: 'Gemini', rows: geminiRows });
      if (claudeRows.length) out.push({ title: 'Claude', rows: claudeRows });
      return out.length ? out : null;
    } catch {
      return null;
    }
  }

  function buildLocalFallbackGroups(isZh) {
    const d = window.__agClaudeSkinData;
    const ul = d && d.usageLimits;
    if (!ul || !ul.fiveHour || !ul.weeklyAll) return null;

    const fhLeft = Math.max(0, Math.min(100, Math.round(100 - (Number(ul.fiveHour.pct) || 0))));
    const wkLeft = Math.max(0, Math.min(100, Math.round(100 - (Number(ul.weeklyAll.pct) || 0))));
    return [
      {
        title: isZh ? '本机额度估算' : 'Local Quota Est.',
        rows: [
          {
            win: '5h',
            leftPct: fhLeft,
            usedPct: 100 - fhLeft,
            reset: formatResetTime(ul.fiveHour.resetsAtMs, isZh),
          },
          {
            win: '7d',
            leftPct: wkLeft,
            usedPct: 100 - wkLeft,
            reset: formatResetTime(ul.weeklyAll.resetsAtMs, isZh),
          },
        ],
      },
    ];
  }

  function findSidebarMountTarget() {
    const settingsBtn = document.querySelector('[data-testid="settings-button"]');
    if (settingsBtn && isElementVisible(settingsBtn)) {
      const footerRow = settingsBtn.parentElement;
      const sidebarShell = footerRow && footerRow.parentElement;
      if (sidebarShell && sidebarShell.getBoundingClientRect().width >= 175) {
        return { container: sidebarShell, before: footerRow };
      }
    }

    const sidebar =
      document.querySelector('[data-testid="sidebar"]') ||
      document.querySelector('[data-testid="conversation-list-sidebar"]') ||
      document.querySelector('.agy-sidebar') ||
      document.querySelector('aside');
    if (!sidebar || !isElementVisible(sidebar)) return null;
    const rect = sidebar.getBoundingClientRect();
    if (rect.width < 175) return null;

    const buttons = sidebar.querySelectorAll('button, a');
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      const txt = (b.textContent || '').trim();
      const aria = (b.getAttribute('aria-label') || '').trim();
      if (/^(?:Settings|设置)$/i.test(txt) || /^(?:Settings|设置)$/i.test(aria)) {
        const footerBox = b.parentElement;
        if (footerBox && sidebar.contains(footerBox)) {
          return { container: footerBox.parentElement || sidebar, before: footerBox };
        }
      }
    }
    return { container: sidebar, before: null };
  }

  function syncSidebarCard() {
    if (!isSidebarQuotaActive()) {
      if (sidebarCard.isConnected) sidebarCard.remove();
      return;
    }

    const mount = findSidebarMountTarget();
    if (!mount) {
      if (sidebarCard.isConnected) sidebarCard.remove();
      return;
    }

    const isZh = detectLocale() === 'zh';
    const groups = extractQuotasFromRedux(isZh) || cachedDomGroups || buildLocalFallbackGroups(isZh);
    if (!groups || !groups.length) {
      if (sidebarCard.isConnected) sidebarCard.remove();
      return;
    }

    let html = '';
    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      const cleanTitle = /claude/i.test(grp.title) ? 'Claude' : (/gemini/i.test(grp.title) ? 'Gemini' : grp.title);
      html +=
        '<div class="ag-sq-group">' +
        '<div class="ag-sq-head"><span class="ag-sq-name"><span class="ag-sq-dot"></span>' +
        cleanTitle +
        '</span>' +
        (g === 0 ? '<span class="ag-sq-badge">5h / 7d</span>' : '') +
        '</div>';

      for (let r = 0; r < grp.rows.length; r++) {
        const row = grp.rows[r];
        const sev = severityForUsed(row.usedPct);
        html +=
          '<div class="ag-sq-row">' +
          '<span class="ag-sq-win">' + row.win + '</span>' +
          '<div class="ag-sq-track"><div class="ag-sq-fill" data-sev="' + sev + '" style="width:' + row.leftPct + '%"></div></div>' +
          '<span class="ag-sq-pct">' + row.leftPct + '%</span>' +
          '</div>';
        if (row.reset) {
          html += '<div class="ag-sq-reset">' + row.reset + '</div>';
        }
      }
      html += '</div>';
    }

    if (html !== lastSidebarHtml) {
      lastSidebarHtml = html;
      sidebarCard.innerHTML = html;
    }

    if (mount.before && mount.before.parentElement === mount.container) {
      if (sidebarCard.nextElementSibling !== mount.before) {
        mount.container.insertBefore(sidebarCard, mount.before);
      }
    } else if (sidebarCard.parentElement !== mount.container) {
      mount.container.appendChild(sidebarCard);
    }
  }

  function sync() {
    syncBrandHeader();
    syncNativeTriggerAndPopover();
    syncSidebarCard();
  }

  registry.setIntervalTracked(sync, 2500);
  sync();

  return {
    sync: sync,
    setData: function () {
      syncSidebarCard();
    },
  };
}

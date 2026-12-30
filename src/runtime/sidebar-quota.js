// sidebar-quota.js — Authentic Claude Brand Bar + Authoritative Live 5h / 7d Quota Bars
// Data priority: (1) Authoritative window.contextMeterAPI.getQuota() live pools -> (2) Native quota popover DOM cache.
// Zero fabricated local token estimates.

function createSidebarQuota(registry) {
  let liveApiGroups = null;
  let cachedDomGroups = null;
  let lastSidebarHtml = '';
  let lastFetchTs = 0;
  let fetchInFlight = false;

  const sidebarCard = markPluginEl(document.createElement('div'));
  sidebarCard.id = 'ag-claude-sidebar-quota';
  sidebarCard.setAttribute('data-ag-live', '1');
  sidebarCard.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.ag-sq-refresh')) {
      e.stopPropagation();
      fetchLiveQuota(true);
    }
  });

  const brandBar = markPluginEl(document.createElement('div'));
  brandBar.id = 'ag-claude-brand-bar';
  brandBar.innerHTML =
    claudeSparkSvg('ag-brand-spark') +
    claudeWordmarkSvg('ag-brand-word-svg');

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

    const logoBtn = document.querySelector('[data-testid="app-logo-menu-trigger"]');
    if (logoBtn && isElementVisible(logoBtn)) {
      logoBtn.setAttribute('data-ag-claude-brand', '1');
      if (brandBar.parentElement !== logoBtn || logoBtn.firstElementChild !== brandBar) {
        logoBtn.insertBefore(brandBar, logoBtn.firstElementChild);
      }
      return;
    }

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
    sidebarCard.removeAttribute('data-ag-live');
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

  function severityForRemaining(leftPct) {
    const p = Number(leftPct);
    if (!Number.isFinite(p)) return 'normal';
    if (p <= 5) return 'critical';
    if (p <= 15) return 'warning';
    return 'normal';
  }

  function severityForUsed(usedPct) {
    const p = Number(usedPct) || 0;
    if (p >= 90) return 'critical';
    if (p >= 75) return 'warning';
    return 'normal';
  }

  function formatResetLabel(resetAtMs, countdownText, resetTimeText, isZh) {
    const ms = Number(resetAtMs);
    if (Number.isFinite(ms) && ms > Date.now()) {
      const diffMin = Math.max(1, Math.ceil((ms - Date.now()) / 60000));
      if (diffMin < 60) {
        return isZh ? diffMin + ' 分钟后重置' : 'resets in ' + diffMin + 'm';
      }
      if (diffMin < 24 * 60) {
        const h = Math.floor(diffMin / 60);
        const m = diffMin % 60;
        if (isZh) return m > 0 ? h + ' 小时 ' + m + ' 分后重置' : h + ' 小时后重置';
        return m > 0 ? 'resets in ' + h + 'h ' + m + 'm' : 'resets in ' + h + 'h';
      }
      const d = Math.floor(diffMin / (24 * 60));
      const h = Math.floor((diffMin % (24 * 60)) / 60);
      if (isZh) return h > 0 ? d + ' 天 ' + h + ' 小时后重置' : d + ' 天后重置';
      return h > 0 ? 'resets in ' + d + 'd ' + h + 'h' : 'resets in ' + d + 'd';
    }
    if (countdownText) {
      return isZh ? String(countdownText).trim() + '后重置' : 'resets in ' + String(countdownText).trim();
    }
    if (resetTimeText) {
      return isZh ? String(resetTimeText).trim() + ' 重置' : 'resets ' + String(resetTimeText).trim();
    }
    return '';
  }

  function parsePercentFromCircle(circle) {
    if (!circle) return null;
    const da = Number(circle.getAttribute('stroke-dasharray'));
    const dOff = Number(circle.getAttribute('stroke-dashoffset'));
    if (!Number.isFinite(da) || da <= 0 || !Number.isFinite(dOff)) return null;
    return Math.round(Math.max(0, Math.min(1, dOff / da)) * 1000) / 10;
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
      if (m) btn.setAttribute('data-ag-ctx-severity', severityForUsed(Number(m[1])));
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
          const leftPct = Math.max(0, Math.min(100, Math.round(100 - usedPct)));
          row.setAttribute('data-ag-quota-row', '1');
          row.setAttribute('data-ag-quota-severity', severityForUsed(usedPct));
          row.style.setProperty('--ag-quota-used', usedPct.toFixed(1).replace(/\.0$/, '') + '%');

          const spans = row.querySelectorAll(':scope > span');
          const winLabel = spans[0] ? spans[0].textContent.trim() : '';
          const resetLabel = spans[2] ? spans[2].textContent.trim() : '';
          rowItems.push({
            win: /5|hour|小时/i.test(winLabel) ? '5h' : '7d',
            leftPct: leftPct,
            reset: resetLabel,
            resetFull: resetLabel,
          });
        }
        if (rowItems.length) {
          rowItems.sort(function (a, b) { return a.win === '5h' ? -1 : b.win === '5h' ? 1 : 0; });
          parsedSnapshot.push({ title: gTitle, rows: rowItems });
        }
      }
      if (parsedSnapshot.length) cachedDomGroups = parsedSnapshot;
    }
  }

  function parseApiPools(res) {
    const pools = res && res.data && res.data.snapshot && Array.isArray(res.data.snapshot.pools)
      ? res.data.snapshot.pools
      : null;
    if (!pools || !pools.length) return null;

    const isZh = detectLocale() === 'zh';
    const out = [];
    for (let i = 0; i < pools.length; i++) {
      const pool = pools[i];
      const key = String(pool.poolKey || pool.title || '');
      const title = /claude|3p|gpt|anthropic/i.test(key)
        ? 'Claude'
        : (/gemini/i.test(key) ? 'Gemini' : String(pool.title || 'Models'));
      const rawBuckets = Array.isArray(pool.buckets) ? pool.buckets : [];
      const rows = [];
      for (let b = 0; b < rawBuckets.length; b++) {
        const bk = rawBuckets[b];
        if (typeof bk.remainingFraction !== 'number' || !Number.isFinite(bk.remainingFraction)) continue;
        const win = bk.windowShort === '5h' || /5h|5小时/i.test(String(bk.windowKey || bk.bucketId || '')) ? '5h' : '7d';
        const leftPct = Math.max(0, Math.min(100, Math.round(bk.remainingFraction * 100)));
        rows.push({
          win: win,
          leftPct: leftPct,
          reset: formatResetLabel(bk.resetAtMs, bk.countdownText, bk.resetTimeText, isZh),
          resetFull: bk.resetTimeText ? (isZh ? bk.resetTimeText + ' 重置' : 'Resets ' + bk.resetTimeText) : '',
        });
      }
      if (rows.length) {
        rows.sort(function (a, b) { return a.win === '5h' ? -1 : b.win === '5h' ? 1 : 0; });
        out.push({ title: title, rows: rows });
      }
    }
    return out.length ? out : null;
  }

  function fetchLiveQuota(force) {
    if (registry.isDisposed() || !isSidebarQuotaActive()) return;
    if (!force && document.hidden) return;
    const api = window.contextMeterAPI;
    if (!api || typeof api.getQuota !== 'function') return;
    const now = Date.now();
    if (!force && (fetchInFlight || now - lastFetchTs < 42000)) return;

    fetchInFlight = true;
    lastFetchTs = now;
    Promise.resolve()
      .then(function () { return api.getQuota(); })
      .then(function (res) {
        fetchInFlight = false;
        if (registry.isDisposed()) return;
        const parsed = parseApiPools(res);
        if (parsed) {
          liveApiGroups = parsed;
          syncSidebarCard();
        }
      })
      .catch(function () {
        fetchInFlight = false;
      });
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
    if (sidebar.getBoundingClientRect().width < 175) return null;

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
    if (registry.isDisposed()) {
      if (sidebarCard.isConnected) sidebarCard.remove();
      return;
    }
    const existingCards = document.querySelectorAll('#ag-claude-sidebar-quota');
    for (let sc = 0; sc < existingCards.length; sc++) {
      if (existingCards[sc] !== sidebarCard) existingCards[sc].remove();
    }
    if (!isSidebarQuotaActive()) {
      if (sidebarCard.isConnected) sidebarCard.remove();
      return;
    }

    const mount = findSidebarMountTarget();
    if (!mount) {
      if (sidebarCard.isConnected) sidebarCard.remove();
      return;
    }

    const groups = liveApiGroups || cachedDomGroups;
    if (!groups || !groups.length) {
      if (sidebarCard.isConnected) sidebarCard.remove();
      return;
    }

    const isZh = detectLocale() === 'zh';
    const refreshSvg =
      '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M11.6 7a4.6 4.6 0 1 1-1.15-3.04"/>' +
        '<path d="M11.6 2.6v2.1H9.5"/>' +
      '</svg>';

    let html = '';
    for (let g = 0; g < groups.length; g++) {
      const grp = groups[g];
      const cleanTitle = /claude/i.test(grp.title) ? 'Claude' : (/gemini/i.test(grp.title) ? 'Gemini' : grp.title);
      html +=
        '<div class="ag-sq-group">' +
        '<div class="ag-sq-head">' +
          '<span class="ag-sq-name">' + cleanTitle + '</span>' +
          (g === 0
            ? '<button type="button" class="ag-sq-refresh" title="' + (isZh ? '刷新实时配额' : 'Refresh usage limits') + '" aria-label="' + (isZh ? '刷新实时配额' : 'Refresh usage limits') + '">' + refreshSvg + '</button>'
            : '') +
        '</div>';

      for (let r = 0; r < grp.rows.length; r++) {
        const row = grp.rows[r];
        const sev = severityForRemaining(row.leftPct);
        const winText = row.win === '5h'
          ? (isZh ? '5 小时' : 'Session')
          : (isZh ? '7 天' : 'Weekly');
        const tipAttr = row.resetFull ? ' title="' + row.resetFull.replace(/"/g, '&quot;') + '"' : '';
        const pctText = isZh ? '剩余 ' + row.leftPct + '%' : row.leftPct + '% left';
        html +=
          '<div class="ag-sq-item"' + tipAttr + '>' +
            '<div class="ag-sq-meta">' +
              '<span class="ag-sq-left">' +
                '<span class="ag-sq-win">' + winText + '</span>' +
                (row.reset ? '<span class="ag-sq-reset">' + row.reset + '</span>' : '') +
              '</span>' +
              '<span class="ag-sq-pct" data-sev="' + sev + '">' + pctText + '</span>' +
            '</div>' +
            '<div class="ag-sq-track"><div class="ag-sq-fill" data-sev="' + sev + '" style="width:' + row.leftPct + '%"></div></div>' +
          '</div>';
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
    if (registry.isDisposed()) return;
    syncBrandHeader();
    syncNativeTriggerAndPopover();
    fetchLiveQuota(false);
    syncSidebarCard();
  }

  registry.setIntervalTracked(function () {
    fetchLiveQuota(false);
    syncNativeTriggerAndPopover();
    syncSidebarCard();
  }, 15000);
  sync();

  return {
    sync: sync,
    setData: function () {
      syncSidebarCard();
    },
  };
}

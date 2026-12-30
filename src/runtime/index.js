// index.js — Idempotent Bootstrap for Pure Claude UI (agy-claude-ui)

(function bootstrapAgyClaudeUi() {
  if (window.__agClaudeSkin && typeof window.__agClaudeSkin.cleanup === 'function') {
    safeRun('prevCleanup', window.__agClaudeSkin.cleanup);
  }
  safeRun('cleanupStaleDom', cleanupStaleDom);

  const generation = (Number(window.__agSkinGeneration) || 0) + 1;
  window.__agSkinGeneration = generation;

  safeRun('pauseCompetingUiAddons', pauseCompetingUiAddons);
  const registry = createCleanupRegistry();
  syncThemeAttr();
  syncWindowHiddenAttr();

  const initialData = window.__agClaudeSkinData || null;
  const i18n = safeRun('createI18nRuntime', function () { return createI18nRuntime(registry); }) || null;
  const waitLoader = safeRun('createWaitLoader', function () { return createWaitLoader(registry); }) || null;
  const dashboard = safeRun('createHomeDashboard', function () { return createHomeDashboard(registry, initialData); }) || null;
  const sidebarQuota = safeRun('createSidebarQuota', function () { return createSidebarQuota(registry); }) || null;
  const clawd = safeRun('createClawdMascot', function () { return createClawdMascot(registry); }) || null;
  const settingsPanel = safeRun('createSettingsPanel', function () { return createSettingsPanel(registry); }) || null;

  function syncAll() {
    safeRun('pauseCompetingUiAddons', pauseCompetingUiAddons);
    syncThemeAttr();
    syncWindowHiddenAttr();
    if (i18n && i18n.sync) safeRun('i18n.sync', i18n.sync);
    if (waitLoader && waitLoader.sync) safeRun('waitLoader.sync', waitLoader.sync);
    if (dashboard && dashboard.sync) safeRun('dashboard.sync', dashboard.sync);
    if (sidebarQuota && sidebarQuota.sync) safeRun('sidebarQuota.sync', sidebarQuota.sync);
    if (clawd && clawd.sync) safeRun('clawd.sync', clawd.sync);
    if (settingsPanel && settingsPanel.sync) safeRun('settingsPanel.sync', settingsPanel.sync);
  }

  function setData(payload) {
    window.__agClaudeSkinData = payload;
    if (dashboard && dashboard.setData) safeRun('dashboard.setData', function () { dashboard.setData(payload); });
    if (sidebarQuota && sidebarQuota.setData) safeRun('sidebarQuota.setData', function () { sidebarQuota.setData(payload); });
  }

  function cleanup() {
    registry.runCleanup();
    cleanupStaleDom();
    if (window.__agClaudeSkin && window.__agClaudeSkin.cleanup === cleanup) {
      try { delete window.__agClaudeSkin; } catch { window.__agClaudeSkin = undefined; }
    }
  }

  window.__agClaudeSkin = {
    version: '1.0.0',
    generation: generation,
    sync: syncAll,
    setData: setData,
    cleanup: cleanup,
  };

  registry.addListener(document, 'visibilitychange', syncAll);
  registry.addListener(window, 'focus', syncAll);
  registry.addListener(window, 'blur', syncAll);

  let syncScheduled = false;
  function scheduleSync() {
    if (syncScheduled) return;
    syncScheduled = true;
    registry.setTimeoutTracked(function () {
      syncScheduled = false;
      syncAll();
    }, 60);
  }

  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(function (mutations) {
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        const target = m.target;
        if (target && target.nodeType === 1 && target.closest('[data-ag-plugin-ui="1"]')) {
          continue;
        }
        if (m.type === 'attributes' && target === document.documentElement && m.attributeName === 'data-ag-window-hidden') {
          continue;
        }
        scheduleSync();
        break;
      }
    });
    mo.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'class', 'style', 'data-ag-preset', 'data-ag-disabled', 'data-ag-theme',
        'data-ag-style', 'data-ag-home-mode', 'data-ag-sidebar-quota', 'data-ag-clawd',
        'data-theme', 'aria-modal',
      ],
    });
    registry.onCleanup(function () {
      mo.disconnect();
    });
  }
})();

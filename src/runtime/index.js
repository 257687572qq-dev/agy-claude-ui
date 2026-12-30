// index.js — Idempotent Bootstrap for Pure Claude UI (agy-claude-ui)

(function bootstrapAgyClaudeUi() {
  if (window.__agClaudeSkin && typeof window.__agClaudeSkin.cleanup === 'function') {
    safeRun('prevCleanup', window.__agClaudeSkin.cleanup);
  }
  safeRun('cleanupStaleDom', cleanupStaleDom);

  const generation = (Number(window.__agSkinGeneration) || 0) + 1;
  window.__agSkinGeneration = generation;

  safeRun('pauseCompetingUiAddons', function () { pauseCompetingUiAddons(true); });
  const registry = createCleanupRegistry();
  syncThemeAttr();
  syncWindowHiddenAttr();
  safeRun('syncNativeFrame0Theme', syncNativeFrame0Theme);

  const initialData = window.__agClaudeSkinData || null;
  const i18n = safeRun('createI18nRuntime', function () { return createI18nRuntime(registry); }) || null;
  const waitLoader = safeRun('createWaitLoader', function () { return createWaitLoader(registry); }) || null;
  const stepBilingual = safeRun('createStepBilingual', function () { return createStepBilingual(registry); }) || null;
  const dashboard = safeRun('createHomeDashboard', function () { return createHomeDashboard(registry, initialData); }) || null;
  const sidebarQuota = safeRun('createSidebarQuota', function () { return createSidebarQuota(registry); }) || null;
  const topbarTelemetry = safeRun('createTopbarTelemetry', function () { return createTopbarTelemetry(registry, initialData); }) || null;
  const clawd = safeRun('createClawdMascot', function () { return createClawdMascot(registry); }) || null;
  const settingsPanel = safeRun('createSettingsPanel', function () { return createSettingsPanel(registry); }) || null;

  function syncAll() {
    if (registry.isDisposed() || window.__agSkinGeneration !== generation) return;
    safeRun('pauseCompetingUiAddons', function () { pauseCompetingUiAddons(false); });
    syncThemeAttr();
    syncWindowHiddenAttr();
    safeRun('syncNativeFrame0Theme', syncNativeFrame0Theme);
    if (i18n && i18n.sync) safeRun('i18n.sync', i18n.sync);
    if (waitLoader && waitLoader.sync) safeRun('waitLoader.sync', waitLoader.sync);
    if (stepBilingual && stepBilingual.sync) safeRun('stepBilingual.sync', stepBilingual.sync);
    if (dashboard && dashboard.sync) safeRun('dashboard.sync', dashboard.sync);
    if (sidebarQuota && sidebarQuota.sync) safeRun('sidebarQuota.sync', sidebarQuota.sync);
    if (topbarTelemetry && topbarTelemetry.sync) safeRun('topbarTelemetry.sync', topbarTelemetry.sync);
    if (clawd && clawd.sync) safeRun('clawd.sync', clawd.sync);
    if (settingsPanel && settingsPanel.sync) safeRun('settingsPanel.sync', settingsPanel.sync);
  }

  function setData(payload) {
    if (registry.isDisposed() || window.__agSkinGeneration !== generation) return;
    window.__agClaudeSkinData = payload;
    if (dashboard && dashboard.setData) safeRun('dashboard.setData', function () { dashboard.setData(payload); });
    if (sidebarQuota && sidebarQuota.setData) safeRun('sidebarQuota.setData', function () { sidebarQuota.setData(payload); });
    if (topbarTelemetry && topbarTelemetry.setData) safeRun('topbarTelemetry.setData', function () { topbarTelemetry.setData(payload); });
  }

  function cleanup() {
    registry.runCleanup();
    cleanupStaleDom();
    if (window.__agClaudeSkin && window.__agClaudeSkin.cleanup === cleanup) {
      try { delete window.__agClaudeSkin; } catch { window.__agClaudeSkin = undefined; }
    }
  }

  window.__agClaudeSkin = {
    version: '1.5.4',
    generation: generation,
    sync: syncAll,
    setData: setData,
    cleanup: cleanup,
  };

  registry.addListener(document, 'visibilitychange', syncAll);
  registry.addListener(window, 'focus', syncAll);
  registry.addListener(window, 'blur', syncAll);

  // Coalesce DOM syncs on animation frames (min 120ms spacing) and skip pure prose/code streaming mutations
  // so 120+ tok/s AI output never triggers layout queries or main-thread jank.
  const STREAMING_ZONE_SEL =
    '.prose, .markdown, .agy-markdown, .agy-message-content, [data-testid="planner-response-text"], [data-testid="agent-response"], .monaco-editor, .xterm, pre, code';

  function nodeHasShimmer(node) {
    if (!node || node.nodeType !== 1) return false;
    if (node.classList && node.classList.contains('animate-shimmer-text')) return true;
    return Boolean(node.querySelector && node.querySelector('.animate-shimmer-text'));
  }

  let syncScheduled = false;
  let lastSyncTs = 0;
  function scheduleSync() {
    if (syncScheduled || registry.isDisposed() || window.__agSkinGeneration !== generation) return;
    syncScheduled = true;
    const elapsed = Date.now() - lastSyncTs;
    const waitMs = elapsed >= 120 ? 0 : 120 - elapsed;
    registry.setTimeoutTracked(function () {
      const run = function () {
        syncScheduled = false;
        if (registry.isDisposed() || window.__agSkinGeneration !== generation) return;
        lastSyncTs = Date.now();
        syncAll();
      };
      registry.requestAnimationFrameTracked(run);
    }, waitMs);
  }

  function nodeHasStepPlan(node) {
    if (!node || node.nodeType !== 1) return false;
    const tid = node.getAttribute && node.getAttribute('data-testid');
    if (tid === 'step-plan' || tid === 'step-plan-item') return true;
    return Boolean(node.querySelector && node.querySelector('[data-testid="step-plan-item"]'));
  }

  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(function (mutations) {
      let needFullSync = false;
      let needWaitSync = false;
      let needStepSync = false;

      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        // Immediately purge any stale pre-fix zombie duplicate pills synchronously (0ms, zero flicker)
        if (m.type === 'childList' && m.addedNodes && m.addedNodes.length) {
          for (let z = 0; z < m.addedNodes.length; z++) {
            const an = m.addedNodes[z];
            if (
              an && an.nodeType === 1 &&
              (an.id === 'ag-claude-topbar-metrics' || an.id === 'ag-claude-sidebar-quota') &&
              an.getAttribute('data-ag-live') !== '1'
            ) {
              an.remove();
            }
          }
        }
        const target = m.target;
        const el = target && target.nodeType === 1 ? target : target && target.parentElement;
        if (!el) continue;
        if (el.closest('[data-ag-plugin-ui="1"]')) continue;
        if (m.type === 'attributes' && target === document.documentElement && m.attributeName === 'data-ag-window-hidden') {
          continue;
        }
        // Fast filter: ignore high-frequency token streaming inside prose/editor/terminal subtrees
        if (m.type === 'childList' && el.closest(STREAMING_ZONE_SEL)) {
          if (el.closest('[data-testid="step-plan"]')) {
            needStepSync = true;
          }
          for (let a = 0; a < m.addedNodes.length; a++) {
            if (!needWaitSync && nodeHasShimmer(m.addedNodes[a])) needWaitSync = true;
            if (!needStepSync && nodeHasStepPlan(m.addedNodes[a])) needStepSync = true;
          }
          if (!needWaitSync) {
            for (let r = 0; r < m.removedNodes.length; r++) {
              if (nodeHasShimmer(m.removedNodes[r])) { needWaitSync = true; break; }
            }
          }
          continue;
        }
        needFullSync = true;
        break;
      }

      if (needFullSync) {
        scheduleSync();
      } else {
        if (needWaitSync && waitLoader && waitLoader.sync) {
          safeRun('waitLoader.sync', waitLoader.sync);
        }
        if (needStepSync && stepBilingual && stepBilingual.sync) {
          safeRun('stepBilingual.sync', stepBilingual.sync);
        }
      }
    });
    mo.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'class', 'style', 'data-ag-preset', 'data-ag-disabled', 'data-ag-theme',
        'data-ag-style', 'data-ag-home-mode', 'data-ag-sidebar-quota',
        'data-ag-topbar-metrics', 'data-ag-step-bilingual', 'data-ag-clawd',
        'data-theme', 'aria-modal',
      ],
    });
    registry.onCleanup(function () {
      mo.disconnect();
    });
  }
})();

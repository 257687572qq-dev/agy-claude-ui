// shared.js — Shared DOM helpers, cleanup registry, Redux store inspector & config state

function markPluginEl(el) {
  if (!el) return el;
  el.setAttribute('data-ag-plugin-ui', '1');
  el.setAttribute('data-ag-no-i18n', '1');
  return el;
}

function safeRun(label, fn) {
  try {
    return fn();
  } catch (err) {
    if (typeof console !== 'undefined' && console.debug) {
      console.debug('[agy-claude-ui]', label, err);
    }
    return undefined;
  }
}

function isElementVisible(el) {
  if (!el || !el.isConnected) return false;
  const st = window.getComputedStyle(el);
  if (!st || st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) {
    return false;
  }
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function isModalOpen() {
  const dialogs = document.querySelectorAll('[role="dialog"], [aria-modal="true"]');
  for (let i = 0; i < dialogs.length; i++) {
    const d = dialogs[i];
    if (d.id === 'ag-claude-home-panel') continue;
    if (isElementVisible(d)) return true;
  }
  return false;
}

function isSkinActive() {
  const root = document.documentElement;
  if (!root) return false;
  if (root.hasAttribute('data-ag-disabled')) return false;
  if (root.getAttribute('data-ag-preset') === 'native') return false;
  return true;
}

function isClawdActive() {
  return isSkinActive() && document.documentElement.getAttribute('data-ag-clawd') === '1';
}

function isSidebarQuotaActive() {
  return isSkinActive() && document.documentElement.getAttribute('data-ag-sidebar-quota') !== '0';
}

function getUiConfig() {
  return window.__agClaudeUiConfig || {};
}

function syncWindowHiddenAttr() {
  const root = document.documentElement;
  if (!root) return;
  if (document.hidden) root.setAttribute('data-ag-window-hidden', '1');
  else root.removeAttribute('data-ag-window-hidden');
}

function syncThemeAttr() {
  const root = document.documentElement;
  if (!root) return;
  const body = document.body;
  let isDark = false;
  if (root.getAttribute('data-ag-preset') === 'claude-warm') {
    isDark = true;
  } else if (root.getAttribute('data-ag-preset') === 'absolutely') {
    isDark = false;
  } else if (body) {
    isDark =
      body.classList.contains('dark') ||
      body.classList.contains('theme-dark') ||
      body.getAttribute('data-theme') === 'dark' ||
      root.classList.contains('dark');
  } else if (window.matchMedia) {
    isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  const target = isDark ? 'dark' : 'light';
  if (root.getAttribute('data-ag-theme') !== target) {
    root.setAttribute('data-ag-theme', target);
  }
}

let _lastFrame0SyncKey = '';
let _frame0SyncInFlight = false;

// Sync Antigravity's native Electron Frame-0 window surface & theme preset (`app_storage.json`)
// so restarting Antigravity paints #FAF9F5 / #21201E at t=0.00ms with zero Catppuccin/default flash.
function syncNativeFrame0Theme() {
  if (!isSkinActive()) return;
  const ns = window.nativeStorage;
  if (!ns || typeof ns.getItems !== 'function' || typeof ns.updateItems !== 'function') return;

  const root = document.documentElement;
  const style = (root && root.getAttribute('data-ag-style')) || 'clay';
  const theme = (root && root.getAttribute('data-ag-theme')) || 'light';
  const syncKey = style + ':' + theme;
  if (syncKey === _lastFrame0SyncKey || _frame0SyncInFlight) return;

  const isDark = theme === 'dark';
  const isClassic = style === 'classic';
  const bgHex = isDark ? (isClassic ? '#262624' : '#21201E') : (isClassic ? '#F9F9F7' : '#FAF9F5');
  const fgHex = isDark ? '#ECEBE4' : '#3D3929';
  const presetLabel = isClassic ? 'Claude Classic' : 'Claude Clay';

  try {
    if (window.electronNative && typeof window.electronNative.setTitleBarOverlay === 'function') {
      window.electronNative.setTitleBarOverlay({ color: bgHex, symbolColor: fgHex });
    }
  } catch {}

  _frame0SyncInFlight = true;
  Promise.resolve()
    .then(function () {
      return ns.getItems(['hubSurfaceBackgroundColor', 'theme-preset-light', 'theme-preset-dark']);
    })
    .then(function (items) {
      _frame0SyncInFlight = false;
      if (!items || typeof items !== 'object') return;

      // Preserve user's pre-Claude native theme once so `agy-claude-ui revert` restores it 100% lossless
      try {
        if (!localStorage.getItem('__ag_claude_orig_native_theme')) {
          const curLight = items['theme-preset-light'] || '';
          const curDark = items['theme-preset-dark'] || '';
          const curBg = items.hubSurfaceBackgroundColor || '';
          const alreadyClaude = /^Claude (?:Clay|Classic)$/i.test(curLight) && /^Claude (?:Clay|Classic)$/i.test(curDark);
          if (!alreadyClaude && (curLight || curDark || curBg)) {
            const backup = {};
            if (curBg) backup.hubSurfaceBackgroundColor = curBg;
            if (curLight) backup['theme-preset-light'] = curLight;
            if (curDark) backup['theme-preset-dark'] = curDark;
            localStorage.setItem('__ag_claude_orig_native_theme', JSON.stringify(backup));
          }
        }
      } catch {}

      const needUpdate =
        items.hubSurfaceBackgroundColor !== bgHex ||
        items['theme-preset-light'] !== presetLabel ||
        items['theme-preset-dark'] !== presetLabel;

      _lastFrame0SyncKey = syncKey;
      if (needUpdate) {
        return ns.updateItems({
          hubSurfaceBackgroundColor: bgHex,
          'theme-preset-light': presetLabel,
          'theme-preset-dark': presetLabel,
        });
      }
    })
    .catch(function () {
      _frame0SyncInFlight = false;
    });
}

function findActiveComposer() {
  const selectors = [
    '.surface-composer-card',
    '[data-testid="composer"]',
    '[data-testid="chat-input-container"]',
    '.agy-composer',
    '#antigravity\\.agentSidePanelInputBox',
  ];
  for (let i = 0; i < selectors.length; i++) {
    const nodes = document.querySelectorAll(selectors[i]);
    for (let j = 0; j < nodes.length; j++) {
      const el = nodes[j];
      if (!isElementVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width >= 180 && rect.height >= 36) {
        return { el: el, rect: rect };
      }
    }
  }
  return null;
}

function detectLocale() {
  const cfg = getUiConfig();
  if (cfg.locale === 'en') return 'en';
  if (cfg.locale === 'zh-CN') return 'zh';
  const lang = (navigator.language || '').toLowerCase();
  return lang.indexOf('zh') === 0 ? 'zh' : 'en';
}

function formatCompactTokens(n) {
  const val = Math.max(0, Number(n) || 0);
  if (val >= 1e9) return (val / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
  if (val >= 1e6) return (val / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (val >= 1e3) return (val / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(val));
}

function clampTooltipX(rawX, tipW, wrapW) {
  const half = Math.max(0, Number(tipW) || 0) / 2;
  const width = Math.max(0, Number(wrapW) || 0);
  if (width <= 0) return 0;
  if (width <= half * 2) return width / 2;
  const x = Number.isFinite(Number(rawX)) ? Number(rawX) : width / 2;
  return Math.min(width - half, Math.max(half, x));
}

let _cachedAgReduxStore = null;

function isTargetAgReduxStore(cand) {
  if (!cand || typeof cand !== 'object' || typeof cand.getState !== 'function') return false;
  try {
    const st = cand.getState();
    return Boolean(st && typeof st === 'object' && ('modelQuotaApi' in st || 'userStatus' in st || 'conversation' in st));
  } catch {
    return false;
  }
}

function findAntigravityReduxStore() {
  if (_cachedAgReduxStore && typeof _cachedAgReduxStore.getState === 'function') {
    return _cachedAgReduxStore;
  }
  try {
    const anchors = [
      document.querySelector('[data-testid="model-selector-trigger"]'),
      document.querySelector('[data-main-content-body]'),
      document.body && document.body.firstElementChild,
    ];
    for (let a = 0; a < anchors.length; a++) {
      const el = anchors[a];
      if (!el) continue;
      const fKey = Object.keys(el).find(function (k) { return k.indexOf('__reactFiber$') === 0; });
      if (!fKey) continue;
      let cur = el[fKey];
      let step = 0;
      while (cur && step < 96) {
        const directCands = [
          cur.memoizedProps && cur.memoizedProps.store,
          cur.memoizedProps && cur.memoizedProps.value && cur.memoizedProps.value.store,
          cur.stateNode && cur.stateNode.store,
        ];
        for (let d = 0; d < directCands.length; d++) {
          if (isTargetAgReduxStore(directCands[d])) {
            _cachedAgReduxStore = directCands[d];
            return _cachedAgReduxStore;
          }
        }
        let h = cur.memoizedState;
        let hi = 0;
        while (h && hi < 36) {
          const ms = h.memoizedState;
          if (ms && typeof ms === 'object') {
            const cands = [ms.store, ms.value && ms.value.store, ms];
            if (Array.isArray(ms)) {
              const flat = typeof ms.flat === 'function' ? ms.flat(2) : ms;
              for (let f = 0; f < flat.length; f++) cands.push(flat[f]);
            }
            for (let i = 0; i < cands.length; i++) {
              if (isTargetAgReduxStore(cands[i])) {
                _cachedAgReduxStore = cands[i];
                return _cachedAgReduxStore;
              }
            }
          }
          h = h.next;
          hi++;
        }
        cur = cur.return;
        step++;
      }
    }
  } catch {}
  return null;
}

function getAntigravityUserFirstName(nativeGreetingText) {
  const cfg = getUiConfig();
  if (cfg.greetingName && String(cfg.greetingName).trim()) {
    return String(cfg.greetingName).trim();
  }
  const raw = String(nativeGreetingText || '').trim();
  if (!raw) return '';

  // Match patterns like "Good evening, Alex" / "Welcome back, Alex!" / "晚上好，王露奕" / "王露奕，很高兴见到您"
  const enMatch = /(?:good\s+(?:morning|afternoon|evening)|hello|hi|welcome(?:\s+back)?)\s*[,，]\s*([^,，.!！?？\n]{1,24})/i.exec(raw);
  if (enMatch && enMatch[1]) return enMatch[1].trim();

  const zhPrefix = /^([^,，.!！?？\n]{1,16})\s*[,，]\s*(?:早上好|早安|上午好|下午好|晚上好|夜深了|你好|您好|很高兴|欢迎)/.exec(raw);
  if (zhPrefix && zhPrefix[1]) return zhPrefix[1].trim();

  const zhSuffix = /(?:早上好|早安|上午好|下午好|晚上好|夜深了|你好|您好|欢迎回来)\s*[,，]\s*([^,，.!！?？\n]{1,16})/.exec(raw);
  if (zhSuffix && zhSuffix[1]) return zhSuffix[1].trim();

  return '';
}

// Authentic Anthropic Claude Organic Starburst Vector (from official @ant/desktop)
function claudeSparkSvg(className) {
  return (
    '<svg class="' + (className || '') + '" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">' +
    '<path d="m19.6 66.5 19.7-11 .3-1-.3-.5h-1l-3.3-.2-11.2-.3L14 53l-9.5-.5-2.4-.5L0 49l.2-1.5 2-1.3 2.9.2 6.3.5 9.5.6 6.9.4L38 49.1h1.6l.2-.7-.5-.4-.4-.4L29 41l-10.6-7-5.6-4.1-3-2-1.5-2-.6-4.2 2.7-3 3.7.3.9.2 3.7 2.9 8 6.1L37 36l1.5 1.2.6-.4.1-.3-.7-1.1L33 25l-6-10.4-2.7-4.3-.7-2.6c-.3-1-.4-2-.4-3l3-4.2L28 0l4.2.6L33.8 2l2.6 6 4.1 9.3L47 29.9l2 3.8 1 3.4.3 1h.7v-.5l.5-7.2 1-8.7 1-11.2.3-3.2 1.6-3.8 3-2L61 2.6l2 2.9-.3 1.8-1.1 7.7L59 27.1l-1.5 8.2h.9l1-1.1 4.1-5.4 6.9-8.6 3-3.5L77 13l2.3-1.8h4.3l3.1 4.7-1.4 4.9-4.4 5.6-3.7 4.7-5.3 7.1-3.2 5.7.3.4h.7l12-2.6 6.4-1.1 7.6-1.3 3.5 1.6.4 1.6-1.4 3.4-8.2 2-9.6 2-14.3 3.3-.2.1.2.3 6.4.6 2.8.2h6.8l12.6 1 3.3 2 1.9 2.7-.3 2-5.1 2.6-6.8-1.6-16-3.8-5.4-1.3h-.8v.4l4.6 4.5 8.3 7.5L89 80.1l.5 2.4-1.3 2-1.4-.2-9.2-7-3.6-3-8-6.8h-.5v.7l1.8 2.7 9.8 14.7.5 4.5-.7 1.4-2.6 1-2.7-.6-5.8-8-6-9-4.7-8.2-.5.4-2.9 30.2-1.3 1.5-3 1.2-2.5-2-1.4-3 1.4-6.2 1.6-8 1.3-6.4 1.2-7.9.7-2.6v-.2H49L43 72l-9 12.3-7.2 7.6-1.7.7-3-1.5.3-2.8L24 86l10-12.8 6-7.9 4-4.6-.1-.5h-.3L17.2 77.4l-4.7.6-2-2 .2-3 1-1 8-5.5Z"/>' +
    '</svg>'
  );
}

// Purge/pause competing 3rd-party UI overlays (Obsidian Prism, ContextMeter, Pulse) in live DOM
function pauseCompetingUiAddons(forceFullSweep) {
  try {
    // Fast O(1) guard on incremental ticks: skip heavy DOM sweep if already disposed & no competing host node reappeared
    if (!forceFullSweep && window.__agClaudeAddonsQuieted) {
      const quickHit =
        document.getElementById('ag-context-meter') ||
        document.getElementById('ag-context-meter-radial-host') ||
        document.getElementById('__agy_ctx_capsule_tooltip__') ||
        document.getElementById('ag-prism-css');
      if (!quickHit) return;
    }

    // 1. Dispose ContextMeter & Prism active background timers/observers/interceptors completely (0% background CPU)
    try { window.__AGContextMeter?.dispose?.(); } catch {}
    try { window.__AGContextMeterActiveHost?.dispose?.(); } catch {}
    if (Array.isArray(window.__AGContextMeterDisposers)) {
      while (window.__AGContextMeterDisposers.length > 0) {
        const fn = window.__AGContextMeterDisposers.pop();
        try { if (typeof fn === 'function') fn(); } catch {}
      }
    }
    if (window.__AGContextMeterCore && typeof window.__AGContextMeterCore.destroy === 'function') {
      try { window.__AGContextMeterCore.destroy(); } catch {}
    }
    if (window.__agPrismCssMgr && typeof window.__agPrismCssMgr.clear === 'function') {
      try { window.__agPrismCssMgr.clear(); } catch {}
    }
    const prismModules = [
      '__agPrismWallpaper', '__agPrismSuggester', '__agPrismInlineDiff', '__agPrismTelemetry',
      '__agPrismEffortSlider', '__agPrismThought', '__agPrismOmni', '__agPrismSidebar',
      '__agPrismHostI18n', '__agPrismContextMenu', '__agPrism', '__agClaudeStyle', '__agCsI18n'
    ];
    for (let m = 0; m < prismModules.length; m++) {
      const mod = window[prismModules[m]];
      if (mod && typeof mod.destroy === 'function') {
        try { mod.destroy(); } catch {}
      }
    }
    try { window.__agPrismMascotHop?.dispose?.(); } catch {}
    try { window.__agPrismDomBus?.dispose?.(document, window); } catch {}
    try { window.__agPrismFontCustomizer?.dispose?.(document); } catch {}
    try { window.__agPrismRippleWorker?.disposeAll?.(); } catch {}
    if (Array.isArray(window.__agCsCleanups)) {
      while (window.__agCsCleanups.length) {
        const fn = window.__agCsCleanups.pop();
        try { if (typeof fn === 'function') fn(); } catch {}
      }
    }

    // 2. Strip competing data-ag-cs-* and data-ag-prism* attributes on <html>
    const root = document.documentElement;
    if (root) {
      const attrs = [...root.attributes];
      for (let i = 0; i < attrs.length; i++) {
        const name = attrs[i].name;
        if (name.indexOf('data-ag-cs') === 0 || name.indexOf('data-ag-prism') === 0) {
          root.removeAttribute(name);
        }
      }
    }

    // 3. Remove competing <style> & overlay nodes
    const staleSelectors = [
      'style#ag-prism-css',
      'style#ag-prism-omni-css',
      'style#ag-prism-inline-diff-css',
      'style#ag-prism-studio-v101-css',
      'style#ag-cm-host-settings-styles',
      'style#ag-topbar-host-fix',
      '#ag-context-meter',
      '#ag-context-meter-radial-host',
      '#__agy_ctx_capsule_tooltip__',
      '[id^="__agy_ctx_"]',
      '.ag-cs-conv-aura-host',
      'canvas.ag-cs-conv-glow',
      '.ag-cs-nav-outline-trigger',
      '.ag-cs-home-panel',
      '[class*="ag-cs-home-"]',
      '[data-ag-owned="1"]',
    ];
    for (let s = 0; s < staleSelectors.length; s++) {
      const list = document.querySelectorAll(staleSelectors[s]);
      for (let j = 0; j < list.length; j++) list[j].remove();
    }

    // 4. Restore any accidentally hidden composer footer container, and hide only exact telemetry nodes
    const footerContainers = document.querySelectorAll('.agy-composer-footer > div, .agy-composer-footer button:not([data-agy-context-capsule])');
    for (let f = 0; f < footerContainers.length; f++) {
      if (footerContainers[f].style && footerContainers[f].style.display === 'none') {
        footerContainers[f].style.removeProperty('display');
      }
    }

    const candidates = document.querySelectorAll('header button, header span, .agy-titlebar button, .agy-titlebar span, .toast-viewport [data-sonner-toast], .toast-viewport .toast');
    for (let c = 0; c < candidates.length; c++) {
      const el = candidates[c];
      if (!el || el.closest('.agy-composer-footer')) continue;
      const txt = (el.textContent || '').trim();
      if (
        txt.indexOf('tok/s') !== -1 ||
        txt === '>_ CLI' ||
        txt.indexOf('后台内存与对话库守护提醒') !== -1 ||
        (txt.indexOf('5h ') !== -1 && txt.indexOf('7d ') !== -1)
      ) {
        const chip = el.closest('[data-sonner-toast], .toast, button') || el;
        chip.style.setProperty('display', 'none', 'important');
      }
    }
    window.__agClaudeAddonsQuieted = true;
  } catch {}
}

function cleanupStaleDom() {
  const selectors = [
    '#ag-clawd-mascot',
    '#ag-claude-home-capsule',
    '#ag-claude-home-panel',
    '#ag-claude-sidebar-quota',
    '#ag-claude-brand-bar',
    '#ag-claude-settings-section',
    '[data-ag-wait-overlay="1"]',
    '.ag-claude-greeting-wrap',
  ];
  for (let i = 0; i < selectors.length; i++) {
    const nodes = document.querySelectorAll(selectors[i]);
    for (let j = 0; j < nodes.length; j++) nodes[j].remove();
  }
  const greeted = document.querySelectorAll('[data-ag-claude-greeting]');
  for (let k = 0; k < greeted.length; k++) {
    greeted[k].removeAttribute('data-ag-claude-greeting');
  }
}

function createCleanupRegistry() {
  const callbacks = [];
  const timers = new Set();
  const intervals = new Set();

  return {
    onCleanup: function (fn) {
      if (typeof fn === 'function') callbacks.push(fn);
    },
    addListener: function (target, type, handler, opts) {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(type, handler, opts);
      callbacks.push(function () {
        try { target.removeEventListener(type, handler, opts); } catch {}
      });
    },
    setTimeoutTracked: function (fn, ms) {
      const id = setTimeout(function () {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
      return id;
    },
    setIntervalTracked: function (fn, ms) {
      const id = setInterval(fn, ms);
      intervals.add(id);
      return id;
    },
    runCleanup: function () {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      for (const iv of intervals) clearInterval(iv);
      intervals.clear();
      while (callbacks.length > 0) {
        const fn = callbacks.pop();
        try { fn(); } catch {}
      }
    },
  };
}

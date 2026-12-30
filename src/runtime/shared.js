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
// so restarting Antigravity paints #FAF9F5 / #262624 at t=0.00ms with zero Catppuccin/default flash.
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
  const bgHex = isDark ? (isClassic ? '#151515' : '#262624') : (isClassic ? '#FCFCFB' : '#FAF9F5');
  const fgHex = isDark ? '#FAF9F5' : '#141413';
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

// Authentic Anthropic Claude Organic Starburst Vector (official brand mark, 2-decimal precision)
function claudeSparkSvg(className) {
  return (
    '<svg class="' + (className || '') + '" viewBox="0 0 148.09 148.18" fill="currentColor" aria-hidden="true">' +
    '<g transform="translate(-75.96,-223.53)"><path d="m 105.01,322.07 29.14,-16.35 0.49,-1.42 -0.49,-0.79 h -1.42 l -4.87,-0.3 -16.65,-0.45 -14.44,-0.6 -13.99,-0.75 -3.52,-0.75 -3.3,-4.35 0.34,-2.17 2.96,-1.99 4.24,0.37 9.37,0.64 14.06,0.97 10.2,0.6 15.11,1.57 h 2.4 l 0.34,-0.97 -0.82,-0.6 -0.64,-0.6 -14.55,-9.86 -15.75,-10.42 -8.25,-6 -4.46,-3.04 -2.25,-2.85 -0.97,-6.22 4.05,-4.46 5.44,0.37 1.39,0.37 5.51,4.24 11.77,9.11 15.37,11.32 2.25,1.87 0.9,-0.64 0.11,-0.45 -1.01,-1.69 -8.36,-15.11 -8.92,-15.37 -3.97,-6.37 -1.05,-3.82 c -0.37,-1.57 -0.64,-2.89 -0.64,-4.5 l 4.61,-6.26 2.55,-0.82 6.15,0.82 2.59,2.25 3.82,8.74 6.19,13.76 9.6,18.71 2.81,5.55 1.5,5.14 0.56,1.57 h 0.97 v -0.9 l 0.79,-10.54 1.46,-12.94 1.42,-16.65 0.49,-4.69 2.32,-5.62 4.61,-3.04 3.6,1.72 2.96,4.24 -0.41,2.74 -1.76,11.44 -3.45,17.92 -2.25,12 h 1.31 l 1.5,-1.5 6.07,-8.06 10.2,-12.75 4.5,-5.06 5.25,-5.59 3.37,-2.66 h 6.37 l 4.69,6.97 -2.1,7.2 -6.56,8.32 -5.44,7.05 -7.8,10.5 -4.87,8.4 0.45,0.67 1.16,-0.11 17.62,-3.75 9.52,-1.72 11.36,-1.95 5.14,2.4 0.56,2.44 -2.02,4.99 -12.15,3 -14.25,2.85 -21.22,5.02 -0.26,0.19 0.3,0.37 9.56,0.9 4.09,0.22 h 10.01 l 18.64,1.39 4.87,3.22 2.92,3.94 -0.49,3 -7.5,3.82 -10.12,-2.4 -23.62,-5.62 -8.1,-2.02 h -1.12 v 0.67 l 6.75,6.6 12.37,11.17 15.49,14.4 0.79,3.56 -1.99,2.81 -2.1,-0.3 -13.61,-10.24 -5.25,-4.61 -11.89,-10.01 h -0.79 v 1.05 l 2.74,4.01 14.47,21.75 0.75,6.67 -1.05,2.17 -3.75,1.31 -4.12,-0.75 -8.47,-11.89 -8.74,-13.39 -7.05,-12 -0.86,0.49 -4.16,44.81 -1.95,2.29 -4.5,1.72 -3.75,-2.85 -1.99,-4.61 1.99,-9.11 2.4,-11.89 1.95,-9.45 1.76,-11.74 1.05,-3.9 -0.07,-0.26 -0.86,0.11 -8.85,12.15 -13.46,18.19 -10.65,11.4 -2.55,1.01 -4.42,-2.29 0.41,-4.09 2.47,-3.64 14.74,-18.75 8.89,-11.62 5.74,-6.71 -0.04,-0.97 h -0.34 l -39.15,25.42 -6.97,0.9 -3,-2.81 0.37,-4.61 1.42,-1.5 11.77,-8.1 -0.04,0.04 z"/></g>' +
    '</svg>'
  );
}

// Authentic Anthropic "Claude" Official Serif Wordmark Vector
function claudeWordmarkSvg(className) {
  return (
    '<svg class="' + (className || '') + '" viewBox="177.76 14.09 512.22 121.54" fill="currentColor" aria-label="Claude">' +
    '<g transform="translate(-75.96,-223.53)"><path d="m 317.73,349.33 c -18.82,0 -31.69,-10.5 -37.76,-26.66 -3.17,-8.42 -4.74,-17.36 -4.61,-26.36 0,-27.11 12.15,-45.94 39,-45.94 18.04,0 29.17,7.87 35.51,26.66 h 7.72 l -1.05,-25.91 c -10.8,-6.97 -24.3,-10.5 -40.72,-10.5 -23.14,0 -42.82,10.35 -53.77,29.02 -5.66,9.86 -8.53,21.07 -8.32,32.44 0,20.74 9.79,39.11 28.16,49.31 10.06,5.37 21.34,8.04 32.74,7.72 17.92,0 32.14,-3.41 44.74,-9.37 l 3.26,-28.57 h -7.87 c -4.72,13.05 -10.35,20.89 -19.69,25.05 -4.57,2.06 -10.35,3.11 -17.32,3.11 z m 81.18,-98.96 0.75,-12.75 h -5.32 l -23.7,7.12 v 3.86 l 10.5,4.87 v 89.17 c 0,6.07 -3.11,7.42 -11.25,8.44 v 6.52 h 40.31 v -6.52 c -8.17,-1.01 -11.25,-2.36 -11.25,-8.44 V 250.4 l -0.04,-0.04 z m 160.31,108.75 h 3.11 l 27.26,-5.17 v -6.67 l -3.82,-0.3 c -6.37,-0.6 -8.02,-1.91 -8.02,-7.12 v -47.55 l 0.75,-15.26 h -4.31 l -25.76,3.71 v 6.52 l 2.51,0.45 c 6.97,1.01 9.04,2.96 9.04,7.84 v 42.37 c -6.67,5.17 -13.05,8.44 -20.62,8.44 -8.4,0 -13.61,-4.27 -13.61,-14.25 v -39.79 l 0.75,-15.26 h -4.42 l -25.8,3.71 v 6.52 l 2.66,0.45 c 6.97,1.01 9.04,2.96 9.04,7.84 v 39.11 c 0,16.57 9.37,24.45 24.3,24.45 11.4,0 20.74,-6.07 27.75,-14.51 l -0.75,14.51 -0.04,-0.04 z M 484.3,306.36 c 0,-21.19 -11.25,-29.32 -31.57,-29.32 -17.92,0 -30.94,7.42 -30.94,19.72 0,3.67 1.31,6.49 3.97,8.44 l 13.65,-1.8 c -0.6,-4.12 -0.9,-6.64 -0.9,-7.69 0,-6.97 3.71,-10.5 11.25,-10.5 11.14,0 16.76,7.84 16.76,20.44 v 4.12 l -28.12,8.44 c -9.37,2.55 -14.7,4.76 -18.26,9.94 -1.89,3.17 -2.8,6.82 -2.62,10.5 0,12 8.25,20.47 22.35,20.47 10.2,0 19.24,-4.61 27.11,-13.35 2.81,8.74 7.12,13.35 14.81,13.35 6.22,0 11.85,-2.51 16.87,-7.42 l -1.5,-5.17 c -2.17,0.6 -4.27,0.9 -6.49,0.9 -4.31,0 -6.37,-3.41 -6.37,-10.09 v -30.97 z m -36,40.76 c -7.69,0 -12.45,-4.46 -12.45,-12.3 0,-5.32 2.51,-8.44 7.87,-10.24 l 22.8,-7.24 v 21.9 c -7.27,5.51 -11.55,7.87 -18.22,7.87 z m 237.36,6.82 v -6.67 l -3.86,-0.3 c -6.37,-0.6 -7.99,-1.91 -7.99,-7.12 v -89.47 l 0.75,-12.75 h -5.36 l -23.7,7.12 v 3.86 l 10.5,4.87 v 29.32 c -5.91,-4.05 -12.98,-6.08 -20.14,-5.77 -23.55,0 -41.92,17.92 -41.92,44.74 0,22.09 13.2,37.35 34.95,37.35 11.25,0 21.04,-5.47 27.11,-13.95 l -0.75,13.95 h 3.15 l 27.26,-5.17 v 0 z m -49.35,-68.02 c 11.25,0 19.69,6.52 19.69,18.52 v 33.75 c -5.18,5.16 -12.23,8 -19.54,7.87 -16.12,0 -24.3,-12.75 -24.3,-29.77 0,-19.12 9.34,-30.37 24.15,-30.37 z M 743.3,302.8 c -2.1,-9.9 -8.17,-15.52 -16.61,-15.52 -12.6,0 -21.34,9.49 -21.34,23.1 0,20.14 10.65,33.19 27.86,33.19 11.48,-0.12 22.04,-6.33 27.71,-16.31 l 5.02,1.35 c -2.25,17.47 -18.07,30.52 -37.5,30.52 -22.8,0 -38.51,-16.87 -38.51,-40.87 0,-24 17.06,-41.21 39.86,-41.21 17.02,0 29.02,10.24 32.89,28.01 l -59.4,18.22 v -8.02 l 40.01,-12.41 v -0.04 z"/></g>' +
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
      if (!el || el.closest('.agy-composer-footer, [data-ag-plugin-ui="1"]')) continue;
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
    '#ag-claude-topbar-metrics',
    '#ag-claude-heatmap-popover',
    '#ag-claude-brand-bar',
    '#ag-claude-settings-section',
    '[data-ag-wait-overlay="1"]',
    '.ag-claude-greeting-wrap',
    '.ag-step-zh',
    '.ag-sp-header',
  ];
  for (let i = 0; i < selectors.length; i++) {
    const nodes = document.querySelectorAll(selectors[i]);
    for (let j = 0; j < nodes.length; j++) nodes[j].remove();
  }
  const homeAttrs = ['data-ag-claude-greeting', 'data-ag-home-stage', 'data-ag-home-hero', 'data-ag-home-composer-wrap', 'data-ag-home-composer-card'];
  for (let a = 0; a < homeAttrs.length; a++) {
    const els = document.querySelectorAll('[' + homeAttrs[a] + ']');
    for (let k = 0; k < els.length; k++) els[k].removeAttribute(homeAttrs[a]);
  }
}

function createCleanupRegistry() {
  const callbacks = [];
  const timers = new Set();
  const intervals = new Set();
  const rafs = new Set();
  let disposed = false;

  return {
    isDisposed: function () {
      return disposed;
    },
    onCleanup: function (fn) {
      if (typeof fn !== 'function') return;
      if (disposed) {
        try { fn(); } catch {}
        return;
      }
      callbacks.push(fn);
    },
    addListener: function (target, type, handler, opts) {
      if (disposed || !target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(type, handler, opts);
      callbacks.push(function () {
        try { target.removeEventListener(type, handler, opts); } catch {}
      });
    },
    setTimeoutTracked: function (fn, ms) {
      if (disposed) return null;
      const id = setTimeout(function () {
        timers.delete(id);
        if (disposed) return;
        fn();
      }, ms);
      timers.add(id);
      return id;
    },
    setIntervalTracked: function (fn, ms) {
      if (disposed) return null;
      const id = setInterval(function () {
        if (disposed) {
          clearInterval(id);
          intervals.delete(id);
          return;
        }
        fn();
      }, ms);
      intervals.add(id);
      return id;
    },
    requestAnimationFrameTracked: function (fn) {
      if (disposed) return null;
      if (typeof window.requestAnimationFrame !== 'function') {
        return this.setTimeoutTracked(fn, 16);
      }
      const id = window.requestAnimationFrame(function (ts) {
        rafs.delete(id);
        if (disposed) return;
        fn(ts);
      });
      rafs.add(id);
      return id;
    },
    runCleanup: function () {
      if (disposed) return;
      disposed = true;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      for (const iv of intervals) clearInterval(iv);
      intervals.clear();
      for (const r of rafs) {
        if (typeof window.cancelAnimationFrame === 'function') {
          try { window.cancelAnimationFrame(r); } catch {}
        }
      }
      rafs.clear();
      while (callbacks.length > 0) {
        const fn = callbacks.pop();
        try { fn(); } catch {}
      }
    },
  };
}

// cdp-client.mjs — Zero-dependency CDP client supporting DevToolsActivePort auto-discovery,
// Fetch-based LXGW WenKai font serving, and Runtime.addBinding live Settings persistence.
import { readFile } from 'node:fs/promises';
import { FONT_URL_PREFIX, findWenKaiFaces, loadServeableFontBundle } from './font-bridge.mjs';
import { readDevToolsActivePort } from './platform.mjs';

export const CONFIG_BINDING_NAME = '__agClaudeUiSetConfig';
export const TRANSLATE_BINDING_NAME = '__agClaudeUiTranslate';
const FALLBACK_PORTS = [9333, 9222];

export function isCandidateShellTarget(t) {
  if (!t || t.type !== 'page' || typeof t.webSocketDebuggerUrl !== 'string') return false;
  const rawUrl = String(t.url || '');
  if (!rawUrl || rawUrl.startsWith('devtools://') || rawUrl.startsWith('data:') || rawUrl.startsWith('chrome-extension://')) {
    return false;
  }
  if (rawUrl.startsWith('vscode-file://') || rawUrl.startsWith('file://') || rawUrl.startsWith('app://')) {
    return true;
  }
  try {
    const u = new URL(rawUrl);
    if ((u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) {
      return true;
    }
  } catch {}
  return false;
}

export async function listDebuggablePages(port, host = '127.0.0.1') {
  const res = await fetch(`http://${host}:${port}/json/list`, {
    signal: AbortSignal.timeout(1800),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const targets = await res.json();
  if (!Array.isArray(targets)) return [];
  return targets.filter(isCandidateShellTarget);
}

export async function discoverActiveCdpEndpoint(opts = {}) {
  const host = opts.host || '127.0.0.1';
  const candidates = [];
  const active = readDevToolsActivePort(opts);
  if (active && active.port) {
    candidates.push(active);
  }
  if (opts.port) {
    candidates.unshift({ port: Number(opts.port), wsPath: '', source: 'cli:--port' });
  }
  for (const fp of FALLBACK_PORTS) {
    if (!candidates.some((c) => c.port === fp)) {
      candidates.push({ port: fp, wsPath: '', source: `fallback:${fp}` });
    }
  }

  for (const cand of candidates) {
    try {
      const pages = await listDebuggablePages(cand.port, host);
      const browserWsUrl = cand.wsPath ? `ws://${host}:${cand.port}${cand.wsPath}` : '';
      if (pages.length > 0 || browserWsUrl) {
        // Verify port is actually alive when pages.length === 0 (early startup before first page spawns)
        if (pages.length === 0) {
          const verRes = await fetch(`http://${host}:${cand.port}/json/version`, {
            signal: AbortSignal.timeout(900),
          });
          if (!verRes.ok) continue;
          const verJson = await verRes.json().catch(() => null);
          return {
            port: cand.port,
            source: cand.source,
            browserWsUrl: verJson?.webSocketDebuggerUrl || browserWsUrl,
            pages: [],
          };
        }
        return {
          port: cand.port,
          source: cand.source,
          browserWsUrl,
          pages,
        };
      }
    } catch {}
  }
  return null;
}

/**
 * Browser-level CDP target monitor: receives instant (<2ms) notifications when
 * Antigravity creates or navigates any renderer window on startup / new window.
 */
export class BrowserCdpMonitor {
  constructor(session, port, host = '127.0.0.1') {
    this.session = session;
    this.port = port;
    this.host = host;
  }

  static async connect(browserWsUrl, port, { host = '127.0.0.1', onCandidate, onClose } = {}) {
    let wsUrl = browserWsUrl;
    if (!wsUrl) {
      const res = await fetch(`http://${host}:${port}/json/version`, {
        signal: AbortSignal.timeout(1200),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const info = await res.json();
      wsUrl = info?.webSocketDebuggerUrl || '';
    }
    if (!wsUrl) throw new Error('Missing browser webSocketDebuggerUrl');

    const session = await CdpSession.connect(wsUrl, 2000);
    session.onClose = () => {
      if (typeof onClose === 'function') onClose();
    };

    const handleTargetInfo = (targetInfo) => {
      if (!targetInfo || targetInfo.type !== 'page' || !targetInfo.targetId) return;
      const pageLike = {
        id: targetInfo.targetId,
        type: 'page',
        title: targetInfo.title || '',
        url: targetInfo.url || '',
        webSocketDebuggerUrl: `ws://${host}:${port}/devtools/page/${targetInfo.targetId}`,
      };
      if (isCandidateShellTarget(pageLike) && typeof onCandidate === 'function') {
        onCandidate(pageLike);
      }
    };

    session.on('Target.targetCreated', ({ targetInfo }) => handleTargetInfo(targetInfo));
    session.on('Target.targetInfoChanged', ({ targetInfo }) => handleTargetInfo(targetInfo));
    await session.send('Target.setDiscoverTargets', { discover: true }, 3000);

    return new BrowserCdpMonitor(session, port, host);
  }

  close() {
    this.session.close();
  }
}

export function compileBootstrapExpression({
  css,
  js,
  config,
  analyticsData = null,
  localFontsCss = '',
  localFontsHash = '',
  wenkaiFontsCss = '',
  bridgedFontsCss = '',
  i18nPayload = null,
  stepCacheMap = null,
}) {
  const stripPlaceholderAnthropic = Boolean((localFontsCss && localFontsHash) || bridgedFontsCss);
  const baseCss = stripPlaceholderAnthropic
    ? String(css || '').replace(
        /@font-face\s*\{\s*font-family:\s*'(?:Anthropic Sans|Anthropic Serif|Anthropic Serif Display|Anthropic Mono)'[\s\S]*?\}/g,
        '',
      )
    : String(css || '');
  const extraFontCss = bridgedFontsCss || wenkaiFontsCss || '';
  const effectiveCss = baseCss + (extraFontCss ? `\n/* --- Bridged WebFonts --- */\n${extraFontCss}\n` : '');

  const initJson = JSON.stringify({
    css: effectiveCss,
    config,
    analyticsData,
    localFontsCss: localFontsCss && localFontsHash ? localFontsCss : '',
    localFontsHash: localFontsHash || '',
    i18nPayload,
    stepCacheMap,
    bindingName: CONFIG_BINDING_NAME,
    translateBindingName: TRANSLATE_BINDING_NAME,
  });

  return `(function() {
      var hasHostPreload = Boolean(window.electronNative || window.nativeStorage || window.agyComputerPreview);
      var isAgyHostShell = function() {
        if (hasHostPreload) return true;
        if (!document.body) return false;
        if (document.body.hasAttribute('data-agy-theme')) return true;
        if (document.querySelector('[data-main-content-body], [data-testid="conversation-list-sidebar"], [data-testid="sidebar"], [data-testid="home-greeting"], .agy-app-shell, .surface-composer-card, #antigravity\\\\.agentSidePanelInputBox')) {
          return true;
        }
        return /\\bAntigravity\\s*$/.test(document.title || '');
      };
      if (!hasHostPreload && document.readyState !== 'loading' && !isAgyHostShell()) {
        return { ok: false, skipped: 'NOT_AGY_SHELL' };
      }
      var init = ${initJson};
      var applyRootAndSheets = function() {
        var root = document.documentElement;
        if (!root) return false;
        if (!init.config || init.config.enabled === false) {
          root.setAttribute('data-ag-disabled', '1');
        } else {
          root.removeAttribute('data-ag-disabled');
        }
        root.setAttribute('data-ag-style', (init.config && init.config.style) || 'clay');
        root.setAttribute('data-ag-latin', (init.config && init.config.latinFont) || 'claude');
        root.setAttribute('data-ag-cjk', (init.config && init.config.cjkFont) || 'serif');
        root.setAttribute('data-ag-loader', (init.config && init.config.loaderStyle) || 'spark');
        root.setAttribute('data-ag-home-mode', (init.config && init.config.homeMode) || 'minimal');
        root.setAttribute('data-ag-sidebar-quota', init.config && init.config.sidebarQuota === true ? '1' : '0');
        root.setAttribute('data-ag-topbar-metrics', init.config && init.config.topbarMetrics === false ? '0' : '1');
        root.setAttribute('data-ag-step-bilingual', init.config && init.config.stepBilingual === false ? '0' : '1');
        root.setAttribute('data-ag-clawd', init.config && init.config.clawdMascot === true ? '1' : '0');
        if (init.config && init.config.colorMode === 'light') {
          root.setAttribute('data-ag-preset', 'absolutely');
        } else if (init.config && init.config.colorMode === 'dark') {
          root.setAttribute('data-ag-preset', 'claude-warm');
        } else {
          root.removeAttribute('data-ag-preset');
        }

        if (document.adoptedStyleSheets && typeof CSSStyleSheet !== 'undefined') {
          try {
            if (!window.__agClaudeAdoptedSheet) {
              window.__agClaudeAdoptedSheet = new CSSStyleSheet();
            }
            if (window.__agClaudeAdoptedCssText !== init.css) {
              window.__agClaudeAdoptedSheet.replaceSync(init.css);
              window.__agClaudeAdoptedCssText = init.css;
            }
            var kept = document.adoptedStyleSheets.filter(function(sh) {
              if (sh === window.__agClaudeAdoptedSheet || sh === window.__agClaudeFontsSheet) return false;
              try {
                var headTxt = sh.cssRules && sh.cssRules[0] ? String(sh.cssRules[0].cssText || '') : '';
                if (headTxt.indexOf('ag-cs-') !== -1 || headTxt.indexOf('ag-prism') !== -1) return false;
              } catch (err) {}
              return true;
            });
            kept.push(window.__agClaudeAdoptedSheet);
            if (init.localFontsCss && init.localFontsHash) {
              if (!window.__agClaudeFontsSheet) window.__agClaudeFontsSheet = new CSSStyleSheet();
              if (window.__agClaudeFontsHash !== init.localFontsHash) {
                window.__agClaudeFontsSheet.replaceSync(init.localFontsCss);
                window.__agClaudeFontsHash = init.localFontsHash;
              }
              kept.push(window.__agClaudeFontsSheet);
            }
            document.adoptedStyleSheets = kept;
          } catch (e) {}
        }
        return true;
      };

      var applyFallbackStyleTags = function() {
        if (!isAgyHostShell()) return false;
        applyRootAndSheets();
        var root = document.documentElement;
        var head = document.head || root;
        if (!head) return false;
        var styleEl = document.getElementById('ag-claude-skin-css');
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'ag-claude-skin-css';
          styleEl.setAttribute('data-ag-plugin-ui', '1');
          styleEl.setAttribute('data-ag-no-i18n', '1');
          head.appendChild(styleEl);
        }
        if (styleEl.textContent !== init.css) {
          styleEl.textContent = init.css;
        }
        if (head.lastElementChild !== styleEl) {
          head.appendChild(styleEl);
        }

        if (init.localFontsCss && init.localFontsHash) {
          var fontEl = document.getElementById('ag-claude-local-fonts');
          if (!fontEl || fontEl.getAttribute('data-ag-font-hash') !== init.localFontsHash) {
            if (!fontEl) {
              fontEl = document.createElement('style');
              fontEl.id = 'ag-claude-local-fonts';
              fontEl.setAttribute('data-ag-plugin-ui', '1');
              fontEl.setAttribute('data-ag-no-i18n', '1');
            }
            fontEl.setAttribute('data-ag-font-hash', init.localFontsHash);
            fontEl.textContent = init.localFontsCss;
          }
          head.appendChild(fontEl);
        }
        return true;
      };

      window.__agClaudeUiConfig = init.config || {};
      window.__agClaudeUiBinding = init.bindingName;
      window.__agClaudeUiTranslateBinding = init.translateBindingName;
      window.__agClaudeUiI18nPayload = init.i18nPayload;
      if (init.stepCacheMap) {
        window.__agClaudeStepCache = init.stepCacheMap;
      }
      if (init.analyticsData) {
        window.__agClaudeSkinData = init.analyticsData;
      }

      // Frame-0 pre-paint adoptedStyleSheets attach even while readyState === 'loading'
      if (hasHostPreload && document.documentElement) {
        applyRootAndSheets();
      }

      if (document.head && document.body) {
        if (applyFallbackStyleTags() === false) return { ok: false, skipped: 'NOT_AGY_SHELL' };
      } else {
        document.addEventListener('DOMContentLoaded', applyFallbackStyleTags, { once: true });
      }

      var bootRuntime = function() {
        if (!isAgyHostShell()) return;
        ${js || ''}
      };
      if (document.body) {
        bootRuntime();
      } else {
        document.addEventListener('DOMContentLoaded', bootRuntime, { once: true });
      }

      return {
        ok: true,
        style: init.config && init.config.style,
        locale: init.config && init.config.locale,
      };
    })()`;
}

export class CdpSession {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
    this.onClose = null;
    this.newDocScriptId = null;
    this.fontsEnabled = false;
    this.bindingRegistered = false;

    ws.addEventListener('message', (evt) => {
      let msg;
      try {
        msg = JSON.parse(typeof evt.data === 'string' ? evt.data : String(evt.data));
      } catch {
        return;
      }
      if (msg.method) {
        const cbs = this.listeners.get(msg.method);
        if (cbs) {
          for (const cb of cbs) {
            try { cb(msg.params); } catch {}
          }
        }
        return;
      }
      const p = msg.id && this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) {
        p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      } else {
        p.resolve(msg.result);
      }
    });

    ws.addEventListener('close', () => {
      this.closed = true;
      for (const p of this.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new Error('CDP connection closed'));
      }
      this.pending.clear();
      if (typeof this.onClose === 'function') this.onClose();
    });
  }

  static connect(wsUrl, timeoutMs = 3000) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('CDP connect timeout'));
      }, timeoutMs);

      ws.addEventListener(
        'open',
        () => {
          clearTimeout(timer);
          resolve(new CdpSession(ws));
        },
        { once: true },
      );
      ws.addEventListener(
        'error',
        () => {
          clearTimeout(timer);
          reject(new Error('CDP connect failed'));
        },
        { once: true },
      );
    });
  }

  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(cb);
  }

  send(method, params = {}, timeoutMs = 6000) {
    if (this.closed) return Promise.reject(new Error('CDP connection closed'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timeout`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
    });
    if (res && res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Runtime.evaluate error',
      );
    }
    return res?.result?.value;
  }

  async enableFontIntercept(opts = {}) {
    if (this.fontsEnabled) return;
    this.fontsEnabled = true;
    this.on('Fetch.requestPaused', async ({ requestId, request }) => {
      try {
        const pathname = new URL(request.url).pathname;
        const idx = pathname.indexOf(FONT_URL_PREFIX);
        const requestedName = idx >= 0 ? decodeURIComponent(pathname.slice(idx + FONT_URL_PREFIX.length)) : '';
        const lowerName = requestedName.toLowerCase();

        // 1. Zero-disk RAM buffer fast path (Source Serif 4, Anthropic*, and LXGW WenKai)
        const ramBundle = loadServeableFontBundle(opts);
        const ramHit = ramBundle.bufferMap.get(lowerName);
        if (ramHit) {
          await this.send('Fetch.fulfillRequest', {
            requestId,
            responseCode: 200,
            responseHeaders: [
              { name: 'Content-Type', value: ramHit.mime },
              { name: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
              { name: 'Access-Control-Allow-Origin', value: '*' },
            ],
            body: ramHit.base64,
          });
          return;
        }

        // 2. Fallback disk lookup if newly installed after cache warm
        const face = findWenKaiFaces(opts).find(
          (f) => f.name.toLowerCase() === lowerName,
        );
        if (!face) {
          await this.send('Fetch.failRequest', { requestId, errorReason: 'FileNotFound' }).catch(() => {});
          return;
        }
        const buf = await readFile(face.file);
        await this.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: 200,
          responseHeaders: [
            { name: 'Content-Type', value: 'font/ttf' },
            { name: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
            { name: 'Access-Control-Allow-Origin', value: '*' },
          ],
          body: buf.toString('base64'),
        });
      } catch {
        await this.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {});
      }
    });
    await this.send('Fetch.enable', {
      patterns: [{ urlPattern: `*${FONT_URL_PREFIX}*`, requestStage: 'Request' }],
    }).catch(() => {});
  }

  async enableConfigBinding(onConfigChange) {
    if (this.bindingRegistered) return;
    this.bindingRegistered = true;
    await this.send('Runtime.enable');
    await this.send('Runtime.addBinding', { name: CONFIG_BINDING_NAME });
    this.on('Runtime.bindingCalled', ({ name, payload }) => {
      if (name !== CONFIG_BINDING_NAME || typeof onConfigChange !== 'function') return;
      try {
        const parsed = JSON.parse(payload);
        onConfigChange(parsed);
      } catch {}
    });
  }

  async enableTranslateBinding(onTranslateRequest) {
    if (this.translateBindingRegistered) return;
    this.translateBindingRegistered = true;
    await this.send('Runtime.enable').catch(() => {});
    await this.send('Runtime.addBinding', { name: TRANSLATE_BINDING_NAME });
    this.on('Runtime.bindingCalled', async ({ name, payload }) => {
      if (name !== TRANSLATE_BINDING_NAME || typeof onTranslateRequest !== 'function') return;
      try {
        const parsed = JSON.parse(payload);
        const texts = Array.isArray(parsed?.texts) ? parsed.texts : [];
        if (!texts.length) return;
        const emitChunk = (chunk) => {
          if (!chunk || Object.keys(chunk).length === 0 || this.closed) return;
          const json = JSON.stringify(chunk);
          this.evaluate(`(function(){if(typeof window.__agClaudeResolveTranslate==='function'){window.__agClaudeResolveTranslate(${json});}})()`).catch(() => {});
        };
        const result = await onTranslateRequest(texts, emitChunk);
        if (result && Object.keys(result).length > 0) {
          emitChunk(result);
        }
      } catch {}
    });
  }

  buildBootstrapExpression(bundle) {
    return compileBootstrapExpression(bundle);
  }

  async injectPrecompiled(expr, { persistAcrossReloads = false } = {}) {
    const res = await this.evaluate(expr);
    if (persistAcrossReloads && res && res.ok) {
      await this.send('Page.enable').catch(() => {});
      if (this.newDocScriptId) {
        await this.send('Page.removeScriptToEvaluateOnNewDocument', {
          identifier: this.newDocScriptId,
        }).catch(() => {});
      }
      const added = await this.send('Page.addScriptToEvaluateOnNewDocument', {
        source: expr,
      }).catch(() => null);
      this.newDocScriptId = added?.identifier || null;
    }
    return res;
  }

  async injectAll(bundle, { persistAcrossReloads = false } = {}) {
    const expr = compileBootstrapExpression(bundle);
    return this.injectPrecompiled(expr, { persistAcrossReloads });
  }

  async pushAnalytics(analyticsData) {
    const json = JSON.stringify(analyticsData);
    await this.evaluate(`(function() {
      var d = ${json};
      window.__agClaudeSkinData = d;
      if (window.__agClaudeSkin && typeof window.__agClaudeSkin.setData === 'function') {
        window.__agClaudeSkin.setData(d);
      }
    })()`).catch(() => {});
  }

  async removeAll() {
    if (this.newDocScriptId) {
      await this.send('Page.removeScriptToEvaluateOnNewDocument', {
        identifier: this.newDocScriptId,
      }).catch(() => {});
      this.newDocScriptId = null;
    }
    await this.evaluate(`(function() {
      if (window.__agClaudeSkin && typeof window.__agClaudeSkin.cleanup === 'function') {
        try { window.__agClaudeSkin.cleanup(); } catch (e) {}
      }
      if (window.__agI18n && typeof window.__agI18n.revert === 'function') {
        try { window.__agI18n.revert(); } catch (e) {}
      }
      var ids = ['ag-claude-skin-css', 'ag-claude-local-fonts', 'ag-custom-fonts', 'ag-mode-style'];
      for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (el) el.remove();
      }
      if (document.adoptedStyleSheets && window.__agClaudeAdoptedSheet) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function(s) {
          return s !== window.__agClaudeAdoptedSheet && s !== window.__agClaudeFontsSheet;
        });
      }
      delete window.__agClaudeAdoptedSheet;
      delete window.__agClaudeAdoptedCssText;
      delete window.__agClaudeFontsSheet;
      delete window.__agClaudeFontsHash;
      var nodes = document.querySelectorAll('[data-ag-plugin-ui="1"]');
      for (var j = 0; j < nodes.length; j++) nodes[j].remove();
      var root = document.documentElement;
      if (root) {
        var attrs = [
          'data-ag-disabled', 'data-ag-preset', 'data-ag-theme', 'data-ag-window-hidden',
          'data-ag-style', 'data-ag-latin', 'data-ag-cjk', 'data-ag-loader', 'data-ag-home-mode',
          'data-ag-sidebar-quota', 'data-ag-topbar-metrics', 'data-ag-step-bilingual',
          'data-ag-clawd', 'data-ag-patch'
        ];
        for (var k = 0; k < attrs.length; k++) root.removeAttribute(attrs[k]);
      }
      delete window.__agClaudeUiConfig;
      delete window.__agClaudeUiI18nPayload;
      try {
        var rawOrig = localStorage.getItem('__ag_claude_orig_native_theme');
        if (rawOrig && window.nativeStorage && typeof window.nativeStorage.updateItems === 'function') {
          var orig = JSON.parse(rawOrig);
          if (orig && typeof orig === 'object') {
            window.nativeStorage.updateItems(orig);
          }
          localStorage.removeItem('__ag_claude_orig_native_theme');
        }
      } catch (e) {}
      return { reverted: true };
    })()`).catch(() => {});
  }

  close() {
    if (!this.closed) {
      try { this.ws.close(); } catch {}
    }
  }
}

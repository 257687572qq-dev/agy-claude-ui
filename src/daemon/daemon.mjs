// daemon.mjs — Unified zero-tampering CDP hot-reload watcher & single-shot apply/revert controller
import { existsSync, mkdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../../scripts/build.mjs';
import { BrowserCdpMonitor, CdpSession, compileBootstrapExpression, discoverActiveCdpEndpoint } from './cdp-client.mjs';
import { getConfigPath, getPidPath, getStateDir, loadConfig, saveConfig, validateConfigKeyValue } from './config.mjs';
import { buildWenKaiFontFaceCss, findWenKaiFaces, loadLocalClaudeFontsBundle, loadServeableFontBundle } from './font-bridge.mjs';
import { getI18nPayloadForConfig } from './i18n-builder.mjs';
import { getDevToolsActivePortCandidates } from './platform.mjs';
import { createStepTranslator } from './step-translator.mjs';
import { createTokenBridge } from './token-bridge.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(__dirname, '..', '..');

export function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch {
    return false;
  }
}

export function readDaemonPid(homeDir = homedir()) {
  const file = getPidPath(homeDir);
  if (!existsSync(file)) return null;
  try {
    const pid = Number.parseInt(readFileSync(file, 'utf8').trim(), 10);
    if (isPidAlive(pid)) return pid;
    rmSync(file, { force: true });
    return null;
  } catch {
    return null;
  }
}

export function ensureBuiltAssets(rootDir = REPO_ROOT) {
  const cssPath = join(rootDir, 'dist', 'skin.css');
  const jsPath = join(rootDir, 'dist', 'skin.js');
  if (!existsSync(cssPath) || !existsSync(jsPath)) {
    build(rootDir);
  }
  return {
    css: readFileSync(cssPath, 'utf8'),
    js: readFileSync(jsPath, 'utf8'),
  };
}

export function composePayload({
  rootDir = REPO_ROOT,
  homeDir = homedir(),
  tokenBridge = null,
  useBridgedFonts = false,
} = {}) {
  const { css, js } = ensureBuiltAssets(rootDir);
  const config = loadConfig(homeDir);
  const i18nPayload = getI18nPayloadForConfig(config);
  let analyticsData = null;
  if (tokenBridge) {
    try {
      analyticsData = tokenBridge.getSnapshot();
    } catch {}
  }

  if (useBridgedFonts) {
    const served = loadServeableFontBundle({
      homeDir,
      includeClaude: config.latinFont === 'claude',
    });
    return {
      css,
      js,
      config,
      analyticsData,
      localFontsCss: '',
      localFontsHash: '',
      wenkaiFontsCss: '',
      bridgedFontsCss: served.css,
      wenkaiCount: served.wenkaiCount,
      anthropicFontCount: served.claudeCount,
      i18nPayload,
    };
  }

  const localFonts = config.latinFont === 'claude' ? loadLocalClaudeFontsBundle({ homeDir }) : { css: '', hash: '', count: 0 };
  const wenkaiFaces = findWenKaiFaces({ homeDir });
  const wenkaiFontsCss = wenkaiFaces.length ? buildWenKaiFontFaceCss(wenkaiFaces) : '';
  return {
    css,
    js,
    config,
    analyticsData,
    localFontsCss: localFonts.css,
    localFontsHash: localFonts.hash,
    wenkaiFontsCss,
    bridgedFontsCss: '',
    wenkaiCount: wenkaiFaces.length,
    anthropicFontCount: localFonts.count,
    i18nPayload,
  };
}

export async function applyOnce(opts = {}) {
  const homeDir = opts.homeDir || homedir();
  const rootDir = opts.rootDir || REPO_ROOT;
  const endpoint = await discoverActiveCdpEndpoint(opts);
  if (!endpoint) {
    return { ok: false, reason: 'NO_CDP_ENDPOINT', injected: 0 };
  }

  // Fast first paint without blocking on SQLite history scan
  const payload = composePayload({ rootDir, homeDir, tokenBridge: null });
  let injected = 0;
  const activeSessions = [];

  for (const page of endpoint.pages) {
    let session = null;
    try {
      session = await CdpSession.connect(page.webSocketDebuggerUrl);
      const res = await session.injectAll(payload, { persistAcrossReloads: false });
      if (res && res.ok) {
        injected += 1;
        activeSessions.push(session);
        session = null; // keep open briefly for analytics push
      }
    } catch {
      // Skip non-attachable page
    } finally {
      if (session) session.close();
    }
  }

  if (activeSessions.length > 0) {
    try {
      const tokenBridge = createTokenBridge({ cacheMs: 1500 });
      const snap = tokenBridge.getSnapshot();
      await Promise.all(activeSessions.map((s) => s.pushAnalytics(snap)));
    } catch {} finally {
      for (const s of activeSessions) s.close();
    }
  }

  return {
    ok: injected > 0,
    port: endpoint.port,
    source: endpoint.source,
    injected,
    style: payload.config.style,
    locale: payload.config.locale,
    wenkaiCount: payload.wenkaiCount,
    anthropicFontCount: payload.anthropicFontCount,
  };
}

export async function revertOnce(opts = {}) {
  const endpoint = await discoverActiveCdpEndpoint(opts);
  if (!endpoint) {
    return { ok: false, reason: 'NO_CDP_ENDPOINT', reverted: 0 };
  }
  let reverted = 0;
  for (const page of endpoint.pages) {
    let session = null;
    try {
      session = await CdpSession.connect(page.webSocketDebuggerUrl);
      await session.removeAll();
      reverted += 1;
    } catch {} finally {
      if (session) session.close();
    }
  }
  return { ok: reverted > 0, port: endpoint.port, reverted };
}

export async function startWatchDaemon(opts = {}) {
  const homeDir = opts.homeDir || homedir();
  const rootDir = opts.rootDir || REPO_ROOT;
  const log = opts.log || ((msg) => console.log(`[agy-claude-ui] ${msg}`));

  const existingPid = readDaemonPid(homeDir);
  if (existingPid && existingPid !== process.pid) {
    log(`守护进程已在运行 (PID ${existingPid})，跳过重复启动。`);
    return { alreadyRunning: true, pid: existingPid };
  }

  const stateDir = getStateDir(homeDir);
  mkdirSync(stateDir, { recursive: true });
  const pidFile = getPidPath(homeDir);
  writeFileSync(pidFile, `${process.pid}\n`, 'utf8');

  const tokenBridge = createTokenBridge({ cacheMs: 10000 });
  const stepTranslator = createStepTranslator({ homeDir });
  const attached = new Map(); // pageId -> CdpSession (only verified Antigravity shell windows)
  const ignoredTargets = new Set(); // non-shell local dev server pages
  let browserMonitor = null;
  let browserMonitorPort = null;
  let cachedAnalytics = null;
  let payload = composePayload({ rootDir, homeDir, tokenBridge: null, useBridgedFonts: true });
  payload.stepCacheMap = stepTranslator.getCacheSnapshot();
  let cachedBootstrapExpr = compileBootstrapExpression(payload);
  let lastLoggedPort = null;
  let busy = false;
  let burstTimers = [];

  function rebuildInMemoryPayload() {
    payload = composePayload({ rootDir, homeDir, tokenBridge: null, useBridgedFonts: true });
    payload.analyticsData = cachedAnalytics;
    payload.stepCacheMap = stepTranslator.getCacheSnapshot();
    cachedBootstrapExpr = compileBootstrapExpression(payload);
  }

  async function refreshAnalyticsInBackground() {
    try {
      cachedAnalytics = tokenBridge.getSnapshot();
      payload.analyticsData = cachedAnalytics;
      cachedBootstrapExpr = compileBootstrapExpression(payload);
      const sessions = [...attached.values()].filter((s) => s && !s.closed);
      if (sessions.length) {
        await Promise.all(sessions.map((s) => s.pushAnalytics(cachedAnalytics)));
      }
    } catch {}
  }

  async function broadcastReinject(rebuildBundle = false) {
    if (rebuildBundle) {
      try {
        build(rootDir);
      } catch (err) {
        log(`重新编译失败，保留上一可用版本: ${err.message}`);
        return;
      }
    }
    rebuildInMemoryPayload();
    const sessions = [...attached.values()].filter((s) => s && !s.closed);
    await Promise.all(
      sessions.map((s) =>
        payload.config.enabled === false
          ? s.removeAll().catch(() => {})
          : s.injectPrecompiled(cachedBootstrapExpr, { persistAcrossReloads: true }).catch(() => {}),
      ),
    );
    log(`已热同步至 ${sessions.length} 个活动窗口 (风格=${payload.config.style}, 字体=${payload.config.cjkFont}, 语言=${payload.config.locale}, 首页=${payload.config.homeMode})`);
  }

  function handleBindingConfigChange(msg) {
    if (!msg || typeof msg !== 'object') return;
    const patch = {};
    for (const [k, v] of Object.entries(msg)) {
      if (validateConfigKeyValue(k, v)) {
        patch[k] = v;
      }
    }
    if (Object.keys(patch).length === 0) return;
    saveConfig(patch, homeDir);
    broadcastReinject(false).catch(() => {});
  }

  async function attachPage(page) {
    if (!page || !page.id || attached.has(page.id) || ignoredTargets.has(page.id)) return;
    attached.set(page.id, null);
    try {
      const session = await CdpSession.connect(page.webSocketDebuggerUrl, 2000);
      // Register RAM Font Fetch server + Config/Translate Bindings BEFORE first CSS evaluation
      await Promise.all([
        session.enableFontIntercept({ homeDir, includeClaude: payload.config.latinFont === 'claude' }),
        session.enableConfigBinding(handleBindingConfigChange),
        session.enableTranslateBinding((texts, emitChunk) => stepTranslator.translateStreaming(texts, emitChunk)),
      ]);

      if (payload.config.enabled !== false) {
        const res = await session.injectPrecompiled(cachedBootstrapExpr, { persistAcrossReloads: true });
        if (!res || !res.ok) {
          ignoredTargets.add(page.id);
          attached.delete(page.id);
          session.close();
          return;
        }
        if (cachedAnalytics) {
          session.pushAnalytics(cachedAnalytics).catch(() => {});
        }
      }

      attached.set(page.id, session);
      session.onClose = () => {
        attached.delete(page.id);
      };
      log(`已零延迟挂载主窗口: ${(page.title || 'Antigravity').slice(0, 48)}`);
    } catch {
      const cur = attached.get(page.id);
      if (cur) cur.close();
      attached.delete(page.id);
    }
  }

  async function ensureBrowserMonitor(endpoint) {
    if (browserMonitor && browserMonitorPort === endpoint.port && !browserMonitor.session.closed) {
      return;
    }
    if (browserMonitor) {
      try { browserMonitor.close(); } catch {}
      browserMonitor = null;
      browserMonitorPort = null;
    }
    try {
      browserMonitor = await BrowserCdpMonitor.connect(endpoint.browserWsUrl, endpoint.port, {
        host: opts.host || '127.0.0.1',
        onCandidate: (pageLike) => {
          attachPage(pageLike).catch(() => {});
        },
        onClose: () => {
          browserMonitor = null;
          browserMonitorPort = null;
        },
      });
      browserMonitorPort = endpoint.port;
    } catch {}
  }

  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const endpoint = await discoverActiveCdpEndpoint(opts);
      if (!endpoint) return;
      if (endpoint.port !== lastLoggedPort) {
        log(`已自动发现 CDP 端口 ${endpoint.port} (${endpoint.source})`);
        lastLoggedPort = endpoint.port;
        ignoredTargets.clear();
      }
      await ensureBrowserMonitor(endpoint);
      const unattached = endpoint.pages.filter((p) => !attached.has(p.id) && !ignoredTargets.has(p.id));
      if (unattached.length > 0) {
        await Promise.all(unattached.map(attachPage));
      }
    } finally {
      busy = false;
    }
  }

  function triggerStartupBurst() {
    for (const t of burstTimers) clearTimeout(t);
    burstTimers = [];
    for (const delayMs of [0, 45, 110, 220, 420, 800, 1400]) {
      burstTimers.push(
        setTimeout(() => {
          tick().catch(() => {});
        }, delayMs),
      );
    }
  }

  const analyticsTimer = setInterval(refreshAnalyticsInBackground, 25_000);
  const pollTimer = setInterval(tick, 3000);

  const watchers = [];
  let debounceTimer = null;
  function scheduleReload(rebuild) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      broadcastReinject(rebuild).catch(() => {});
    }, 150);
  }

  // Event-driven <2ms watch on DevToolsActivePort parent directories for instant Antigravity restart detection!
  const watchedPortDirs = new Set();
  for (const portCandidate of getDevToolsActivePortCandidates({ homeDir })) {
    const parentDir = dirname(portCandidate);
    if (!parentDir || watchedPortDirs.has(parentDir) || !existsSync(parentDir)) continue;
    watchedPortDirs.add(parentDir);
    try {
      watchers.push(
        watch(parentDir, (_evt, filename) => {
          if (!filename || String(filename).toLowerCase().includes('devtoolsactiveport')) {
            triggerStartupBurst();
          }
        }),
      );
    } catch {}
  }

  for (const subDir of [join(rootDir, 'src', 'styles'), join(rootDir, 'src', 'runtime')]) {
    if (existsSync(subDir)) {
      try {
        watchers.push(watch(subDir, () => scheduleReload(true)));
      } catch {}
    }
  }
  try {
    watchers.push(
      watch(stateDir, (_evt, filename) => {
        if (!filename || filename === 'config.json') {
          scheduleReload(false);
        }
      }),
    );
  } catch {}

  function shutdown() {
    clearInterval(pollTimer);
    clearInterval(analyticsTimer);
    clearTimeout(debounceTimer);
    for (const t of burstTimers) clearTimeout(t);
    burstTimers = [];
    if (browserMonitor) {
      try { browserMonitor.close(); } catch {}
      browserMonitor = null;
    }
    for (const w of watchers) {
      try { w.close(); } catch {}
    }
    for (const s of attached.values()) {
      if (s) s.close();
    }
    attached.clear();
    try {
      if (existsSync(pidFile)) {
        const cur = Number.parseInt(readFileSync(pidFile, 'utf8').trim(), 10);
        if (cur === process.pid) rmSync(pidFile, { force: true });
      }
    } catch {}
  }

  process.on('unhandledRejection', (err) => {
    log(`忽略未捕获异步异常: ${err?.message || err}`);
  });
  process.on('uncaughtException', (err) => {
    log(`捕获运行时异常（守护进程保持在线）: ${err?.message || err}`);
  });
  process.on('SIGINT', () => { shutdown(); process.exit(0); });
  process.on('SIGTERM', () => { shutdown(); process.exit(0); });
  process.on('exit', shutdown);

  log(`Pure Claude UI 守护已启动 (PID ${process.pid}, 配置=${getConfigPath(homeDir)})`);
  await tick();
  setTimeout(refreshAnalyticsInBackground, 150);

  return { pid: process.pid, shutdown };
}

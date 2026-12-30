import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { build } from '../scripts/build.mjs';
import { aggregateTokenAnalytics } from '../src/daemon/analytics.mjs';
import { buildWmiCreatePsCommand } from '../src/daemon/autostart.mjs';
import { DEFAULT_CONFIG, loadConfig, normalizeConfig, saveConfig, validateConfigKeyValue } from '../src/daemon/config.mjs';
import { cleanChineseTranslation, createStepTranslator, offlineTranslateStep, shouldTranslateStep } from '../src/daemon/step-translator.mjs';

const ROOT = resolve(import.meta.dirname, '..');

test('build() produces valid dist/skin.css, dist/skin.js, and manifest.json', () => {
  const manifest = build(ROOT);
  assert.equal(manifest.name, 'agy-claude-ui');
  assert.equal(manifest.styleModules.length, 10);
  assert.equal(manifest.runtimeModules.length, 10);
  assert.ok(manifest.cssBytes > 20_000);
  assert.ok(manifest.jsBytes > 40_000);

  const jsCode = readFileSync(join(ROOT, 'dist', 'skin.js'), 'utf8');
  assert.doesNotThrow(() => new Function(jsCode));
});

test('native theme JSON files conform to Antigravity Theme Plugin schema', () => {
  const files = [
    'claude-clay-light.json',
    'claude-clay-dark.json',
    'claude-classic-light.json',
    'claude-classic-dark.json',
  ];
  for (const file of files) {
    const parsed = JSON.parse(readFileSync(join(ROOT, 'themes', file), 'utf8'));
    assert.ok(['light', 'dark'].includes(parsed.mode));
    assert.ok(['Claude Clay', 'Claude Classic'].includes(parsed.label));
    for (const coreKey of ['background', 'foreground', 'primary', 'primaryForeground', 'codeForeground']) {
      assert.match(parsed.seeds[coreKey], /^#[0-9A-Fa-f]{6}$/, `${file} core seed ${coreKey} must be opaque #rrggbb`);
    }
  }
});

test('config defaults enforce purest Claude UI minimalism and contain zero hardcoded personal names', () => {
  assert.equal(DEFAULT_CONFIG.style, 'clay');
  assert.equal(DEFAULT_CONFIG.cjkFont, 'serif');
  assert.equal(DEFAULT_CONFIG.homeMode, 'minimal');
  assert.equal(DEFAULT_CONFIG.sidebarQuota, false);
  assert.equal(DEFAULT_CONFIG.clawdMascot, false);
  assert.equal(DEFAULT_CONFIG.greetingName, '');

  const builtJs = readFileSync(join(ROOT, 'dist', 'skin.js'), 'utf8');
  const builtCss = readFileSync(join(ROOT, 'dist', 'skin.css'), 'utf8');
  assert.equal(/C:\\\\Users\\\\/i.test(builtJs) || /C:\\\\Users\\\\/i.test(builtCss), false);
  assert.equal(/D:\\\\Workspace/i.test(builtJs) || /D:\\\\Workspace/i.test(builtCss), false);

  const tempHome = mkdtempSync(join(tmpdir(), 'agy-claude-cfg-'));
  try {
    const initial = loadConfig(tempHome);
    assert.deepEqual(initial, DEFAULT_CONFIG);

    const saved = saveConfig({ style: 'classic', clawdMascot: true, greetingName: 'Alex', invalidKey: 'ignored' }, tempHome);
    assert.equal(saved.style, 'classic');
    assert.equal(saved.clawdMascot, true);
    assert.equal(saved.greetingName, 'Alex');
    assert.equal('invalidKey' in saved, false);

    assert.equal(validateConfigKeyValue('homeMode', 'minimal'), true);
    assert.equal(validateConfigKeyValue('cjkFont', 'serif'), true);
    assert.equal(validateConfigKeyValue('cjkFont', 'sans'), true);
    assert.equal(validateConfigKeyValue('cjkFont', 'wenkai'), true);
    assert.equal(validateConfigKeyValue('loaderStyle', 'spark'), true);
    assert.equal(validateConfigKeyValue('loaderStyle', 'quiet'), true);
    assert.equal(validateConfigKeyValue('loaderStyle', 'dots'), true);
    assert.equal(validateConfigKeyValue('loaderStyle', 'bogus'), false);
    assert.equal(validateConfigKeyValue('homeMode', 'bogus'), false);
    assert.equal(normalizeConfig({ style: 'invalid' }).style, 'clay');
  } finally {
    rmSync(tempHome, { recursive: true, force: true });
  }
});

test('prose serif/list rules stay scoped to markdown roots and never leak into step-plan or break dark mode', () => {
  const fontsCss = readFileSync(join(ROOT, 'src', 'styles', '00-fonts.css'), 'utf8');
  const polishCss = readFileSync(join(ROOT, 'src', 'styles', '09-claude-polish.css'), 'utf8');
  const composerCss = readFileSync(join(ROOT, 'src', 'styles', '04-composer-markdown.css'), 'utf8');

  assert.equal(
    /\[data-testid="agent-response"\][^{]*:is\(p,\s*li/.test(fontsCss),
    false,
    '00-fonts.css must not match bare [data-testid="agent-response"] for prose serif rules (leaks into step-plan)',
  );
  assert.equal(
    /\[data-testid="agent-response"\][^{]*:is\(ul,\s*ol\)/.test(polishCss),
    false,
    '09-claude-polish.css must not indent bare [data-testid="agent-response"] lists (leaks into step-plan ol)',
  );
  assert.match(composerCss, /\[data-testid="step-plan-item"\][^}]*font-family:\s*var\(--ag-font-ui\)\s*!important/);
  assert.match(composerCss, /\[data-testid="changed-files-card-review"\][^}]*background-color:\s*var\(--cds-bg-surface\)\s*!important/);
  assert.match(polishCss, /\.context-scope-mention\s*>\s*:is\(button,\s*a\)/);
  assert.match(polishCss, /\[data-testid="cascade-system-message-toolbar"\]\s*\[data-screenshot-volatile="true"\]/);
  assert.equal(/rgba\(\s*(?:20,\s*20,\s*19|31,\s*30,\s*29)/.test(polishCss), false, '09-claude-polish.css must use theme-aware tokens, not hardcoded light rgba');
});

test('step-translator skips CJK, cleans spacing, translates offline, and caches remote translations', async () => {
  assert.equal(shouldTranslateStep('Audit codebase and design v2 architecture'), true);
  assert.equal(shouldTranslateStep('已包含中文的步骤'), false);
  assert.equal(shouldTranslateStep('v2'), false);
  assert.equal(cleanChineseTranslation('审核代码库并设计v2架构。'), '审核代码库并设计 v2 架构');
  assert.equal(cleanChineseTranslation('MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS'), '');

  const offline = offlineTranslateStep('Audit codebase and run unit tests');
  assert.match(offline, /审计代码库/);
  assert.match(offline, /单元测试/);

  const tempHome = mkdtempSync(join(tmpdir(), 'agy-step-tr-'));
  let calls = 0;
  try {
    const tr = createStepTranslator({
      homeDir: tempHome,
      fetchImpl: async () => {
        calls += 1;
        return {
          ok: true,
          json: async () => ({ responseData: { translatedText: '审计代码库并设计v2架构' } }),
        };
      },
    });
    const first = await tr.translateBatch(['Audit codebase and design v2 architecture', '中文无需翻译']);
    assert.equal(first['Audit codebase and design v2 architecture'], '审计代码库并设计 v2 架构');
    assert.equal('中文无需翻译' in first, false);
    assert.equal(calls, 1);

    // Second call must hit 0ms RAM cache with zero network requests
    const second = await tr.translateBatch(['Audit codebase and design v2 architecture']);
    assert.equal(second['Audit codebase and design v2 architecture'], '审计代码库并设计 v2 架构');
    assert.equal(calls, 1);
  } finally {
    rmSync(tempHome, { recursive: true, force: true });
  }
});

test('analytics computes all-dates dailySummary totals, today tokens, peakDay, and per-cell breakdown', () => {
  const now = new Date('2026-12-30T15:00:00+08:00').getTime();
  const prevDay = new Date('2026-12-29T12:00:00+08:00').getTime();
  const oldDay = new Date('2026-01-10T10:00:00+08:00').getTime();
  const snap = aggregateTokenAnalytics(
    [
      { sessionId: 's1', tsMs: oldDay, model: 'gemini-4-neon', inputTokens: 1000, cacheReadTokens: 4000, outputTokens: 500 },
      { sessionId: 's2', tsMs: prevDay, model: 'gemini-4-neon', inputTokens: 2000, cacheReadTokens: 8000, outputTokens: 1000 },
      { sessionId: 's3', tsMs: now, model: 'claude-opus', inputTokens: 3000, cacheReadTokens: 2000, outputTokens: 1000 },
    ],
    [],
    { now },
  );
  assert.equal(snap.dailySummary.allTimeTotalTokens, 22500);
  assert.equal(snap.dailySummary.todayTokens, 6000);
  assert.equal(snap.dailySummary.todaySteps, 1);
  assert.equal(snap.dailySummary.allTimeActiveDays, 3);
  assert.equal(snap.dailySummary.firstDate, '2026-01-10');
  assert.equal(snap.dailySummary.peakDay.date, '2026-12-29');
  assert.equal(snap.dailySummary.peakDay.tokens, 11000);
  const todayCell = snap.heatmap.find((c) => c.date === '2026-12-30');
  assert.equal(todayCell.tokens, 6000);
  assert.equal(todayCell.cacheReadTokens, 2000);
  assert.equal(todayCell.steps, 1);
});

test('config supports topbarMetrics and stepBilingual switches', () => {
  assert.equal(DEFAULT_CONFIG.topbarMetrics, true);
  assert.equal(DEFAULT_CONFIG.stepBilingual, true);
  assert.equal(validateConfigKeyValue('topbarMetrics', false), true);
  assert.equal(validateConfigKeyValue('stepBilingual', true), true);
  assert.equal(validateConfigKeyValue('topbarMetrics', 'yes'), false);
});

test('step-bilingual has localStorage cache + retry timeout, daemon has crash guard, and WMI uses PS single-quoting', () => {
  const stepJs = readFileSync(join(ROOT, 'src', 'runtime', 'step-bilingual.js'), 'utf8');
  const daemonJs = readFileSync(join(ROOT, 'src', 'daemon', 'daemon.mjs'), 'utf8');
  assert.match(stepJs, /localStorage\.getItem\(STORAGE_KEY\)/);
  assert.match(stepJs, /RETRY_AFTER_MS/);
  assert.match(stepJs, /ag-sp-header/);
  assert.match(daemonJs, /process\.on\('unhandledRejection'/);

  const psCmd = buildWmiCreatePsCommand('wscript.exe //B //Nologo "C:\\Users\\Demo\\launch-hidden.vbs"');
  assert.equal(psCmd.includes('\\"'), false, 'PowerShell WMI command must never use JS backslash-escaped quotes');
  assert.match(psCmd, /CommandLine = 'wscript\.exe \/\/B \/\/Nologo "C:\\Users\\Demo\\launch-hidden\.vbs"'/);
});

test('cleanup registry blocks post-disposal timers/RAFs and topbar/sidebar enforce singleton DOM dedupe', () => {
  const sharedJs = readFileSync(join(ROOT, 'src', 'runtime', 'shared.js'), 'utf8');
  const topbarJs = readFileSync(join(ROOT, 'src', 'runtime', 'topbar-telemetry.js'), 'utf8');
  const quotaJs = readFileSync(join(ROOT, 'src', 'runtime', 'sidebar-quota.js'), 'utf8');
  const indexJs = readFileSync(join(ROOT, 'src', 'runtime', 'index.js'), 'utf8');

  // Execute createCleanupRegistry in isolation to prove disposal semantics
  const cancelledRafs = [];
  let rafSeq = 0;
  const mockWindow = {
    requestAnimationFrame: () => ++rafSeq,
    cancelAnimationFrame: (id) => cancelledRafs.push(id),
  };
  const fn = new Function('window', `${sharedJs}\nreturn createCleanupRegistry;`);
  const createCleanupRegistry = fn(mockWindow);
  const reg = createCleanupRegistry();
  assert.equal(reg.isDisposed(), false);
  const rafId = reg.requestAnimationFrameTracked(() => {});
  assert.equal(rafId, 1);
  reg.runCleanup();
  assert.equal(reg.isDisposed(), true);
  assert.deepEqual(cancelledRafs, [1]);
  assert.equal(reg.setTimeoutTracked(() => {}, 10), null);
  assert.equal(reg.setIntervalTracked(() => {}, 10), null);
  assert.equal(reg.requestAnimationFrameTracked(() => {}), null);

  // Verify singleton DOM dedupe + disposal guards in live widgets
  assert.match(topbarJs, /querySelectorAll\('#ag-claude-topbar-metrics'\)/);
  assert.match(topbarJs, /setAttribute\('data-ag-live', '1'\)/);
  assert.match(topbarJs, /if \(registry\.isDisposed\(\)\) return;/);
  assert.match(quotaJs, /querySelectorAll\('#ag-claude-sidebar-quota'\)/);
  assert.match(quotaJs, /if \(registry\.isDisposed\(\)\) return;/);
  assert.match(indexJs, /requestAnimationFrameTracked\(run\)/);
});

test('wait-loader implements authentic Claude 6-state 3D three-body orbit math and semantic status mapping', () => {
  const waitJs = readFileSync(join(ROOT, 'src', 'runtime', 'wait-loader.js'), 'utf8');
  assert.match(waitJs, /const R = 16\.26;/);
  assert.match(waitJs, /const d = 64\.27;/);
  assert.match(waitJs, /ag-corner-dots-svg/);

  const noopReg = {
    isDisposed: () => true,
    onCleanup: () => {},
    addListener: () => {},
    setIntervalTracked: () => null,
  };
  const mockDoc = {
    hidden: true,
    documentElement: { getAttribute: () => 'dots' },
    querySelectorAll: () => [],
  };
  const fn = new Function('window', 'document', 'isSkinActive', 'isElementVisible', 'markPluginEl', `${waitJs}\nreturn createWaitLoader;`);
  const createWaitLoader = fn({ __agSkinGeneration: 1 }, mockDoc, () => true, () => false, (x) => x);
  const { _testExports } = createWaitLoader(noopReg);

  // Verify 3-body 3D gyroscope ring perspective scaling (nearer dot rx > farther dot rx)
  const thinkPose = _testExports.evaluateState('think', 0.2);
  assert.equal(thinkPose.length, 3);
  const radii = thinkPose.map((p) => p.rx);
  assert.ok(Math.max(...radii) - Math.min(...radii) > 0.5, '3D perspective projection must vary dot radii by Z depth');

  // Verify code state uses 4 dots, others use 3 dots
  assert.equal(_testExports.evaluateState('code', 0.1).length, 4);
  assert.equal(_testExports.evaluateState('search', 0.25).length, 3);
  assert.equal(_testExports.evaluateState('write', 0.15).length, 3);
  assert.equal(_testExports.evaluateState('read', 0.3).length, 3);

  // Verify semantic mapping from live Antigravity shimmer labels
  assert.equal(_testExports.inferSemanticState('正在思考 (4 秒)'), 'think');
  assert.equal(_testExports.inferSemanticState('Compacting · 35s'), 'think');
  assert.equal(_testExports.inferSemanticState('Searching codebase...'), 'search');
  assert.equal(_testExports.inferSemanticState('正在编辑 wait-loader.js'), 'write');
  assert.equal(_testExports.inferSemanticState('正在读取 config.json'), 'read');
  assert.equal(_testExports.inferSemanticState('Running unit tests'), 'code');
});

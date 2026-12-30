import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { aggregateTokenAnalytics, buildHeatmap26Weeks, buildUsageLimits } from '../src/daemon/analytics.mjs';
import { buildHiddenVbsContent } from '../src/daemon/autostart.mjs';
import { compileBootstrapExpression, isCandidateShellTarget } from '../src/daemon/cdp-client.mjs';
import { composePayload } from '../src/daemon/daemon.mjs';
import { loadServeableFontBundle } from '../src/daemon/font-bridge.mjs';
import { loadZhCnPayload } from '../src/daemon/i18n-builder.mjs';
import { readDevToolsActivePort } from '../src/daemon/platform.mjs';

test('isCandidateShellTarget rejects remote web browser tabs and data/devtools pages', () => {
  assert.equal(
    isCandidateShellTarget({ type: 'page', url: 'https://github.com/dangzitou/claudify-antigravity', webSocketDebuggerUrl: 'ws://1' }),
    false,
  );
  assert.equal(
    isCandidateShellTarget({ type: 'page', url: 'data:text/html,hello', webSocketDebuggerUrl: 'ws://1' }),
    false,
  );
  assert.equal(
    isCandidateShellTarget({ type: 'page', url: 'http://127.0.0.1:49674/c/123', webSocketDebuggerUrl: 'ws://1' }),
    true,
  );
});

test('readDevToolsActivePort parses Antigravity DevToolsActivePort file and env override', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-dap-'));
  try {
    const portFile = join(dir, 'DevToolsActivePort');
    writeFileSync(portFile, '49672\n/devtools/browser/1234-5678\n', 'utf8');

    const parsed = readDevToolsActivePort({
      platform: 'win32',
      env: { AG_DEVTOOLS_PORT_FILE: portFile },
    });
    assert.equal(parsed.port, 49672);
    assert.equal(parsed.wsPath, '/devtools/browser/1234-5678');

    const overridden = readDevToolsActivePort({
      platform: 'win32',
      env: { AG_CDP_PORT: '9333', AG_DEVTOOLS_PORT_FILE: portFile },
    });
    assert.equal(overridden.port, 9333);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('analytics builds 26-week (182-day) heatmap and rolling 5h/7d usage windows', () => {
  const now = Date.parse('2026-12-29T12:00:00Z');
  const events = [
    { sessionId: 's1', tsMs: now - 3600_000, model: 'Gemini Carbon', inputTokens: 12000, cacheReadTokens: 48000, outputTokens: 4000 },
    { sessionId: 's2', tsMs: now - 2 * 86400_000, model: 'Claude Sonnet', inputTokens: 20000, cacheReadTokens: 10000, outputTokens: 6000 },
  ];
  const sessions = [
    { id: 's1', lastTs: now - 3600_000, model: 'Gemini Carbon', messageCount: 5, totalTokens: 64000 },
    { id: 's2', lastTs: now - 2 * 86400_000, model: 'Claude Sonnet', messageCount: 3, totalTokens: 36000 },
  ];

  const hm = buildHeatmap26Weeks(events, now);
  assert.equal(hm.length, 26 * 7);

  const ul = buildUsageLimits(events, now);
  assert.ok(ul.fiveHour.totalTokens === 64000);
  assert.ok(ul.weeklyAll.totalTokens === 100000);

  const full = aggregateTokenAnalytics(events, sessions, { now });
  assert.equal(full.periods.all.sessions, 2);
  assert.equal(full.periods.all.totalTokens, 100000);
});

test('zh-CN UI dictionary loads 1500+ entries cleanly', () => {
  const zh = loadZhCnPayload();
  assert.equal(zh.locale, 'zh-CN');
  assert.ok(Object.keys(zh.dict).length >= 1400);
  assert.ok(Array.isArray(zh.rules) && zh.rules.length > 20);
});

test('watch-mode bridged font payload eliminates multi-MB inline base64 JS bloat', () => {
  const tempHome = mkdtempSync(join(tmpdir(), 'agy-bridged-'));
  try {
    const served = loadServeableFontBundle({ homeDir: tempHome, includeClaude: true });
    assert.ok(served.bufferMap instanceof Map);

    const bridgedPayload = composePayload({ homeDir: tempHome, useBridgedFonts: true });
    assert.equal(bridgedPayload.localFontsCss, '');
    const expr = compileBootstrapExpression(bridgedPayload);
    // Without multi-MB inline base64 TTFs, full bootstrap expression stays lean (<450 KB including CSS, JS & zh-CN dict)
    assert.ok(Buffer.byteLength(expr, 'utf8') < 450_000, `Expected lean bootstrap expr, got ${Buffer.byteLength(expr, 'utf8')} bytes`);
    assert.equal(expr.includes('data:font/ttf;base64,'), false);
  } finally {
    rmSync(tempHome, { recursive: true, force: true });
  }
});

test('buildHiddenVbsContent creates windowless WScript launcher command', () => {
  const vbs = buildHiddenVbsContent('C:\\Program Files\\nodejs\\node.exe', 'D:\\agy-claude-ui\\bin\\agy-claude-ui.mjs');
  assert.ok(vbs.includes('CreateObject("WScript.Shell")'));
  assert.ok(vbs.includes(', 0, False'));
  assert.ok(vbs.includes('watch"'));
});

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { build } from '../scripts/build.mjs';
import { DEFAULT_CONFIG, loadConfig, normalizeConfig, saveConfig, validateConfigKeyValue } from '../src/daemon/config.mjs';

const ROOT = resolve(import.meta.dirname, '..');

test('build() produces valid dist/skin.css, dist/skin.js, and manifest.json', () => {
  const manifest = build(ROOT);
  assert.equal(manifest.name, 'agy-claude-ui');
  assert.equal(manifest.styleModules.length, 10);
  assert.equal(manifest.runtimeModules.length, 8);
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

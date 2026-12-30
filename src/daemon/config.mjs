import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const STATE_DIR_NAME = '.agy-claude-ui';

// v2.0 Pure 1:1 Official Claude Desktop Defaults:
// - Zero clutter on Home ('minimal': pure organic Claude Starburst + greeting + composer)
// - Zero extra widgets in Sidebar (sidebarQuota: false, matching stock Claude Desktop)
// - Zero desktop pets (clawdMascot: false)
// - Default greetingName '' (auto-detects from native Antigravity greeting or falls back cleanly)
export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  style: 'clay',          // 'clay' (Official Claude Warm Parchment #FAF9F5 / #21201E) | 'classic' (#FCFCFB / #151515)
  colorMode: 'auto',      // 'auto' | 'light' | 'dark'
  latinFont: 'claude',    // 'claude' (Anthropic Sans UI + Editorial Serif replies) | 'system'
  cjkFont: 'serif',       // 'serif' (1:1 官方编辑衬线 Source Serif 4 + 思源宋体) | 'sans' (现代无衬线) | 'wenkai' (霞鹜文楷)
  loaderStyle: 'spark',   // 'spark' (官方 Claude 品牌星芒) | 'quiet' (官方静默三点波浪) | 'dots' (四车道律动圆点)
  locale: 'zh-CN',        // 'zh-CN' | 'en'
  homeMode: 'minimal',    // 'minimal' (1:1 官方 Claude 纯净首页) | 'capsule' | 'expanded'
  sidebarQuota: false,    // 默认关闭侧栏附加进度条，100% 还原官方 Claude 侧边栏
  clawdMascot: false,     // 默认关闭像素螃蟹
  greetingName: '',       // 首页问候自定义称呼（留空自动识别原生昵称）
});

const ALLOWED_ENUMS = {
  style: new Set(['clay', 'classic']),
  colorMode: new Set(['auto', 'light', 'dark']),
  latinFont: new Set(['claude', 'system']),
  cjkFont: new Set(['serif', 'sans', 'wenkai', 'system']),
  loaderStyle: new Set(['spark', 'quiet', 'dots']),
  locale: new Set(['zh-CN', 'en']),
  homeMode: new Set(['minimal', 'capsule', 'expanded']),
};

const BOOLEAN_KEYS = new Set(['enabled', 'sidebarQuota', 'clawdMascot']);

export function getStateDir(homeDir = homedir()) {
  return process.env.AG_CLAUDE_UI_HOME || join(homeDir, STATE_DIR_NAME);
}

export function getConfigPath(homeDir = homedir()) {
  return join(getStateDir(homeDir), 'config.json');
}

export function getPidPath(homeDir = homedir()) {
  return join(getStateDir(homeDir), 'daemon.pid');
}

export function getFontsDir(homeDir = homedir()) {
  return join(getStateDir(homeDir), 'fonts');
}

export function normalizeConfig(raw = {}) {
  const out = { ...DEFAULT_CONFIG };
  if (!raw || typeof raw !== 'object') return out;

  for (const [key, allowed] of Object.entries(ALLOWED_ENUMS)) {
    if (typeof raw[key] === 'string' && allowed.has(raw[key])) {
      out[key] = raw[key];
    }
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof raw[key] === 'boolean') {
      out[key] = raw[key];
    }
  }
  if (typeof raw.greetingName === 'string') {
    out.greetingName = raw.greetingName.trim().slice(0, 40);
  }
  return out;
}

export function loadConfig(homeDir = homedir()) {
  const file = getConfigPath(homeDir);
  if (!existsSync(file)) return { ...DEFAULT_CONFIG };
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    return normalizeConfig(parsed);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(patch = {}, homeDir = homedir()) {
  const dir = getStateDir(homeDir);
  mkdirSync(dir, { recursive: true });
  const current = loadConfig(homeDir);
  const next = normalizeConfig({ ...current, ...patch });
  writeFileSync(getConfigPath(homeDir), JSON.stringify(next, null, 2) + '\n', 'utf8');
  return next;
}

export function validateConfigKeyValue(key, value) {
  if (key in ALLOWED_ENUMS) {
    return typeof value === 'string' && ALLOWED_ENUMS[key].has(value);
  }
  if (BOOLEAN_KEYS.has(key)) {
    return typeof value === 'boolean';
  }
  if (key === 'greetingName') {
    return typeof value === 'string' && value.length <= 40;
  }
  return false;
}

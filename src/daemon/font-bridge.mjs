// font-bridge.mjs — Zero-copy bridge for local Anthropic variable fonts & LXGW WenKai (SIL OFL)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { getFontsDir } from './config.mjs';

export const FONT_URL_PREFIX = '/__ag_claude_fonts/';

const INLINE_SERIF_FACES = [
  // Open-source Adobe Source Serif 4 (closest optical twin to Anthropic Serif, ~250KB each -> zero-race inline data URI)
  { re: /^SourceSerif4-Regular\.ttf$/i, family: 'Source Serif 4', weight: 400, style: 'normal' },
  { re: /^SourceSerif4-It\.ttf$/i, family: 'Source Serif 4', weight: 400, style: 'italic' },
  { re: /^SourceSerif4-Semibold\.ttf$/i, family: 'Source Serif 4', weight: 600, style: 'normal' },
  { re: /^SourceSerif4-Bold\.ttf$/i, family: 'Source Serif 4', weight: 700, style: 'normal' },
  { re: /^SourceSerif4Display-Regular\.ttf$/i, family: 'Source Serif 4 Display', weight: 400, style: 'normal' },
  { re: /^SourceSerif4Display-Semibold\.ttf$/i, family: 'Source Serif 4 Display', weight: 600, style: 'normal' },
];

const BRIDGED_FONT_FACES = [
  // Open-source LXGW WenKai (larger CJK TTFs -> served over CDP Fetch on demand)
  {
    re: /^LXGWWenKai(?:Lite)?-Regular\.ttf$/i,
    family: 'LXGW WenKai',
    weight: 400,
    style: 'normal',
    local: ['LXGW WenKai', 'LXGW WenKai Regular', 'LXGWWenKai-Regular', '霞鹜文楷'],
  },
  {
    re: /^LXGWWenKai(?:Lite)?-Medium\.ttf$/i,
    family: 'LXGW WenKai',
    weight: 500,
    style: 'normal',
    local: ['LXGW WenKai Medium', 'LXGWWenKai-Medium', '霞鹜文楷 Medium'],
  },
  {
    re: /^LXGWWenKaiMono(?:Lite)?-Regular\.ttf$/i,
    family: 'LXGW WenKai Mono',
    weight: 400,
    style: 'normal',
    local: ['LXGW WenKai Mono', 'LXGW WenKai Mono Regular', 'LXGWWenKaiMono-Regular', '霞鹜文楷等宽'],
  },
  {
    re: /^LXGWWenKaiMono(?:Lite)?-Medium\.ttf$/i,
    family: 'LXGW WenKai Mono',
    weight: 500,
    style: 'normal',
    local: ['LXGW WenKai Mono Medium', 'LXGWWenKaiMono-Medium', '霞鹜文楷等宽 Medium'],
  },
];

let cachedAnthropicKey = '';
let cachedAnthropicBundle = null;
let cachedServeKey = '';
let cachedServeBundle = null;

function hasAnthropicFontFiles(dir) {
  if (!dir || !existsSync(dir)) return false;
  try {
    return readdirSync(dir).some((n) => /\.(ttf|woff2)$/i.test(n) && /anthropic/i.test(n));
  } catch {
    return false;
  }
}

export function findLocalClaudeFontsDir({
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
} = {}) {
  const candidates = [];
  if (env.AG_CLAUDE_FONTS_DIR) candidates.push(env.AG_CLAUDE_FONTS_DIR);
  candidates.push(getFontsDir(homeDir));
  candidates.push(join(homeDir, '.antigravity-claude-theme', 'fonts'));

  if (platform === 'darwin') {
    candidates.push('/Applications/Claude.app/Contents/Resources/fonts');
    candidates.push(join(homeDir, 'Applications', 'Claude.app', 'Contents', 'Resources', 'fonts'));
  } else if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA || join(homeDir, 'AppData', 'Local');
    const anthropicDir = join(localAppData, 'AnthropicClaude');
    if (existsSync(anthropicDir)) {
      try {
        const subs = readdirSync(anthropicDir).filter((n) => /^app-/i.test(n)).sort().reverse();
        for (const sub of subs) {
          candidates.push(join(anthropicDir, sub, 'resources', 'fonts'));
        }
      } catch {}
    }
    candidates.push(join(localAppData, 'Programs', 'Claude', 'resources', 'fonts'));
  } else {
    candidates.push(join(homeDir, '.local', 'share', 'claude', 'fonts'));
    candidates.push('/usr/lib/claude/resources/fonts');
  }

  return candidates.find((d) => hasAnthropicFontFiles(d)) || null;
}

function classifyAnthropicFaces(filename) {
  if (/AnthropicSerif.*Roman/i.test(filename)) {
    return [
      { family: 'Anthropic Serif', style: 'normal', weight: '100 900' },
      { family: 'Anthropic Serif Display', style: 'normal', weight: '100 900' },
    ];
  }
  if (/AnthropicSerif.*Italic/i.test(filename)) {
    return [{ family: 'Anthropic Serif', style: 'italic', weight: '100 900' }];
  }
  if (/AnthropicSans.*Roman/i.test(filename)) {
    return [{ family: 'Anthropic Sans', style: 'normal', weight: '100 900' }];
  }
  if (/AnthropicSans.*Italic/i.test(filename)) {
    return [{ family: 'Anthropic Sans', style: 'italic', weight: '100 900' }];
  }
  if (/AnthropicMono.*Roman/i.test(filename)) {
    return [{ family: 'Anthropic Mono', style: 'normal', weight: '100 900' }];
  }
  return [];
}

export function loadLocalClaudeFontsBundle(opts = {}) {
  const dir = findLocalClaudeFontsDir(opts);
  const items = [];

  if (dir) {
    try {
      const files = readdirSync(dir).filter((n) => /\.(ttf|woff2)$/i.test(n) && /anthropic/i.test(n)).sort();
      for (const name of files) {
        const faces = classifyAnthropicFaces(name);
        if (faces.length) items.push({ file: join(dir, name), name, faces });
      }
    } catch {}
  }

  // Always include lightweight local Source Serif 4 (if present in user/system font dirs) as zero-race inline data URIs
  const seenSerif = new Set();
  for (const fontDir of getSystemFontDirs(opts)) {
    if (!fontDir || !existsSync(fontDir)) continue;
    let names = [];
    try { names = readdirSync(fontDir); } catch { continue; }
    for (const name of names) {
      const face = INLINE_SERIF_FACES.find((f) => f.re.test(name));
      if (!face) continue;
      const key = `${face.family}:${face.weight}:${face.style}`;
      if (seenSerif.has(key)) continue;
      seenSerif.add(key);
      items.push({ file: join(fontDir, name), name, faces: [face] });
    }
  }

  if (!items.length) return { css: '', hash: '', count: 0, dir: null };

  const statParts = [];
  for (const it of items) {
    try {
      const st = statSync(it.file);
      statParts.push(`${it.name}:${st.size}:${Math.trunc(st.mtimeMs)}`);
    } catch {}
  }
  if (!statParts.length) return { css: '', hash: '', count: 0, dir: null };

  const cacheKey = `${dir || 'system'}|${statParts.join('|')}`;
  if (cachedAnthropicBundle && cachedAnthropicKey === cacheKey) {
    return cachedAnthropicBundle;
  }

  const rules = [];
  let loadedCount = 0;
  for (const it of items) {
    const isWoff2 = it.name.toLowerCase().endsWith('.woff2');
    const mime = isWoff2 ? 'font/woff2' : 'font/ttf';
    const format = isWoff2 ? 'woff2' : 'truetype';
    let b64 = '';
    try {
      b64 = readFileSync(it.file).toString('base64');
    } catch {
      continue;
    }
    if (!b64) continue;
    loadedCount += 1;
    for (const face of it.faces) {
      rules.push(
        `@font-face {\n  font-family: '${face.family}';\n  font-style: ${face.style};\n  font-weight: ${face.weight};\n  font-display: swap;\n  src: url('data:${mime};base64,${b64}') format('${format}');\n}`,
      );
    }
  }

  const css = rules.join('\n');
  const hash = rules.length ? createHash('sha256').update(`v2|${cacheKey}`).digest('hex').slice(0, 16) : '';
  const result = { css, hash, count: loadedCount, dir };
  cachedAnthropicKey = cacheKey;
  cachedAnthropicBundle = result;
  return result;
}

export function getSystemFontDirs({
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
} = {}) {
  const dirs = [getFontsDir(homeDir)];
  if (platform === 'darwin') {
    dirs.push(join(homeDir, 'Library', 'Fonts'), '/Library/Fonts');
  } else if (platform === 'win32') {
    dirs.push(
      join(env.LOCALAPPDATA || join(homeDir, 'AppData', 'Local'), 'Microsoft', 'Windows', 'Fonts'),
      join(env.WINDIR || 'C:\\Windows', 'Fonts'),
    );
  } else {
    dirs.push(join(homeDir, '.local', 'share', 'fonts'), '/usr/share/fonts');
  }
  return dirs;
}

export function findBridgedFaces(opts = {}) {
  const found = new Map();
  for (const dir of getSystemFontDirs(opts)) {
    if (!dir || !existsSync(dir)) continue;
    let names = [];
    try {
      names = readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const face = BRIDGED_FONT_FACES.find((f) => f.re.test(name));
      const key = face ? `${face.family}:${face.weight}:${face.style || 'normal'}` : '';
      if (face && !found.has(key)) {
        found.set(key, { ...face, file: join(dir, name), name });
      }
    }
  }
  return [...found.values()];
}

export function findWenKaiFaces(opts = {}) {
  return findBridgedFaces(opts);
}

export function buildWenKaiFontFaceCss(faces = findBridgedFaces()) {
  if (!faces.length) return '';
  return faces
    .map((f) => {
      const style = f.style || 'normal';
      const sources = f.local
        .map((n) => `local(${JSON.stringify(n)})`)
        .concat(`url(${JSON.stringify(FONT_URL_PREFIX + encodeURIComponent(f.name))}) format("truetype")`);
      return `@font-face { font-family: ${JSON.stringify(f.family)}; font-weight: ${f.weight}; font-style: ${style}; font-display: swap; src: ${sources.join(', ')}; }`;
    })
    .join('\n');
}

/**
 * Zero-jank RAM font server bundle for `watch` daemon mode:
 * Buffers all local Anthropic*, Source Serif 4, and LXGW WenKai fonts in Node RAM once,
 * serving them over CDP Fetch with immutable caching so the renderer bootstrap JS stays ~85KB
 * (instead of ~2.2MB inline base64) and Chromium decodes binary TTF/WOFF2 off-main-thread.
 */
export function loadServeableFontBundle(opts = {}) {
  const includeClaude = opts.includeClaude !== false;
  const entries = []; // { name, file, mime, format, faces: [{ family, weight, style, local? }] }

  if (includeClaude) {
    const dir = findLocalClaudeFontsDir(opts);
    if (dir) {
      try {
        const files = readdirSync(dir).filter((n) => /\.(ttf|woff2)$/i.test(n) && /anthropic/i.test(n)).sort();
        for (const name of files) {
          const faces = classifyAnthropicFaces(name);
          if (faces.length) {
            const isWoff2 = name.toLowerCase().endsWith('.woff2');
            entries.push({
              name,
              file: join(dir, name),
              mime: isWoff2 ? 'font/woff2' : 'font/ttf',
              format: isWoff2 ? 'woff2' : 'truetype',
              faces,
            });
          }
        }
      } catch {}
    }

    const seenSerif = new Set();
    for (const fontDir of getSystemFontDirs(opts)) {
      if (!fontDir || !existsSync(fontDir)) continue;
      let names = [];
      try { names = readdirSync(fontDir); } catch { continue; }
      for (const name of names) {
        const face = INLINE_SERIF_FACES.find((f) => f.re.test(name));
        if (!face) continue;
        const key = `${face.family}:${face.weight}:${face.style}`;
        if (seenSerif.has(key)) continue;
        seenSerif.add(key);
        entries.push({
          name,
          file: join(fontDir, name),
          mime: 'font/ttf',
          format: 'truetype',
          faces: [face],
        });
      }
    }
  }

  for (const wf of findBridgedFaces(opts)) {
    entries.push({
      name: wf.name,
      file: wf.file,
      mime: 'font/ttf',
      format: 'truetype',
      faces: [{ family: wf.family, weight: wf.weight, style: wf.style || 'normal', local: wf.local }],
    });
  }

  const statParts = [];
  for (const it of entries) {
    try {
      const st = statSync(it.file);
      statParts.push(`${it.name}:${st.size}:${Math.trunc(st.mtimeMs)}`);
    } catch {}
  }

  const cacheKey = `${includeClaude ? 'claude1' : 'claude0'}|${statParts.join('|')}`;
  if (cachedServeBundle && cachedServeKey === cacheKey) {
    return cachedServeBundle;
  }

  const bufferMap = new Map();
  const cssRules = [];
  let claudeCount = 0;
  let wenkaiCount = 0;

  for (const it of entries) {
    let b64 = '';
    try {
      b64 = readFileSync(it.file).toString('base64');
    } catch {
      continue;
    }
    if (!b64) continue;
    const lower = it.name.toLowerCase();
    bufferMap.set(lower, { base64: b64, mime: it.mime });

    const isWenKai = /wenkai/i.test(it.name);
    if (isWenKai) wenkaiCount += 1;
    else claudeCount += 1;

    const urlSrc = `url(${JSON.stringify(FONT_URL_PREFIX + encodeURIComponent(it.name))}) format(${JSON.stringify(it.format)})`;
    for (const face of it.faces) {
      const localParts = Array.isArray(face.local)
        ? face.local.map((n) => `local(${JSON.stringify(n)})`)
        : [];
      const src = localParts.concat(urlSrc).join(', ');
      cssRules.push(
        `@font-face { font-family: ${JSON.stringify(face.family)}; font-style: ${face.style || 'normal'}; font-weight: ${face.weight}; font-display: swap; src: ${src}; }`,
      );
    }
  }

  const hash = cssRules.length ? createHash('sha256').update(`serve-v1|${cacheKey}`).digest('hex').slice(0, 16) : '';
  const result = {
    bufferMap,
    css: cssRules.join('\n'),
    hash,
    claudeCount,
    wenkaiCount,
  };
  cachedServeKey = cacheKey;
  cachedServeBundle = result;
  return result;
}

const WENKAI_DOWNLOAD_URLS = [
  {
    name: 'LXGWWenKai-Regular.ttf',
    urls: [
      'https://github.com/lxgw/LxgwWenKai/releases/latest/download/LXGWWenKai-Regular.ttf',
      'https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKai-Regular.ttf',
    ],
  },
  {
    name: 'LXGWWenKai-Medium.ttf',
    urls: [
      'https://github.com/lxgw/LxgwWenKai/releases/latest/download/LXGWWenKai-Medium.ttf',
      'https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKai-Medium.ttf',
    ],
  },
  {
    name: 'LXGWWenKaiMono-Regular.ttf',
    urls: [
      'https://github.com/lxgw/LxgwWenKai/releases/latest/download/LXGWWenKaiMono-Regular.ttf',
      'https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKaiMono-Regular.ttf',
    ],
  },
];

export async function downloadWenKaiFonts({ homeDir = homedir(), log = console.log } = {}) {
  const destDir = getFontsDir(homeDir);
  mkdirSync(destDir, { recursive: true });
  const installed = [];

  for (const item of WENKAI_DOWNLOAD_URLS) {
    const target = join(destDir, item.name);
    if (existsSync(target) && statSync(target).size > 100_000) {
      installed.push({ name: item.name, path: target, cached: true });
      continue;
    }
    let ok = false;
    for (const url of item.urls) {
      try {
        log(`[字体] 正在下载开源霞鹜文楷 (SIL OFL): ${item.name} ...`);
        const res = await fetch(url, {
          headers: { 'User-Agent': 'agy-claude-ui/1.0' },
          signal: AbortSignal.timeout(45_000),
        });
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 100_000) continue;
        writeFileSync(target, buf);
        installed.push({ name: item.name, path: target, cached: false });
        ok = true;
        break;
      } catch {}
    }
    if (!ok) {
      log(`[提示] ${item.name} 自动下载未成功，可手动将霞鹜文楷 TTF 放入 ${destDir}`);
    }
  }
  return { destDir, installed };
}

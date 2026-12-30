// step-translator.mjs — Zero-dependency cached EN -> zh-CN translator for Antigravity Step Plan items.
// Pipeline: 0ms RAM/disk cache -> documented MyMemory REST API (concurrency 2) -> clean offline engineering glossary fallback.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { getStateDir } from './config.mjs';

const CJK_RE = /[\u4e00-\u9fff]/;
const LATIN_WORD_RE = /[A-Za-z]{3,}/;
const MAX_CACHE_ENTRIES = 2000;
const REQUEST_TIMEOUT_MS = 7000;
const MAX_CONCURRENCY = 4;

const OFFLINE_PHRASES = [
  [/\baudit\s+codebase\b/gi, '审计代码库'],
  [/\bdesign\s+(?:the\s+)?architecture\b/gi, '设计架构'],
  [/\bdata\s+models?\b/gi, '数据模型'],
  [/\bshared\s+contracts?\b/gi, '共享契约'],
  [/\bunit\s+tests?\b/gi, '单元测试'],
  [/\bvisual\s+audit\b/gi, '视觉巡检'],
  [/\bpixel\s+audit\b/gi, '像素巡检'],
  [/\bdark\s+mode\b/gi, '深色模式'],
  [/\blight\s+mode\b/gi, '浅色模式'],
  [/\bstep[\s-]plan\b/gi, '计划面板'],
  [/\blive\s+dom\b/gi, '实时 DOM'],
  [/\bsidebar\s+quota\b/gi, '侧栏配额'],
  [/\btopbar\s+telemetry\b/gi, '顶栏指标'],
  [/\bstate\s+and\s+publish\b/gi, '同步状态并发布'],
];

const OFFLINE_WORDS = {
  audit: '审计',
  inspect: '检查',
  analyze: '分析',
  review: '审查',
  design: '设计',
  lock: '锁定',
  build: '构建',
  create: '创建',
  implement: '实现',
  upgrade: '升级',
  update: '更新',
  refactor: '重构',
  fix: '修复',
  resolve: '解决',
  debug: '排查',
  verify: '验证',
  validate: '校验',
  check: '检查',
  run: '运行',
  test: '测试',
  tests: '测试',
  sync: '同步',
  publish: '发布',
  release: '发布',
  deploy: '部署',
  package: '打包',
  commit: '提交',
  push: '推送',
  clean: '清理',
  polish: '打磨',
  optimize: '优化',
  wire: '接入',
  style: '美化',
  add: '新增',
  remove: '移除',
  codebase: '代码库',
  architecture: '架构',
  engine: '引擎',
  audio: '音频',
  probe: '探针',
  studio: '工作台',
  screenshots: '截图',
  screenshot: '截图',
  defects: '缺陷',
  details: '细节',
  settings: '设置',
  config: '配置',
  daemon: '守护进程',
  bridge: '桥接',
  schema: '结构',
  analytics: '统计',
  translator: '翻译器',
  cached: '缓存',
  state: '状态',
  docs: '文档',
  live: '实时',
  and: '并',
  in: '在',
  for: '用于',
  with: '配合',
  of: '的',
};

export function shouldTranslateStep(text) {
  const s = String(text || '').trim();
  if (s.length < 3 || s.length > 260) return false;
  if (CJK_RE.test(s)) return false;
  return LATIN_WORD_RE.test(s);
}

export function cleanChineseTranslation(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let s = raw.trim();
  if (!s || !CJK_RE.test(s)) return '';
  if (/MYMEMORY\s+WARNING|QUERY\s+LENGTH\s+LIMIT|PLEASE\s+SELECT/i.test(s)) return '';
  s = s.replace(/[。．.]+$/g, '').replace(/\s+/g, ' ').trim();
  // Clean optical half-width space between CJK and Latin/digits (Claude editorial spacing)
  s = s
    .replace(/\s*([、，；：！？])\s*/g, '$1')
    .replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2')
    .replace(/([A-Za-z0-9])([\u4e00-\u9fff])/g, '$1 $2');
  return s.slice(0, 140);
}

export function offlineTranslateStep(text) {
  let s = String(text || '').trim();
  if (!shouldTranslateStep(s)) return '';
  for (const [re, rep] of OFFLINE_PHRASES) {
    s = s.replace(re, rep);
  }
  s = s.replace(/\b([A-Za-z]+)\b/g, (m) => {
    const hit = OFFLINE_WORDS[m.toLowerCase()];
    return hit || m;
  });
  s = s.replace(/\s*,\s*/g, '、').replace(/\s+/g, ' ').trim();
  return cleanChineseTranslation(s);
}

function getCacheFilePath(homeDir = homedir()) {
  return join(getStateDir(homeDir), 'step-i18n-cache.json');
}

export function createStepTranslator({ homeDir = homedir(), fetchImpl = globalThis.fetch } = {}) {
  const cachePath = getCacheFilePath(homeDir);
  const cache = new Map();
  const inFlight = new Map();
  const queue = [];
  let activeCount = 0;
  let saveTimer = null;

  try {
    if (existsSync(cachePath)) {
      const parsed = JSON.parse(readFileSync(cachePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof k === 'string' && typeof v === 'string' && CJK_RE.test(v)) {
            cache.set(k, v);
          }
        }
      }
    }
  } catch {}

  function schedulePersist() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        mkdirSync(getStateDir(homeDir), { recursive: true });
        while (cache.size > MAX_CACHE_ENTRIES) {
          const oldest = cache.keys().next().value;
          cache.delete(oldest);
        }
        writeFileSync(cachePath, JSON.stringify(Object.fromEntries(cache), null, 2) + '\n', 'utf8');
      } catch {}
    }, 500);
    if (typeof saveTimer.unref === 'function') saveTimer.unref();
  }

  function fetchViaCurl(url) {
    return new Promise((resolve) => {
      const bin = process.platform === 'win32' ? 'curl.exe' : 'curl';
      execFile(bin, ['-sS', '-m', '7', '-H', 'Accept: application/json', url], { windowsHide: true, maxBuffer: 256 * 1024 }, (err, stdout) => {
        if (err || !stdout) return resolve('');
        try {
          const data = JSON.parse(stdout);
          resolve(cleanChineseTranslation(data?.responseData?.translatedText || ''));
        } catch {
          resolve('');
        }
      });
    });
  }

  async function fetchRemoteTranslation(text) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|zh-CN`;
    if (typeof fetchImpl === 'function') {
      try {
        const res = await fetchImpl(url, {
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          headers: { Accept: 'application/json', 'User-Agent': 'agy-claude-ui/1.5' },
        });
        if (res && res.ok) {
          const data = await res.json();
          const cleaned = cleanChineseTranslation(data?.responseData?.translatedText || '');
          if (cleaned && cleaned.toLowerCase() !== text.toLowerCase()) return cleaned;
        }
      } catch {}
    }
    // Fallback to OS curl (honors Windows Schannel & system proxy transparently when WMI service env differs)
    if (fetchImpl === globalThis.fetch) {
      const curlZh = await fetchViaCurl(url);
      if (curlZh && curlZh.toLowerCase() !== text.toLowerCase()) return curlZh;
    }
    return '';
  }

  function pumpQueue() {
    while (activeCount < MAX_CONCURRENCY && queue.length > 0) {
      const job = queue.shift();
      activeCount += 1;
      fetchRemoteTranslation(job.text)
        .then((zh) => {
          if (zh) {
            cache.set(job.text, zh);
            schedulePersist();
            job.resolve(zh);
          } else {
            job.resolve('');
          }
        })
        .catch(() => job.resolve(''))
        .finally(() => {
          activeCount -= 1;
          inFlight.delete(job.text);
          pumpQueue();
        });
    }
  }

  function translateOne(rawText) {
    const text = String(rawText || '').trim();
    if (!shouldTranslateStep(text)) return Promise.resolve('');
    if (cache.has(text)) return Promise.resolve(cache.get(text));
    if (inFlight.has(text)) return inFlight.get(text);

    const p = new Promise((resolve) => {
      queue.push({ text, resolve });
      pumpQueue();
    });
    inFlight.set(text, p);
    return p;
  }

  async function translateBatch(texts = []) {
    const unique = [];
    const seen = new Set();
    for (const raw of Array.isArray(texts) ? texts : []) {
      const t = String(raw || '').trim();
      if (!t || seen.has(t) || !shouldTranslateStep(t)) continue;
      seen.add(t);
      unique.push(t);
      if (unique.length >= 24) break;
    }
    const entries = await Promise.all(
      unique.map(async (t) => [t, await translateOne(t)]),
    );
    const out = {};
    for (const [k, v] of entries) {
      if (v) out[k] = v;
    }
    return out;
  }

  async function translateStreaming(texts = [], onChunk = null) {
    const unique = [];
    const seen = new Set();
    const cachedHits = {};
    const uncached = [];
    for (const raw of Array.isArray(texts) ? texts : []) {
      const t = String(raw || '').trim();
      if (!t || seen.has(t) || !shouldTranslateStep(t)) continue;
      seen.add(t);
      unique.push(t);
      if (cache.has(t)) {
        cachedHits[t] = cache.get(t);
      } else {
        uncached.push(t);
      }
      if (unique.length >= 24) break;
    }
    if (Object.keys(cachedHits).length > 0 && typeof onChunk === 'function') {
      onChunk(cachedHits);
    }
    if (uncached.length > 0) {
      await Promise.all(
        uncached.map(async (t) => {
          const zh = await translateOne(t);
          if (zh && typeof onChunk === 'function') {
            onChunk({ [t]: zh });
          }
        }),
      );
    }
  }

  function getCacheSnapshot(limit = 250) {
    const entries = [...cache.entries()];
    const slice = entries.length > limit ? entries.slice(entries.length - limit) : entries;
    return Object.fromEntries(slice);
  }

  return {
    translateOne,
    translateBatch,
    translateStreaming,
    getCacheSnapshot,
    getCacheSize: () => cache.size,
  };
}

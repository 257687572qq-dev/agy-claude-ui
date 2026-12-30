import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));

let cachedZh = null;

export function loadZhCnPayload() {
  if (cachedZh) return cachedZh;
  const raw = require(join(__dirname, 'locale.zh-CN.cjs'));
  cachedZh = {
    locale: 'zh-CN',
    dict: raw.dict || {},
    rules: raw.rules || [],
    timeRules: raw.timeRules || [],
    sentences: raw.sentences || [],
  };
  return cachedZh;
}

export function getI18nPayloadForConfig(config = {}) {
  if (!config || config.enabled === false || config.locale !== 'zh-CN') {
    return null;
  }
  return loadZhCnPayload();
}

// step-bilingual.js — Appends subtle Claude-aesthetic zh-CN subtitles after English Step Plan items
// React-safe: appends a trailing sibling span inside <li data-testid="step-plan-item"> without mutating React's text nodes.

function createStepBilingual(registry) {
  const CJK_RE = /[\u4e00-\u9fff]/;
  const LATIN_WORD_RE = /[A-Za-z]{3,}/;
  const cache = new Map();
  const inFlight = new Set();

  function isEnabled() {
    if (!isSkinActive()) return false;
    const root = document.documentElement;
    if (root && root.getAttribute('data-ag-step-bilingual') === '0') return false;
    return detectLocale() === 'zh';
  }

  function needsTranslation(text) {
    const s = String(text || '').trim();
    if (s.length < 3 || s.length > 260) return false;
    if (CJK_RE.test(s)) return false;
    return LATIN_WORD_RE.test(s);
  }

  function clearAll() {
    const badges = document.querySelectorAll('.ag-step-zh');
    for (let i = 0; i < badges.length; i++) badges[i].remove();
  }

  function applyItem(item, pendingBatch) {
    const labelSpan = item.querySelector(':scope > span:nth-child(2)');
    if (!labelSpan) return;
    const src = (labelSpan.textContent || '').trim();
    const existing = item.querySelector(':scope > .ag-step-zh');

    if (!needsTranslation(src)) {
      if (existing) existing.remove();
      return;
    }

    const zh = cache.get(src);
    if (zh) {
      let badge = existing;
      if (!badge) {
        badge = markPluginEl(document.createElement('span'));
        badge.className = 'ag-step-zh';
        item.appendChild(badge);
      }
      const nextText = '· ' + zh;
      if (badge.textContent !== nextText) {
        badge.textContent = nextText;
        badge.title = zh;
        badge.setAttribute('data-ag-step-src', src);
      }
      return;
    }

    if (existing && existing.getAttribute('data-ag-step-src') !== src) {
      existing.remove();
    }
    if (!inFlight.has(src)) {
      pendingBatch.push(src);
    }
  }

  function requestTranslations(texts) {
    if (!texts.length) return;
    const bindingName = window.__agClaudeUiTranslateBinding || '__agClaudeUiTranslate';
    const send = window[bindingName];
    if (typeof send !== 'function') return;

    const batch = [];
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      if (!t || inFlight.has(t) || cache.has(t)) continue;
      inFlight.add(t);
      batch.push(t);
      if (batch.length >= 20) break;
    }
    if (!batch.length) return;
    try {
      send(JSON.stringify({ texts: batch }));
    } catch {
      for (let i = 0; i < batch.length; i++) inFlight.delete(batch[i]);
    }
  }

  function sync() {
    if (!isEnabled()) {
      clearAll();
      return;
    }
    const items = document.querySelectorAll('[data-testid="step-plan-item"]');
    if (!items.length) return;
    const pendingBatch = [];
    for (let i = 0; i < items.length; i++) {
      applyItem(items[i], pendingBatch);
    }
    if (pendingBatch.length) {
      requestTranslations(pendingBatch);
    }
  }

  window.__agClaudeResolveTranslate = function (resultMap) {
    if (!resultMap || typeof resultMap !== 'object') return;
    const keys = Object.keys(resultMap);
    let updated = false;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = String(resultMap[k] || '').trim();
      inFlight.delete(k);
      if (v && CJK_RE.test(v)) {
        cache.set(k, v);
        updated = true;
      }
    }
    if (updated) sync();
  };

  registry.onCleanup(function () {
    clearAll();
    try { delete window.__agClaudeResolveTranslate; } catch { window.__agClaudeResolveTranslate = undefined; }
  });

  sync();

  return { sync: sync };
}

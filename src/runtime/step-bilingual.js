// step-bilingual.js — Claude-Aesthetic Step Plan Header + Self-Healing Bilingual Subtitles
// React-safe: inserts a marked header inside [data-testid="step-plan"] and a trailing .ag-step-zh
// subtitle inside <li data-testid="step-plan-item"> without ever mutating React's managed text nodes.
// Persistent localStorage cache (0ms across reloads) + 5.5s retry timeout (never permanently stalls).

function createStepBilingual(registry) {
  const CJK_RE = /[\u4e00-\u9fff]/;
  const LATIN_WORD_RE = /[A-Za-z]{3,}/;
  const STORAGE_KEY = '__ag_claude_step_zh_v2';
  const MAX_LOCAL_CACHE = 400;
  const RETRY_AFTER_MS = 6500;
  const MAX_TRIES = 4;

  const cache = new Map();
  const inFlight = new Map(); // text -> { ts, tries }

  function isFluentChinese(str) {
    if (typeof str !== 'string' || !CJK_RE.test(str)) return false;
    const cjkCount = (str.match(/[\u4e00-\u9fff]/g) || []).length;
    const latinWords = (str.match(/[A-Za-z]{4,}/g) || []).length;
    // Reject broken half-English Chinglish where untranslated long English words outnumber Chinese characters
    return cjkCount >= 2 && !(latinWords >= 3 && cjkCount < latinWords * 2);
  }

  function loadLocalCache() {
    try {
      localStorage.removeItem('__ag_claude_step_zh_v1');
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') {
          const keys = Object.keys(obj);
          for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (isFluentChinese(obj[k])) cache.set(k, obj[k]);
          }
        }
      }
      const seeded = window.__agClaudeStepCache;
      if (seeded && typeof seeded === 'object') {
        const sKeys = Object.keys(seeded);
        for (let j = 0; j < sKeys.length; j++) {
          const sk = sKeys[j];
          if (isFluentChinese(seeded[sk])) cache.set(sk, seeded[sk]);
        }
      }
    } catch {}
  }

  let persistTimer = 0;
  function saveLocalCacheSoon() {
    if (persistTimer) return;
    persistTimer = registry.setTimeoutTracked(function () {
      persistTimer = 0;
      try {
        while (cache.size > MAX_LOCAL_CACHE) {
          const oldest = cache.keys().next().value;
          cache.delete(oldest);
        }
        const obj = {};
        cache.forEach(function (v, k) { obj[k] = v; });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
      } catch {}
    }, 300);
  }

  loadLocalCache();

  function isBilingualEnabled() {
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
    const nodes = document.querySelectorAll('.ag-step-zh, .ag-sp-header');
    for (let i = 0; i < nodes.length; i++) nodes[i].remove();
  }

  function syncPlanHeader(planEl) {
    if (!planEl) return;
    const items = planEl.querySelectorAll('[data-testid="step-plan-item"]');
    const total = items.length;
    if (!total) return;

    let done = 0;
    let active = 0;
    for (let i = 0; i < total; i++) {
      const st = items[i].getAttribute('data-status');
      if (st === 'done') done += 1;
      else if (st === 'in_progress') active += 1;
    }

    const isZh = detectLocale() === 'zh';
    const pct = Math.round((done / total) * 100);
    const allDone = done === total;
    const titleTxt = isZh
      ? (allDone ? '计划已完成' : (active > 0 ? '执行计划' : '任务计划'))
      : (allDone ? 'Plan complete' : 'Plan');
    const key = [titleTxt, done, total, allDone ? 1 : 0].join(':');

    let hdr = planEl.querySelector(':scope > .ag-sp-header');
    if (!hdr) {
      hdr = markPluginEl(document.createElement('div'));
      hdr.className = 'ag-sp-header';
      planEl.insertBefore(hdr, planEl.firstChild);
    }
    if (hdr.getAttribute('data-ag-hdr-key') === key) return;
    hdr.setAttribute('data-ag-hdr-key', key);

    const iconSvg =
      '<svg class="ag-sp-hdr-icon" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M5.5 3.5h6M5.5 7h6M5.5 10.5h6"/>' +
        '<circle cx="2.5" cy="3.5" r="0.85" fill="currentColor" stroke="none"/>' +
        '<circle cx="2.5" cy="7" r="0.85" fill="currentColor" stroke="none"/>' +
        '<circle cx="2.5" cy="10.5" r="0.85" fill="currentColor" stroke="none"/>' +
      '</svg>';

    hdr.innerHTML =
      '<span class="ag-sp-hdr-left">' + iconSvg + '<span>' + titleTxt + '</span></span>' +
      '<span class="ag-sp-hdr-right">' +
        '<span class="ag-sp-hdr-count">' + done + ' / ' + total + '</span>' +
        '<span class="ag-sp-hdr-track"><span class="ag-sp-hdr-fill" data-complete="' + (allDone ? '1' : '0') + '" style="width:' + pct + '%"></span></span>' +
      '</span>';
  }

  function applyItem(item, pendingBatch, now) {
    const labelSpan = item.querySelector(':scope > span:nth-child(2)');
    if (!labelSpan) return;
    const src = (labelSpan.textContent || '').trim();
    const existing = item.querySelector(':scope > .ag-step-zh');

    if (!isBilingualEnabled() || !needsTranslation(src)) {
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
      if (badge.textContent !== zh) {
        badge.textContent = zh;
        badge.title = zh;
        badge.setAttribute('data-ag-step-src', src);
      }
      return;
    }

    if (existing && existing.getAttribute('data-ag-step-src') !== src) {
      existing.remove();
    }
    const flight = inFlight.get(src);
    if (!flight || (now - flight.ts >= RETRY_AFTER_MS && flight.tries < MAX_TRIES)) {
      pendingBatch.push(src);
    }
  }

  function requestTranslations(texts, now) {
    if (!texts.length) return;
    const bindingName = window.__agClaudeUiTranslateBinding || '__agClaudeUiTranslate';
    const send = window[bindingName];
    if (typeof send !== 'function') return;

    const batch = [];
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      if (!t || cache.has(t)) continue;
      const prev = inFlight.get(t);
      if (prev && (now - prev.ts < RETRY_AFTER_MS || prev.tries >= MAX_TRIES)) continue;
      inFlight.set(t, { ts: now, tries: prev ? prev.tries + 1 : 1 });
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
    if (!isSkinActive()) {
      clearAll();
      return;
    }
    const plans = document.querySelectorAll('[data-testid="step-plan"]');
    if (!plans.length) return;
    const now = Date.now();
    const pendingBatch = [];
    for (let p = 0; p < plans.length; p++) {
      syncPlanHeader(plans[p]);
      const items = plans[p].querySelectorAll('[data-testid="step-plan-item"]');
      for (let i = 0; i < items.length; i++) {
        applyItem(items[i], pendingBatch, now);
      }
    }
    if (pendingBatch.length) {
      requestTranslations(pendingBatch, now);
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
      if (isFluentChinese(v)) {
        cache.set(k, v);
        updated = true;
      }
    }
    if (updated) {
      saveLocalCacheSoon();
      sync();
    }
  };

  // Lightweight self-heal poll ONLY when visible step-plan items still need translation or status updates
  registry.setIntervalTracked(function () {
    if (document.hidden || !isSkinActive()) return;
    if (!document.querySelector('[data-testid="step-plan"]')) return;
    sync();
  }, 2200);

  registry.onCleanup(function () {
    clearAll();
    try { delete window.__agClaudeResolveTranslate; } catch { window.__agClaudeResolveTranslate = undefined; }
  });

  sync();

  return { sync: sync };
}

// i18n-runtime.js — Zone-protected, 100% reversible Simplified Chinese UI translator
// Adapted from AlexByoung/Claudized-Antigravity (MIT). Never touches chat prose, code, Monaco or Xterm.

function createI18nRuntime(registry) {
  function teardownPrev() {
    if (window.__agI18n && typeof window.__agI18n.revert === 'function') {
      try { window.__agI18n.revert(); } catch {}
    }
  }

  function start(L) {
    teardownPrev();
    if (!L || !L.dict || !isSkinActive()) return;
    // Skip double DOM translation if host already has Antigravity Chinese preload active
    if (window.__AGY_CHINESE_CONFIG__) return;

    const HARD = [
      'script', 'style', 'noscript', 'svg', 'iframe',
      'code', 'pre', 'kbd', 'samp', 'textarea', 'input', 'select',
      '[contenteditable="true"]', '.monaco-editor', '.xterm', '.font-mono',
      '[data-ag-no-i18n]', '[data-ag-plugin-ui="1"]',
    ].join(',');

    const CONTENT = [
      '[data-testid="planner-response-text"]',
      '[data-testid="agent-response"]',
      '[data-testid="user-input-step"] .bg-card',
      '[data-testid="user-message-bubble"]',
      '[class*="_code:not(pre_code)"]',
      '.prose', '.markdown', '.agy-markdown', '.agy-message-content',
    ].join(',');

    const NAMES = [
      '[data-testid="conversation-row-sidebar"]',
      '[data-testid="breadcrumb-segment"]',
      '[data-testid="project-header"]',
      '[data-project-label]',
    ].join(',');

    const ATTRS = ['placeholder', 'aria-label', 'title', 'data-placeholder', 'data-tooltip-content'];
    const FIELD = 'input,textarea,select,[contenteditable="true"]';
    const CONTROLS = 'button,[role="button"],[role="menuitem"]';

    const DICT = L.dict;
    const has = Object.prototype.hasOwnProperty;
    const compile = function (list) {
      return (list || []).map(function (item) {
        return { re: new RegExp(item[0], item[1]), to: item[2] };
      });
    };
    const RULES = compile(L.rules);
    const TIME = compile(L.timeRules);
    const SENTENCES = new Map((L.sentences || []).map(function (it) { return [it[0], it[1]]; }));
    const FRAGS = new Set((L.sentences || []).flatMap(function (it) { return Object.keys(it[1]); }));

    const UNIT = {
      s: '秒', sec: '秒', second: '秒', m: '分', min: '分钟', minute: '分钟',
      h: '小时', hour: '小时', d: '天', day: '天', w: '周', week: '周',
      mo: '个月', month: '个月', y: '年', year: '年',
    };
    const TOKEN = /(\d+)\s*(months?|mo|weeks?|w|days?|d|hours?|h|minutes?|mins?|m|seconds?|secs?|s|years?|y)\b/g;
    const CJK_LATIN = /([\u3400-\u9fff])([A-Za-z])|([A-Za-z])([\u3400-\u9fff])/g;

    const texts = new Map();
    const attrs = new Map();

    function duration(text) {
      const parts = [...text.matchAll(TOKEN)];
      if (!parts.length || text.replace(TOKEN, '').replace(/,|\band\b/g, '').trim()) return null;
      if (parts.length === 1 && parts[0][2] === 'm') return parts[0][1] + '分钟';
      return parts.map(function (p) {
        return p[1] + (UNIT[p[2]] || UNIT[p[2].replace(/s$/, '')]);
      }).join('');
    }

    function lookup(text, el) {
      if (!has.call(DICT, text)) return null;
      const v = DICT[text];
      if (typeof v === 'string') return v;
      for (const sel in v) {
        if (sel !== '*' && el && el.closest(sel)) return v[sel];
      }
      return v['*'] != null ? v['*'] : null;
    }

    function applyRule(rule, m, el) {
      let failed = false;
      let composed = false;
      const out = rule.to.replace(/\$([DT]?)(\d)/g, function (_, kind, idx) {
        const g = m[Number(idx)] || '';
        if (kind === 'T') {
          composed = true;
          let v = lookup(g, el);
          if (v == null) v = lookup(g.charAt(0).toUpperCase() + g.slice(1), el);
          if (v == null) failed = true;
          return v != null ? v : g;
        }
        if (kind !== 'D') return g;
        const dv = duration(g);
        if (dv == null) failed = true;
        return dv != null ? dv : g;
      });
      if (failed) return null;
      return composed
        ? out.replace(CJK_LATIN, function (_, a, b, c, d) { return a ? a + ' ' + b : c + ' ' + d; })
        : out;
    }

    function originalText(el) {
      let s = '';
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const rec = texts.get(w.currentNode);
        s += rec && w.currentNode.nodeValue === rec.t ? rec.o : w.currentNode.nodeValue;
      }
      return s.replace(/\s+/g, ' ').trim();
    }

    function fromSentence(text, el) {
      if (!FRAGS.has(text)) return null;
      for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) {
        const parts = SENTENCES.get(originalText(e));
        if (parts && has.call(parts, text)) return parts[text];
      }
      return null;
    }

    function convert(text, zone, el) {
      if (zone === 2) {
        const s = el && fromSentence(text, el);
        if (s != null) return s;
        const d = lookup(text, el);
        if (d != null) return d;
      }
      const list = zone === 2 ? RULES.concat(TIME) : TIME;
      for (let i = 0; i < list.length; i++) {
        const m = text.match(list[i].re);
        if (m) return applyRule(list[i], m, el);
      }
      return null;
    }

    function zoneOf(el) {
      if (!el) return 0;
      const hard = el.closest(HARD);
      if (hard) {
        if (hard.hasAttribute('data-ag-no-i18n') || hard.hasAttribute('data-ag-plugin-ui')) return 0;
        const ctl = el.closest(CONTROLS);
        return ctl && hard.contains(ctl) ? 2 : 0;
      }
      const content = el.closest(CONTENT);
      if (content) {
        const ctl = el.closest(CONTROLS);
        return ctl && content.contains(ctl) ? 2 : 0;
      }
      const names = el.closest(NAMES);
      if (!names) return 2;
      const ctl = el.closest(CONTROLS);
      return ctl && ctl !== names && names.contains(ctl) ? 2 : 1;
    }

    function doText(node) {
      const cur = node.nodeValue;
      const rec = texts.get(node);
      if (rec && cur === rec.t) return;
      const trimmed = cur.trim();
      if (!trimmed || trimmed.length > 300 || !/[A-Za-z]/.test(trimmed)) {
        if (rec) texts.delete(node);
        return;
      }
      const out = convert(trimmed, zoneOf(node.parentElement), node.parentElement);
      if (out == null || out === trimmed) {
        if (rec) texts.delete(node);
        return;
      }
      const next = cur.replace(trimmed, function () { return out; });
      texts.set(node, { o: cur, t: next });
      node.nodeValue = next;
    }

    function doAttrs(el, only) {
      let zone = -1;
      const list = only ? [only] : ATTRS;
      for (let i = 0; i < list.length; i++) {
        const name = list[i];
        const cur = el.getAttribute(name);
        if (cur == null) continue;
        const recs = attrs.get(el);
        const rec = recs && recs[name];
        if (rec && cur === rec.t) continue;
        if (zone < 0) zone = el.matches(FIELD) ? zoneOf(el.parentElement) : zoneOf(el);
        const trimmed = cur.trim();
        const out = zone && trimmed ? convert(trimmed, zone, el) : null;
        if (out == null || out === trimmed) {
          if (rec) delete recs[name];
          continue;
        }
        const next = cur.replace(trimmed, function () { return out; });
        let mapObj = recs;
        if (!mapObj) {
          mapObj = {};
          attrs.set(el, mapObj);
        }
        mapObj[name] = { o: cur, t: next };
        el.setAttribute(name, next);
      }
    }

    function walkControlsIn(el) {
      const ctls = el.querySelectorAll(CONTROLS);
      for (let i = 0; i < ctls.length; i++) walk(ctls[i]);
    }

    function walk(root) {
      if (!root) return;
      if (root.nodeType === 3) { doText(root); return; }
      if (root.nodeType !== 1 && root.nodeType !== 9) return;
      if (root.nodeType === 1) {
        const fenced = root.closest(HARD) || root.closest(CONTENT);
        if (fenced && !(root.closest(CONTROLS) && fenced.contains(root.closest(CONTROLS)))) {
          if (root.matches(FIELD)) doAttrs(root);
          walkControlsIn(root);
          return;
        }
        doAttrs(root);
      }
      const contents = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
          if (n.matches(HARD) || n.matches(CONTENT)) {
            if (n.matches(FIELD)) doAttrs(n);
            contents.push(n);
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      while (walker.nextNode()) {
        const n = walker.currentNode;
        if (n.nodeType === 3) doText(n);
        else doAttrs(n);
      }
      for (let i = 0; i < contents.length; i++) walkControlsIn(contents[i]);
    }

    let sincePrune = 0;
    const observer = new MutationObserver(function (records) {
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        if (r.type === 'characterData') doText(r.target);
        else if (r.type === 'attributes') doAttrs(r.target, r.attributeName);
        else {
          for (let j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
        }
      }
      if (++sincePrune > 500) {
        sincePrune = 0;
        for (const n of texts.keys()) if (!n.isConnected) texts.delete(n);
        for (const el of attrs.keys()) if (!el.isConnected) attrs.delete(el);
      }
    });

    observer.observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
    walk(document);

    const api = {
      locale: L.locale,
      revert: function () {
        observer.disconnect();
        for (const [n, r] of texts) if (n.nodeValue === r.t) n.nodeValue = r.o;
        for (const [el, recs] of attrs) {
          for (const name in recs) if (el.getAttribute(name) === recs[name].t) el.setAttribute(name, recs[name].o);
        }
        texts.clear();
        attrs.clear();
        if (window.__agI18n === api) {
          try { delete window.__agI18n; } catch { window.__agI18n = undefined; }
        }
      },
    };
    window.__agI18n = api;
  }

  start(window.__agClaudeUiI18nPayload);
  registry.onCleanup(teardownPrev);

  return {
    sync: function () {
      if (!isSkinActive()) {
        teardownPrev();
        return;
      }
      const payload = window.__agClaudeUiI18nPayload;
      if (!payload && window.__agI18n) teardownPrev();
      else if (payload && !window.__agI18n) start(payload);
    },
  };
}

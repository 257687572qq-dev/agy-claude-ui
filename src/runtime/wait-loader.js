// wait-loader.js — Official Claude Desktop 6-State Parametric 3D SVG Loader (`CornerDots`)
// Analytical equations & seam-aware hub transitions adapted from sentacraft/corner-dots (MIT License).
// States: think (3-body 3D pitching gyroscope ring, 3.67s), search (3D carousel), write (squash-stretch hops),
//         read (60-deg star axes), code (4-dot diagonal square swaps), default (depth breath).
// Also supports official @ant/desktop .timeline-quiet-dots (`quiet`) mode; `spark` uses Frame-0 pure CSS.

function createWaitLoader(registry) {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;
  const OUT_DURATION = 0.18;
  const IN_DURATION = 0.22;

  const STATE_CONFIGS = {
    default: { period: 1.3333, seams: [0, 0.5], dots: 3 },
    search: { period: 0.6667, seams: [0, 0.5], dots: 3 },
    write: { period: 2.0, seams: [0, 0.333, 0.667], dots: 3 },
    read: { period: 2.0, seams: [0, 0.5], dots: 3 },
    code: { period: 2.5, seams: [0, 0.25, 0.5, 0.75], dots: 4 },
    think: { period: 3.6667, seams: [0, 0.5], dots: 3 },
  };

  const HUB = { cx: 24, cy: 24, rx: 4.1, ry: 4.1, opacity: 1 };

  function lerp(a, b, t) {
    return (1 - t) * a + t * b;
  }

  function dotPose(cx, cy, rx, ry) {
    return { cx: cx, cy: cy, rx: rx, ry: ry === undefined ? rx : ry, opacity: 1 };
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function lerpSample(a, b, t) {
    return {
      cx: lerp(a.cx, b.cx, t),
      cy: lerp(a.cy, b.cy, t),
      rx: lerp(a.rx, b.rx, t),
      ry: lerp(a.ry, b.ry, t),
      opacity: lerp(a.opacity, b.opacity, t),
    };
  }

  const MODELS = {
    default: function (u) {
      let w = 0.5 - 0.5 * Math.cos(TAU * u);
      w = w * w * (3 - 2 * w);
      const spread = lerp(16.2, 11.2, w);
      const r = lerp(4.2, 2.85, w);
      return [
        dotPose(24 - spread, 24, r),
        dotPose(24, 24, lerp(2.85, 4.15, w)),
        dotPose(24 + spread, 24, r),
      ];
    },

    search: function (u) {
      const offsets = [0, 2 / 3, 1 / 3];
      const out = [];
      for (let i = 0; i < 3; i++) {
        const a = TAU * (u / 3 + offsets[i]);
        const orbit = a + (Math.PI / 6) * (1 - Math.cos(a)) + (Math.PI / (6 * Math.sqrt(3))) * Math.sin(a);
        const back = (1 - Math.sin(orbit)) / 2;
        out.push(dotPose(24 - 15.8 * Math.cos(orbit), 24, 4.15 - 2 * back * back * back));
      }
      return out;
    },

    write: function (u) {
      const r0 = 4.34;
      const floor = 28.65;
      const t1 = 0.345;
      const t2 = 0.686;
      const out = [];
      for (let k = 0; k < 3; k++) {
        const x = 6.95 + 17.05 * k;
        const t = (u + 0.026 - k / 12 + 1) % 1;
        if (t < t1) {
          const q = t / t1;
          const s = Math.sin(Math.PI * q);
          const sq = Math.max(0, (q - 0.72) / 0.28);
          out.push(dotPose(x, floor - 15.48 * Math.pow(s, 1.35), r0, r0 + 1.29 * s - 1.09 * sq * sq));
        } else if (t < t2) {
          const q = (t - t1) / (t2 - t1);
          const s = Math.sin(Math.PI * q);
          const sq = Math.max(0, (0.22 - q) / 0.22);
          out.push(dotPose(x, floor - 13.5 * Math.pow(s, 1.35), r0, r0 + 1.24 * s - 1.09 * sq * sq));
        } else {
          out.push(dotPose(x, floor, r0, r0));
        }
      }
      return out;
    },

    read: function (u) {
      const degs = [30, 90, -30];
      const out = [];
      for (let k = 0; k < 3; k++) {
        const th = TAU * (u + 0.67 - k / 6);
        const swing = Math.sin(th);
        const axis = (degs[k] * Math.PI) / 180;
        const rad = 0.7 + 4.18 * Math.abs(Math.sin(th + 0.134));
        out.push(dotPose(24 + 15.24 * swing * Math.cos(axis), 24 + 15.24 * swing * Math.sin(axis), rad));
      }
      return out;
    },

    code: function (u) {
      const beat = Math.floor(u * 4);
      const t = Math.min(1, Math.max(0, u * 4 - beat));
      const eased = t * t * t * (t * (6 * t - 15) + 10);
      const corners = [
        [-11.73, -11.9],
        [11.73, -11.9],
        [11.73, 11.9],
        [-11.73, 11.9],
      ];
      const out = [];
      for (let k = 0; k < 4; k++) {
        const x = corners[k][0];
        const y = corners[k][1];
        const pair = k % 2;
        const done = Math.floor((beat + 1 - pair) / 2);
        const sign = done % 2 === 1 ? -1 : 1;
        const sx = x * sign;
        const sy = y * sign;
        const theta = beat % 2 === pair ? Math.PI * eased : 0;
        const rot = pair === 0 ? -1 : 1;
        const ca = Math.cos(theta);
        const sa = Math.sin(theta);
        out.push(
          dotPose(
            24 + sx * ca - rot * 0.1 * sy * sa,
            24 + sy * ca + rot * 0.81 * sx * sa,
            4.4 + 0.34 * sa * sa,
          ),
        );
      }
      return out;
    },

    // Gyroscope 3-body ring: 3 dots 120° apart on a tilted 3D ring with perspective depth scaling
    think: function (u) {
      const R = 16.26;
      const d = 64.27;
      const r0 = 3.62;
      const half = u < 0.5 ? 0 : 1;
      const s = (u * 2) % 1;
      const spin = 2.475 - TAU * (half + s - (0.383 * Math.sin(TAU * s)) / TAU);
      const bell = Math.pow(Math.sin(Math.PI * s), 2) * Math.exp(-0.5 * Math.pow((s - 0.365) / 0.182, 2));
      const alpha = ((half === 0 ? -37.37 : 32.05) * Math.PI * bell) / 180;
      const sa = Math.sin(alpha);
      const ca = Math.cos(alpha);
      const out = [];
      for (let k = 0; k < 3; k++) {
        const ph = spin + (k * TAU) / 3;
        const X = R * Math.cos(ph);
        const Zp = R * Math.sin(ph);
        const Y = -Zp * sa;
        const Z = Zp * ca;
        const sc = d / (d - Z);
        out.push(dotPose(24 + X * sc, 24 + Y * sc, r0 * sc));
      }
      return out;
    },
  };

  function evaluateState(state, u) {
    const name = STATE_CONFIGS[state] ? state : 'think';
    const loops = name === 'search' ? 3 : 1;
    const wrapped = u - Math.floor(u / loops) * loops;
    return MODELS[name](wrapped);
  }

  function evaluateHubTransition(state, direction, progress, seamPhase) {
    const t = Math.min(1, Math.max(0, progress));
    if (direction === 'out') {
      const e = easeInOutCubic(t);
      return evaluateState(state, seamPhase).map(function (p) {
        return lerpSample(p, HUB, e);
      });
    }
    const e = easeOutCubic(t);
    return evaluateState(state, 0).map(function (p) {
      return lerpSample(HUB, p, e);
    });
  }

  function nextSeamAfter(phase, seams) {
    let best = Infinity;
    for (let i = 0; i < seams.length; i++) {
      const seam = seams[i];
      const cand = Math.floor(phase - seam + 1e-9) + 1 + seam;
      if (cand < best) best = cand;
    }
    return best;
  }

  function inferSemanticState(rawText) {
    const txt = String(rawText || '').trim().toLowerCase();
    if (!txt) return 'think';
    if (/(?:思考|推理|压缩|规划|深度|think|compact|reason|plan|analy[sz]|deliberat)/i.test(txt)) return 'think';
    if (/(?:搜索|检索|查找|联网|网页|search|find|grep|glob|query|web|browse|lookup)/i.test(txt)) return 'search';
    if (/(?:写入|编辑|修改|创建|生成|撰写|补丁|修复|更新|write|writ|edit|patch|creat|generat|updat|fix|format|refactor)/i.test(txt)) return 'write';
    if (/(?:读取|查看|探索|检查|审查|浏览|列表|read|view|inspect|explor|audit|review|list|open|fetch)/i.test(txt)) return 'read';
    if (/(?:运行|执行|构建|测试|命令|编译|部署|终端|打包|run|exec|build|test|command|shell|compile|deploy|bundl|install|verify)/i.test(txt)) return 'code';
    return 'think';
  }

  const myGen = Number(window.__agSkinGeneration) || 1;
  const myGenStr = String(myGen);
  let nextId = 1;
  const overlays = new Map();
  let rafId = 0;
  let lastFrameTs = 0;

  function isStaleInstance() {
    return (registry && registry.isDisposed && registry.isDisposed()) || Number(window.__agSkinGeneration) !== myGen;
  }

  function isReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function purgeForeignOverlays() {
    const existing = document.querySelectorAll('[data-ag-wait-overlay="1"]');
    for (let i = 0; i < existing.length; i++) {
      if (existing[i].getAttribute('data-ag-wait-gen') !== myGenStr) {
        existing[i].remove();
      }
    }
  }

  function isExcludedShimmer(el) {
    if (!el || !el.classList || !el.classList.contains('animate-shimmer-text')) return true;
    const tid = el.getAttribute('data-testid') || '';
    if (
      tid === 'feed-card-now-doing' ||
      tid === 'idle-status-text' ||
      tid === 'voice-transcript-summary-pending'
    ) {
      return true;
    }
    if (
      el.closest(
        '[data-testid="feed-card-now-doing"], [data-testid="idle-status-text"], [data-testid="voice-transcript-summary-pending"], [data-ag-plugin-ui="1"]',
      )
    ) {
      return true;
    }
    const prev = el.previousElementSibling;
    if (prev) {
      const tag = String(prev.tagName || '').toUpperCase();
      if (tag === 'SVG' || tag === 'IMG') return true;
      if (!prev.textContent.trim() && prev.querySelector('svg, img')) return true;
    }
    return false;
  }

  function isInsideScrollBounds(el, rect) {
    const scroller = el.closest('[data-testid="autoscroll-viewport"], [data-testid="conversation-view"]');
    if (!scroller) return true;
    const sRect = scroller.getBoundingClientRect();
    return rect.bottom >= sRect.top + 4 && rect.top <= sRect.bottom - 4;
  }

  function createOverlayNode(initialState) {
    const box = document.createElement('div');
    box.setAttribute('data-ag-wait-overlay', '1');
    box.setAttribute('data-ag-wait-gen', myGenStr);
    box.setAttribute('data-ag-wait-mode', initialState);
    box.style.left = '0px';
    box.style.top = '0px';
    box.style.willChange = 'transform';
    markPluginEl(box);

    // Optional `quiet` mode (Official @ant/desktop .timeline-quiet-dots)
    const quietDots = document.createElement('div');
    quietDots.className = 'ag-wait-quiet-dots';
    quietDots.innerHTML = '<span></span><span></span><span></span>';
    box.appendChild(quietDots);

    // Official Claude Desktop 6-State Parametric 3D SVG (`dots` mode)
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ag-corner-dots-svg');
    svg.setAttribute('viewBox', '0 0 48 48');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('aria-hidden', 'true');
    const dotEls = [];
    for (let i = 0; i < 4; i++) {
      const el = document.createElementNS(SVG_NS, 'ellipse');
      el.setAttribute('fill', 'currentColor');
      svg.appendChild(el);
      dotEls.push(el);
    }
    box.appendChild(svg);

    document.body.appendChild(box);
    return { box: box, svg: svg, dotEls: dotEls };
  }

  function renderDotsPose(rec) {
    let pose;
    if (rec.transitionPhase === 'loop') {
      pose = evaluateState(rec.currentState, rec.phase);
    } else {
      const dur = rec.transitionPhase === 'out' ? OUT_DURATION : IN_DURATION;
      const prog = dur > 0 ? rec.elapsed / dur : 1;
      pose = evaluateHubTransition(rec.currentState, rec.transitionPhase, prog, rec.phase);
    }

    // Depth painter's order: ascending rx draws nearer (larger) dots cleanly in front of farther dots
    const sorted = pose.slice().sort(function (a, b) {
      return a.rx - b.rx;
    });
    const unused = rec.dotEls.length - sorted.length;
    for (let i = 0; i < rec.dotEls.length; i++) {
      const el = rec.dotEls[i];
      if (i < unused) {
        el.setAttribute('rx', '0');
        el.setAttribute('ry', '0');
        el.setAttribute('opacity', '0');
      } else {
        const s = sorted[i - unused];
        el.setAttribute('cx', s.cx.toFixed(2));
        el.setAttribute('cy', s.cy.toFixed(2));
        el.setAttribute('rx', s.rx.toFixed(2));
        el.setAttribute('ry', s.ry.toFixed(2));
        el.setAttribute('opacity', s.opacity.toFixed(3));
      }
    }
  }

  function stepDotsEngine(rec, dt) {
    let remaining = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    let guard = 0;
    while (guard++ < 8) {
      if (rec.transitionPhase === 'loop') {
        const cfg = STATE_CONFIGS[rec.currentState] || STATE_CONFIGS.think;
        const end = rec.phase + remaining / cfg.period;
        if (!rec.queuedState) {
          rec.phase = end;
          break;
        }
        const seam = nextSeamAfter(rec.phase, cfg.seams);
        if (seam > end + 1e-9) {
          rec.phase = end;
          break;
        }
        remaining = Math.max(0, remaining - (seam - rec.phase) * cfg.period);
        rec.phase = seam;
        rec.elapsed = 0;
        rec.transitionPhase = 'out';
      } else {
        const dur = rec.transitionPhase === 'out' ? OUT_DURATION : IN_DURATION;
        const left = dur - rec.elapsed;
        if (remaining < left) {
          rec.elapsed += remaining;
          break;
        }
        remaining -= left;
        if (rec.transitionPhase === 'out') {
          rec.currentState = rec.queuedState || rec.currentState;
          rec.queuedState = null;
          rec.phase = 0;
          rec.elapsed = 0;
          rec.transitionPhase = 'in';
          rec.box.setAttribute('data-ag-wait-mode', rec.currentState);
        } else {
          rec.phase = 0;
          rec.elapsed = 0;
          rec.transitionPhase = 'loop';
        }
      }
    }
    renderDotsPose(rec);
  }

  function queueSemanticState(rec, targetState) {
    if (!STATE_CONFIGS[targetState]) return;
    if (targetState === rec.currentState && rec.transitionPhase === 'loop') {
      rec.queuedState = null;
      return;
    }
    if (targetState !== rec.currentState) {
      rec.queuedState = targetState;
    }
  }

  function removeOverlay(id) {
    const rec = overlays.get(id);
    if (!rec) return;
    if (rec.box && rec.box.parentNode) rec.box.remove();
    overlays.delete(id);
  }

  function positionBox(rec, rect) {
    const x = Math.round(rect.left);
    const y = Math.round(rect.top + Math.max(0, (rect.height - 18) / 2));
    if (x !== rec.lastX || y !== rec.lastY) {
      rec.lastX = x;
      rec.lastY = y;
      rec.box.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    }
  }

  function isOverlayLoaderMode() {
    const mode = document.documentElement && document.documentElement.getAttribute('data-ag-loader');
    return mode === 'dots' || mode === 'quiet';
  }

  function syncOverlays() {
    if (isStaleInstance()) {
      destroyAll();
      return;
    }
    if (!isSkinActive() || document.hidden || !isOverlayLoaderMode()) {
      destroyAll();
      return;
    }
    purgeForeignOverlays();

    const nodes = document.querySelectorAll('.animate-shimmer-text');
    const seen = new Set();
    const pending = [];

    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (isExcludedShimmer(el)) {
        if (el.getAttribute('data-ag-no-wait-icon') !== '1') {
          el.setAttribute('data-ag-no-wait-icon', '1');
        }
        continue;
      }
      if (el.hasAttribute('data-ag-no-wait-icon')) {
        el.removeAttribute('data-ag-no-wait-icon');
      }
      if (!isElementVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 12 || rect.height < 8 || !isInsideScrollBounds(el, rect)) continue;

      let id = el.getAttribute('data-ag-wait-id');
      if (!id || !overlays.has(id)) {
        id = String(nextId++);
        el.setAttribute('data-ag-wait-id', id);
      }
      seen.add(id);
      pending.push({ id: id, el: el, rect: rect, state: inferSemanticState(el.textContent) });
    }

    for (let p = 0; p < pending.length; p++) {
      const item = pending[p];
      let rec = overlays.get(item.id);
      if (!rec) {
        const created = createOverlayNode(item.state);
        rec = {
          id: item.id,
          el: item.el,
          box: created.box,
          svg: created.svg,
          dotEls: created.dotEls,
          currentState: item.state,
          queuedState: null,
          phase: 0,
          transitionPhase: 'loop',
          elapsed: 0,
          lastX: NaN,
          lastY: NaN,
        };
        overlays.set(item.id, rec);
        renderDotsPose(rec);
      } else {
        rec.el = item.el;
        queueSemanticState(rec, item.state);
      }
      positionBox(rec, item.rect);
    }

    for (const id of Array.from(overlays.keys())) {
      if (!seen.has(id)) removeOverlay(id);
    }
  }

  function destroyAll() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameTs = 0;
    for (const id of Array.from(overlays.keys())) {
      removeOverlay(id);
    }
    purgeForeignOverlays();
  }

  function renderFrame(now) {
    rafId = 0;
    if (isStaleInstance() || !isSkinActive() || document.hidden || !isOverlayLoaderMode()) {
      destroyAll();
      return;
    }

    const dt = lastFrameTs > 0 ? Math.min(0.1, (now - lastFrameTs) / 1000) : 0;
    lastFrameTs = now;

    const isDotsMode = document.documentElement && document.documentElement.getAttribute('data-ag-loader') === 'dots';
    const reduced = isReducedMotion();

    // Batch all layout reads before DOM writes to prevent layout thrashing
    const snapshot = [];
    for (const [id, rec] of overlays.entries()) {
      if (!rec.el || !rec.el.isConnected || !isElementVisible(rec.el)) {
        snapshot.push({ id: id, remove: true });
        continue;
      }
      const rect = rec.el.getBoundingClientRect();
      if (rect.width < 12 || rect.height < 8 || !isInsideScrollBounds(rec.el, rect)) {
        snapshot.push({ id: id, remove: true });
        continue;
      }
      snapshot.push({
        id: id,
        rec: rec,
        rect: rect,
        state: isDotsMode ? inferSemanticState(rec.el.textContent) : null,
      });
    }

    for (let i = 0; i < snapshot.length; i++) {
      const s = snapshot[i];
      if (s.remove) {
        removeOverlay(s.id);
        continue;
      }
      positionBox(s.rec, s.rect);
      if (isDotsMode) {
        if (s.state) queueSemanticState(s.rec, s.state);
        if (reduced) {
          s.rec.phase = 0;
          s.rec.transitionPhase = 'loop';
          renderDotsPose(s.rec);
        } else {
          stepDotsEngine(s.rec, dt);
        }
      }
    }

    if (overlays.size > 0 && !document.hidden) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      lastFrameTs = 0;
    }
  }

  function ensureLoop() {
    if (isStaleInstance()) {
      destroyAll();
      return;
    }
    syncOverlays();
    if (overlays.size > 0 && !rafId && !document.hidden) {
      lastFrameTs = 0;
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  registry.onCleanup(destroyAll);
  registry.addListener(document, 'visibilitychange', function () {
    if (document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastFrameTs = 0;
    } else {
      ensureLoop();
    }
  });
  registry.addListener(window, 'scroll', ensureLoop, true);
  registry.addListener(window, 'resize', ensureLoop);
  registry.setIntervalTracked(ensureLoop, 450);

  ensureLoop();

  return {
    sync: ensureLoop,
    _testExports: {
      evaluateState: evaluateState,
      evaluateHubTransition: evaluateHubTransition,
      inferSemanticState: inferSemanticState,
      STATE_CONFIGS: STATE_CONFIGS,
    },
  };
}

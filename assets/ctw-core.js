/* CTW project website: the engine behind the illustrations.
   Context-tree weighting with KT leaves (log2 domain, nodes created on demand),
   a seeded random generator, the synthetic sources of the Data page, expert
   aggregation, and a small SVG chart helper. No libraries. */
(function (root) {
  "use strict";

  var LN2 = Math.LN2;
  function log2(x) { return Math.log(x) / LN2; }
  // log2(2^a + 2^b), safe for large magnitudes
  function lae2(a, b) {
    if (a === -Infinity) return b;
    if (b === -Infinity) return a;
    var m = a > b ? a : b;
    return m + log2(Math.pow(2, a - m) + Math.pow(2, b - m));
  }
  function h2(p) {
    if (p <= 0 || p >= 1) return 0;
    return -p * log2(p) - (1 - p) * log2(1 - p);
  }

  /* ------------------------------------------------------------ random numbers
     mulberry32: small, fast, and reproducible from a seed. */
  function Rng(seed) {
    var s = (seed >>> 0) || 1;
    var spare = null;
    function next() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      bern: function (p) { return next() < p ? 1 : 0; },
      normal: function () {
        if (spare !== null) { var v = spare; spare = null; return v; }
        var u = 0, w = 0;
        while (u === 0) u = next();
        w = next();
        var r = Math.sqrt(-2 * Math.log(u));
        spare = r * Math.sin(2 * Math.PI * w);
        return r * Math.cos(2 * Math.PI * w);
      }
    };
  }

  /* ------------------------------------------------------------ CTW
     M-ary target, contexts are arrays (most important symbol first) of length
     >= D whose entries can be any value usable as an object key. */
  function newNode(M) {
    var c = [];
    for (var a = 0; a < M; a++) c.push(0);
    return { c: c, n: 0, lpe: 0, lpw: 0, lpi: 0, ch: Object.create(null) };
  }

  function CTW(M, D, beta) {
    this.M = M;
    this.D = D;
    this.beta = beta == null ? 0.5 : beta;
    this.lb = log2(this.beta);
    this.l1b = log2(1 - this.beta);
    this.root = newNode(M);
    this.n = 0;
    this.bits = 0;
  }

  // nodes on the path of ctx; with create=false the path stops at the first unvisited node
  CTW.prototype.path = function (ctx, create) {
    var p = [this.root], s = this.root;
    for (var d = 0; d < this.D; d++) {
      var k = ctx[d], nx = s.ch[k];
      if (!nx) {
        if (!create) break;
        nx = s.ch[k] = newNode(this.M);
      }
      p.push(nx);
      s = nx;
    }
    return p;
  };

  // stop probability b_s = beta Pe / Pw (1 at maximum depth)
  CTW.prototype.stopProb = function (node, depth) {
    if (depth >= this.D) return 1;
    return Math.pow(2, this.lb + node.lpe - node.lpw);
  };

  CTW.prototype.kt = function (node) {
    var out = [], M = this.M;
    for (var a = 0; a < M; a++) out.push((node.c[a] + 0.5) / (node.n + 0.5 * M));
    return out;
  };

  /* The forecast as a mixture over depths (Proposition 3.4 of the starter guide):
     Q(a) = sum_d w_d P_KT(a | s_d), w_d = b_d prod_{k<d} (1 - b_k).
     Returns {p, levels}; levels[d] = {node, kt, b, w} for the visited part of the path,
     and a last level with uniform KT if the path leaves the visited tree. */
  CTW.prototype.forecast = function (ctx) {
    var M = this.M, p = [], levels = [], reach = 1, a, d;
    for (a = 0; a < M; a++) p.push(0);
    var path = this.path(ctx, false);
    for (d = 0; d <= this.D; d++) {
      var node = path[d], kt, b;
      if (node) {
        kt = this.kt(node);
        b = this.stopProb(node, d);
      } else {
        kt = [];
        for (a = 0; a < M; a++) kt.push(1 / M);
        b = 1;
      }
      var w = reach * b;
      for (a = 0; a < M; a++) p[a] += w * kt[a];
      levels.push({ node: node || null, depth: d, kt: kt, b: b, w: w });
      reach *= 1 - b;
      if (!node || reach <= 0) break;
    }
    return { p: p, levels: levels };
  };

  // learn symbol a in context ctx; returns its code length -log2 Q(a | past) in bits
  CTW.prototype.update = function (a, ctx) {
    var M = this.M, p = this.path(ctx, true), D = this.D, d, old = [];
    for (d = 0; d <= D; d++) old.push(p[d].lpw);
    for (d = D; d >= 0; d--) {
      var s = p[d];
      s.lpe += log2((s.c[a] + 0.5) / (s.n + 0.5 * M));
      s.c[a] += 1;
      s.n += 1;
      if (d === D) {
        s.lpw = s.lpe;
      } else {
        s.lpi += p[d + 1].lpw - old[d + 1];
        s.lpw = lae2(this.lb + s.lpe, this.l1b + s.lpi);
      }
    }
    var bits = old[0] - this.root.lpw;
    this.bits += bits;
    this.n += 1;
    return bits;
  };

  CTW.prototype.child = function (node, key) {
    return node ? node.ch[key] || null : null;
  };

  // code lengths of a whole sequence: ys[t] with contexts ctxs[t]
  function ctwLosses(ys, ctxs, M, D) {
    var m = new CTW(M, D), out = new Float64Array(ys.length);
    for (var t = 0; t < ys.length; t++) out[t] = m.update(ys[t], ctxs[t]);
    return out;
  }

  /* ------------------------------------------------------------ sources
     Every signal column is aligned so that x[t] is known when y[t] is forecast. */
  var TREE_SOURCE = {
    // leaves read (y[t-1], y[t-2]); theta = P(y[t] = 1 | leaf)
    leaves: [
      { ctx: [1], theta: 0.15 },
      { ctx: [0, 1], theta: 0.85 },
      { ctx: [0, 0], theta: 0.5 }
    ]
  };
  function treeTheta(prev1, prev2) {
    if (prev1 === 1) return 0.15;
    return prev2 === 1 ? 0.85 : 0.5;
  }
  function treeSource(n, seed) {
    var r = Rng(seed), y = [], p1 = 0, p2 = 0;
    for (var t = 0; t < n; t++) {
      var v = r.bern(treeTheta(p1, p2));
      y.push(v);
      p2 = p1; p1 = v;
    }
    return y;
  }
  // entropy rate of the tree source, from the stationary law of (y[t-1], y[t-2])
  function treeEntropyRate() {
    var pi = [0.25, 0.25, 0.25, 0.25]; // index 2*y1 + y2
    for (var it = 0; it < 500; it++) {
      var nx = [0, 0, 0, 0];
      for (var s = 0; s < 4; s++) {
        var y1 = s >> 1, y2 = s & 1, th = treeTheta(y1, y2);
        nx[2 * 1 + y1] += pi[s] * th;
        nx[2 * 0 + y1] += pi[s] * (1 - th);
      }
      pi = nx;
    }
    var h = 0;
    for (var k = 0; k < 4; k++) h += pi[k] * h2(treeTheta(k >> 1, k & 1));
    return h;
  }

  // three signals, only x1 and x2 matter: x1 = 1 -> 0.85; x1 = 0, x2 = 1 -> 0.2; x1 = x2 = 0 -> 0.5
  function signalTheta(x) {
    if (x[0] === 1) return 0.85;
    return x[1] === 1 ? 0.2 : 0.5;
  }
  function signalSource(n, seed) {
    var r = Rng(seed), y = [], x = [];
    for (var t = 0; t < n; t++) {
      var s = [r.bern(0.5), r.bern(0.5), r.bern(0.5)];
      x.push(s);
      y.push(r.bern(signalTheta(s)));
    }
    return { y: y, x: x };
  }
  var SIGNAL_ENTROPY = 0.5 * h2(0.85) + 0.25 * h2(0.2) + 0.25 * h2(0.5);

  // directed information demo: x i.i.d. fair bits; y = x xor noise, or y = x xor y[t-1] xor noise
  function diSource(kind, n, p, seed) {
    var r = Rng(seed), x = [], y = [], prev = 0;
    for (var t = 0; t < n; t++) {
      var xt = r.bern(0.5), nt = r.bern(p);
      var yt = kind === "memory" ? (xt ^ prev ^ nt) : (xt ^ nt);
      x.push(xt); y.push(yt); prev = yt;
    }
    return { x: x, y: y };
  }

  /* selection demo: six candidate signals.
     x1 strong; x2 = x1 seen through a BSC(0.1) (redundant); x3 weak; x4, x5 matter only
     through x4 xor x5 (synergy); x6 noise. P(y = 1) = 0.5 + 0.3 s1 + 0.1 s3 + 0.1 s45 with s = +-1. */
  function selectionTheta(x) {
    var s1 = 2 * x[0] - 1, s3 = 2 * x[2] - 1, s45 = 2 * (x[3] ^ x[4]) - 1;
    return 0.5 + 0.3 * s1 + 0.1 * s3 + 0.1 * s45;
  }
  function selectionSource(n, seed) {
    var r = Rng(seed), x = [], y = [];
    for (var t = 0; t < n; t++) {
      var x1 = r.bern(0.5), x2 = x1 ^ r.bern(0.1), x3 = r.bern(0.5), x4 = r.bern(0.5), x5 = r.bern(0.5), x6 = r.bern(0.5);
      var row = [x1, x2, x3, x4, x5, x6];
      x.push(row);
      y.push(r.bern(selectionTheta(row)));
    }
    return { x: x, y: y };
  }

  // experts demo: four signals; y copies the signal of the current regime through a BSC(0.15)
  function switchingSource(n, regimeOf, seed) {
    var r = Rng(seed), x = [], y = [], reg = [];
    for (var t = 0; t < n; t++) {
      var row = [r.bern(0.5), r.bern(0.5), r.bern(0.5), r.bern(0.5)];
      var j = regimeOf(t);
      x.push(row); reg.push(j);
      y.push(row[j] ^ r.bern(0.15));
    }
    return { x: x, y: y, regime: reg };
  }

  /* ------------------------------------------------------------ expert aggregation
     Exponential weights with learning rate eta on the log-loss (eta = 1 is the Bayesian
     mixture), then fixed share: w <- (1 - alpha) w + alpha / K. probs[t][k] = Q_k(y_t). */
  function aggregate(probs, eta, alpha) {
    var T = probs.length, K = probs[0].length, w = [], k, t;
    for (k = 0; k < K; k++) w.push(1 / K);
    var weights = [], bits = new Float64Array(T);
    for (t = 0; t < T; t++) {
      weights.push(w.slice());
      var q = 0;
      for (k = 0; k < K; k++) q += w[k] * probs[t][k];
      bits[t] = -log2(q);
      var z = 0;
      for (k = 0; k < K; k++) { w[k] *= Math.pow(probs[t][k], eta); z += w[k]; }
      for (k = 0; k < K; k++) w[k] = (1 - alpha) * w[k] / z + alpha / K;
    }
    return { weights: weights, bits: bits };
  }

  /* ------------------------------------------------------------ SVG helpers */
  var SVGNS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function html(tag, attrs, parent, text) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function niceTicks(lo, hi, count) {
    var span = hi - lo;
    if (!(span > 0)) return [lo];
    var step = Math.pow(10, Math.floor(log2(span / count) / log2(10)));
    var err = (count * step) / span;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var out = [], v = Math.ceil(lo / step) * step;
    for (; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return out;
  }
  function fmt(v, digits) {
    if (!isFinite(v)) return "–";
    var d = digits == null ? 3 : digits;
    var s = v.toFixed(d);
    return s.replace("-", "−");
  }
  function fmtTick(v) {
    var a = Math.abs(v), s;
    if (a >= 10000) s = (v / 1000).toFixed(0) + "k";
    else if (a >= 1000 && v % 1000 === 0) s = (v / 1000) + "k";
    else if (a >= 100 || v === Math.round(v)) s = String(Math.round(v));
    else if (a >= 1) s = v.toFixed(1);
    else s = v.toFixed(2);
    return s.replace("-", "−");
  }

  /* chart(svg, {w, h, x: [lo, hi], y: [lo, hi], xlabel, ylabel, series: [{xs, ys, cls}],
     hlines: [{y, cls, label}], vlines: [{x, cls, label}], areas: [...]}) */
  // inner width of an element's parent, so that an SVG drawn at that width is not rescaled
  function autoWidth(svg, fallback) {
    var p = svg.parentNode, w = p ? p.clientWidth : 0;
    if (!w) return fallback;
    if (root.getComputedStyle) {
      var cs = root.getComputedStyle(p);
      w -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    }
    return Math.max(260, Math.round(w));
  }
  // call fn when the width of el changes (debounced)
  function onResize(el, fn) {
    if (!("ResizeObserver" in root)) return;
    var last = el.clientWidth, timer = null;
    new root.ResizeObserver(function () {
      var w = el.clientWidth;
      if (Math.abs(w - last) < 8) return;
      last = w;
      clearTimeout(timer);
      timer = setTimeout(fn, 120);
    }).observe(el);
  }

  // the label of a reference line takes its colour class, not its dashes
  function labelClass(cls) {
    return "reflabel " + (cls || "").split(/\s+/).filter(function (c) { return c && c !== "ref"; }).join(" ");
  }

  function chart(svg, o) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var W = o.fixed ? (o.w || 640) : autoWidth(svg, o.w || 640), H = o.h || 260;
    var m = { l: 52, r: 14, t: o.ylabel ? 22 : 14, b: 40 };
    if (o.margin) for (var mk in o.margin) m[mk] = o.margin[mk];
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var x0 = m.l, x1 = W - m.r, y0 = H - m.b, y1 = m.t;
    function X(v) { return x0 + (x1 - x0) * (v - o.x[0]) / (o.x[1] - o.x[0]); }
    function Y(v) { return y0 + (y1 - y0) * (v - o.y[0]) / (o.y[1] - o.y[0]); }
    var g = el("g", { "class": "ch-grid" }, svg);
    niceTicks(o.y[0], o.y[1], o.yticks || 5).forEach(function (v) {
      el("line", { x1: x0, x2: x1, y1: Y(v), y2: Y(v), "class": v === 0 ? "zero" : "grid" }, g);
      var t = el("text", { x: x0 - 7, y: Y(v) + 3.5, "text-anchor": "end", "class": "tick" }, g);
      t.textContent = fmtTick(v);
    });
    niceTicks(o.x[0], o.x[1], Math.min(o.xticks || 6, Math.max(3, Math.floor((W - m.l - m.r) / 70)))).forEach(function (v) {
      el("line", { x1: X(v), x2: X(v), y1: y0, y2: y0 + 4, "class": "axis" }, g);
      var t = el("text", { x: X(v), y: y0 + 16, "text-anchor": "middle", "class": "tick" }, g);
      t.textContent = fmtTick(v);
    });
    el("line", { x1: x0, x2: x1, y1: y0, y2: y0, "class": "axis" }, g);
    el("line", { x1: x0, x2: x0, y1: y0, y2: y1, "class": "axis" }, g);
    if (o.xlabel) { var xl = el("text", { x: (x0 + x1) / 2, y: H - 6, "text-anchor": "middle", "class": "label" }, g); xl.textContent = o.xlabel; }
    if (o.ylabel) { var yl = el("text", { x: x0, y: y1 - 3, "text-anchor": "start", "class": "label" }, g); yl.textContent = o.ylabel; }
    var plot = el("g", { "class": "ch-plot" }, svg);
    var clipId = "clip" + Math.random().toString(36).slice(2, 9);
    var cp = el("clipPath", { id: clipId }, svg);
    el("rect", { x: x0, y: y1 - 2, width: x1 - x0, height: y0 - y1 + 4 }, cp);
    plot.setAttribute("clip-path", "url(#" + clipId + ")");
    (o.areas || []).forEach(function (a) {
      var pts = [], i;
      for (i = 0; i < a.xs.length; i++) pts.push(X(a.xs[i]).toFixed(1) + "," + Y(a.hi[i]).toFixed(1));
      for (i = a.xs.length - 1; i >= 0; i--) pts.push(X(a.xs[i]).toFixed(1) + "," + Y(a.lo[i]).toFixed(1));
      el("polygon", { points: pts.join(" "), "class": a.cls }, plot);
    });
    (o.vlines || []).forEach(function (l) {
      el("line", { x1: X(l.x), x2: X(l.x), y1: y0, y2: y1, "class": l.cls || "ref" }, plot);
      if (l.label) { var t = el("text", { x: X(l.x) + 4, y: y1 + 10, "class": labelClass(l.cls) }, svg); t.textContent = l.label; }
    });
    (o.hlines || []).forEach(function (l) {
      el("line", { x1: x0, x2: x1, y1: Y(l.y), y2: Y(l.y), "class": l.cls || "ref" }, plot);
      if (l.label) {
        var t = el("text", { x: x1 - 4, y: Y(l.y) - 5, "text-anchor": "end", "class": labelClass(l.cls) }, svg);
        t.textContent = l.label;
      }
    });
    (o.series || []).forEach(function (s) {
      var pts = [], step = Math.max(1, Math.floor(s.xs.length / 900));
      for (var i = 0; i < s.xs.length; i += step) pts.push(X(s.xs[i]).toFixed(1) + "," + Y(s.ys[i]).toFixed(1));
      var last = s.xs.length - 1;
      if (last >= 0 && last % step) pts.push(X(s.xs[last]).toFixed(1) + "," + Y(s.ys[last]).toFixed(1));
      el("polyline", { points: pts.join(" "), "class": "series " + (s.cls || "") }, plot);
    });
    return { X: X, Y: Y, x0: x0, x1: x1, y0: y0, y1: y1 };
  }

  /* ------------------------------------------------------------ small form helpers */
  function field(parent, label) {
    var f = html("label", { "class": "w-field" }, parent);
    html("span", null, f, label);
    return f;
  }
  function select(parent, options, value) {
    var s = html("select", null, parent);
    options.forEach(function (o) {
      var op = html("option", { value: o[0] }, s, o[1]);
      if (String(o[0]) === String(value)) op.selected = true;
    });
    return s;
  }
  function button(parent, text, cls) {
    return html("button", { type: "button", "class": "btn" + (cls ? " " + cls : "") }, parent, text);
  }
  // a labelled slider with its value shown next to the label; show(v) formats the value
  function range(parent, label, min, max, step, value, show) {
    var f = html("label", { "class": "w-field" }, parent);
    var top = html("span", null, f, label + " ");
    var out = html("output", null, top);
    var inp = html("input", { type: "range", min: min, max: max, step: step, value: value }, f);
    function sync() { out.textContent = show ? show(+inp.value) : inp.value; }
    inp.addEventListener("input", sync);
    sync();
    return { input: inp, output: out, field: f, sync: sync };
  }
  function check(parent, label, checked) {
    var f = html("label", { "class": "w-check" }, parent);
    var inp = html("input", { type: "checkbox" }, f);
    inp.checked = !!checked;
    html("span", null, f, label);
    return inp;
  }
  function legend(parent, items) {
    var lg = html("div", { "class": "legend" }, parent);
    items.forEach(function (it) {
      var s = html("span", { "class": it[0] }, lg);
      html("i", it[2] ? { "class": it[2] } : null, s);
      s.appendChild(document.createTextNode(it[1]));
    });
    return lg;
  }
  function reducedMotion() {
    return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  root.CTWLab = {
    ui: { field: field, select: select, button: button, range: range, check: check, legend: legend, reducedMotion: reducedMotion },
    log2: log2, lae2: lae2, h2: h2, Rng: Rng,
    CTW: CTW, ctwLosses: ctwLosses,
    TREE_SOURCE: TREE_SOURCE, treeTheta: treeTheta, treeSource: treeSource, treeEntropyRate: treeEntropyRate,
    signalTheta: signalTheta, signalSource: signalSource, SIGNAL_ENTROPY: SIGNAL_ENTROPY,
    diSource: diSource, selectionTheta: selectionTheta, selectionSource: selectionSource,
    switchingSource: switchingSource, aggregate: aggregate,
    svg: el, html: html, chart: chart, fmt: fmt, niceTicks: niceTicks, autoWidth: autoWidth, onResize: onResize,
    widgets: {}
  };
})(typeof window !== "undefined" ? window : globalThis);

/* Home page: a context tree learning the tree source, live. Node fill = posterior
   probability that the node is a leaf; rings = the true leaves. Below the hero, the
   symbols as they arrive, highlighted by their code length. Static if the reader
   prefers reduced motion; paused while off screen. */
(function () {
  "use strict";
  var L = window.CTWLab;
  var D = 3, N = 1800;
  var TRUE = { "1": true, "0,1": true, "0,0": true };

  L.widgets.hero = function (root, args) {
    var svg = L.svg("svg", { "class": "tree hero-tree", role: "img",
      "aria-label": "A depth-3 context tree learning a binary source; filled nodes carry the forecast" }, root);
    var read = L.html("div", { "class": "hero-read" }, root);
    var cap = L.html("figcaption", null, root);
    cap.innerHTML = "CTW learning a binary source from its own past, one symbol at a time. " +
      "Fill: posterior probability that a node is a leaf. Rings: the true leaves.";
    var tapeBox = args.tape ? document.getElementById(args.tape) : null;
    var tapeRow = null;
    if (tapeBox) {
      tapeBox.textContent = "";
      var wrap = L.html("div", { "class": "wrap" }, tapeBox);
      tapeRow = L.html("div", { "class": "tape-row", "aria-hidden": "true" }, wrap);
      L.html("div", { "class": "tape-cap" }, wrap,
        "the same symbols as they arrive: the brighter, the more bits CTW paid for it");
    }

    var seed = +(args.seed || 3), y, model, t, costs, timer = null, visible = true, paused = false, done = false;
    var still = L.ui.reducedMotion();
    var btn = L.html("button", { type: "button", "class": "hero-pause" }, read);

    function ctx(i) { return [i >= 1 ? y[i - 1] : 0, i >= 2 ? y[i - 2] : 0, i >= 3 ? y[i - 3] : 0]; }
    function reset() { y = L.treeSource(N, seed); model = new L.CTW(2, D); t = 0; costs = []; done = false; }
    function step() { costs.push(model.update(y[t], ctx(t))); t += 1; }

    function render() {
      L.treeView(svg, model, {
        D: D, w: "auto", maxW: 620, h: 290, r: 13, left: 64, leftNarrow: 48, top: 22, bottom: 24,
        levelLabel: function (d) { return "y[t−" + d + "]"; },
        edgeLabel: function (d, v) { return String(v); },
        path: t < N ? ctx(t) : null, truth: TRUE, counts: false
      });
      while (read.firstChild !== btn) read.removeChild(read.firstChild);
      function item(label, val, cls) {
        var s = L.html("span", cls ? { "class": cls } : null);
        s.innerHTML = label + " <b>" + val + "</b>";
        read.insertBefore(s, btn);
      }
      item("symbols", String(t));
      item("CTW", t ? L.fmt(model.bits / t, 3) + " bit/symbol" : "–", "gold");
      item("entropy rate", L.fmt(L.treeEntropyRate(), 3));
      btn.textContent = still ? "" : (paused ? "▶ play" : "❚❚ pause");
      btn.style.display = still ? "none" : "";
      if (tapeRow) {
        tapeRow.textContent = "";
        var from = Math.max(0, costs.length - 150);
        for (var i = from; i < costs.length; i++) {
          var sp = L.html("span", null, tapeRow, String(y[i]));
          var a = Math.min(1, costs[i] / 2.8);
          sp.style.background = "rgba(242, 184, 75, " + (0.75 * a).toFixed(3) + ")";
          sp.style.opacity = (0.45 + 0.55 * a).toFixed(3);
        }
      }
    }

    function delay() { return t < 25 ? 420 : t < 120 ? 140 : t < 500 ? 60 : 30; }
    function tick() {
      timer = null;
      if (!visible || paused) return;
      if (t >= N) {
        if (!done) { done = true; timer = setTimeout(function () { seed += 1; reset(); render(); schedule(); }, 6000); }
        return;
      }
      var k = t < 500 ? 1 : 3;
      for (var i = 0; i < k && t < N; i++) step();
      render();
      schedule();
    }
    function schedule() { if (!timer && !still) timer = setTimeout(tick, done ? 0 : delay()); }

    btn.addEventListener("click", function () {
      paused = !paused;
      if (!paused) schedule();
      render();
    });

    reset();
    if (still) {
      for (var i = 0; i < 1200; i++) step();
      render();
      L.onResize(root, render);
      return;
    }
    render();
    L.onResize(root, render);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) schedule();
      }).observe(root);
    }
    document.addEventListener("visibilitychange", function () {
      visible = !document.hidden;
      if (visible) schedule();
    });
    schedule();
  };
})();

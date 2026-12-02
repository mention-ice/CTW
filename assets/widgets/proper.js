/* Problem page: the log-loss is a proper score. For a binary target with P(Y = 1) = p and a
   forecast q, the mean code length is h(p) + D(p || q): it is smallest when q = p, and the
   excess over the entropy is the divergence. */
(function () {
  "use strict";
  var L = window.CTWLab, U = L.ui;

  function kl(p, q) {
    var s = 0;
    if (p > 0) s += p * L.log2(p / q);
    if (p < 1) s += (1 - p) * L.log2((1 - p) / (1 - q));
    return s;
  }

  L.widgets.proper = function (root) {
    var head = L.html("div", { "class": "w-head" }, root);
    L.html("p", { "class": "w-title" }, head, "Telling the truth is optimal");
    L.html("p", { "class": "w-sub" }, head, "binary target · mean log-loss in bits");
    var ctr = L.html("div", { "class": "w-controls" }, root);
    var rp = U.range(ctr, "true P(Y = 1): p =", 0.01, 0.99, 0.01, 0.7, function (v) { return v.toFixed(2); });
    var rq = U.range(ctr, "your forecast: q =", 0.01, 0.99, 0.01, 0.4, function (v) { return v.toFixed(2); });
    var bt = L.html("div", { "class": "w-buttons" }, ctr);
    var bTruth = U.button(bt, "Say q = p");
    var svg = L.svg("svg", { "class": "chart", role: "img", "aria-label": "Mean log-loss as a function of the forecast" }, root);
    U.legend(root, [["c-green", "mean code length h(p) + D(p‖q)"], ["c-gray", "entropy h(p)", "dash"], ["c-red", "excess D(p‖q)"]]);
    var read = L.html("div", { "class": "w-read" }, root);

    function render() {
      var p = +rp.input.value, q = +rq.input.value, xs = [], ys = [];
      for (var i = 1; i < 400; i++) { var v = i / 400; xs.push(v); ys.push(L.h2(p) + kl(p, v)); }
      var H = L.h2(p), E = H + kl(p, q);
      var c = L.chart(svg, {
        w: 640, h: 250, x: [0, 1], y: [0, 3], xlabel: "forecast q of P(Y = 1)", ylabel: "bits per symbol",
        series: [{ xs: xs, ys: ys, cls: "c-green" }],
        hlines: [{ y: H, cls: "ref", label: "h(p) = " + L.fmt(H, 3) }],
        vlines: [{ x: p, cls: "ref c-green", label: "q = p" }]
      });
      // the excess at q, and the point
      L.svg("line", { x1: c.X(q), x2: c.X(q), y1: c.Y(H), y2: c.Y(Math.min(E, 3)), "class": "excess" }, svg);
      L.svg("circle", { cx: c.X(q), cy: c.Y(Math.min(E, 3)), r: 5, "class": "dot c-green" }, svg);
      read.innerHTML = "";
      [["mean code length", L.fmt(E, 3) + " bits", "good"], ["entropy h(p)", L.fmt(H, 3) + " bits"],
        ["excess D(p‖q)", L.fmt(E - H, 3) + " bits", E - H > 0.005 ? "bad" : ""]].forEach(function (it) {
        var s = L.html("span", it[2] ? { "class": it[2] } : null, read);
        s.innerHTML = it[0] + " <b>" + it[1] + "</b>";
      });
    }
    rp.input.addEventListener("input", render);
    rq.input.addEventListener("input", render);
    bTruth.addEventListener("click", function () { rq.input.value = rp.input.value; rq.sync(); render(); });
    render();
    L.onResize(root, render);
  };
})();

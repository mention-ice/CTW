/* Experts page: four experts, one per signal; expert k says P(y = x_k) = 0.85. The useful
   signal changes three times. The Bayesian mixture (exponential weights, eta = 1) sticks to
   the expert that was good for longest; fixed share keeps a fraction alpha of the weight
   moving, and tracks the switches. Excess code length is measured against the oracle that
   follows the right expert, with the fixed-share bound. */
(function () {
  "use strict";
  var L = window.CTWLab, U = L.ui;
  var K = 4, REG = [0, 1, 2, 0], COLORS = ["c-green", "c-amber", "c-blue", "c-purple"];
  var NAMES = ["x₁", "x₂", "x₃", "x₄"];
  var SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  // 10^v written as "3.2 × 10⁻⁴"
  function sci(v) {
    var e = Math.floor(v + 1e-9), m = Math.pow(10, v - e);
    return m.toFixed(1) + " × 10" + String(e).split("").map(function (c) { return SUP[c]; }).join("");
  }

  L.widgets.experts = function (root, args) {
    var head = L.html("div", { "class": "w-head" }, root);
    L.html("p", { "class": "w-title" }, head, "Tracking the best expert");
    L.html("p", { "class": "w-sub" }, head, "4 experts · expert k says P(y = xₖ) = 0.85");
    var ctr = L.html("div", { "class": "w-controls" }, root);
    var sLen = U.select(U.field(ctr, "Each regime lasts"), [[500, "500 steps"], [2000, "2 000 steps"], [5000, "5 000 steps"]], args.len || 2000);
    var ra = U.range(ctr, "fixed share α =", -6, -1, 0.1, -3, sci);
    var bNew = U.button(L.html("div", { "class": "w-buttons" }, ctr), "New data");

    var c1 = L.html("div", { "class": "ex-chart" }, root);
    L.html("p", { "class": "chart-title" }, c1, "Weights of the Bayesian mixture (α = 0)");
    var svg1 = L.svg("svg", { "class": "chart", role: "img", "aria-label": "Weights of the Bayesian mixture over time" }, c1);
    var c2 = L.html("div", { "class": "ex-chart" }, root);
    var t2 = L.html("p", { "class": "chart-title" }, c2, "");
    var svg2 = L.svg("svg", { "class": "chart", role: "img", "aria-label": "Weights of the fixed-share mixture over time" }, c2);
    U.legend(root, NAMES.map(function (nm, k) { return [COLORS[k], "expert using " + nm]; }));
    var c3 = L.html("div", { "class": "ex-chart" }, root);
    L.html("p", { "class": "chart-title" }, c3, "Bits lost against the oracle that always follows the right signal");
    var svg3 = L.svg("svg", { "class": "chart", role: "img", "aria-label": "Cumulative excess code length" }, c3);
    U.legend(root, [["c-gray", "Bayesian mixture"], ["c-green", "fixed share"], ["c-amber", "fixed-share bound", "dash"]]);
    var read = L.html("div", { "class": "w-read" }, root);
    var seed = 8;

    function run() {
      var len = +sLen.value, n = 4 * len, alpha = Math.pow(10, +ra.input.value);
      t2.textContent = "Weights with fixed share, α = " + sci(+ra.input.value);
      var d = L.switchingSource(n, function (t) { return REG[Math.min(Math.floor(t / len), 3)]; }, seed);
      var probs = new Array(n), oracle = new Float64Array(n), best = [0, 0, 0, 0];
      for (var t = 0; t < n; t++) {
        var row = [];
        for (var k = 0; k < K; k++) {
          var q = d.x[t][k] === d.y[t] ? 0.85 : 0.15;
          row.push(q);
          best[k] += -L.log2(q);
        }
        probs[t] = row;
        oracle[t] = -L.log2(row[d.regime[t]]);
      }
      var bay = L.aggregate(probs, 1, 0), fs = L.aggregate(probs, 1, alpha);

      var step = Math.max(1, Math.floor(n / 600)), xs = [], wb = [[], [], [], []], wf = [[], [], [], []];
      var eb = [], ef = [], bound = [], cb = 0, cf = 0, co = 0, sw = 0;
      var stay = L.log2(1 / (1 - alpha + alpha / K)), jump = L.log2(K / alpha);
      for (t = 0; t < n; t++) {
        cb += bay.bits[t]; cf += fs.bits[t]; co += oracle[t];
        if (t > 0 && d.regime[t] !== d.regime[t - 1]) sw += 1;
        if (t % step === 0 || t === n - 1) {
          xs.push(t + 1);
          for (k = 0; k < K; k++) { wb[k].push(bay.weights[t][k]); wf[k].push(fs.weights[t][k]); }
          eb.push(cb - co); ef.push(cf - co);
          bound.push(L.log2(K) + sw * jump + (t - sw) * stay);
        }
      }
      var vl = [len, 2 * len, 3 * len].map(function (v) { return { x: v, cls: "ref" }; });
      function wchart(svg, w) {
        L.chart(svg, {
          w: 640, h: 170, x: [0, n], y: [0, 1], ylabel: "weight", xticks: 6, yticks: 2, margin: { b: 26 },
          vlines: vl,
          series: w.map(function (ys, k) { return { xs: xs, ys: ys, cls: COLORS[k] }; })
        });
      }
      wchart(svg1, wb);
      wchart(svg2, wf);
      var top = Math.max(eb[eb.length - 1], bound[bound.length - 1], 20);
      L.chart(svg3, {
        w: 640, h: 220, x: [0, n], y: [0, top * 1.05], xlabel: "step t", ylabel: "bits", xticks: 6,
        vlines: vl,
        series: [{ xs: xs, ys: eb, cls: "c-gray" }, { xs: xs, ys: bound, cls: "c-amber dash thin" }, { xs: xs, ys: ef, cls: "c-green" }]
      });

      var bestSingle = Math.min.apply(null, best);
      read.innerHTML = "";
      [["oracle:", L.fmt(co / n, 3) + " bit/step"],
        ["best single expert:", "+" + L.fmt(bestSingle - co, 0) + " bits"],
        ["Bayesian mixture:", "+" + L.fmt(cb - co, 0) + " bits", "bad"],
        ["fixed share:", "+" + L.fmt(cf - co, 0) + " bits", "good"],
        ["its bound:", L.fmt(bound[bound.length - 1], 0) + " bits", "warn"]].forEach(function (it) {
        var s = L.html("span", it[2] ? { "class": it[2] } : null, read);
        s.innerHTML = it[0] + " <b>" + it[1] + "</b>";
      });
    }
    sLen.addEventListener("change", run);
    ra.input.addEventListener("input", run);
    bNew.addEventListener("click", function () { seed += 1; run(); });
    run();
    L.onResize(root, run);
  };
})();

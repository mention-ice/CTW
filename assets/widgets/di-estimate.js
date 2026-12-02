/* Directed-information page: the code-length gain of a signal, estimated by two CTWs run
   prequentially, one with the signal and one without (the estimator I1 of Jiao et al.).
   Left: cumulative gain over the first steps, against the 5-bit threshold.
   Right: the running estimate G(t)/t against the true directed information rate. */
(function () {
  "use strict";
  var L = window.CTWLab, U = L.ui;

  var DESIGNS = {
    past: { label: "y[t−1], then x[t]", D: 2, ctx: function (x, y, t) { return [t ? y[t - 1] : 0, x[t]]; } },
    signal: { label: "x[t], then y[t−1]", D: 2, ctx: function (x, y, t) { return [x[t], t ? y[t - 1] : 0]; } },
    only: { label: "x[t] only (the target's past is dropped)", D: 1, ctx: function (x, y, t) { return [x[t]]; } }
  };

  L.widgets["di-estimate"] = function (root, args) {
    var head = L.html("div", { "class": "w-head" }, root);
    L.html("p", { "class": "w-title" }, head, "Estimating directed information with CTW");
    L.html("p", { "class": "w-sub" }, head, "x[t] fair bits · noise n[t] ~ Bernoulli(p)");
    var ctr = L.html("div", { "class": "w-controls" }, root);
    var sSrc = U.select(U.field(ctr, "Source"), [
      ["bsc", "y[t] = x[t] ⊕ n[t]"],
      ["memory", "y[t] = x[t] ⊕ y[t−1] ⊕ n[t]"]], args.source || "bsc");
    var rp = U.range(ctr, "noise p =", 0, 0.5, 0.01, 0.11, function (v) { return v.toFixed(2); });
    var sDes = U.select(U.field(ctr, "Context of the CTW with the signal"),
      Object.keys(DESIGNS).map(function (k) { return [k, DESIGNS[k].label]; }), args.design || "past");
    var sN = U.select(U.field(ctr, "Length n"), [[500, "500"], [2000, "2 000"], [10000, "10 000"]], 2000);
    var bNew = U.button(L.html("div", { "class": "w-buttons" }, ctr), "New data");

    var grid = L.html("div", { "class": "two-charts" }, root);
    var c1 = L.html("div", null, grid);
    L.html("p", { "class": "chart-title" }, c1, "Cumulative gain G(t), first 300 steps");
    var svg1 = L.svg("svg", { "class": "chart", role: "img", "aria-label": "Cumulative code-length gain and the 5-bit threshold" }, c1);
    var c2 = L.html("div", null, grid);
    L.html("p", { "class": "chart-title" }, c2, "Estimate G(t)/t over the whole sequence");
    var svg2 = L.svg("svg", { "class": "chart", role: "img", "aria-label": "Running estimate of the directed information rate" }, c2);
    U.legend(root, [["c-green", "CTW estimate"], ["c-amber", "true rate", "dash"], ["c-red", "5-bit threshold", "dash"]]);
    var read = L.html("div", { "class": "w-read" }, root);
    var note = L.html("p", { "class": "w-note" }, root);
    var seed = 5;

    function run() {
      var kind = sSrc.value, p = +rp.input.value, n = +sN.value, des = DESIGNS[sDes.value];
      var d = L.diSource(kind, n, p, seed), x = d.x, y = d.y;
      var ref = new L.CTW(2, 1), sig = new L.CTW(2, des.D);
      var G = new Float64Array(n), g = 0, cross = -1;
      for (var t = 0; t < n; t++) {
        var l0 = ref.update(y[t], [t ? y[t - 1] : 0]);
        var l1 = sig.update(y[t], des.ctx(x, y, t));
        g += l0 - l1;
        G[t] = g;
        if (cross < 0 && g >= 5) cross = t + 1;
      }
      var truth = 1 - L.h2(p);
      // what the estimator converges to with this context: the information the context carries
      var target = (kind === "memory" && sDes.value === "only") ? 0 : truth;

      var m = Math.min(300, n), xs = [], ys = [], gmin = 0, gmax = 10;
      for (t = 0; t < m; t++) { xs.push(t + 1); ys.push(G[t]); gmin = Math.min(gmin, G[t]); gmax = Math.max(gmax, G[t]); }
      L.chart(svg1, {
        w: 400, h: 250, x: [0, m], y: [Math.floor(gmin - 2), Math.max(gmax * 1.05, 12)],
        xlabel: "step t", ylabel: "bits", xticks: 4,
        series: [{ xs: xs, ys: ys, cls: "c-green" }],
        hlines: [{ y: 5, cls: "ref c-red", label: "5 bits" }],
        vlines: cross > 0 && cross <= m ? [{ x: cross, cls: "ref", label: "t = " + cross }] : []
      });
      var xs2 = [], ys2 = [];
      for (t = 9; t < n; t++) { xs2.push(t + 1); ys2.push(G[t] / (t + 1)); }
      L.chart(svg2, {
        w: 400, h: 250, x: [0, n], y: [-0.2, 1], xlabel: "step t", ylabel: "bit per step", xticks: 4,
        series: [{ xs: xs2, ys: ys2, cls: "c-green" }],
        hlines: [{ y: truth, cls: "ref c-amber", label: "1 − h(p) = " + L.fmt(truth, 3) }]
      });

      read.innerHTML = "";
      [["Î₁ = G(n)/n:", L.fmt(G[n - 1] / n, 3) + " bit/step", "good"],
        ["true rate:", L.fmt(truth, 3) + " bit/step", "warn"],
        ["G(n):", L.fmt(G[n - 1], 1) + " bits"],
        ["5 bits reached:", cross > 0 ? "at t = " + cross : "never", cross > 0 ? "" : "bad"]].forEach(function (it) {
        var s = L.html("span", it[2] ? { "class": it[2] } : null, read);
        s.innerHTML = it[0] + " <b>" + it[1] + "</b>";
      });
      if (kind === "memory" && sDes.value === "only") {
        note.textContent = "Here x[t] alone says nothing about y[t] (their mutual information is 0): the information " +
          "only shows when the target's past is in the same context. The estimate converges to " + L.fmt(target, 1) +
          " bit, not to the directed information.";
      } else if (p >= 0.5) {
        note.textContent = "With p = 0.5 the signal carries nothing: the gain stays below the threshold, and the small " +
          "negative drift is the model cost of the larger mixture.";
      } else if (kind === "bsc" && sDes.value === "past") {
        note.textContent = "Both contexts reach the same limit, but with the useless y[t−1] first, the tree must " +
          "learn x[t] separately in each branch: compare the time to reach 5 bits with the order “x[t], then y[t−1]”.";
      } else {
        note.textContent = "";
      }
    }

    [sSrc, sDes, sN].forEach(function (s) { s.addEventListener("change", run); });
    rp.input.addEventListener("change", run);
    rp.input.addEventListener("input", function () { if (+sN.value <= 2000) run(); });
    bNew.addEventListener("click", function () { seed += 1; run(); });
    run();
    L.onResize(grid, run);
  };
})();

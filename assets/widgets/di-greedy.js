/* Directed-information page: greedy selection of signals by conditional code-length gain,
   on six candidate signals with known roles (strong, redundant, weak, a synergistic pair,
   noise). Each step tries every remaining signal and, optionally, every pair; a move must
   earn 5 bits per added signal. The exact gains, from the generating law, are shown beside. */
(function () {
  "use strict";
  var L = window.CTWLab, U = L.ui;
  var STOP = 5, MAXSTEP = 5;
  var NAMES = ["x₁", "x₂", "x₃", "x₄", "x₅", "x₆"];
  var ROLE = ["strong", "copy of x₁ through a BSC(0.1)", "weak", "useful only with x₅", "useful only with x₄", "noise"];

  // exact law of the six signals: x1 fair, x2 = x1 xor Bernoulli(0.1), x3..x6 fair
  var LAW = [];
  for (var m = 0; m < 64; m++) {
    var x1 = m & 1, f = (m >> 1) & 1;
    LAW.push({ x: [x1, x1 ^ f, (m >> 2) & 1, (m >> 3) & 1, (m >> 4) & 1, (m >> 5) & 1], p: 0.5 * (f ? 0.1 : 0.9) / 16 });
  }
  function condH(S) {
    var g = {};
    LAW.forEach(function (r) {
      var k = S.map(function (j) { return r.x[j]; }).join("");
      var e = g[k] || (g[k] = [0, 0]);
      e[0] += r.p; e[1] += r.p * L.selectionTheta(r.x);
    });
    var h = 0;
    for (var k in g) h += g[k][0] * L.h2(g[k][1] / g[k][0]);
    return h;
  }
  function moveName(mv) { return mv.length === 1 ? NAMES[mv[0]] : "(" + NAMES[mv[0]] + ", " + NAMES[mv[1]] + ")"; }

  L.widgets["di-greedy"] = function (root, args) {
    var head = L.html("div", { "class": "w-head" }, root);
    L.html("p", { "class": "w-title" }, head, "Greedy selection, step by step");
    L.html("p", { "class": "w-sub" }, head, "P(y = 1) = 0.5 + 0.3 s₁ + 0.1 s₃ + 0.1 s₄₅, s = ±1");
    var ctr = L.html("div", { "class": "w-controls" }, root);
    var sN = U.select(U.field(ctr, "Length n"), [[1000, "1 000"], [4000, "4 000"], [20000, "20 000"]], args.n || 4000);
    var cPairs = U.check(ctr, "also try pairs of signals", args.pairs === "1");
    var bNew = U.button(L.html("div", { "class": "w-buttons" }, ctr), "New data");

    var roles = L.html("div", { "class": "gr-roles" }, root);
    NAMES.forEach(function (nm, j) {
      var s = L.html("span", null, roles);
      s.innerHTML = "<b>" + nm + "</b> " + ROLE[j];
    });
    var out = L.html("div", { "class": "gr-steps", "aria-live": "polite" }, root);
    var read = L.html("div", { "class": "w-read" }, root);
    var note = L.html("p", { "class": "w-note" }, root);
    var seed = 21, pending = null;

    function run() {
      var n = +sN.value, pairs = cPairs.checked;
      var d = L.selectionSource(n, seed), X = d.x, y = d.y, cache = {};
      function lossOf(design) {
        var key = design.join(",");
        if (cache[key]) return cache[key];
        var mdl = new L.CTW(2, design.length), out = new Float64Array(n), c = new Array(design.length);
        for (var t = 0; t < n; t++) {
          for (var k = 0; k < design.length; k++) c[k] = X[t][design[k]];
          out[t] = mdl.update(y[t], c);
        }
        return (cache[key] = out);
      }
      function gain(prev, l) { var s = 0; for (var t = 0; t < n; t++) s += prev[t] - l[t]; return s; }

      var design = [], prev = lossOf([]), steps = [];
      while (design.length < MAXSTEP) {
        var cands = [0, 1, 2, 3, 4, 5].filter(function (c) { return design.indexOf(c) < 0; });
        if (!cands.length) break;
        var moves = [], single = {};
        cands.forEach(function (c) {
          var l = lossOf(design.concat([c]));
          var g = gain(prev, l);
          single[c] = g;
          moves.push({ mv: [c], g: g, l: l });
        });
        if (pairs && design.length + 2 <= MAXSTEP && cands.length > 1) {
          var ord = cands.slice().sort(function (a, b) { return single[b] - single[a]; });
          for (var i = 0; i < ord.length; i++) for (var j = i + 1; j < ord.length; j++) {
            var l2 = lossOf(design.concat([ord[i], ord[j]]));
            moves.push({ mv: [ord[i], ord[j]], g: gain(prev, l2), l: l2 });
          }
        }
        var h0 = condH(design);
        moves.forEach(function (mv) { mv.score = mv.g - STOP * mv.mv.length; mv.truth = n * (h0 - condH(design.concat(mv.mv))); });
        moves.sort(function (a, b) { return b.score - a.score; });
        var best = moves[0];
        steps.push({ design: design.slice(), moves: moves, pick: best.score >= 0 ? best : null });
        if (best.score < 0) break;
        design = design.concat(best.mv);
        prev = best.l;
      }
      draw(steps, design, n, pairs);
    }

    function draw(steps, design, n, pairs) {
      out.textContent = "";
      steps.forEach(function (st, k) {
        var box = L.html("div", { "class": "gr-step" }, out);
        var h = L.html("p", { "class": "gr-head" }, box);
        h.innerHTML = "<b>Step " + (k + 1) + "</b> · context so far: " +
          (st.design.length ? st.design.map(function (j) { return NAMES[j]; }).join(" → ") : "empty (KT on y alone)");
        var wrap = L.html("div", { "class": "tbl-wrap" }, box);
        var tb = L.html("table", { "class": "gr-tbl" }, wrap);
        var hr = L.html("tr", null, L.html("thead", null, tb));
        ["add", "gain G (bits)", "G − 5 × size", "n × exact gain"].forEach(function (s) { L.html("th", null, hr, s); });
        var body = L.html("tbody", null, tb);
        var show = st.moves.slice(0, 6);
        show.forEach(function (mv) {
          var r = L.html("tr", { "class": st.pick === mv ? "pick" : "" }, body);
          L.html("td", null, r, moveName(mv.mv));
          L.html("td", { "class": "num" }, r, L.fmt(mv.g, 1));
          L.html("td", { "class": "num " + (mv.score >= 0 ? "pos" : "neg") }, r, L.fmt(mv.score, 1));
          L.html("td", { "class": "num" }, r, L.fmt(Math.abs(mv.truth) < 0.05 ? 0 : mv.truth, 1));
        });
        if (st.moves.length > show.length) {
          var r2 = L.html("tr", { "class": "more" }, body);
          L.html("td", { colspan: "4" }, r2, (st.moves.length - show.length) + " more moves, with lower scores");
        }
        L.html("p", { "class": "gr-verdict" + (st.pick ? "" : " stop") }, box,
          st.pick ? "Add " + moveName(st.pick.mv) + ": it pays for itself by " + L.fmt(st.pick.score, 1) + " bits."
            : "No move earns its 5 bits per signal: stop.");
      });
      read.innerHTML = "";
      var all = [0, 2, 3, 4], hy = condH([]);
      [["selected, in order:", design.length ? design.map(function (j) { return NAMES[j]; }).join(" → ") : "nothing", "good"],
        ["information of the selection:", L.fmt(hy - condH(design), 3) + " bit/step"],
        ["of all four relevant signals:", L.fmt(hy - condH(all), 3) + " bit/step"]].forEach(function (it) {
        var s = L.html("span", it[2] ? { "class": it[2] } : null, read);
        s.innerHTML = it[0] + " <b>" + it[1] + "</b>";
      });
      var has45 = design.indexOf(3) >= 0 && design.indexOf(4) >= 0;
      note.textContent = !pairs && !has45
        ? "x₄ and x₅ are invisible one at a time: each alone has zero gain, given any other signals. Tick “also try pairs”."
        : has45 ? "The pair (x₄, x₅) is found as a pair. Redundancy is accounted for too: the pair (x₁, x₂) gains no more than x₁ alone, and x₂ gains nothing once x₁ is in the context."
          : "";
    }

    function schedule() {
      out.textContent = "";
      L.html("p", { "class": "w-note" }, out, "Running the CTWs…");
      if (pending) clearTimeout(pending);
      pending = setTimeout(function () { pending = null; run(); }, 30);
    }
    sN.addEventListener("change", schedule);
    cPairs.addEventListener("change", schedule);
    bNew.addEventListener("click", function () { seed += 1; schedule(); });
    schedule();
  };
})();

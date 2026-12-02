/* CTW page: watch CTW learn. A binary target, a context of up to four binary symbols
   (the target's own past, three signals in a chosen order, or a sequence typed by the
   reader), the context tree with its posterior, and the forecast as a mixture over depths. */
(function () {
  "use strict";
  var L = window.CTWLab, U = L.ui;
  var N = 5000;
  var ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  var SUB = ["₁", "₂", "₃", "₄"];

  function depthOf(key) { return key === "" ? 0 : key.split(",").length; }

  L.widgets["ctw-tree"] = function (root, args) {
    var st = {
      mode: args.mode || "own",
      D: +(args.D || 3),
      order: +(args.order || 0),
      seed: 11
    };
    var data = null, model = null, t = 0, costs = [], ideal = 0, playing = false, timer = null;

    var head = L.html("div", { "class": "w-head" }, root);
    L.html("p", { "class": "w-title" }, head, "Watch CTW learn");
    L.html("p", { "class": "w-sub" }, head, "binary target · KT leaves · β = 1/2");

    var ctr = L.html("div", { "class": "w-controls" }, root);
    var sMode = U.select(U.field(ctr, "Context"), [
      ["own", "own past (classic CTW)"],
      ["signals", "three signals x₁, x₂, x₃"],
      ["custom", "a sequence you type"]], st.mode);
    var sD = U.select(U.field(ctr, "Depth D"), [[1, "1"], [2, "2"], [3, "3"], [4, "4"]], st.D);
    var fOrder = U.field(ctr, "Order of the signals in the context");
    var sOrder = U.select(fOrder, ORDERS.map(function (o, i) {
      return [i, o.map(function (j) { return "x" + SUB[j]; }).join(" → ")];
    }), st.order);
    var fSeq = U.field(ctr, "Your sequence of 0s and 1s");
    var iSeq = L.html("input", { type: "text", spellcheck: "false", autocomplete: "off", size: "30",
      value: "001001001001001001001001001001001001001001001001001001001001" }, fSeq);
    var btns = L.html("div", { "class": "w-buttons" }, ctr);
    var bStep = U.button(btns, "Step", "primary");
    var b10 = U.button(btns, "+10");
    var b100 = U.button(btns, "+100");
    var bPlay = U.button(btns, "Play");
    var bNew = U.button(btns, "New data");

    var body = L.html("div", { "class": "ct-body" }, root);
    var svgWrap = L.html("div", { "class": "ct-tree" }, body);
    var svg = L.svg("svg", { "class": "tree", role: "img", "aria-label": "Context tree with its posterior weights" }, svgWrap);
    var key = L.html("div", { "class": "legend ct-key" }, svgWrap);
    key.innerHTML = '<span><i class="sq ct-k-fill"></i>fill: P(node is a leaf)</span>' +
      '<span><i class="ct-k-edge"></i>edge weight: P(tree splits there)</span>' +
      '<span><i class="sq ct-k-path"></i>path of the next context</span>' +
      '<span class="ct-k-true-wrap"><i class="sq ct-k-true"></i>true leaves</span>';
    var side = L.html("div", { "class": "ct-side" }, body);
    L.html("p", { "class": "ct-side-title" }, side, "Forecast of the next symbol");
    var ctxLine = L.html("p", { "class": "ct-ctx" }, side);
    var tblWrap = L.html("div", { "class": "tbl-wrap" }, side);
    var tbl = L.html("table", { "class": "ct-mix" }, tblWrap);
    var outcome = L.html("p", { "class": "ct-out" }, side);

    var tapeBox = L.html("div", { "class": "ct-tape" }, root);
    L.html("span", { "class": "ct-tape-lab" }, tapeBox, "last symbols, shaded by their code length:");
    var tape = L.html("div", { "class": "tape" }, tapeBox);
    var read = L.html("div", { "class": "w-read" }, root);
    var note = L.html("p", { "class": "w-note" }, root);

    function order() { return ORDERS[st.order]; }

    function contextAt(i) {
      var c = [], k;
      if (st.mode === "signals") {
        var o = order(), x = data.x[i];
        for (k = 0; k < st.D; k++) c.push(x[o[k]]);
      } else {
        for (k = 1; k <= st.D; k++) c.push(i - k >= 0 ? data.y[i - k] : 0);
      }
      return c;
    }
    function trueP1(i) {
      if (st.mode === "signals") return L.signalTheta(data.x[i]);
      if (st.mode === "own") return L.treeTheta(i >= 1 ? data.y[i - 1] : 0, i >= 2 ? data.y[i - 2] : 0);
      return null;
    }
    function symbolName(depth) {
      if (st.mode === "signals") return "x" + SUB[order()[depth - 1]];
      return "y[t−" + depth + "]";
    }

    function makeData() {
      if (st.mode === "signals") data = L.signalSource(N, st.seed);
      else if (st.mode === "own") data = { y: L.treeSource(N, st.seed) };
      else data = { y: (iSeq.value || "").replace(/[^01]/g, "").split("").map(Number) };
    }
    function reset() {
      model = new L.CTW(2, st.D);
      t = 0; costs = []; ideal = 0;
    }
    function stepOnce() {
      if (t >= data.y.length) return false;
      var a = data.y[t];
      costs.push({ a: a, bits: model.update(a, contextAt(t)) });
      var p = trueP1(t);
      if (p !== null) ideal += -L.log2(a === 1 ? p : 1 - p);
      t += 1;
      return true;
    }
    function advance(k) {
      for (var i = 0; i < k; i++) if (!stepOnce()) { stop(); break; }
      render();
    }
    function replay(target) {
      reset();
      var n = Math.min(target, data.y.length);
      while (t < n) stepOnce();
      render();
    }

    // true leaves (truncated at depth D for the drawing) and the full true tree
    function truth() {
      if (st.mode === "own") {
        var th = function (x) { return L.treeTheta(x[0], x[1]); };
        return { leaves: L.trueLeaves(th, st.D, [0, 1, 2, 3], 4), deep: L.trueLeaves(th, 4, [0, 1, 2, 3], 4) };
      }
      if (st.mode === "signals") {
        var o = order();
        return { leaves: L.trueLeaves(L.signalTheta, st.D, o, 3), deep: L.trueLeaves(L.signalTheta, 3, o, 3) };
      }
      return null;
    }

    function render() {
      var tr = truth();
      var next = t < data.y.length ? contextAt(t) : null;
      L.treeView(svg, model, {
        D: st.D, w: "auto", maxW: 760, h: st.D >= 4 ? 330 : 300, r: st.D >= 4 ? 10 : 12, left: 92,
        levelLabel: function (d, narrow) { return (narrow ? "" : "split on ") + symbolName(d); },
        edgeLabel: st.D <= 3 ? function (d, v) { return String(v); } : null,
        path: next, truth: tr ? tr.leaves : null, counts: st.D <= 3
      });
      key.querySelector(".ct-k-true-wrap").style.display = tr ? "" : "none";

      // the forecast as a mixture over the depths of the next context's path
      tbl.textContent = "";
      var hr = L.html("tr", null, L.html("thead", null, tbl));
      ["depth", "node", "counts 0·1", "KT P(1)"].forEach(function (h) { L.html("th", null, hr, h); });
      L.html("th", null, hr).innerHTML = "weight w<sub>d</sub>";
      var tb = L.html("tbody", null, tbl);
      if (next) {
        var f = model.forecast(next);
        ctxLine.textContent = "next context: " + next.map(function (v, i) { return symbolName(i + 1) + " = " + v; }).join(", ");
        f.levels.forEach(function (lv) {
          var r = L.html("tr", null, tb);
          L.html("td", { "class": "num" }, r, String(lv.depth));
          L.html("td", { "class": "num" }, r, lv.depth === 0 ? "root" : next.slice(0, lv.depth).join(""));
          L.html("td", { "class": "num" }, r, lv.node ? lv.node.c[0] + "·" + lv.node.c[1] : "0·0");
          L.html("td", { "class": "num" }, r, lv.kt[1].toFixed(3));
          var wc = L.html("td", { "class": "num ct-w" }, r);
          var bar = L.html("span", { "class": "ct-bar" }, wc);
          bar.style.width = (Math.max(0, Math.min(1, lv.w)) * 100).toFixed(1) + "%";
          if (lv.w < 0.002) bar.style.display = "none";
          L.html("span", { "class": "ct-wv" }, wc, lv.w.toFixed(3));
        });
        var tf = L.html("tr", { "class": "ct-total" }, tb);
        L.html("td", { colspan: "3" }, tf).innerHTML = "CTW: Σ<sub>d</sub> w<sub>d</sub> P<sub>KT</sub>(1 | s<sub>d</sub>)";
        L.html("td", { "class": "num", colspan: "2" }, tf, "P(1) = " + f.p[1].toFixed(3));
      } else {
        ctxLine.textContent = "End of the data: press New data, or change the settings.";
      }
      if (costs.length) {
        var last = costs[costs.length - 1];
        outcome.innerHTML = "last symbol: <b>" + last.a + "</b>, its code length: <b>" + L.fmt(last.bits, 2) + " bits</b>";
      } else {
        outcome.textContent = "Press Step: the forecast above is made before the symbol is revealed.";
      }

      tape.textContent = "";
      var from = Math.max(0, costs.length - 72);
      for (var i = from; i < costs.length; i++) {
        var sp = L.html("span", null, tape, String(costs[i].a));
        var pc = Math.min(100, Math.round(costs[i].bits / 3 * 100));
        sp.style.background = "color-mix(in srgb, var(--red) " + pc + "%, transparent)";
        sp.title = costs[i].bits.toFixed(2) + " bits";
      }
      if (!costs.length) L.html("span", { "class": "ct-tape-empty" }, tape, "(nothing yet)");

      read.textContent = "";
      note.textContent = "";
      function item(label, val, cls) {
        var s = L.html("span", cls ? { "class": cls } : null, read);
        s.innerHTML = label + " <b>" + val + "</b>";
      }
      item("n =", String(t));
      if (t > 0) {
        var ktBits = 0, cc = [0, 0];
        for (var j = 0; j < costs.length; j++) {
          var a = costs[j].a;
          ktBits += -L.log2((cc[a] + 0.5) / (cc[0] + cc[1] + 1));
          cc[a] += 1;
        }
        item("CTW:", L.fmt(model.bits / t, 3) + " bit/symbol", "good");
        item("no context (KT):", L.fmt(ktBits / t, 3) + " bit/symbol");
        if (tr) {
          item("source entropy:", L.fmt(st.mode === "own" ? L.treeEntropyRate() : L.SIGNAL_ENTROPY, 3) + " bit/symbol");
          var deepTrue = 0;
          Object.keys(tr.deep).forEach(function (k) { deepTrue = Math.max(deepTrue, depthOf(k)); });
          if (deepTrue <= st.D) {
            // Theorem: excess over the true source <= Gamma_D(T) + sum over leaves of (1/2 log2 n_s + 1)
            var leaves = Object.keys(tr.leaves), gamma = leaves.length - 1, par = 0;
            leaves.forEach(function (k) {
              if (depthOf(k) < st.D) gamma += 1;
              var nd = model.root;
              if (k !== "") k.split(",").forEach(function (v) { nd = nd ? nd.ch[v] || null : null; });
              if (nd && nd.n > 0) par += 0.5 * L.log2(nd.n) + 1;
            });
            item("excess over the true source:", L.fmt(model.bits - ideal, 1) + " bits", "warn");
            item("bound of the theorem:", L.fmt(gamma + par, 1) + " bits");
          } else {
            note.textContent = "In this order the true tree needs depth " + deepTrue + ", more than D = " + st.D +
              ": CTW cannot reach the source entropy, and its excess grows linearly with n.";
          }
        }
      }
      bStep.disabled = b10.disabled = b100.disabled = t >= data.y.length;
    }

    function stop() {
      playing = false;
      bPlay.textContent = "Play";
      if (timer) { clearTimeout(timer); timer = null; }
    }
    function tick() {
      if (!playing) return;
      advance(t < 60 ? 1 : t < 400 ? 3 : 12);
      if (t >= data.y.length) { stop(); return; }
      timer = setTimeout(tick, 90);
    }
    function syncFields() {
      fOrder.style.display = st.mode === "signals" ? "" : "none";
      fSeq.style.display = st.mode === "custom" ? "" : "none";
      bNew.style.display = st.mode === "custom" ? "none" : "";
      var maxD = st.mode === "signals" ? 3 : 4;
      Array.prototype.forEach.call(sD.options, function (op) { op.disabled = +op.value > maxD; });
      if (st.D > maxD) { st.D = maxD; sD.value = String(maxD); }
    }

    sMode.addEventListener("change", function () { stop(); st.mode = sMode.value; syncFields(); makeData(); replay(0); });
    sD.addEventListener("change", function () { stop(); st.D = +sD.value; replay(t); });
    sOrder.addEventListener("change", function () { stop(); st.order = +sOrder.value; replay(t); });
    iSeq.addEventListener("change", function () { stop(); makeData(); replay(0); });
    bStep.addEventListener("click", function () { stop(); advance(1); });
    b10.addEventListener("click", function () { stop(); advance(10); });
    b100.addEventListener("click", function () { stop(); advance(100); });
    bPlay.addEventListener("click", function () {
      if (playing) { stop(); return; }
      if (t >= data.y.length) return;
      playing = true; bPlay.textContent = "Pause"; tick();
    });
    bNew.addEventListener("click", function () { stop(); st.seed += 1; makeData(); replay(0); });

    syncFields();
    makeData();
    replay(+(args.start || 0));
    L.onResize(svgWrap, render);
  };
})();

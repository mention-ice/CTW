/* DI page: the two directions of information flow. The variables are drawn in the order they occur,
   X1, Y1, X2, Y2, ... Arrows above: Y_t depends on X^t, the factor P(y^n || x^n), whose information
   given the target's past is the directed information I(X^n -> Y^n). Arrows below: X_t depends on
   Y^{t-1}, the factor P(x^n || y^{n-1}), the feedback I((0, Y^{n-1}) -> X^n). Together: I(X^n; Y^n).
   Tap (or focus) a variable to see its term. */
(function () {
  "use strict";
  var L = window.CTWLab, U = L.ui;

  var SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹", SUB = "₀₁₂₃₄₅₆₇₈₉";
  function sup(k) { return String(k).split("").map(function (c) { return SUP[+c]; }).join(""); }
  function sub(k) { return String(k).split("").map(function (c) { return SUB[+c]; }).join(""); }
  function V(name, t) { return name + sub(t); }              // X₃
  function P(name, t) { return t === 1 ? V(name, 1) : name + sup(t); } // X³ (X₁ when t = 1)

  var CASES = [
    ["both", "general: both directions"],
    ["nofb", "no feedback: X ignores Y's past"],
    ["copy", "X repeats Y's past: xₜ = yₜ₋₁"]
  ];

  function arcsFor(kind, n) {
    var a = [], s, t;
    for (t = 1; t <= n; t++) {
      if (kind !== "copy") for (s = 1; s <= t; s++) a.push({ dir: "fwd", from: ["x", s], to: ["y", t] });
      if (kind === "both") for (s = 1; s < t; s++) a.push({ dir: "fb", from: ["y", s], to: ["x", t] });
      if (kind === "copy" && t > 1) a.push({ dir: "fb", from: ["y", t - 1], to: ["x", t] });
    }
    return a;
  }

  function termText(kind, node) {
    var t = node[1], i;
    if (node[0] === "y") {
      if (kind === "copy") {
        if (t === 1) return "Here X₁ is a constant, since nothing of the target precedes it: the term I(X₁; Y₁) is 0.";
        var xs = ["0"];
        for (i = 1; i < t; i++) xs.push(V("Y", i));
        return "Here " + P("X", t) + " = (" + xs.join(", ") + ") is already in the target's past: the term I(" +
          P("X", t) + "; " + V("Y", t) + " | " + P("Y", t - 1) + ") is 0. Directed information is 0.";
      }
      if (t === 1) return "Y₁ draws on X₁ (green): its term of the directed information is I(X₁; Y₁), since there is no past yet.";
      return V("Y", t) + " draws on X₁ to " + V("X", t) + " (green): its term of the directed information is I(" + P("X", t) +
        "; " + V("Y", t) + " | " + P("Y", t - 1) + "), what the signal up to time " + t + " adds to the target's own past.";
    }
    if (t === 1) return "X₁ comes first: nothing of the target precedes it, so its feedback term is 0.";
    var term = "I(" + P("Y", t - 1) + "; " + V("X", t) + " | " + P("X", t - 1) + ")";
    if (kind === "nofb") return V("X", t) + " ignores the target's past: its feedback term " + term + " is 0.";
    if (kind === "copy") {
      var h = t === 2 ? "H(Y₁)" : "H(" + V("Y", t - 1) + " | " + P("Y", t - 2) + ")";
      return V("X", t) + " = " + V("Y", t - 1) + ": its feedback term " + term + " is " + h + ", all that is new in " +
        V("Y", t - 1) + ".";
    }
    return V("X", t) + " draws on Y₁ to " + V("Y", t - 1) + " (amber): its feedback term is " + term +
      ", what the target's past tells the signal beyond the signal's own past.";
  }

  // the sum under the figure, each term in the colour of its arrows (static strings)
  var DI_T = '<b class="fwd">I(Xⁿ → Yⁿ)</b>', FB_T = '<b class="fb">I((0, Yⁿ⁻¹) → Xⁿ)</b>';
  var SUM = {
    both: "I(Xⁿ; Yⁿ) = " + DI_T + " + " + FB_T,
    nofb: "I(Xⁿ; Yⁿ) = " + DI_T + "<span>no amber arrow: the feedback is 0</span>",
    copy: "I(Xⁿ; Yⁿ) = " + FB_T + " = H(Yⁿ⁻¹)<span>no green arrow: " + DI_T + " = 0</span>"
  };

  L.widgets["di-flow"] = function (root) {
    var head = L.html("div", { "class": "w-head" }, root);
    L.html("p", { "class": "w-title" }, head, "Two directions of flow");
    L.html("p", { "class": "w-sub" }, head, "X signal · Y target · in the order they occur");
    var ctr = L.html("div", { "class": "w-controls" }, root);
    var sel = U.select(U.field(ctr, "Case"), CASES, "both");
    var svg = L.svg("svg", { "class": "flow", role: "group", "aria-label": "Variables in time order with the arrows of the two causal factors" }, root);
    var read = L.html("p", { "class": "df-sum" }, root);
    var note = L.html("p", { "class": "w-note", "aria-live": "polite" }, root);
    var picked = null; // ["x" | "y", t]

    function same(a, b) { return !!a && !!b && a[0] === b[0] && a[1] === b[1]; }

    function render() {
      var kind = sel.value, W = L.autoWidth(svg, 640), n = W >= 560 ? 4 : 3;
      if (picked && picked[1] > n) picked = null;
      var left = 14, right = 34, step = (W - left - right) / (2 * n);
      var r = Math.max(11, Math.min(18, step * 0.34));
      var inc = Math.min(20, step * 0.42), base = Math.max(9, r * 0.6);
      function arcH(d) { return base + (d - 1) / 2 * inc; }
      var top = 22 + arcH(2 * n - 1) + r, y0 = top, H = Math.round(y0 + r + arcH(Math.max(1, 2 * n - 3)) + 26);
      function px(node) { return left + ((node[1] - 1) * 2 + (node[0] === "y" ? 1 : 0) + 0.5) * step; }

      svg.textContent = "";
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);

      L.svg("text", { x: left, y: 13, "class": "df-lab fwd" }, svg).textContent = "signal → target";
      L.svg("text", { x: left, y: H - 6, "class": "df-lab fb" }, svg).textContent = "target's past → signal";

      var arcs = arcsFor(kind, n);
      function ang(d) { return Math.max(0.3, 1.0 - 0.2 * (d - 1) / 2); }
      // dimmed arcs first, so that the highlighted ones are drawn on top
      arcs.sort(function (a, b) { return (same(a.to, picked) ? 1 : 0) - (same(b.to, picked) ? 1 : 0); });
      arcs.forEach(function (a) {
        var up = a.dir === "fwd", sgn = up ? -1 : 1;
        var x1 = px(a.from), x2 = px(a.to), d = Math.round(Math.abs(x2 - x1) / step);
        var th = ang(d), sx = x1 + r * Math.sin(th), sy = y0 + sgn * r * Math.cos(th);
        var ex = x2 - r * Math.sin(th), ey = sy, h = arcH(d);
        var cx = (sx + ex) / 2, cy = sy + sgn * 2 * h;
        var g = L.svg("g", { "class": "df-arc-g" + (picked && !same(a.to, picked) ? " dim" : "") + (same(a.to, picked) ? " on" : "") }, svg);
        L.svg("path", { d: "M" + sx.toFixed(1) + " " + sy.toFixed(1) + " Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " +
          ex.toFixed(1) + " " + ey.toFixed(1), "class": "df-arc " + a.dir }, g);
        // arrowhead along the tangent at the end
        var tx = ex - cx, ty = ey - cy, tl = Math.sqrt(tx * tx + ty * ty) || 1, ux = tx / tl, uy = ty / tl, k = 7, w = 3.6;
        var bx = ex - ux * k, by = ey - uy * k;
        L.svg("path", { d: "M" + ex.toFixed(1) + " " + ey.toFixed(1) + " L" + (bx - uy * w).toFixed(1) + " " + (by + ux * w).toFixed(1) +
          " L" + (bx + uy * w).toFixed(1) + " " + (by - ux * w).toFixed(1) + " Z", "class": "df-head " + a.dir }, g);
      });

      for (var t = 1; t <= n; t++) {
        ["x", "y"].forEach(function (ty) {
          var node = [ty, t], name = ty === "x" ? "X" : "Y";
          var g = L.svg("g", { "class": "df-node " + ty + (same(node, picked) ? " sel" : ""), tabindex: 0, role: "button", "data-k": ty + t,
            "aria-pressed": same(node, picked) ? "true" : "false", "aria-label": name + " " + t }, svg);
          L.svg("circle", { cx: px(node), cy: y0, r: r }, g);
          var tx = L.svg("text", { x: px(node), y: y0 }, g);
          tx.textContent = name;
          var ts = L.svg("tspan", { dy: Math.round(r * 0.32), "class": "df-sub" }, tx);
          ts.textContent = String(t);
          function choose() { picked = same(node, picked) ? null : node; render(); }
          g.addEventListener("click", choose);
          g.addEventListener("keydown", function (e) {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            choose();
            var f = svg.querySelector('[data-k="' + node[0] + node[1] + '"]');
            if (f) f.focus();
          });
        });
      }
      L.svg("text", { x: px(["y", n]) + r + 8, y: y0, "class": "df-dots" }, svg).textContent = "…";

      read.innerHTML = SUM[kind];
      note.textContent = picked ? termText(kind, picked) : "Tap a variable to see its term.";
    }

    sel.addEventListener("change", render);
    render();
    L.onResize(root, render);
  };
})();

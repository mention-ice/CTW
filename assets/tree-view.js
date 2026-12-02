/* CTW project website: drawing of a binary context tree for a CTW model.
   Edges fade in with the posterior probability that the tree splits there; nodes are
   filled with the posterior probability that they are a leaf, i.e. the weight w_d the
   forecast gives to their KT estimate for the contexts that pass through them. */
(function () {
  "use strict";
  var L = window.CTWLab;

  /* treeView(svg, model, o)
     o.D           depth to draw (<= model.D)
     o.w           viewBox width, or "auto" for the width of the svg's parent (min 300, max o.maxW)
     o.h           viewBox height; o.left, o.top, o.bottom margins
     o.r           node radius (reduced when the leaves are close together)
     o.levelLabel  function(depth, narrow) -> text shown left of each level (depth >= 1), optional
     o.edgeLabel   function(depth, v) -> text on the edge into a node of this depth, optional
     o.path        context of the next forecast (highlighted), optional
     o.truth       object: key "0,1" -> true for the true leaves, optional
     o.counts      show the counts under each node (when there is room) */
  function treeView(svg, model, o) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var D = o.D, H = o.h || 300;
    var W = o.w === "auto" ? Math.max(300, Math.min(o.maxW || 820, L.autoWidth(svg, 720))) : (o.w || 720);
    var narrow = W < 520;
    var left = narrow ? (o.leftNarrow == null ? 54 : o.leftNarrow) : (o.left == null ? 96 : o.left);
    var right = 10, top = o.top || 24, bottom = o.bottom || 34;
    var spacing = (W - left - right) / Math.pow(2, D);
    var r = Math.max(5, Math.min(o.r || 12, spacing / 2.5));
    var counts = o.counts && spacing >= 34;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var levelH = D > 0 ? (H - top - bottom) / D : 0;
    var nodes = [], edges = [];
    var pathKey = o.path ? o.path.slice(0, D).join(",") : null;

    function onPath(prefix) {
      if (pathKey === null) return false;
      var k = prefix.join(",");
      return pathKey === k || pathKey.indexOf(k + ",") === 0 || k === "";
    }

    function walk(node, depth, prefix, xl, xr, reach) {
      var x = (xl + xr) / 2, y = top + depth * levelH;
      var b = node ? model.stopProb(node, depth) : (depth < model.D ? model.beta : 1);
      if (depth >= D) b = 1; // drawn depth: what is below is folded into this node
      var info = { node: node, depth: depth, prefix: prefix, x: x, y: y, reach: reach, b: b, leaf: reach * b };
      nodes.push(info);
      if (depth < D) {
        for (var v = 0; v < 2; v++) {
          var child = node ? node.ch[v] || null : null;
          var cxl = xl + (xr - xl) * v / 2, cxr = xl + (xr - xl) * (v + 1) / 2;
          var cr = reach * (1 - b);
          var cinfo = walk(child, depth + 1, prefix.concat(v), cxl, cxr, cr);
          edges.push({ a: info, b: cinfo, v: v, reach: cr });
        }
      }
      return info;
    }
    walk(model.root, 0, [], left, W - right, 1);

    var gl = L.svg("g", { "class": "tv-levels" }, svg);
    if (o.levelLabel) {
      for (var d = 1; d <= D; d++) {
        var yy = top + (d - 0.5) * levelH;
        var t = L.svg("text", { x: 2, y: yy + 4, "class": "tv-level" }, gl);
        t.textContent = o.levelLabel(d, narrow);
      }
    }
    var ge = L.svg("g", { "class": "tv-edges" }, svg);
    edges.forEach(function (e) {
      var on = onPath(e.b.prefix);
      L.svg("line", {
        x1: e.a.x, y1: e.a.y, x2: e.b.x, y2: e.b.y,
        "class": "tv-edge" + (on ? " on" : ""),
        "stroke-opacity": (0.18 + 0.82 * e.reach).toFixed(3),
        "stroke-width": (1 + 2.6 * e.reach).toFixed(2)
      }, ge);
      if (o.edgeLabel && spacing >= 22) {
        var lt = L.svg("text", {
          x: e.a.x + (e.b.x - e.a.x) * 0.55 + (e.v === 0 ? -6 : 6),
          y: e.a.y + (e.b.y - e.a.y) * 0.55 - 2,
          "text-anchor": e.v === 0 ? "end" : "start",
          "class": "tv-elabel" + (on ? " on" : "")
        }, ge);
        lt.textContent = o.edgeLabel(e.b.depth, e.v);
      }
    });
    var gn = L.svg("g", { "class": "tv-nodes" }, svg);
    nodes.forEach(function (n) {
      var key = n.prefix.join(",");
      var g = L.svg("g", { "class": "tv-node" + (onPath(n.prefix) ? " on" : "") + (n.node ? "" : " empty") }, gn);
      if (o.truth && o.truth[key]) L.svg("circle", { cx: n.x, cy: n.y, r: r + 4, "class": "tv-true" }, g);
      L.svg("circle", { cx: n.x, cy: n.y, r: r, "class": "tv-base" }, g);
      L.svg("circle", { cx: n.x, cy: n.y, r: r, "class": "tv-fill", "fill-opacity": Math.min(1, n.leaf).toFixed(3) }, g);
      L.svg("circle", { cx: n.x, cy: n.y, r: r, "class": "tv-ring" }, g);
      var c = n.node ? n.node.c : [0, 0];
      if (counts) {
        var ct = L.svg("text", { x: n.x, y: n.y + r + 11, "text-anchor": "middle", "class": "tv-count" }, g);
        ct.textContent = c[0] + "\u00b7" + c[1];
      }
      var title = L.svg("title", null, g);
      var ctxTxt = n.prefix.length ? n.prefix.join(", ") : "root (empty context)";
      title.textContent = "context " + ctxTxt + "\ncounts of 0 and 1: " + c[0] + ", " + c[1] +
        (n.node ? "\nlog2 Pe = " + L.fmt(n.node.lpe, 2) + ", log2 Pw = " + L.fmt(n.node.lpw, 2) : "\nnot visited yet") +
        "\nP(the tree reaches this node) = " + L.fmt(n.reach, 3) +
        "\nP(this node is a leaf) = " + L.fmt(n.leaf, 3);
    });
    return { nodes: nodes, width: W, narrow: narrow };
  }

  // true leaves of a law theta(x) of binary context symbols, read in the given order
  function trueLeaves(theta, D, order, nsig) {
    var out = {};
    function constantBelow(assign) {
      var free = [], vals = null, i;
      for (i = 0; i < nsig; i++) if (assign[i] === undefined) free.push(i);
      for (var m = 0; m < (1 << free.length); m++) {
        var x = assign.slice();
        for (i = 0; i < free.length; i++) x[free[i]] = (m >> i) & 1;
        var v = theta(x);
        if (vals === null) vals = v;
        else if (Math.abs(v - vals) > 1e-12) return false;
      }
      return true;
    }
    function rec(depth, assign, prefix) {
      if (constantBelow(assign) || depth >= D) { out[prefix.join(",")] = true; return; }
      for (var v = 0; v < 2; v++) {
        var a = assign.slice();
        a[order[depth]] = v;
        rec(depth + 1, a, prefix.concat(v));
      }
    }
    var init = [];
    for (var i = 0; i < nsig; i++) init.push(undefined);
    rec(0, init, []);
    return out;
  }

  L.treeView = treeView;
  L.trueLeaves = trueLeaves;
})();

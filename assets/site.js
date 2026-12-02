/* CTW project website: page scripts.
   1. start the illustrations (<div class="widget" data-widget="name" data-args="k=v k=v">),
   2. highlight the section being read in the table of contents. No libraries. */
(function () {
  "use strict";

  function parseArgs(s) {
    var out = {};
    (s || "").split(/\s+/).forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      if (i < 0) out[kv] = true;
      else out[kv.slice(0, i)] = kv.slice(i + 1);
    });
    return out;
  }

  function startWidgets() {
    var lab = window.CTWLab;
    if (!lab) return;
    var els = document.querySelectorAll("[data-widget]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i], name = el.getAttribute("data-widget"), fn = lab.widgets[name];
      if (!fn) continue;
      try {
        el.textContent = "";
        fn(el, parseArgs(el.getAttribute("data-args")));
      } catch (e) {
        el.textContent = "This illustration could not start: " + e.message;
        if (window.console) console.error(e);
      }
    }
    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.startup.promise.then(function () { return window.MathJax.typesetPromise(); });
    }
  }

  function tocSpy() {
    var links = document.querySelectorAll(".toc a[href^='#']");
    if (!links.length || !("IntersectionObserver" in window)) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var heads = [];
    Object.keys(byId).forEach(function (id) { var h = document.getElementById(id); if (h) heads.push(h); });
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
      var current = null;
      for (var i = 0; i < heads.length; i++) {
        var r = heads[i].getBoundingClientRect();
        if (r.top < window.innerHeight * 0.35) current = heads[i].id;
      }
      if (!current && heads.length) current = heads[0].id;
      links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + current); });
    }, { rootMargin: "0px 0px -60% 0px", threshold: [0, 1] });
    heads.forEach(function (h) { io.observe(h); });
  }

  function init() {
    startWidgets();
    tocSpy();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

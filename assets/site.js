/* CTW project website: page scripts.
   1. start the illustrations (<div class="widget" data-widget="name" data-args="k=v k=v">),
   2. highlight the section being read in the table of contents,
   3. on a phone, scroll the page links so that the current page's link shows,
   4. shrink display formulas that are wider than their box. No libraries. */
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

  // On a phone the page links scroll sideways: bring the current page's link into view.
  function navCurrent() {
    var nav = document.querySelector(".nav"), a = nav && nav.querySelector("[aria-current]");
    if (!a || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = Math.max(0, a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2);
  }

  // A display formula wider than its box (on a phone, or beside a chat) is shrunk, down to 75 %;
  // one that is still too wide scrolls sideways in its box.
  function fitDisplays() {
    var ds = document.querySelectorAll(".math-display");
    for (var i = 0; i < ds.length; i++) {
      var d = ds[i], m = d.querySelector("mjx-container");
      if (!m) continue;
      m.style.fontSize = "";
      var need = d.scrollWidth, have = d.clientWidth;
      if (need > have + 1) m.style.fontSize = (100 * Math.max(0.75, (have - 4) / need)).toFixed(1) + "%";
    }
  }

  function watchDisplays() {
    var MJ = window.MathJax;
    if (!MJ || !MJ.startup || !MJ.startup.promise) return;
    MJ.startup.promise.then(fitDisplays);
    var w = window.innerWidth, timer = null;
    window.addEventListener("resize", function () {
      if (window.innerWidth === w) return;
      w = window.innerWidth;
      clearTimeout(timer);
      timer = setTimeout(fitDisplays, 150);
    });
  }

  function init() {
    navCurrent();
    startWidgets();
    tocSpy();
    watchDisplays();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

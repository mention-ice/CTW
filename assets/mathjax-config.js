/* MathJax settings shared by every page: \( \) for inline maths, \[ \] for displays,
   and the macros of the starter guide. Loaded before MathJax itself. */
window.MathJax = {
  tex: {
    inlineMath: [["\\(", "\\)"]],
    displayMath: [["\\[", "\\]"]],
    macros: {
      E: "\\mathbb{E}",
      R: "\\mathbb{R}",
      KL: ["D\\!\\left(#1\\,\\middle\\|\\,#2\\right)", 2],
      DI: ["I\\!\\left(#1\\to #2\\right)", 2],
      DIc: ["I\\!\\left(#1\\to #2\\,\\middle\\|\\,#3\\right)", 3],
      Pe: "P_{\\mathrm{e}}",
      Pw: "P_{\\mathrm{w}}",
      KT: "\\mathrm{KT}",
      Normal: "\\mathcal{N}",
      argmax: "\\operatorname*{arg\\,max}"
    }
  },
  svg: { fontCache: "global" },
  options: {
    skipHtmlTags: ["script", "noscript", "style", "textarea", "pre", "code"],
    ignoreHtmlClass: "widget|no-math"
  }
};

# CTW project: forecasting with signals

The website of the CentraleSupélec student project on forecasting with signals: context-tree weighting (CTW), directed
information, and mixtures of experts, with interactive illustrations, exercises and datasets.

Published at **https://mention-ice.github.io/CTW/**.

## Contents

| Path | What |
|---|---|
| `index.html` | home: the question, the pages, where to start, documents, reading list |
| `problem.html` | the problem: forecasts as distributions, log-loss as code length, timing, protocol |
| `ctw.html` | context-tree weighting, with a context tree that learns in the browser |
| `di.html` | directed information, its CTW estimate, the 5-bit threshold, greedy selection |
| `experts.html` | mixtures of experts: Bayesian mixture, exponential weights, fixed share, CTW as a mixture |
| `data.html` | the datasets and their conventions |
| `code.html` | the reference code of steps 3 and 4: its listings, and the output of its checks |
| `assets/` | `style.css` and `widgets.css` (colours are tokens at the top of `style.css`, with a dark theme), `ctw-core.js` (CTW, sources, aggregation, charts), `tree-view.js` (the tree drawing), `site.js` (starts the illustrations), `widgets/` (one file per illustration), `mathjax-config.js` (TeX macros) |
| `code/` | reference code in plain Python 3, no packages: `ctw.py` (KT and CTW), `di.py` (estimate of directed information, greedy selection), `check_synthetic.py` (checks against `truth.json`) |
| `tools/embed_code.py` | refreshes the listings and the output shown on `code.html` |
| `data/synthetic/` | seven synthetic datasets with exact answers (`generate.py`, `truth.json`) |
| `data/pm25/` | Beijing PM2.5, 2010 to 2014 (CC BY 4.0, see its README) |
| `data/electricity/` | `download.py` for the five markets of the Lago et al. (2021) benchmark (not stored here) |
| `data/indices/` | `download.py` for five stock indices with yfinance (not stored here) |
| `files/starter-guide.pdf` | the starter guide |

## Editing

There is no build step: the pages are plain HTML. Mathematics is written in TeX between `\(` `\)` (inline) and `\[` `\]`
(display) and rendered by MathJax 3 from a CDN; shared macros (`\KL`, `\DI`, `\DIc`, `\Pe`, `\Pw`, `\KT`, `\E`, ...) are
in `assets/mathjax-config.js`. An illustration is a `<div class="widget" data-widget="name" data-args="key=value">`, and its
script is `assets/widgets/name.js`, listed in the page's `<head>`.

`code.html` shows copies of the files in `code/`, highlighted, and the output of `check_synthetic.py`. After changing
the code, refresh them with `python3 tools/embed_code.py`.

To preview locally, open `index.html` in a browser (the formulas need an internet connection for MathJax), or serve
the folder:

    python3 -m http.server 8000      # then open http://localhost:8000

## Publishing

GitHub Pages, from the `main` branch, root folder (Settings → Pages → Deploy from a branch). The empty `.nojekyll` file
tells Pages to serve the files as they are.

Visits are counted anonymously, without cookies, by the same counter as the other Mention ICE sites
(`data-site="ctw"` in each page's `<head>`).

## Data licences

The synthetic data and the code are © 2026 Sheng Yang. The PM2.5 data are from the UCI Machine Learning Repository
(doi:10.24432/C5JS49), under CC BY 4.0. The electricity and stock-index data are downloaded by each user from their
sources, and are not redistributed here.

© 2026 Sheng Yang, CentraleSupélec.

"""Refresh code.html from the files in the code/ folder.

    python3 tools/embed_code.py

code.html shows copies of the files, highlighted, and the output of check_synthetic.py. Each listing
sits between <!-- listing NAME --> and <!-- /listing NAME -->, the output between <!-- output -->
and <!-- /output -->; everything between the markers is rewritten. Run it after any change in code/.
Highlighting uses Python's tokenize (keywords, names after def and class, strings, docstrings,
comments, numbers); the colours are the .tk-* rules of assets/style.css.
"""
import html
import io
import keyword
import re
import subprocess
import sys
import tokenize
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent  # the root of the site
PAGE = SITE / "code.html"
DESC = {
    "ctw.py": "KT and CTW",
    "di.py": "directed information and greedy selection",
    "check_synthetic.py": "the checks on the synthetic data",
}
STATEMENT_START = (None, tokenize.NEWLINE, tokenize.INDENT, tokenize.DEDENT)


def highlight(src):
    offsets = [0]
    for line in src.splitlines(keepends=True):
        offsets.append(offsets[-1] + len(line))

    def pos(rc):
        return offsets[rc[0] - 1] + rc[1]

    out, last = [], 0

    def emit(a, b, cls):
        nonlocal last
        out.append(html.escape(src[last:a], quote=False))
        out.append(f'<span class="{cls}">{html.escape(src[a:b], quote=False)}</span>')
        last = b

    prev, after_def, depth, fstart = None, False, 0, 0
    fs_start = getattr(tokenize, "FSTRING_START", -1)
    fs_end = getattr(tokenize, "FSTRING_END", -1)
    for tok in tokenize.generate_tokens(io.StringIO(src).readline):
        a, b, tt = pos(tok.start), pos(tok.end), tok.type
        if tt == fs_start:  # an f-string (Python 3.12 and later): one span from start to end
            if depth == 0:
                fstart = a
            depth += 1
            continue
        if tt == fs_end:
            depth -= 1
            if depth == 0:
                emit(fstart, b, "tk-s")
                prev, after_def = tokenize.STRING, False
            continue
        if depth:
            continue
        cls = None
        if tt == tokenize.COMMENT:
            cls = "tk-c"
        elif tt == tokenize.STRING:
            cls = "tk-d" if prev in STATEMENT_START else "tk-s"
        elif tt == tokenize.NUMBER:
            cls = "tk-n"
        elif tt == tokenize.NAME:
            if after_def:
                cls = "tk-f"
            elif keyword.iskeyword(tok.string):
                cls = "tk-k"
        if cls:
            emit(a, b, cls)
        if tt not in (tokenize.NL, tokenize.COMMENT):
            prev = tt
        after_def = tt == tokenize.NAME and tok.string in ("def", "class")
    out.append(html.escape(src[last:], quote=False))
    return "".join(out)


def listing(name, indent):
    src = (SITE / "code" / name).read_text(encoding="utf-8").rstrip("\n")
    lines = src.count("\n") + 1
    head = (f'<div class="listing-head"><b>{name}</b><span>{DESC[name]} · {lines} lines</span>'
            f'<a href="code/{name}" download>Download</a></div>')
    return (f'{indent}<div class="listing">\n{indent}  {head}\n'
            f'{indent}  <pre><code>{highlight(src)}</code></pre>\n{indent}</div>')


def replace(page, start, end, body):
    pattern = re.compile(r"([ \t]*)" + re.escape(start) + r"\n.*?" + re.escape(end), re.S)
    m = pattern.search(page)
    assert m, start
    indent = m.group(1)
    new = f"{indent}{start}\n{body(indent)}\n{indent}{end}"
    return page[:m.start()] + new + page[m.end():]


if __name__ == "__main__":
    page = PAGE.read_text(encoding="utf-8")
    for name in DESC:
        page = replace(page, f"<!-- listing {name} -->", f"<!-- /listing {name} -->",
                       lambda indent, name=name: listing(name, indent))
    run = subprocess.run([sys.executable, "-B", "check_synthetic.py"], cwd=SITE / "code",
                         capture_output=True, text=True, check=True)
    output = html.escape(run.stdout.rstrip(), quote=False)
    page = replace(page, "<!-- output -->", "<!-- /output -->",
                   lambda indent: f'{indent}<pre class="output"><code>{output}</code></pre>')
    PAGE.write_text(page, encoding="utf-8")
    print("code.html refreshed:", ", ".join(DESC), "and the output of check_synthetic.py")

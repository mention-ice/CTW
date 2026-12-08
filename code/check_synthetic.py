"""Check the reference code on the synthetic datasets, against truth.json.

    python3 check_synthetic.py [folder]

The folder holds the CSV files and truth.json; by default, data/synthetic in the
site's repository, next to this code folder. Plain Python 3, no packages; it runs in
a few seconds. To check your own code, import your functions instead of these.
The output is explained at https://mention-ice.github.io/CTW/code.html#check
"""
import csv
import json
import sys
from math import log2
from pathlib import Path

from ctw import CTW, code_lengths, lag
from di import di_estimate, gain, greedy


def read(folder, name):
    """The columns of a CSV file of integers, as lists keyed by the header."""
    with open(folder / name, newline="") as f:
        rows = list(csv.DictReader(f))
    return {k: [int(r[k]) for r in rows] for k in rows[0]}


def h2(p):
    """The binary entropy, in bits."""
    return 0.0 if p <= 0 or p >= 1 else -p * log2(p) - (1 - p) * log2(1 - p)


def mark(ok):
    return "ok" if ok else "CHECK THIS"


def step3(folder, truth):
    y = read(folder, "tree-source.csv")["y"]
    n, rate = len(y), truth["tree-source"]["entropy rate"]
    print(f"Step 3. CTW on tree-source.csv, {n} symbols;"
          f" entropy rate {rate} bit/symbol")

    # The true tree has the leaves 1, 01 and 00, read from y[t-1]. The theorem
    # (ctw.html, section 4) bounds the excess over its data term, sum_s n_s H_s, by
    # the model cost plus at most 1/2 log2 n_s + 1 bits per leaf.
    leaf = ["1" if a == 1 else "01" if b == 1 else "00"
            for a, b in zip(lag(y, 1), lag(y, 2))]
    data = params = 0.0
    for s in ("1", "01", "00"):
        ys = [v for v, s_t in zip(y, leaf) if s_t == s]
        data += len(ys) * h2(sum(ys) / len(ys))
        params += 0.5 * log2(len(ys)) + 1
    print(f"  data term of the true tree {data:.1f} bits, "
          f"its parameter cost at most {params:.1f} bits")
    print("   D   bits/symbol   excess (bits)   bound (bits)")
    for D in (1, 2, 3, 4, 6):
        L = sum(code_lengths(y, [lag(y, k) for k in range(1, D + 1)]))
        if D == 1:
            print(f"  {D:2d}   {L / n:11.4f}   {L - data:13.1f}"
                  "   none: the true tree is deeper than D")
            continue
        # model cost: 2 internal nodes, and the leaves above depth D
        bound = 2 + 1 + 2 * (D > 2) + params
        print(f"  {D:2d}   {L / n:11.4f}   {L - data:13.1f}   {bound:12.1f}"
              f"   {mark(L - data <= bound)}")

    # forecast() and update() agree: -log2 of the forecast of y_t is its code length
    model, columns, worst = CTW(2, 3), [lag(y, k) for k in (1, 2, 3)], 0.0
    for t, a in enumerate(y):
        ctx = [col[t] for col in columns]
        q = model.forecast(ctx)
        worst = max(worst, abs(sum(q) - 1), abs(-log2(q[a]) - model.update(a, ctx)))
    print(f"  forecast() and update() agree within {worst:.0e}   {mark(worst < 1e-9)}")


def step4_di(folder, truth):
    print("\nStep 4. Directed information from x to y: the estimate I1 in bit per step,"
          " after n steps")
    for name in ("bsc", "xor-memory"):
        d = read(folder, name + ".csv")
        x, y = d["x"], d["y"]
        y1, true = lag(y, 1), truth[name]["directed information"]
        print(f"  {name}.csv: directed information {true}, "
              f"I(x[t]; y[t]) {truth[name]['I(x[t]; y[t])']}")
        sizes = (1000, 5000, len(y))
        print(f"    {'context of the second CTW':26s}{'n =':>6s}"
              + "".join(f"{m:8d}" for m in sizes))
        for label, context1 in (("y[t-1], then x[t]", [y1, x]),
                                ("x[t], then y[t-1]", [x, y1]),
                                ("x[t] only", [x])):
            _, l0, l1 = di_estimate(y, [y1], context1)
            row = "".join(f"{gain(l0, l1, 0, m) / m:8.3f}" for m in sizes)
            # the limit is the directed information, except with x[t] alone on
            # xor-memory.csv, where it is 0
            limit = 0.0 if (name, label) == ("xor-memory", "x[t] only") else true
            ok = abs(gain(l0, l1) / len(y) - limit) < 0.02
            print(f"    {label:26s}{'':6s}{row}   {mark(ok)}")


def step4_greedy(folder, truth):
    d = read(folder, "selection.csv")
    y = d.pop("y")
    del d["t"]
    half = len(y) // 2
    s = truth["selection"]
    exact = {frozenset(): 0.0,
             frozenset({"x1"}): s["alone"]["x1"],
             frozenset({"x1", "x3"}): s["alone"]["x1"] + s["given x1"]["x3"],
             frozenset({"x1", "x3", "x4", "x5"}): s["all relevant (x1, x3, x4, x5)"]}
    print(f"\nStep 4. Greedy selection on selection.csv, on the first {half} steps")
    print("  each step: its best moves, gain in bits"
          " (score = gain - 5 bits per added signal)")
    l0 = code_lengths(y, [])  # no context: KT
    for pairs in (False, True):
        design, steps = greedy(y, d, pairs=pairs, n_train=half)
        print(f"  {'with' if pairs else 'without'} pairs")
        for k, moves in enumerate(steps, 1):
            shown = ",  ".join(f"{'+'.join(m)} {g:.1f} ({sc:.1f})"
                               for m, g, sc in moves[:3])
            print(f"    step {k}: {shown}")
        # the test: the gain on the second half, both CTWs learning from the start
        l1 = code_lengths(y, [d[c] for c in design])
        test = gain(l0, l1, half) / (len(y) - half)
        true = exact.get(frozenset(design))
        line = (f"    selected {' -> '.join(design) or 'nothing'}: "
                f"gain on the second half {test:.4f}")
        if true is None:
            print(line + " bit per step (not in truth.json)")
        else:
            print(line + f", exact {true:.4f} bit per step"
                         f"   {mark(abs(test - true) < 0.03)}")


if __name__ == "__main__":
    default = Path(__file__).resolve().parent.parent / "data" / "synthetic"
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else default
    with open(folder / "truth.json") as f:
        truth = json.load(f)
    step3(folder, truth)
    step4_di(folder, truth)
    step4_greedy(folder, truth)

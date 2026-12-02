"""Synthetic datasets of the CTW project, with known answers.

Run:  python3 generate.py          (needs numpy; writes the CSV files and truth.json here)

Every file has one row per time step t. A signal column x is ALIGNED: x[t] is known when y[t]
is forecast, so a forecaster of y[t] may use x[0..t] and y[0..t-1], never y[t].
The true values in truth.json are exact (computed from the generating laws), in bits per step.
"""
import json
import math
from itertools import product
from pathlib import Path

import numpy as np

N = 20000
HERE = Path(__file__).resolve().parent


def h2(p):
    return 0.0 if p <= 0 or p >= 1 else -p * math.log2(p) - (1 - p) * math.log2(1 - p)


def write(name, header, cols, fmt):
    rows = np.column_stack([np.arange(len(cols[0]))] + list(cols))
    np.savetxt(HERE / name, rows, fmt=["%d"] + fmt, delimiter=",", header=",".join(["t"] + header), comments="")


# ---------------------------------------------------------------- 1. tree source
# Binary target with its own past as context. Leaves read (y[t-1], y[t-2]):
#   y[t-1] = 1           -> P(y[t] = 1) = 0.15
#   y[t-1] = 0, y[t-2] = 1 -> 0.85
#   y[t-1] = 0, y[t-2] = 0 -> 0.5
def tree_theta(y1, y2):
    if y1 == 1:
        return 0.15
    return 0.85 if y2 == 1 else 0.5


def tree_source(n, rng):
    y = np.zeros(n, dtype=int)
    p1 = p2 = 0
    for t in range(n):
        y[t] = rng.random() < tree_theta(p1, p2)
        p2, p1 = p1, y[t]
    return y


def tree_entropy_rate():
    pi = np.full(4, 0.25)  # state index 2*y[t-1] + y[t-2]
    for _ in range(1000):
        nxt = np.zeros(4)
        for s in range(4):
            y1, y2 = s >> 1, s & 1
            th = tree_theta(y1, y2)
            nxt[2 + y1] += pi[s] * th
            nxt[y1] += pi[s] * (1 - th)
        pi = nxt
    return float(sum(pi[s] * h2(tree_theta(s >> 1, s & 1)) for s in range(4)))


# ---------------------------------------------------------------- 2-3. one binary signal
# bsc:        y[t] = x[t] xor n[t]
# xor-memory: y[t] = x[t] xor y[t-1] xor n[t]   (x and y look independent: I(x[t]; y[t]) = 0)
# x[t] fair bits, n[t] ~ Bernoulli(0.11). Both have directed information rate 1 - h(0.11) = 0.5 bit.
P_NOISE = 0.11


def one_signal(n, rng, memory):
    x = (rng.random(n) < 0.5).astype(int)
    z = (rng.random(n) < P_NOISE).astype(int)
    y = np.zeros(n, dtype=int)
    prev = 0
    for t in range(n):
        y[t] = x[t] ^ z[t] ^ (prev if memory else 0)
        prev = y[t]
    return x, y


# ---------------------------------------------------------------- 4. selection
# Six candidate signals, fair bits except x2:
#   x1 strong; x2 = x1 seen through a BSC(0.1) (redundant); x3 weak;
#   x4, x5 matter only through x4 xor x5 (synergy); x6 noise.
#   P(y = 1) = 0.5 + 0.3 s1 + 0.1 s3 + 0.1 s45, with s = 2 bit - 1.
def sel_theta(x):
    s1, s3, s45 = 2 * x[0] - 1, 2 * x[2] - 1, 2 * (x[3] ^ x[4]) - 1
    return 0.5 + 0.3 * s1 + 0.1 * s3 + 0.1 * s45


def sel_law():
    """Exact joint law of (x1..x6) as a list of (row, probability)."""
    out = []
    for x1, flip, x3, x4, x5, x6 in product((0, 1), repeat=6):
        p = 0.5 * (0.1 if flip else 0.9) * 0.5 ** 4
        out.append(((x1, x1 ^ flip, x3, x4, x5, x6), p))
    return out


def cond_entropy(law, idx):
    """H(y | x_idx) in bits."""
    groups = {}
    for row, p in law:
        key = tuple(row[i] for i in idx)
        g = groups.setdefault(key, [0.0, 0.0])
        g[0] += p
        g[1] += p * sel_theta(row)
    return sum(pg * h2(m / pg) for pg, m in groups.values())


def selection(n, rng):
    x = (rng.random((n, 6)) < 0.5).astype(int)
    x[:, 1] = x[:, 0] ^ (rng.random(n) < 0.1)
    th = np.array([sel_theta(r) for r in x])
    y = (rng.random(n) < th).astype(int)
    return x, y


def selection_truth():
    law = sel_law()
    names = ["x1", "x2", "x3", "x4", "x5", "x6"]
    gain = lambda S, j: cond_entropy(law, S) - cond_entropy(law, S + j)
    return {
        "alone": {names[j]: gain([], [j]) for j in range(6)},
        "given x1": {names[j]: gain([0], [j]) for j in range(1, 6)},
        "given x1, x3": {names[j]: gain([0, 2], [j]) for j in (1, 3, 4, 5)},
        "pair (x4, x5) given x1, x3": gain([0, 2], [3, 4]),
        "all relevant (x1, x3, x4, x5)": gain([], [0, 2, 3, 4]),
        "entropy of y": cond_entropy(law, []),
    }


# ---------------------------------------------------------------- 5. switching
# Four fair-bit signals; y copies the signal of the current regime through a BSC(0.15).
# Regime 1 on [0, 5000), 2 on [5000, 10000), 3 on [10000, 15000), 1 again on [15000, 20000).
# The column `regime` is the answer: do not use it as a signal.
def regime_of(t):
    return (1, 2, 3, 1)[min(t // 5000, 3)]


def switching(n, rng):
    x = (rng.random((n, 4)) < 0.5).astype(int)
    reg = np.array([regime_of(t) for t in range(n)])
    y = x[np.arange(n), reg - 1] ^ (rng.random(n) < 0.15)
    return x, y, reg


# ---------------------------------------------------------------- 6. gauss-scale
# x[t] fair bits; y[t] ~ N(0, 1) if x[t] = 0, N(0, 4) if x[t] = 1.
# The signal changes only the spread. A Gaussian forecaster without x (one Gaussian) is
# misspecified, which biases a Gaussian-leaf estimate of the directed information upwards.
def gauss_scale(n, rng):
    x = (rng.random(n) < 0.5).astype(int)
    y = rng.standard_normal(n) * np.where(x == 1, 2.0, 1.0)
    return x, y


def gauss_scale_truth():
    grid = np.linspace(-40, 40, 800001)
    dy = grid[1] - grid[0]
    phi = lambda v, s: np.exp(-v * v / (2 * s * s)) / (s * math.sqrt(2 * math.pi))
    f = 0.5 * phi(grid, 1.0) + 0.5 * phi(grid, 2.0)
    h_y = float(-np.sum(f * np.log2(f + 1e-300)) * dy)
    h_y_x = 0.5 * 0.5 * math.log2(2 * math.pi * math.e) + 0.5 * 0.5 * math.log2(2 * math.pi * math.e * 4)
    bias = 0.5 * math.log2(2 * math.pi * math.e * 2.5) - h_y
    return {"directed information": h_y - h_y_x, "gaussian-leaf bias D0": bias}


# ---------------------------------------------------------------- 7. gauss-var
# x[t] ~ N(0, 1) i.i.d.;  y[t] = 0.6 y[t-1] + x[t] + v[t], v[t] ~ N(0, 1).
# Directed information rate = 1/2 log2(var(y | y past) / var(y | y past, x)) = 1/2 log2(2) = 0.5 bit
# (Granger's measure on a log scale).
def gauss_var(n, rng):
    x = rng.standard_normal(n)
    v = rng.standard_normal(n)
    y = np.zeros(n)
    prev = 0.0
    for t in range(n):
        y[t] = 0.6 * prev + x[t] + v[t]
        prev = y[t]
    return x, y


def main():
    rng = np.random.default_rng(2026)
    truth = {}

    y = tree_source(N, rng)
    write("tree-source.csv", ["y"], [y], ["%d"])
    truth["tree-source"] = {"entropy rate": tree_entropy_rate(), "leaves (y[t-1], y[t-2]) -> P(y=1)": {"1": 0.15, "0,1": 0.85, "0,0": 0.5}}

    for name, memory in (("bsc", False), ("xor-memory", True)):
        x, y = one_signal(N, rng, memory)
        write(name + ".csv", ["x", "y"], [x, y], ["%d", "%d"])
        truth[name] = {"directed information": 1 - h2(P_NOISE), "I(x[t]; y[t])": 0.0 if memory else 1 - h2(P_NOISE)}

    x, y = selection(N, rng)
    write("selection.csv", ["x1", "x2", "x3", "x4", "x5", "x6", "y"], [x[:, j] for j in range(6)] + [y], ["%d"] * 7)
    truth["selection"] = selection_truth()

    x, y, reg = switching(N, rng)
    write("switching.csv", ["x1", "x2", "x3", "x4", "y", "regime"], [x[:, j] for j in range(4)] + [y, reg], ["%d"] * 6)
    truth["switching"] = {"code length of the right expert": h2(0.15), "regimes": "x1 on [0,5000), x2 on [5000,10000), x3 on [10000,15000), x1 on [15000,20000)"}

    x, y = gauss_scale(N, rng)
    write("gauss-scale.csv", ["x", "y"], [x, y], ["%d", "%.5f"])
    truth["gauss-scale"] = gauss_scale_truth()

    x, y = gauss_var(N, rng)
    write("gauss-var.csv", ["x", "y"], [x, y], ["%.5f", "%.5f"])
    truth["gauss-var"] = {"directed information": 0.5}

    def rnd(o):
        if isinstance(o, dict):
            return {k: rnd(v) for k, v in o.items()}
        return (round(o, 4) + 0.0 if abs(o) > 5e-5 else 0.0) if isinstance(o, float) else o

    (HERE / "truth.json").write_text(json.dumps(rnd(truth), indent=2) + "\n")
    print(json.dumps(rnd(truth), indent=2))


if __name__ == "__main__":
    main()

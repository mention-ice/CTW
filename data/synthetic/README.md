# Synthetic datasets, with answers

Seven CSV files of 20 000 steps each, made by `generate.py` (Python 3 and numpy, seed 2026). Run `python3 generate.py` to
regenerate them; it also writes `truth.json`, the exact values computed from the generating laws, in bits per step.

**Alignment.** Every signal column is aligned: row *t* holds the signals known when `y[t]` is forecast. A forecaster of
`y[t]` may use `x[0..t]` and `y[0..t-1]`, never `y[t]`.

| File | How it is made | True answer |
|---|---|---|
| `tree-source.csv` | binary `y` from its own past: P(y[t] = 1) is 0.15 after a 1, 0.85 after 1 then 0, 0.5 after two 0s | entropy rate 0.657 |
| `bsc.csv` | `y[t] = x[t] xor n[t]`, `x` fair bits, `n` ~ Bernoulli(0.11) | directed information 0.500 |
| `xor-memory.csv` | `y[t] = x[t] xor y[t-1] xor n[t]` | directed information 0.500, but I(x[t]; y[t]) = 0 |
| `selection.csv` | six signals: `x1` strong, `x2` = `x1` through a BSC(0.1), `x3` weak, `x4` and `x5` useful only through `x4 xor x5`, `x6` noise; P(y = 1) = 0.5 + 0.3 s1 + 0.1 s3 + 0.1 s45 with s = ±1 | every gain, alone and conditional |
| `switching.csv` | `y` copies `x1`, then `x2`, `x3`, `x1` (5 000 steps each) through a BSC(0.15); `regime` is the answer, not a signal | 0.610 per step for the right expert |
| `gauss-scale.csv` | `y[t]` ~ N(0, 1) if `x[t]` = 0, N(0, 4) if `x[t]` = 1 | directed information 0.134; bias of a Gaussian-leaf estimate 0.027 |
| `gauss-var.csv` | `y[t] = 0.6 y[t-1] + x[t] + v[t]`, `x`, `v` ~ N(0, 1) | directed information 0.500 |

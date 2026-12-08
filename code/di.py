"""Directed information estimated with two CTWs, and greedy selection of signals.

Reference code for step 4 of the CTW project:
https://mention-ice.github.io/CTW/code.html
The notation is that of the directed-information page (di.html): the estimator I1
of section 5 and Algorithm 2 of section 7. Plain Python 3, no packages. Code
lengths are in bits.

A context is a list of columns aligned with the target: row t of a column holds
what is known when y_t is forecast (data.html, Conventions). The target's own past
is a column too, made by lag(y, 1).
"""
from itertools import combinations

from ctw import code_lengths

# bits that a move must earn per added signal: a Bayes factor of 32 (di.html, sec. 6)
STOP = 5.0


def gain(l0, l1, start=0, stop=None):
    """The code-length gain, in bits, of the code lengths l1 over l0, on the steps
    start to stop - 1 (all of them by default)."""
    return sum(l0[start:stop]) - sum(l1[start:stop])


def di_estimate(y, context0, context1, M=2):
    """The estimator I1 of Jiao et al. (2013), in bits per step: the mean drop in
    code length from a CTW with the context columns context0 to one with context1,
    both run prequentially. For the directed information from x to y,
    context0 = [lag(y, 1)] and context1 = [lag(y, 1), x].
    Returns the estimate and the two lists of code lengths."""
    l0 = code_lengths(y, context0, M)
    l1 = code_lengths(y, context1, M)
    return gain(l0, l1) / len(y), l0, l1


def greedy(y, candidates, base=(), M=2, stop=STOP, max_size=5, pairs=False,
           n_train=None):
    """Greedy selection by conditional code-length gain (di.html, Algorithm 2).

    candidates: a dict {name: column} of quantized signals. base: columns placed
    first in every context and never removed, for instance [lag(y, 1)], the target's
    past. Each step tries every remaining candidate after the signals already chosen
    and, with pairs=True, every pair of them. A move scores its gain over the first
    n_train steps (all of them by default) minus stop bits per added signal; the best
    move is made while its score is not negative and the design has at most max_size
    signals.

    Returns the design (the names, the strongest first) and, for each step, its moves
    as tuples (names, gain, score), the best first."""
    n = n_train or len(y)
    y = y[:n]
    cache = {}

    def losses(design):
        if design not in cache:
            columns = [col[:n] for col in base] + [candidates[c][:n] for c in design]
            cache[design] = code_lengths(y, columns, M)
        return cache[design]

    design, steps = (), []
    while len(design) < max_size:
        rest = [c for c in candidates if c not in design]
        if not rest:
            break
        prev = losses(design)
        moves = [((c,), gain(prev, losses(design + (c,)))) for c in rest]
        if pairs and len(design) + 2 <= max_size:
            # in a pair, the signal with the larger gain alone comes first
            alone = {names[0]: g for names, g in moves}
            ranked = sorted(rest, key=lambda c: -alone[c])
            moves += [((a, b), gain(prev, losses(design + (a, b))))
                      for a, b in combinations(ranked, 2)]
        moves = sorted(((names, g, g - stop * len(names)) for names, g in moves),
                       key=lambda m: -m[2])
        steps.append(moves)
        names, _, score = moves[0]
        if score < 0:
            break
        design += names
    return list(design), steps

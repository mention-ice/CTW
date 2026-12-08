"""KT and context-tree weighting (CTW), in the log domain, with nodes created
on demand.

Reference code for step 3 of the CTW project:
https://mention-ice.github.io/CTW/code.html
The notation is that of the CTW page (ctw.html): Pe, Pw, Algorithm 1 of section 7,
and the forecast of section 6. Plain Python 3, no packages. Code lengths are in bits.

    model = CTW(M=2, D=3)        # target in {0, 1}, contexts of 3 symbols
    q = model.forecast(ctx)      # Q(y_t = a | past) for a = 0, ..., M-1
    bits = model.update(a, ctx)  # learn y_t = a; its code length -log2 Q(a | past)

A context is a sequence of D symbols known before y_t, the most important first:
(y[t-1], y[t-2], ..., y[t-D]) in the original CTW, or quantized signals in the order
chosen by greedy selection. Its symbols can be any hashable values: bits, tercile
numbers, strings.
"""
from math import inf, log2


def kt(counts, n):
    """The KT forecast after n symbols with these counts:
    (n_a + 1/2) / (n + M/2) for each symbol a."""
    M = len(counts)
    return [(c + 0.5) / (n + 0.5 * M) for c in counts]


def log2_add(a, b):
    """log2(2**a + 2**b), without overflow or underflow."""
    if a < b:
        a, b = b, a
    if b == -inf:
        return a
    return a + log2(1.0 + 2.0 ** (b - a))


class Node:
    """A context s: the counts of the symbols seen in it, log2 Pe(s), log2 Pw(s),
    and log2 Pi(s), the log of the product of its children's Pw.
    A new node has seen nothing: Pe = Pw = Pi = 1."""

    __slots__ = ("counts", "n", "log_pe", "log_pw", "log_pi", "children")

    def __init__(self, M):
        self.counts = [0] * M
        self.n = 0
        self.log_pe = self.log_pw = self.log_pi = 0.0
        self.children = {}


class CTW:
    def __init__(self, M, D, beta=0.5):
        """M symbols for the target (0, ..., M-1), contexts of D symbols, and beta,
        the prior probability that the tree stops at a node."""
        self.M, self.D = M, D
        self.log_beta, self.log_1mbeta = log2(beta), log2(1.0 - beta)
        self.root = Node(M)

    def path(self, ctx, create=False):
        """The nodes s_0 (the root), s_1, ..., s_D of a context. Without create,
        the path stops before the first node never visited; with create, the
        missing nodes are created."""
        nodes = [self.root]
        for d in range(self.D):
            child = nodes[-1].children.get(ctx[d])
            if child is None:
                if not create:
                    break
                child = nodes[-1].children[ctx[d]] = Node(self.M)
            nodes.append(child)
        return nodes

    def forecast(self, ctx):
        """Q(y_t = a | past) for a = 0, ..., M-1, learning nothing (ctw.html,
        section 6): the mixture of the KT forecasts of the nodes on the path,
            Q(a) = sum_d w_d P_KT(a | s_d),   w_d = b_d prod_{k<d} (1 - b_k),
        where b_d = beta Pe(s_d) / Pw(s_d) is the posterior probability that the
        tree stops at s_d, and b_D = 1."""
        q = [0.0] * self.M
        reach = 1.0  # the probability that the tree goes deeper than the nodes so far
        for d, s in enumerate(self.path(ctx)):
            b = 1.0 if d == self.D else 2.0 ** (self.log_beta + s.log_pe - s.log_pw)
            for a, p in enumerate(kt(s.counts, s.n)):
                q[a] += reach * b * p
            reach *= 1.0 - b
        # if the path leaves the visited tree, the nodes below have no data:
        # their forecast is uniform
        for a in range(self.M):
            q[a] += reach / self.M
        return q

    def update(self, a, ctx):
        """Learn y_t = a, seen in the context ctx (ctw.html, Algorithm 1). Returns
        its code length -log2 Q(a | past) in bits: how much log2 Pw drops at the
        root."""
        nodes = self.path(ctx, create=True)
        old = [s.log_pw for s in nodes]
        for d in range(self.D, -1, -1):
            s = nodes[d]
            s.log_pe += log2((s.counts[a] + 0.5) / (s.n + 0.5 * self.M))
            s.counts[a] += 1
            s.n += 1
            if d == self.D:
                s.log_pw = s.log_pe
            else:
                # of the children of s, only the one on the path has changed
                s.log_pi += nodes[d + 1].log_pw - old[d + 1]
                s.log_pw = log2_add(self.log_beta + s.log_pe,
                                    self.log_1mbeta + s.log_pi)
        return old[0] - self.root.log_pw


def lag(v, k, pad=0):
    """The column v shifted down by k rows: row t holds v[t-k], and the first k
    rows hold pad."""
    return [pad] * k + list(v[:len(v) - k])


def code_lengths(y, columns, M=2):
    """Run a CTW over the target y, forecasting each y_t before learning it
    (prequentially). The context of y_t is (columns[0][t], columns[1][t], ...), the
    most important first, so the depth is D = len(columns); with no column, CTW is
    the KT estimator. Every column must be aligned with y: row t holds what is known
    when y_t is forecast. Returns the code lengths -log2 Q(y_t | past), in bits."""
    model = CTW(M, len(columns))
    return [model.update(a, [col[t] for col in columns]) for t, a in enumerate(y)]

# Throwaway: the search coded from task1.md alone. numpy doubles.
import numpy as np
SEQ=[False]
def cost_of(r):
    if SEQ[0]:
        c=0.0
        for v in r: c+=float(v)*float(v)
        return c
    return float(np.sum(r*r))
EPS = 2.0 ** -52

def usable(ans, m, n, want):
    if ans is None: return False
    r = ans.get('residuals')
    if r is None: return False
    r = np.asarray(r, float)
    if m is not None and r.size != m: return False
    if not np.all(np.isfinite(r)): return False
    if want:
        p = ans.get('partials')
        if p is None: return False
        p = np.asarray(p, float)
        if p.size != r.size * n: return False
        if not np.all(np.isfinite(p)): return False
    return True

class Point:
    def __init__(self, x, r, A, hyp=False):
        m, n = A.shape
        self.x = x; self.r = r; self.A = A
        self.cost = cost_of(r)
        if hyp:
            d = np.array([np.linalg.norm(A[:, j] / np.max(np.abs(A[:, j]))) * np.max(np.abs(A[:, j])) if np.max(np.abs(A[:, j])) > 0 else 0.0 for j in range(n)])
        else:
            d = np.sqrt(np.sum(A * A, axis=0))
        zero = d == 0
        d = np.where(zero, 1.0, d)
        B = A / d
        U, s, Vt = np.linalg.svd(B, full_matrices=False)
        smax = s.max() if s.size else 0.0
        s = np.where(s <= m * EPS * smax, 0.0, s)
        self.d, self.s, self.V, self.g = d, s, Vt.T, U.T @ r
        self.singular = bool(zero.any() or (s == 0).any())
        d0 = self.step(0.0)
        if self.singular:
            self.C = np.full((n, n), np.nan); self.sig = np.full(n, np.nan)
            self.cond = np.inf; self.size = np.inf
        else:
            with np.errstate(all='ignore'):
                self.C = (self.V / s**2) @ self.V.T / np.outer(d, d)
                self.sig = np.sqrt(np.diag(self.C))
                self.cond = float(s.max() / s.min())
                self.size = float(np.max(np.abs(d0) / self.sig))
    def step(self, lam):
        s, g = self.s, self.g
        den = s * s + lam
        with np.errstate(all='ignore'):
            w = np.where(den == 0, 0.0, s * g / np.where(den == 0, 1.0, den))
            return (self.V @ w) / self.d

def fit(model, start, tolerance=None, steps=None, onStep=None, opts_given=(), trace=None, hyp=False,
        up=lambda d: d * 10.0, down=lambda d: d / 10.0):
    n = len(start)
    nan = float('nan')
    def refused(why, ev):
        return dict(why=why, x=list(start), covariance=[nan] * (n * n), sigmas=[nan] * n, residuals=[],
                    cost=nan, condition=nan, size=nan, steps=0, evaluations=ev, partials=ev)
    bad = n == 0 or not all(np.isfinite(v) for v in start)
    if 'tolerance' in opts_given or tolerance is not None:
        if tolerance is None or not (np.isfinite(tolerance) and tolerance > 0): bad = True
    if 'steps' in opts_given or steps is not None:
        if steps is None or not (np.isfinite(steps) and steps >= 1 and steps == int(steps)): bad = True
    if bad: return refused('input', 0)
    tol = 1e-6 if tolerance is None else tolerance
    maxs = 30 if steps is None else int(steps)
    ev = [0, 0]
    def ask(x, want, m):
        ev[0] += 1; ev[1] += 1 if want else 0
        a = model([float(v) for v in x], want)
        if not usable(a, m, n, want): return None
        r = np.array(a['residuals'], float)
        A = np.array(a['partials'], float).reshape(r.size, n) if want else None
        return r, A
    x0 = np.array(start, float)
    a = ask(x0, True, None)
    if a is None: return refused('model', 1)
    m = a[0].size
    if m < n: return refused('few', 1)
    pt = Point(x0, a[0], a[1], hyp)
    damping = 0.0; count = 0; why = None
    out_x, out_r, out_cost = pt.x, pt.r, pt.cost
    size = nan; prev2 = None
    while count < maxs:
        count += 1
        size = pt.size
        if trace is not None: trace.append((count, size, pt.cost, pt.cond, damping))
        if onStep is not None:
            if onStep(dict(step=count, size=size, cost=pt.cost, condition=pt.cond, damping=damping)) is False:
                why = 'stopped'; break
        if size <= tol:
            xn = pt.x + pt.step(0.0)
            a = ask(xn, False, m)
            if a is not None and cost_of(a[0]) <= pt.cost:
                out_x, out_r, out_cost = xn, a[0], cost_of(a[0])
            why = 'converged'; break
        if size <= 1e-3:
            if prev2 is not None and not (size < prev2):
                why = 'floor'; break
            xn = pt.x + pt.step(0.0)
            a = ask(xn, True, m)
            if a is None: why = 'floor'; break
            pt = Point(xn, a[0], a[1], hyp); damping = 0.0
            out_x, out_r, out_cost = pt.x, pt.r, pt.cost
            prev2 = size
            continue
        prev2 = None
        xn = pt.x + pt.step(damping)
        a = ask(xn, False, m)
        if a is not None and cost_of(a[0]) < pt.cost:
            a = ask(xn, True, m)
            if a is None: why = 'model'; break
            pt = Point(xn, a[0], a[1], hyp)
            out_x, out_r, out_cost = pt.x, pt.r, pt.cost
            damping = down(damping)
            if damping < 1e-9: damping = 0.0
        else:
            damping = 1e-3 if damping == 0 else up(damping)
            if damping > 1e12: why = 'stalled'; break
    if why is None: why = 'steps'
    return dict(why=why, x=[float(v) for v in out_x], covariance=[float(v) for v in pt.C.ravel()],
                sigmas=[float(v) for v in pt.sig], residuals=[float(v) for v in out_r], cost=out_cost,
                condition=pt.cond, size=size, steps=count, evaluations=ev[0], partials=ev[1])

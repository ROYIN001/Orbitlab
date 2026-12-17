"""OE-8 Task 1 pre-check: the weighted batch fit as the brief words it, in numpy doubles: the measuring device.

model(x, partials) -> (r, J) or None. r: (observed - computed) / sigma, m numbers. J: d(computed)/dx / sigma, m x n,
asked only when `partials` is True. The step is added to x.
"""
import numpy as np
from fit import qr_reduce, jacobi_svd

SLACK = 1e-3        # a Gauss-Newton step under this many formal sigmas is taken without asking the cost
FIRST = -3          # the damping is 0 or 10 ** k, k whole: k after the first step that fails to lower the cost
LEAST = -9          # under this k the damping is 0 again
MOST = 12           # over this k the work ends 'stalled'

def factor(r, J):
    d = np.sqrt(np.sum(J * J, axis=0))          # the plain sum in doubles: squares that underflow make a zero column
    none = d == 0
    zero = bool(np.any(none))
    d = np.where(d > 0, d, 1.0)
    R, c, _ = qr_reduce(J / d, r)
    G, V, sv = jacobi_svd(R)
    sv = np.where(sv <= max(J.shape) * 2.0 ** -52 * sv.max(), 0.0, sv)      # a singular value that is rounding counts as 0
    zero = zero or bool(np.any(sv == 0))
    n = len(d)
    if zero:
        C = np.full((n, n), np.nan); cond = float('inf')
    else:
        with np.errstate(all='ignore'):
            W = V / sv; C = (W @ W.T) / np.outer(d, d); cond = float(sv.max() / sv.min())
        if not np.all(np.isfinite(C)): C = np.full((n, n), np.nan)      # a covariance doubles cannot hold
    uc = np.where(sv > 0, (G.T @ c) / np.where(sv > 0, sv, 1.0), 0.0)
    return dict(d=d, V=V, sv=sv, uc=uc, cost=float(r @ r), C=C, sig=np.sqrt(np.diag(C)), cond=cond, none=none)

def step(f, lam):
    den = f['sv'] ** 2 + lam
    t = np.where(den > 0, f['sv'] * f['uc'] / np.where(den > 0, den, 1.0), 0.0)
    return np.where(f['none'], 0.0, (f['V'] @ t) / f['d'])        # a parameter whose column is zero does not move

def fit(model, x0, tol=1e-6, points=30, on_point=None, trace=None, variant=None):
    x = np.array(x0, dtype=float); n = len(x)
    nan = dict(x=np.full(n, np.nan), covariance=np.full((n, n), np.nan), sigmas=np.full(n, np.nan), residuals=np.array([]), cost=float('nan'),
               condition=float('nan'), size=float('nan'), points=0, evaluations=0, partials=0)
    if not np.all(np.isfinite(x)): return dict(nan, why='model')
    out = model(x, True)
    def usable(got, want):
        if got is None or not np.all(np.isfinite(got[0])) or not np.isfinite(float(np.dot(got[0], got[0]))): return False
        if want:
            with np.errstate(all='ignore'):
                if not np.all(np.isfinite(got[1])) or not np.all(np.isfinite(np.sum(np.asarray(got[1]) ** 2, axis=0))): return False
        return True
    if not usable(out, True): return dict(nan, why='model', evaluations=1, partials=1)
    r, J = out
    if len(r) < n: return dict(nan, why='few', evaluations=1, partials=1)
    f = factor(r, J); k = None; lam = 0.0
    evaluations, partials, count = 1, 1, 0
    why = 'points'; size = float('inf'); last_small = None
    def ask(p, want):
        nonlocal evaluations, partials
        if not np.all(np.isfinite(p)): return None          # not put to the model, and not counted
        evaluations += 1; partials += 1 if want else 0
        got = model(p, want)
        return got if usable(got, want) else None
    while count < points:
        count += 1
        newton = step(f, 0.0)
        size = float(np.max(np.abs(newton) / f['sig'])) if np.all(np.isfinite(f['sig'])) else float('inf')
        if trace is not None: trace.append((count, lam, size, f['cost'], f['cond']))
        if on_point is not None and on_point(dict(point=count, size=size, cost=f['cost'], condition=f['cond'])) is False: why = 'stopped'; break
        if (size <= tol) if variant != 'damped test' else (float(np.max(np.abs(step(f, lam)) / f['sig'])) <= tol if np.all(np.isfinite(f['sig'])) else False):
            got = ask(x + newton, False)
            if got is not None and float(got[0] @ got[0]) <= f['cost']: x = x + newton; r = got[0]; f = dict(f, cost=float(r @ r))
            why = 'converged'; break
        if size <= SLACK and variant != 'no small steps':
            if last_small is not None and not size < last_small: why = 'floor'; break
            got = ask(x + newton, True)
            if got is None: why = 'floor'; break
            last_small = size; x = x + newton; r, J = got; f = factor(r, J); k = None; lam = 0.0
            continue
        last_small = None
        trial = x + step(f, lam)
        got = ask(trial, False)
        if got is not None and float(got[0] @ got[0]) < f['cost']:
            got = ask(trial, True)
            if got is None: why = 'model'; break       # a model that answers for residuals and not for partials at one point
            x = trial; r, J = got; f = factor(r, J)
            if k is not None:
                k -= 1
                if k < LEAST: k = None
            lam = 0.0 if k is None else 10.0 ** k
        else:
            k = FIRST if k is None else k + 1
            if k > MOST: why = 'stalled'; break
            lam = 10.0 ** k
    return dict(why=why, x=x, covariance=f['C'], sigmas=f['sig'], residuals=r, cost=f['cost'], condition=f['cond'], size=size,
                points=count, evaluations=evaluations, partials=partials,
                # names the earlier scripts read
                step=size, iterations=count, jacobians=partials)

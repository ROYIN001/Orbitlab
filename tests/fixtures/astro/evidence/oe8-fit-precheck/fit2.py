"""The second form of the engine: a trust region on the step in unit columns (Levenberg-Marquardt as More wrote it),
Gauss-Newton whenever its step is inside the region."""
import numpy as np
from fit import factor, covariance_of, condition_of

def parts(f):
    sv = f['sv']
    uc = np.where(sv > 0, (f['G'].T @ f['c']) / np.where(sv > 0, sv, 1.0), 0.0)     # u_j . c
    return sv, uc

def scaled_step(f, lam):
    sv, uc = parts(f)
    den = sv * sv + lam
    t = np.where(den > 0, sv * uc / np.where(den > 0, den, 1.0), 0.0)
    return f['V'] @ t, t

def predicted(f, lam):
    sv, uc = parts(f)
    den = sv * sv + lam
    k = np.where(den > 0, lam / np.where(den > 0, den, 1.0), 1.0)
    return float(np.sum(uc * uc * (1.0 - k * k)))

def damping_for(f, radius):
    """The damping whose step has the length `radius` in unit columns (0 when the Gauss-Newton step is inside)."""
    s, t = scaled_step(f, 0.0)
    if float(np.sqrt(t @ t)) <= radius: return 0.0
    sv, uc = parts(f)
    lo, hi = 0.0, float(np.max(sv)) * float(np.sqrt(uc @ uc)) / radius      # at hi the step is shorter than radius
    for _ in range(200):
        mid = 0.5 * (lo + hi) if lo > 0 else hi * 1e-3 if hi * 1e-3 > 0 else 0.5 * hi
        if lo == 0.0:
            # walk down in decades until the step is longer than the radius
            mid = hi
            while True:
                nxt = mid / 10.0
                _, tt = scaled_step(f, nxt)
                if float(np.sqrt(tt @ tt)) > radius or nxt < 1e-300: lo = nxt; hi = mid; break
                mid = nxt
            continue
        _, tt = scaled_step(f, mid)
        if float(np.sqrt(tt @ tt)) > radius: lo = mid
        else: hi = mid
        if hi - lo <= 1e-3 * hi: break
    return hi

def fit(model, x0, tol=1e-6, limit=50, slack=0.1, shrink=0.25, grow=2.0, trace=None):
    x = np.array(x0, dtype=float)
    out = model(x, True)
    if out is None: return dict(why='model', x=x, iterations=0, evaluations=1, jacobians=1)
    r, J = out; f = factor(r, J); radius = float('inf')
    evaluations, jacobians, iterations = 1, 1, 0
    why = 'iterations'; size = float('inf'); last_small = None
    while iterations < limit:
        iterations += 1
        C = covariance_of(f); sig = np.sqrt(np.diag(C))
        s0, t0 = scaled_step(f, 0.0); newton = s0 / f['d']
        size = float(np.max(np.abs(newton) / sig)) if np.all(np.isfinite(sig)) else float('inf')
        if size <= tol:
            got = model(x + newton, False); evaluations += 1
            if trace is not None: trace.append((iterations, 0.0, size, f['cost']))
            if got is not None and float(got[0] @ got[0]) <= f['cost']: x = x + newton; r = got[0]; f = dict(f, cost=float(r @ r))
            why = 'converged'; break
        if size <= slack:
            if trace is not None: trace.append((iterations, 0.0, size, f['cost']))
            if last_small is not None and not size < 0.5 * last_small: why = 'rounding'; break
            got = model(x + newton, True); evaluations += 1; jacobians += 1
            if got is None: why = 'rounding'; break
            last_small = size; x = x + newton; r, J = got; f = factor(r, J); radius = float('inf')
            continue
        last_small = None
        lam = damping_for(f, radius)
        s, t = scaled_step(f, lam); length = float(np.sqrt(t @ t))
        if trace is not None: trace.append((iterations, lam, size, f['cost']))
        got = model(x + s / f['d'], False); evaluations += 1
        cost = float(got[0] @ got[0]) if got is not None else float('inf')
        pred = predicted(f, lam)
        rho = (f['cost'] - cost) / pred if pred > 0 else -1.0
        if not np.isfinite(rho): rho = -1.0
        if rho < 0.25: radius = shrink * length
        elif rho > 0.75 and lam > 0: radius = grow * length
        if rho > 1e-4:
            x = x + s / f['d']
            r, J = model(x, True); evaluations += 1; jacobians += 1
            f = factor(r, J)
        elif radius < 1e-12 * float(np.sqrt(t0 @ t0)): why = 'stalled'; break
    C = covariance_of(f)
    return dict(why=why, x=x, covariance=C, sigmas=np.sqrt(np.diag(C)), residuals=r, cost=f['cost'], condition=condition_of(f),
                step=size, iterations=iterations, evaluations=evaluations, jacobians=jacobians)

"""Forms of the damping rule, for comparison. One loop; `rule` chooses how the damping moves.
  'A'  : first failure 1e-3, x10 on failure; after a success: 0 when it was <= 1e-3, else /10.
  'A2' : the same, but after a success it is /10 down to `floor`, under which it is 0.
  'N'  : Nielsen's rule by the gain ratio rho = (fall of the cost) / (fall the linear model foretells):
         success: lam *= max(1/3, 1 - (2 rho - 1)^3), nu = 2; failure: lam *= nu, nu *= 2; first failure sets lam0;
         under `floor` it is 0.
"""
import numpy as np
from fit import factor, covariance_of, condition_of
from fit2 import scaled_step, predicted

def fit(model, x0, rule='A', tol=1e-6, limit=50, slack=1e-3, lam0=1e-3, floor=1e-9, lam_most=1e12, trace=None):
    x = np.array(x0, dtype=float)
    out = model(x, True)
    if out is None: return dict(why='model', x=x, iterations=0, evaluations=1, jacobians=1)
    r, J = out; f = factor(r, J); lam = 0.0; nu = 2.0
    evaluations, jacobians, iterations = 1, 1, 0
    why = 'iterations'; size = float('inf'); last_small = None
    while iterations < limit:
        iterations += 1
        C = covariance_of(f); sig = np.sqrt(np.diag(C))
        s0, _ = scaled_step(f, 0.0); newton = s0 / f['d']
        size = float(np.max(np.abs(newton) / sig)) if np.all(np.isfinite(sig)) else float('inf')
        if trace is not None: trace.append((iterations, lam, size, f['cost']))
        if size <= tol:
            got = model(x + newton, False); evaluations += 1
            if got is not None and float(got[0] @ got[0]) <= f['cost']: x = x + newton; r = got[0]; f = dict(f, cost=float(r @ r))
            why = 'converged'; break
        if size <= slack:
            if last_small is not None and not size < 0.5 * last_small: why = 'rounding'; break
            got = model(x + newton, True); evaluations += 1; jacobians += 1
            if got is None: why = 'rounding'; break
            last_small = size; x = x + newton; r, J = got; f = factor(r, J); lam = 0.0; nu = 2.0
            continue
        last_small = None
        s, _ = scaled_step(f, lam)
        got = model(x + s / f['d'], False); evaluations += 1
        cost = float(got[0] @ got[0]) if got is not None else float('inf')
        if not np.isfinite(cost): cost = float('inf')
        if cost < f['cost']:
            pred = predicted(f, lam); rho = (f['cost'] - cost) / pred if pred > 0 else 1.0
            x = x + s / f['d']
            r, J = model(x, True); evaluations += 1; jacobians += 1
            f = factor(r, J)
            if rule == 'A': lam = 0.0 if lam <= lam0 else lam / 10.0
            elif rule == 'A2': lam = lam / 10.0; lam = 0.0 if lam < floor else lam
            else:
                lam = lam * max(1.0 / 3.0, 1.0 - (2.0 * rho - 1.0) ** 3); nu = 2.0; lam = 0.0 if lam < floor else lam
        else:
            if rule in ('A', 'A2'): lam = lam0 if lam == 0.0 else lam * 10.0
            else:
                lam = lam0 if lam == 0.0 else lam * nu; nu *= 2.0
            if lam > lam_most: why = 'stalled'; break
    C = covariance_of(f)
    return dict(why=why, x=x, covariance=C, sigmas=np.sqrt(np.diag(C)), residuals=r, cost=f['cost'], condition=condition_of(f),
                step=size, iterations=iterations, evaluations=evaluations, jacobians=jacobians)

"""OE-8 Task 1 pre-check: the weighted batch fit as plain arithmetic, coded in numpy doubles as the measuring device.

model(x, partials) -> (r, J) : r = (observed - computed) / sigma, m numbers; J = d(computed)/dx / sigma, m x n (None
when partials is False). None when the model cannot be evaluated.
"""
import numpy as np

def qr_reduce(A, b):
    """Householder: returns R (n x n upper), c = first n of Q^T b, and the squared norm of the rest."""
    A = np.array(A, dtype=float); b = np.array(b, dtype=float); m, n = A.shape
    for k in range(n):
        x = A[k:, k]
        norm = float(np.sqrt(x @ x))
        if norm == 0.0: continue
        alpha = -norm if x[0] >= 0 else norm
        v = x.copy(); v[0] -= alpha
        vv = float(v @ v)
        if vv == 0.0: continue
        A[k:, k:] -= np.outer(v, (2.0 / vv) * (v @ A[k:, k:]))
        b[k:] -= v * ((2.0 / vv) * float(v @ b[k:]))
    R = np.triu(A[:n, :])
    return R, b[:n].copy(), float(b[n:] @ b[n:])

def jacobi_svd(R, sweeps=60):
    """One-sided Jacobi on the columns of R: R V = G, columns of G orthogonal. Returns G, V, sigma (descending not forced)."""
    G = np.array(R, dtype=float); n = G.shape[1]; V = np.eye(n)
    for _ in range(sweeps):
        moved = False
        for p in range(n - 1):
            for q in range(p + 1, n):
                a = float(G[:, p] @ G[:, p]); b = float(G[:, q] @ G[:, q]); g = float(G[:, p] @ G[:, q])
                if g == 0.0 or abs(g) <= 1e-17 * np.sqrt(a * b): continue
                moved = True
                zeta = (b - a) / (2.0 * g)
                t = (1.0 if zeta >= 0 else -1.0) / (abs(zeta) + np.sqrt(1.0 + zeta * zeta))
                c = 1.0 / np.sqrt(1.0 + t * t); s = c * t
                gp = G[:, p].copy(); G[:, p] = c * gp - s * G[:, q]; G[:, q] = s * gp + c * G[:, q]
                vp = V[:, p].copy(); V[:, p] = c * vp - s * V[:, q]; V[:, q] = s * vp + c * V[:, q]
        if not moved: break
    sigma = np.sqrt(np.sum(G * G, axis=0))
    return G, V, sigma

def factor(r, J):
    """Everything one point gives: column scale d, G, V, sigma of the scaled Jacobian, c, the cost, the covariance."""
    d = np.sqrt(np.sum(J * J, axis=0))
    d_safe = np.where(d > 0, d, 1.0)
    R, c, rest = qr_reduce(J / d_safe, r)
    G, V, sv = jacobi_svd(R)
    return dict(d=d_safe, G=G, V=V, sv=sv, c=c, cost=float(r @ r), zero=bool(np.any(sv == 0) or np.any(d == 0)))

def step_of(f, lam):
    """The step in the parameters for a damping lam (0: Gauss-Newton), terms with sigma^2 + lam == 0 left out."""
    w = f['G'].T @ f['c']                       # sigma_j * (u_j . c)
    den = f['sv'] ** 2 + lam
    coef = np.where(den > 0, w / np.where(den > 0, den, 1.0), 0.0)
    return (f['V'] @ coef) / f['d']

def covariance_of(f):
    sv = f['sv']
    if f['zero']: return np.full((len(sv), len(sv)), np.nan)
    W = f['V'] / sv                             # V Sigma^-1
    C = W @ W.T
    return C / np.outer(f['d'], f['d'])

def condition_of(f):
    sv = f['sv']
    return float('inf') if f['zero'] else float(sv.max() / sv.min())

def fit(model, x0, tol=1e-6, limit=50, slack=1e-3, lam_first=1e-3, lam_most=1e12, trace=None):
    """Gauss-Newton, damped (Marquardt, on unit columns) where a step fails to lower the cost.
    `size` of a point: the largest |Gauss-Newton step| over the formal sigma, by parameter, both from that point's Jacobian.
    - size <= tol: the step is taken when it does not raise the cost; ends 'converged'.
    - size <= slack: the Gauss-Newton step is taken as it is, whatever the cost says (a cost cannot show so small a
      step); when the size at the new point is not under half the size before it, the work ends 'rounding' there.
    - otherwise the step must lower the cost; when it does not, the damping rises tenfold (from lam_first), and falls
      tenfold after a step that does. No damping up to lam_most lowers it: 'stalled'.
    'iterations': the limit of points. 'model': the model gave nothing at the start."""
    x = np.array(x0, dtype=float)
    out = model(x, True)
    if out is None: return dict(why='model', x=x, iterations=0, evaluations=1, jacobians=1)
    r, J = out; f = factor(r, J); lam = 0.0
    evaluations, jacobians, iterations = 1, 1, 0
    why = 'iterations'; size = float('inf'); last_small = None
    while iterations < limit:
        iterations += 1
        C = covariance_of(f); sig = np.sqrt(np.diag(C))
        newton = step_of(f, 0.0)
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
            last_small = size; x = x + newton; r, J = got; f = factor(r, J); lam = 0.0
            continue
        last_small = None
        trial = x + (newton if lam == 0.0 else step_of(f, lam))
        got = model(trial, False); evaluations += 1
        cost = float(got[0] @ got[0]) if got is not None else float('inf')
        if cost < f['cost']:
            x = trial
            r, J = model(x, True); evaluations += 1; jacobians += 1
            f = factor(r, J)
            lam = 0.0 if lam <= lam_first else lam / 10.0
        else:
            lam = lam_first if lam == 0.0 else lam * 10.0
            if lam > lam_most: why = 'stalled'; break
    C = covariance_of(f)
    return dict(why=why, x=x, covariance=C, sigmas=np.sqrt(np.diag(C)), residuals=r, cost=f['cost'], condition=condition_of(f),
                step=size, iterations=iterations, evaluations=evaluations, jacobians=jacobians)

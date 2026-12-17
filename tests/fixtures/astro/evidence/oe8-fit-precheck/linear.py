"""Linear problems with a chosen conditioning, the engine in doubles against 60-digit arithmetic."""
import sys, numpy as np, mpmath as mp
import engine as fit
mp.mp.dps = 80

def make(rng, m, n, kappa, spread, noise, far):
    """A = U S V^T with singular values from 1 down to 1/kappa, then columns scaled over `spread` decades."""
    U, _ = np.linalg.qr(rng.normal(size=(m, n)))
    V, _ = np.linalg.qr(rng.normal(size=(n, n)))
    s = np.logspace(0, -np.log10(kappa), n) if kappa > 1 else np.ones(n)
    A = (U * s) @ V.T
    A = A * np.logspace(0, -spread, n)[rng.permutation(n)]
    A *= np.sqrt(m)                       # rows of the size of a weighted partial
    xt = rng.normal(size=n) * far
    b = A @ xt + noise * rng.normal(size=m)
    return A, b

def exact(A, b):
    m, n = A.shape
    Am = mp.matrix(A.tolist()); bm = mp.matrix(b.tolist())
    N = Am.T * Am; g = Am.T * bm
    C = N ** -1
    x = C * g
    d = [mp.sqrt(N[j, j]) for j in range(n)]
    Ns = mp.matrix(n, n)
    for i in range(n):
        for j in range(n): Ns[i, j] = N[i, j] / (d[i] * d[j])
    ev = mp.eigsy(Ns, eigvals_only=True)
    cond = mp.sqrt(max(ev) / min(ev))
    r = bm - Am * x
    return x, C, cond, (r.T * r)[0]

def measure(A, b, x0, **kw):
    x, C, cond, cost = exact(A, b); n = A.shape[1]
    model = lambda p, partials: (b - A @ p, A if partials else None)
    o = fit.fit(model, x0, **kw)
    sig = [mp.sqrt(C[i, i]) for i in range(n)]
    ex = max(abs((mp.mpf(float(o['x'][i])) - x[i]) / sig[i]) for i in range(n))
    es = max(abs(mp.mpf(float(o['sigmas'][i])) / sig[i] - 1) for i in range(n)) if np.all(np.isfinite(o['sigmas'])) else mp.inf
    ec = max(abs(mp.mpf(float(o['covariance'][i, j])) - C[i, j]) / (sig[i] * sig[j]) for i in range(n) for j in range(n)) if np.all(np.isfinite(o['covariance'])) else mp.inf
    ek = abs(mp.mpf(o['condition']) / cond - 1)
    ecost = abs(mp.mpf(o['cost']) - cost) / max(cost, mp.mpf(1))
    return o, float(cond), float(ex), float(es), float(ec), float(ek), float(ecost)

if __name__ == '__main__':
    TOL = float(sys.argv[1]) if len(sys.argv) > 1 else 1e-6
    rng = np.random.default_rng(20261217)
    print('m n kappa(asked) spread noise far | cond(scaled, exact) why it ev jac | x/sigma  sigma  cov(corr)  cond  cost')
    worst = {}
    for n in (6, 7, 8):
        for m in (n, n + 1, 18, 361, 1083):
            for kappa in (1, 1e2, 1e4, 1e6, 1e8, 1e10, 1e12):
                for spread, noise, far in ((0, 1, 1), (10, 1, 1e9), (10, 0, 1e9), (4, 1, 1e6)):
                    A, b = make(rng, m, n, kappa, spread, noise, far)
                    x0 = np.zeros(n)
                    o, cond, ex, es, ec, ek, ecost = measure(A, b, x0, tol=TOL)
                    print(f"{m:5d} {n} {kappa:7.0e} {spread:2d} {noise} {far:5.0e} | {cond:9.3e} {o['why']:9s} {o['step']:7.1e} {o['iterations']:2d} {o['evaluations']:2d} {o['jacobians']:2d} | {ex:8.1e} {es:8.1e} {ec:8.1e} {ek:8.1e} {ecost:8.1e}")
                    key = int(np.floor(np.log10(cond) + 0.5))
                    w = worst.setdefault(key, [0, 0, 0, 0, 0, 0, 0, {}])
                    for i, v in enumerate((ex, es, ec, ek, ecost)): w[i] = max(w[i], v)
                    w[5] = max(w[5], o['iterations']); w[6] = max(w[6], ex / max(o['step'], TOL)); w[7][o['why']] = w[7].get(o['why'], 0) + 1
    print('\nworst by the decade of the exact condition number: x/sigma sigma cov cond cost iterations, x error over max(last step, tol), ends')
    for k in sorted(worst): print(f"1e{k:<3d}", ' '.join(f"{v:8.1e}" for v in worst[k][:5]), worst[k][5], f'{worst[k][6]:8.1e}', worst[k][7])

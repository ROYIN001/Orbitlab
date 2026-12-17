"""What a fit by the normal equations loses, on the linear family: sigma against 80 digits by the decade of the condition."""
import numpy as np, mpmath as mp, linear
mp.mp.dps = 80
rng = np.random.default_rng(20261217); worst = {}
for n in (6, 8):
    for m in (n, 18, 60):
        for kappa in (1, 1e2, 1e4, 1e6, 1e8):
            A, b = linear.make(rng, m, n, kappa, 4, 1, 1e6)
            x, C, cond, cost = linear.exact(A, b)
            N = A.T @ A
            try:
                L = np.linalg.cholesky(N); Cn = np.linalg.inv(L).T @ np.linalg.inv(L)
                es = max(abs(mp.sqrt(mp.mpf(float(Cn[i, i]))) / mp.sqrt(C[i, i]) - 1) for i in range(n)) if np.all(np.diag(Cn) > 0) else mp.inf
            except np.linalg.LinAlgError:
                es = mp.inf
            # unscaled columns: the condition a module would give without the unit columns
            cu = np.linalg.cond(A)
            k = int(np.floor(np.log10(float(cond)) + 0.5)); w = worst.setdefault(k, [0, 0]); w[0] = max(w[0], float(es)); w[1] = max(w[1], abs(cu / float(cond) - 1))
for k in sorted(worst): print(f"1e{k}: sigma by the normal equations {worst[k][0]:.1e}; condition without unit columns, off by {worst[k][1]:.1e}")

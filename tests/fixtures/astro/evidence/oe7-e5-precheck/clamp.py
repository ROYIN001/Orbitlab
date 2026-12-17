"""E-5 pre-check, part 8: a first covariance of rank 1 or 2 (an error in the orbit's plane only, or along one axis only),
whose carried cross-track variance is 0 or nearly so, and the rule that returns a rounding-negative diagonal entry as 0.
For each diagonal entry i, m_i = sum over j, k of |Psi_ij P0_jk Psi_ik|. Printed: the most negative entry over m_i on the
deficient covariances, and the smallest entry over m_i on the task's three full-rank first covariances (which the rule
must never touch).     python clamp.py chain-out.json <orekit-transition.json>"""
import json, sys
import numpy as np
mod = json.load(open(sys.argv[1])); ref = {(c['orbit'], c['level']): c for c in json.load(open(sys.argv[2]))['cases']}
def axes(r, v):
    r, v = np.array(r, float), np.array(v, float); h = np.cross(r, v); W = h / np.sqrt(h @ h); S = np.cross(W, r); S /= np.sqrt(S @ S); return np.array([np.cross(S, W), S, W])
def J(A): Z = np.zeros((3, 3)); return np.block([[A, Z], [Z, A]])
def vec(*a): x = np.array(a, float); return np.outer(x, x)
DEF = {'radial only': vec(100, 0, 0, 0, 0, 0), 'along-track only': vec(0, 200, 0, 0, 0, 0), 'in the plane, rank 1': vec(50, 200, 0, 0.05, 0.02, 0),
       'in the plane, rank 2': vec(50, 200, 0, 0.05, 0.02, 0) + vec(30, -10, 0, 0.01, 0.2, 0), 'cross-track only': vec(0, 0, 30, 0, 0, 0.03), 'position only': np.diag([50.0 ** 2, 200.0 ** 2, 30.0 ** 2, 0, 0, 0])}
rng = np.random.default_rng(20261217); Q, _ = np.linalg.qr(rng.normal(size=(6, 6))); corr = Q @ np.diag([2.5, 1.5, 1.0, 0.6, 0.3, 0.1]) @ Q.T; d = np.sqrt(np.diag(corr)); corr = corr / np.outer(d, d); s = np.array([100.0, 1000.0, 50.0, 1.0, 0.1, 0.05])
FULL = {'typed': np.diag(np.array([50.0, 200.0, 30.0, 0.05, 0.02, 0.03]) ** 2), 'full': (corr * np.outer(s, s) + (corr * np.outer(s, s)).T) / 2}
def run(P0, rsw=True):
    neg = 0.0; small = np.inf; nneg = 0; n = 0; nanw = 0
    for c in mod:
        rc = ref[(c['name'], c['level'])]; A0 = axes(c['r0'], c['v0'])
        for k, t in enumerate(c['times']):
            st = c['states'][k]; r = [st['r'][a] for a in 'xyz']; v = [st['v'][a] for a in 'xyz']
            Psi = J(axes(r, v)) @ np.array(rc['matrices'][k]).reshape(6, 6) @ (J(A0).T if rsw else np.eye(6))
            for i in range(6):
                e = Psi[i] @ P0 @ Psi[i]; m = np.abs(Psi[i])[:, None] * np.abs(P0) * np.abs(Psi[i])[None, :]; m = m.sum(); n += 1
                if m == 0: continue
                if e < 0: nneg += 1; neg = min(neg, e / m)
                small = min(small, abs(e) / m)
    return neg, nneg, n, small
for name, P0 in DEF.items():
    neg, nneg, n, small = run(P0); print(f'deficient, {name:22s}: {nneg:4d} of {n} diagonal entries negative; the most negative over m_i {neg:.1e}')
for name, P0 in FULL.items():
    neg, nneg, n, small = run(P0); print(f'full rank, {name:22s}: {nneg} negative; the smallest entry over m_i {small:.1e}')

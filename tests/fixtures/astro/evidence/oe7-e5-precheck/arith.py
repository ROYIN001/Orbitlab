"""E-5 pre-check, part 5: the carried covariance in doubles, and what E-3's matrix costs it with forces on.
On the gate's eight states (E-3's gate, levels A, C, D and G where the reference gave matrices), at every instant, for
three first covariances: C = Psi P0 Psi^T in the radial, along-track and cross-track axes at the instant, axes held
(position and velocity turned by the same rotation), Psi = J(t) Phi J(0)^T for a first covariance given in those axes at
the start and J(t) Phi for one given in GCRF.
  (1) doubles against 50 digits, the same Phi (the reference's): the route that turns Phi first, and the route that
      forms Phi P0 Phi^T in GCRF and turns the result
  (2) 50 digits, the module's Phi against the reference's Phi
Measures: each sigma's relative error (six of them), and per 3 x 3 block max |C - ref| / max |ref|.
    python arith.py gate-states-out.json e3-gate-orekit.json"""
import json, sys
import numpy as np
from mpmath import mp, mpf, matrix, sqrt
mp.dps = 50
mod = json.load(open(sys.argv[1])); ref = {(c['orbit'], c['level']): c for c in json.load(open(sys.argv[2]))['cases']}

def axes(r, v, M):
    """Rows R, S, W; with M = np it is in doubles, with M = mp in 50 digits."""
    if M is np:
        r, v = np.array(r, float), np.array(v, float); R = r / np.sqrt(r @ r); h = np.cross(r, v); W = h / np.sqrt(h @ h); return np.array([R, np.cross(W, R), W])
    r = [mpf(x) for x in r]; v = [mpf(x) for x in v]; n = lambda a: sqrt(sum(x * x for x in a)); cr = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    R = [x / n(r) for x in r]; h = cr(r, v); W = [x / n(h) for x in h]; return matrix([R, cr(W, R), W])

def J(A, M):
    if M is np: Z = np.zeros((3, 3)); return np.block([[A, Z], [Z, A]])
    out = matrix(6, 6)
    for i in range(3):
        for j in range(3): out[i, j] = A[i, j]; out[i + 3, j + 3] = A[i, j]
    return out

def to_mp(a): return matrix([[mpf(float(x)) for x in row] for row in np.asarray(a)])
def blocks(C, R):
    out = []
    for bi in (0, 3):
        for bj in (0, 3):
            num = max(abs(mpf(float(C[i, j])) - R[i, j]) if not isinstance(C, mp.matrix) else abs(C[i, j] - R[i, j]) for i in range(bi, bi + 3) for j in range(bj, bj + 3))
            out.append(float(num / max(abs(R[i, j]) for i in range(bi, bi + 3) for j in range(bj, bj + 3))))
    return max(out)
def sig_err(C, R):
    get = (lambda i: C[i, i]) if isinstance(C, mp.matrix) else (lambda i: mpf(float(C[i, i])))
    return [float(abs(sqrt(abs(get(i))) / sqrt(R[i, i]) - 1)) for i in range(6)]

rng = np.random.default_rng(20261217)
Q, _ = np.linalg.qr(rng.normal(size=(6, 6))); corr = Q @ np.diag([2.5, 1.5, 1.0, 0.6, 0.3, 0.1]) @ Q.T; d = np.sqrt(np.diag(corr)); corr = corr / np.outer(d, d)
s = np.array([100.0, 1000.0, 50.0, 1.0, 0.1, 0.05])
KINDS = [('typed, in the axes: 50 200 30 m, 0.05 0.02 0.03 m/s', 'rsw', np.diag(np.array([50.0, 200.0, 30.0, 0.05, 0.02, 0.03]) ** 2)),
         ('full, in the axes: sigmas 100 1000 50 m, 1 0.1 0.05 m/s, a seeded correlation', 'rsw', corr * np.outer(s, s)),
         ('GCRF: 100 m, 0.1 m/s in every component', 'gcrf', np.diag([100.0 ** 2] * 3 + [0.1 ** 2] * 3))]
print('seeded correlation matrix (rows):'); [print('  ', ' '.join(f'{x:+.6f}' for x in row)) for row in corr]
for label, frame, P0 in KINDS:
    print(f'\nfirst covariance: {label}')
    worst = {}
    for c in mod:
        rc = ref[(c['name'], c['level'])]; assert rc['times'] == c['times']
        y0 = c['r0'] + c['v0']; P0m = to_mp(P0)
        A0d = axes(c['r0'], c['v0'], np); A0m = axes(c['r0'], c['v0'], mp)
        for k, t in enumerate(c['times']):
            if t == 0: continue
            st = c['states'][k]; r = [st['r'][a] for a in 'xyz']; v = [st['v'][a] for a in 'xyz']
            Fr = np.array(rc['matrices'][k]).reshape(6, 6); Fm = np.array(c['matrices'][k]).reshape(6, 6)
            Ad, Am = axes(r, v, np), axes(r, v, mp)
            # 50 digits, the reference's Phi and the module's
            def carried(F):
                Psi = J(Am, mp) * to_mp(F) * (J(A0m, mp).T if frame == 'rsw' else mp.eye(6)); return Psi * P0m * Psi.T
            Cref, Cmod = carried(Fr), carried(Fm)
            # doubles, the reference's Phi: Phi turned first; GCRF first
            Psi = J(Ad, np) @ Fr @ (J(A0d, np).T if frame == 'rsw' else np.eye(6)); C1 = Psi @ P0 @ Psi.T
            P0g = J(A0d, np).T @ P0 @ J(A0d, np) if frame == 'rsw' else P0; G = Fr @ P0g @ Fr.T; C2 = J(Ad, np) @ G @ J(Ad, np).T
            key = (c['kind'], c['level']); w = worst.setdefault(key, dict(t1=0, t1s=0, g1=0, g1s=0, m=0, ms=[0] * 6, asym=0))
            w['t1'] = max(w['t1'], blocks(C1, Cref)); w['t1s'] = max(w['t1s'], max(sig_err(C1, Cref)))
            w['g1'] = max(w['g1'], blocks(C2, Cref)); w['g1s'] = max(w['g1s'], max(sig_err(C2, Cref)))
            w['m'] = max(w['m'], blocks(Cmod, Cref)); w['ms'] = [max(a, b) for a, b in zip(w['ms'], sig_err(Cmod, Cref))]
            w['asym'] = max(w['asym'], float(np.abs(C1 - C1.T).max() / np.abs(C1).max()))
    print('  kind, level | doubles, Phi turned first: block, sigma | doubles, GCRF first: block, sigma | module\'s Phi against the reference\'s: block; sigmas R S W and their rates | asymmetry of the plain product')
    for (kind, level), w in sorted(worst.items()):
        print(f"  {kind:9s} {level} | {w['t1']:.1e} {w['t1s']:.1e} | {w['g1']:.1e} {w['g1s']:.1e} | {w['m']:.1e}; " + ' '.join(f'{x:.1e}' for x in w['ms']) + f" | {w['asym']:.1e}")

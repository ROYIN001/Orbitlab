"""Task 2's gate, made before the module exists (orchestrator's seat). Held-out from the fixtures and the pre-check:
  arith    the 26 arcs of Task 1's gate (8 seeded states, levels A, C, D, G), Phi and states as the E-3 module gave them,
           three first covariances seeded here (seed 5150): expected C = Psi P0 Psi^T and its sigmas in 50 digits;
           curveOf of the stored doubles at two scales and two gm in 50 digits
  deficient three first covariances without spread in some direction, on four arcs: 50-digit sigmas
  samples  three two-body orbits not in the fixture, a correlated first covariance, 400,000 samples in mirrored pairs
           (seed 424242), sizes 0.03 and 0.08: the samples' mean and sigmas in the end state's axes
    python make_gate.py gate-states-out.json > raw/make_gate.txt   (writes e5-gate.json, 1.9 MB, not kept here;
    gate-states-out.json is the output of ../oe7-e5-precheck/states.mjs on ../oe7-e3-gate/e3-gate-states.json)"""
import json, sys
sys.path.insert(0, '../oe7-e5-precheck')
import numpy as np
from mpmath import mp, mpf, matrix, sqrt
from curve import kepler, cart, axes as axes_np, phi as phi_np, GM
mp.dps = 50
mod = json.load(open(sys.argv[1]))

def axes(r, v):
    r = [mpf(x) for x in r]; v = [mpf(x) for x in v]; n = lambda a: sqrt(sum(x * x for x in a)); cr = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    R = [x / n(r) for x in r]; h = cr(r, v); W = [x / n(h) for x in h]; return matrix([R, cr(W, R), W])
def J(A):
    out = matrix(6, 6)
    for i in range(3):
        for j in range(3): out[i, j] = A[i, j]; out[i + 3, j + 3] = A[i, j]
    return out
def to_mp(a): return matrix([[mpf(float(x)) for x in row] for row in np.asarray(a)])
def flat(M): return [float(M[i, j]) for i in range(6) for j in range(6)]
def carry(p0, F, to, frm):
    Psi = J(axes(*to)) * to_mp(F) * (J(axes(*frm)).T if frm is not None else mp.eye(6)); return Psi * to_mp(p0) * Psi.T
def curve(Cd, to, gm):
    """Cd: 36 doubles (as the module would be handed them). 50 digits."""
    C = to_mp(np.array(Cd).reshape(6, 6)); r = [mpf(x) for x in to[0]]; v = [mpf(x) for x in to[1]]; gm = mpf(gm)
    R = sqrt(sum(x * x for x in r)); V = sqrt(sum(x * x for x in v)); rv = sum(a * b for a, b in zip(r, v))
    h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]; H = sqrt(sum(x * x for x in h))
    u = [rv / (R * V), H / (R * V), mpf(0)]; g = gm / R ** 2
    sV2 = sum(u[i] * C[i, j] * u[j] for i in range(3) for j in range(3)); s = sV2 / V ** 2
    c = [sum(C[3 + i, j] * u[j] for j in range(3)) / V for i in range(3)]
    q = [C[3, 3] * s + c[0] ** 2 + 2 * g * c[0] * s + g * g * s * s / 2, C[4, 4] * s + c[1] ** 2, C[5, 5] * s + c[2] ** 2]
    return dict(sigmas=[float(sqrt(C[i, i] + q[i])) for i in range(3)], inward=float(-(c[0] + g * s / 2)), inwardScale=float(abs(c[0]) + g * s / 2), size=float(sqrt(sV2) / R))

rng = np.random.default_rng(5150)
def seeded(sig, eig):
    Q, _ = np.linalg.qr(rng.normal(size=(6, 6))); K = Q @ np.diag(eig) @ Q.T; d = np.sqrt(np.diag(K)); K = K / np.outer(d, d)
    P = K * np.outer(sig, sig); return (P + P.T) / 2
FIRST = [dict(name='typed', given='axes', p0=np.diag(np.array([20.0, 350.0, 80.0, 0.3, 0.01, 0.06]) ** 2)),
         dict(name='full', given='axes', p0=seeded(np.array([40.0, 2500.0, 15.0, 2.0, 0.03, 0.2]), [3.0, 1.4, 0.8, 0.5, 0.2, 0.1])),
         dict(name='frame', given='frame', p0=seeded(np.array([300.0, 120.0, 45.0, 0.25, 0.08, 0.4]), [2.2, 1.9, 0.9, 0.6, 0.3, 0.1]))]
for f in FIRST: assert (f['p0'] == f['p0'].T).all() and np.linalg.eigvalsh(f['p0']).min() > 0
# without spread: no cross-track at all (position or rate); and in the orbit's plane along one direction only (rank 1)
d1 = np.diag(np.array([30.0, 400.0, 0.0, 0.05, 0.02, 0.0]) ** 2)
w = np.array([12.0, 900.0, 0.0, 0.4, -0.01, 0.0]); d2 = np.outer(w, w)
DEF = [dict(name='no cross-track', given='axes', p0=d1), dict(name='rank one', given='axes', p0=d2), dict(name='rank one, frame', given='frame', p0=d2)]

arith, deficient = [], []
for ci, c in enumerate(mod):
    frm = (c['r0'], c['v0'])
    for k, t in enumerate(c['times']):
        if t == 0: continue
        st = c['states'][k]; to = ([st['r'][a] for a in 'xyz'], [st['v'][a] for a in 'xyz']); F = np.array(c['matrices'][k]).reshape(6, 6)
        for f in FIRST:
            C = carry(f['p0'], F, to, frm if f['given'] == 'axes' else None)
            Cd = np.array(flat(C)).reshape(6, 6); Cd = np.triu(Cd) + np.triu(Cd, 1).T
            e = dict(arc=c['name'], kind=c['kind'], level=c['level'], time=t, first=f['name'], given=f['given'], p0=f['p0'].ravel().tolist(), phi=F.ravel().tolist(), to=to, frm=frm,
                     covariance=Cd.ravel().tolist(), sigmas=[float(sqrt(C[i, i])) for i in range(6)], curve=[])
            for scale, gm in ((1.0, 3.986004415e14), (2500.0, 3.986004415e14), (2500.0, 4.2828e13)):
                Cs = (Cd * scale).ravel().tolist(); e['curve'].append(dict(scale=scale, gm=gm, **curve(Cs, to, gm)))
            arith.append(e)
        if ci in (0, 9, 17, 25) :
            for f in DEF:
                C = carry(f['p0'], F, to, frm if f['given'] == 'axes' else None)
                deficient.append(dict(arc=c['name'], kind=c['kind'], level=c['level'], time=t, first=f['name'], given=f['given'], p0=f['p0'].ravel().tolist(), phi=F.ravel().tolist(), to=to, frm=frm,
                                      sigmas=[float(sqrt(abs(C[i, i]))) for i in range(6)], smallest=float(min(C[i, i] for i in range(6)))))
print(f'arith: {len(arith)} results on {len(mod)} arcs; deficient: {len(deficient)}')
print('  sizes of the curve entries (min, max):', min(x['size'] for e in arith for x in e['curve']), max(x['size'] for e in arith for x in e['curve']))
print('  |c_r + g s / 2| over inwardScale, smallest:', min(abs(x['inward']) / x['inwardScale'] for e in arith for x in e['curve']))
print('  deficient: smallest 50-digit diagonal entry', min(d['smallest'] for d in deficient))

# samples
N = 400000
ORB = [('h-e01', cart(9.0e6, 0.1, 63.0, 120.0, 200.0, 75.0), 13.3), ('h-e06', cart(26.6e6, 0.6, 20.0, 250.0, 300.0, 160.0), 5.7), ('h-low', cart(7.0e6, 0.001, 97.0, 10.0, 0.0, 300.0), 30.4)]
Ps = seeded(np.array([80.0, 150.0, 40.0, 0.05, 0.12, 0.03]), [2.0, 1.6, 1.1, 0.7, 0.4, 0.2])
samples = []
print('samples: orbit | hours | size | samples over linear R S W | the form over the samples less 1, %: R, S (linear), W | inward over minus the radial mean less 1, %')
for name, y0, revs in ORB:
    a = 1 / (2 / np.linalg.norm(y0[:3]) - y0[3:] @ y0[3:] / GM); dt = revs * 2 * np.pi * np.sqrt(a ** 3 / GM)
    ye = kepler(y0[None, :], dt)[0]; A = axes_np(ye); r, v = np.linalg.norm(ye[:3]), np.linalg.norm(ye[3:]); F = phi_np(y0, dt); vh = ye[3:] / v
    C1 = F @ Ps @ F.T; sV1 = np.sqrt(vh @ C1[:3, :3] @ vh); acc = -GM * ye[:3] / r ** 3
    X1 = np.random.default_rng(424242).multivariate_normal(np.zeros(6), Ps, size=N // 2); X1 = np.vstack([X1, -X1])
    for frac in (0.03, 0.08):
        k = frac * r / sV1; C = C1 * k * k; P0 = Ps * k * k; P0 = (P0 + P0.T) / 2
        s2 = vh @ C[:3, :3] @ vh / v ** 2; c = C[3:, :3] @ vh / v; V = C[3:, 3:]
        mq = c - 0.5 * acc * s2; Cq = V * s2 + np.outer(c, c) - (np.outer(acc, c) + np.outer(c, acc)) * s2 + 0.5 * np.outer(acc, acc) * s2 * s2
        lin = np.sqrt(np.diag(A @ C[:3, :3] @ A.T)); cor = np.sqrt(np.diag(A @ (C[:3, :3] + Cq) @ A.T)); inward = -(A @ mq)[0]
        d = (kepler(y0[None, :] + k * X1, dt)[:, :3] - ye[:3]) @ A.T; mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0)
        samples.append(dict(orbit=name, seconds=dt, size=frac, gm=GM, p0=P0.ravel().tolist(), phi=F.ravel().tolist(), to=(ye[:3].tolist(), ye[3:].tolist()), mean=mean.tolist(), sigmas=mc.tolist(), storedSize=float(np.sqrt(vh @ C[:3, :3] @ vh) / r)))
        print(f'{name:6s} | {dt / 3600:6.1f} | {frac:4.2f} | {mc[0] / lin[0]:8.3f} {mc[1] / lin[1]:.3f} {mc[2] / lin[2]:.3f} | {100 * (cor[0] / mc[0] - 1):+.2f} {100 * (lin[1] / mc[1] - 1):+.2f} {100 * (cor[2] / mc[2] - 1):+.2f} | {100 * (inward / -mean[0] - 1):+.2f}', flush=True)
json.dump(dict(meta=dict(made='before the module; make_gate.py', seeds=[5150, 424242], digits=50), arith=arith, deficient=deficient, samples=samples), open('e5-gate.json', 'w'))

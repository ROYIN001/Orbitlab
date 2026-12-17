"""OE-8 Task 1's gate, made before the module exists: problems of this session's own draws with answers in many digits.
   python make_gate.py        -> e8-gate.json, raw/make_gate.txt
Kinds: linear problems of an own sampler (80 digits); the circle range and Bard's form with own data (50 digits);
the pre-check's two-body orbit problems with held-out seeds, a start 1 km and 1 m/s off (50 digits)."""
import sys, json, math, numpy as np, mpmath as mp
from multiprocessing import Pool
sys.path.insert(0, '../oe8-fit-precheck')
import linear, nonlinear, orbit, cases
SEED = 2026121708
fl = lambda v: float(v)

def linear_set():
    mp.mp.dps = 80
    rng = np.random.default_rng(SEED); out = []
    for k in range(60):
        n = int(rng.choice([2, 3, 5, 9, 12])); m = int(rng.choice([n, n + 2, 3 * n, 60]))
        kappa = 10.0 ** rng.uniform(0, 8); spread = float(rng.uniform(0, 5)); far = 10.0 ** rng.uniform(2, 6); noise = int(k % 2)
        A, b = linear.make(rng, m, n, kappa, spread, noise, far)
        x, C, cond, cost = linear.exact(A, b)
        out.append(dict(m=m, n=n, asked=kappa, noise=noise, A=A.ravel().tolist(), b=b.tolist(), x=[fl(v) for v in x],
                        sigmas=[fl(mp.sqrt(C[i, i])) for i in range(n)], covariance=[fl(C[i, j]) for i in range(n) for j in range(n)],
                        condition=fl(cond), cost=fl(cost)))
    return out

def closed_set():
    mp.mp.dps = 50
    rng = np.random.default_rng(SEED + 1); out = []
    for a, phi, bias in ((7.3e6, 1.1, -40.0), (8.0e6, 2.5, 10.0), (6.9e6, -0.7, 0.0), (1.2e7, 0.2, 300.0), (7.05e6, 4.0, -5.0), (9.5e6, -2.2, 60.0)):
        y = [v + 10.0 * rng.normal() for v in nonlinear.circle_values(0, 0, a=a, phi=phi, bias=bias)]
        start = [a + 1000.0 * rng.choice([-1, 1]), phi + 1e-4 * rng.choice([-1, 1]), 0.0]
        f = nonlinear.circle(y)
        x, C, cost, sizes, cond = nonlinear.exact(f, [a, phi, bias])
        out.append(dict(kind='circle', y=y, sigma=10.0, start=start, x=[fl(v) for v in x], sigmas=[fl(mp.sqrt(C[i, i])) for i in range(3)],
                        covariance=[fl(C[i, j]) for i in range(3) for j in range(3)], condition=fl(cond), cost=fl(cost), last=sizes[-1]))
    bard_y = [0.14, 0.18, 0.22, 0.25, 0.29, 0.32, 0.35, 0.39, 0.37, 0.58, 0.73, 0.96, 1.34, 2.10, 4.39]
    for k in range(3):
        y = [v * (1 + 0.02 * rng.normal()) for v in bard_y]
        def f(K, x, y=y):
            r = []; J = []
            for i in range(15):
                u = i + 1; v = 15 - i; w = min(u, v); den = v * x[1] + w * x[2]
                r.append(K.num(y[i]) - (x[0] + u / den)); J.append([K.num(1), -u * v / den ** 2, -u * w / den ** 2])
            return r, J
        x, C, cost, sizes, cond = nonlinear.exact(f, [0.0824, 1.133, 2.344])
        out.append(dict(kind='bard', y=y, start=[1.0, 1.0, 1.0], x=[fl(v) for v in x], sigmas=[fl(mp.sqrt(C[i, i])) for i in range(3)],
                        covariance=[fl(C[i, j]) for i in range(3) for j in range(3)], condition=fl(cond), cost=fl(cost), last=sizes[-1]))
    return out

ORBIT = [c for c in cases.CASES if c[0].split()[0] not in ('P3', 'R5')]
def orbit_case(job):
    k, case = job; mp.mp.dps = 50
    label, name, kinds, span, step, which, noise, scale = case
    y, obs = cases.observations(name, kinds, span, step, which); m = len(obs)
    rng = np.random.default_rng(SEED + 100 + k)
    sig = [cases.SIG[o[0]] * scale for o in obs]
    truth = orbit.computed(orbit.M, [mp.mpf(v) for v in y], obs)
    values = [float(truth[i] + mp.mpf(float(noise * sig[i] * rng.normal()))) for i in range(m)]
    ys, C, cost, sizes, cond, _ = orbit.gn_mp(y, obs, [mp.mpf(v) for v in values], [mp.mpf(s) for s in sig])
    u = rng.normal(size=6); u[:3] *= 1e3 / np.linalg.norm(u[:3]); u[3:] *= 1.0 / np.linalg.norm(u[3:])
    return dict(label=label, obs=[list(o) for o in obs], values=values, sig=sig, start=(np.array(y) + u).tolist(), x=[fl(v) for v in ys],
                sigmas=[fl(mp.sqrt(C[i, i])) for i in range(6)], covariance=[fl(C[i, j]) for i in range(6) for j in range(6)],
                condition=fl(cond), cost=fl(cost), last=sizes[-1], truth_off=fl(max(abs(ys[i] - y[i]) / mp.sqrt(C[i, i]) for i in range(6))))

if __name__ == '__main__':
    L = linear_set(); print('linear', len(L), 'conditions', f"{min(p['condition'] for p in L):.3g} to {max(p['condition'] for p in L):.3g}", flush=True)
    Cl = closed_set()
    for p in Cl: print(p['kind'], 'cost', f"{p['cost']:.6g}", 'condition', f"{p['condition']:.4g}", 'last size', f"{p['last']:.1e}", flush=True)
    with Pool(4) as pool: O = pool.map(orbit_case, list(enumerate(ORBIT)))
    for p in O: print(p['label'], 'm', len(p['obs']), 'cost', f"{p['cost']:.6g}", 'condition', f"{p['condition']:.4g}", 'truth off', f"{p['truth_off']:.3g}", 'last size', f"{p['last']:.1e}", flush=True)
    json.dump(dict(seed=SEED, linear=L, closed=Cl, orbit=O), open('e8-gate.json', 'w'))

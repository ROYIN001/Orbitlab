"""The engine in doubles on two-body orbit problems against Gauss-Newton in 50 digits."""
import sys, math, time, numpy as np, mpmath as mp
from multiprocessing import Pool
import orbit, engine as fit
mp.mp.dps = 50
SIG = {'x': 10.0, 'y': 10.0, 'z': 10.0, 'range': 10.0, 'rate': 0.1, 'ra': 1e-4, 'dec': 1e-4}

def passes(y, span, step, least=math.radians(5)):
    out = []; cur = []
    for k in range(int(span / step) + 1):
        t = k * step
        if orbit.elevation(y, t, *orbit.SITE) > least: cur.append(t)
        elif cur: out.append(cur); cur = []
    if cur: out.append(cur)
    return out

def observations(name, kinds, span, step, which=None):
    """The state the fit is for and the observations. With `which`, the first passes alone, and the state is the one
    at the first observation (the site's longitude is moved by the Earth's turn to that instant)."""
    y = orbit.ORBITS[name]; lat, lon = orbit.SITE
    if kinds == ('x', 'y', 'z'):
        times = [k * step for k in range(int(span / step) + 1)]
    else:
        ps = passes(y, span, step)
        if which is not None: ps = ps[:which]
        times = [t for p in ps for t in p]
        if which is not None:
            t0 = times[0]; y = orbit.kepler(orbit.F, y, t0); lon = lon + orbit.WE * t0; times = [t - t0 for t in times]
    return y, [(k, t, lat, lon) for t in times for k in kinds]

CASES = [
    # name, orbit, kinds, span s, step s, passes kept, noise, sigma scale
    ('P1 station fixes 6 h', 'station', ('x', 'y', 'z'), 21600, 300, None, 1, 1),
    ('P1z the same, no noise', 'station', ('x', 'y', 'z'), 21600, 300, None, 0, 1),
    ('P2 transfer fixes 24 h', 'transfer', ('x', 'y', 'z'), 86400, 1200, None, 1, 1),
    ('P3 stationary fixes 24 h, 1 mm', 'stationary', ('x', 'y', 'z'), 86400, 1200, None, 1, 1e-4),
    ('P4 molniya fixes 24 h', 'molniya', ('x', 'y', 'z'), 86400, 1200, None, 1, 1),
    ('R1 station range, a day', 'station', ('range',), 86400, 30, None, 1, 1),
    ('R2 station rate, a day', 'station', ('rate',), 86400, 30, None, 1, 1),
    ('R3 station range rate angles, one pass', 'station', ('range', 'rate', 'ra', 'dec'), 86400, 20, 1, 1, 1),
    ('A1 station angles, a day', 'station', ('ra', 'dec'), 86400, 30, None, 1, 1),
    ('A2 station angles, one pass', 'station', ('ra', 'dec'), 86400, 20, 1, 1, 1),
    ('R4 station range, two passes', 'station', ('range',), 86400, 20, 2, 1, 1),
    ('R5 station range, one pass (not an orbit)', 'station', ('range',), 86400, 20, 1, 1, 1),
    ('N1 navigation range, a day', 'navigation', ('range',), 86400, 900, None, 1, 1),
    ('N2 navigation all four, a day', 'navigation', ('range', 'rate', 'ra', 'dec'), 86400, 900, None, 1, 1),
]
STARTS = {'near': (1e3, 1.0), 'far': (1e4, 10.0), 'wild': (1e5, 100.0)}

def run(case):
    label, name, kinds, span, step, which, noise, scale = case
    t0 = time.time()
    y, obs = observations(name, kinds, span, step, which)
    m = len(obs)
    rng = np.random.default_rng(abs(hash(label)) % 2**31 if False else sum(map(ord, label)))
    sig = [SIG[o[0]] * scale for o in obs]
    truth = orbit.computed(orbit.M, [mp.mpf(v) for v in y], obs)
    values = [truth[i] + mp.mpf(float(noise * sig[i] * rng.normal())) for i in range(m)]
    values = [mp.mpf(float(v)) for v in values]          # the observations are doubles, as a user's are
    sigm = [mp.mpf(s) for s in sig]
    lines = [f"## {label}: m = {m}"]
    try:
        ys, C, cost, sizes, cond, _ = orbit.gn_mp(y, obs, values, sigm)
    except Exception as e:
        lines.append(f"   50 digits: singular ({e})"); return '\n'.join(lines)
    sg = [mp.sqrt(C[i, i]) for i in range(6)]
    psig = float(mp.sqrt(C[0, 0] + C[1, 1] + C[2, 2]))
    lines.append(f"   50 digits: cost {float(cost):.6g}, condition {float(cond):.3e}, position sigma {psig:.4g} m, truth off {float(max(abs(ys[i] - y[i]) / sg[i] for i in range(6))):.3g} sigma, Gauss-Newton sizes {' '.join(f'{s:.1e}' for s in sizes[:8])}")
    for partials in ('exact', 'differences'):
        for start, (dr, dv) in STARTS.items():
            for tol in (1e-6,):
                u = rng.normal(size=6); u[:3] *= dr / np.linalg.norm(u[:3]); u[3:] *= dv / np.linalg.norm(u[3:])
                x0 = np.array(y) + u
                model = orbit.model_double(obs, values, sig, exact_partials=(partials == 'exact'))
                trace = []
                o = fit.fit(model, x0, tol=tol, trace=trace)
                if 'covariance' not in o: lines.append(f"   {partials:11s} {start:4s}: {o['why']}"); continue
                ex = float(max(abs(mp.mpf(float(o['x'][i])) - ys[i]) / sg[i] for i in range(6)))
                ok = np.all(np.isfinite(o['sigmas']))
                es = float(max(abs(mp.mpf(float(o['sigmas'][i])) / sg[i] - 1) for i in range(6))) if ok else float('inf')
                ec = float(max(abs(mp.mpf(float(o['covariance'][i, j])) - C[i, j]) / (sg[i] * sg[j]) for i in range(6) for j in range(6))) if ok else float('inf')
                ek = float(abs(mp.mpf(o['condition']) / cond - 1))
                lines.append(f"   {partials:11s} {start:4s}: {o['why']:10s} points {o['iterations']:2d} evaluations {o['evaluations']:2d} partials {o['jacobians']:2d} last size {o['step']:.1e} | x {ex:.1e} sigma, sigmas {es:.1e}, covariance {ec:.1e}, condition {ek:.1e} | sizes {' '.join(f'{t[2]:.0e}' + ('' if t[1] == 0 else f'(λ{t[1]:.0e})') for t in trace[:14])}")
    lines.append(f"   {time.time() - t0:.0f} s")
    return '\n'.join(lines)

if __name__ == '__main__':
    pick = sys.argv[1:] 
    todo = [c for c in CASES if not pick or any(c[0].startswith(p) for p in pick)]
    with Pool(4) as pool:
        for text in pool.imap(run, todo): print(text, flush=True)

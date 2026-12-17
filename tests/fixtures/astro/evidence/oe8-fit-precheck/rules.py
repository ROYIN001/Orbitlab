import sys, numpy as np, mpmath as mp
from multiprocessing import Pool
import orbit, fit2, fit3, cases, nonlinear
mp.mp.dps = 30
ENG = {'A': lambda m, x, **k: fit3.fit(m, x, rule='A', **k), 'A2': lambda m, x, **k: fit3.fit(m, x, rule='A2', **k),
       'N': lambda m, x, **k: fit3.fit(m, x, rule='N', **k), 'N-6': lambda m, x, **k: fit3.fit(m, x, rule='N', lam0=1e-6, **k),
       'B': lambda m, x, **k: fit2.fit(m, x, slack=1e-3, **k)}
def one(case):
    label, name, kinds, span, step, which, noise, scale = case
    y, obs = cases.observations(name, kinds, span, step, which); m = len(obs)
    rng = np.random.default_rng(sum(map(ord, label)))
    sig = [cases.SIG[o[0]] * scale for o in obs]
    truth = orbit.computed(orbit.F, y, obs)
    values = [truth[i] + noise * sig[i] * rng.normal() for i in range(m)]
    model = orbit.model_double(obs, values, sig, exact_partials=False, h=[10.0, 10.0, 10.0, 1e-2, 1e-2, 1e-2])
    best = None; rows = []
    for start, (dr, dv) in cases.STARTS.items():
        for k in range(6):
            u = rng.normal(size=6); u[:3] *= dr / np.linalg.norm(u[:3]); u[3:] *= dv / np.linalg.norm(u[3:])
            x0 = np.array(y) + u; res = {}
            for e, f in ENG.items():
                o = f(model, x0, limit=60); res[e] = o
                if o['why'] in ('converged', 'rounding') and (best is None or o['cost'] < best['cost']): best = o
            rows.append((start, res))
    out = [f"## {label}: m = {m}"]; tally = {}
    for start in cases.STARTS:
        for e in ENG:
            got = [r[e] for s, r in rows if s == start]
            good = [o for o in got if o['why'] in ('converged', 'rounding', 'stalled') and abs(o['cost'] - best['cost']) <= 1e-4 * max(best['cost'], 1)]
            tally[(start, e)] = (len(good), sum(o['jacobians'] for o in got), sum(o['evaluations'] for o in got))
            out.append(f"   {start:4s} {e:3s}: {len(good)} of {len(got)} at the answer; partials {' '.join(str(o['jacobians']) for o in got)}; ends {' '.join(o['why'][:4] for o in got)}")
    return '\n'.join(out), tally
if __name__ == '__main__':
    print('# closed-form problems: points, partials, evaluations, end, cost')
    for label, f, x0 in nonlinear.PROBLEMS:
        print('##', label)
        for e, g in ENG.items():
            o = g(nonlinear.as_model(f), x0, limit=300)
            print(f"   {e:3s}: {o['why']:10s} points {o['iterations']:3d} partials {o['jacobians']:3d} evaluations {o['evaluations']:3d} cost {o['cost']:.8g} size {o['step']:.1e}")
    total = {}
    with Pool(4) as pool:
        for text, tally in pool.imap(one, cases.CASES):
            print(text, flush=True)
            for k, v in tally.items():
                t = total.setdefault(k, [0, 0, 0]); t[0] += v[0]; t[1] += v[1]; t[2] += v[2]
    print('# totals over the orbit problems: at the answer, partials, evaluations')
    for k, v in total.items(): print(f"   {k[0]:4s} {k[1]:3s}: {v[0]:3d} of {6 * len(cases.CASES)}, {v[1]:5d}, {v[2]:5d}")

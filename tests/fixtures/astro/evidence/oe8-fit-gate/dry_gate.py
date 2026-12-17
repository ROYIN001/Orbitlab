"""The gate's set through the measuring device (../e8fit/engine.py), with the gate's bounds: made before the module."""
import sys, json, numpy as np, mpmath as mp
sys.path.insert(0, '../oe8-fit-precheck')
import engine, nonlinear, orbit
mp.mp.dps = 50
G = json.load(open('e8-gate.json')); bad = 0; worst = {}
def note(k, v, where):
    if k not in worst or v > worst[k][0]: worst[k] = (v, where)
def judge(tag, o, p, B, where):
    global bad
    n = len(p['x']); x = np.array(p['x']); s = np.array(p['sigmas']); C = np.array(p['covariance']).reshape(n, n)
    got = dict(x=np.max(np.abs(o['x'] - x) / s), sigma=np.max(np.abs(o['sigmas'] / s - 1)), covariance=np.max(np.abs(o['covariance'] - C) / np.outer(s, s)),
               condition=abs(o['condition'] / p['condition'] - 1), cost=abs(o['cost'] - p['cost']) / max(p['cost'], 1.0), steps=o['points'])
    if o['why'] != 'converged': bad += 1; print('FAIL', tag, where, 'ended', o['why'])
    for k, b in B.items():
        note(f"{tag} {k}", got[k] / b if k != 'steps' else got[k], where)
        if not got[k] <= b: bad += 1; print('FAIL', tag, where, k, got[k], 'bound', b)
for i, p in enumerate(G['linear']):
    A = np.array(p['A']).reshape(p['m'], p['n']); b = np.array(p['b']); k = p['condition']
    o = engine.fit(lambda x, w: (b - A @ x, A if w else None), np.zeros(p['n']))
    judge('linear', o, p, dict(x=5e-7, sigma=1e-13 + 1e-15 * k, covariance=2e-13 + 2e-15 * k, condition=1e-13 + 1e-15 * k, cost=1e-7, steps=3), f"{i} n {p['n']} m {p['m']} condition {k:.2g}")
F7 = dict(x=1e-6, sigma=1e-4, covariance=2e-4, condition=1e-4, cost=1e-9, steps=12)
for i, p in enumerate(G['closed']):
    if p['kind'] == 'circle': f = nonlinear.circle(p['y'])
    else:
        def f(K, x, y=p['y']):
            r = []; J = []
            for q in range(15):
                u = q + 1; v = 15 - q; w = min(u, v); den = v * x[1] + w * x[2]
                r.append(K.num(y[q]) - (x[0] + u / den)); J.append([K.num(1), -u * v / den ** 2, -u * w / den ** 2])
            return r, J
    judge(p['kind'], engine.fit(nonlinear.as_model(f), p['start']), p, F7, str(i))
for p in (G['orbit'] if '--no-orbit' not in sys.argv else []):
    obs = [tuple(o) for o in p['obs']]
    o = engine.fit(orbit.model_double(obs, p['values'], p['sig']), np.array(p['start']))
    judge('orbit', o, p, dict(x=float(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else 1e-6, covariance=1e-8), p['label']); print('  ', p['label'], o['why'], 'steps', o['points'], 'partials', o['partials'], flush=True)
print('failures', bad)
for k, (v, where) in sorted(worst.items()): print(f"{k}: {v:.3g}{'' if k.endswith('steps') else ' of its bound'} ({where})")

"""Two breaks of the search itself, and the least cost of row F14's two cases."""
import numpy as np, engine, linear, nonlinear
P = {name: (f, x0) for name, f, x0 in nonlinear.PROBLEMS}
def show(label, o): print(f"{label}: {o['why']}, steps {o['points']}, partials {o['partials']}, size {o['size']:.2e}, cost {o['cost']:.12g}")
for name in ('Circle range, sigma 1 mm, noise 1 sigma', 'Circle range, sigma 1 micrometre, noise 1 sigma', 'Circle range, noise 1 sigma, start 1 km and 1e-4 rad off', 'Bard', 'Kowalik and Osborne', 'Osborne 1', 'Rosenbrock', 'Brown, badly scaled', 'Helical valley'):
    f, x0 = P[name]; m = nonlinear.as_model(f)
    ref = engine.fit(m, x0, points=120)
    for v in ('no small steps', 'damped test'):
        o = engine.fit(m, x0, points=120, variant=v)
        d = np.max(np.abs(o['x'] - ref['x']) / ref['sigmas'])
        show(f"{name} | {v}", o); print(f"   from the engine's answer {d:.1e} sigma (the engine: {ref['why']}, steps {ref['points']})")
rng = np.random.default_rng(11); A, b = linear.make(rng, 18, 6, 1e3, 4, 1, 1e6)
Z = np.delete(A, 3, axis=1); x = np.linalg.lstsq(Z, b, rcond=None)[0]; print('least cost without column 4:', f"{float((b - Z @ x) @ (b - Z @ x)):.12g}")
Zc = A.copy(); Zc[:, 3] = 0; o = engine.fit(lambda p, w: (b - Zc @ p, Zc if w else None), np.zeros(6)); show('zero column', o); print('   parameter 4:', repr(float(o['x'][3])), 'covariance all NaN', bool(np.all(np.isnan(o['covariance']))), 'condition', o['condition'])
E = A.copy(); E[:, 3] = E[:, 2]; o = engine.fit(lambda p, w: (b - E @ p, E if w else None), np.zeros(6)); show('equal columns', o); print('   the two parameters:', repr(float(o['x'][2])), repr(float(o['x'][3])), 'covariance all NaN', bool(np.all(np.isnan(o['covariance']))), 'condition', o['condition'])
E2 = np.delete(A, 3, axis=1); E2[:, 2] = A[:, 2]; x = np.linalg.lstsq(E2, b, rcond=None)[0]; print('least cost with the two as one:', f"{float((b - E2 @ x) @ (b - E2 @ x)):.12g}")

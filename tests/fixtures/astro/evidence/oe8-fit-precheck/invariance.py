"""A parameter in other units: the answer and the path of the engine."""
import numpy as np, engine, linear, nonlinear
rng = np.random.default_rng(5)
A, b = linear.make(rng, 18, 6, 1e3, 4, 1, 1e6)
base = engine.fit(lambda p, w: (b - A @ p, A if w else None), np.zeros(6))
for s in (1e-6, 1e6, 3.0):
    S = np.ones(6); S[2] = s
    o = engine.fit(lambda p, w: (b - (A / S) @ p, (A / S) if w else None), np.zeros(6))
    print(f"linear, unit {s:g}: x {np.max(np.abs(o['x'] / S - base['x']) / base['sigmas']):.1e} sigma, sigma {np.max(np.abs(o['sigmas'] / S / base['sigmas'] - 1)):.1e}, condition {abs(o['condition'] / base['condition'] - 1):.1e}, points {o['points']} against {base['points']}")
f = nonlinear.as_model(nonlinear.bard); base = engine.fit(f, [1.0, 1.0, 1.0])
for s in (1e-6, 1e6, 3.0):
    S = np.array([1.0, s, 1.0])
    def g(p, w, S=S):
        out = f(np.array(p) / S, w)
        return None if out is None else (out[0], out[1] / S if w else None)
    o = engine.fit(g, np.array([1.0, 1.0, 1.0]) * S)
    print(f"Bard, unit {s:g}: x {np.max(np.abs(o['x'] / S - base['x']) / base['sigmas']):.1e} sigma, sigma {np.max(np.abs(o['sigmas'] / S / base['sigmas'] - 1)):.1e}, points {o['points']} against {base['points']}, evaluations {o['evaluations']} against {base['evaluations']}")
# weights: every sigma doubled (residuals and partials halved): the same x, sigmas doubled, cost quartered
o = engine.fit(lambda p, w: ((b - A @ p) / 2, A / 2 if w else None), np.zeros(6)); base = engine.fit(lambda p, w: (b - A @ p, A if w else None), np.zeros(6))
print(f"every sigma doubled: x {np.max(np.abs(o['x'] - base['x']) / base['sigmas']):.1e}, sigma ratio less 2: {np.max(np.abs(o['sigmas'] / base['sigmas'] - 2)):.1e}, cost ratio less 1/4: {abs(o['cost'] / base['cost'] - 0.25):.1e}")
# counts on a plain linear problem
A, b = linear.make(rng, 18, 6, 1, 0, 1, 1)
seen = []
o = engine.fit(lambda p, w: (seen.append(w) or (b - A @ p, A if w else None)), np.zeros(6), on_point=lambda at: None)
print('plain linear: points', o['points'], 'evaluations', o['evaluations'], 'partials', o['partials'], 'asked', seen, o['why'])
o = engine.fit(lambda p, w: (b - A @ p, A if w else None), np.zeros(6), on_point=lambda at: False)
print('stopped at once:', o['why'], o['points'], o['evaluations'], np.allclose(o['x'], 0), np.all(np.isfinite(o['covariance'])))

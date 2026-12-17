"""Figures for the rows on options, refusals and a model that gives nothing at a point."""
import numpy as np, engine, linear, nonlinear
P = {name: (f, x0) for name, f, x0 in nonlinear.PROBLEMS}
def show(label, o): print(f"{label}: {o['why']}, steps {o['points']}, evaluations {o['evaluations']}, partials {o['partials']}, size {o['size']:.2e}, cost {o['cost']:.10g}, condition {o['condition']:.3e}, x {' '.join(f'{v:.6g}' for v in o['x'])}")
f, x0 = P['Meyer']; m = nonlinear.as_model(f)
show('Meyer, 30 steps', engine.fit(m, x0)); print('   cost at the start', float(m(x0, False)[0] @ m(x0, False)[0]))
f, x0 = P['Bard, 10 x the start']; show('Bard from 10', engine.fit(nonlinear.as_model(f), x0))
f, x0 = P['Bard']; m = nonlinear.as_model(f); full = engine.fit(m, x0)
for tol in (1e-2, 1e-4, 1e-6, 1e-9, 1e-12):
    o = engine.fit(m, x0, tol=tol); show(f'Bard, tolerance {tol:g}', o); print(f"   from the default answer: {np.max(np.abs(o['x'] - full['x']) / full['sigmas']):.1e} sigma")
show('Bard, 1 step', engine.fit(m, x0, points=1)); show('Bard, 3 steps', engine.fit(m, x0, points=3))
f, x0 = P['Powell singular']; show('Powell singular', engine.fit(nonlinear.as_model(f), x0)); show('Powell singular, 1e-12', engine.fit(nonlinear.as_model(f), x0, tol=1e-12, points=200))
for name in ('Rosenbrock', 'Osborne 1', 'Kowalik and Osborne', 'Helical valley', 'Brown, badly scaled'):
    f, x0 = P[name]; show(name + ', 120 steps', engine.fit(nonlinear.as_model(f), x0, points=120))
# a model that gives nothing at its second call, and one that gives no partials at its third
rng = np.random.default_rng(11); A, b = linear.make(rng, 18, 6, 1e3, 4, 1, 1e6)
ref = engine.fit(lambda p, w: (b - A @ p, A if w else None), np.zeros(6))
calls = []
def second(p, w):
    calls.append(w)
    return None if len(calls) == 2 else (b - A @ p, A if w else None)
o = engine.fit(second, np.zeros(6)); show('nothing at the second call', o); print('   asked', calls, f"from the plain answer {np.max(np.abs(o['x'] - ref['x']) / ref['sigmas']):.1e} sigma")
calls = []
def third(p, w):
    calls.append(w)
    return None if len(calls) == 3 else (b - A @ p, A if w else None)
o = engine.fit(third, np.zeros(6)); show('nothing at the third call (partials at an accepted point)', o); print('   asked', calls)
# few, and exactly as many as parameters
show('5 rows for 6', engine.fit(lambda p, w: (b[:5] - A[:5] @ p, A[:5] if w else None), np.zeros(6)))
show('6 rows for 6', engine.fit(lambda p, w: (b[:6] - A[:6] @ p, A[:6] if w else None), np.zeros(6)))
# a zero column, and two equal columns
Z = A.copy(); Z[:, 3] = 0; show('a zero column', engine.fit(lambda p, w: (b - Z @ p, Z if w else None), np.zeros(6)))
E = A.copy(); E[:, 3] = E[:, 2]; show('two equal columns', engine.fit(lambda p, w: (b - E @ p, E if w else None), np.zeros(6)))

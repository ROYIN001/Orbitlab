"""The circle range at sigmas of 1 mm down to 1 micrometre from four starts: where the search ends, as written and with the convergence test on the damped step."""
import numpy as np, engine, nonlinear
for sigma in (1e-3, 1e-4, 1e-5, 1e-6):
    for x0 in ([7.001e6, 0.3001, 0.0], [7.05e6, 0.31, 0.0], [7.0001e6, 0.30001, 20.0], [7.2e6, 0.33, 0.0]):
        m = nonlinear.as_model(nonlinear.circle(nonlinear.circle_values(1, 7, sigma=sigma), sigma=sigma))
        for v in (None, 'damped test'):
            tr = []
            o = engine.fit(m, x0, points=60, variant=v, trace=tr)
            print(f"sigma {sigma:g} start {x0} {v}: {o['why']}, steps {o['points']}, partials {o['partials']}, size {o['size']:.2e}", ' '.join(f"{t[2]:.0e}" + (f"(λ{t[1]:.0e})" if t[1] else '') for t in tr[-8:]))

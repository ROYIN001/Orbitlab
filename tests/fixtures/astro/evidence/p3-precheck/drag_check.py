"""Which is nearer the truth with drag on, the reference's matrix or differences of its own trajectories? Writes the
extrapolated differences for station G and transfer G (and D, as a control) for the prototype to be compared with."""
import json
import numpy as np
from ok import *
from stm_lib import central
out = {}
for name, a, e, inc, raan, argp, nu, days in ORBITS:
    if name not in WITH_DRAG: continue
    o = orbit(a, e, inc, raan, argp, nu); end = t0.shiftedBy(days * 86400.0); y0 = pv6(SpacecraftState(o))
    for lab in ('D', 'G'):
        forces = dict(levels(name))[lab]
        D1 = central(y0, forces, end, 2.0, 2e-3); D2 = central(y0, forces, end, 1.0, 1e-3)
        out[f'{name} {lab}'] = ((4 * D2 - D1) / 3).tolist()
        print(name, lab, 'two steps differ', np.abs(D2 - D1).max() / np.abs(D2).max(), flush=True)
(OUT / 'drag_check.json').write_text(json.dumps(out))

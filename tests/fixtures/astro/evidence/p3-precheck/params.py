"""Phase 3 pre-check: the reference's sensitivities of the state to the drag and radiation coefficients (the
parameter columns beside the state transition matrix), tried once, against differences of its own trajectories.
    python params.py [half-width of the difference, default 0.01]"""
import numpy as np
from ok import *

STEP = float(sys.argv[1]) if len(sys.argv) > 1 else 0.01      # the half-width of the difference in the coefficient

for name, a, e, inc, raan, argp, nu, days in ORBITS:
    if name not in ('station', 'transfer', 'gps'): continue
    o = orbit(a, e, inc, raan, argp, nu); end = t0.shiftedBy(days * 86400.0)
    for which in (('drag', 'G'), ('radiation', 'E')):
        if which[0] == 'drag' and name not in WITH_DRAG: continue
        def build(cd=CD, cr=CR, select=False):
            d = DragForce(SimpleExponentialAtmosphere(earth, 3.0e-12, 400e3, 60e3), IsotropicDrag(DRAG_AREA, cd))
            r = SolarRadiationPressure(sun, earth, IsotropicRadiationSingleCoefficient(SRP_AREA, cr))
            f = d if which[0] == 'drag' else r
            if select:
                for drv in f.getParametersDrivers():
                    if str(drv.getName()) in ('drag coefficient', 'reflection coefficient'): drv.setSelected(True)
            return [hf] + tb + [f], f
        forces, f = build(select=True)
        names = [str(d.getName()) for d in f.getParametersDrivers()]
        p = propagator(o, forces, 1e-9)
        h = p.setupMatricesComputation('stm', None, None)
        s = p.propagate(end)
        Jp = np.array(mat(h.getParametersJacobian(s)))[:, 0]
        col = lambda cd, cr: np.array(pv6(propagator(o, build(cd, cr)[0], 1e-9).propagate(end)))
        if which[0] == 'drag':
            D = (col(CD + STEP, CR) - col(CD - STEP, CR)) / (2 * STEP)
        else:
            D = (col(CD, CR + STEP) - col(CD, CR - STEP)) / (2 * STEP)
        print(f'{name} {which[0]} (drivers {names}): d(position)/d(coefficient) {np.linalg.norm(Jp[:3]):.4e} m per unit; against differences of its own runs (half-width {STEP}): '
              f'{np.linalg.norm(Jp[:3] - D[:3]) / np.linalg.norm(Jp[:3]):.1e} of it', flush=True)

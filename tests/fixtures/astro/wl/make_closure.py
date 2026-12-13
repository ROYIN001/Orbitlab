"""The orbit states of the force closure (plan S20-WL, Task 1, `astro-wl: the force closure`): ten states above 86 km,
at 200, 400 and 800 km above R_EARTH, each with the arguments of a point-mass force closure, for the case to evaluate
`pointMassAcceleration(earth, ...)` at the four RK4 stage times of one step from it. (The states below 86 km are the
vertical case's, recorded at the base commit in vertical-states.json.) Writes closure-states.json beside itself.

The states are made here, seeded: the position a seeded direction at the radius, the velocity the circular speed
(MU_EARTH of src/physics/constants.ts) along a seeded direction perpendicular to it; the flight clock t seeded in
[600, 20,000] s after the fleet's lift-off (jd0 2461299.0, 2026-09-15 12:00 UTC). The closure's arguments: half the
states coast (thrustAccel 0, mdot 0), half burn (thrustAccel 3 m/s^2 at their start mass, along a seeded unit vector,
mdot 2.5 kg/s from t0 = t - 1.25 s); mass0 8,000 kg, area 10 m^2; the drag law by cd0, undefined (the slender-body
curve) or 2.2 (a tumbling body), alternating; densityFactor undefined but for two states (1.1 and 0.9, a Monte Carlo
run's); the step 10 s.

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_closure.py
"""
import json, math, pathlib, sys
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
MU_EARTH = 3.986004418e14
R_EARTH = 6378137.0
rng = np.random.default_rng(20261209)

def unit(v):
    return v / np.linalg.norm(v)

states = []
for k, h in enumerate([200e3, 200e3, 200e3, 400e3, 400e3, 400e3, 400e3, 800e3, 800e3, 800e3]):
    rhat = unit(rng.normal(size=3))
    vdir = unit(np.cross(rhat, unit(rng.normal(size=3))))
    r = rhat * (R_EARTH + h)
    v = vdir * math.sqrt(MU_EARTH / (R_EARTH + h))
    t = float(rng.uniform(600.0, 20000.0))
    burning = k % 2 == 1
    states.append({
        'height': h, 'jd0': 2461299.0, 't': t, 'dt': 10.0,
        'r': [float(x) for x in r], 'v': [float(x) for x in v],
        'force': {'thrustAccel': 3.0 if burning else 0.0, 'dir': [float(x) for x in unit(rng.normal(size=3))], 'mass0': 8000.0,
                  'mdot': 2.5 if burning else 0.0, 't0': t - 1.25 if burning else t, 'area': 10.0,
                  'cd0': None if k % 2 == 0 else 2.2, 'densityFactor': {3: 1.1, 8: 0.9}.get(k)},
    })

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

out = {
    'generator': 'tests/fixtures/astro/wl/make_closure.py',
    'libraries': 'numpy %s (default_rng, PCG64); Python %s' % (np.__version__, '.'.join(map(str, sys.version_info[:3]))),
    'seed': 20261209,
    'note': 'per state: height above R_EARTH (m), jd0, flight clock t (s), RK4 step dt (s), r and v in the flight\'s inertial frame (TEME of date), m and m/s, and the closure\'s arguments (null: undefined)',
    'states': states,
}
(HERE / 'closure-states.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('closure-states.json: %d states' % len(states))

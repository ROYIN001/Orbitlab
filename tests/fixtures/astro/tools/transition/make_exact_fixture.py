"""OE-7 Task 1 (S20-3B-OE7 section 6): the exact linearization of two-body motion, in many digits.

Python 3 and the pinned mpmath, outside CI. Nothing here runs the application or its propagator, and nothing
here is a transition matrix by a formula: each column is the difference of two exact Kepler steps.

For the field of degree 0 the true transition matrix of a flown arc is the derivative of Kepler's motion with
respect to the start state. At 60 digits, column j is

    (the state after the j-th component is displaced by +d, less the state after -d) / 2d

with d = 1e-22 m for a position component and 1e-25 m/s for a velocity component. The step itself is exact: the
Lagrange coefficients in the change of eccentric anomaly, with Kepler's equation solved by Newton's method to
the working precision. The error of the difference is of the order of (d / r)^2, below 1e-55; that of the step,
the working precision.

The start states are PF-16's six orbits at level A's own start, read from the stored trajectories
(tests/fixtures/astro/trajectories/orekit-<name>.json, levels.A.states[0]) with their epochs. The cases:
for each orbit, arcs of 60 s, 600 s, 5,400 s and 21,600 s asked at their end, and the orbit's whole span asked every
6 h to its end (some of those instants fall at perigee on `transfer` and `molniya`); `station`'s whole span is asked
at 0 as well; and `station`'s whole span once more, at its four 6 h instants, with theta = 3e-4. Each case also stores the displacement the task's rule gives for it, coded here from the
task's text in Python floats (see `phase_displacement`).

    python make_exact_fixture.py            writes exact-transition.json beside this file
"""
import json
import math
import sys
from pathlib import Path

import mpmath as mp

NAME = 'make_exact_fixture.py'
VERSION = 1
HERE = Path(__file__).resolve().parent
TRAJECTORIES = HERE.parents[1] / 'trajectories'
ORBITS = ('station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya')
GM_TEXT = '398600441500000'      # m^3/s^2, the field's (EGM2008), as the task's text gives it
GM = float(GM_TEXT)
DIGITS = 60
D_POSITION_TEXT, D_VELOCITY_TEXT = '1e-22', '1e-25'    # m, m/s
SHORT_ARCS = (60.0, 600.0, 5400.0, 21600.0)
SIX_HOURS = 21600.0
THETA_DEFAULT, THETA_T12 = 1e-3, 3e-4

mp.mp.dps = DIGITS


def phase_displacement(r0, v0, span, theta):
    """The task's rule, in Python floats: the displacement that moves the phase by theta at the end of the arc,
    no larger than 1e-4 of the radius and of the speed."""
    R = math.sqrt(r0[0] * r0[0] + r0[1] * r0[1] + r0[2] * r0[2])
    V = math.sqrt(v0[0] * v0[0] + v0[1] * v0[1] + v0[2] * v0[2])
    a = 1 / (2 / R - V * V / GM)
    n = math.sqrt(GM / a ** 3)
    if span == 0:
        return 1e-4 * R, 1e-4 * V
    dr = min(theta * R * R / (3 * n * span * a), 1e-4 * R)
    dv = min(theta * GM / (3 * n * span * a * V), 1e-4 * V)
    return dr, dv


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def kepler_step(y, t, mu):
    """The state t seconds after the state y = [x, y, z, vx, vy, vz] on an ellipse, exactly (to the working
    precision). x is the change of eccentric anomaly; Kepler's equation in it is
    x + u (1 - cos x) - w sin x = n t, with u = r.v / sqrt(mu a) and w = 1 - r / a."""
    r, v = y[:3], y[3:]
    r0 = mp.sqrt(dot(r, r))
    a = 1 / (2 / r0 - dot(v, v) / mu)
    if not a > 0:
        raise ValueError('not an ellipse')
    n = mp.sqrt(mu / a ** 3)
    u, w = dot(r, v) / mp.sqrt(mu * a), 1 - r0 / a
    m = n * t
    x = m
    for _ in range(200):
        f = x + u * (1 - mp.cos(x)) - w * mp.sin(x) - m
        step = f / (1 + u * mp.sin(x) - w * mp.cos(x))
        x -= step
        if abs(step) < mp.mpf(10) ** (-(DIGITS - 5)) * (1 + abs(x)):
            break
    else:
        raise ArithmeticError('Kepler\'s equation did not converge')
    residual = x + u * (1 - mp.cos(x)) - w * mp.sin(x) - m
    assert abs(residual) < mp.mpf(10) ** (-(DIGITS - 8)) * (1 + abs(m)), 'Kepler\'s equation: residual too large'
    f = 1 - a / r0 * (1 - mp.cos(x))
    g = t - (x - mp.sin(x)) / n
    pos = [f * r[i] + g * v[i] for i in range(3)]
    r1 = mp.sqrt(dot(pos, pos))
    fd = -mp.sqrt(mu * a) * mp.sin(x) / (r0 * r1)
    gd = 1 - a / r1 * (1 - mp.cos(x))
    return pos + [fd * r[i] + gd * v[i] for i in range(3)]


def exact_matrix(y0, t, mu):
    """Row-major, 36 numbers: d(state at t) / d(state at 0), by central differences of the exact step."""
    cols = []
    for j in range(6):
        d = mp.mpf(D_POSITION_TEXT if j < 3 else D_VELOCITY_TEXT)
        up, down = list(y0), list(y0)
        up[j] += d
        down[j] -= d
        a, b = kepler_step(up, t, mu), kepler_step(down, t, mu)
        cols.append([(a[i] - b[i]) / (2 * d) for i in range(6)])
    return [cols[j][i] for i in range(6) for j in range(6)]


IDENTITY = [1.0 if i == j else 0.0 for i in range(6) for j in range(6)]


def checks(y0, t, mu, matrix):
    """Two things the true matrix meets, which the differences do not use: the determinant is 1, and the matrix
    carries the start's velocity-and-acceleration vector to the end's (the flow along the orbit itself)."""
    M = mp.matrix(6, 6)
    for i in range(6):
        for j in range(6):
            M[i, j] = matrix[6 * i + j]
    det = abs(mp.det(M) - 1)

    def flow(y):
        r3 = mp.sqrt(dot(y[:3], y[:3])) ** 3
        return list(y[3:]) + [-mu * y[i] / r3 for i in range(3)]

    f0, f1 = flow(y0), flow(kepler_step(y0, t, mu))
    carried = [sum(M[i, j] * f0[j] for j in range(6)) for i in range(6)]
    along = max(abs(carried[i] - f1[i]) / (abs(f1[i]) + mp.mpf('1e-30')) for i in range(6))
    return det, along


def number(x):
    """17 significant digits of the nearest double."""
    return '%.17g' % float(x)


def write(obj):
    """The fixture's own writer: no spaces, every number with 17 significant digits."""
    if isinstance(obj, dict):
        return '{' + ','.join(json.dumps(k) + ':' + write(v) for k, v in obj.items()) + '}'
    if isinstance(obj, (list, tuple)):
        return '[' + ','.join(write(v) for v in obj) + ']'
    if isinstance(obj, bool) or obj is None or isinstance(obj, str):
        return json.dumps(obj)
    if isinstance(obj, int):
        return str(obj)
    return number(obj)


def main():
    mu = mp.mpf(GM_TEXT)
    cases, worst_det, worst_along = [], mp.mpf(0), mp.mpf(0)
    for name in ORBITS:
        t = json.loads((TRAJECTORIES / f'orekit-{name}.json').read_text())
        assert t['name'] == name and t['frame'].startswith('GCRF'), f'{name}: not the trajectory expected'
        y0 = t['levels']['A']['states'][0]
        epoch = t['epoch']['utcJd']
        span = t['spanDays'] * 86400.0
        assert span % SIX_HOURS == 0
        whole = [SIX_HOURS * k for k in range(1, int(span // SIX_HOURS) + 1)]
        arcs = [([s], THETA_DEFAULT) for s in SHORT_ARCS]
        arcs.append((([0.0] if name == 'station' else []) + whole, THETA_DEFAULT))
        if name == 'station':
            arcs.append((whole, THETA_T12))
        y0m = [mp.mpf(x) for x in y0]
        for times, theta in arcs:
            dr, dv = phase_displacement(y0[:3], y0[3:], times[-1], theta)
            matrices = []
            for tt in times:
                if tt == 0:
                    matrices.append(IDENTITY)
                    continue
                m = exact_matrix(y0m, mp.mpf(tt), mu)
                det, along = checks(y0m, mp.mpf(tt), mu, m)
                worst_det, worst_along = max(worst_det, det), max(worst_along, along)
                matrices.append(m)
            cases.append({'orbit': name, 'level': 'A', 'epoch': {'a': epoch['a'], 'b': epoch['b']},
                          'r0': y0[:3], 'v0': y0[3:], 'times': times, 'theta': theta, 'dr': dr, 'dv': dv,
                          'matrices': matrices})
            print(f'{name:16s} times {times} theta {theta:g}: dr {dr:.6g} m, dv {dv:.6g} m/s', file=sys.stderr)
    assert worst_det < mp.mpf('1e-25') and worst_along < mp.mpf('1e-25'), (worst_det, worst_along)
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the exact linearization of two-body motion: central differences of an exact Kepler step in many digits',
        'tools': {'python': sys.version.split()[0], 'mpmath': mp.__version__},
        'digits': DIGITS,
        'constants': {'gm': GM, 'positionDisplacement': float(D_POSITION_TEXT), 'velocityDisplacement': float(D_VELOCITY_TEXT)},
        'startStates': 'tests/fixtures/astro/trajectories/orekit-<orbit>.json, levels.A.states[0], GCRF, m and m/s',
        'layout': 'matrices: one array of 36 per entry of times, row-major, d(x y z vx vy vz at the time) / d(x y z vx vy vz at 0)',
        'selfChecks': {'determinantLessOne': float(worst_det), 'flowCarried': float(worst_along)},
        'counts': {'cases': len(cases), 'matrices': sum(len(c['matrices']) for c in cases)},
    }
    assert meta['counts'] == {'cases': 31, 'matrices': 77}, meta['counts']
    (HERE / 'exact-transition.json').write_text(write({'meta': meta, 'cases': cases}) + '\n')
    print(f"wrote {meta['counts']}; determinant - 1 at most {float(worst_det):.1e}, the flow carried to {float(worst_along):.1e}", file=sys.stderr)


if __name__ == '__main__':
    main()

"""OE-7 Task 1 (S20-3B-OE7 section 6): the reference tool's own state transition matrix on PF-16's orbits.

Run in the reference environment, outside CI: Python with tests/fixtures/astro/trajectories/requirements-orekit.txt
(Orekit 13.1.9 through orekit_jpype), Java 21 and the orekit-data archive at the commit PF-16 pins. The set-up is
the Phase 3 pre-check's ok.py (tests/fixtures/astro/evidence/p3-precheck/), which sets the reference tool up as
PF-16's generator does: the same data set, field, frames, bodies, spacecraft and levels of force model. This file
is that pre-check's stm.py and the reference pre-check's ref.py made into a fixture writer. Nothing here runs the
application or its propagator.

Each case starts from PF-16's stored start state of its level (tests/fixtures/astro/trajectories/orekit-<name>.json,
levels.<level>.states[0], GCRF), not from elements, at the stored epoch. The matrix is the one the reference tool's
numerical propagator integrates beside the state (its variational equations, `setupMatricesComputation`), with the
position tolerance 1e-9 m of the pre-check, read every 6 h to the end of the span. Levels A, B, C and D on the six
orbits and level G on `station` and `transfer`: 26 cases, 204 matrices. Each case also stores the displacement
the task's rule gives for it, coded here from the task's text in Python floats (see `phase_displacement`).

    P3_DATA=<orekit-data archive> P3_OUT=<a scratch folder outside the repository> python make_orekit_fixture.py

writes orekit-transition.json beside this file. Two measures of the reference's own accuracy are printed and stored
in `meta.selfChecks`: the same matrix at a coarser tolerance (1e-7 m), and, for the levels without drag, the
symplectic condition the true matrix meets.
"""
import json
import math
import platform
import sys
from importlib import metadata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'evidence' / 'p3-precheck'))
from ok import *          # noqa: E402,F401  (starts the Java machine; needs P3_DATA and P3_OUT)
import numpy as np        # noqa: E402

NAME = 'make_orekit_fixture.py'
VERSION = 1
TRAJECTORIES = HERE.parents[1] / 'trajectories'
LEVELS = ('A', 'B', 'C', 'D', 'G')
SIX_HOURS = 21600.0
THETA = 1e-3
TOLERANCE, COARSE = 1e-9, 1e-7      # m, the position tolerance the integrator's tolerances are made from
J = np.block([[np.zeros((3, 3)), np.eye(3)], [-np.eye(3), np.zeros((3, 3))]])
BLOCKS = ((0, 0), (0, 3), (3, 0), (3, 3))


def phase_displacement(r0, v0, span, theta):
    """The task's rule, in Python floats: the displacement that moves the phase by theta at the end of the arc,
    no larger than 1e-4 of the radius and of the speed. GM is the field's whatever the level."""
    R = math.sqrt(r0[0] * r0[0] + r0[1] * r0[1] + r0[2] * r0[2])
    V = math.sqrt(v0[0] * v0[0] + v0[1] * v0[1] + v0[2] * v0[2])
    a = 1 / (2 / R - V * V / GM_FIELD)
    n = math.sqrt(GM_FIELD / a ** 3)
    if span == 0:
        return 1e-4 * R, 1e-4 * V
    dr = min(theta * R * R / (3 * n * span * a), 1e-4 * R)
    dv = min(theta * GM_FIELD / (3 * n * span * a * V), 1e-4 * V)
    return dr, dv


def matrices_of(y0, forces, tolerance, times):
    """The reference's transition matrix at each of `times` (s after the start), from the start state y0 (GCRF)."""
    p = propagator(cart(y0), forces, tolerance)
    h = p.setupMatricesComputation('stm', None, None)
    out = []
    for t in times:
        s = p.propagate(t0.shiftedBy(float(t)))
        out.append(np.array(mat(h.getStateTransitionMatrix(s))))
    return out


def form_b(M, ref):
    """The task's measure: per 3 x 3 block the largest difference over the largest entry of the reference's block."""
    return max(np.abs(M[a:a + 3, b:b + 3] - ref[a:a + 3, b:b + 3]).max() / np.abs(ref[a:a + 3, b:b + 3]).max() for a, b in BLOCKS)


def symplectic(P):
    """The residual of P^T J P = J over the size of the products that make it."""
    scale = np.abs(P[:3, :3]).max() * np.abs(P[3:, 3:]).max() + np.abs(P[:3, 3:]).max() * np.abs(P[3:, :3]).max()
    return float(np.abs(P.T @ J @ P - J).max() / scale)


def number(x):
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
    cases, checks = [], {}
    for name, *_elements, days in ORBITS:
        t = json.loads((TRAJECTORIES / f'orekit-{name}.json').read_text())
        assert t['name'] == name and t['frame'].startswith('GCRF') and t['spanDays'] == days, f'{name}: not the trajectory expected'
        assert t['epoch']['utc'] == '2024-03-20T12:00:00Z' and t['gm'] == GM_FIELD, f'{name}: not the epoch or GM of ok.py'
        assert t['data']['commit'] == COMMIT, f'{name}: another data set'
        span = days * 86400.0
        assert span % SIX_HOURS == 0
        times = [SIX_HOURS * k for k in range(1, int(span // SIX_HOURS) + 1)]
        forces_of = dict(levels(name))
        for level in LEVELS:
            if level not in t['levels'] or level not in forces_of:
                continue
            y0 = t['levels'][level]['states'][0]
            fine = matrices_of(y0, forces_of[level], TOLERANCE, times)
            coarse = matrices_of(y0, forces_of[level], COARSE, times)
            dr, dv = phase_displacement(y0[:3], y0[3:], times[-1], THETA)
            row = {'fineVsCoarse': max(form_b(c, f) for c, f in zip(coarse, fine))}
            if level != 'G':
                row['symplectic'] = max(symplectic(f) for f in fine)
            checks[f'{name} {level}'] = row
            cases.append({'orbit': name, 'level': level, 'epoch': {'a': t['epoch']['utcJd']['a'], 'b': t['epoch']['utcJd']['b']},
                          'r0': y0[:3], 'v0': y0[3:], 'times': times, 'theta': THETA, 'dr': dr, 'dv': dv,
                          'matrices': [[float(x) for x in f.reshape(36)] for f in fine]})
            print(f"{name:16s} {level}: {len(times)} instants, dr {dr:.6g} m, dv {dv:.6g} m/s, the coarser tolerance within {row['fineVsCoarse']:.1e}"
                  + (f", symplectic residual {row['symplectic']:.1e}" if 'symplectic' in row else ''), file=sys.stderr, flush=True)
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the state transition matrix of the reference tool\'s numerical propagator (variational equations), GCRF',
        'tools': {'python': platform.python_version(), 'orekit_jpype': metadata.version('orekit_jpype'), 'jpype1': metadata.version('jpype1'),
                  'numpy': metadata.version('numpy'), 'java': str(jpype.java.lang.System.getProperty('java.version'))},
        'data': {'repository': 'https://gitlab.orekit.org/orekit/orekit-data', 'commit': COMMIT},
        'constants': {'gm': GM_FIELD, 'field': 'EGM2008 to degree and order 20 (tests/fixtures/astro/gravity/EGM2008-to-20.gfc); degree 2, order 0 at level B',
                      'mass': MASS, 'dragArea': DRAG_AREA, 'cd': CD,
                      'integrator': 'Dormand-Prince 8(5,3), steps 1e-3 to 300 s', 'positionTolerance': TOLERANCE},
        'startStates': 'tests/fixtures/astro/trajectories/orekit-<orbit>.json, levels.<level>.states[0], GCRF, m and m/s',
        'layout': 'matrices: one array of 36 per entry of times, row-major, d(x y z vx vy vz at the time) / d(x y z vx vy vz at 0)',
        'selfChecks': {'what': 'fineVsCoarse: the same matrices at a position tolerance of 1e-7 m, in the task\'s measure; symplectic: the residual of P^T J P = J over the size of its products (levels without drag)',
                       'cases': checks},
        'counts': {'cases': len(cases), 'matrices': sum(len(c['matrices']) for c in cases)},
    }
    assert meta['counts'] == {'cases': 26, 'matrices': 204}, meta['counts']
    (HERE / 'orekit-transition.json').write_text(write({'meta': meta, 'cases': cases}) + '\n')
    print(f"wrote {meta['counts']}", file=sys.stderr)


if __name__ == '__main__':
    main()

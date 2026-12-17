"""OE-7 Task 2 (S20-3B-OE7 section 7): the task's arithmetic in many digits.

Python 3 and the pinned mpmath, outside CI. It reads orekit-covariance.json beside it (the reference tool's
states, transition matrices and the three first covariances, as stored doubles) and needs no reference tool.
Nothing here runs the application or its module, and no number here was computed by them.

At 50 digits, from the task's text:

    the axes of a state    r^ along the radius, w^ along r x v, s^ = w^ x r^; A has the rows r^, s^, w^
    J(state)               two copies of A on the diagonal (position and velocity turned alike: axes held)
    Psi                    J(to) Phi J(from)^T when the first covariance is given in the axes of `from`,
                           J(to) Phi when it is given in the frame of Phi
    the carried covariance Psi P0 Psi^T, and the square roots of its diagonal
    the curved figures     sigma_V^2, s, c_i, q_r, q_s, q_w, the three sigmas, `inward` and `size` as the text
                           writes them, with R, V, u and g of the state

What it writes (exact-covariance.json):
    arcs       the 14 arcs and 108 instants of the first fixture: three covariances and their sigmas each
    deficient  `station` D and `transfer` D, every instant, four first covariances in the axes that have no
               spread in some direction: the six sigmas of each (48 results)
    curve      for each instant the covariance stored HERE for the second first covariance ("full, in the
               axes": the 21 doubles this file stores under arcs, mirrored), every entry times `scale` in
               doubles, for scale 1, 900 and 1e6: the curved figures (324 entries)
    special    the identity, and a "covariance" whose carried radial variance is negative

    python make_exact_fixture.py            writes exact-covariance.json beside this file

Self-checks, stored in meta; the file is not written when one fails: the same product in Python floats with Psi
formed first, within 1e-12 of the 50 digits in every sigma; and |c_r + g s / 2| at least 1e-3 of `inwardScale`
in every curve entry.
"""
import json
import math
import sys
from pathlib import Path

import mpmath as mp

NAME = 'make_exact_fixture.py'
VERSION = 1
HERE = Path(__file__).resolve().parent
DIGITS = 50
GM_EARTH_TEXT, GM_OTHER_TEXT = '398600441500000', '4902800000000'      # m^3/s^2: the field's, and another body's
SCALES = ((1.0, GM_EARTH_TEXT), (900.0, GM_EARTH_TEXT), (1e6, GM_OTHER_TEXT))
DEFICIENT_ARCS = (('station', 'D'), ('transfer', 'D'))
DEFICIENT = (('radial only', [100.0, 0.0, 0.0, 0.0, 0.0, 0.0]),
             ('along-track only', [0.0, 200.0, 0.0, 0.0, 0.0, 0.0]),
             ('cross-track only', [0.0, 0.0, 30.0, 0.0, 0.0, 0.03]),
             ('in the plane', [50.0, 200.0, 0.0, 0.05, 0.02, 0.0]))
FLOATS_BOUND = 1e-12
INWARD_FLOOR = 1e-3

mp.mp.dps = DIGITS


# ---- the arithmetic, on any number type (mpmath numbers below; Python floats in the self-check) ----

def axes(state, sqrt=mp.sqrt):
    """The rows r^, s^, w^ of A, from a state [x, y, z, vx, vy, vz]."""
    r, v = state[:3], state[3:]
    h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]
    rn = sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2])
    hn = sqrt(h[0] * h[0] + h[1] * h[1] + h[2] * h[2])
    rh = [x / rn for x in r]
    wh = [x / hn for x in h]
    sh = [wh[1] * rh[2] - wh[2] * rh[1], wh[2] * rh[0] - wh[0] * rh[2], wh[0] * rh[1] - wh[1] * rh[0]]
    return [rh, sh, wh]


def square(flat):
    return [list(flat[6 * i:6 * i + 6]) for i in range(6)]


def turn_rows(A, M):
    """J M: each 3-row half of M turned by A."""
    return [[sum(A[i % 3][k] * M[3 * (i // 3) + k][j] for k in range(3)) for j in range(6)] for i in range(6)]


def turn_columns(M, A):
    """M J^T: each 3-column half of M turned by A."""
    return [[sum(M[i][3 * (j // 3) + k] * A[j % 3][k] for k in range(3)) for j in range(6)] for i in range(6)]


def psi_of(phi, to, frm=None, sqrt=mp.sqrt):
    out = turn_rows(axes(to, sqrt), phi)
    return out if frm is None else turn_columns(out, axes(frm, sqrt))


def carry(p0, phi, to, frm=None, sqrt=mp.sqrt):
    """Psi P0 Psi^T: 6 x 6, rows of numbers. `p0` and `phi` are 6 x 6 rows; `to` and `frm` are six numbers."""
    psi = psi_of(phi, to, frm, sqrt)
    half = [[sum(psi[i][k] * p0[k][j] for k in range(6)) for j in range(6)] for i in range(6)]
    return [[sum(half[i][k] * psi[j][k] for k in range(6)) for j in range(6)] for i in range(6)]


def sigmas_of(C, sqrt=mp.sqrt):
    """The square roots of the diagonal; None where an entry is negative."""
    return [sqrt(C[i][i]) if C[i][i] >= 0 else None for i in range(6)]


def curve_of(C, at, gm):
    """The task's second-order figures of a covariance C (6 x 6, in the axes of `at`)."""
    r, v = at[:3], at[3:]
    R = mp.sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2])
    V = mp.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]
    u = [(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) / (R * V), mp.sqrt(h[0] * h[0] + h[1] * h[1] + h[2] * h[2]) / (R * V), mp.mpf(0)]
    g = gm / (R * R)
    var_v = sum(u[i] * C[i][j] * u[j] for i in range(3) for j in range(3))
    s = var_v / (V * V)
    c = [sum(C[3 + i][j] * u[j] for j in range(3)) / V for i in range(3)]
    q = [C[3][3] * s + c[0] * c[0] + 2 * g * c[0] * s + g * g * s * s / 2,
         C[4][4] * s + c[1] * c[1],
         C[5][5] * s + c[2] * c[2]]
    return {'sigmas': [mp.sqrt(C[i][i] + q[i]) for i in range(3)],
            'inward': -(c[0] + g * s / 2),
            'inwardScale': abs(c[0]) + g * s / 2,
            'size': mp.sqrt(var_v) / R}


# ---- the measures ----

BLOCKS = ((0, 0), (0, 3), (3, 0), (3, 3))


def sigma_measure(got, ref):
    """The largest |got / ref - 1| over the six sigmas (`ref` in many digits)."""
    return max(abs(mp.mpf(a) / b - 1) for a, b in zip(got, ref))


def block_measure(C, ref):
    """Task 1's form B on a 6 x 6: per 3 x 3 block the largest difference over the block's largest entry."""
    return max(max(abs(mp.mpf(C[a + i][b + j]) - ref[a + i][b + j]) for i in range(3) for j in range(3))
               / max(abs(ref[a + i][b + j]) for i in range(3) for j in range(3)) for a, b in BLOCKS)


# ---- storage ----

def upper(C):
    return [C[i][j] for i in range(6) for j in range(i, 6)]


def mirrored(tri):
    """The 6 x 6 of 21 stored numbers (upper triangle, row-major)."""
    M = [[None] * 6 for _ in range(6)]
    k = 0
    for i in range(6):
        for j in range(i, 6):
            M[i][j] = M[j][i] = tri[k]
            k += 1
    return M


def outer(x):
    return [[a * b for b in x] for a in x]


def exact(x):
    """Stored doubles as they are, in the working precision."""
    if isinstance(x, (list, tuple)):
        return [exact(v) for v in x]
    return mp.mpf(x)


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
    first = json.loads((HERE / 'orekit-covariance.json').read_text())
    firsts = first['firstCovariances']
    assert [(f['name'], f['given']) for f in firsts] == [('typed, in the axes', 'axes'), ('full, in the axes', 'axes'), ('full, in the frame', 'frame')]
    worst_floats, where_floats = 0.0, ''
    arcs, by_key = [], {}
    for arc in first['arcs']:
        frm = exact(arc['from'])
        instants = []
        for inst in arc['instants']:
            to, phi = exact(inst['to']), square(exact(inst['phi']))
            covs, sigs = [], []
            for f in firsts:
                p0 = mirrored(exact(f['p0']))
                given_from = frm if f['given'] == 'axes' else None
                C = carry(p0, phi, to, given_from)
                sg = sigmas_of(C)
                assert all(x is not None for x in sg)
                # the same product in Python floats, Psi formed first
                Cf = carry(mirrored(f['p0']), square(inst['phi']), inst['to'], arc['from'] if f['given'] == 'axes' else None, math.sqrt)
                m = float(sigma_measure([math.sqrt(Cf[i][i]) for i in range(6)], sg))
                if m > worst_floats:
                    worst_floats, where_floats = m, f"{arc['orbit']} {arc['level']} {inst['time']:g} s, {f['name']}"
                covs.append(upper(C))
                sigs.append(sg)
            instants.append({'time': inst['time'], 'covariance': covs, 'sigmas': sigs})
            by_key[(arc['orbit'], arc['level'], inst['time'])] = (inst, [[float(x) for x in c] for c in covs])
        arcs.append({'orbit': arc['orbit'], 'level': arc['level'], 'instants': instants})
    assert [(a['orbit'], a['level'], [i['time'] for i in a['instants']]) for a in arcs] == \
           [(a['orbit'], a['level'], [i['time'] for i in a['instants']]) for a in first['arcs']], 'the arcs are not the first file\'s'

    # U12: first covariances with no spread in some direction
    deficient_firsts = [{'name': name, 'given': 'axes', 'p0': upper(outer(x))} for name, x in DEFICIENT]
    deficient_arcs = []
    for orbit, level in DEFICIENT_ARCS:
        arc = next(a for a in first['arcs'] if (a['orbit'], a['level']) == (orbit, level))
        frm = exact(arc['from'])
        instants = []
        for inst in arc['instants']:
            to, phi = exact(inst['to']), square(exact(inst['phi']))
            sigs = []
            for f in deficient_firsts:
                sg = sigmas_of(carry(mirrored(exact(f['p0'])), phi, to, frm))
                assert all(x is not None for x in sg)
                sigs.append(sg)
            instants.append({'time': inst['time'], 'sigmas': sigs})
        deficient_arcs.append({'orbit': orbit, 'level': level, 'instants': instants})

    # U4: the curved figures of the stored covariance of "full, in the axes", scaled in doubles
    curve, least_inward, where_inward = [], None, ''
    for (orbit, level, time), (inst, stored) in by_key.items():
        for scale, gm_text in SCALES:
            C = mirrored([mp.mpf(x * scale) for x in stored[1]])
            got = curve_of(C, exact(inst['to']), mp.mpf(gm_text))
            ratio = float(abs(got['inward']) / got['inwardScale'])
            if least_inward is None or ratio < least_inward:
                least_inward, where_inward = ratio, f'{orbit} {level} {time:g} s, scale {scale:g}'
            curve.append({'orbit': orbit, 'level': level, 'time': time, 'scale': scale, 'gm': float(gm_text),
                          'sigmas': got['sigmas'], 'inward': got['inward'], 'inwardScale': got['inwardScale'], 'size': got['size']})

    # U5 and U7
    station = next(a for a in first['arcs'] if (a['orbit'], a['level']) == ('station', 'A'))['from']
    identity = [1.0 if i == j else 0.0 for i in range(6) for j in range(6)]
    full_axes = firsts[1]['p0']
    drift = [1.0 if i == j else (100.0 if j == i + 3 else 0.0) for i in range(6) for j in range(6)]
    not_one = [[0.0] * 6 for _ in range(6)]
    for i, x in enumerate((100.0, 200.0, 50.0, 1.0, 0.5, 0.2)):
        not_one[i][i] = x * x
    not_one[0][3] = not_one[3][0] = -150.0
    special = []
    for name, phi, p0 in (('the identity', identity, full_axes), ('the covariance that is not one', drift, upper(not_one))):
        C = carry(mirrored(exact(p0)), square(exact(phi)), exact(station), exact(station))
        special.append({'name': name, 'from': station, 'to': station, 'phi': phi, 'p0': p0, 'given': 'axes',
                        'covariance': upper(C), 'sigmas': sigmas_of(C)})
    assert all(x is not None for x in special[0]['sigmas'])
    assert special[1]['sigmas'][0] is None and all(x is not None for x in special[1]['sigmas'][1:])
    assert abs(special[1]['covariance'][0] + 10000) < mp.mpf('1e-30'), 'the radial variance of the second special case is not -10,000 m^2'

    counts = {'arcs': len(arcs), 'instants': sum(len(a['instants']) for a in arcs),
              'covariances': sum(len(i['covariance']) for a in arcs for i in a['instants']),
              'deficient': sum(len(i['sigmas']) for a in deficient_arcs for i in a['instants']),
              'curve': len(curve), 'special': len(special)}
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the task\'s arithmetic at 50 digits on the doubles orekit-covariance.json stores: the carried covariance in the axes of `to`, axes held, its sigmas, and the curved figures',
        'tools': {'python': sys.version.split()[0], 'mpmath': mp.__version__},
        'digits': DIGITS,
        'inputs': {'file': 'orekit-covariance.json', 'generator': first['meta']['generator'], 'version': first['meta']['version']},
        'constants': {'gmEarth': float(GM_EARTH_TEXT), 'gmOther': float(GM_OTHER_TEXT), 'scales': [s for s, _ in SCALES]},
        'layout': {'covariance': 'the 21 numbers of the upper triangle, row-major; rows and columns position r, s, w then velocity r, s, w',
                   'arcs': 'covariance and sigmas: one entry per first covariance of orekit-covariance.json, in its order',
                   'deficient': 'sigmas: one array of six per entry of deficient.firstCovariances, in its order; `from` is the arc\'s in orekit-covariance.json',
                   'curve': 'the covariance is this file\'s arcs[..].instants[..].covariance[1] (the stored doubles, mirrored), every entry times `scale` in doubles; `at` is the instant\'s `to` in orekit-covariance.json',
                   'special': 'p0 an upper triangle; phi 36 numbers row-major; a sigma that is NaN is stored as null'},
        'selfChecks': {'floatsAgainstDigits': {'what': 'Psi formed first, then Psi P0 Psi^T, in Python floats: the largest |sigma / the 50-digit sigma - 1| over the 324',
                                               'bound': FLOATS_BOUND, 'worst': worst_floats, 'where': where_floats},
                       'inwardNotVanishing': {'what': 'the smallest |c_r + g s / 2| / inwardScale over the curve entries',
                                              'floor': INWARD_FLOOR, 'least': least_inward, 'where': where_inward}},
        'counts': counts,
    }
    print(f'floats against digits: {worst_floats:.2e} ({where_floats}); least |inward| / inwardScale: {least_inward:.3e} ({where_inward})', file=sys.stderr)
    assert counts == {'arcs': 14, 'instants': 108, 'covariances': 324, 'deficient': 48, 'curve': 324, 'special': 2}, counts
    assert worst_floats <= FLOATS_BOUND, f'the floats are {worst_floats:.2e} from the digits ({where_floats}): U1 is sent back'
    assert least_inward >= INWARD_FLOOR, f'|inward| is {least_inward:.2e} of its scale ({where_inward}): U4 is sent back'
    text = write({'meta': meta, 'arcs': arcs, 'deficient': {'firstCovariances': deficient_firsts, 'arcs': deficient_arcs},
                  'curve': curve, 'special': special}) + '\n'
    assert len(text) <= 400000, len(text)
    (HERE / 'exact-covariance.json').write_text(text)
    print(f'wrote {counts}, {len(text)} bytes', file=sys.stderr)


if __name__ == '__main__':
    main()

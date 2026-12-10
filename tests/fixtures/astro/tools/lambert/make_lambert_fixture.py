"""P3-E1 fixture: Lambert's problem for every revolution count and branch, solved in many digits (mpmath).

    python3 -m venv astro-venv && astro-venv/bin/pip install -r tests/fixtures/astro/requirements.txt
    astro-venv/bin/python -B make_lambert_fixture.py

Writes mpmath-lambert.json beside this script, compactly (separators (',', ':')). Floats carry 17 significant digits.
It uses mpmath only, and the reference-side scripts of the pre-check, found from this file's own path:
  tests/fixtures/astro/evidence/p3-precheck/lambert/mp_lambert.py  Izzo's equation by bisection, 50 digits kept and 150
                                                                   carried (imported: solve, geometry, tmin, WORK)
  tests/fixtures/astro/evidence/p3-precheck/lambert/mp_kepler.py   the exact Kepler step that shares no code with it,
                                                                   the judge of every answer (imported: kepler_step)
  tests/fixtures/astro/evidence/p3-precheck/raw/lambert-cases.json the 188 problems of the first pre-check (read)
and functions copied, each marked, from tests/fixtures/astro/evidence/p3a-precheck/e1/ (extra_cases.py, mp_ref.py,
mp_nmax.py), which read their paths from the environment and so are not imported.

Problems (metres, seconds, m^3/s^2), in this order:
  audit         120: the rows of docs/audit-2026-09-29/audit-2026-09-29/solver-boundary-check.mjs, lines 83 to 89, with
                its constants: mu = 3.986004418e14, r1 = (6378137 + 400e3, 0, 0), r2 = (6378137 + 700e3)(cos a, sin a, 0)
                for a of 0, 1e-6, 0.001, 0.1, 1, 179, 179.9, 179.999, 179.999999 and 180 degrees, dt of 60, 600, 2800,
                5400, 86400 and 30 days, the short and the long way; one slot, zero revolutions; each carries `degrees`.
                (The pre-check's lambert-cases.json holds the same rows; the generator builds them again and asserts
                they are equal.)
  catalogue     68: the pre-check's further problems (B000 to B067), mu = 3.986004415e14; seven slots each (0; 1, 2, 3
                revolutions, 'left' and 'right'). The two whose positions are exactly opposite (the pre-check's ways
                'hz+' and 'hz-') are stored with the ways 'short' and 'long', every slot 'no-unique-plane'.
  other-centre  6: heliocentric, mu = 1.32712440018e20, as extra_cases.py builds them (H000 to H005); seven slots each.
  minimum-time  115: five geometries from 6,778,137 m to 42,164,000 m, mu = 3.986004415e14, each at 23 times: the
                many-digit minimum time of its revolution count rounded to a double and moved by -64, -16, -4, -2, -1,
                0, 1, 2, 4, 16 and 64 steps of a double, and that minimum time times 1 -+ 1e-9, 1e-10, 1e-12, 1e-13,
                1e-14, 1e-15, as extra_cases.py builds them (E000 to E422); two slots each, the two branches.
Each problem: id, group, mu, r1, r2, dt, way, (degrees), maxRevolutions (the largest count with an answer, from
many-digit minimum times; null where the cross product r1 x r2 is exactly zero in doubles), edgeTimes ([the many-digit
minimum time of maxRevolutions, null when that is 0; that of maxRevolutions + 1], null with maxRevolutions), slots.
Each slot: revolutions, branch (null at zero revolutions), status; for 'ok': v1, v2 (the many-digit answer rounded to
the nearest doubles), sens (s; the largest singular value of d r2 / d v1), cond1 and cond2 (m/s;
cond_i = |d v_i/d r1| |r1| + |d v_i/d r2| |r2| + |d v_i/d dt| dt, 2-norms, from many-digit central differences of the
exact Kepler step at 1e-40 relative), minRadius (the least radius on the arc, from the many-digit orbit) and
passesPeriapsis; for one or more revolutions when 'ok' or 'below-minimum-time': minimumTime (the many-digit minimum
time of that count on that way).

Before it writes, the generator asserts every count of the test's row `the fixture is whole`; that every 'ok' slot's
50-digit answer, flown by the exact Kepler step, arrives within 1e-30 |r2|; that no problem is within 1e-6 degrees of
0 or 180 degrees unless it is an audit row or its cross product is exactly zero in doubles; that 'left' has the smaller
x where both branches answer; that the rule for passing periapsis in the task's text gives the many-digit orbit's
answer; and, reference against reference, that the stored v1 flown by the exact Kepler step arrives within 64 sd.
The output does not depend on the number of worker processes (the pool keeps the problems' order).
"""
import json, math, os, sys

sys.dont_write_bytecode = True
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
EVIDENCE = HERE.parent.parent / 'evidence'
LAMBERT_DIR = EVIDENCE / 'p3-precheck' / 'lambert'
CASES = EVIDENCE / 'p3-precheck' / 'raw' / 'lambert-cases.json'
OUT = HERE / 'mpmath-lambert.json'
sys.path.insert(0, str(LAMBERT_DIR))

import mpmath  # noqa: E402
from mpmath import mp, mpf  # noqa: E402
import mp_lambert as L  # noqa: E402  (sets mp.dps = 50)
import mp_kepler as K  # noqa: E402

assert mp.dps == 50 and L.WORK == 150 and K.WORK == 150
WORK = 150
U = 2.0 ** -52
MU_APP = 3.986004418e14
MU_B = 3.986004415e14
MU_SUN = 1.32712440018e20
R_EARTH_APP = 6378137.0
AU = 1.495978707e11
LEO, GEO = 6778137.0, 42164000.0
DAY = 86400.0
ALL = [[0, None], [1, 'left'], [1, 'right'], [2, 'left'], [2, 'right'], [3, 'left'], [3, 'right']]


def cross_d(a, b):
    """r1 x r2 in doubles, each component as the task's text writes it."""
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


# ---- problems ------------------------------------------------------------------------------------------------------

def audit_problems(raw):
    """solver-boundary-check.mjs lines 83-89, rebuilt and checked against the pre-check's rows."""
    out = []
    earth = R_EARTH_APP
    r0 = [earth + 400e3, 0.0, 0.0]
    k = 0
    for degrees in [0, .000001, .001, .1, 1, 179, 179.9, 179.999, 179.999999, 180]:
        for dt in [60, 600, 2800, 5400, 86400, 30 * 86400]:
            for long_way in [False, True]:
                angle = degrees * math.pi / 180
                r2 = [(earth + 700e3) * math.cos(angle), (earth + 700e3) * math.sin(angle), 0.0]
                row = raw[k]
                assert row['id'] == 'A%03d' % k and row['group'] == 'audit'
                assert row['r1'] == r0 and row['r2'] == r2 and row['dt'] == float(dt) and row['mu'] == MU_APP
                assert row['degrees'] == degrees and row['way'] == ('long' if long_way else 'short')
                out.append(dict(id=row['id'], group='audit', mu=MU_APP, r1=r0, r2=r2, dt=float(dt), way=row['way'],
                                degrees=degrees, slots=[[0, None]]))
                k += 1
    return out


def catalogue_problems(raw):
    out = []
    for row in raw[120:]:
        way = {'hz+': 'short', 'hz-': 'long'}.get(row['way'], row['way'])
        assert row['mu'] == MU_B and row['slots'] == ALL
        out.append(dict(id=row['id'], group='catalogue', mu=row['mu'], r1=row['r1'], r2=row['r2'], dt=row['dt'],
                        way=way, slots=ALL, exact_opposite=row['way'] in ('hz+', 'hz-')))
    return out


# copied from tests/fixtures/astro/evidence/p3a-precheck/e1/extra_cases.py (vec, way_of, the helio problems and the
# times at a minimum time), with the problems' groups renamed to the task's names
def vec(R, theta_deg, inc_deg=0.0, node_deg=0.0):
    t, i, o = (math.radians(q) for q in (theta_deg, inc_deg, node_deg))
    x, y, z = math.cos(t), math.sin(t) * math.cos(i), math.sin(t) * math.sin(i)
    return [R * (x * math.cos(o) - y * math.sin(o)), R * (x * math.sin(o) + y * math.cos(o)), R * z]


def way_of(r1, r2, prograde):
    cz = r1[0] * r2[1] - r1[1] * r2[0]
    assert cz != 0
    return 'short' if (cz > 0) == prograde else 'long'


def extra_problems():
    out = []

    def add(pid, group, mu, Ra, Rb, theta, dt, prograde, inc=0.0, node=0.0, slots=ALL):
        r1 = vec(Ra, 0.0, inc, node); r2 = vec(Rb, theta, inc, node)
        out.append(dict(id=pid, group=group, mu=mu, r1=r1, r2=r2, dt=float(dt), way=way_of(r1, r2, prograde),
                        slots=slots))

    add('H000', 'other-centre', MU_SUN, AU, 1.524 * AU, 75, 180 * DAY, True)
    add('H001', 'other-centre', MU_SUN, AU, 1.524 * AU, 150, 259 * DAY, True, inc=1.85, node=49.6)
    add('H002', 'other-centre', MU_SUN, AU, 1.524 * AU, 210, 400 * DAY, True)
    add('H003', 'other-centre', MU_SUN, AU, 0.723 * AU, 120, 1000 * DAY, True, inc=3.4, node=76.7)
    add('H004', 'other-centre', MU_SUN, AU, 1.01 * AU, 90, 1500 * DAY, False)
    add('H005', 'other-centre', MU_SUN, AU, 5.203 * AU, 100, 900 * DAY, True, inc=23.4, node=40.0)

    geoms = [('E0', 120, True, 1, 0.0, 0.0), ('E1', 120, True, 2, 0.0, 0.0), ('E2', 120, True, 3, 0.0, 0.0),
             ('E3', 120, False, 1, 0.0, 0.0), ('E4', 75, True, 2, 28.5, 40.0)]
    ulps = [-64, -16, -4, -2, -1, 0, 1, 2, 4, 16, 64]
    rels = [-1e-9, -1e-10, -1e-12, -1e-13, -1e-14, -1e-15, 1e-15, 1e-14, 1e-13, 1e-12, 1e-10, 1e-9]
    for tag, theta, pro, N, inc, node in geoms:
        r1 = vec(LEO, 0.0, inc, node); r2 = vec(GEO, theta, inc, node)
        way = way_of(r1, r2, pro)
        s = L.solve(MU_B, r1, r2, 1.0, N, 'left', long_way=(way == 'long'))
        dm = s['dt_min']
        base = float(dm)
        k = 0
        for u in ulps:
            dt = base
            for _ in range(abs(u)):
                dt = math.nextafter(dt, math.inf if u > 0 else -math.inf)
            add('%s%02d' % (tag, k), 'minimum-time', MU_B, LEO, GEO, theta, dt, pro, inc=inc, node=node,
                slots=[[N, 'left'], [N, 'right']])
            k += 1
        for rel in rels:
            dt = float(dm * (1 + mpf(rel)))     # at mp.dps = 50, as there
            add('%s%02d' % (tag, k), 'minimum-time', MU_B, LEO, GEO, theta, dt, pro, inc=inc, node=node,
                slots=[[N, 'left'], [N, 'right']])
            k += 1
    return out


# ---- many-digit work, one problem per job --------------------------------------------------------------------------

def _n(v):
    return mp.sqrt(sum(q * q for q in v))


def _snorm(M):
    return max(mp.svd_r(M, compute_uv=False))


def sensitivities(mu, r1, r2, dt, v1s, v2s):
    """Copied from tests/fixtures/astro/evidence/p3a-precheck/e1/mp_ref.py (record): the 6x6 transition matrix by
    central many-digit differences (step 1e-40 relative), sens = |d r2/d v1|, and the parts of cond1 and cond2."""
    with mp.workdps(WORK):
        r1m = [mpf(q) for q in r1]; r2m = [mpf(q) for q in r2]
        v1m = [mpf(q) for q in v1s]; v2m = [mpf(q) for q in v2s]
        R1 = _n(r1m); V1 = _n(v1m); R2 = _n(r2m)
        hr = R1 * mpf(10) ** -40; hv = V1 * mpf(10) ** -40
        phi = mp.zeros(6, 6)
        for j in range(6):
            a = list(r1m); b = list(v1m); c = list(r1m); d = list(v1m)
            if j < 3:
                a[j] += hr; c[j] -= hr; h = hr
            else:
                b[j - 3] += hv; d[j - 3] -= hv; h = hv
            rp, vp = K.kepler_step(mu, a, b, dt, raw=True)
            rm, vm = K.kepler_step(mu, c, d, dt, raw=True)
            for i in range(3):
                phi[i, j] = (rp[i] - rm[i]) / (2 * h)
                phi[i + 3, j] = (vp[i] - vm[i]) / (2 * h)
        Prr = phi[0:3, 0:3]; Prv = phi[0:3, 3:6]; Pvr = phi[3:6, 0:3]; Pvv = phi[3:6, 3:6]
        sv = mp.svd_r(Prv, compute_uv=False)
        sens = max(sv); smin = min(sv)
        inv = mp.inverse(Prv)
        v2c = mp.matrix(v2m)
        a2 = mp.matrix([-mpf(mu) * q / R2 ** 3 for q in r2m])
        k1_r2 = 1 / smin
        k1_r1 = _snorm(inv * Prr)
        k1_t = mp.norm(inv * v2c)
        B = Pvv * inv
        k2_r2 = _snorm(B)
        k2_r1 = _snorm(Pvr - B * Prr)
        k2_t = mp.norm(a2 - B * v2c)
        sym = mp.norm(Prr.T * Pvv - Pvr.T * Prv - mp.eye(3), 'inf')
        cond1 = k1_r1 * R1 + k1_r2 * R2 + k1_t * mpf(dt)
        cond2 = k2_r1 * R1 + k2_r2 * R2 + k2_t * mpf(dt)
        return sens, cond1, cond2, sym


def max_revolutions(mu, r1, r2, dt, way):
    """Copied from tests/fixtures/astro/evidence/p3a-precheck/e1/mp_nmax.py (one): the largest count N with
    T >= T_min(N), with the minimum times of N (None for 0) and N + 1 in seconds."""
    with mp.workdps(L.WORK):
        g = L.geometry(r1, r2, way == 'long')
        assert g['status'] == 'ok'
        scale = mp.sqrt(2 * mpf(mu) / g['s'] ** 3)
        T = scale * mpf(dt)
        lam = g['lam']
        N = int(mp.floor(T / mp.pi))
        tm = {}

        def tmin(n):
            if n not in tm:
                tm[n] = L.tmin(lam, n)[1]
            return tm[n]
        while N >= 1 and T < tmin(N):
            N -= 1
        assert T < tmin(N + 1)
        return N, (tmin(N) / scale if N >= 1 else None), tmin(N + 1) / scale


def passes_by_text(r1, v1, r2, v2, N):
    """The task's rule for passing periapsis, in many digits."""
    if N >= 1:
        return True
    with mp.workdps(WORK):
        vr1 = sum(mpf(r1[i]) * v1[i] for i in range(3))
        vr2 = sum(mpf(r2[i]) * v2[i] for i in range(3))
        R1 = _n([mpf(q) for q in r1]); R2 = _n([mpf(q) for q in r2])
        neg1 = vr1 <= 0          # a radial velocity of exactly 0 counts as negative at r1
        pos2 = vr2 >= 0          # and as positive at r2
        return (neg1 and pos2) or (not neg1 and pos2 and R2 < R1) or (neg1 and not pos2 and R2 > R1)


def angle_deg(r1, r2):
    with mp.workdps(WORK):
        a = [mpf(q) for q in r1]; b = [mpf(q) for q in r2]
        c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
        return mp.degrees(mp.atan2(_n(c), sum(a[i] * b[i] for i in range(3))))


def x_closed(r1, r2, mu, way, v1):
    """Izzo's x from an answer, by the closed form of the task's text, in many digits from the given v1."""
    with mp.workdps(WORK):
        a = [mpf(q) for q in r1]; b = [mpf(q) for q in r2]; v = [mpf(q) for q in v1]
        R1 = _n(a); R2 = _n(b); c = _n([b[i] - a[i] for i in range(3)]); s = (R1 + R2 + c) / 2
        lam = mp.sqrt(1 - c / s) * (1 if way == 'short' else -1)
        gamma = mp.sqrt(mpf(mu) * s / 2); rho = (R1 - R2) / c; sigma = mp.sqrt(1 - rho * rho)
        vr = sum(v[i] * a[i] for i in range(3)) / R1
        vt = _n([v[i] - vr * a[i] / R1 for i in range(3)])
        A = vt * R1 / (gamma * sigma); B = vr * R1 / gamma
        return (lam * (1 - rho) * A - B) / (lam * lam * (1 - rho) + (1 + rho))


def x_closed_double(r1, r2, mu, way, v1):
    """The same in doubles, exactly as the text writes it (as the test does)."""
    R1 = math.hypot(*r1); R2 = math.hypot(*r2)
    c = math.hypot(r2[0] - r1[0], r2[1] - r1[1], r2[2] - r1[2]); s = (R1 + R2 + c) / 2
    lam = math.sqrt(1 - c / s) * (1 if way == 'short' else -1)
    gamma = math.sqrt(mu * s / 2); rho = (R1 - R2) / c; sigma = math.sqrt(1 - rho * rho)
    vr = (v1[0] * r1[0] + v1[1] * r1[1] + v1[2] * r1[2]) / R1
    vt = math.hypot(*[v1[i] - vr * r1[i] / R1 for i in range(3)])
    A = vt * R1 / (gamma * sigma); B = vr * R1 / gamma
    return (lam * (1 - rho) * A - B) / (lam * lam * (1 - rho) + (1 + rho))


def work(p):
    mu, r1, r2, dt, way = p['mu'], p['r1'], p['r2'], p['dt'], p['way']
    out = {k: p[k] for k in ('id', 'group', 'mu', 'r1', 'r2', 'dt', 'way')}
    if 'degrees' in p:
        out['degrees'] = p['degrees']
    diag = dict(id=p['id'], miss=0.0, floor_sd=0.0, floor_v=0.0, x=[], x_dbl=0.0, rp_rel=0.0, vr_margin=math.inf,
                sym=0.0, angle=None)
    noplane = cross_d(r1, r2) == [0.0, 0.0, 0.0]
    assert noplane == bool(p.get('exact_opposite') or p.get('degrees') == 0)
    if noplane:
        out['maxRevolutions'] = None
        out['edgeTimes'] = None
        out['slots'] = [dict(revolutions=N, branch=br, status='no-unique-plane') for N, br in p['slots']]
        return out, diag
    diag['angle'] = float(angle_deg(r1, r2))
    N, tN, tN1 = max_revolutions(mu, r1, r2, dt, way)
    out['maxRevolutions'] = N
    out['edgeTimes'] = [None if tN is None else float(tN), float(tN1)]
    slots = []
    xs = {}
    for Nr, br in p['slots']:
        s = L.solve(mu, r1, r2, dt, Nr, br, long_way=(way == 'long'))
        assert s.get('degenerate') is None
        e = dict(revolutions=Nr, branch=br)
        if s['status'] == 'ok':
            e['status'] = 'ok'
            v1s = [mp.nstr(q, 50) for q in s['v1']]; v2s = [mp.nstr(q, 50) for q in s['v2']]
            v1 = [float(q) for q in s['v1']]; v2 = [float(q) for q in s['v2']]
            with mp.workdps(WORK):
                r2m = [mpf(q) for q in r2]
                # the 50-digit answer, flown by the exact step
                r, _ = K.kepler_step(mu, r1, [mpf(q) for q in v1s], dt, raw=True)
                miss = _n([r[i] - r2m[i] for i in range(3)]) / _n(r2m)
                assert miss <= mpf(10) ** -30, (p['id'], Nr, br, mp.nstr(miss, 5))
                diag['miss'] = max(diag['miss'], float(miss))
                # reference against reference: the stored doubles, flown by the exact step
                rf, _ = K.kepler_step(mu, r1, v1, dt, raw=True)
                floor_dr = _n([rf[i] - r2m[i] for i in range(3)])
                dv1 = _n([mpf(v1[i]) - s['v1'][i] for i in range(3)])
                dv2 = _n([mpf(v2[i]) - s['v2'][i] for i in range(3)])
            sens, c1, c2, sym = sensitivities(mu, r1, r2, dt, v1s, v2s)
            e['v1'] = v1; e['v2'] = v2
            e['sens'] = float(sens); e['cond1'] = float(c1); e['cond2'] = float(c2)
            e['minRadius'] = float(s['min_radius_on_arc'])
            e['passesPeriapsis'] = bool(s['passes_periapsis'])
            assert passes_by_text(r1, s['v1'], r2, s['v2'], Nr) == e['passesPeriapsis'], (p['id'], Nr, br)
            # the scales of the test, from the stored doubles
            R1 = math.hypot(*r1); R2 = math.hypot(*r2); V1 = math.hypot(*v1); V2 = math.hypot(*v2)
            q = max(0.0, max(R1, R2) * (V1 * V1 / mu - 2 / R1))
            sd = (1 + q) * (e['sens'] * V1 + V2 * dt + R2) * U
            diag['floor_sd'] = max(diag['floor_sd'], float(floor_dr) / sd)
            diag['floor_v'] = max(diag['floor_v'], float(dv1) / (32 * U * (V1 + e['cond1'])),
                                  float(dv2) / (32 * U * (V2 + e['cond2'])))
            diag['sym'] = max(diag['sym'], float(sym))
            if Nr == 0:
                vr1 = abs(sum(v1[i] * r1[i] for i in range(3))) / (V1 * R1)
                vr2 = abs(sum(v2[i] * r2[i] for i in range(3))) / (V2 * R2)
                diag['vr_margin'] = min(diag['vr_margin'], vr1, vr2)
            # periapsis distance from the stored doubles (exact arithmetic on them) against minRadius
            if e['passesPeriapsis'] and e['minRadius'] >= 0.001 * min(R1, R2):
                with mp.workdps(WORK):
                    a = [mpf(z) for z in r1]; v = [mpf(z) for z in v1]
                    h = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2], a[0] * v[1] - a[1] * v[0]]
                    hm2 = sum(z * z for z in h)
                    en = sum(z * z for z in v) / 2 - mpf(mu) / _n(a)
                    ecc = mp.sqrt(max(0, 1 + 2 * en * hm2 / mpf(mu) ** 2))
                    rp = hm2 / mpf(mu) / (1 + ecc)
                    diag['rp_rel'] = max(diag['rp_rel'], float(abs(rp / s['min_radius_on_arc'] - 1)))
            if Nr >= 1:
                xs[(Nr, br)] = (s['x'], s['dt_min'], v1)
        else:
            assert Nr >= 1 and 'below the minimum' in s['reason'], (p['id'], Nr, br, s.get('reason'))
            e['status'] = 'below-minimum-time'
        if Nr >= 1:
            e['minimumTime'] = float(s['dt_min'])
            with mp.workdps(WORK):
                ex = tN1 if Nr == N + 1 else (tN if Nr == N else None)
                if ex is not None:
                    assert abs(s['dt_min'] / ex - 1) < mpf(10) ** -40
        slots.append(e)
    for Nr in (1, 2, 3):
        if (Nr, 'left') in xs and (Nr, 'right') in xs:
            xl, dm, v1l = xs[(Nr, 'left')]; xr, _, v1r = xs[(Nr, 'right')]
            assert xl < xr, (p['id'], Nr)
            # the closed form against the solver's own x, in many digits from the 150-digit answers, and in doubles
            diag['x'].append(float(xr - xl))
            for xm, vv in ((xl, v1l), (xr, v1r)):
                diag['x_dbl'] = max(diag['x_dbl'], abs(x_closed_double(r1, r2, mu, way, vv) - float(xm)))
    out['slots'] = slots
    return out, diag


def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o


def main():
    raw = json.load(open(CASES))
    assert len(raw) == 188
    problems = audit_problems(raw) + catalogue_problems(raw) + extra_problems()
    with Pool(os.cpu_count() or 1) as pool:
        res = pool.map(work, problems, chunksize=1)
    out = [r for r, _ in res]
    diags = [d for _, d in res]

    # ---- the row `the fixture is whole` ---------------------------------------------------------------------------
    from collections import Counter
    groups = ['audit', 'catalogue', 'other-centre', 'minimum-time']
    cp = Counter(p['group'] for p in out)
    assert [cp[g] for g in groups] == [120, 68, 6, 115], cp
    assert sorted({p['mu'] for p in out}) == [MU_B, MU_APP, MU_SUN]
    assert {p['mu'] for p in out if p['group'] == 'audit'} == {MU_APP}
    assert {p['mu'] for p in out if p['group'] in ('catalogue', 'minimum-time')} == {MU_B}
    assert {p['mu'] for p in out if p['group'] == 'other-centre'} == {MU_SUN}
    st = ['ok', 'below-minimum-time', 'no-unique-plane']
    cs = Counter((p['group'], s['status']) for p in out for s in p['slots'])
    by = {g: [cs[(g, k)] for k in st] for g in groups}
    assert by == {'audit': [108, 0, 12], 'catalogue': [308, 154, 14], 'other-centre': [18, 24, 0],
                  'minimum-time': [116, 114, 0]}, by
    tot = [sum(by[g][i] for g in groups) for i in range(3)]
    assert tot == [550, 292, 26] and sum(tot) == 868, tot

    # ---- no problem near 0 or 180 degrees but the audit's and the exactly collinear ones --------------------------
    for p, d in zip(out, diags):
        if p['group'] == 'audit' or d['angle'] is None:
            continue
        assert 1e-6 < d['angle'] < 180 - 1e-6, (p['id'], d['angle'])

    # ---- reference against reference ------------------------------------------------------------------------------
    worst_floor = max(d['floor_sd'] for d in diags)
    assert worst_floor <= 64, worst_floor

    # the audit's rows, as the test counts them
    audit_ok = [(p, p['slots'][0]) for p in out if p['group'] == 'audit' and p['slots'][0]['status'] == 'ok']
    above = [(p, s) for p, s in audit_ok if s['minRadius'] >= 6378137.0]
    at180 = [(p, s) for p, s in audit_ok if p['degrees'] == 180]
    assert len(audit_ok) == 108 and len(above) == 64, len(above)
    assert sum(1 for p, s in at180 if s['minRadius'] >= 6378137.0) == 8 and len(at180) == 12

    doc = dict(
        generator=f'mpmath {mpmath.__version__}: Izzo\'s equation by bisection (50 digits kept, 150 carried) and an '
                  f'exact universal-variable Kepler step that shares no code with it',
        script='make_lambert_fixture.py',
        versions=dict(mpmath=mpmath.__version__),
        sources=['tests/fixtures/astro/evidence/p3-precheck/lambert/mp_lambert.py',
                 'tests/fixtures/astro/evidence/p3-precheck/lambert/mp_kepler.py',
                 'tests/fixtures/astro/evidence/p3-precheck/raw/lambert-cases.json'],
        layout=dict(
            problems='[{id, group, mu, r1, r2, dt, way, degrees (audit only), maxRevolutions, edgeTimes, slots}]; '
                     'groups audit (120), catalogue (68), other-centre (6), minimum-time (115)',
            slots='[{revolutions, branch, status, v1, v2, sens, cond1, cond2, minRadius, passesPeriapsis, '
                  'minimumTime}]; v1 .. passesPeriapsis for status ok only; minimumTime for revolutions >= 1 and status '
                  'ok or below-minimum-time',
            units='m, s, m/s, m^3/s^2; sens in s, cond1 and cond2 in m/s'),
        problems=out)
    text = json.dumps(f17(doc), separators=(',', ':')) + '\n'
    assert len(text.encode()) < 1024 * 1024
    OUT.write_text(text)

    gaps = [g for d in diags for g in d['x']]
    print(f'{OUT.name}: {OUT.stat().st_size} bytes')
    print('problems', [cp[g] for g in groups], 'slots by group (ok, below, no plane)', by, 'total', tot, sum(tot))
    print('mu', sorted({p['mu'] for p in out}))
    print('worst many-digit miss at r2: %.3e |r2|' % max(d['miss'] for d in diags))
    print('stored v1 flown exactly: worst %.4f of sd (bound 64)' % worst_floor)
    print('stored v1, v2 against the many-digit answer: worst %.4f of 32 u (|v| + cond)' % max(d['floor_v'] for d in diags))
    print('symplectic defect of the differenced matrices: %.2e' % max(d['sym'] for d in diags))
    print('left below right in %d pairs; smallest x gap %.3e; closed form in doubles from the stored v1, worst %.3e'
          % (len(gaps), min(gaps), max(d['x_dbl'] for d in diags)))
    print('periapsis from the stored v1 against minRadius, worst relative %.3e' % max(d['rp_rel'] for d in diags))
    print('smallest |radial velocity| / speed at either end, zero revolutions: %.3e' % min(d['vr_margin'] for d in diags))
    print('audit: ok %d, above the surface %d, closest above %.1f m; at 180 degrees above %d of %d'
          % (len(audit_ok), len(above), min(s['minRadius'] for _, s in above),
             sum(1 for p, s in at180 if s['minRadius'] >= 6378137.0), len(at180)))
    angles = [d['angle'] for p, d in zip(out, diags) if p['group'] != 'audit' and d['angle'] is not None]
    print('non-audit transfer angles between r1 and r2: from %.6g to %.10g degrees' % (min(angles), max(angles)))


if __name__ == '__main__':
    main()

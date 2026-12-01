"""W-L measurement 4b: four recorded flights integrated again outside the app, open loop, under three gravity models
(docs/development/plan/S20-WL.md section 4; docs/development/reports/W-L-measure-refs.md). Evidence only: no test reads it.

Reads flight-<case>.json as record.mjs wrote it: every step of the app's point-mass flight with the four evaluations of
the app's own force closure (src/physics/sim/forces.ts, through the recorder of forces-wrap.ts.txt). The
non-gravitational acceleration (thrust and drag) is taken from those evaluations, a quadratic in time through the
step's start, middle (the mean of the two middle evaluations) and end - the polynomial the app's RK4 integrates
exactly - and held as a function of time only: the guidance and the drag are not re-evaluated (open loop). From the
app's state at the first powered step after lift-off, SciPy's DOP853 (rtol 1e-13, atol 1e-7 m and 1e-10 m/s)
integrates, step segment by step segment (the acceleration jumps at the app's step boundaries; consecutive Kepler
steps, which carry no non-gravitational acceleration, are one segment):
  central   : -mu r/|r|^3 with the flight's MU_EARTH (what the app flies in these four flights: every RK4 step has
              useJ2 = false and the coasts are Kepler);
  J2        : the flight's gravityJ2 (MU_EARTH, R_EARTH, J2_EARTH of src/physics/constants.ts);
  EGM20     : EGM2008 (tide free, tests/fixtures/astro/gravity/EGM2008-to-20.gfc) to degree and order 20 with its own
              GM and radius, Cunningham's recursion as in pf13_gravity_precheck.py (unnormalized coefficients), in
              the Earth-fixed frame of the flight's own angle theta = gmst0 + OMEGA_EARTH t;
  EGM(2,0)  : the same field cut to C20 alone.
Compared at each cut-off (the end of a burning step followed by a coasting one), at the end of the longest coast and
at the flight's end: the app against "central" (the app's integrator and step schedule, with the representation of
the non-gravitational acceleration), and the models against each other (the size of J2, of terms beyond J2, and of
the two sets of constants).

Run:  python -I reintegrate_4b.py <out-folder> [<repository root>]     (about a minute a flight, one core)
"""
import json, math, os, sys, time
import numpy as np
from scipy.integrate import solve_ivp

OUT = sys.argv[1]
ROOT = sys.argv[2] if len(sys.argv) > 2 else os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../..'))
NMAX = 20

def read_gfc(path, nmax):
    gm = radius = None; C = np.zeros((nmax + 1, nmax + 1)); S = np.zeros((nmax + 1, nmax + 1))
    for line in open(path):
        p = line.split()
        if not p: continue
        if p[0] == 'earth_gravity_constant': gm = float(p[1])
        elif p[0] == 'radius': radius = float(p[1])
        elif p[0] == 'gfc' and int(p[1]) <= nmax and int(p[2]) <= nmax:
            n, m = int(p[1]), int(p[2])
            C[n, m] = float(p[3].replace('d', 'e').replace('D', 'e')); S[n, m] = float(p[4].replace('d', 'e').replace('D', 'e'))
    return gm, radius, C, S

GM_E, R_E, CN, SN = read_gfc(os.path.join(ROOT, 'tests/fixtures/astro/gravity/EGM2008-to-20.gfc'), NMAX)
def unnormalize(C, S, nmax):
    Cu, Su = np.zeros_like(C), np.zeros_like(S)
    for n in range(nmax + 1):
        for m in range(n + 1):
            f = math.sqrt((2 - (m == 0)) * (2 * n + 1) * math.factorial(n - m) / math.factorial(n + m))
            Cu[n, m] = C[n, m] * f; Su[n, m] = S[n, m] * f
    return Cu, Su
CU, SU = unnormalize(CN, SN, NMAX)
CU20 = np.zeros_like(CU); CU20[2, 0] = CU[2, 0]; SU20 = np.zeros_like(SU)

def cunningham(r, Cu, Su, nmax):
    """Acceleration of the field (the central term included), Earth-fixed r, m/s^2; Montenbruck & Gill 3.2.4-3.2.5."""
    x, y, z = r; r2 = x * x + y * y + z * z
    rho = R_E * R_E / r2
    x0, y0, z0 = R_E * x / r2, R_E * y / r2, R_E * z / r2
    N = nmax + 2
    V = [[0.0] * (N + 1) for _ in range(N + 1)]; W = [[0.0] * (N + 1) for _ in range(N + 1)]
    V[0][0] = R_E / math.sqrt(r2)
    V[1][0] = z0 * V[0][0]
    for n in range(2, N):
        V[n][0] = ((2 * n - 1) * z0 * V[n - 1][0] - (n - 1) * rho * V[n - 2][0]) / n
    for m in range(1, N):
        V[m][m] = (2 * m - 1) * (x0 * V[m - 1][m - 1] - y0 * W[m - 1][m - 1])
        W[m][m] = (2 * m - 1) * (x0 * W[m - 1][m - 1] + y0 * V[m - 1][m - 1])
        if m + 1 < N:
            V[m + 1][m] = (2 * m + 1) * z0 * V[m][m]; W[m + 1][m] = (2 * m + 1) * z0 * W[m][m]
        for n in range(m + 2, N):
            V[n][m] = ((2 * n - 1) * z0 * V[n - 1][m] - (n + m - 1) * rho * V[n - 2][m]) / (n - m)
            W[n][m] = ((2 * n - 1) * z0 * W[n - 1][m] - (n + m - 1) * rho * W[n - 2][m]) / (n - m)
    ax = ay = az = 0.0
    for m in range(0, nmax + 1):
        for n in range(max(m, 2) if m else 0, nmax + 1):
            if n == 1: continue
            c = 1.0 if (n, m) == (0, 0) else Cu[n, m]
            s = Su[n, m] if m else 0.0
            if c == 0.0 and s == 0.0: continue
            if m == 0:
                ax -= c * V[n + 1][1]; ay -= c * W[n + 1][1]
            else:
                fac = 0.5 * (n - m + 1) * (n - m + 2)
                ax += 0.5 * (-c * V[n + 1][m + 1] - s * W[n + 1][m + 1]) + fac * (c * V[n + 1][m - 1] + s * W[n + 1][m - 1])
                ay += 0.5 * (-c * W[n + 1][m + 1] + s * V[n + 1][m + 1]) + fac * (-c * W[n + 1][m - 1] + s * V[n + 1][m - 1])
            az += (n - m + 1) * (-c * V[n + 1][m] - s * W[n + 1][m])
    k = GM_E / (R_E * R_E)
    return np.array([k * ax, k * ay, k * az])

def model_fn(name, F):
    mu, Re, J2 = F['MU_EARTH'], F['R_EARTH'], F['J2_EARTH']
    th0, om = F['gmst0'], F['OMEGA_EARTH']
    if name == 'central':
        return lambda t, r: -mu * r / np.linalg.norm(r) ** 3
    if name == 'J2':
        def g(t, r):
            x, y, z = r; rr = math.sqrt(x * x + y * y + z * z); r2 = rr * rr
            k = 1.5 * J2 * mu * Re * Re / (r2 * r2 * rr); zz = 5 * z * z / r2
            return -mu * r / rr ** 3 + np.array([k * x * (zz - 1), k * y * (zz - 1), k * z * (zz - 3)])
        return g
    Cu, Su = (CU, SU) if name == 'EGM20' else (CU20, SU20)
    def g(t, r):
        th = th0 + om * t; c, s = math.cos(th), math.sin(th)
        rf = np.array([c * r[0] + s * r[1], -s * r[0] + c * r[1], r[2]])
        a = cunningham(rf, Cu, Su, NMAX)
        return np.array([c * a[0] - s * a[1], s * a[0] + c * a[1], a[2]])
    return g

def segments(steps):
    i0 = next(i for i, s in enumerate(steps) if s['s0'] == 'ascent' and s['mode'] == 'rk4')
    segs = []
    for s in steps[i0:]:
        if s['mode'] == 'kepler':
            if segs and segs[-1]['kind'] == 'kepler': segs[-1]['t1'] = s['t1']; segs[-1]['end'] = s
            else: segs.append({'kind': 'kepler', 't0': s['t0'], 't1': s['t1'], 'end': s})
        elif s['mode'] == 'rk4':
            h = s['t1'] - s['t0']
            a = np.array([q[1:] for q in s['ang']])
            segs.append({'kind': 'rk4', 't0': s['t0'], 't1': s['t1'], 'A1': a[0], 'Am': 0.5 * (a[1] + a[2]), 'A4': a[3], 'h': h, 'end': s,
                         'useJ2': s['useJ2'], 'tmid': s['ang'][1][0]})
        else:
            raise SystemExit('a step the recorder could not identify at t = %s' % s['t0'])
    return steps[i0], segs

def ang_of(seg):
    if seg['kind'] == 'kepler': return lambda t: 0.0
    t0, h, A1, Am, A4 = seg['t0'], seg['h'], seg['A1'], seg['Am'], seg['A4']
    def a(t):
        x = (t - t0) / h
        return A1 * (2 * x - 1) * (x - 1) + Am * 4 * x * (1 - x) + A4 * x * (2 * x - 1)
    return a

def integrate(first, segs, g, marks):
    y = np.array(first['r0'] + first['v0'], float)
    out = {}
    atol = np.array([1e-7] * 3 + [1e-10] * 3)
    nfev = 0
    for k, seg in enumerate(segs):
        a = ang_of(seg)
        rhs = lambda t, y: np.concatenate([y[3:], g(t, y[:3]) + a(t)])
        sol = solve_ivp(rhs, (seg['t0'], seg['t1']), y, method='DOP853', rtol=1e-13, atol=atol)
        if not sol.success: raise SystemExit(sol.message)
        nfev += sol.nfev
        y = sol.y[:, -1]
        if k in marks: out[k] = y.copy()
    return out, nfev

def elems(y, mu):
    r, v = y[:3], y[3:]
    rr, vv = np.linalg.norm(r), np.linalg.norm(v)
    a = 1 / (2 / rr - vv * vv / mu)
    h = np.cross(r, v); e = np.linalg.norm(np.cross(v, h) / mu - r / rr)
    inc = math.degrees(math.acos(h[2] / np.linalg.norm(h)))
    raan = math.degrees(math.atan2(h[0], -h[1]))
    return a * (1 + e), a * (1 - e), inc, raan

MODELS = ['central', 'J2', 'EGM20', 'EGM(2,0)']
for key in ['falcon9_iss_50', 'soyuz21a_iss_50', 'ariane64_gto_50', 'vegac_sso_50']:
    F = json.load(open(os.path.join(OUT, 'flight-%s.json' % key)))
    first, segs = segments(F['steps'])
    # the half-step evaluations sit at the middle (a check of what the quadratic assumes)
    mid_err = max(abs(s['tmid'] - (s['t0'] + s['h'] / 2)) for s in segs if s['kind'] == 'rk4')
    # marks: each cut-off (a burning segment followed by a non-burning one), the end of the longest coast, the end
    burning = [s['kind'] == 'rk4' and s['end']['thrust1'] > 0 for s in segs]
    marks = {}
    for k in range(len(segs) - 1):
        if burning[k] and not burning[k + 1]: marks[k] = 'cut-off T+%.1f' % segs[k]['t1']
    runs, k = [], 0
    while k < len(segs):
        if not burning[k]:
            j = k
            while j + 1 < len(segs) and not burning[j + 1]: j += 1
            runs.append((segs[j]['t1'] - segs[k]['t0'], k, j)); k = j + 1
        else: k += 1
    if runs:
        L, a, b = max(runs)
        if L > 60: marks[b] = marks.get(b, '') + ('; ' if b in marks else '') + 'end of longest coast (%.0f s, T+%.0f to T+%.0f)' % (L, segs[a]['t0'], segs[b]['t1'])
    marks[len(segs) - 1] = marks.get(len(segs) - 1, '') + ('; ' if len(segs) - 1 in marks else '') + 'end T+%.1f' % segs[-1]['t1']
    res = {}
    t_start = time.time()
    for name in MODELS:
        res[name], nfev = integrate(first, segs, model_fn(name, F), set(marks))
        print('   %s %-9s %d evaluations, %.0f s so far' % (key, name, nfev, time.time() - t_start), file=sys.stderr)
    print('== 4b %s: %d app steps from T+%.2f s (%d segments; half-step times off the middle by at most %.1e s)'
          % (key.replace('_', '/'), sum(1 for s in F['steps'] if s['t0'] >= first['t0']), first['t0'], len(segs), mid_err))
    print('   %-62s %12s %12s | %10s %10s %10s %10s %10s' % ('mark', 'app-cen |dr|', 'app-cen |dv|', 'J2-cen dr', 'J2-cen dv', 'E20-J2 dr', 'E20-E2 dr', 'E2-J2 dr'))
    print('   %-62s %12s %12s | %10s %10s %10s %10s %10s' % ('', 'm', 'm/s', 'm', 'm/s', 'm', 'm', 'm'))
    for k in sorted(marks):
        app = np.array(segs[k]['end']['r1'] + segs[k]['end']['v1'])
        c, j2, e20, e2 = res['central'][k], res['J2'][k], res['EGM20'][k], res['EGM(2,0)'][k]
        dr = lambda p, q: np.linalg.norm(p[:3] - q[:3]); dv = lambda p, q: np.linalg.norm(p[3:] - q[3:])
        print('   %-62s %12.3e %12.3e | %10.1f %10.3f %10.2f %10.2f %10.3f' % (marks[k][:62], dr(app, c), dv(app, c), dr(j2, c), dv(j2, c), dr(e20, j2), dr(e20, e2), dr(e2, j2)))
    print('   velocity differences, m/s:   %s' % '; '.join('%s: E20-J2 %.4f, E20-E2 %.4f, E2-J2 %.5f' % (marks[k].split(';')[-1].strip()[:28],
          np.linalg.norm(res['EGM20'][k][3:] - res['J2'][k][3:]), np.linalg.norm(res['EGM20'][k][3:] - res['EGM(2,0)'][k][3:]),
          np.linalg.norm(res['EGM(2,0)'][k][3:] - res['J2'][k][3:])) for k in sorted(marks)))
    mu = F['MU_EARTH']
    print('   osculating apoapsis / periapsis radius - R_EARTH (km), inclination and node (deg) at each mark, per model:')
    for k in sorted(marks):
        app = np.array(segs[k]['end']['r1'] + segs[k]['end']['v1'])
        cells = []
        for name, y in [('app', app)] + [(m, res[m][k]) for m in MODELS]:
            ra, rp, i, o = elems(y, mu)
            cells.append('%s %.2f/%.2f %.3f %.3f' % (name, (ra - F['R_EARTH']) / 1e3, (rp - F['R_EARTH']) / 1e3, i, o))
        print('     %-40s %s' % (marks[k][:40], ' | '.join(cells)))
    print()

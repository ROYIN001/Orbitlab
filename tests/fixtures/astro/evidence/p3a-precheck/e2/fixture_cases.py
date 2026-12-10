"""The cases of the plan's Task 3 (P3-E2), Step 1, built literally from its text, with the many-digit reference values
-> $P3_OUT/fixture.json (floats with 17 significant digits).  Asserts that formulas (1)-(10) equal the exact
linearization to 1e-60 in form S at every `ya` and `yaBackwards` case.  Where the text does not settle a choice, the
choice made here is listed at the end of the output (GUESSES)."""
import json, os, sys
from multiprocessing import Pool
import numpy as np
from relmp import *          # mp.dps = 140

FAMILIES = [('Earth, perigee 6778137 m', '3.986004415e14', 'rp', 6778137),
            ('Earth, a = 42164000 m', '3.986004415e14', 'a', 42164000),
            ('Moon, perigee 1838000 m', '4.9028e12', 'rp', 1838000),
            ('Moon, a = 5000000 m', '4.9028e12', 'a', 5000000)]
ES = ['0', '1e-8', '0.01', '0.1', '0.3', '0.728312', '0.9']
ANOMS = [60, 135, 270]
TWO_PI = 2*mp.pi
YA_NDT = [('1e-3', mpf('1e-3')), ('0.7', mpf('0.7')), ('2pi', TWO_PI), ('10pi', 5*TWO_PI)]
CW_NDT = [('1e-6', mpf('1e-6')), ('1e-4', mpf('1e-4')), ('1e-2', mpf('1e-2')), ('0.1', mpf('0.1')), ('0.7', mpf('0.7')),
          ('pi/2', mp.pi/2), ('pi', mp.pi), ('2pi', TWO_PI), ('7.3', mpf('7.3')), ('4pi', 2*TWO_PI), ('10pi', 5*TWO_PI), ('-2', mpf(-2))]
SEPS = [1e-3, 1.0, 1e3, 1e5, 1e6]
KEPLER_RELS = [('10 m radial', [10.0, 0, 0, 0, 0, 0]), ('1 km along-track', [0, 1000.0, 0, 0, 0, 0]),
               ('50 km cross-track', [0, 0, 50000.0, 0, 0, 0]), ('1 m/s along-track rate', [0, 0, 0, 0, 1.0, 0])]
REVS = [0.25, 1, 5]

def semi_major(kind, size, e): return mpf(size)/(1-mpf(e)) if kind == 'rp' else mpf(size)
def f64(x): return float(x)
def vec(a): return {'x': f64(a[0]), 'y': f64(a[1]), 'z': f64(a[2])}
def state_d(mu, kind, size, e, orient, nu_deg):
    """elements -> state at 140 digits -> doubles (as mpf lists holding exactly the doubles)"""
    r, v = elements_to_state(mu, semi_major(kind, size, e), e, orient[0], orient[1], orient[2], mp.radians(nu_deg))
    r = [mpf(float(x)) for x in r]; v = [mpf(float(x)) for x in v]
    return r, v

def printed(mu, r0, v0, r1, dt):
    """formulas (1)-(10) of the plan, literally, column by column"""
    hv = cross(r0, v0)
    h = norm(hv); R0 = norm(r0); R1 = norm(r1); p = h*h/mu; k = mu*mu/(h*h*h)                 # (1)
    rho0 = p/R0; q1 = rho0 - 1; q2 = dot(r0, v0)*h/(mu*R0); eta2 = 1 - q1*q1 - q2*q2          # (2)
    rhat, shat, what = rsw(r0, v0)
    c = dot(rhat, r1)/R1; s = dot(shat, r1)/R1                                                 # (3)
    kap = q1*c - q2*s; sig = q1*s + q2*c; rho = 1 + kap; J = k*dt                              # (4)
    M = [[mpf(0)]*6 for _ in range(6)]
    for j in range(6):
        x, y, z, vx, vy, vz = [(1 if i == j else 0) for i in range(6)]
        a = rho0*x; b = rho0*y; ap = -q2*x + vx/(k*rho0); bp = -q2*y + vy/(k*rho0)             # (5)
        c2 = ((3*q2/rho0)*a + (1-q1)*ap + q2*bp)/eta2                                          # (6)
        c3 = -(3*(rho0+q2*q2/rho0)*a + 2*q2*ap + 2*rho0*bp)/eta2
        c4 = ((rho0*(rho0+1)+q2*q2)*a + rho0*q2*ap + rho0*rho0*bp)/eta2
        c1 = b - (rho0+1)*c2
        A = c2*rho*s + c3*rho*c + c4*(2-3*rho*sig*J)                                           # (7)
        B = c1 + (rho+1)*(c2*c - c3*s) - 3*c4*rho*rho*J
        Ap = c2*(rho*c-sig*s) - c3*(rho*s+sig*c) - 3*c4*((kap+kap*kap-sig*sig)*J + sig/rho)
        Bp = -c2*(2*rho*s+q2) + c3*(q1-2*rho*c) - 3*c4*(1-2*rho*sig*J)
        g = rho0*z; gp = -q2*z + vz/(k*rho0); G = g*c + gp*s; Gp = -g*s + gp*c                 # (9)
        col = [A/rho, B/rho, G/rho, k*(sig*A+rho*Ap), k*(sig*B+rho*Bp), k*(sig*G+rho*Gp)]      # (8), (9)
        if j in (0, 1, 3, 4): col[2] = mpf(0); col[5] = mpf(0)                                 # (10): the other 20 entries are 0
        else: col[0] = col[1] = col[3] = col[4] = mpf(0)
        for i in range(6): M[i][j] = col[i]
    return M

def ya_job(job):
    """one eccentric-matrix case: the doubles, the 36 numbers of (1)-(10) at those doubles, and S against the exact linearization"""
    block, fam, mu_s, kind, size, e, orient, nu, label, x = job
    mu = mpf(mu_s)
    r, v = state_d(mu, kind, size, e, orient, nu)
    n = mean_motion(mu, r, v)                      # from the doubles' own energy, many digits
    dt = mpf(float(x/n))                           # the stored double dt
    r1, v1 = step(mu, r, v, dt)
    M = printed(mu, r, v, r1, dt)
    E = exact_lin(mu, r, v, dt)
    S = max(scaled_err(M, E, n))
    return {'block': block, 'family': fam, 'e': e, 'anomalyDeg': nu, 'nDtLabel': label, 'nDt': f64(x), 'mu': f64(mu),
            'target': {'r': vec(r), 'v': vec(v)}, 'dt': f64(dt), 'n': f64(n),
            'matrix': [f64(M[i][j]) for i in range(6) for j in range(6)]}, float(mp.log10(S)) if S != 0 else -999.0

def cw_job(job):
    fam, mu_s, n_d, orient, label, x = job
    mu = mpf(mu_s); n = mpf(n_d)
    dt = mpf(float(x/n))
    a = mp.cbrt(mu/(n*n))
    r, v = elements_to_state(mu, a, 0, orient[0], orient[1], orient[2], 0)       # circular target at 140 digits (not rounded)
    E = exact_lin(mu, r, v, dt)
    C = cw(n, dt)
    S = max(scaled_err(C, E, n))
    return {'family': fam, 'nDtLabel': label, 'nDt': f64(x), 'n': n_d, 'dt': f64(dt),
            'matrix': [f64(E[i][j]) for i in range(6) for j in range(6)]}, float(mp.log10(S))

def kepler_job(job):
    fam, mu_s, kind, size, e, orient, name, rel, rev = job
    mu = mpf(mu_s)
    r, v = state_d(mu, kind, size, e, orient, 135)
    n = mean_motion(mu, r, v)
    dt = mpf(float(rev*TWO_PI/n))
    out = relative_kepler(mu, r, v, [mpf(c) for c in rel], dt)
    return {'family': fam, 'e': e, 'anomalyDeg': 135, 'start': name, 'revolutions': rev, 'mu': f64(mu),
            'target': {'r': vec(r), 'v': vec(v)}, 'rel': [float(c) for c in rel], 'dt': f64(dt), 'n': f64(n),
            'exact': [f64(c) for c in out]}

def g17(x):
    s = '%.17g' % x
    return s
def dump(o, indent, level=0):
    """a small JSON writer: floats with 17 significant digits"""
    nl = '\n' + ' '*(indent*(level+1)) if indent else ''
    end = '\n' + ' '*(indent*level) if indent else ''
    sep = ',' if indent else ','
    if isinstance(o, dict):
        return '{' + sep.join(nl + json.dumps(k) + (': ' if indent else ':') + dump(v, indent, level+1) for k, v in o.items()) + end + '}'
    if isinstance(o, list):
        return '[' + sep.join(nl + dump(v, indent, level+1) for v in o) + end + ']'
    if isinstance(o, bool): return 'true' if o else 'false'
    if isinstance(o, int): return str(o)
    if isinstance(o, float): return g17(o)
    if isinstance(o, str): return json.dumps(o)
    raise TypeError(type(o))

if __name__ == '__main__':
    OUT = os.environ['P3_OUT']
    rng = np.random.default_rng(20261209)
    orient = {}
    for name, mu_s, kind, size in FAMILIES:                 # the 28 draws: family in order, the seven e in order
        for e in ES:
            orient[(name, e)] = [float(x) for x in rng.uniform(0.1, 3.0, 3)]   # inclination, node, argument of perigee
    # the same 28 x 3 numbers come out of 84 scalar draws (checked here, so "three numbers per draw" is not a guess)
    rng2 = np.random.default_rng(20261209)
    assert all(orient[(name, e)] == [float(rng2.uniform(0.1, 3.0)) for _ in range(3)] for name, mu_s, kind, size in FAMILIES for e in ES)

    ya_jobs = []
    for name, mu_s, kind, size in FAMILIES:
        for e in ES:
            for nu in ANOMS:
                for label, x in YA_NDT:
                    ya_jobs.append(('ya', name, mu_s, kind, size, e, orient[(name, e)], nu, label, x))
    for name, mu_s, kind, size in FAMILIES:
        for e in ('0.1', '0.728312'):
            for nu in ANOMS:
                ya_jobs.append(('ya', name, mu_s, kind, size, e, orient[(name, e)], nu, '1e-6', mpf('1e-6')))
    back_jobs = [('yaBackwards', name, mu_s, kind, size, '0.3', orient[(name, '0.3')], 135, label, x)
                 for name, mu_s, kind, size in FAMILIES for label, x in (('-2', mpf(-2)), ('-7.3', mpf('-7.3')))]
    cw_jobs = []
    for name, mu_s, kind, size in FAMILIES:
        n_d = float(mp.sqrt(mpf(mu_s)/semi_major(kind, size, '0')**3))
        for label, x in CW_NDT:
            cw_jobs.append((name, mu_s, n_d, orient[(name, '0')], label, x))
    kep_jobs = [(name, mu_s, kind, size, e, orient[(name, e)], rn, rel, rev) for name, mu_s, kind, size in FAMILIES
                for e in ('0', '0.1', '0.728312') for rn, rel in KEPLER_RELS for rev in REVS]

    # coordinates: sequential (the generator's stream goes on after the 28 draws)
    coords = []
    for name, mu_s, kind, size in FAMILIES:
        mu = mpf(mu_s)
        for e in ('0', '0.3'):
            r, v = state_d(mu, kind, size, e, orient[(name, e)], 135)
            for sep in SEPS:
                for kdir in range(3):
                    dp = rng.normal(size=3); dp = dp/np.linalg.norm(dp)
                    dv = rng.normal(size=3); dv = dv/np.linalg.norm(dv)
                    rel_nom = [float(sep*c) for c in dp] + [float(1e-3*sep*c) for c in dv]
                    rc, vc = absolute_state(r, v, [mpf(c) for c in rel_nom])
                    rc = [mpf(float(c)) for c in rc]; vc = [mpf(float(c)) for c in vc]           # the chaser as doubles
                    rel_ref = relative_state(r, v, rc, vc)                                       # many digits
                    rel_d = [mpf(float(c)) for c in rel_ref]                                     # that relative state as doubles
                    ra, va = absolute_state(r, v, rel_d)                                         # many-digit chaser of the rounded rel
                    coords.append({'family': name, 'e': e, 'anomalyDeg': 135, 'separation': sep, 'mu': f64(mu),
                                   'target': {'r': vec(r), 'v': vec(v)}, 'chaser': {'r': vec(rc), 'v': vec(vc)},
                                   'rel': [f64(c) for c in rel_ref], 'chaserOfRel': {'r': vec(ra), 'v': vec(va)}})

    with Pool(4) as pool:
        ya_out = pool.map(ya_job, ya_jobs, chunksize=4)
        back_out = pool.map(ya_job, back_jobs, chunksize=1)
        cw_out = pool.map(cw_job, cw_jobs, chunksize=4)
        kep_out = pool.map(kepler_job, kep_jobs, chunksize=8)
    worst_ya = max(s for _, s in ya_out); worst_back = max(s for _, s in back_out); worst_cw = max(s for _, s in cw_out)
    assert worst_ya < -60 and worst_back < -60, 'formulas (1)-(10) are not the exact linearization to 1e-60'
    fam_json = [{'name': name, 'mu': float(mu_s), ('perigeeRadius' if kind == 'rp' else 'semiMajorAxis'): float(size)} for name, mu_s, kind, size in FAMILIES]
    strip = lambda c: {k: v for k, v in c.items() if k != 'block'}
    fixture = {'families': fam_json,
               'orientations': [{'family': k[0], 'e': k[1], 'inclination': v[0], 'node': v[1], 'argumentOfPerigee': v[2]} for k, v in orient.items()],
               'ya': [strip(c) for c, _ in ya_out], 'yaBackwards': [strip(c) for c, _ in back_out],
               'cw': [c for c, _ in cw_out], 'coordinates': coords, 'kepler': kep_out}
    pretty = dump(fixture, 1); compact = dump(fixture, 0)
    assert json.loads(pretty) == json.loads(compact)
    open(os.path.join(OUT, 'fixture.json'), 'w').write(pretty + '\n')
    print('cases: ya', len(fixture['ya']), '| yaBackwards', len(fixture['yaBackwards']), '| cw', len(fixture['cw']),
          '| coordinates', len(fixture['coordinates']), '| kepler', len(fixture['kepler']))
    assert [len(fixture[k]) for k in ('ya', 'yaBackwards', 'cw', 'coordinates', 'kepler')] == [360, 8, 48, 120, 144]
    print('orientation draws:', len(orient))
    print(f'formulas (1)-(10) against the exact linearization, form S, log10 of the worst: ya {worst_ya:.1f} | yaBackwards {worst_back:.1f}   (asserted below -60)')
    by = {}
    for c, s in ya_out: by[(c['family'], c['e'])] = max(by.get((c['family'], c['e']), -999), s)
    print('   per family and e (log10):')
    for name, _, _, _ in FAMILIES: print('     ', name, ' '.join(f'e {e}: {by[(name, e)]:.1f}' for e in ES))
    print(f'Clohessy-Wiltshire as printed against the stored exact linearization of the cw cases, form S, log10 of the worst: {worst_cw:.1f}')
    print('size of fixture.json: indent=1', len(pretty)+1, 'bytes | compact', len(compact), 'bytes   (floats with 17 significant digits)')
    print('smallest perigee radius among the targets (m):', {name: f64(min(semi_major(kind, size, e)*(1-mpf(e)) for e in ES)) for name, mu_s, kind, size in FAMILIES})
    print("""GUESSES (the plan's Step 1 text does not settle these; the choice made here):
 G1 dt of a `ya`, `yaBackwards` case: (the nominal n dt, with pi at 140 digits) / (the many-digit mean motion of the case's doubles), rounded once.
    Not said: whether dt comes from the stored double n, from the many-digit n of the doubles, or from the nominal a.
 G2 `cw`: n is the nominal sqrt(mu / a^3) of the family's e = 0 orbit (a = perigee radius or a), rounded to a double; the text says
    "n of each family's e = 0 orbit" without saying from which state or energy.  dt = (nominal n dt) / (the stored double n), rounded once.
 G3 `cw`: the circular target has the orientation draw of its (family, e = 0) and starts at argument of latitude 0; the text gives neither
    (they change the stored numbers only below 1e-80).  The entries the closed form prints as 0 are stored as the quotient gives them (about 1e-90), not as 0.
 G4 `coordinates`: a seeded direction is a vector of three standard normals (Generator.normal(size=3)) divided by its length; per case first the
    direction of the offset, then the direction of the rate; loop order family, e (0 then 0.3), separation, direction 1..3.
 G5 `coordinates`: the offset and the rate are components in the target's frame (a relative state), from which the chaser is formed at 140 digits
    and rounded; "anomaly 135 deg" is taken to apply to e = 0 as well (as an angle from the drawn perigee direction).
 G6 `coordinates`: one stored `rel` serves both halves: it is the many-digit relative state of (target, chaser), and, read as doubles, the input
    whose many-digit chaser is stored as `chaserOfRel`.
 G7 `kepler`: a revolution is 2 pi / n with n the many-digit mean motion of the target's doubles; dt rounded once.  "a quarter, one and five" = 0.25, 1, 5.
 G8 for e = 0 the three "start anomalies" are angles from the drawn perigee direction; nDt is stored as the double nearest the nominal value.
 G9 the names of the JSON fields (the text lists what is stored, not the keys); a vector is {x, y, z} as the common rules say.""")

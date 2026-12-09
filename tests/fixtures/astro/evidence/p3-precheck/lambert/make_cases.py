"""Builds cases.json: (a) the 120 audit geometries, (b) 68 further problems.

A "problem" is (mu, r1, r2, dt, way).  way = 'short' (transfer angle = angle
between r1 and r2, < 180 deg) or 'long' (360 deg minus it), or for exactly
antiparallel vectors 'hz+' / 'hz-' (orbit normal +z / -z).  `prograde` is the
same thing expressed the way the libraries take it (h_z > 0).
Every problem is asked for the listed (N, branch) "slots".
"""
import json, math, os
from mpmath import mp, mpf
import mp_lambert as L

MU_APP = 3.986004418e14      # src/physics/constants.ts MU_EARTH (present file)
R_EARTH_APP = 6378137.0      # same file, R_EARTH
MU_B = 3.986004415e14
LEO, GEO, MEO, SSO = 6778137.0, 42164000.0, 26560000.0, 7178137.0

problems = []

# ---- (a) audit packet: solver-boundary-check.mjs lines 86-92 ----------------
audit_results = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../../../docs/audit-2026-09-29/audit-2026-09-29/solver-boundary-results.json')))['lambert']
k = 0
r0 = [R_EARTH_APP + 400e3, 0.0, 0.0]
for degrees in [0, .000001, .001, .1, 1, 179, 179.9, 179.999, 179.999999, 180]:
    for dt in [60, 600, 2800, 5400, 86400, 30 * 86400]:
        for longWay in [False, True]:
            angle = degrees * math.pi / 180
            r2 = [(R_EARTH_APP + 700e3) * math.cos(angle), (R_EARTH_APP + 700e3) * math.sin(angle), 0.0]
            row = audit_results[k]
            assert (row['degrees'], row['dt'], row['longWay']) == (degrees, dt, longWay)
            problems.append(dict(id='A%03d' % k, group='audit', mu=MU_APP, r1=r0, r2=r2, dt=float(dt),
                                 way='long' if longWay else 'short', prograde=not longWay,
                                 degrees=degrees, longWay=longWay, app_result=row['result'],
                                 app_v1=[row['v1'][c] for c in 'xyz'] if 'v1' in row else None,
                                 slots=[[0, None]]))
            k += 1
assert k == 120

# ---- (b) further problems ---------------------------------------------------
ALL = [[0, None], [1, 'left'], [1, 'right'], [2, 'left'], [2, 'right'], [3, 'left'], [3, 'right']]

def vec(R, theta_deg, inc_deg=0.0, node_deg=0.0):
    t, i, o = (math.radians(q) for q in (theta_deg, inc_deg, node_deg))
    x, y, z = math.cos(t), math.sin(t) * math.cos(i), math.sin(t) * math.sin(i)
    return [R * (x * math.cos(o) - y * math.sin(o)), R * (x * math.sin(o) + y * math.cos(o)), R * z]

def add(tag, Ra, Rb, theta, dt, prograde, inc=0.0, node=0.0, note='', exact180=False):
    r1 = vec(Ra, 0.0, inc, node)
    r2 = [-Rb, 0.0, 0.0] if exact180 else vec(Rb, theta, inc, node)
    cz = r1[0] * r2[1] - r1[1] * r2[0]
    if exact180:
        assert r1[1] == 0 and r1[2] == 0
        way = 'hz+' if prograde else 'hz-'
    else:
        assert cz != 0
        way = 'short' if (cz > 0) == prograde else 'long'
    p = dict(id='B%03d' % len([q for q in problems if q['group'] != 'audit']), group=tag, mu=MU_B, r1=r1, r2=r2,
             dt=float(dt), way=way, prograde=prograde, theta_deg=theta, inc_deg=inc, note=note, slots=ALL)
    problems.append(p)
    return p

for theta in (60, 120, 240, 300):
    for dt in (40000.0, 200000.0):
        for pro in (True, False):
            add('general', LEO, GEO, theta, dt, pro)
for inc, (Ra, Rb) in ((28.5, (LEO, GEO)), (63.4, (SSO, MEO)), (98.0, (GEO, LEO))):
    for theta in (75, 260):
        for pro in (True, False):
            add('inclined', Ra, Rb, theta, 150000.0, pro, inc=inc, node=40.0)
for theta in (179.9, 180, 180.1):
    for pro in (True, False):
        add('near180', LEO, GEO, theta, 200000.0, pro, exact180=(theta == 180))
for theta in (179.9, 180.1):
    add('near180', LEO, GEO, theta, 200000.0, True, inc=28.5, node=40.0)
for theta in (0.1, 0.001, 359.9, 359.999):
    add('near0-360', LEO, GEO, theta, 200000.0, True)
for theta in (0.1, 359.9):
    add('near0-360', LEO, GEO, theta, 200000.0, False)

def dt_min(p, N):
    s = L.solve(p['mu'], p['r1'], p['r2'], 1.0, N, 'left', long_way=(p['way'] == 'long'))
    return s['dt_min']

def edge(Ra, Rb, theta, pro, N, rel, inc=0.0, node=0.0):
    probe = dict(mu=MU_B, r1=vec(Ra, 0.0, inc, node), r2=vec(Rb, theta, inc, node))
    cz = probe['r1'][0] * probe['r2'][1] - probe['r1'][1] * probe['r2'][0]
    probe['way'] = 'short' if (cz > 0) == pro else 'long'
    dm = dt_min(probe, N)
    dt = float(dm * (1 + mpf(rel)))
    p = add('tmin-edge', Ra, Rb, theta, dt, pro, inc=inc, node=node,
            note='dt = dt_min(N=%d) * (1 %+.0e); dt_min = %s s' % (N, rel, mp.nstr(dm, 25)))
    p['edge_N'] = N; p['edge_rel'] = rel
for N in (1, 2, 3):
    for rel in (1e-6, -1e-6, 1e-12, -1e-12):
        edge(LEO, GEO, 120, True, N, rel)
for rel in (1e-9, -1e-9):
    edge(LEO, GEO, 120, False, 1, rel)
for rel in (1e-9, -1e-9):
    edge(LEO, GEO, 75, True, 2, rel, inc=28.5, node=40.0)

add('n0-special', LEO, GEO, 120, 3000.0, True, note='hyperbolic')
add('n0-special', LEO, GEO, 120, 600.0, True, note='strongly hyperbolic')
add('n0-special', LEO, GEO, 240, 2500.0, True, note='hyperbolic, long way')
add('n0-special', LEO, GEO, 179.9, 4000.0, True, note='hyperbolic near 180')
add('n0-special', LEO, GEO, 10, 2592000.0, True, note='30 days: high-eccentricity ellipse')
# parabolic time for theta = 120, short way
with mp.workdps(60):
    g = L.geometry(vec(LEO, 0), vec(GEO, 120), False)
    tpar = (2 * (1 - g['lam'] ** 3) / 3) / mp.sqrt(2 * mpf(MU_B) / g['s'] ** 3)
for rel, nm in ((0, 'parabolic time rounded to a double'), (1e-9, 'parabolic*(1+1e-9): barely elliptic'), (-1e-9, 'parabolic*(1-1e-9): barely hyperbolic')):
    add('n0-special', LEO, GEO, 120, float(tpar * (1 + mpf(rel))), True, note=nm)
add('n0-special', 7000000.0, 7000000.0, 90, 1000.0, False, note='equal radii, long way, hyperbolic')
add('n0-special', SSO, MEO, 150, 900.0, True, inc=63.4, node=40.0, note='hyperbolic inclined')

json.dump(problems, open('cases.json', 'w'), indent=1)
from collections import Counter
print(len(problems), Counter(p['group'] for p in problems), 'slots', sum(len(p['slots']) for p in problems))

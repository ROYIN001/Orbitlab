"""E-1's own extra problems, in the catalogue's format, with their many-digit answers (the repository's run_mp.do).

  (1) 6 heliocentric problems (mu of the Sun, radii of 0.7 to 5.2 au): every catalogue problem uses an Earth value,
      so a solver that ignores mu altogether is only exposed by these.              group 'helio'
  (2) times within a few units in the last place of a minimum time, and at relative 1e-15 ... 1e-9 of it,
      for 5 geometries: what can a double implementation decide at the edge?         group 'tmin-ulp'

Writes $P3_OUT/extra_cases.json and $P3_OUT/extra_catalogue.json.  No random numbers.
"""
import json, math, os, sys, time
from multiprocessing import Pool
from e1common import OUT
from mpmath import mp, mpf
import mp_lambert as L
from run_mp import do

MU_SUN = 1.32712440018e20
MU_B = 3.986004415e14
AU = 1.495978707e11
LEO, GEO = 6778137.0, 42164000.0
ALL = [[0, None], [1, 'left'], [1, 'right'], [2, 'left'], [2, 'right'], [3, 'left'], [3, 'right']]
DAY = 86400.0
problems = []


def vec(R, theta_deg, inc_deg=0.0, node_deg=0.0):
    t, i, o = (math.radians(q) for q in (theta_deg, inc_deg, node_deg))
    x, y, z = math.cos(t), math.sin(t) * math.cos(i), math.sin(t) * math.sin(i)
    return [R * (x * math.cos(o) - y * math.sin(o)), R * (x * math.sin(o) + y * math.cos(o)), R * z]


def way_of(r1, r2, prograde):
    cz = r1[0] * r2[1] - r1[1] * r2[0]
    assert cz != 0
    return 'short' if (cz > 0) == prograde else 'long'


def add(pid, group, mu, Ra, Rb, theta, dt, prograde, inc=0.0, node=0.0, note='', slots=ALL, **more):
    r1 = vec(Ra, 0.0, inc, node); r2 = vec(Rb, theta, inc, node)
    p = dict(id=pid, group=group, mu=mu, r1=r1, r2=r2, dt=float(dt), way=way_of(r1, r2, prograde), prograde=prograde,
             theta_deg=theta, inc_deg=inc, note=note, slots=slots)
    p.update(more)
    problems.append(p)
    return p


add('H000', 'helio', MU_SUN, AU, 1.524 * AU, 75, 180 * DAY, True, note='Earth to Mars, short')
add('H001', 'helio', MU_SUN, AU, 1.524 * AU, 150, 259 * DAY, True, inc=1.85, node=49.6, note='near Hohmann, inclined')
add('H002', 'helio', MU_SUN, AU, 1.524 * AU, 210, 400 * DAY, True, note='long way')
add('H003', 'helio', MU_SUN, AU, 0.723 * AU, 120, 1000 * DAY, True, inc=3.4, node=76.7, note='to Venus, several revolutions fit')
add('H004', 'helio', MU_SUN, AU, 1.01 * AU, 90, 1500 * DAY, False, note='retrograde, several revolutions fit')
add('H005', 'helio', MU_SUN, AU, 5.203 * AU, 100, 900 * DAY, True, inc=23.4, node=40.0, note='to Jupiter')

# ---- times at a minimum time -------------------------------------------------
GEOMS = [('E0', 120, True, 1, 0.0, 0.0), ('E1', 120, True, 2, 0.0, 0.0), ('E2', 120, True, 3, 0.0, 0.0),
         ('E3', 120, False, 1, 0.0, 0.0), ('E4', 75, True, 2, 28.5, 40.0)]
ULPS = [-64, -16, -4, -2, -1, 0, 1, 2, 4, 16, 64]
RELS = [-1e-9, -1e-10, -1e-12, -1e-13, -1e-14, -1e-15, 1e-15, 1e-14, 1e-13, 1e-12, 1e-10, 1e-9]
for tag, theta, pro, N, inc, node in GEOMS:
    r1 = vec(LEO, 0.0, inc, node); r2 = vec(GEO, theta, inc, node)
    way = way_of(r1, r2, pro)
    s = L.solve(MU_B, r1, r2, 1.0, N, 'left', long_way=(way == 'long'))
    dm = s['dt_min']
    base = float(dm)
    k = 0
    for u in ULPS:
        dt = base
        for _ in range(abs(u)):
            dt = math.nextafter(dt, math.inf if u > 0 else -math.inf)
        add('%s%02d' % (tag, k), 'tmin-ulp', MU_B, LEO, GEO, theta, dt, pro, inc=inc, node=node,
            note='dt = double(dt_min(N=%d)) %+d ulp' % (N, u), slots=[[N, 'left'], [N, 'right']],
            edge_N=N, edge_ulps=u, dt_min=mp.nstr(dm, 40))
        k += 1
    for rel in RELS:
        dt = float(dm * (1 + mpf(rel)))
        add('%s%02d' % (tag, k), 'tmin-ulp', MU_B, LEO, GEO, theta, dt, pro, inc=inc, node=node,
            note='dt = dt_min(N=%d) * (1 %+.0e)' % (N, rel), slots=[[N, 'left'], [N, 'right']],
            edge_N=N, edge_rel=rel, dt_min=mp.nstr(dm, 40))
        k += 1

if __name__ == '__main__':
    t0 = time.time()
    with Pool(4) as pool:
        res = dict(pool.map(do, problems, chunksize=2))
    json.dump(problems, open(os.path.join(OUT, 'extra_cases.json'), 'w'), indent=1)
    json.dump(res, open(os.path.join(OUT, 'extra_catalogue.json'), 'w'), indent=1)
    from collections import Counter
    print(len(problems), 'problems', dict(Counter(p['group'] for p in problems)), 'in %.0f s' % (time.time() - t0))
    for p in problems:
        if p['group'] == 'helio':
            st = ['%s:%s' % (k.split('|', 1)[1], e['status']) for k, e in res[p['id']].items() if k.startswith(p['way'])]
            print(p['id'], p['way'], p['note'], ' '.join(st))
    c = Counter()
    for p in problems:
        if p['group'] == 'tmin-ulp':
            e = res[p['id']]['%s|%d|left' % (p['way'], p['edge_N'])]
            above = mpf(p['dt']) >= mpf(p['dt_min'])
            assert (e['status'] == 'ok') == above
            c[(p['id'][:2], 'has answer' if above else 'below')] += 1
    for k, v in sorted(c.items()):
        print(k, v)

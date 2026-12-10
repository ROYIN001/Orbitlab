"""A seeded random sample of 360 further problems, to try the proposed bounds on problems they were not fitted to,
and to place the thresholds on the angle and on dt / minimumTime.  The model of the fixture generator proposed for
the plan.  random.Random(20261209) (Python's Mersenne Twister), draws in the order written below.

  sample-gen   200  angle uniform in 5..175 degrees, either way, slots N = 0..3 both branches
  sample-180    60  angle = 180 - 10^U(-6, 1) degrees, random plane (not aligned with an axis)
  sample-0      40  angle = 10^U(-6, 1) degrees
  sample-tmin   60  dt = minimumTime(N) * (1 + 10^-k), k = 1..12, N = 1..3, slots (N, left), (N, right)
Centre: Earth (mu 3.986004415e14, radii 6.6e6..5e7 m), Sun (1.32712440018e20, 0.3..5.5 au) or Moon (4.9028e12,
1.8e6..2e7 m), with weights 6:2:2.  Radii log-uniform.  The plane: two Gaussian vectors, orthonormalised.
dt = T * sqrt(s^3 / (2 mu)) with T = 10^U(-1, 1.5) (Izzo's non-dimensional time, 0.1 to 32: up to 10 revolutions fit).
Many-digit answers by the repository's mp_lambert.solve, the problem's own way only.
Writes $P3_OUT/sample_cases.json and $P3_OUT/sample_catalogue.json.
"""
import json, math, os, random, time
from multiprocessing import Pool
from e1common import OUT
from mpmath import mp, mpf
import mp_lambert as L
from common import kepler_residual, S

AU = 1.495978707e11
BODIES = [('earth', 3.986004415e14, 6.6e6, 5.0e7)] * 6 + [('sun', 1.32712440018e20, 0.3 * AU, 5.5 * AU)] * 2 + [('moon', 4.9028e12, 1.8e6, 2.0e7)] * 2
ALL = [[0, None], [1, 'left'], [1, 'right'], [2, 'left'], [2, 'right'], [3, 'left'], [3, 'right']]
rng = random.Random(20261209)


def unit(v):
    n = math.sqrt(sum(q * q for q in v))
    return [q / n for q in v]


def geometry(theta_deg):
    name, mu, lo, hi = rng.choice(BODIES)
    Ra = math.exp(rng.uniform(math.log(lo), math.log(hi)))
    Rb = math.exp(rng.uniform(math.log(lo), math.log(hi)))
    e1 = unit([rng.gauss(0, 1) for _ in range(3)])
    w = [rng.gauss(0, 1) for _ in range(3)]
    d = sum(w[i] * e1[i] for i in range(3))
    e2 = unit([w[i] - d * e1[i] for i in range(3)])
    t = math.radians(theta_deg)
    r1 = [Ra * q for q in e1]
    r2 = [Rb * (math.cos(t) * e1[i] + math.sin(t) * e2[i]) for i in range(3)]
    way = rng.choice(['short', 'long'])
    c = math.dist(r1, r2); s = (Ra + Rb + c) / 2
    return name, mu, r1, r2, way, s


problems = []


def add(group, theta, slots=ALL, **more):
    name, mu, r1, r2, way, s = geometry(theta)
    T = 10 ** rng.uniform(-1, 1.5)
    p = dict(id='S%03d' % len(problems), group=group, body=name, mu=mu, r1=r1, r2=r2, dt=T * math.sqrt(s ** 3 / (2 * mu)),
             way=way, theta_deg=theta, slots=slots)
    p.update(more)
    problems.append(p)
    return p


for _ in range(200):
    add('sample-gen', rng.uniform(5, 175))
for _ in range(60):
    add('sample-180', 180 - 10 ** rng.uniform(-6, 1))
for _ in range(40):
    add('sample-0', 10 ** rng.uniform(-6, 1))
for _ in range(60):
    N = rng.choice([1, 2, 3]); k = rng.randint(1, 12)
    p = add('sample-tmin', rng.uniform(5, 175), slots=[[N, 'left'], [N, 'right']], edge_N=N, edge_rel=10.0 ** -k)
    dm = L.solve(p['mu'], p['r1'], p['r2'], 1.0, N, 'left', long_way=(p['way'] == 'long'))['dt_min']
    p['dt'] = float(dm * (1 + mpf(10) ** -k))
    while mpf(p['dt']) < dm:                      # keep it on the side that has an answer
        p['dt'] = math.nextafter(p['dt'], math.inf)


def do(p):
    out = {}
    for N, br in p['slots']:
        s = L.solve(p['mu'], p['r1'], p['r2'], p['dt'], N, br, long_way=(p['way'] == 'long'))
        e = dict(status=s['status'], reason=s.get('reason'), degenerate=s.get('degenerate'))
        for k in ('lam', 'T', 'x', 'a', 'e', 'rp', 'min_radius_on_arc', 'x_min', 'T_min', 'dt_min'):
            if s.get(k) is not None:
                e[k] = S(s[k], 40)
        if 'passes_periapsis' in s:
            e['passes_periapsis'] = s['passes_periapsis']
        if s['status'] == 'ok':
            e['v1'] = [S(q) for q in s['v1']]; e['v2'] = [S(q) for q in s['v2']]
            dr, dv = kepler_residual(p['mu'], p['r1'], e['v1'], p['dt'], p['r2'], e['v2'])
            e['kepler_dr_m'] = S(dr, 5); e['kepler_dv_ms'] = S(dv, 5)
        out['%s|%d|%s' % (p['way'], N, br)] = e
    return p['id'], out


if __name__ == '__main__':
    t0 = time.time()
    with Pool(4) as pool:
        res = dict(pool.map(do, problems, chunksize=2))
    json.dump(problems, open(os.path.join(OUT, 'sample_cases.json'), 'w'), indent=1)
    json.dump(res, open(os.path.join(OUT, 'sample_catalogue.json'), 'w'), indent=1)
    from collections import Counter
    c = Counter(); worst = mpf(0)
    for p in problems:
        for k, e in res[p['id']].items():
            c[(p['group'], 'N0' if '|0|' in k else 'N>=1', e['status'])] += 1
            if e['status'] == 'ok':
                worst = max(worst, mpf(e['kepler_dr_m']) / mp.sqrt(sum(mpf(q) ** 2 for q in p['r2'])))
    print(len(problems), 'problems,', sum(len(p['slots']) for p in problems), 'slots, %.0f s' % (time.time() - t0))
    print(dict(Counter(p['body'] for p in problems)))
    for k, v in sorted(c.items()):
        print(k, v)
    print('worst many-digit Kepler residual of a many-digit answer, relative to |r2|: %s' % mp.nstr(worst, 3))

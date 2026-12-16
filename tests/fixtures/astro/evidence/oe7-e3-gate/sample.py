"""The gate's own start states for E-3 (OE-7 Task 1): seeded, from a sampler that is not the fixture's.
python sample.py > e3-gate-states.json"""
import json, math, random
GM = 3.986004415e14; RE = 6378136.3
rng = random.Random(20261216_3)
def state(a, e, i, raan, argp, M):
    E = M
    for _ in range(60): E -= (E - e * math.sin(E) - M) / (1 - e * math.cos(E))
    nu = 2 * math.atan2(math.sqrt(1 + e) * math.sin(E / 2), math.sqrt(1 - e) * math.cos(E / 2))
    p = a * (1 - e * e); r = p / (1 + e * math.cos(nu))
    rp = [r * math.cos(nu), r * math.sin(nu), 0.0]
    vp = [-math.sqrt(GM / p) * math.sin(nu), math.sqrt(GM / p) * (e + math.cos(nu)), 0.0]
    cO, sO, ci, si, cw, sw = math.cos(raan), math.sin(raan), math.cos(i), math.sin(i), math.cos(argp), math.sin(argp)
    R = [[cO * cw - sO * sw * ci, -cO * sw - sO * cw * ci, sO * si], [sO * cw + cO * sw * ci, -sO * sw + cO * cw * ci, -cO * si], [sw * si, cw * si, ci]]
    rot = lambda v: [sum(R[k][j] * v[j] for j in range(3)) for k in range(3)]
    return rot(rp), rot(vp)
kinds = [('low', (350e3, 1400e3), (0.0, 0.02), (1.0, 1.5)), ('low', (350e3, 1400e3), (0.0, 0.02), (0.5, 1.0)), ('low', (350e3, 1400e3), (0.0, 0.02), (1.0, 2.0)),
         ('medium', (8000e3, 24000e3), (0.0, 0.05), (2.0, 3.0)), ('high', (33000e3, 38000e3), (0.0, 0.01), (2.0, 3.0)),
         ('eccentric', (400e3, 1200e3), (0.3, 0.74), (1.0, 2.0)), ('eccentric', (400e3, 1200e3), (0.3, 0.74), (1.5, 2.5)), ('eccentric', (400e3, 1200e3), (0.55, 0.74), (2.0, 3.0))]
cases = []
for n, (kind, hp, ee, days) in enumerate(kinds):
    e = rng.uniform(*ee); rp = RE + rng.uniform(*hp); a = rp / (1 - e)
    i = math.radians(rng.uniform(2, 110)); raan, argp, M = (rng.uniform(0, 2 * math.pi) for _ in range(3))
    span = round(rng.uniform(*days) * 4) * 21600
    r0, v0 = state(a, e, i, raan, argp, M)
    cases.append({'name': f'gate-{n + 1}', 'kind': kind, 'elements': {'a': a, 'e': e, 'i_deg': math.degrees(i), 'raan_deg': math.degrees(raan), 'argp_deg': math.degrees(argp), 'M_deg': math.degrees(M)},
                  'r0': r0, 'v0': v0, 'spanSeconds': span, 'times': [21600 * (k + 1) for k in range(span // 21600)],
                  'levels': ['A', 'C', 'D'] + (['G'] if kind == 'low' and n < 2 else [])})
print(json.dumps({'note': "E-3 gate: start states in GCRF (m, m/s) at the epoch of PF-16's `station`, flown with `station`'s spacecraft and atmosphere and the reference's constants and Earth orientation; levels as PF-16's. Matrices wanted at each of `times` (s).", 'seed': '20261216_3', 'cases': cases}, indent=1))

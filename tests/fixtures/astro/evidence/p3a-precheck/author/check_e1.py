"""The author's own check of two things Task 2 prints, sharing no code with the helper's double solver: (a) the closed
form for Izzo's x from an answer; (b) the rule that says whether an arc of zero revolutions passes periapsis, against
the time from periapsis at r1 found from the classical anomalies in many digits. Reads cases.json and mp_catalogue.json of a catalogue run
(P3_CAT) and uses only mp_kepler.py of the Lambert evidence folder."""
import json, os, sys
from mpmath import mp, mpf, sqrt
sys.path.insert(0, os.path.join(os.environ['P3_REPO'], 'tests/fixtures/astro/evidence/p3-precheck/lambert'))
import mp_kepler as K
mp.dps = 60
cat = os.environ['P3_CAT']
P = {p['id']: p for p in json.load(open(os.path.join(cat, 'cases.json')))}
C = json.load(open(os.path.join(cat, 'mp_catalogue.json')))
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def norm(a): return sqrt(dot(a, a))
def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
cat_diff = 0; worst_x = mpf(0); n_x = 0; n_arc = 0; bad_arc = []; worst_arc = mpf(0)
for pid, slots in C.items():
    p = P[pid]; mu = mpf(p['mu']); r1 = [mpf(x) for x in p['r1']]; r2 = [mpf(x) for x in p['r2']]; dt = mpf(p['dt'])
    R1, R2 = norm(r1), norm(r2)
    for key, a in slots.items():
        if a.get('status') != 'ok' or a.get('degenerate'): continue
        way, N, branch = key.split('|'); N = int(N)
        if way not in ('short', 'long'): continue
        v1 = [mpf(x) for x in a['v1']]; v2 = [mpf(x) for x in a['v2']]
        # (a) x from the answer
        c = norm([y - x for x, y in zip(r1, r2)]); s = (R1 + R2 + c) / 2
        lam = sqrt(1 - c / s) * (1 if way == 'short' else -1)
        gam = sqrt(mu * s / 2); rho = (R1 - R2) / c; sig = sqrt(1 - rho * rho)
        vr1 = dot(v1, r1) / R1; h = norm(cross(r1, v1)); vt1 = h / R1
        A = vt1 * R1 / (gam * sig); B = vr1 * R1 / gam
        x = (lam * (1 - rho) * A - B) / (lam * lam * (1 - rho) + (1 + rho))
        worst_x = max(worst_x, abs(x - mpf(a['x']))); n_x += 1
        # (b) the arc of zero revolutions: fly it, find the least radius, compare with the rule
        if N != 0: continue
        vr2 = dot(v2, r2) / R2
        passes = (vr1 < 0 and vr2 > 0) or (vr1 > 0 and vr2 > 0 and R2 < R1) or (vr1 < 0 and vr2 < 0 and R2 > R1)
        energy = dot(v1, v1) / 2 - mu / R1; pp = h * h / mu; ecc = sqrt(1 + 2 * energy * pp / mu); rp = pp / (1 + ecc)
        rule = rp if passes else min(R1, R2)
        # the time from periapsis at r1, by the classical anomalies (signed: negative before periapsis)
        sma = 1 / (2 / R1 - dot(v1, v1) / mu)
        if sma > 0:
            n = sqrt(mu / sma ** 3); period = 2 * mp.pi / n
            cE = max(mpf(-1), min(mpf(1), (1 - R1 / sma) / ecc)); E = mp.acos(cE) * (1 if vr1 >= 0 else -1)
            t1 = (E - ecc * mp.sin(E)) / n
            truth = (t1 < 0 and -t1 < dt) or (t1 >= 0 and period - t1 < dt)
        else:
            n = sqrt(mu / (-sma) ** 3)
            cH = max(mpf(1), (1 - R1 / sma) / ecc); H = mp.acosh(cH) * (1 if vr1 >= 0 else -1)
            t1 = (ecc * mp.sinh(H) - H) / n
            truth = t1 < 0 and -t1 < dt
        n_arc += 1
        if truth != passes: bad_arc.append((pid, key, str(passes), str(truth)))
        if truth != bool(a['min_radius_on_arc'] is not None and abs(mpf(a['min_radius_on_arc']) - rp) <= mpf(10) ** -20 * rp + mpf(10) ** -30): cat_diff += 1
print(f'(a) the closed form for x against the catalogue: {n_x} answers, worst difference {mp.nstr(worst_x, 3)}')
print(f'(b) the rule for passing periapsis, zero revolutions, against the time from periapsis by the classical anomalies in many digits: {n_arc} arcs; the rule differs on {len(bad_arc)}; the catalogue\'s own least radius is the periapsis distance exactly where the arc passes it, and not elsewhere, except on {cat_diff} arcs')
for b in bad_arc[:12]: print('   ', b)

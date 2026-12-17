"""OE-8 Task 2's gate: the observation models of the brief's section 7 in mpmath at 50 digits, on the doubles of
cases.json (made by make_gate_cases.mjs); the partials by the text's formulas and by central differences (J2's
acceleration held at r, the central term's left to move, each component moved by 1e-15 of the length of r or v).
Writes exact.json (590 kB, not committed: it regenerates in about 30 s)."""
import json, mpmath as mp
mp.mp.dps = 50
C = mp.mpf(299792458)
D = json.load(open('cases.json'))
F = {k: mp.mpf(v) for k, v in D['field'].items()}
def vec(a): return [mp.mpf(x) for x in a]
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def sub(a, b): return [x - y for x, y in zip(a, b)]
def add(a, b): return [x + y for x, y in zip(a, b)]
def mul(a, k): return [x * k for x in a]
def norm(a): return mp.sqrt(dot(a, a))
def grav(r):
    R = norm(r); c = -F['gm'] / R**3; k = mp.mpf(1.5) * F['j2'] * F['gm'] * F['radius']**2 / R**5; z = 5 * r[2]**2 / R**2
    return [c * r[0] - k * r[0] * (1 - z), c * r[1] - k * r[1] * (1 - z), c * r[2] - k * r[2] * (3 - z)]
def down(r, v, g, R):
    tau = mp.mpf(0)
    for _ in range(60):
        d = sub(add(add(r, mul(v, -tau)), mul(g, tau * tau / 2)), R); t2 = norm(d) / C
        if abs(t2 - tau) < mp.mpf(10)**-48: tau = t2; break
        tau = t2
    d = sub(add(add(r, mul(v, -tau)), mul(g, tau * tau / 2)), R)
    return tau, d
def j2part(r):
    R = norm(r); c = -F['gm'] / R**3; g = grav(r); return [x - c * y for x, y in zip(g, r)]
def values(kind, r, v, s, gfix=None, j2fix=None):
    g = gfix if gfix is not None else grav(r)
    if j2fix is not None: g = [-F['gm'] / norm(r)**3 * x + y for x, y in zip(r, j2fix)]
    tau, d = down(r, v, g, s['r'])
    ve = sub(v, mul(g, tau)); L = norm(d); u = mul(d, 1 / L); w = sub(ve, s['v'])
    if kind == 'azel':
        E, N, U = dot(d, s['east']), dot(d, s['north']), dot(d, s['up'])
        az = mp.atan2(E, N)
        if az < 0: az += 2 * mp.pi
        return [az, mp.atan2(U, mp.sqrt(E * E + N * N))], tau
    if kind == 'range': return [L], tau
    if kind == 'rate': return [dot(u, w)], tau
    re = add(d, s['r']); tu = mp.mpf(0)
    for _ in range(60):
        DD = tau + tu; Rt = add(add(s['r'], mul(s['v'], -DD)), mul(s['a'], DD * DD / 2)); du = sub(re, Rt); t2 = norm(du) / C
        if abs(t2 - tu) < mp.mpf(10)**-48: tu = t2; break
        tu = t2
    DD = tau + tu; Rt = add(add(s['r'], mul(s['v'], -DD)), mul(s['a'], DD * DD / 2)); du = sub(re, Rt)
    Vt = sub(s['v'], mul(s['a'], DD)); Lu = norm(du); uu = mul(du, 1 / Lu)
    if kind == 'range2': return [(L + Lu) / 2], tau
    return [(dot(u, w) + dot(uu, sub(ve, Vt))) / 2], tau
def diffs(kind, r, v, s, gfix, j2fix=None):
    """central differences in 40 digits, step 1e-12 of |r| and |v|; g held fixed when gfix is given"""
    out = []
    hr, hv = norm(r) * mp.mpf(10)**-15, norm(v) * mp.mpf(10)**-15
    for j in range(6):
        h = hr if j < 3 else hv
        rp, vp, rm, vm = r[:], v[:], r[:], v[:]
        if j < 3: rp[j] += h; rm[j] -= h
        else: vp[j - 3] += h; vm[j - 3] -= h
        gp = gfix if gfix is not None else None
        a = values(kind, rp, vp, s, gp, j2fix)[0]; b = values(kind, rm, vm, s, gp, j2fix)[0]
        out.append([(x - y) / (2 * h) for x, y in zip(a, b)])
    return [out[j][i] for i in range(len(out[0])) for j in range(6)]   # rows x 6
def flight_shift(r, v, tau, steps=64):
    """carry (r, v) back by tau through the central term and J2, RK4 at 40 digits"""
    h = -tau / steps; y = r + v
    def f(y): return y[3:] + grav(y[:3])
    for _ in range(steps):
        k1 = f(y); k2 = f(add(y, mul(k1, h / 2))); k3 = f(add(y, mul(k2, h / 2))); k4 = f(add(y, mul(k3, h)))
        y = add(y, mul(add(add(k1, mul(k2, 2)), add(mul(k3, 2), k4)), h / 6))
    return y
out = []
for c in D['cases']:
    s = {k: vec(c['site_'][k]) for k in ('r', 'v', 'a', 'east', 'north', 'up')}
    r, v = vec(c['sat']['r']), vec(c['sat']['v']); g = grav(r)
    row = {'site': c['site'], 'orbit': c['orbit'], 'el': c['el']}
    for kind in ('azel', 'range', 'rate', 'range2', 'rate2'):
        val, tau = values(kind, r, v, s)
        row[kind] = {'value': [mp.nstr(x, 30) for x in val], 'tau': mp.nstr(tau, 30),
                     'diff_gfixed': [mp.nstr(x, 20) for x in diffs(kind, r, v, s, g)],
                     'diff_full': [mp.nstr(x, 20) for x in diffs(kind, r, v, s, None)],
                     'diff_text': [mp.nstr(x, 20) for x in diffs(kind, r, v, s, None, j2part(r))]}
    # the shift: Taylor 2 against the flight over the down leg's tau (and over twice it, an up leg's reach)
    tau = mp.mpf(row['range']['tau'])
    for k, T in (('shift1', tau), ('shift2', 2 * tau)):
        y = flight_shift(r, v, T)
        tp = add(add(r, mul(v, -T)), mul(g, T * T / 2)); tv = sub(v, mul(g, T))
        row[k] = [mp.nstr(norm(sub(tp, y[:3])), 6), mp.nstr(norm(sub(tv, y[3:])), 6)]
    out.append(row)
json.dump(out, open('exact.json', 'w'))
print(len(out), 'cases written')

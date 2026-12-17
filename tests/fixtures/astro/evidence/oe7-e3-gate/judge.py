"""The gate's judgement of gate.mjs's output: level A against the exact linearization (mpmath, 60 digits), and theta 1e-3
against 3e-4 on every level.   python judge.py out.json [orekit.json]"""
import json, sys
from mpmath import mp, mpf, sqrt, sin, cos, findroot
mp.dps = 60
GM = mpf('3.986004415e14')
def kepler(y, dt):
    r0, v0 = y[:3], y[3:]
    R0 = sqrt(sum(c * c for c in r0)); a = 1 / (2 / R0 - sum(c * c for c in v0) / GM); n = sqrt(GM / a ** 3)
    sig = sum(p * q for p, q in zip(r0, v0)) / sqrt(GM * a)
    E = findroot(lambda x: x - (1 - R0 / a) * sin(x) + sig * (1 - cos(x)) - n * dt, n * dt, tol=mpf(10) ** -50, maxsteps=300)
    f = 1 - a * (1 - cos(E)) / R0; g = dt - (E - sin(E)) / n
    r = [f * p + g * q for p, q in zip(r0, v0)]; R = sqrt(sum(c * c for c in r))
    fd = -sqrt(GM * a) * sin(E) / (R * R0); gd = 1 - a * (1 - cos(E)) / R
    return r + [fd * p + gd * q for p, q in zip(r0, v0)]
def exact(y0, dt):
    M = [None] * 36
    for j in range(6):
        d = mpf(10) ** -22 * (1 if j < 3 else mpf(10) ** -3)
        yp = [mpf(c) for c in y0]; ym = [mpf(c) for c in y0]; yp[j] += d; ym[j] -= d
        a, b = kepler(yp, dt), kepler(ym, dt)
        for i in range(6): M[6 * i + j] = (a[i] - b[i]) / (2 * d)
    return M
def B(m, ref):
    w = 0.0
    for a, b in ((0, 0), (0, 3), (3, 0), (3, 3)):
        ks = [6 * (a + i) + b + j for i in range(3) for j in range(3)]
        w = max(w, float(max(abs(mpf(m[k]) - ref[k]) for k in ks) / max(abs(ref[k]) for k in ks)))
    return w
out = json.load(open(sys.argv[1]))
key = lambda c: (c['name'], c['level'], tuple(c['times']))
by = {}
for c in out: by.setdefault(key(c), {})[c['theta']] = c
print('against the exact linearization, level A')
for c in out:
    if c['level'] != 'A' or c['kind'] == 'pf16': continue
    w = [(B(m, exact(c['r0'] + c['v0'], mpf(t))), t) for m, t in zip(c['matrices'], c['times'])]
    worst = max(w)
    print(f"  {c['name']:8s} {c['kind']:9s} to {c['times'][-1]:7.0f} s theta {c['theta']:g}: {worst[0]:.1e} at {worst[1] / 3600:.2f} h   dr {c['dr']:.2f} m dv {c['dv']:.4f} m/s  {c['ms']} ms")
print('theta 1e-3 against 3e-4')
for k, v in by.items():
    if 1e-3 in v and 3e-4 in v:
        w = max(B(m, [mpf(x) for x in r]) for m, r in zip(v[1e-3]['matrices'], v[3e-4]['matrices']))
        print(f"  {k[0]:16s} {k[1]} to {k[2][-1]:7.0f} s: {w:.1e}")
if len(sys.argv) > 2:
    print('against the reference tool')
    ref = {(c['orbit'], c['level']): c for c in json.load(open(sys.argv[2]))['cases']}
    for c in out:
        r = ref.get((c['name'], c['level']))
        if r and c['theta'] == 1e-3 and c['times'] == r['times']:
            w = max((B(m, [mpf(x) for x in q]), t) for m, q, t in zip(c['matrices'], r['matrices'], c['times']))
            print(f"  {c['name']:8s} {c['kind']:9s} {c['level']}: {w[0]:.1e} at {w[1] / 3600:.0f} h")

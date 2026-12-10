"""Cross-check of the judge: universal-variable Kepler step vs the classical-element
(eccentric anomaly, bisection) step, on every elliptic mpmath Lambert answer."""
import json
from mpmath import mp, mpf
import mp_kepler as K
P = {p['id']: p for p in json.load(open('cases.json'))}
C = json.load(open('mp_catalogue.json'))
n = 0; wr = mpf(0); wv = mpf(0); skipped = 0
for pid, d in C.items():
    p = P[pid]
    for key, e in d.items():
        if e['status'] != 'ok' or e.get('degenerate') in ('rectilinear', 'rectilinear-through-centre'): continue
        if mpf(e['x']) >= 1: skipped += 1; continue
        a = K.kepler_step(p['mu'], p['r1'], e['v1'], p['dt'], raw=True)
        b = K.classical_check(p['mu'], p['r1'], e['v1'], p['dt'])
        with mp.workdps(150):
            dr = mp.sqrt(sum((a[0][i] - b[0][i]) ** 2 for i in range(3))); dv = mp.sqrt(sum((a[1][i] - b[1][i]) ** 2 for i in range(3)))
        wr = max(wr, dr); wv = max(wv, dv); n += 1
print('elliptic answers compared: %d (hyperbolic/parabolic not covered by the classical step: %d)' % (n, skipped))
print('worst universal-vs-classical difference: %s m, %s m/s' % (mp.nstr(wr, 3), mp.nstr(wv, 3)))

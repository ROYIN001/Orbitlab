import json
from collections import Counter
from mpmath import mp, mpf
import mp_lambert as L
P = {p['id']: p for p in json.load(open('cases.json'))}
C = json.load(open('mp_catalogue.json'))
cnt = Counter(); worst_dr = (mpf(0), None); worst_dv = (mpf(0), None); reasons = Counter(); kerr = []
for pid, d in C.items():
    for key, e in d.items():
        way, N, br = key.split('|'); N = int(N)
        grp = 'audit' if P[pid]['group'] == 'audit' else 'b'
        cnt[(grp, 'N0' if N == 0 else 'N>=1', e['status'], e.get('degenerate'))] += 1
        if e['status'] == 'ok':
            if 'kepler_error' in e:
                kerr.append((pid, key, e['kepler_error'])); continue
            if e.get('degenerate') == 'rectilinear-through-centre':
                cnt['through-centre residual (not counted): %s' % e['kepler_dr_m']] += 1
                continue
            dr, dv = mpf(e['kepler_dr_m']), mpf(e['kepler_dv_ms'])
            if dr > worst_dr[0]: worst_dr = (dr, (pid, key))
            if dv > worst_dv[0]: worst_dv = (dv, (pid, key))
        else:
            reasons[e['reason'][:60]] += 1
for k, v in sorted(cnt.items(), key=str): print(k, v)
print('worst mp Kepler residual  dr =', mp.nstr(worst_dr[0], 5), worst_dr[1])
print('worst mp Kepler residual  dv =', mp.nstr(worst_dv[0], 5), worst_dv[1])
print('kepler errors', kerr)
for k, v in reasons.items(): print(v, k)
# check audit app answers against mp (confirms GM, radii, direction mapping)
import math
w = 0; n = 0
for pid, p in P.items():
    if p['group'] == 'audit' and p['app_v1']:
        e = C[pid]['%s|0|None' % p['way']]
        d = math.sqrt(sum((float(mpf(e['v1'][i])) - p['app_v1'][i]) ** 2 for i in range(3)))
        rel = d / math.sqrt(sum(q * q for q in p['app_v1']))
        w = max(w, rel); n += 1
print('audit app v1 vs mp: %d rows, worst relative difference %.3e' % (n, w))
# T_min verification on a grid for every distinct (lam, N)
seen = set(); bad = 0; worstd = 0
for pid, d in C.items():
    for key, e in d.items():
        way, N, br = key.split('|'); N = int(N)
        if N == 0 or 'lam' not in e or br != 'left': continue
        k = (e['lam'][:30], N)
        if k in seen: continue
        seen.add(k)
        ok, derr = L.verify_tmin_grid(mpf(e['lam']), N)
        bad += (not ok); worstd = max(worstd, derr)
print('T_min grid check: %d distinct (lambda, N), failures %d, worst dT/dx formula error %.2e' % (len(seen), bad, worstd))

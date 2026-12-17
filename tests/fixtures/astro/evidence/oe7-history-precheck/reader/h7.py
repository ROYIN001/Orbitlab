"""H7: the orders of h1.py on the sgp4 package's states of the three histories (the stored states will be the reference tool's), against 50 digits."""
import json, sys
sys.path.insert(0, '/home/claude/p3/e6-reader')
from sgp4.api import Satrec, WGS72
import h1 as H
js = json.load(open('/home/claude/p3/e6-reader/h8-js.json'))
worst = {o: {m: 0.0 for m in H.MEASURES} for o in H.ORDERS}
for h in js:
    sats = [Satrec.twoline2rv(a, b, WGS72) for a, b in h['lines']]
    jd, fr = sats[-1].jdsatepoch, sats[-1].jdsatepochF
    st = []
    for s in sats:
        e, r, v = s.sgp4(jd, fr); st.append([x * 1e3 for x in r] + [x * 1e3 for x in v])
    for idx in (list(range(14)), list(range(6, 14))):
        car = [st[i] for i in idx]; ref = H.exact(car, st[-1])
        for o, f in H.ORDERS.items():
            m = H.measures(f(car, st[-1]), ref, len(car))
            for k in m: worst[o][k] = max(worst[o][k], m[k])
print('order'.ljust(24), ' '.join(f'{m:>10}' for m in H.MEASURES))
print('H1 bound'.ljust(24), ' '.join(f'{H.BOUNDS[m]:10.1e}' for m in H.MEASURES))
for o in H.ORDERS:
    print(o.ljust(24), ' '.join(f'{worst[o][m]:10.1e}' for m in H.MEASURES), ' fails: ' + (','.join(m for m in H.MEASURES if worst[o][m] > H.BOUNDS[m]) or 'none'))

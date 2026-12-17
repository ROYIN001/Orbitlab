"""H3's special cases on every order of h1.py: (b) three equal states 500 m along the track; (a)'s mean measure; (d) size."""
import math, sys
sys.path.insert(0, '/home/claude/p3/e6-reader')
import numpy as np
import h1 as H
worst = {o: 0.0 for o in H.ORDERS}; worstv = {o: 0.0 for o in H.ORDERS}; dsize = {o: 0.0 for o in H.ORDERS}
rng = np.random.default_rng(7)
for orbit, new in H.ORBITS.items():
    A = H.axes_rsw(new)
    for trial in range(200):
        along = 500.0 if trial == 0 else float(rng.uniform(100, 1000))
        dv = [0.0, 0.0, 0.0] if trial % 2 == 0 else [float(x) for x in rng.normal(0, 0.5, 3)]
        x = [new[i] + along * A[1][i] for i in range(3)] + [new[3 + i] + dv[i] for i in range(3)]
        car = [list(x), list(x), list(x)]
        for o, f in H.ORDERS.items():
            g = f(car, new)
            d0 = g['differences'][0]
            for h in (0, 3):
                big = max(abs(v) for v in d0[h:h + 3])
                for i in range(3):
                    s = g['sigmas'][h + i]
                    if big == 0:
                        if s != 0: worstv[o] = max(worstv[o], float('inf') if s == s else float('nan'))
                    else:
                        r = (s / big) if s == s else float('inf')
                        if h == 0: worst[o] = max(worst[o], r)
                        else: worstv[o] = max(worstv[o], r)
    # (d): one of three carried states 0.05 of the radius along the track
    R = math.hypot(*new[:3])
    car = [[new[i] + k * A[1][i] for i in range(3)] + new[3:] for k in (300.0, 0.05 * R, -700.0)]
    ref = H.exact(car, new)
    for o, f in H.ORDERS.items():
        dsize[o] = max(dsize[o], abs(float(H.mpf(f(car, new)['size']) / ref['size'] - 1)))
print('(b): largest sigma about the mean over the largest magnitude in differences[0] of its half; bound 1e-15. inf: a NaN sigma (negative variance)')
for o in H.ORDERS: print(' ', o.ljust(24), f'position {worst[o]:.1e}   velocity {worstv[o]:.1e}   (d) size {dsize[o]:.1e}')

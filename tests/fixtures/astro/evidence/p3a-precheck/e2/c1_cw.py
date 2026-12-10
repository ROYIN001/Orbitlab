"""Claim 1: the Clohessy-Wiltshire matrix as printed in the interface against the exact linearization, entry by entry,
for circular targets (two bodies, four radii, generic orientations), dt from 10 s to five revolutions."""
import numpy as np
from relmp import *
rng = np.random.default_rng(20261209)   # numpy PCG64, orientations only
cases = [('Earth 6778 km', MU_E, 6778e3), ('Earth 42164 km', MU_E, 42164e3), ('Moon 1838 km', MU_M, 1838e3), ('Moon 5000 km', MU_M, 5000e3)]
fr = ['10s', '100s', '1000s', 0.25, 0.5, 1, 2.3, 5]
worst_entry = [[mpf(0)]*6 for _ in range(6)]
worst_abs = [[mpf(0)]*6 for _ in range(6)]
worst_block = [mpf(0)]*4
worst_scaled = [mpf(0)]*4
largest = [[mpf(0)]*6 for _ in range(6)]
print('case | dt | n dt (rad) | per block [rr, rv, vr, vv]: |CW - exact| over the block\'s largest entry | the same with time in units of 1/n and a floor of 1 on the scale')
shown = False
for name, mu, a in cases:
    inc, raan, u = [float(x) for x in rng.uniform(0.1, 3.0, 3)]
    r0, v0 = elements_to_state(mu, a, 0, inc, raan, 0, u)
    n = mp.sqrt(mu/mpf(a)**3); P = 2*mp.pi/n
    for f in fr:
        dt = mpf(f[:-1]) if isinstance(f, str) else f*P
        E = exact_lin(mu, r0, v0, dt)
        Cm = cw(n, dt)
        be = block_err(Cm, E); se = scaled_err(Cm, E, n)
        worst_block = [max(x, y) for x, y in zip(worst_block, be)]
        worst_scaled = [max(x, y) for x, y in zip(worst_scaled, se)]
        for i in range(6):
            for j in range(6):
                k = n if (i < 3 and j >= 3) else (1/n if (i >= 3 and j < 3) else 1)
                worst_abs[i][j] = max(worst_abs[i][j], abs(Cm[i][j]-E[i][j])*k)
                largest[i][j] = max(largest[i][j], abs(E[i][j])*k)
        print(f'{name} | {f if isinstance(f, str) else str(f)+" rev"} | {S(n*dt, 6)} | {[S(x) for x in be]} | {[S(x) for x in se]}')
        if not shown and f == 0.25:
            shown = True
            keep = (name, Cm, E)
print()
print('worst over all 32 cases, per block over the block\'s largest entry:', [S(x) for x in worst_block])
print('  (the 1.0 values: at whole revolutions the whole rate-from-position block of a circular target is exactly zero, so "over the block\'s largest entry" divides noise by noise)')
print('worst over all 32 cases, time in 1/n and floor 1:', [S(x) for x in worst_scaled])
print()
print('entry by entry, worst over the 32 cases, every entry made a pure number (time in units of 1/n): |CW - exact|')
for i in range(6): print('  row', i, [S(worst_abs[i][j]) for j in range(6)])
print('and the largest size each exact entry reaches over the 32 cases, same units (an entry printed as 0 in the interface stays below 1e-80)')
for i in range(6): print('  row', i, [S(largest[i][j]) for j in range(6)])
print()
name, Cm, E = keep
print('one case written out (', name, ', a quarter revolution ): printed form, then exact linearization, 12 digits')
for i in range(6): print('  CW   ', [S(x, 12) for x in Cm[i]])
for i in range(6): print('  exact', [S(x, 12) for x in E[i]])

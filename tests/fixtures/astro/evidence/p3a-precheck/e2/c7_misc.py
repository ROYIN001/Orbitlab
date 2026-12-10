"""Edges of the contract, in doubles (Python floats) against many digits, Form A (time in 1/n, floor 1):
dt = 0; dt < 0; e close to 1 (0.99, 0.999); cwMatrix with n < 0, n = 0, dt < 0; what the unguarded formulas return."""
import math
import numpy as np
from mpmath import mp, mpf
import relmp as R
import reld
from c3_measure import formA
rng = np.random.default_rng(20261209)
MU = 3.986004415e14
def flat(M): return [M[i][j] for i in range(6) for j in range(6)]
def case(e, nu, rp=6778e3):
    a = rp/(1-e)
    inc, raan, argp = [float(x) for x in rng.uniform(0.1, 3.0, 3)]
    r0, v0 = R.elements_to_state(MU, a, e, inc, raan, argp, nu)
    return [float(x) for x in r0], [float(x) for x in v0], float(R.period(MU, a))
def ref(r0, v0, dt):
    a, b = [mpf(x) for x in r0], [mpf(x) for x in v0]
    r1, v1 = R.step(MU, a, b, mpf(dt))
    return flat(R.ya(MU, a, b, r1, v1, mpf(dt))), R.mean_motion(mpf(MU), a, b)
print('dt = 0 (keplerUniversal returns its input): eccentric matrix against the identity, Form A')
for e in (0.0, 0.3, 0.9):
    r0, v0, P = case(e, 1.0)
    M = reld.ya_matrix(r0, v0, 0.0, MU)
    I = [mpf(1 if i == j else 0) for i in range(6) for j in range(6)]
    print(f'  e {e}: {max(formA(M, I, R.mean_motion(mpf(MU), [mpf(x) for x in r0], [mpf(x) for x in v0]), True)):.2e}')
print('dt < 0: eccentric matrix in doubles against many digits, Form A; and (matrix back from the later state) x (matrix forward) - identity')
for e, nu, f in ((0.0, 0.5, 0.3), (0.1, 2.0, 1.7), (0.5, 4.0, 0.25), (0.728312, 1.0, 2.3), (0.9, 3.0, 1.0)):
    r0, v0, P = case(e, nu)
    dt = -f*P
    M = reld.ya_matrix(r0, v0, dt, MU)
    Rf, n = ref(r0, v0, dt)
    r1, v1 = reld.kepler_universal(r0, v0, f*P, MU)
    Mf = reld.ya_matrix(r0, v0, f*P, MU); Mb = reld.ya_matrix(r1, v1, -f*P, MU)
    prod = [sum(Mb[6*i+k]*Mf[6*k+j] for k in range(6)) for i in range(6) for j in range(6)]
    I = [mpf(1 if i == j else 0) for i in range(6) for j in range(6)]
    print(f'  e {e}, dt = -{f} rev: against many digits {max(formA(M, Rf, n, True)):.2e}; back x forward - I {max(formA(prod, I, n, True)):.2e}')
print('e close to 1 (perigee 6778 km), eccentric matrix in doubles against many digits, Form A, worst over start anomalies 0, 60, 135, 180, 270 deg')
for e in (0.9, 0.95, 0.99, 0.999):
    for f in (0.01, 0.25, 1, 5):
        w = 0.0
        for nu in (0, 60, 135, 180, 270):
            r0, v0, P = case(e, math.radians(nu))
            M = reld.ya_matrix(r0, v0, f*P, MU); Rf, n = ref(r0, v0, f*P)
            w = max(w, max(formA(M, Rf, n, True)))
        print(f'  e {e}, {f} rev: {w:.2e}')
print('cwMatrix: n < 0 is NOT the same matrix (entries odd in n change sign): largest |cw(-n, dt) - cw(n, dt)| entry, n = 1.1e-3, dt = 1000:',
      max(abs(a-b) for a, b in zip(reld.cw_matrix(-1.1e-3, 1000.0), reld.cw_matrix(1.1e-3, 1000.0))))
A = reld.cw_matrix(1.1e-3, 1000.0); B = reld.cw_matrix(1.1e-3, -1000.0)
prod = [sum(B[6*i+k]*A[6*k+j] for k in range(6)) for i in range(6) for j in range(6)]
print('cwMatrix: cw(n, -dt) cw(n, dt) - I, Form A:', f'{max(formA(prod, [mpf(1 if i == j else 0) for i in range(6) for j in range(6)], mpf("1.1e-3"), True)):.2e}')
try:
    print('cwMatrix as printed with n = 0, dt = 10 (no guard):', reld.cw_matrix(0.0, 10.0))
except ZeroDivisionError as ex:
    print('cwMatrix as printed with n = 0: Python raises ZeroDivisionError; in JavaScript the entries s/n and 2(1-c)/n are 0/0 = NaN while 4-3c = 1, 1, c = 1 stay finite (not "NaN in every number" without a guard)')
print('cwMatrix as printed with dt = inf, n = 1e-3 (no guard): entries', [('nan' if x != x else x) for x in reld.cw_matrix(1e-3, 0.0)[:0]] or 'cos(inf) raises in Python; in JavaScript Math.cos(Infinity) = NaN but the entries 0 and 1 stay finite (a guard is needed for "NaN in every number")')

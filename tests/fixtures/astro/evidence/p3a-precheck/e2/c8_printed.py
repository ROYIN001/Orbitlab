"""Transcription check: the eccentric closed form coded a second time, literally from the numbered formulas (1)-(9) of the
report (column by column, no matrix products, with the simplifications printed there), in many digits against the exact
linearization (difference quotient) and in Python floats against the many-digit matrix."""
import json, os, math
import numpy as np
from mpmath import mp, mpf
import relmp as R
from c3_measure import formA
mp.dps = 140     # c3_measure lowers the precision to 50 digits on import; the difference quotient needs the 140 of relmp

def printed(mu, r0, v0, r1, dt, sqrt=mp.sqrt):
    dot = lambda a, b: a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
    cross = lambda a, b: [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
    hv = cross(r0, v0)
    h = sqrt(dot(hv, hv)); R0 = sqrt(dot(r0, r0)); R1 = sqrt(dot(r1, r1))          # (1)
    p = h*h/mu; k = mu*mu/(h*h*h)
    rho0 = p/R0; q1 = rho0 - 1; q2 = dot(r0, v0)*h/(mu*R0); eta2 = 1 - q1*q1 - q2*q2  # (2)
    rhat = [x/R0 for x in r0]; what = [x/h for x in hv]; shat = cross(what, rhat)
    c = dot(rhat, r1)/R1; s = dot(shat, r1)/R1                                         # (3)
    kap = q1*c - q2*s; sig = q1*s + q2*c; rho = 1 + kap; J = k*dt                      # (4)
    M = [[0*mu]*6 for _ in range(6)]
    for j in range(6):
        x, y, z, vx, vy, vz = [(1 if i == j else 0) for i in range(6)]
        a = rho0*x; b = rho0*y; ap = -q2*x + vx/(k*rho0); bp = -q2*y + vy/(k*rho0)     # (5)
        c2 = ((3*q2/rho0)*a + (1-q1)*ap + q2*bp)/eta2                                  # (6)
        c3 = -(3*(rho0+q2*q2/rho0)*a + 2*q2*ap + 2*rho0*bp)/eta2
        c4 = ((rho0*(rho0+1)+q2*q2)*a + rho0*q2*ap + rho0*rho0*bp)/eta2
        c1 = b - (rho0+1)*c2
        A = c2*rho*s + c3*rho*c + c4*(2-3*rho*sig*J)                                   # (7)
        B = c1 + (rho+1)*(c2*c - c3*s) - 3*c4*rho*rho*J
        Ap = c2*(rho*c-sig*s) - c3*(rho*s+sig*c) - 3*c4*((kap+kap*kap-sig*sig)*J + sig/rho)
        Bp = -c2*(2*rho*s+q2) + c3*(q1-2*rho*c) - 3*c4*(1-2*rho*sig*J)
        g = rho0*z; gp = -q2*z + vz/(k*rho0)                                           # (9)
        G = g*c + gp*s; Gp = -g*s + gp*c
        col = [A/rho, B/rho, G/rho, k*(sig*A+rho*Ap), k*(sig*B+rho*Bp), k*(sig*G+rho*Gp)]  # (8), (9)
        for i in range(6): M[i][j] = col[i]
    return M

if __name__ == '__main__':
    rng = np.random.default_rng(20261209)
    worst = mpf(0); worst_d = 0.0
    for k in range(60):
        mu = [R.MU_E, R.MU_M][k % 2]
        e = float(rng.choice([0, 1e-8, 0.01, 0.1, 0.3, 0.5, 0.728312, 0.9]))
        rp = float(rng.uniform(6.6e6, 4.3e7)) if k % 2 == 0 else float(rng.uniform(1.8e6, 5e6))
        a = rp/(1-e)
        inc, raan, argp, nu = [float(x) for x in rng.uniform(0, 6.28, 4)]
        f = float(rng.choice([1e-4, 0.01, 0.25, 0.7, 1, 2.3, 5]))
        r0, v0 = R.elements_to_state(mu, a, e, inc, raan, argp, nu)
        dt = f*R.period(mu, a)
        r1, v1 = R.step(mu, r0, v0, dt)
        n = R.mean_motion(mu, r0, v0)
        E = R.exact_lin(mu, r0, v0, dt)
        worst = max(worst, max(R.scaled_err(printed(mu, r0, v0, r1, dt), E, n)))
        # the same formulas in plain floats (exact later target rounded to doubles) against the many-digit matrix at those doubles
        rf, vf, r1f = [float(x) for x in r0], [float(x) for x in v0], None
        rm, vm = [mpf(x) for x in rf], [mpf(x) for x in vf]
        r1m, v1m = R.step(mu, rm, vm, mpf(float(dt)))
        Mf = printed(float(mu), rf, vf, [float(x) for x in r1m], float(dt), math.sqrt)
        Mr = R.ya(mu, rm, vm, r1m, v1m, mpf(float(dt)))
        worst_d = max(worst_d, max(formA([Mf[i][j] for i in range(6) for j in range(6)], [Mr[i][j] for i in range(6) for j in range(6)], n, True)))
    print('60 random cases (numpy default_rng(20261209); two bodies; e in {0, 1e-8, 0.01, 0.1, 0.3, 0.5, 0.728312, 0.9}; dt 1e-4 to 5 rev)')
    print('formulas (1)-(9) as printed, many digits, against the exact linearization, Form A, worst:', mp.nstr(worst, 3))
    print('formulas (1)-(9) as printed, Python floats (later target position exact, rounded), against many digits, Form A, worst:', f'{worst_d:.2e}')

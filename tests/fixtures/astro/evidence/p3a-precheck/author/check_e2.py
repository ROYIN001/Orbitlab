"""The author's own check of E-2's closed forms, sharing no code with the helper's scripts: formulas (1)-(10) of the
plan's eccentric matrix and the printed Clohessy-Wiltshire matrix, coded literally in mpmath, against the exact
linearization (central differences of two exact Kepler steps). Uses only mp_kepler.py of the Lambert evidence folder."""
import os, sys
from mpmath import mp, mpf, sqrt, sin, cos, pi
sys.path.insert(0, os.path.join(os.environ['P3_REPO'], 'tests/fixtures/astro/evidence/p3-precheck/lambert'))
import mp_kepler as K
mp.dps = 120

def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
def dot(a, b): return sum(x*y for x, y in zip(a, b))
def norm(a): return sqrt(dot(a, a))
def unit(a): n = norm(a); return [x/n for x in a]
def basis(r, v):
    w = unit(cross(r, v)); rh = unit(r); s = cross(w, rh); return rh, s, w
def rel(rt, vt, rc, vc):
    rh, s, w = basis(rt, vt)
    om = [x / dot(rt, rt) for x in cross(rt, vt)]
    d = [a - b for a, b in zip(rc, rt)]; dv = [a - b for a, b in zip(vc, vt)]
    dd = [a - b for a, b in zip(dv, cross(om, d))]
    return [dot(d, rh), dot(d, s), dot(d, w), dot(dd, rh), dot(dd, s), dot(dd, w)]
def absolute(rt, vt, q):
    rh, s, w = basis(rt, vt)
    om = [x / dot(rt, rt) for x in cross(rt, vt)]
    d = [q[0]*rh[i] + q[1]*s[i] + q[2]*w[i] for i in range(3)]
    dd = [q[3]*rh[i] + q[4]*s[i] + q[5]*w[i] for i in range(3)]
    oxd = cross(om, d)
    return [rt[i] + d[i] for i in range(3)], [vt[i] + dd[i] + oxd[i] for i in range(3)]
def step(mu, r, v, dt):
    if dt >= 0: return K.kepler_step(mu, r, v, dt, raw=True)
    r1, v1 = K.kepler_step(mu, r, [-x for x in v], -dt, raw=True)      # backwards: reverse, step, reverse
    return r1, [-x for x in v1]
def exact(mu, rt, vt, dt):
    r1, v1 = step(mu, rt, vt, dt)
    M = [[None]*6 for _ in range(6)]
    for j in range(6):
        d = mpf(10) ** (-40 if j < 3 else -43)
        out = []
        for sgn in (1, -1):
            q = [mpf(0)]*6; q[j] = sgn * d
            rc, vc = absolute(rt, vt, q)
            rc1, vc1 = step(mu, rc, vc, dt)
            out.append(rel(r1, v1, rc1, vc1))
        for i in range(6): M[i][j] = (out[0][i] - out[1][i]) / (2 * d)
    return M
def ya(mu, r0, v0, dt):
    r1, _ = step(mu, r0, v0, dt)
    h = norm(cross(r0, v0)); R0 = norm(r0); R1 = norm(r1); p = h*h/mu; k = mu*mu/h**3
    rho0 = p/R0; q1 = rho0 - 1; q2 = dot(r0, v0)*h/(mu*R0); eta2 = 1 - q1*q1 - q2*q2
    rh, sh, _ = basis(r0, v0)
    c = dot(rh, r1)/R1; s = dot(sh, r1)/R1
    kap = q1*c - q2*s; sig = q1*s + q2*c; rho = 1 + kap; J = k*dt
    M = [[mpf(0)]*6 for _ in range(6)]
    for j in range(6):
        e = [mpf(0)]*6; e[j] = mpf(1)
        x, y, z, vx, vy, vz = e
        a = rho0*x; b = rho0*y; ap = -q2*x + vx/(k*rho0); bp = -q2*y + vy/(k*rho0)
        c2 = ((3*q2/rho0)*a + (1 - q1)*ap + q2*bp)/eta2
        c3 = -(3*(rho0 + q2*q2/rho0)*a + 2*q2*ap + 2*rho0*bp)/eta2
        c4 = ((rho0*(rho0 + 1) + q2*q2)*a + rho0*q2*ap + rho0*rho0*bp)/eta2
        c1 = b - (rho0 + 1)*c2
        A = c2*rho*s + c3*rho*c + c4*(2 - 3*rho*sig*J)
        B = c1 + (rho + 1)*(c2*c - c3*s) - 3*c4*rho*rho*J
        Ap = c2*(rho*c - sig*s) - c3*(rho*s + sig*c) - 3*c4*((kap + kap*kap - sig*sig)*J + sig/rho)
        Bp = -c2*(2*rho*s + q2) + c3*(q1 - 2*rho*c) - 3*c4*(1 - 2*rho*sig*J)
        g = rho0*z; gp = -q2*z + vz/(k*rho0); G = g*c + gp*s; Gp = -g*s + gp*c
        col = [A/rho, B/rho, G/rho, k*(sig*A + rho*Ap), k*(sig*B + rho*Bp), k*(sig*G + rho*Gp)]
        for i in range(6): M[i][j] = col[i]
    return M
def cw(n, dt):
    c, s = cos(n*dt), sin(n*dt)
    return [[4-3*c, 0, 0, s/n, 2*(1-c)/n, 0], [6*(s-n*dt), 1, 0, -2*(1-c)/n, (4*s-3*n*dt)/n, 0], [0, 0, c, 0, 0, s/n],
            [3*n*s, 0, 0, c, 2*s, 0], [-6*n*(1-c), 0, 0, -2*s, 4*c-3, 0], [0, 0, -n*s, 0, 0, c]]
def formS(M, R, n):
    worst = mpf(0)
    for (a, b, f) in ((0, 0, 1), (0, 3, n), (3, 0, 1/n), (3, 3, 1)):
        d = max(abs(M[a+i][b+j] - R[a+i][b+j])*f for i in range(3) for j in range(3))
        m = max(abs(R[a+i][b+j])*f for i in range(3) for j in range(3))
        worst = max(worst, d / max(1, m))
    return worst
def state(mu, a, e, nu, inc, raan, argp):
    p = a*(1 - e*e); r = p/(1 + e*cos(nu))
    rp = [r*cos(nu), r*sin(nu), 0]; vp = [-sqrt(mu/p)*sin(nu), sqrt(mu/p)*(e + cos(nu)), 0]
    def rot(v):
        x, y, z = v
        x, y = x*cos(argp) - y*sin(argp), x*sin(argp) + y*cos(argp)
        y, z = y*cos(inc) - z*sin(inc), y*sin(inc) + z*cos(inc)
        x, y = x*cos(raan) - y*sin(raan), x*sin(raan) + y*cos(raan)
        return [x, y, z]
    return rot(rp), rot(vp)
worst_ya = worst_cw = mpf(0); n_cases = 0
for mu, a in ((mpf('3.986004415e14'), mpf(8.0e6)), (mpf('3.986004415e14'), mpf(4.2164e7)), (mpf('4.9028e12'), mpf(5.0e6))):
    n = sqrt(mu/a**3)
    for e in (mpf(0), mpf('1e-8'), mpf('0.01'), mpf('0.3'), mpf('0.728312'), mpf('0.9')):
        for nu_deg in (0, 60, 135, 270):
            for ndt in (mpf('1e-6'), mpf('0.7'), 2*pi, mpf('7.3'), 10*pi, mpf(-2)):
                rt, vt = state(mu, a, e, nu_deg*pi/180, mpf('0.9'), mpf('2.1'), mpf('1.3'))
                dt = ndt/n
                X = exact(mu, rt, vt, dt)
                worst_ya = max(worst_ya, formS(ya(mu, rt, vt, dt), X, n)); n_cases += 1
                if e == 0: worst_cw = max(worst_cw, formS(cw(n, dt), X, n))
print(f'{n_cases} cases (3 centres and sizes, 6 eccentricities, 4 start anomalies, 6 spans, one negative):')
print('formulas (1)-(10) against the exact linearization, form S, worst:', mp.nstr(worst_ya, 3))
print('the printed Clohessy-Wiltshire matrix against it, circular cases, worst:', mp.nstr(worst_cw, 3))

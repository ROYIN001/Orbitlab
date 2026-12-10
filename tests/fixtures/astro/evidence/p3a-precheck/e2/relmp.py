"""Many-digit (mpmath) side of the E-2 pre-check: frames, the exact change of coordinates, the exact
linearization (difference quotient of two exact Kepler steps), and the closed forms held to it.
Reference-side scratch code; nothing here is the product.  P3_REPO must point at the repository (read only)."""
import os, sys
sys.path.insert(0, os.path.join(os.environ['P3_REPO'], 'tests/fixtures/astro/evidence/p3-precheck/lambert'))
import mp_kepler as K          # exact Kepler step, 150 working digits
from mpmath import mp, mpf
mp.dps = 140                   # everything of this file runs at 140 digits (the Kepler step keeps its own 150)

MU_E = mpf('3.986004415e14')
MU_M = mpf('4.9028e12')
D_POS = mpf(10) ** -40         # m     step of the difference quotient
D_VEL = mpf(10) ** -43         # m/s

def dot(a, b): return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
def norm(a): return mp.sqrt(dot(a, a))
def unit(a):
    n = norm(a); return [x / n for x in a]
def sub(a, b): return [a[i]-b[i] for i in range(3)]
def add(a, b): return [a[i]+b[i] for i in range(3)]
def scl(k, a): return [k*x for x in a]

def rsw(r, v):
    w = unit(cross(r, v)); rh = unit(r); s = cross(w, rh)
    return rh, s, w

def relative_state(rt, vt, rc, vc):
    """exact: components along r^, s^, w^ of (rc - rt) and of (vc - vt) - omega x (rc - rt)"""
    rh, s, w = rsw(rt, vt)
    om = scl(1 / dot(rt, rt), cross(rt, vt))
    d = sub(rc, rt)
    dv = sub(sub(vc, vt), cross(om, d))
    return [dot(d, rh), dot(d, s), dot(d, w), dot(dv, rh), dot(dv, s), dot(dv, w)]

def absolute_state(rt, vt, rel):
    rh, s, w = rsw(rt, vt)
    om = scl(1 / dot(rt, rt), cross(rt, vt))
    d = add(add(scl(rel[0], rh), scl(rel[1], s)), scl(rel[2], w))
    dv = add(add(scl(rel[3], rh), scl(rel[4], s)), scl(rel[5], w))
    return add(rt, d), add(add(vt, dv), cross(om, d))

def step(mu, r, v, dt):
    """exact Kepler step; dt < 0 by stepping the time-reversed orbit"""
    if dt >= 0:
        return K.kepler_step(mu, r, v, dt, raw=True)
    r1, v1 = K.kepler_step(mu, r, [-x for x in v], -dt, raw=True)
    return r1, [-x for x in v1]

def relative_kepler(mu, rt, vt, rel, dt, t1=None):
    rc, vc = absolute_state(rt, vt, rel)
    rt1, vt1 = t1 if t1 is not None else step(mu, rt, vt, dt)
    rc1, vc1 = step(mu, rc, vc, dt)
    return relative_state(rt1, vt1, rc1, vc1)

def exact_lin(mu, rt, vt, dt, dp=None, dv=None):
    """THE REFERENCE: 6 x 6 derivative of relative_kepler at rel = 0 by central differences (rows of mpf)."""
    dp = D_POS if dp is None else dp; dv = D_VEL if dv is None else dv
    t1 = step(mu, rt, vt, dt)
    M = [[None]*6 for _ in range(6)]
    for j in range(6):
        d = dp if j < 3 else dv
        e = [mpf(0)]*6; e[j] = d
        plus = relative_kepler(mu, rt, vt, e, dt, t1)
        e[j] = -d
        minus = relative_kepler(mu, rt, vt, e, dt, t1)
        for i in range(6):
            M[i][j] = (plus[i] - minus[i]) / (2*d)
    return M

def cw(n, dt):
    """the interface's Clohessy-Wiltshire matrix, exactly as printed there"""
    n = mpf(n); dt = mpf(dt)
    c = mp.cos(n*dt); s = mp.sin(n*dt); z = mpf(0)
    return [[4-3*c, z, z, s/n, 2*(1-c)/n, z],
            [6*(s-n*dt), mpf(1), z, -2*(1-c)/n, (4*s-3*n*dt)/n, z],
            [z, z, c, z, z, s/n],
            [3*n*s, z, z, c, 2*s, z],
            [-6*n*(1-c), z, z, -2*s, 4*c-3, z],
            [z, z, -n*s, z, z, c]]

def ya(mu, r0, v0, r1, v1, dt, variant=None):
    """The eccentric closed form in the plan's convention (regular at e = 0: no anomaly, no division by e).
    (r1, v1) is the target dt later.  variant: None | 'mean-rate' | 'mean-J' (wrong variants)."""
    mu = mpf(mu); dt = mpf(dt)
    hv = cross(r0, v0); h = norm(hv)
    R0 = norm(r0)
    p = h*h/mu
    k2 = mu*mu/h**3
    rho0 = p/R0
    q1 = rho0 - 1
    q2 = dot(r0, v0)*h/(mu*R0)
    eta2 = 1 - q1*q1 - q2*q2
    rh0, s0, w0 = rsw(r0, v0)
    rh1 = unit(r1)
    cf = dot(rh0, rh1); sf = dot(s0, rh1)
    kap = q1*cf - q2*sf
    sig = q1*sf + q2*cf
    rho = 1 + kap
    J = k2*dt
    S = rho*sf; C = rho*cf
    Sp = rho*cf - sig*sf; Cp = -rho*sf - sig*cf
    # the frame's rate (the rate of the true anomaly) at the start and at the end
    rate0 = k2*rho0*rho0; rate1 = k2*rho*rho
    if variant == 'mean-rate':
        rate0 = rate1 = k2*eta2**mpf('1.5')
    if variant == 'mean-J':
        J = k2*eta2**mpf('1.5')*dt
    z = mpf(0)
    # B0: [x, y, vx, vy] -> [a, b, a', b']
    B0 = [[rho0, z, z, z], [z, rho0, z, z], [-q2, z, rho0/rate0, z], [z, -q2, z, rho0/rate0]]
    # G0inv: [a, b, a', b'] -> [c1, c2, c3, c4]
    r2 = [3*q2/rho0/eta2, z, (rho0-2*q1)/eta2, q2/eta2]
    r3 = [-3*(rho0+q2*q2/rho0)/eta2, z, -2*q2/eta2, -2*rho0/eta2]
    r4 = [(2*rho0*rho0+q2*q2-rho0*q1)/eta2, z, rho0*q2/eta2, rho0*rho0/eta2]
    r1_ = [-(rho0+1)*r2[0], mpf(1), -(rho0+1)*r2[2], -(rho0+1)*r2[3]]
    Gi = [r1_, r2, r3, r4]
    # G: [c1..c4] -> [a, b, a', b'] at the end
    G = [[z, S, C, 2-3*rho*sig*J],
         [mpf(1), C*(1+1/rho), -S*(1+1/rho), -3*rho*rho*J],
         [z, Sp, Cp, -3*((kap+kap*kap-sig*sig)*J + sig/rho)],
         [z, -(2*S+q2), q1-2*C, -3*(1-2*rho*sig*J)]]
    # B1: [a, b, a', b'] -> [x, y, vx, vy]
    B1 = [[1/rho, z, z, z], [z, 1/rho, z, z], [rate1*sig/rho**2, z, rate1/rho, z], [z, rate1*sig/rho**2, z, rate1/rho]]
    P = mm(B1, mm(G, mm(Gi, B0)))
    M = [[mpf(0)]*6 for _ in range(6)]
    idx = [0, 1, 3, 4]
    for i in range(4):
        for j in range(4):
            M[idx[i]][idx[j]] = P[i][j]
    g0 = rho0*cf - q2*sf            # scaled cross-track from z0
    M[2][2] = g0/rho
    M[2][5] = rho0*sf/(rate0*rho)
    M[5][2] = rate1*(sig*g0 - rho*(rho0*sf + q2*cf))/rho**2
    M[5][5] = rate1*rho0*(sig*sf + rho*cf)/(rate0*rho**2)
    return M

def ya_paper(mu, r0, v0, r1, v1, dt):
    """Yamanaka and Ankersen (2002) as recalled from the paper, in the paper's own notation: axes x along-track,
    y opposite the orbit normal, z to the centre; x~ = rho x; v~ = -e sin(theta) x + v / (k^2 rho); J = k^2 dt;
    explicit theta, theta0 and e (so it needs e > 0).  Returned in the plan's convention."""
    mu = mpf(mu); dt = mpf(dt)
    h = norm(cross(r0, v0)); R0 = norm(r0); p = h*h/mu; k2 = mu*mu/h**3
    ecos = p/R0 - 1; esin = dot(r0, v0)*h/(mu*R0)
    e = mp.sqrt(ecos**2 + esin**2)
    th0 = mp.atan2(esin, ecos)
    rh0, s0, w0 = rsw(r0, v0); rh1 = unit(r1)
    th = th0 + mp.atan2(dot(s0, rh1), dot(rh0, rh1))
    J = k2*dt
    def q(t):
        rho = 1 + e*mp.cos(t)
        return rho, rho*mp.sin(t), rho*mp.cos(t), mp.cos(t)+e*mp.cos(2*t), -(mp.sin(t)+e*mp.sin(2*t))
    rho0, s_, c_, sp_, cp_ = q(th0)
    z = mpf(0)
    f = 1/(1-e*e)
    # pseudo-initial values (the paper's closed-form inverse at theta0), order [x, z, vx, vz]
    Pinv = [[f*(1-e*e), f*3*e*s_*(1/rho0+1/rho0**2), -f*e*s_*(1+1/rho0), f*(-e*c_+2)],
            [z, -f*3*s_*(1/rho0+e*e/rho0**2), f*s_*(1+1/rho0), f*(c_-2*e)],
            [z, -f*3*(c_/rho0+e), f*(c_*(1+1/rho0)+e), -f*s_],
            [z, f*(3*rho0+e*e-1), -f*rho0**2, f*e*s_]]
    rho, s, c, sp, cp = q(th)
    Phi = [[mpf(1), -c*(1+1/rho), s*(1+1/rho), 3*rho*rho*J],
           [z, s, c, 2-3*e*s*J],
           [z, 2*s, 2*c-e, 3*(1-2*e*s*J)],
           [z, sp, cp, -3*e*(sp*J+s/rho**2)]]
    es0 = e*mp.sin(th0); es1 = e*mp.sin(th)
    T0 = [[rho0, z, z, z], [z, rho0, z, z], [-es0, z, 1/(k2*rho0), z], [z, -es0, z, 1/(k2*rho0)]]
    T1i = [[1/rho, z, z, z], [z, 1/rho, z, z], [k2*es1, z, k2*rho, z], [z, k2*es1, z, k2*rho]]
    Pya = mm(T1i, mm(Phi, mm(Pinv, T0)))       # in the paper's order [x, z, vx, vz] = [y, -x, vy, -vx] of the plan
    # plan index of each paper slot and its sign
    slot = [(1, 1), (0, -1), (4, 1), (3, -1)]
    M = [[mpf(0)]*6 for _ in range(6)]
    for i in range(4):
        for j in range(4):
            M[slot[i][0]][slot[j][0]] = slot[i][1]*slot[j][1]*Pya[i][j]
    # out of plane (paper's y = -w^: the two signs cancel)
    d = th - th0
    cy = mp.cos(d); sy = mp.sin(d)
    Y = [[cy, sy], [-sy, cy]]
    U0 = [[rho0, z], [-es0, 1/(k2*rho0)]]
    U1 = [[1/rho, z], [k2*es1, k2*rho]]
    O = mm(U1, mm(Y, U0))
    M[2][2], M[2][5], M[5][2], M[5][5] = O[0][0], O[0][1], O[1][0], O[1][1]
    return M, (Pinv, th0, e)

def mm(A, B):
    return [[sum(A[i][k]*B[k][j] for k in range(len(B))) for j in range(len(B[0]))] for i in range(len(A))]

def elements_to_state(mu, a, e, inc, raan, argp, nu):
    """classical elements -> inertial state (mpf); angles in radians"""
    mu, a, e, inc, raan, argp, nu = [mpf(x) for x in (mu, a, e, inc, raan, argp, nu)]
    p = a*(1-e*e); r = p/(1+e*mp.cos(nu))
    rp = [r*mp.cos(nu), r*mp.sin(nu), mpf(0)]
    k = mp.sqrt(mu/p)
    vp = [-k*mp.sin(nu), k*(e+mp.cos(nu)), mpf(0)]
    cO, sO, ci, si, cw_, sw = mp.cos(raan), mp.sin(raan), mp.cos(inc), mp.sin(inc), mp.cos(argp), mp.sin(argp)
    R = [[cO*cw_-sO*sw*ci, -cO*sw-sO*cw_*ci, sO*si],
         [sO*cw_+cO*sw*ci, -sO*sw+cO*cw_*ci, -cO*si],
         [sw*si, cw_*si, ci]]
    rot = lambda x: [sum(R[i][j]*x[j] for j in range(3)) for i in range(3)]
    return rot(rp), rot(vp)

BLOCKS = [(0, 0), (0, 3), (3, 0), (3, 3)]
def block_err(P, Q):
    """Form A: per 3 x 3 block, the largest |P - Q| over the largest |Q| of that block; returns the four ratios"""
    out = []
    for a, b in BLOCKS:
        d = max(abs(P[a+i][b+j]-Q[a+i][b+j]) for i in range(3) for j in range(3))
        m = max(abs(Q[a+i][b+j]) for i in range(3) for j in range(3))
        out.append(d/m)
    return out

def apply(M, x):
    return [sum(M[i][j]*x[j] for j in range(6)) for i in range(6)]

def period(mu, a): return 2*mp.pi*mp.sqrt(mpf(a)**3/mpf(mu))
def S(x, n=3): return mp.nstr(x, n)

def scaled_err(P, Q, n):
    """Form A as proposed: time measured in 1/n (n the target's mean motion), so that every entry is a pure number
    (the position-from-rate block times n, the rate-from-position block over n); per block, the largest |P - Q|
    over max(1, the largest |Q| of that block).  Returns the four ratios [rr, rv, vr, vv]."""
    out = []
    for a, b in BLOCKS:
        k = n if (a, b) == (0, 3) else (1/n if (a, b) == (3, 0) else 1)
        d = max(abs(P[a+i][b+j]-Q[a+i][b+j]) for i in range(3) for j in range(3))*k
        m = max(abs(Q[a+i][b+j]) for i in range(3) for j in range(3))*k
        out.append(d/max(1, m))
    return out

def mean_motion(mu, r, v):
    al = 2/norm(r) - dot(v, v)/mu
    return mp.sqrt(mu*al**3)

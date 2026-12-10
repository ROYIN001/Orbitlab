"""A correct implementation in IEEE doubles (plain Python floats): the measuring device of claims 3, 4, 5, 6.
Not the product.  kepler_universal and rsw_basis are line-by-line ports of the base (src/astro/base/kepler.ts, frames.ts);
the JavaScript twin (rel.mjs) calls the base itself."""
import math
NAN = float('nan')
EPS = 2.220446049250313e-16

def _stumpff(psi):
    if abs(psi) < 1:
        t2 = 1/2; t3 = 1/6; c2 = 0.0; c3 = 0.0
        for j in range(12):
            c2 += t2; c3 += t3
            t2 *= -psi/((2*j+3)*(2*j+4)); t3 *= -psi/((2*j+4)*(2*j+5))
        return c2, c3
    if psi > 0:
        z = math.sqrt(psi); h = math.sin(z/2)
        return (2*h*h)/psi, (z-math.sin(z))/(psi*z)
    z = math.sqrt(-psi); h = math.sinh(z/2)
    return (2*h*h)/-psi, (math.sinh(z)-z)/(-psi*z)

def kepler_universal(r, v, dt, mu):
    r0 = math.hypot(*r)
    if dt == 0: return list(r), list(v)
    sm = math.sqrt(mu)
    v2 = v[0]*v[0]+v[1]*v[1]+v[2]*v[2]
    sig0 = (r[0]*v[0]+r[1]*v[1]+r[2]*v[2])/sm
    alpha = 2/r0 - v2/mu
    zr = (r0*v2)/mu - 1
    def ev(chi):
        x2 = chi*chi; psi = alpha*x2
        c2, c3 = _stumpff(psi)
        t = (sig0*x2*c2 + zr*x2*chi*c3 + r0*chi)/sm
        rr = x2*c2 + sig0*chi*(1-psi*c3) + r0*(1-psi*c2)
        return t-dt, rr/sm, c2, c3
    sgn = 1 if dt > 0 else -1
    guess = (sm*dt)/r0
    w = min(abs(guess), math.sqrt(r0))
    lo = hi = 0.0
    for k in range(2200):
        f = sgn*ev(sgn*w)[0]
        if not (f < 0): break
        w *= 2
    if sgn > 0: hi = w
    else: lo = -w
    chi = min(hi, max(lo, guess))
    for k in range(100):
        f, d, _, _ = ev(chi)
        if f == 0: break
        if f > 0: hi = chi
        else: lo = chi
        nxt = chi - f/d
        if abs(nxt-chi) <= 4*EPS*abs(chi):
            chi = nxt; break
        if not (nxt > lo and nxt < hi): nxt = lo + (hi-lo)/2
        chi = nxt
        if hi-lo <= 64*EPS*abs(chi): break
    _, _, c2, c3 = ev(chi)
    x2 = chi*chi; psi = alpha*x2
    f = 1 - (x2*c2)/r0
    g = dt - (x2*chi*c3)/sm
    p = [f*r[i]+g*v[i] for i in range(3)]
    rn = math.hypot(*p)
    fd = (sm*chi*(psi*c3-1))/(rn*r0)
    gd = 1 - (x2*c2)/rn
    return p, [fd*r[i]+gd*v[i] for i in range(3)]

def cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
def dot(a, b): return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
def unit(a):
    n = math.hypot(*a); return [a[0]/n, a[1]/n, a[2]/n]
def rsw_basis(r, v):
    w = unit(cross(r, v)); s = unit(cross(w, r))
    return cross(s, w), s, w

def _mean_omega(rt, vt, mu):
    al = 2/math.hypot(*rt) - dot(vt, vt)/mu
    n = math.sqrt(mu*al*al*al)
    w = unit(cross(rt, vt))
    return [n*w[0], n*w[1], n*w[2]]

def relative_state(rt, vt, rc, vc, variant=None, mu=None):
    rh, s, w = rsw_basis(rt, vt)
    h = cross(rt, vt); r2 = dot(rt, rt)
    om = [h[0]/r2, h[1]/r2, h[2]/r2]
    if variant == 'mean-omega': om = _mean_omega(rt, vt, mu)
    d = [rc[i]-rt[i] for i in range(3)]
    dv = [vc[i]-vt[i] for i in range(3)]
    if variant != 'inertial-velocity':
        c = cross(om, d)
        dv = [dv[i]-c[i] for i in range(3)]
    out = [dot(d, rh), dot(d, s), dot(d, w), dot(dv, rh), dot(dv, s), dot(dv, w)]
    if variant == 'axes-swapped':
        out = [out[1], out[0], out[2], out[4], out[3], out[5]]
    return out

def absolute_state(rt, vt, rel, variant=None, mu=None):
    if variant == 'axes-swapped':
        rel = [rel[1], rel[0], rel[2], rel[4], rel[3], rel[5]]
    rh, s, w = rsw_basis(rt, vt)
    h = cross(rt, vt); r2 = dot(rt, rt)
    om = [h[0]/r2, h[1]/r2, h[2]/r2]
    if variant == 'mean-omega': om = _mean_omega(rt, vt, mu)
    d = [rel[0]*rh[i]+rel[1]*s[i]+rel[2]*w[i] for i in range(3)]
    dv = [rel[3]*rh[i]+rel[4]*s[i]+rel[5]*w[i] for i in range(3)]
    c = [0.0, 0.0, 0.0] if variant == 'inertial-velocity' else cross(om, d)
    return [rt[i]+d[i] for i in range(3)], [vt[i]+dv[i]+c[i] for i in range(3)]

def relative_kepler(rt, vt, rel, dt, mu):
    rc, vc = absolute_state(rt, vt, rel)
    rt1, vt1 = kepler_universal(rt, vt, dt, mu)
    rc1, vc1 = kepler_universal(rc, vc, dt, mu)
    return relative_state(rt1, vt1, rc1, vc1)

def cw_matrix(n, dt, form='literal'):
    """form 'literal': 1 - c exactly as the interface prints it; 'half': 1 - c taken as 2 sin^2(n dt / 2)"""
    x = n*dt
    c = math.cos(x); s = math.sin(x)
    if form == 'half':
        hh = math.sin(x/2); omc = 2*hh*hh
    else:
        omc = 1 - c
    return [4-3*c, 0, 0, s/n, 2*omc/n, 0,
            6*(s-x), 1, 0, -2*omc/n, (4*s-3*x)/n, 0,
            0, 0, c, 0, 0, s/n,
            3*n*s, 0, 0, c, 2*s, 0,
            -6*n*omc, 0, 0, -2*s, 4*c-3, 0,
            0, 0, -n*s, 0, 0, c]

def _mm4(A, B):
    return [[A[i][0]*B[0][j]+A[i][1]*B[1][j]+A[i][2]*B[2][j]+A[i][3]*B[3][j] for j in range(4)] for i in range(4)]

def ya_matrix(r0, v0, dt, mu, variant=None, t1=None):
    """The eccentric closed form of the plan (formulas (1)-(9) of the report), in doubles.  variant: wrong variants."""
    r1, v1 = t1 if t1 is not None else kepler_universal(r0, v0, dt, mu)
    hv = cross(r0, v0); h = math.hypot(*hv)
    R0 = math.hypot(*r0); R1 = math.hypot(*r1)
    alpha = 2/R0 - dot(v0, v0)/mu
    if not (alpha > 0 and h > 0): return [NAN]*36
    p = h*h/mu
    k2 = mu*mu/(h*h*h)
    rho0 = p/R0
    q1 = rho0 - 1
    q2 = dot(r0, v0)*h/(mu*R0)
    eta2 = 1 - q1*q1 - q2*q2
    rh0, s0, w0 = rsw_basis(r0, v0)
    cf = dot(rh0, r1)/R1; sf = dot(s0, r1)/R1
    kap = q1*cf - q2*sf
    sig = q1*sf + q2*cf
    rho = 1 + kap
    J = k2*dt
    rate0 = k2*rho0*rho0; rate1 = k2*rho*rho
    if variant == 'mean-rate':
        rate0 = rate1 = k2*eta2**1.5
    if variant == 'mean-J':
        J = k2*eta2**1.5*dt
    S = rho*sf; C = rho*cf
    Sp = rho*cf - sig*sf; Cp = -rho*sf - sig*cf
    u0 = rho0/rate0
    B0 = [[rho0, 0, 0, 0], [0, rho0, 0, 0], [-q2, 0, u0, 0], [0, -q2, 0, u0]]
    g2 = [3*q2/rho0/eta2, 0, (rho0-2*q1)/eta2, q2/eta2]
    g3 = [-3*(rho0+q2*q2/rho0)/eta2, 0, -2*q2/eta2, -2*rho0/eta2]
    g4 = [(2*rho0*rho0+q2*q2-rho0*q1)/eta2, 0, rho0*q2/eta2, rho0*rho0/eta2]
    g1 = [-(rho0+1)*g2[0], 1, -(rho0+1)*g2[2], -(rho0+1)*g2[3]]
    G = [[0, S, C, 2-3*rho*sig*J],
         [1, C*(1+1/rho), -S*(1+1/rho), -3*rho*rho*J],
         [0, Sp, Cp, -3*((kap+kap*kap-sig*sig)*J + sig/rho)],
         [0, -(2*S+q2), q1-2*C, -3*(1-2*rho*sig*J)]]
    u1 = rate1/(rho*rho)
    B1 = [[1/rho, 0, 0, 0], [0, 1/rho, 0, 0], [u1*sig, 0, u1*rho, 0], [0, u1*sig, 0, u1*rho]]
    P = _mm4(B1, _mm4(G, _mm4([g1, g2, g3, g4], B0)))
    M = [0.0]*36
    idx = [0, 1, 3, 4]
    for i in range(4):
        for j in range(4):
            M[6*idx[i]+idx[j]] = P[i][j]
    g0 = rho0*cf - q2*sf
    M[14] = g0/rho
    M[17] = u0*sf/rho
    M[32] = u1*(sig*g0 - rho*(rho0*sf + q2*cf))
    M[35] = u1*u0*(sig*sf + rho*cf)
    return M

# ---- wrong variants as transformations of a matrix (row-major 36)
def v_coriolis(M):
    M = list(M); M[3*6+4] = -M[3*6+4]; M[4*6+3] = -M[4*6+3]; return M
def v_mirror(M):
    d = [1, -1, 1, 1, -1, 1]
    return [M[6*i+j]*d[i]*d[j] for i in range(6) for j in range(6)]
def v_swap(M):
    p = [1, 0, 2, 4, 3, 5]
    return [M[6*p[i]+p[j]] for i in range(6) for j in range(6)]
def v_inertial(M, om0, om1):
    """the matrix a module would return if its rates were the inertial difference v_c - v_t (no omega x rho term):
    W1 M W0^-1 with W = [[I, 0], [Om, I]], Om = [[0, -om, 0], [om, 0, 0], [0, 0, 0]]"""
    A = [list(M[6*i:6*i+6]) for i in range(6)]
    # M W0^-1 : columns  col_x += -(-?) ...  W0^-1 = [[I,0],[-Om0,I]] ; (M W0^-1)[:, pos] = M[:, pos] - M[:, vel] Om0
    B = [row[:] for row in A]
    for i in range(6):
        # (M_vel Om0): column x gets M[i][4]*om0 ; column y gets -M[i][3]*om0
        B[i][0] = A[i][0] - A[i][4]*om0
        B[i][1] = A[i][1] + A[i][3]*om0
    Cc = [row[:] for row in B]
    for j in range(6):
        Cc[3][j] = B[3][j] - om1*B[1][j]
        Cc[4][j] = B[4][j] + om1*B[0][j]
    return [Cc[i][j] for i in range(6) for j in range(6)]

def apply(M, x):
    return [sum(M[6*i+j]*x[j] for j in range(6)) for i in range(6)]

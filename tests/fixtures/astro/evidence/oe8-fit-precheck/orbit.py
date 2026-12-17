"""Two-body orbit problems for the fit: position fixes, range, range rate and angles from a site on a turning Earth.
One model coded once and run in doubles (math) and in many digits (mpmath)."""
import math, numpy as np, mpmath as mp

GM = 3.986004418e14
WE = 7.292115e-5
RE = 6378137.0

class F:   # doubles
    sqrt = staticmethod(math.sqrt); sin = staticmethod(math.sin); cos = staticmethod(math.cos); atan2 = staticmethod(math.atan2)
    sinh = staticmethod(math.sinh); cosh = staticmethod(math.cosh); asin = staticmethod(math.asin)
    num = staticmethod(float); eps = 1e-15
class M:   # many digits
    sqrt = staticmethod(mp.sqrt); sin = staticmethod(mp.sin); cos = staticmethod(mp.cos); atan2 = staticmethod(mp.atan2)
    sinh = staticmethod(mp.sinh); cosh = staticmethod(mp.cosh); asin = staticmethod(mp.asin)
    num = staticmethod(mp.mpf)
    eps = None

def stumpff(K, z):
    if z > 0:
        s = K.sqrt(z); return (1 - K.cos(s)) / z, (s - K.sin(s)) / (s * z)
    if z < 0:
        s = K.sqrt(-z); return (K.cosh(s) - 1) / (-z), (K.sinh(s) - s) / (s * -z)
    return K.num(1) / 2, K.num(1) / 6

def kepler(K, y, dt):
    """State (6) after dt seconds, universal variables, Newton to the working precision. Elliptic orbits, dt != 0 or 0."""
    r0 = y[:3]; v0 = y[3:]
    if dt == 0: return list(y)
    gm = K.num(GM); dt = K.num(dt)
    R = K.sqrt(r0[0] * r0[0] + r0[1] * r0[1] + r0[2] * r0[2]); V2 = v0[0] * v0[0] + v0[1] * v0[1] + v0[2] * v0[2]
    rv = r0[0] * v0[0] + r0[1] * v0[1] + r0[2] * v0[2]
    alpha = 2 / R - V2 / gm
    sg = K.sqrt(gm)
    chi = sg * dt * alpha
    eps = K.eps if K.eps is not None else mp.mpf(10) ** (-mp.mp.dps + 6)
    for _ in range(200):
        z = alpha * chi * chi
        c2, c3 = stumpff(K, z)
        rr = chi * chi * c2 + rv / sg * chi * (1 - z * c3) + R * (1 - z * c2)
        t = chi ** 3 * c3 + rv / sg * chi * chi * c2 + R * chi * (1 - z * c3)
        d = (sg * dt - t) / rr
        chi = chi + d
        if abs(d) <= eps * abs(chi): break
    z = alpha * chi * chi
    c2, c3 = stumpff(K, z)
    f = 1 - chi * chi / R * c2
    g = dt - chi ** 3 / sg * c3
    r = [f * r0[i] + g * v0[i] for i in range(3)]
    Rn = K.sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2])
    fd = sg / (Rn * R) * chi * (z * c3 - 1)
    gd = 1 - chi * chi / Rn * c2
    return r + [fd * r0[i] + gd * v0[i] for i in range(3)]

def site(K, t, lat, lon):
    """Position and velocity of the site, in the same axes as the orbit; the Earth turns about z."""
    th = K.num(lon) + K.num(WE) * K.num(t)
    c = K.cos(K.num(lat)); s = K.sin(K.num(lat)); R = K.num(RE)
    p = [R * c * K.cos(th), R * c * K.sin(th), R * s]
    v = [-K.num(WE) * p[1], K.num(WE) * p[0], K.num(0)]
    return p, v

def computed(K, y, obs):
    """The computed value of each observation; obs: list of (kind, t, lat, lon)."""
    out = []; cache = {}
    for kind, t, lat, lon in obs:
        if t not in cache: cache[t] = kepler(K, y, t)
        s = cache[t]
        if kind in ('x', 'y', 'z'):
            out.append(s['xyz'.index(kind)]); continue
        p, pv = site(K, t, lat, lon)
        d = [s[i] - p[i] for i in range(3)]; dv = [s[3 + i] - pv[i] for i in range(3)]
        rho = K.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2])
        if kind == 'range': out.append(rho)
        elif kind == 'rate': out.append((d[0] * dv[0] + d[1] * dv[1] + d[2] * dv[2]) / rho)
        elif kind == 'ra': out.append(K.atan2(d[1], d[0]))
        elif kind == 'dec': out.append(K.asin(d[2] / rho))
    return out

def elevation(y, t, lat, lon):
    s = kepler(F, y, t); p, _ = site(F, t, lat, lon)
    d = [s[i] - p[i] for i in range(3)]; rho = math.sqrt(sum(a * a for a in d)); up = math.sqrt(sum(a * a for a in p))
    return math.asin(sum(d[i] * p[i] for i in range(3)) / (rho * up))

def wrap(K, a):
    pi = math.pi if K is F else mp.pi
    while a > pi: a -= 2 * pi
    while a < -pi: a += 2 * pi
    return a

def jac_mp(y, obs, sig):
    """The weighted partials in many digits by central differences, as doubles and as mp."""
    n = 6; cols = []
    for j in range(n):
        h = (abs(y[j]) + 1) * mp.mpf(10) ** (-mp.mp.dps // 3)
        yp = list(y); ym = list(y); yp[j] += h; ym[j] -= h
        cp = computed(M, yp, obs); cm = computed(M, ym, obs)
        cols.append([(cp[i] - cm[i]) / (2 * h) / sig[i] for i in range(len(obs))])
    return cols   # cols[j][i]

def cost_mp(y, obs, values, sig):
    c = computed(M, y, obs); m = len(obs)
    r = [((values[i] - c[i]) if obs[i][0] != 'ra' else wrap(M, values[i] - c[i])) / sig[i] for i in range(m)]
    return r, mp.fsum(v * v for v in r)

def gn_mp(y0, obs, values, sig, steps=200, tol=None):
    """Gauss-Newton in many digits, the step halved while it raises the cost, to the least squares answer."""
    y = [mp.mpf(v) for v in y0]; m = len(obs); sizes = []
    tol = tol or mp.mpf(10) ** (-mp.mp.dps // 3 + 4)
    r, cost = cost_mp(y, obs, values, sig)
    for _ in range(steps):
        cols = jac_mp(y, obs, sig)
        N = mp.matrix(6, 6); g = mp.matrix(6, 1)
        for a in range(6):
            g[a] = mp.fsum(cols[a][i] * r[i] for i in range(m))
            for b in range(a, 6):
                N[a, b] = N[b, a] = mp.fsum(cols[a][i] * cols[b][i] for i in range(m))
        C = N ** -1
        d = C * g
        size = max(abs(d[a]) / mp.sqrt(C[a, a]) for a in range(6)); sizes.append(float(size))
        if size <= tol: break
        alpha = mp.mpf(1)
        while True:
            trial = [y[a] + alpha * d[a] for a in range(6)]
            try:
                rt, ct = cost_mp(trial, obs, values, sig)
            except Exception:
                ct = mp.inf
            if ct < cost or alpha < mp.mpf(2) ** -60: break
            alpha /= 2
        if not ct < cost: break
        y, r, cost = trial, rt, ct
    dd = [mp.sqrt(N[j, j]) for j in range(6)]
    Ns = mp.matrix(6, 6)
    for a in range(6):
        for b in range(6): Ns[a, b] = N[a, b] / (dd[a] * dd[b])
    ev = mp.eigsy(Ns, eigvals_only=True)
    return y, C, cost, sizes, mp.sqrt(max(ev) / min(ev)), cols

def model_double(obs, values, sig, exact_partials=True, h=None):
    """The model for the engine: residuals in doubles; partials from many digits (rounded) or by double differences."""
    m = len(obs); sigf = np.array([float(s) for s in sig]); vals = [float(v) for v in values]
    def model(x, partials):
        try:
            c = computed(F, [float(v) for v in x], obs)
        except (ValueError, ZeroDivisionError, OverflowError):
            return None
        r = np.array([(vals[i] - c[i]) if obs[i][0] != 'ra' else wrap(F, vals[i] - c[i]) for i in range(m)]) / sigf
        if not np.all(np.isfinite(r)): return None
        if not partials: return r, None
        if exact_partials:
            cols = jac_mp([mp.mpf(float(v)) for v in x], obs, [mp.mpf(float(s)) for s in sigf])
            J = np.array([[float(cols[j][i]) for j in range(6)] for i in range(m)])
        else:
            J = np.zeros((m, 6))
            for j in range(6):
                step = (h[j] if h else 1e-6 * (abs(x[j]) + 1))
                xp = np.array(x, dtype=float); xm = xp.copy(); xp[j] += step; xm[j] -= step
                J[:, j] = (np.array(computed(F, list(xp), obs)) - np.array(computed(F, list(xm), obs))) / (xp[j] - xm[j]) / sigf
        return r, J
    return model

def state(a, e, inc, raan, argp, nu):
    p = a * (1 - e * e); r = p / (1 + e * math.cos(nu))
    rp = [r * math.cos(nu), r * math.sin(nu), 0.0]; vp = [-math.sqrt(GM / p) * math.sin(nu), math.sqrt(GM / p) * (e + math.cos(nu)), 0.0]
    cO, sO, ci, si, cw, sw = math.cos(raan), math.sin(raan), math.cos(inc), math.sin(inc), math.cos(argp), math.sin(argp)
    Rm = [[cO * cw - sO * sw * ci, -cO * sw - sO * cw * ci, sO * si], [sO * cw + cO * sw * ci, -sO * sw + cO * cw * ci, -cO * si], [sw * si, cw * si, ci]]
    rot = lambda v: [sum(Rm[i][k] * v[k] for k in range(3)) for i in range(3)]
    return rot(rp) + rot(vp)

ORBITS = {
    'station': state(6.78e6, 0.0008, math.radians(51.6), 0.3, 1.0, 0.2),
    'sun-synchronous': state(7.08e6, 0.0012, math.radians(98.2), 2.0, 0.5, 4.0),
    'transfer': state(2.44e7, 0.73, math.radians(27.0), 1.0, 3.0, 0.4),
    'molniya': state(2.656e7, 0.72, math.radians(63.4), 4.0, 4.71, 2.0),
    'navigation': state(2.656e7, 0.005, math.radians(55.0), 5.0, 0.1, 1.0),
    'stationary': state(4.2164e7, 0.0003, math.radians(0.05), 0.0, 0.0, 1.8),
}
SITE = (math.radians(13.7), math.radians(100.5))

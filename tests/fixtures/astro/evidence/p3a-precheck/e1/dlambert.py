"""A Lambert solver in plain IEEE doubles (math module only): the MEASURING DEVICE of pre-check E-1.

It is reference-side scratch code, not the product.  It follows the draft interface of
src/astro/tools/lambert.ts (INTERFACE.md): lambert, lambert_max_revolutions, way_for, arc_minimum_radius.
Vectors are lists [x, y, z]; metres, seconds, m^3/s^2.

Formulation: Izzo's x (Celest. Mech. Dyn. Astron. 121, 2015).  Choices made for doubles:
  * lambda and sigma come from |r1 x r2| on the side where 1 - c/s or 1 - rho^2 would cancel
    (lambda near 0: 180 degrees; sigma near 0: 0 and 360 degrees);
  * y - lambda x and y + lambda x: the one that cancels is taken as (1 - lambda^2) / (the other);
  * time of flight for zero revolutions: Battin's hypergeometric series wherever
    S1 = sin^2(psi/2) is under 0.2 in size (that covers the parabola x = 1 and lambda -> 1),
    else the Lancaster-Blanchard closed form with psi from atan2 (ellipse) or asinh (hyperbola);
  * the root: a bracket, then Householder steps of order three kept inside the bracket (bisection
    whenever a step leaves it or stalls); finder='bisect' is plain bisection until the bracket is two
    neighbouring doubles;
  * the minimum time: the root of dT/dx on (0, 1) (dT/dx(0) = -2 < 0), by Halley steps kept inside a bracket.

Switches (keyword `variant`) make the deliberately WRONG variants of the brief:
  'swap_branch', 'ignore_way', 'fixed_mu', 'flip_vr2', 'tmin_prev', 'zero_rev'.
"""
import math

NAN = float('nan')
PI = math.pi
EPS = 2.0 ** -52
FIXED_MU = 3.986004418e14


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def _two_prod(a, b):
    """Dekker/Veltkamp: p + e = a * b exactly (no fused multiply-add, as in JavaScript)."""
    p = a * b
    t = 134217729.0 * a
    ah = t - (t - a); al = a - ah
    t = 134217729.0 * b
    bh = t - (t - b); bl = b - bh
    e = ((ah * bh - p) + ah * bl + al * bh) + al * bl
    return p, e


def _diff_of_products(a, b, c, d):
    """a*b - c*d with the products exact, the result rounded twice at most."""
    p1, e1 = _two_prod(a, b)
    p2, e2 = _two_prod(c, d)
    s = p1 - p2
    bb = s - p1
    err = (p1 - (s - bb)) + (-p2 - bb)
    return s + (err + (e1 - e2))


def _cross_exact(a, b):
    return [_diff_of_products(a[1], b[2], a[2], b[1]),
            _diff_of_products(a[2], b[0], a[0], b[2]),
            _diff_of_products(a[0], b[1], a[1], b[0])]


def _norm(a):
    return math.hypot(a[0], a[1], a[2])


def _finite(*xs):
    for x in xs:
        if not math.isfinite(x):
            return False
    return True


def _hyp(z):
    """2F1(3, 1; 5/2; z) by its series, for |z| < 0.2 or so."""
    term = 1.0
    s = 1.0
    n = 0
    while n < 400:
        term *= (3.0 + n) / (2.5 + n) * z
        s2 = s + term
        n += 1
        if s2 == s:
            break
        s = s2
    return s


def _yparts(x, lam, om):
    """y, y + lam x, y - lam x  (om = 1 - lam^2 = c/s)."""
    y = math.sqrt(om + lam * lam * x * x)
    lx = lam * x
    if lx >= 0.0:
        ypl = y + lx
        ymn = om / ypl if ypl > 0.0 else 0.0
    else:
        ymn = y - lx
        ypl = om / ymn
    return y, ypl, ymn


def tof(x, lam, om, N):
    """Non-dimensional time of flight T(x) = dt sqrt(2 mu / s^3)."""
    y, ypl, eta = _yparts(x, lam, om)
    E = (1.0 - x) * (1.0 + x)
    g = x * y + lam * E                    # cos psi (ellipse) or cosh psi (hyperbola)
    if N == 0 and 1.0 + g > 0.5:
        S1 = eta * eta * E / (2.0 * (1.0 + g))
        if abs(S1) < 0.2:
            return (eta * eta * eta * (4.0 / 3.0) * _hyp(S1) + 4.0 * lam * eta) / 2.0
    if E == 0.0:
        return math.inf
    if E > 0.0:
        q = math.sqrt(E)
        psi = math.atan2(eta * q, g)
        return ((psi + N * PI) / q - x + lam * y) / E
    if N != 0:
        return math.inf
    q = math.sqrt(-E)
    psi = math.asinh(eta * q)
    return (x - lam * y - psi / q) / (-E)


def dtof(x, lam, om, T):
    """dT/dx, d2T/dx2, d3T/dx3 (Izzo eq. 22); used for steps only, never for the answer."""
    y = math.sqrt(om + lam * lam * x * x)
    E = (1.0 - x) * (1.0 + x)
    l3 = lam * lam * lam
    d1 = (3.0 * T * x - 2.0 + 2.0 * l3 * x / y) / E
    d2 = (3.0 * T + 5.0 * x * d1 + 2.0 * om * l3 / (y * y * y)) / E
    d3 = (7.0 * x * d2 + 8.0 * d1 - 6.0 * om * l3 * lam * lam * x / (y ** 5)) / E
    return d1, d2, d3


def _tol(x):
    return 2.0 * EPS * max(abs(x), 1.0)


def _root(f_and_d, a, b, x0, finder):
    """Root of f between a and b, where f(a) > 0 >= f(b) (a may be above b).  f_and_d(x) -> (f, step) with
    `step` the proposed Householder correction (x_new = x - step) or None."""
    lo, hi = (a, b) if a < b else (b, a)
    a_is_lo = a < b
    if finder == 'bisect':
        for _ in range(2200):
            mid = lo + (hi - lo) / 2.0
            if not (lo < mid < hi):
                break
            f, _s = f_and_d(mid, False)
            if (f > 0.0) == a_is_lo:
                lo = mid
            else:
                hi = mid
        fl = abs(f_and_d(lo, False)[0]); fh = abs(f_and_d(hi, False)[0])
        return lo if fl <= fh else hi
    x = x0 if (lo < x0 < hi) else lo + (hi - lo) / 2.0
    for it in range(400):
        f, step = f_and_d(x, it < 60)
        if f == 0.0:
            return x
        if (f > 0.0) == a_is_lo:
            lo = x
        else:
            hi = x
        nxt = x - step if step is not None else NAN
        if not (lo < nxt < hi):
            nxt = lo + (hi - lo) / 2.0
            if not (lo < nxt < hi):
                break
        if abs(nxt - x) <= _tol(x):
            x = nxt
            break
        x = nxt
    return x


def _householder(f, d1, d2, d3):
    den = d1 * (d1 * d1 - f * d2) + d3 * f * f / 6.0
    if den == 0.0 or not math.isfinite(den):
        return None
    st = f * (d1 * d1 - f * d2 / 2.0) / den
    return st if math.isfinite(st) else None


def x_min_time(lam, om, N):
    """(x_min, T_min) of T(x) on (-1, 1) for N >= 1."""
    def fd(x, want):
        T = tof(x, lam, om, N)
        d1, d2, d3 = dtof(x, lam, om, T)
        st = None
        if want:
            den = 2.0 * d2 * d2 - d1 * d3
            if den != 0.0 and math.isfinite(den):
                st = 2.0 * d1 * d2 / den           # Halley on dT/dx
                if not math.isfinite(st):
                    st = None
        return -d1, st                              # -dT/dx: positive at 0, negative near 1
    hi = math.nextafter(1.0, 0.0)
    xm = _root(fd, 0.0, hi, 0.5, 'householder')
    return xm, tof(xm, lam, om, N)


def _validate(r1, r2, dt, mu, way, revolutions, branch):
    try:
        nums = list(r1) + list(r2) + [dt, mu, revolutions]
        if len(r1) != 3 or len(r2) != 3:
            return False
        if not _finite(*[float(q) for q in nums]):
            return False
    except (TypeError, ValueError):
        return False
    if not (mu > 0.0) or not (dt > 0.0):
        return False
    if _norm(r1) == 0.0 or _norm(r2) == 0.0:
        return False
    if revolutions < 0 or revolutions != math.floor(revolutions):
        return False
    if way not in ('short', 'long') or branch not in ('left', 'right'):
        return False
    return True


def _geometry(r1, r2, way, cross):
    R1 = _norm(r1); R2 = _norm(r2)
    h = _cross_exact(r1, r2) if cross == 'exact' else _cross(r1, r2)
    H = _norm(h)
    if H == 0.0:
        return None
    cv = [r2[0] - r1[0], r2[1] - r1[1], r2[2] - r1[2]]
    c = _norm(cv)
    s = (R1 + R2 + c) / 2.0
    d = _dot(r1, r2)
    P = R1 * R2
    om = c / s                                   # 1 - lambda^2
    if d >= 0.0:
        lam = math.sqrt((P + d) / 2.0) / s
        sigma = H * math.sqrt(2.0 / (P + d)) / c
    else:
        q = math.sqrt(2.0 * (P - d))
        lam = H / (s * q)
        sigma = q / c
    if lam > 1.0:
        lam = 1.0
    if sigma > 1.0:
        sigma = 1.0
    rho = (R1 - R2) / c
    if rho >= 0.0:
        opr = 1.0 + rho; omr = sigma * sigma / opr
    else:
        omr = 1.0 - rho; opr = sigma * sigma / omr
    sgn = -1.0 if way == 'long' else 1.0
    lam *= sgn
    ih = [sgn * q / H for q in h]
    ir1 = [q / R1 for q in r1]; ir2 = [q / R2 for q in r2]
    it1 = _cross(ih, ir1); it2 = _cross(ih, ir2)
    return dict(R1=R1, R2=R2, c=c, s=s, lam=lam, om=om, sigma=sigma, rho=rho, opr=opr, omr=omr,
                ir1=ir1, ir2=ir2, it1=it1, it2=it2)


def _answer(status, v1=None, v2=None, minimum_time=NAN, x=NAN):
    return dict(status=status, v1=v1 or [NAN] * 3, v2=v2 or [NAN] * 3, minimumTime=minimum_time, x=x)


def _solve_x(T, lam, om, N, branch, xm, finder):
    def fd(x, want):
        t = tof(x, lam, om, N)
        f = t - T
        st = None
        if want and math.isfinite(t):
            d1, d2, d3 = dtof(x, lam, om, t)
            if _finite(d1, d2, d3):
                st = _householder(f, d1, d2, d3)
        return f, st
    if N == 0:
        T0 = tof(0.0, lam, om, 0)
        T1 = tof(1.0, lam, om, 0)
        if T >= T0:
            a, b = math.nextafter(-1.0, 0.0), 0.0
            x0 = (T0 / T) ** (2.0 / 3.0) - 1.0
            if T == T0:
                return 0.0
            if not (tof(a, lam, om, 0) > T):
                return a
        elif T >= T1:
            if T == T1:
                return 1.0
            a, b = 0.0, 1.0
            x0 = (T0 / T) ** (math.log(2.0) / math.log(T0 / T1)) - 1.0 if T0 > T1 else 0.5
        else:
            a = 1.0
            b = 2.0
            k = 0
            while tof(b, lam, om, 0) > T and k < 1100:
                a = b; b *= 2.0; k += 1
            l5 = lam ** 5
            x0 = 2.5 * T1 * (T1 - T) / (T * (1.0 - l5)) + 1.0 if l5 < 1.0 else 2.0
        return _root(fd, a, b, x0, finder)
    # N >= 1: T(xm) <= T on entry unless rounding says otherwise
    if not (tof(xm, lam, om, N) < T):
        return xm
    if branch == 'left':
        a = math.nextafter(-1.0, 0.0)
        q = ((N * PI + PI) / (8.0 * T)) ** (2.0 / 3.0)
    else:
        a = math.nextafter(1.0, 0.0)
        q = ((8.0 * T) / (N * PI)) ** (2.0 / 3.0)
    x0 = (q - 1.0) / (q + 1.0)
    if not (tof(a, lam, om, N) > T):
        return a
    return _root(fd, a, xm, x0, finder)


def lambert(r1, r2, dt, mu, way, revolutions=0, branch='left', variant=None, finder='householder', cross='plain'):
    if not _validate(r1, r2, dt, mu, way, revolutions, branch):
        return _answer('invalid')
    N = int(revolutions)
    if variant == 'ignore_way':
        way = 'short'
    if variant == 'fixed_mu':
        mu = FIXED_MU
    if variant == 'swap_branch' and N >= 1:
        branch = 'right' if branch == 'left' else 'left'
    g = _geometry(r1, r2, way, cross)
    if g is None:
        return _answer('no-unique-plane')
    lam, om, s = g['lam'], g['om'], g['s']
    tscale = math.sqrt(2.0 * mu / s) / s
    T = dt * tscale
    xm = NAN
    minimum_time = 0.0
    if N >= 1:
        xm, Tm = x_min_time(lam, om, N)
        minimum_time = Tm / tscale
        if variant == 'tmin_prev':
            minimum_time = x_min_time(lam, om, N - 1)[1] / tscale if N >= 2 else 0.0
        if dt < minimum_time:
            return _answer('below-minimum-time', minimum_time=minimum_time)
    Nsolve = 0 if variant == 'zero_rev' else N
    x = _solve_x(T, lam, om, Nsolve, branch, xm, finder)
    y, ypl, ymn = _yparts(x, lam, om)
    gamma = math.sqrt(mu * s / 2.0)
    R1, R2 = g['R1'], g['R2']
    ly = lam * y
    vr1 = gamma * (ly * g['omr'] - x * g['opr']) / R1
    vr2 = -gamma * (ly * g['opr'] - x * g['omr']) / R2
    if variant == 'flip_vr2':
        vr2 = -vr2
    vt = gamma * g['sigma'] * ypl
    vt1 = vt / R1; vt2 = vt / R2
    v1 = [vr1 * g['ir1'][i] + vt1 * g['it1'][i] for i in range(3)]
    v2 = [vr2 * g['ir2'][i] + vt2 * g['it2'][i] for i in range(3)]
    return _answer('ok', v1, v2, minimum_time, x)


def lambert_max_revolutions(r1, r2, dt, mu, way, variant=None, cross='plain'):
    if not _validate(r1, r2, dt, mu, way, 0, 'left'):
        return NAN
    if variant == 'ignore_way':
        way = 'short'
    if variant == 'fixed_mu':
        mu = FIXED_MU
    g = _geometry(r1, r2, way, cross)
    if g is None:
        return NAN
    lam, om, s = g['lam'], g['om'], g['s']
    tscale = math.sqrt(2.0 * mu / s) / s
    T = dt * tscale
    N = int(math.floor(T / PI))           # T_min(N) >= N pi
    if variant == 'tmin_prev':
        N += 1
    while N >= 1:
        k = N - 1 if variant == 'tmin_prev' else N
        tm = x_min_time(lam, om, k)[1] / tscale if k >= 1 else 0.0
        if dt >= tm:
            break
        N -= 1
    return N


def way_for(r1, r2, prograde):
    hz = r1[0] * r2[1] - r1[1] * r2[0]
    if hz == 0.0:
        return 'short'
    return 'short' if (hz > 0.0) == bool(prograde) else 'long'


def arc_minimum_radius(r1, v1, r2, v2, mu, revolutions, rule='full'):
    """rule='full': the arc passes periapsis when the radial velocity goes from negative to positive, or keeps
    its sign while the radius moves the other way (outbound at both ends with |r2| < |r1|, inbound at both ends
    with |r2| > |r1|).  rule='literal': only the sentence of the draft interface (negative at r1, positive at r2)."""
    h = _cross(r1, v1)
    h2 = _dot(h, h)
    p = h2 / mu
    R1 = _norm(r1); R2 = _norm(r2)
    e2 = 1.0 + p * (_dot(v1, v1) / mu - 2.0 / R1)
    e = math.sqrt(e2) if e2 > 0.0 else 0.0
    rp = p / (1.0 + e)
    if revolutions >= 1:
        return rp
    rv1 = _dot(r1, v1); rv2 = _dot(r2, v2)
    if rule == 'literal':
        passes = rv1 < 0.0 and rv2 > 0.0
    else:
        passes = (rv1 <= 0.0 and rv2 >= 0.0) or (rv1 > 0.0 and rv2 > 0.0 and R2 < R1) or (rv1 < 0.0 and rv2 < 0.0 and R2 > R1)
    return min(rp, R1, R2) if passes else min(R1, R2)

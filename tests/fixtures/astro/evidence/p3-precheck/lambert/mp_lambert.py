"""Arbitrary-precision Lambert solver (mpmath, 50 digits out, guard digits inside).

Formulation: Lancaster-Blanchard / Izzo x-parametrisation with the time of
flight in Lagrange's (alpha, beta) form, solved by plain bisection (no
derivative is trusted for a root).  Only the location of the multi-revolution
minimum uses the analytic dT/dx, and that minimum is afterwards checked against
a grid of direct T evaluations.

    s = (r1 + r2 + c)/2,  lambda = +-sqrt(1 - c/s)  (+ short way, - long way)
    T = sqrt(2 mu / s^3) * dt
    x in (-1, 1) ellipse (x = 0 minimum energy), x = 1 parabola, x > 1 hyperbola
    a = s / (2 (1 - x^2))

For N >= 1, T(x) on (-1, 1) has one minimum T_min(N) at x_min; for T > T_min
there are two roots: "left" (x < x_min) and "right" (x > x_min).

Direction: `long_way` False means the transfer angle is the angle between r1
and r2 (< 180 deg) and the orbit normal is +(r1 x r2); True means the transfer
angle is 360 deg minus that and the normal is -(r1 x r2).  When r1 and r2 are
exactly antiparallel a `normal` must be supplied (the plane is not unique).

solve(...) returns a dict: status 'ok' with v1, v2, x, ... or status 'none'
with a 'reason' string.
"""
from mpmath import mp, mpf

mp.dps = 50
WORK = 150


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _cross(a, b):
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


def _norm(a):
    return mp.sqrt(_dot(a, a))


def tof_x(x, lam, N):
    """Non-dimensional time of flight T(x) (Lagrange form).  Call inside workdps."""
    if abs(x - 1) < mpf(10) ** (-(WORK // 2 + 5)):
        if N != 0:
            return mp.inf
        return 2 * (1 - lam ** 3) / 3
    if x < 1:
        a = 1 / (1 - x * x)
        alfa = 2 * mp.acos(x)
        beta = 2 * mp.asin(mp.sqrt(lam * lam / a))
        if lam < 0:
            beta = -beta
        return a * mp.sqrt(a) * ((alfa - mp.sin(alfa)) - (beta - mp.sin(beta)) + 2 * mp.pi * N) / 2
    if N != 0:
        return mp.inf
    a = 1 / (1 - x * x)
    alfa = 2 * mp.acosh(x)
    beta = 2 * mp.asinh(mp.sqrt(-lam * lam / a))
    if lam < 0:
        beta = -beta
    return -a * mp.sqrt(-a) * ((beta - mp.sinh(beta)) - (alfa - mp.sinh(alfa))) / 2


def dtof_x(x, lam, N):
    """Analytic dT/dx (Izzo 2015 eq. 22); used only to locate x_min."""
    T = tof_x(x, lam, N)
    y = mp.sqrt(1 - lam * lam * (1 - x * x))
    return (3 * T * x - 2 + 2 * lam ** 3 * x / y) / (1 - x * x)


def _bisect(f, lo, hi, flo_positive):
    """Root of monotone f on [lo, hi]; flo_positive: f(lo) > 0 > f(hi)."""
    tol = mpf(10) ** (-(WORK - 20))
    for _ in range(4 * WORK + 100):
        mid = (lo + hi) / 2
        fm = f(mid)
        if fm == 0:
            return mid
        if (fm > 0) == flo_positive:
            lo = mid
        else:
            hi = mid
        if hi - lo <= tol * max(1, abs(mid)):
            break
    return (lo + hi) / 2


def geometry(r1, r2, long_way, normal=None):
    """Returns dict with lam, s, c, R1, R2, unit vectors; or status none."""
    r1 = [mpf(x) for x in r1]; r2 = [mpf(x) for x in r2]
    R1 = _norm(r1); R2 = _norm(r2)
    if R1 == 0 or R2 == 0:
        return dict(status='none', reason='a position vector is zero')
    cv = [r2[i] - r1[i] for i in range(3)]
    c = _norm(cv)
    s = (R1 + R2 + c) / 2
    crs = _cross(r1, r2); cm = _norm(crs)
    d = _dot(r1, r2)
    ir1 = [x / R1 for x in r1]; ir2 = [x / R2 for x in r2]
    g = dict(R1=R1, R2=R2, c=c, s=s, ir1=ir1, ir2=ir2, degenerate=None)
    if c == 0:
        return dict(status='none', reason='r1 equals r2: infinitely many orbits (any orbit of period dt/k through the point)')
    if cm == 0 and d > 0:
        # collinear, same side: only rectilinear (radial) motion joins them
        g['degenerate'] = 'rectilinear'
        ih = None
    elif cm == 0 and d < 0:
        if normal is None:
            return dict(status='none', reason='r1 and r2 exactly antiparallel (180 deg): transfer plane not unique; supply a normal')
        nv = [mpf(x) for x in normal]
        nn = _norm(nv)
        if nn == 0 or abs(_dot(nv, r1)) > mpf(10) ** (-40) * nn * R1:
            return dict(status='none', reason='supplied normal is not perpendicular to r1')
        ih = [x / nn for x in nv]
        g['degenerate'] = 'antipodal-with-normal'
    else:
        ih = [x / cm for x in crs]
        if long_way:
            ih = [-x for x in ih]
    lam2 = (R1 + R2 - c) / (2 * s)          # = 1 - c/s without the cancellation
    lam = mp.sqrt(lam2)
    if long_way and g['degenerate'] != 'antipodal-with-normal':
        lam = -lam
    g.update(lam=lam, lam2=lam2, ih=ih)
    if ih is not None:
        g['it1'] = _cross(ih, ir1); g['it2'] = _cross(ih, ir2)
    else:
        g['it1'] = [mpf(0)] * 3; g['it2'] = [mpf(0)] * 3
    g['status'] = 'ok'
    return g


def tmin(lam, N):
    """(x_min, T_min) of T(x) on (-1, 1) for N >= 1.  Inside workdps."""
    eps = mpf(10) ** (-30)
    lo, hi = -1 + eps, 1 - eps
    # dT/dx -> -inf at x -> -1 and +inf at x -> +1
    assert dtof_x(lo, lam, N) < 0 < dtof_x(hi, lam, N)
    xm = _bisect(lambda x: dtof_x(x, lam, N), lo, hi, flo_positive=False)
    return xm, tof_x(xm, lam, N)


def solve(mu, r1, r2, dt, N=0, branch=None, long_way=False, normal=None):
    with mp.workdps(WORK):
        mu = mpf(mu); dt = mpf(dt)
        out = dict(N=N, branch=branch, long_way=long_way)
        if not (dt > 0):
            out.update(status='none', reason='time of flight is not positive')
            return out
        g = geometry(r1, r2, long_way, normal)
        if g['status'] != 'ok':
            out.update(g)
            return out
        lam, s, c, R1, R2 = g['lam'], g['s'], g['c'], g['R1'], g['R2']
        T = mp.sqrt(2 * mu / s ** 3) * dt
        out['T'] = +T
        out['lam'] = +lam
        if N == 0:
            f = lambda x: tof_x(x, lam, 0) - T
            lo = mpf(-1) / 2
            k = 0
            while f(lo) <= 0:
                lo = -1 + (lo + 1) / 2; k += 1
                if k > 4 * WORK:
                    out.update(status='none', reason='could not bracket (x -> -1)')
                    return out
            hi = mpf(2)
            k = 0
            while f(hi) >= 0:
                hi *= 2; k += 1
                if k > 4 * WORK:
                    out.update(status='none', reason='could not bracket (x -> inf)')
                    return out
            x = _bisect(f, lo, hi, flo_positive=True)
        else:
            if branch not in ('left', 'right'):
                raise ValueError('branch must be left or right for N >= 1')
            xm, Tm = tmin(lam, N)
            out['x_min'] = +xm
            out['T_min'] = +Tm
            out['dt_min'] = +(Tm / mp.sqrt(2 * mu / s ** 3))
            if T < Tm:
                out.update(status='none',
                           reason='time of flight below the minimum for N=%d (dt=%s s < dt_min=%s s)'
                                  % (N, mp.nstr(dt, 17), mp.nstr(out['dt_min'], 17)))
                return out
            f = lambda x: tof_x(x, lam, N) - T
            if T == Tm:
                x = xm
            elif branch == 'left':
                lo = (xm - 1) / 2
                while f(lo) <= 0:
                    lo = -1 + (lo + 1) / 2
                x = _bisect(f, lo, xm, flo_positive=True)
            else:
                hi = (xm + 1) / 2
                while f(hi) <= 0:
                    hi = 1 - (1 - hi) / 2
                x = _bisect(f, xm, hi, flo_positive=False)
        # velocities (Izzo 2015 eq. 29-30 form)
        gamma = mp.sqrt(mu * s / 2)
        rho = (R1 - R2) / c
        sigma = mp.sqrt(1 - rho * rho)
        y = mp.sqrt(1 - g['lam2'] * (1 - x * x))
        vr1 = gamma * ((lam * y - x) - rho * (lam * y + x)) / R1
        vr2 = -gamma * ((lam * y - x) + rho * (lam * y + x)) / R2
        vt = gamma * sigma * (y + lam * x)
        v1 = [vr1 * g['ir1'][i] + vt / R1 * g['it1'][i] for i in range(3)]
        v2 = [vr2 * g['ir2'][i] + vt / R2 * g['it2'][i] for i in range(3)]
        out.update(status='ok', x=+x, v1=[+q for q in v1], v2=[+q for q in v2],
                   degenerate=g['degenerate'])
        # informative orbit quantities
        if x != 1:
            a = s / (2 * (1 - x * x))
            out['a'] = +a
        else:
            out['a'] = mp.inf
        r1v = [mpf(q) for q in r1]
        h = _cross(r1v, v1); hm = _norm(h)
        p = hm * hm / mu
        energy = _dot(v1, v1) / 2 - mu / R1
        e2 = 1 + 2 * energy * hm * hm / (mu * mu)
        e = mp.sqrt(e2) if e2 > 0 else mpf(0)
        out['e'] = +e
        rp = p / (1 + e)
        out['rp'] = +rp
        # does the arc pass periapsis?  true anomaly at r1 from the e-vector
        if g['degenerate'] == 'rectilinear':
            out['min_radius_on_arc'] = mpf(0) if (lam < 0 or N > 0) else +min(R1, R2)
            if lam < 0 or N > 0:
                out['degenerate'] = 'rectilinear-through-centre'
        else:
            rv = _dot(r1v, v1)
            cosnu = (p / R1 - 1) / e if e > 0 else mpf(1)
            sinnu = (rv * hm / (mu * R1)) / e if e > 0 else mpf(0)
            nu1 = mp.atan2(sinnu, cosnu) % (2 * mp.pi)
            theta = mp.acos(max(-1, min(1, _dot(g['ir1'], g['ir2']))))
            if lam < 0:
                theta = 2 * mp.pi - theta
            passes = (N > 0) or (nu1 + theta >= 2 * mp.pi) or nu1 == 0
            out['passes_periapsis'] = bool(passes)
            out['min_radius_on_arc'] = +(rp if passes else min(R1, R2))
    return out


def verify_tmin_grid(lam, N, npts=400):
    """Independent check of T_min: the smallest T on a grid must not undercut it,
    and the grid minimum must sit next to x_min."""
    with mp.workdps(40):
        lam = mpf(lam)
        xm, Tm = tmin(lam, N)
        best = None
        for k in range(1, npts):
            x = -1 + mpf(2 * k) / npts
            t = tof_x(x, lam, N)
            if best is None or t < best[1]:
                best = (x, t)
        ok = best[1] >= Tm * (1 - mpf(10) ** (-30)) and abs(best[0] - xm) <= mpf(2) / npts
        # derivative formula against a numerical derivative at three points
        derr = mpf(0)
        for x in (mpf('-0.6'), mpf('0.1'), mpf('0.7')):
            num = mp.diff(lambda q: tof_x(q, lam, N), x)
            derr = max(derr, abs(num - dtof_x(x, lam, N)) / (1 + abs(num)))
        return bool(ok), float(derr)

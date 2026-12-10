"""Exact two-body Kepler step in mpmath (universal variables, Stumpff functions).

Written separately from mp_lambert.py and sharing no code with it: this is the
judge of every Lambert answer.  Public precision is mp.dps = 50; all internal
work runs with guard digits (WORK) so the returned state is good to ~50 digits.

    kepler_step(mu, r0, v0, dt) -> (r, v)   lists of mpf

The universal Kepler equation
    sqrt(mu)*dt = sigma0*chi^2*C(z) + (1 - alpha*r0)*chi^3*S(z) + r0*chi,  z = alpha*chi^2
is strictly increasing in chi (its derivative is r(chi)/1 > 0 off a collision),
so it is bracketed by doubling and solved by Newton steps kept inside the
bracket (bisection whenever Newton leaves it), then checked by a sign change.
"""
from mpmath import mp, mpf

mp.dps = 50
WORK = 150


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _stumpff(z):
    """C(z), S(z) with C = (1-cos sqrt z)/z, S = (sqrt z - sin sqrt z)/sqrt(z)^3."""
    if abs(z) < mpf(10) ** (-12):
        c = mpf(0); s = mpf(0)
        tc = mpf(1) / 2; ts = mpf(1) / 6
        for k in range(1, 20):
            c += tc; s += ts
            tc *= -z / ((2 * k + 1) * (2 * k + 2))
            ts *= -z / ((2 * k + 2) * (2 * k + 3))
        return c, s
    if z > 0:
        q = mp.sqrt(z)
        return (1 - mp.cos(q)) / z, (q - mp.sin(q)) / (q * q * q)
    q = mp.sqrt(-z)
    return (mp.cosh(q) - 1) / (-z), (mp.sinh(q) - q) / (q * q * q)


def kepler_step(mu, r0, v0, dt, raw=False):
    """raw=True returns the state with all WORK digits (for forming residuals)."""
    with mp.workdps(WORK):
        mu = mpf(mu); dt = mpf(dt)
        r0 = [mpf(x) for x in r0]; v0 = [mpf(x) for x in v0]
        if dt == 0:
            return [+x for x in r0], [+x for x in v0]
        if dt < 0:
            raise ValueError('dt < 0 not supported here')
        R0 = mp.sqrt(_dot(r0, r0))
        sm = mp.sqrt(mu)
        sig0 = _dot(r0, v0) / sm
        alpha = 2 / R0 - _dot(v0, v0) / mu
        target = sm * dt

        def F(chi):
            z = alpha * chi * chi
            c, s = _stumpff(z)
            val = sig0 * chi * chi * c + (1 - alpha * R0) * chi ** 3 * s + R0 * chi - target
            der = sig0 * chi * (1 - z * s) + (1 - alpha * R0) * chi * chi * c + R0
            return val, der

        lo = mpf(0)
        hi = target / R0  # exact for a circular orbit; just a starting scale
        k = 0
        while F(hi)[0] < 0:
            lo = hi; hi *= 2; k += 1
            if k > 2000:
                raise RuntimeError('Kepler bracket failed')
        chi = (lo + hi) / 2
        tol = mpf(10) ** (-(WORK - 20))
        for it in range(2000):
            val, der = F(chi)
            if val > 0:
                hi = chi
            else:
                lo = chi
            if val == 0 or (hi - lo) <= tol * hi:
                break
            new = chi - val / der if der > 0 else None
            if new is None or not (lo < new < hi):
                new = (lo + hi) / 2
            if abs(new - chi) <= tol * abs(chi) / 1000:
                # Newton has converged; force the bracket closed around it
                e = tol * abs(chi) / 4
                a, b = chi - e, chi + e
                if F(a)[0] <= 0 <= F(b)[0]:
                    lo, hi = max(lo, a), min(hi, b)
                    chi = new
                    break
            chi = new
        else:
            raise RuntimeError('Kepler iteration did not converge')
        # a-posteriori proof of the root: sign change over a tiny interval
        e = tol * abs(chi)
        assert F(chi - e)[0] <= 0 <= F(chi + e)[0], 'Kepler root not bracketed'
        z = alpha * chi * chi
        c, s = _stumpff(z)
        f = 1 - chi * chi * c / R0
        g = dt - chi ** 3 * s / sm
        r = [f * r0[i] + g * v0[i] for i in range(3)]
        R = mp.sqrt(_dot(r, r))
        fd = sm * chi * (z * s - 1) / (R * R0)
        gd = 1 - chi * chi * c / R
        v = [fd * r0[i] + gd * v0[i] for i in range(3)]
        # Lagrange identity f*gd - fd*g = 1 as an internal self-check
        assert abs(f * gd - fd * g - 1) < mpf(10) ** (-(WORK - 45)), 'f,g identity failed'
    if raw:
        return r, v
    return [+x for x in r], [+x for x in v]


def classical_check(mu, r0, v0, dt):
    """Second, independent elliptic-only propagation by classical elements and
    Kepler's equation in eccentric anomaly (used only to cross-check the
    universal-variable step on a sample)."""
    with mp.workdps(WORK):
        mu = mpf(mu); dt = mpf(dt)
        r0 = [mpf(x) for x in r0]; v0 = [mpf(x) for x in v0]
        R0 = mp.sqrt(_dot(r0, r0)); V2 = _dot(v0, v0)
        a = 1 / (2 / R0 - V2 / mu)
        if a <= 0:
            return None
        n = mp.sqrt(mu / a ** 3)
        rv = _dot(r0, v0)
        ecosE0 = 1 - R0 / a
        esinE0 = rv / mp.sqrt(mu * a)
        e = mp.sqrt(ecosE0 ** 2 + esinE0 ** 2)
        E0 = mp.atan2(esinE0, ecosE0)
        M0 = E0 - esinE0
        M = M0 + n * dt
        # solve E - e sin E = M by bisection on [M - e, M + e] (monotone)
        lo, hi = M - e - 1, M + e + 1
        for _ in range(int(WORK * 3.4) + 20):
            mid = (lo + hi) / 2
            if mid - e * mp.sin(mid) - M > 0:
                hi = mid
            else:
                lo = mid
        E = (lo + hi) / 2
        dE = E - E0
        # f and g in terms of the eccentric anomaly difference
        f = 1 - a / R0 * (1 - mp.cos(dE))
        g = dt - (dE - mp.sin(dE)) / n
        r = [f * r0[i] + g * v0[i] for i in range(3)]
        R = mp.sqrt(_dot(r, r))
        fd = -mp.sqrt(mu * a) * mp.sin(dE) / (R * R0)
        gd = 1 - a / R * (1 - mp.cos(dE))
        v = [fd * r0[i] + gd * v0[i] for i in range(3)]
    return [+x for x in r], [+x for x in v]

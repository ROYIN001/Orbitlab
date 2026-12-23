"""OE-9 step 2 (S20-3B-OE9 section 9), row R1: the reference author's own high-precision coding of the averaged rates of
the node, the perigee and the mean anomaly, and the grid of figures tests/astro-tools-drift.test.ts holds `driftRates`
to (1e-10 n in each rate).

    python make_drift_fixture.py [out.json]        (Python 3 with mpmath; about a minute)

- The zonals of degree 2 to 20 at the first order: the disturbing function R_n = (GM/r)(R/r)^n C(n,0) P_n(sin phi),
  sin phi = sin i sin(omega + f), averaged over the mean anomaly and the perigee's turn by the trapezoid rule on the
  torus (f, u = omega + f), dM = eta^3 / (1 + e cos f)^2 df, 32 x 32 points (the integrands are trigonometric
  polynomials of degree below 21 in each variable, so the rule is exact); its partial derivatives in a, e^2 and cos i
  by central differences at 40 digits (complex steps past e^2 = 0 and |cos i| = 1, where the average is analytic in
  them); Lagrange's planetary equations written in e^2 and cos i, so that nothing divides by e or sin i. Odd degrees are
  left out: their average over the perigee's turn is zero.
- J2 at the second order: the part of Brouwer's (1959) F2* without g, as src/astro/propagate/j2-second.ts prints it,
  differentiated numerically in the Delaunay variables L = sqrt(GM a), G = L eta, H = G cos i; the rates are -dF/dL,
  -dF/dG, -dF/dH (his canonical equations).

None of the section's closed formulas is used. GM, R and C(n,0) are the field's: the digits of
src/astro/base/egm2008-20.ts, unnormalized by sqrt(2n + 1). Checks made in writing it (README of the hand-over): the
degree-2 quadrature equals the closed first-order J2 rates to 1e-27 n; the derivatives of F2* equal Brouwer's eqs. (40)
and (41) as j2-second.ts prints them to 5e-28 n; cut to J2 (both orders) and J4, the rates equal the secular rates of
Orekit 13.1.9's BrouwerLyddanePropagator (c30 = c50 = 0, and again with them on) to 1.1e-15 n on nine orbits.

The grid: a from 6.7e6 to 4.2e7 m, e from 0 to 0.8 with the perigee a (1 - e) above 6,378,137 m, i from 0 to 180 deg;
each row's i is stored in radians as the double the test passes. Units m, s, rad, rad/s.
"""
import json, math, sys

import re
from pathlib import Path
from mpmath import mp, mpf, mpc, sqrt, cos, sin, pi, binomial

mp.dps = 40
NF = NU = 32           # trapezoid points: exact for the integrands' trigonometric degrees (below 21)
GM = mpf('3.986004415e14')
RF = mpf('6378136.3')


def field_zonals(path):
    """C(n,0) unnormalized, n = 0..20, from the digits of src/astro/base/egm2008-20.ts."""
    text = Path(path).read_text()
    start = 'const C: readonly number[] = ['
    body = text[text.index(start) + len(start):]
    body = body[:body.index('];')]
    body = re.sub(r'//[^\n]*', '', body)
    nums = [x.strip() for x in body.split(',') if x.strip()]
    vals = [mpf(x) for x in nums]
    out = []
    for n in range(21):
        out.append(vals[n * (n + 1) // 2] * sqrt(2 * n + 1))
    return out


C = None


def setup(repo):
    global C
    C = field_zonals(Path(repo) / 'src/astro/base/egm2008-20.ts')
    assert C[0] == 1 and abs(C[2] / sqrt(5) / mpf('-0.484165143790815e-03') - 1) < mpf('1e-35') and C[1] == 0
    return C


def legendre_all(x, nmax):
    p = [mpf(1), x]
    for n in range(2, nmax + 1):
        p.append(((2 * n - 1) * x * p[n - 1] - (n - 1) * p[n - 2]) / n)
    return p


COSF = [cos(2 * pi * k / NF) for k in range(NF)]
SINU = [sin(2 * pi * k / NU) for k in range(NU)]


def averaged(a, E, th, degrees, radius):
    """The averaged disturbing function of the zonals `degrees` at a, e^2 = E, cos i = th (complex allowed), with the
    reference radius `radius` in (radius / r)^n."""
    e = sqrt(mpc(E)) if not isinstance(E, mpc) else sqrt(E)
    s = sqrt(1 - mpc(th) ** 2)
    eta2 = 1 - E
    eta3 = eta2 * sqrt(eta2)
    p = a * eta2
    nmax = max(degrees)
    # the inner average over u of P_n(s sin u), each n
    pu = [mpf(0)] * (nmax + 1)
    for su in SINU:
        L = legendre_all(s * su, nmax)
        for n in degrees:
            pu[n] += L[n]
    total = mpf(0)
    for cf in COSF:
        w = 1 + e * cf
        jac = eta3 / (w * w)
        r = p / w
        acc = 0
        for n in degrees:
            acc += C[n] * (radius / r) ** n * pu[n]
        total += GM / r * acc * jac
    return total / (NF * NU)


def zonal_rates(a, e, i, degrees, h=mpf('1e-12'), radius=RF):
    a, E, th = mpf(a), mpf(e) ** 2, cos(mpf(i))
    n = sqrt(GM / a ** 3)
    eta = sqrt(1 - E)
    f = lambda aa, EE, tt: averaged(aa, EE, tt, degrees, radius)
    da = h * a
    Ra = (f(a + da, E, th) - f(a - da, E, th)) / (2 * da)
    RE = (f(a, E + h, th) - f(a, E - h, th)) / (2 * h)
    Rt = (f(a, E, th + h) - f(a, E, th - h)) / (2 * h)
    Ra, RE, Rt = (mp.re(x) for x in (Ra, RE, Rt))
    node = -Rt / (n * a * a * eta)
    perigee = 2 * eta * RE / (n * a * a) + th * Rt / (n * a * a * eta)
    anomaly = -2 * Ra / (n * a) - 2 * eta * eta * RE / (n * a * a)
    return node, perigee, anomaly


def f2star(L, G, H, radius=RF):
    """Brouwer's F2* without its cos 2g term (it averages to nothing over the perigee's turn)."""
    J2 = -C[2]
    k2 = J2 * radius ** 2 / 2
    eta, th = G / L, H / G
    t2 = th * th
    return GM ** 6 * k2 ** 2 / L ** 10 * (
        mpf(15) / 32 * eta ** -5 * (1 - mpf(18) / 5 * t2 + t2 * t2)
        + mpf(3) / 8 * eta ** -6 * (1 - 6 * t2 + 9 * t2 * t2)
        - mpf(15) / 32 * eta ** -7 * (1 - 2 * t2 - 7 * t2 * t2))


def j2_second(a, e, i, h=mpf('1e-12'), radius=RF):
    a, e, i = mpf(a), mpf(e), mpf(i)
    L = sqrt(GM * a)
    G = L * sqrt(1 - e * e)
    H = G * cos(i)
    dL, dG = h * L, h * L
    F = lambda LL, GG, HH: f2star(LL, GG, HH, radius)
    anomaly = -(F(L + dL, G, H) - F(L - dL, G, H)) / (2 * dL)
    perigee = -(F(L, G + dG, H) - F(L, G - dG, H)) / (2 * dG)
    node = -(F(L, G, H + dG) - F(L, G, H - dG)) / (2 * dG)
    return node, perigee, anomaly


EVEN = list(range(2, 21, 2))


def rates(a, e, i, parts=False):
    """node, perigee, anomaly (the mean motion included), rad/s; with parts, each part as well.

    Section 9's limit of the higher terms, x = min(y, 1/(1 + e)) with y = R/(a eta^2): every rate of degree n is
    (R/(a eta^2))^n times a function of e and i, R held still in the derivatives, so the higher terms (J2's second
    order and the zonals 4 to 20) are taken with the radius min(R, a(1 - e)), the perigee's when it is below R. J2's
    first order keeps R. Where the perigee is at or above R (every row of the grid) the radius is R itself."""
    n = sqrt(GM / mpf(a) ** 3)
    rx = min(RF, mpf(a) * (1 - mpf(e)))
    j2 = zonal_rates(a, e, i, [2])
    hi = zonal_rates(a, e, i, EVEN[1:], radius=rx)
    two = j2_second(a, e, i, radius=rx)
    total = tuple(j2[k] + hi[k] + two[k] for k in range(3))
    total = (total[0], total[1], total[2] + n)
    if parts:
        return total, {'n': n, 'j2': j2, 'j2second': two, 'zonals4to20': hi}
    return total


if __name__ == '__main__':
    HERE = Path(__file__).resolve().parent
    REPO = HERE.parents[4]
    OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'hp-rates.json'
    setup(REPO)
    A = [6.7e6, 6.878137e6, 7.0e6, 7.5e6, 8.5e6, 1.0e7, 1.4e7, 2.0e7, 2.656e7, 3.5e7, 4.2e7]
    ECC = [0.0, 1e-4, 1e-3, 0.01, 0.05, 0.1, 0.2, 0.4, 0.6, 0.8]
    INC = [0.0, 10.0, 28.5, 45.0, 63.4349, 75.0, 90.0, 98.0, 116.5651, 135.0, 165.0, 180.0]
    rows = []
    for a in A:
        for e in ECC:
            if not a * (1 - e) > 6378137.0:
                continue
            for deg in INC:
                i = deg * math.pi / 180
                (node, perigee, anomaly), parts = rates(a, e, i, parts=True)
                rows.append({'a': a, 'e': e, 'deg': deg, 'i': i, 'n': float(parts['n']),
                             'node': float(node), 'perigee': float(perigee), 'anomaly': float(anomaly),
                             'parts': {k: [float(x) for x in parts[k]] for k in ('j2', 'j2second', 'zonals4to20')}})
    meta = {'what': 'R1 of S20-3B-OE9 section 9: averaged rates in high precision (make_drift_fixture.py)',
            'gm': float(GM), 'radius': float(RF), 'digits': mp.dps, 'points': [NF, NU],
            'units': 'a m, i rad (deg for reading), rates rad/s; parts are each rate over n'}
    for r in rows:
        r['parts'] = {k: [x / r['n'] for x in v] for k, v in r['parts'].items()}
    OUT.write_text(json.dumps({'meta': meta, 'rows': rows}, separators=(',', ':')).replace('{"a"', '\n{"a"') + '\n')
    print(len(rows), 'rows')

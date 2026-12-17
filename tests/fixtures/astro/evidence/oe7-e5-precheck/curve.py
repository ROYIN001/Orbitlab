"""E-5 pre-check, part 2: what the linear covariance leaves out, on any orbit. Two-body motion, seeded samples in
antithetic pairs (x and -x, so the first-order part leaves the mean exactly), flown by a Kepler step written here.
For each case: the linear sigmas in radial, along-track and cross-track axes; the samples' sigmas over them; the
samples' mean along the radius; and two closed forms that need only the linear answer:
  circular   mean -sT^2 / 2r,            radial sigma times sqrt(1 + sT^4 / (2 r^2 sR^2))        (3B-reference-precheck, section 3)
  general    mean -c sV^2 / 2,           radial sigma times sqrt(1 + c^2 sV^4 / (2 sR^2)),  c = GM / (r^2 v^2),
             sV the linear sigma along the velocity. It is the second derivative of the position with the time along
             the orbit, (d2r/dt2) = -GM r / r^3, times the variance of that time, sV^2 / v^2. On a circle c = 1/r.
    python curve.py pf16        the reference pre-check's 78 cases again
    python curve.py ecc         one orbit of a = 12,000 km at eccentricities 0 to 0.4, four places round the orbit"""
import sys
import numpy as np

GM = 3.986004415e14
SEED = 20261217


def kepler(y, dt):
    """y: (n, 6). Two-body step by the change of eccentric anomaly; Newton on a function whose slope is r / a > 0."""
    r0, v0 = y[:, :3], y[:, 3:]
    R0 = np.linalg.norm(r0, axis=1); a = 1 / (2 / R0 - (v0 * v0).sum(1) / GM); n = np.sqrt(GM / a ** 3)
    sig = (r0 * v0).sum(1) / np.sqrt(GM * a); k = 1 - R0 / a
    x = n * dt
    for _ in range(60):
        f = x - k * np.sin(x) + sig * (1 - np.cos(x)) - n * dt
        d = 1 - k * np.cos(x) + sig * np.sin(x)
        x = x - np.clip(f / d, -1.0, 1.0)
    assert np.abs(x - k * np.sin(x) + sig * (1 - np.cos(x)) - n * dt).max() < 1e-9, 'Kepler did not converge'
    f = 1 - a * (1 - np.cos(x)) / R0; g = dt - (x - np.sin(x)) / n
    r = f[:, None] * r0 + g[:, None] * v0; R = np.linalg.norm(r, axis=1)
    fd = -np.sqrt(GM * a) * np.sin(x) / (R * R0); gd = 1 - a * (1 - np.cos(x)) / R
    return np.hstack([r, fd[:, None] * r0 + gd[:, None] * v0])


def cart(a, e, inc, raan, argp, nu):
    inc, raan, argp, nu = np.radians([inc, raan, argp, nu]); p = a * (1 - e * e); r = p / (1 + e * np.cos(nu))
    rp = np.array([r * np.cos(nu), r * np.sin(nu), 0]); vp = np.sqrt(GM / p) * np.array([-np.sin(nu), e + np.cos(nu), 0])
    cO, sO, ci, si, cw, sw = np.cos(raan), np.sin(raan), np.cos(inc), np.sin(inc), np.cos(argp), np.sin(argp)
    Q = np.array([[cO * cw - sO * sw * ci, -cO * sw - sO * cw * ci, sO * si], [sO * cw + cO * sw * ci, -sO * sw + cO * cw * ci, -cO * si], [sw * si, cw * si, ci]])
    return np.concatenate([Q @ rp, Q @ vp])


def axes(y):
    r, v = y[:3], y[3:]; R = r / np.linalg.norm(r); N = np.cross(r, v); N /= np.linalg.norm(N); return np.array([R, np.cross(N, R), N])


def phi(y0, dt):
    M = np.zeros((6, 6))
    for j in range(6):
        d = 1e-2 if j < 3 else 1e-5; e = np.zeros(6); e[j] = d
        Y = kepler(np.array([y0 + e, y0 - e, y0 + 2 * e, y0 - 2 * e]), dt)
        M[:, j] = (8 * (Y[0] - Y[1]) - (Y[2] - Y[3])) / (12 * d)
    return M


def case(name, y0, sp, sv, hours, n=4000):
    dt = hours * 3600.0; ye = kepler(y0[None, :], dt)[0]; A = axes(ye); r, v = np.linalg.norm(ye[:3]), np.linalg.norm(ye[3:])
    F = phi(y0, dt); P0 = np.diag([sp ** 2] * 3 + [sv ** 2] * 3); C = (F @ P0 @ F.T)[:3, :3]
    lin = np.sqrt(np.diag(A @ C @ A.T)); vh = ye[3:] / v; sV = np.sqrt(vh @ C @ vh)
    X = np.random.default_rng(SEED).multivariate_normal(np.zeros(6), P0, size=n // 2); X = np.vstack([X, -X])
    d = (kepler(y0[None, :] + X, dt)[:, :3] - ye[:3]) @ A.T
    mc = d.std(axis=0, ddof=1); mean = d.mean(axis=0); c = GM / (r * r * v * v)
    circ = (-lin[1] ** 2 / (2 * r), np.sqrt(1 + lin[1] ** 4 / (2 * r * r * lin[0] ** 2)))
    gen = (-c * sV ** 2 / 2, np.sqrt(1 + c * c * sV ** 4 / (2 * lin[0] ** 2)))
    print(f'{name:16s} | {sp:g}, {sv:g} | {hours:5.1f} | {lin[0]:.1f} {lin[1]:.1f} {lin[2]:.1f} | {mc[0] / lin[0]:.3f} {mc[1] / lin[1]:.3f} {mc[2] / lin[2]:.3f} | '
          f'{mean[0]:.1f} | circular {circ[0]:.1f}, {circ[1]:.3f} | general {gen[0]:.1f}, {gen[1]:.3f} | sV {sV:.1f} | r {r / 1000:.0f} km', flush=True)
    return dict(lin=lin, mc=mc, mean=mean, circ=circ, gen=gen)


HEAD = 'orbit | sigma0 m, m/s | hours | linear sigma R T W, m | samples over linear, R T W | samples\' mean along the radius, m | circular form: mean, radial ratio | general form: mean, radial ratio | linear sigma along the velocity, m | radius'
ORBITS = [('station', 6778137.0, 0.001, 51.6, 20.0, 60.0, 0.0), ('sun-synchronous', 7078137.0, 0.001, 98.19, 80.0, 90.0, 0.0), ('gps', 26559800.0, 0.01, 55.0, 120.0, 30.0, 0.0),
          ('geostationary', 42164170.0, 0.0003, 0.05, 0.0, 0.0, 200.0), ('transfer', 24396137.0, 0.728312, 27.0, 10.0, 178.0, 0.0), ('molniya', 26554000.0, 0.72, 63.4, 250.0, 270.0, 180.0)]
SIZES = [(10.0, 0.01), (100.0, 0.1), (1000.0, 1.0)]
if __name__ != '__main__':
    pass
elif sys.argv[1] == 'pf16':
    print('4,000 samples a case in antithetic pairs, seed', SEED); print(HEAD)
    for name, *el in ORBITS:
        for sp, sv in SIZES:
            for h in ([1.5, 6, 24, 72, 168] if name in ('station', 'sun-synchronous') else [6, 24, 72, 168]): case(name, cart(*el), sp, sv, h)
else:
    print('a = 12,000 km, inclination 40 deg; 4,000 samples a case in antithetic pairs, seed', SEED); print(HEAD)
    a = 12.0e6; period = 2 * np.pi * np.sqrt(a ** 3 / GM) / 3600
    for e in (0.0, 0.02, 0.05, 0.1, 0.2, 0.4):
        for frac in (0.0, 0.25, 0.5, 0.75):
            for sp, sv, revs in ((100.0, 0.1, 5), (100.0, 0.1, 20), (1000.0, 1.0, 5)):
                case(f'e {e:g} +{frac:g} rev', cart(a, e, 40.0, 30.0, 50.0, 10.0), sp, sv, (revs + frac) * period)

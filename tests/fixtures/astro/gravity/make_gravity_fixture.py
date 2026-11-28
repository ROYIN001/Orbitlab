"""PF-13 fixture: the EGM2008 field (tide free) to degree and order 20, evaluated with mpmath at 40 digits
by fully normalized associated Legendre functions and the gradient taken in spherical coordinates.

The coefficients are read from EGM2008-to-20.gfc beside this script: every line of ICGEM's EGM2008.gfc
up to and including `end_of_head`, then every `gfc` line of degree 20 or less, unchanged.

    python3 -m venv astro-venv && astro-venv/bin/pip install -r tests/fixtures/astro/requirements.txt
    astro-venv/bin/python make_gravity_fixture.py
"""
import hashlib, json, math
from pathlib import Path
import mpmath as mp

mp.mp.dps = 40
N = 20
HERE = Path(__file__).resolve().parent
SRC = HERE / 'EGM2008-to-20.gfc'
OUT = HERE / 'mpmath-gravity.json'
SHA256 = 'a11a7dcc6fb9760783819655d195e5459522f7b1f96438ff2550754399b18621'


def read_gfc(path, nmax):
    head = {}; C = {}; S = {}; in_head = True
    for line in open(path):
        p = line.split()
        if not p: continue
        if in_head:
            if p[0] == 'end_of_head': in_head = False
            elif len(p) >= 2: head.setdefault(p[0], p[1])
        elif p[0] == 'gfc' and int(p[1]) <= nmax:
            n, m = int(p[1]), int(p[2])
            C[(n, m)] = p[3].replace('d', 'e').replace('D', 'e'); S[(n, m)] = p[4].replace('d', 'e').replace('D', 'e')
    return head, C, S


def legendre(sphi, cphi, nmax):
    """Fully normalized associated Legendre functions of sin(lat), by the standard forward recursions."""
    P = [[mp.mpf(0)] * (nmax + 2) for _ in range(nmax + 2)]
    P[0][0] = mp.mpf(1)
    if nmax >= 1: P[1][1] = mp.sqrt(3) * cphi
    for n in range(2, nmax + 1): P[n][n] = mp.sqrt(mp.mpf(2 * n + 1) / (2 * n)) * cphi * P[n - 1][n - 1]
    for m in range(0, nmax + 1):
        for n in range(m + 1, nmax + 1):
            a = mp.sqrt(mp.mpf((2 * n - 1) * (2 * n + 1)) / ((n - m) * (n + m)))
            b = mp.sqrt(mp.mpf((2 * n + 1) * (n + m - 1) * (n - m - 1)) / ((n - m) * (n + m) * (2 * n - 3))) if n - m >= 2 else mp.mpf(0)
            P[n][m] = a * sphi * P[n - 1][m] - b * (P[n - 2][m] if n - m >= 2 else 0)
    return P


def accel_reference(r, nmax, gm, radius, Cs, Ss, mmax=None):
    """m/s^2 at the double position r; the sum runs over n = 2..nmax and m = 0..min(n, mmax) on top of GM/r."""
    mmax = nmax if mmax is None else mmax
    x, y, z = [mp.mpf(repr(float(c))) for c in r]
    rr = mp.sqrt(x * x + y * y + z * z); p = mp.sqrt(x * x + y * y)
    sphi, cphi = z / rr, p / rr; lam = mp.atan2(y, x)
    P = legendre(sphi, cphi, nmax)
    dUdr = -gm / rr**2; dUdphi = mp.mpf(0); dUdlam = mp.mpf(0)
    for n in range(2, nmax + 1):
        q = (radius / rr)**n
        for m in range(min(n, mmax) + 1):
            c, s = mp.mpf(Cs[(n, m)]), mp.mpf(Ss[(n, m)])
            trig = c * mp.cos(m * lam) + s * mp.sin(m * lam)
            k = mp.sqrt(mp.mpf((n - m) * (n + m + 1)) * (mp.mpf(1) / 2 if m == 0 else 1)) if m < n else mp.mpf(0)
            dP = (k * P[n][m + 1] if m < n else 0) - m * (sphi / cphi) * P[n][m]
            dUdr += -gm / rr**2 * (n + 1) * q * P[n][m] * trig
            dUdphi += gm / rr * q * dP * trig
            dUdlam += gm / rr * q * m * P[n][m] * (-c * mp.sin(m * lam) + s * mp.cos(m * lam))
    er = (x / rr, y / rr, z / rr); ephi = (-sphi * x / p, -sphi * y / p, cphi); elam = (-y / p, x / p, mp.mpf(0))
    return [dUdr * er[i] + dUdphi / rr * ephi[i] + dUdlam / (rr * cphi) * elam[i] for i in range(3)]


def potential_reference(r, nmax, gm, radius, Cs, Ss):
    """m^2/s^2, positive: GM/r (1 + sum)."""
    x, y, z = [mp.mpf(repr(float(c))) for c in r]
    rr = mp.sqrt(x * x + y * y + z * z); p = mp.sqrt(x * x + y * y); lam = mp.atan2(y, x)
    P = legendre(z / rr, p / rr, nmax)
    u = mp.mpf(1)
    for n in range(2, nmax + 1):
        for m in range(n + 1):
            u += (radius / rr) ** n * P[n][m] * (mp.mpf(Cs[(n, m)]) * mp.cos(m * lam) + mp.mpf(Ss[(n, m)]) * mp.sin(m * lam))
    return gm / rr * u


def halton(i, b):
    f, r = 1.0, 0.0
    while i > 0: f /= b; r += f * (i % b); i //= b
    return r


raw = SRC.read_bytes()
sha = hashlib.sha256(raw).hexdigest()
assert sha == SHA256, f'{SRC.name}: SHA-256 {sha}, expected {SHA256}'
head, Cs, Ss = read_gfc(SRC, N)
assert head['norm'] == 'fully_normalized' and head['tide_system'] == 'tide_free'
assert len(Cs) == 229 and (0, 0) in Cs and all((n, m) in Cs for n in range(2, N + 1) for m in range(n + 1))
gm_s, R_s = head['earth_gravity_constant'], head['radius']
GM, R = float(gm_s), float(R_s)
assert GM == 3.986004415e14 and R == 6378136.3
gm, radius = mp.mpf(gm_s.replace('E', 'e')), mp.mpf(R_s.replace('E', 'e'))

# the table's checksums, in doubles: n = 2..20, m = 0..n, a running sum from 0 of (n * (m + 1)) * coefficient
sumC = sumS = 0.0
for n in range(2, N + 1):
    for m in range(n + 1):
        sumC += (n * (m + 1)) * float(Cs[(n, m)])
        sumS += (n * (m + 1)) * float(Ss[(n, m)])


def vec(a): return dict(x=float(a[0]), y=float(a[1]), z=float(a[2]))


def place(lat, lon, h):
    d = R + h
    return (d * math.cos(lat) * math.cos(lon), d * math.cos(lat) * math.sin(lon), d * math.sin(lat))


pts = []
for i in range(1, 11):
    pts.append((math.asin(2 * halton(i, 2) - 1), math.pi * (2 * halton(i, 3) - 1), 300e3 + 35.7e6 * halton(i, 5) ** 2))
pts += [(math.radians(89.99), 0.3, 300e3), (math.radians(-89.99), 2.0, 800e3), (0.0, math.radians(-14.7), 35786e3),
        (math.radians(51.6), math.radians(100.0), 420e3), (math.radians(-30.0), math.radians(-170.0), 300e3),
        (math.radians(10.0), math.radians(45.0), 1000e3)]
assert len(pts) == 16
points = []
for lat, lon, h in pts:
    r = place(lat, lon, h)
    points.append(dict(lat=lat, lon=lon, h=h, r=vec(r), a=vec(accel_reference(r, N, gm, radius, Cs, Ss)),
                       u=float(potential_reference(r, N, gm, radius, Cs, Ss))))

# the spin axis: stored exactly; the reference stands 1e-12 rad off it, at azimuth 0.7 rad
axis = []
EPS, AZ = 1e-12, 0.7
for sign in (1, -1):
    d = R + 500e3
    off = (d * math.sin(EPS) * math.cos(AZ), d * math.sin(EPS) * math.sin(AZ), sign * d * math.cos(EPS))
    axis.append(dict(r=dict(x=0.0, y=0.0, z=sign * d), a=vec(accel_reference(off, N, gm, radius, Cs, Ss))))

# below the reference sphere: (lat, lon) geocentric at a given distance from the centre
below = []
for lat, lon, d in [(0.4, -1.3, 6000000.0), (-0.9, 2.2, 3000000.0)]:
    r = (d * math.cos(lat) * math.cos(lon), d * math.cos(lat) * math.sin(lon), d * math.sin(lat))
    below.append(dict(lat=lat, lon=lon, distance=d, r=vec(r), a=vec(accel_reference(r, N, gm, radius, Cs, Ss)),
                      u=float(potential_reference(r, N, gm, radius, Cs, Ss))))

cuts = []
for lat, lon, h in [(0.3, 0.5, 300e3), (-1.1, 2.5, 300e3), (0.9, -2.0, 350e3), (-0.2, -0.6, 400e3)]:
    r = place(lat, lon, h)
    rows = [dict(degree=n, order=n, a=vec(accel_reference(r, n, gm, radius, Cs, Ss))) for n in range(2, N + 1)]
    rows += [dict(degree=n, order=m, a=vec(accel_reference(r, n, gm, radius, Cs, Ss, m))) for n, m in ((20, 0), (20, 5), (8, 3))]
    cuts.append(dict(lat=lat, lon=lon, h=h, r=vec(r), rows=rows))

out = dict(generator=f'mpmath {mp.__version__} at {mp.mp.dps} digits: fully normalized associated Legendre functions, gradient in spherical coordinates',
           script='make_gravity_fixture.py',
           source=dict(file=SRC.name, sha256=sha, gm=GM, radius=R, tideSystem=head['tide_system']),
           table=dict(count=(N + 1) * (N + 2) // 2, sumC=sumC, sumS=sumS),
           points=points, axis=axis, below=below, cuts=cuts)


def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o


OUT.write_text(json.dumps(f17(out), indent=1) + '\n')
print(OUT, len(points), 'points', len(axis), 'axis points', sum(len(c['rows']) for c in cuts), 'cut rows', 'sumC', repr(sumC), 'sumS', repr(sumS))

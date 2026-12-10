"""P3-E0 fixture: one state in every frame, from Orekit (EME2000, ITRF with the velocity seen from the turning Earth,
the geodetic point), and the components of a vector along an orbit's own axes (LOFType.QSW), for src/astro/tools/views.ts.

    python3 -m venv pe0-env        # outside the repository
    pe0-env/bin/pip install -r tests/fixtures/astro/trajectories/requirements-orekit.txt   # it includes ../../requirements.txt
    pe0-env/bin/python tests/fixtures/astro/tools/views/make_views_fixture.py <orekit-data zip>

The zip is the archive of https://gitlab.orekit.org/orekit/orekit-data at commit COMMIT below (its comment holds the
commit id, which is checked). Java 17 or later must be on the path (Java 21 was used). Orekit is set up as
../../trajectories/make_trajectories.py sets it up (the data set from the zip, GCRF, ITRF of IERS 2010 with the simple EOP
treatment, the WGS-84 ellipsoid); no gravity field is needed here, so none is read.

Writes orekit-views.json beside this script, compactly (separators (',', ':'), 17 significant digits).

  states   294 states: for each of the six orbits, each of the 73 hourly instants of ../../trajectories/orekit-ties.json at
           whose hour the trajectory holds a level-E state (station and sun-synchronous 25, gps and geostationary 73,
           transfer and molniya 49). Per state: the instant's utc {a, b}, dut1, xp, yp copied from the ties; the level-E
           GCRF state [x, y, z, vx, vy, vz]; Orekit's state in EME2000 and in ITRF (GCRF.getTransformTo(...).
           transformPVCoordinates: the velocity included, the one seen from the turning Earth); and the geodetic point of
           OneAxisEllipsoid(6378137, 1/298.257223563, ITRF).transform on that ITRF position (lat, lon rad, h m).
           TEME is not taken from Orekit: its TEME is 31 mas from the base's, a difference of definition.
  rsw      100 cases from numpy.random.default_rng(20261209): 50 states with independent directions of r and v (radius
           6,600 to 45,000 km, speed 0.3 to 1.41 of the circular speed, redrawn while r and v are within 6 degrees of
           parallel or antiparallel), then 50 eccentric orbits (perigee radius 6,600 to 20,000 km, e 0.3 to 0.9, a
           uniform true anomaly, seeded node, inclination and perigee) as states; a vector d of 1 m to 100 km in a seeded
           direction for each; and the components of d along Orekit's LOFType.QSW axes (Q radial, S in the plane
           perpendicular to Q towards the motion, W along r x v).
Metres, seconds, radians. The generator checks Orekit's values against ERFA's chain (the bounds of the test cases that use
them) and against a 50-digit evaluation (for rsw), and prints the worst figures.
"""
import hashlib, json, math, sys, zipfile
from importlib.metadata import version
from pathlib import Path
import erfa
import mpmath as mp
import numpy as np
import jpype, orekit_jpype

COMMIT = '2d6edc9118983d95c51303df05db16ada90b7ee2'
HERE = Path(__file__).resolve().parent
TRAJ = HERE.parent.parent / 'trajectories'
SEED = 20261209
GM_FIELD = 398600441500000.0
EARTH_ROTATION_RATE = 7.292115146706979e-5
ELLIPSOID = dict(equatorialRadius=6378137.0, flattening=1 / 298.257223563)
NAMES = ['station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya']

data_zip = Path(sys.argv[1]).resolve()

# ---- the data set: the commit in the archive's comment, the archive's hash, and a hash of its contents
with zipfile.ZipFile(data_zip) as z:
    comment = z.comment.decode().strip()
    assert comment == COMMIT, f'{data_zip.name}: the comment is {comment!r}, expected {COMMIT}'
    members = sorted(n for n in z.namelist() if not n.endswith('/'))
    content = hashlib.sha256()
    for n in members:
        content.update(n.split('/', 1)[1].encode() + b'\0' + hashlib.sha256(z.read(n)).hexdigest().encode() + b'\n')
raw = data_zip.read_bytes()
DATA = dict(repository='https://gitlab.orekit.org/orekit/orekit-data', commit=COMMIT,
            archive=dict(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest()),
            contentSha256=content.hexdigest(), files=len(members),
            contentHow='SHA-256 of the files sorted by path, top folder removed: per file the path, NUL, its SHA-256 in hex, newline')

orekit_jpype.initVM()
from java.io import File
from java.lang import System
from org.orekit.data import DataContext, ZipJarCrawler
from org.orekit.frames import FramesFactory, LOFType
from org.orekit.time import AbsoluteDate, TimeScalesFactory
from org.orekit.bodies import OneAxisEllipsoid
from org.orekit.utils import IERSConventions, PVCoordinates
from org.hipparchus.geometry.euclidean.threed import Vector3D


def jar_of(name):
    return Path(str(jpype.JClass(name).class_.getProtectionDomain().getCodeSource().getLocation().getPath())).name


VERSIONS = dict(orekit=jar_of('org.orekit.time.AbsoluteDate').removeprefix('orekit-').removesuffix('.jar'),
                hipparchus=jar_of('org.hipparchus.geometry.euclidean.threed.Vector3D').removeprefix('hipparchus-geometry-').removesuffix('.jar'),
                orekit_jpype=version('orekit_jpype'), jpype1=version('jpype1'), java=str(System.getProperty('java.version')),
                pyerfa=version('pyerfa'), numpy=version('numpy'), mpmath=version('mpmath'))
assert VERSIONS['orekit'] == '13.1.9' and VERSIONS['orekit_jpype'] == '13.1.9.0' and VERSIONS['jpype1'] == '1.7.1', VERSIONS

mgr = DataContext.getDefault().getDataProvidersManager()
mgr.clearProviders()
mgr.addProvider(ZipJarCrawler(File(str(data_zip))))

utc = TimeScalesFactory.getUTC()
gcrf, eme, itrf = FramesFactory.getGCRF(), FramesFactory.getEME2000(), FramesFactory.getITRF(IERSConventions.IERS_2010, True)
t0 = AbsoluteDate(2024, 3, 20, 12, 0, 0.0, utc)
earth = OneAxisEllipsoid(ELLIPSOID['equatorialRadius'], ELLIPSOID['flattening'], itrf)


def v3(v): return [float(v.getX()), float(v.getY()), float(v.getZ())]
def pv6(q): return v3(q.getPosition()) + v3(q.getVelocity())
def rotz(a): return np.array(erfa.rz(a, np.eye(3)))


# ---- the states
ties = json.loads((TRAJ / 'orekit-ties.json').read_text())['frames']['instants']
assert len(ties) == 73
traj = {n: json.loads((TRAJ / f'orekit-{n}.json').read_text()) for n in NAMES}
for n in NAMES:
    assert traj[n]['step'] == 3600.0 and traj[n]['epoch']['utcJd'] == ties[0]['utc']

W = dict(eme_pos=0.0, eme_vel=0.0, itrf_pos_rel=0.0, itrf_vel=0.0, lat=0.0, lon=0.0, h=0.0)
states = []
for name in NAMES:
    level = traj[name]['levels']['E']['states']
    for k, y in enumerate(level):
        tie = ties[k]
        date = t0.shiftedBy(3600.0 * k)
        assert abs((tie['utc']['a'] - ties[0]['utc']['a']) + (tie['utc']['b'] - ties[0]['utc']['b']) - k / 24.0) < 1e-12
        pv = PVCoordinates(Vector3D(*y[:3]), Vector3D(*y[3:]))
        out_eme = pv6(gcrf.getTransformTo(eme, date).transformPVCoordinates(pv))
        out_itrf = pv6(gcrf.getTransformTo(itrf, date).transformPVCoordinates(pv))
        gp = earth.transform(Vector3D(*out_itrf[:3]), itrf, date)
        geo = dict(lat=float(gp.getLatitude()), lon=float(gp.getLongitude()), h=float(gp.getAltitude()))
        states.append(dict(orbit=name, k=k, utc=dict(a=tie['utc']['a'], b=tie['utc']['b']), dut1=tie['dut1'], xp=tie['xp'], yp=tie['yp'],
                           gcrf=[float(x) for x in y], eme2000=out_eme, itrf=out_itrf, geodetic=geo))
        # ---- reference against reference: ERFA's chain (the base's own construction) with the same Earth orientation
        a, b = tie['utc']['a'], tie['utc']['b']
        t1, t2 = erfa.utctai(a, b); tt1, tt2 = erfa.taitt(t1, t2)
        u1, u2 = a, b + tie['dut1'] / 86400.0
        pef = erfa.c2teqx(erfa.pnm00b(tt1, tt2), erfa.gst00b(u1, u2), np.eye(3))
        pole = erfa.pom00(tie['xp'], tie['yp'], 0.0)
        r, v = np.array(y[:3]), np.array(y[3:])
        rb = erfa.bp00(tt1, tt2)[0]
        W['eme_pos'] = max(W['eme_pos'], float(np.linalg.norm(rb @ r - out_eme[:3])))
        W['eme_vel'] = max(W['eme_vel'], float(np.linalg.norm(rb @ v - out_eme[3:])))
        rp = pef @ r
        up = pef @ v
        vp = np.array([up[0] + EARTH_ROTATION_RATE * rp[1], up[1] - EARTH_ROTATION_RATE * rp[0], up[2]])
        ri, vi = pole @ rp, pole @ vp
        W['itrf_pos_rel'] = max(W['itrf_pos_rel'], float(np.linalg.norm(ri - out_itrf[:3]) / np.linalg.norm(r)))
        W['itrf_vel'] = max(W['itrf_vel'], float(np.linalg.norm(vi - out_itrf[3:])))
        lon, lat, h = erfa.gc2gd(1, ri)
        W['lat'] = max(W['lat'], abs(float(lat) - geo['lat']))
        W['lon'] = max(W['lon'], abs(math.remainder(float(lon) - geo['lon'], 2 * math.pi)) * math.cos(geo['lat']))
        W['h'] = max(W['h'], abs(float(h) - geo['h']))
assert len(states) == 294 and [sum(s['orbit'] == n for s in states) for n in NAMES] == [25, 25, 73, 73, 49, 49]
# the bounds of the test cases that use them (reference against reference, with ERFA's chain in the base's place)
assert W['eme_pos'] <= 5e-7 and W['eme_vel'] <= 1e-10, W
assert W['itrf_pos_rel'] <= 9.7e-9 and W['itrf_vel'] <= 1.5e-3, W
assert W['lat'] <= 9.7e-9 and W['lon'] <= 9.7e-9 and W['h'] <= 5e-4, W

# ---- the components of a vector along the orbit's axes
rng = np.random.default_rng(SEED)
mp.mp.dps = 50


def unit_rows(n):
    u = rng.normal(size=(n, 3))
    return u / np.linalg.norm(u, axis=1)[:, None]


def angle_rv(r, v):
    return math.degrees(math.acos(float(np.dot(r, v) / (np.linalg.norm(r) * np.linalg.norm(v)))))


cases_rv = []
while len(cases_rv) < 50:
    radius = float(rng.uniform(6.6e6, 4.5e7))
    r = unit_rows(1)[0] * radius
    v = unit_rows(1)[0] * float(rng.uniform(0.3, 1.41) * math.sqrt(GM_FIELD / radius))
    if 6.0 <= angle_rv(r, v) <= 174.0:
        cases_rv.append((r, v))
for _ in range(50):
    rp_ = float(rng.uniform(6.6e6, 2.0e7)); e = float(rng.uniform(0.3, 0.9)); nu = float(rng.uniform(0.0, 2 * math.pi))
    inc, node, argp = float(rng.uniform(0.0, math.pi)), float(rng.uniform(0.0, 2 * math.pi)), float(rng.uniform(0.0, 2 * math.pi))
    p = rp_ * (1 + e)
    rr = p / (1 + e * math.cos(nu))
    rv = np.array([rr * math.cos(nu), rr * math.sin(nu), 0.0])
    vv = math.sqrt(GM_FIELD / p) * np.array([-math.sin(nu), e + math.cos(nu), 0.0])
    Q = rotz(-node) @ np.array(erfa.rx(-inc, np.eye(3))) @ rotz(-argp)          # perifocal -> inertial: R3(-node) R1(-i) R3(-argp)
    cases_rv.append((Q @ rv, Q @ vv))
assert len(cases_rv) == 100
rsw = []
worst_exact = 0.0
worst_angle = 180.0
for r, v in cases_rv:
    assert 6.0 <= angle_rv(r, v) <= 174.0
    worst_angle = min(worst_angle, angle_rv(r, v), 180.0 - angle_rv(r, v))
    d = unit_rows(1)[0] * float(10.0 ** rng.uniform(0.0, 5.0))
    pv = PVCoordinates(Vector3D(*[float(x) for x in r]), Vector3D(*[float(x) for x in v]))
    c = LOFType.QSW.rotationFromInertial(t0, pv).applyTo(Vector3D(*[float(x) for x in d]))
    qsw = v3(c)
    # 50 digits: w = unit(r x v), q = unit(r), s = w x q
    R = mp.matrix([mp.mpf(float(x)) for x in r]); Vv = mp.matrix([mp.mpf(float(x)) for x in v]); D = mp.matrix([mp.mpf(float(x)) for x in d])
    cross = lambda a, b: mp.matrix([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]])
    un = lambda a: a / mp.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2)
    dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    w_ = un(cross(R, Vv)); q_ = un(R); s_ = cross(w_, q_)
    exact = [float(dot(D, q_)), float(dot(D, s_)), float(dot(D, w_))]
    worst_exact = max(worst_exact, max(abs(a - b) for a, b in zip(qsw, exact)) / float(np.linalg.norm(d)))
    rsw.append(dict(r=dict(x=float(r[0]), y=float(r[1]), z=float(r[2])), v=dict(x=float(v[0]), y=float(v[1]), z=float(v[2])),
                    d=dict(x=float(d[0]), y=float(d[1]), z=float(d[2])), qsw=qsw))
assert worst_exact <= 1e-14, worst_exact


def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o


doc = dict(
    generator=f'Orekit {VERSIONS["orekit"]} (orekit_jpype {VERSIONS["orekit_jpype"]}): Frame.getTransformTo(...).transformPVCoordinates, OneAxisEllipsoid.transform, LOFType.QSW',
    script='make_views_fixture.py', versions=VERSIONS, data=DATA, seed=SEED,
    ellipsoid=ELLIPSOID, itrf='FramesFactory.getITRF(IERSConventions.IERS_2010, true)', gm=GM_FIELD,
    layout=dict(
        states='[{orbit, k, utc {a, b}, dut1, xp, yp (copied from ../../trajectories/orekit-ties.json frames.instants[k]), '
               'gcrf [x, y, z, vx, vy, vz] (level E of ../../trajectories/orekit-<orbit>.json, state k), eme2000 and itrf of the same layout from Orekit, geodetic {lat, lon, h}}]',
        rsw='[{r, v, d, qsw [radial, along-track, cross-track] of d by LOFType.QSW}]'),
    states=states, rsw=rsw)
(HERE / 'orekit-views.json').write_text(json.dumps(f17(doc), separators=(',', ':')) + '\n')
print(f'orekit-views.json: {(HERE / "orekit-views.json").stat().st_size} bytes; {len(states)} states, {len(rsw)} rsw cases; smallest angle of r and v to parallel {worst_angle:.2f} deg')
print('versions', VERSIONS)
print(f'reference against reference (ERFA chain in the base\'s place): EME2000 {W["eme_pos"]:.3e} m, {W["eme_vel"]:.3e} m/s; '
      f'ITRF position {W["itrf_pos_rel"]:.3e} of |r| (bound 9.7e-9), velocity {W["itrf_vel"]:.3e} m/s; geodetic lat {W["lat"]:.3e} rad, lon*cos(lat) {W["lon"]:.3e} rad, h {W["h"]:.3e} m')
print(f'rsw: Orekit QSW against 50 digits, worst |component difference| / |d| = {worst_exact:.3e}')

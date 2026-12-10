"""rswComponents, the reference side: 100 seeded states and difference vectors (plus states whose position and
velocity are nearly parallel, and nearly circular ones), their components in Orekit's local orbital frame
LOFType.QSW (Q radial, S in the plane at right angles to Q towards the motion, W along the angular momentum), in
TNW and LVLH_CCSDS for the convention, and by a 50-digit evaluation. Writes $P3_OUT/rsw_cases.json for rsw.mjs.
Generator: numpy.random.default_rng(20261209) (PCG64).
Run: PYTHONPATH=$P3_REPO/tests/fixtures/astro/evidence/p3-precheck python rsw.py 2>/dev/null > raw/rsw_ref.txt"""
import json
import math
import os
import sys
from pathlib import Path

import mpmath as mp
import numpy as np

import ok
from ok import PVCoordinates, Vector3D
from org.orekit.frames import LOFType

OUT = Path(os.environ['P3_OUT'])
GM = ok.GM_FIELD
mp.mp.dps = 50


def unit(rng, n):
    u = rng.normal(size=(n, 3))
    return u / np.linalg.norm(u, axis=1)[:, None]


def exact(r, v, d):
    r = mp.matrix([mp.mpf(x) for x in r]); v = mp.matrix([mp.mpf(x) for x in v]); d = mp.matrix([mp.mpf(x) for x in d])
    cross = lambda a, b: mp.matrix([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]])
    un = lambda a: a / mp.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2)
    dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    w = un(cross(r, v)); q = un(r); s = cross(w, q)
    return [float(dot(d, q)), float(dot(d, s)), float(dot(d, w))], float(dot(d, un(v)))


def lof(kind, r, v, d):
    pv = PVCoordinates(Vector3D(*[float(x) for x in r]), Vector3D(*[float(x) for x in v]))
    c = kind.rotationFromInertial(ok.t0, pv).applyTo(Vector3D(*[float(x) for x in d]))
    return [float(c.getX()), float(c.getY()), float(c.getZ())]


def main():
    rng = np.random.default_rng(20261209)
    cases = []

    def add(kind, r, v, d):
        ex, along_v = exact(r, v, d)
        cases.append({'kind': kind, 'r': dict(zip('xyz', map(float, r))), 'v': dict(zip('xyz', map(float, v))), 'd': dict(zip('xyz', map(float, d))),
                      'exact': ex, 'alongVelocity': along_v, 'qsw': lof(LOFType.QSW, r, v, d), 'tnw': lof(LOFType.TNW, r, v, d),
                      'lvlhCcsds': lof(LOFType.LVLH_CCSDS, r, v, d),
                      'angle': float(mp.acos(sum(mp.mpf(a) * mp.mpf(b) for a, b in zip(r, v)) / (mp.norm(mp.matrix(list(map(float, r)))) * mp.norm(mp.matrix(list(map(float, v)))))))})
    # 100 seeded states: radius 6,600 to 45,000 km, speed 0.3 to 1.41 of the circular speed, independent directions;
    # difference vectors of 1 m to 100 km in any direction
    n = 100
    radius = rng.uniform(6.6e6, 4.5e7, n)
    r = unit(rng, n) * radius[:, None]; v = unit(rng, n) * (rng.uniform(0.3, 1.41, n) * np.sqrt(GM / radius))[:, None]
    d = unit(rng, n) * (10.0 ** rng.uniform(0.0, 5.0, n))[:, None]
    for i in range(n): add('seeded', r[i], v[i], d[i])
    # nearly parallel position and velocity: the angle between them 1e-2 .. 1e-8 rad
    for ang in (1e-2, 1e-4, 1e-6, 1e-8):
        for _ in range(20):
            u = unit(rng, 1)[0]; p = np.cross(u, unit(rng, 1)[0]); p /= np.linalg.norm(p)
            rr = u * 7.0e6; vv = (u * math.cos(ang) + p * math.sin(ang)) * 7.5e3
            add(f'angle {ang:g}', rr, vv, unit(rng, 1)[0] * 1000.0)
    # nearly circular: the level-E states of `station` (e = 0.001), d = 1 km in a seeded direction
    st = json.loads((Path(os.environ['P3_REPO']) / 'tests/fixtures/astro/trajectories/orekit-station.json').read_text())['levels']['E']['states']
    for y in st: add('station', y[:3], y[3:], unit(rng, 1)[0] * 1000.0)
    # the worked example for the convention: e = 0.7 at a true anomaly of 90 degrees, d along the velocity
    o = ok.orbit(2.6554e7, 0.7, 63.4, 250.0, 270.0, 90.0)
    y = ok.pv6(o)
    vhat = np.array(y[3:]) / np.linalg.norm(y[3:])
    add('e = 0.7, nu = 90 deg, d = 1 km along v', y[:3], y[3:], vhat * 1000.0)
    (OUT / 'rsw_cases.json').write_text(json.dumps(cases))

    print(f'{len(cases)} cases written to rsw_cases.json. Orekit LOFType.QSW against the 50-digit evaluation (radial, along-track = W x radial, W = r x v):')
    for kind in dict.fromkeys(c['kind'] for c in cases):
        rows = [c for c in cases if c['kind'] == kind]
        w = max(max(abs(a - b) for a, b in zip(c['qsw'], c['exact'])) / math.sqrt(sum(x * x for x in c['d'].values())) for c in rows)
        print(f'  {kind:40s} n = {len(rows):3d}  worst |component - exact| / |d| = {w:.2e}')
    c = cases[-1]
    print()
    print('The convention, on the last case (e = 0.7, true anomaly 90 deg; d = 1,000 m along the velocity):')
    print(f'  flight-path angle (between the velocity and the along-track axis): {math.degrees(math.atan2(c["exact"][0], c["exact"][1])):.4f} deg')
    print(f'  50 digits, (radial, along-track, cross-track): {c["exact"]}')
    print(f'  Orekit QSW        (Q, S, W):                   {c["qsw"]}')
    print(f'  Orekit TNW        (T along v, N, W):           {c["tnw"]}')
    print(f'  Orekit LVLH_CCSDS (x, y, z):                   {c["lvlhCcsds"]}   (x = S, y = -W, z = -Q: the base\'s lvlhBasis)')
    return 0


if __name__ == '__main__':
    sys.exit(main())

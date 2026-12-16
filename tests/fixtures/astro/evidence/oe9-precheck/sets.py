"""The mean inclination and the Brouwer semi-major axis of real sun-synchronous satellites, from the committed snapshot.

python3 sets.py     (from anywhere; standard library only)

The semi-major axis is recovered from the element set's Kozai mean motion as SGP4 does at initialization
(Hoots and Roehrich 1980, Spacetrack Report No. 3; WGS-72 constants), so it is the set's own, not a fit.
"""
import json
import math
import pathlib

REPO = pathlib.Path(__file__).resolve().parents[5]
MU, RE, J2 = 398600.8, 6378.135, 0.001082616
XKE = 60.0 / math.sqrt(RE**3 / MU)
NAMES = ('LANDSAT 8', 'LANDSAT 9', 'SENTINEL-2A', 'SENTINEL-2B', 'SENTINEL-2C')


def brouwer_a(revs_per_day, e, inc_deg):
    no = revs_per_day * 2 * math.pi / 1440.0
    ci = math.cos(math.radians(inc_deg))
    ak = (XKE / no) ** (2 / 3)
    d1 = 0.75 * J2 * (3 * ci * ci - 1) / (1 - e * e) ** 1.5
    d = d1 / (ak * ak)
    adel = ak * (1 - d * d - d * (1 / 3 + 134 * d * d / 81))
    d = d1 / (adel * adel)
    return (XKE / (no / (1 + d))) ** (2 / 3) * RE


def walk(x):
    if isinstance(x, dict):
        if 'OBJECT_NAME' in x:
            yield x
        else:
            for v in x.values():
                yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v)


snapshot = json.loads((REPO / 'public/data/satellites.json').read_text())
print('snapshot as of', snapshot['asOf'], 'fetched', snapshot['fetched'], 'source', snapshot['source']['name'])
for r in walk(snapshot):
    if r['OBJECT_NAME'] in NAMES:
        e, i, n = float(r['ECCENTRICITY']), float(r['INCLINATION']), float(r['MEAN_MOTION'])
        print(f"{r['OBJECT_NAME']:12s} epoch {r['EPOCH'][:19]}  i {i:.4f} deg  e {e:.7f}  n {n:.8f} rev/day  Brouwer a {brouwer_a(n, e, i):.3f} km")

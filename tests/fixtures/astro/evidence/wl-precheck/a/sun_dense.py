"""W-L pre-check A, bound 3 (a), information: sunOfDate against Skyfield's geometric Sun in Skyfield's TEME at the
dense instants of wlprobe/sun-dense.ts (1957-2049), Skyfield's instant at the base's TT (ts.tt_jd), vectorised.
Run:  python -I sun_dense.py raw/sun-dense.json <folder holding de421.bsp>
"""
import json, sys, math, datetime
import numpy as np
from skyfield.api import Loader
from skyfield.sgp4lib import TEME
d = np.array(json.load(open(sys.argv[1])))
ld = Loader(sys.argv[2]); eph = ld('de421.bsp'); ts = ld.timescale(builtin=True)
earth, sun = eph['earth'], eph['sun']
DEG = math.pi / 180
t = ts.tt_jd(d[:, 1], d[:, 2])
geo = (sun.at(t) - earth.at(t)).position.au            # 3 x N
M = TEME.rotation_at(t)                                  # 3 x 3 x N
g = np.einsum('ijn,jn->in', M, geo).T
g /= np.linalg.norm(g, axis=1)[:, None]
b = d[:, 3:6]
a = np.arctan2(np.linalg.norm(np.cross(b, g), axis=1), np.einsum('ij,ij->i', b, g)) / DEG
ra_b = np.arctan2(b[:, 1], b[:, 0]); ra_s = np.arctan2(g[:, 1], g[:, 0]); dec = np.arcsin(g[:, 2])
dra = np.abs((ra_b - ra_s + math.pi) % (2 * math.pi) - math.pi) * np.cos(dec) / DEG
n = len(a)
print('%d instants evenly spread over 1957-2049 (Skyfield at the base TT):' % n)
for name, x in (('angle sunOfDate vs geometric Sun, Skyfield TEME', a), ('|dRA| cos(dec)', dra)):
    k = int(x.argmax())
    when = datetime.datetime(1970, 1, 1) + datetime.timedelta(milliseconds=float(d[k, 0]))
    print('  %-50s max %.6f deg at %s; over 0.0022 deg: %d; over 0.00213: %d; 99.9th pct %.6f' % (name, x.max(), when, (x > 0.0022).sum(), (x > 0.00213).sum(), np.percentile(x, 99.9)))

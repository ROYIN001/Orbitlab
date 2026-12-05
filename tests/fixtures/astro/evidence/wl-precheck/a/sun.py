"""W-L pre-check A, bounds 3 (a) and 4: sunOfDate (stand-in) against Skyfield's geometric Sun turned to Skyfield's
TEME of date, and the right ascension raanForLtan uses (h = 12) against Skyfield's TEME right ascension.

Reads sun.json (wlprobe/sun.ts: the 1,688 instants of refs 4a, the base's UTC split, TT, tableEop, sunOfDate,
raanForLtan(12), gcrfToTeme, the GCRF sunState). References: Skyfield 1.55 with JPL DE421 (loaded as refs_4a.py
loads it: Loader(<folder>)('de421.bsp'), ts = timescale(builtin=True)); the geometric Sun is
(sun.at(t) - earth.at(t)), turned by skyfield.sgp4lib.TEME.rotation_at(t); pyerfa 2.0.1.5 for a check of the
base's TEME matrix. Skyfield's instant is taken two ways: (U) from the UTC instant (ts.from_datetime, as refs 4a),
and (T) at the base's own TT (ts.tt_jd(tt.a, tt.b)).

Run:  python -I sun.py raw/sun.json <folder holding de421.bsp> [<refs 4a sun.json, to check the instants>]
"""
import json, sys, math, datetime
import numpy as np
import erfa
from skyfield.api import Loader
from skyfield.sgp4lib import TEME

d = json.load(open(sys.argv[1])); rows = d['rows']
ld = Loader(sys.argv[2]); eph = ld('de421.bsp'); ts = ld.timescale(builtin=True)
earth, sun = eph['earth'], eph['sun']
DEG = math.pi / 180
if len(sys.argv) > 3:
    old = [r['ms'] for r in json.load(open(sys.argv[3]))['rows'] if r['ms'] < 2524608000000]
    print('instants equal to refs 4a\'s run (wlrun/sun.json):', sorted(old) == sorted(r['ms'] for r in rows), len(old))

def ang(a, b):
    a = np.asarray(a, float); b = np.asarray(b, float)
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    return math.atan2(np.linalg.norm(np.cross(a, b)), float(np.dot(a, b)))
def wrap(x): return (x + math.pi) % (2 * math.pi) - math.pi
def rot_angle(R):  # angle of a rotation matrix close to the identity
    w = np.array([R[1, 2] - R[2, 1], R[2, 0] - R[0, 2], R[0, 1] - R[1, 0]]) / 2
    return math.asin(min(1.0, np.linalg.norm(w)))
def R3(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])

S = {}
def add(k, x): S.setdefault(k, []).append(x)
worst = {}
for r in rows:
    ms = r['ms']
    dt = datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc) + datetime.timedelta(milliseconds=ms)
    tU = ts.from_datetime(dt)
    tT = ts.tt_jd(r['tt'][0], r['tt'][1])
    base = np.array(r['sun']); Mb = np.array(r['gcrfToTeme']).reshape(3, 3); g = np.array(r['sunGcrf'])
    for lab, t in (('U', tU), ('T', tT)):
        e = earth.at(t)
        geo = (sun.at(t) - e).position.au
        app = e.observe(sun).apparent().position.au
        Ms = TEME.rotation_at(t)
        geo_teme = Ms @ geo; app_teme = Ms @ app
        a1 = ang(base, geo_teme)
        add(lab + ': sunOfDate vs geometric Sun, Skyfield TEME', a1)
        add(lab + ': sunState GCRF vs geometric Sun, ICRS axes', ang(g, geo))
        add(lab + ': sunOfDate vs apparent Sun, Skyfield TEME', ang(base, app_teme))
        add(lab + ': frames alone, base gcrfToTeme vs Skyfield TEME (rotation angle)', rot_angle(Mb @ Ms.T))
        add(lab + ': frames alone, on the Sun (base TEME vs Skyfield TEME of one vector)', ang(Mb @ geo, Ms @ geo))
        ra_s = math.atan2(geo_teme[1], geo_teme[0]); dec = math.asin(geo_teme[2] / np.linalg.norm(geo_teme))
        dra = wrap(r['ra12'] - ra_s)
        add(lab + ': |RA(raanForLtan h=12) - Skyfield TEME RA| cos(dec)', abs(dra) * math.cos(dec))
        add(lab + ': |RA(raanForLtan h=12) - Skyfield TEME RA|', abs(dra))
        if lab == 'T': add('T: |dRA| cos(dec) / angle', abs(dra) * math.cos(dec) / a1 if a1 > 0 else 0)
        key = lab + ': sunOfDate vs geometric Sun, Skyfield TEME'
        if a1 >= worst.get(key, (0,))[0]: worst[key] = (a1, ms, r['name'], r['utc'][0] + r['utc'][1] >= 2458484.5)
        key = lab + ': |RA(raanForLtan h=12) - Skyfield TEME RA| cos(dec)'
        x = abs(dra) * math.cos(dec)
        if x >= worst.get(key, (0,))[0]: worst[key] = (x, ms, r['name'], r['utc'][0] + r['utc'][1] >= 2458484.5)
    add('U vs T: Skyfield geometric Sun in TEME, the two instants', ang((TEME.rotation_at(tU) @ (sun.at(tU) - earth.at(tU)).position.au), (TEME.rotation_at(tT) @ (sun.at(tT) - earth.at(tT)).position.au)))
    add('U vs T: TT difference, s', abs((tU.tt - tT.tt) * 86400))
    # the base's TEME by ERFA's own routines: R3(gst00b - gmst82) . pnm00b, UT1 as the base forms it
    ua, ub = r['utc'][0], r['utc'][1] + r['eop'][0] / 86400
    Me = R3(erfa.gst00b(ua, ub) - erfa.gmst82(ua, ub)) @ erfa.pnm00b(r['tt'][0], r['tt'][1])
    add('base gcrfToTeme vs ERFA R3(gst00b - gmst82).pnm00b (max element)', np.abs(Mb - Me).max())

print('over %d instants (1957 to 2049; %d with the table):' % (len(rows), sum(1 for r in rows if r['utc'][0] + r['utc'][1] >= 2458484.5)))
for k, x in S.items():
    x = np.array(x)
    if 's' == k[-1] and 'TT difference' in k:
        print('  %-78s max %.3f s  (%d instants over 1 ms)' % (k, x.max(), (x > 1e-3).sum())); continue
    if 'max element' in k or '/ angle' in k:
        print('  %-78s max %.3e' % (k, x.max())); continue
    x = x / DEG
    if 'frames alone' in k or 'U vs T' in k:
        print('  %-78s max %.3e deg  rms %.3e  (%.4f arcsec)' % (k, x.max(), math.sqrt((x ** 2).mean()), x.max() * 3600)); continue
    print('  %-78s max %.6f deg  rms %.6f  (%.2f arcsec)  max/0.0022 = %.3f' % (k, x.max(), math.sqrt((x ** 2).mean()), x.max() * 3600, x.max() / 0.0022))
print('worst instants:')
for k, (x, ms, name, tab) in worst.items():
    print('  %-60s %.6f deg at %s %s %s' % (k, x / DEG, datetime.datetime(1970, 1, 1) + datetime.timedelta(milliseconds=ms), name or '', '(table)' if tab else '(zero orientation)'))
# the largest of the 1,688 by era
for lab in ('T', 'U'):
    a = np.array(S[lab + ': sunOfDate vs geometric Sun, Skyfield TEME']) / DEG
    ms = np.array([r['ms'] for r in rows])
    for lo, hi, nm in ((-1e20, 63072000000, 'before 1972'), (63072000000, 1546300800000, '1972 to 2018'), (1546300800000, 1e20, '2019 on (table)')):
        m = (ms >= lo) & (ms < hi)
        print('  %s: %-16s n=%4d  max %.6f deg' % (lab, nm, m.sum(), a[m].max()))

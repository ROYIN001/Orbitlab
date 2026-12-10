"""W-L measurement 4a: today's Launch seams against independent references (docs/development/plan/S20-WL.md
section 4; docs/development/reports/W-L-measure-refs.md). Evidence only: no test reads it.

Reads what record.mjs wrote into <out-folder> (pads.json, angle.json, sun.json and three flight-*.json) and
compares it with reference tools only: pyerfa 2.0.1.5 (gd2gc, gc2gd, gmst82, gst00b, pmat06, pnm06a, ee06a,
dtf2d) and Skyfield 1.55 with JPL DE421 (the Sun, 1900 to 2050). UT1 - UTC is read from
public/data/earth-orientation.json where the table has the day, else 0 (and the row says so).

Run:  python -I refs_4a.py <out-folder> <folder holding de421.bsp> [<repository root>]

Found on 2026-12-01: see the report; the script prints every table it gives.
"""
import json, math, sys, os
import numpy as np
import erfa
from skyfield.api import Loader

OUT, EPH = sys.argv[1], sys.argv[2]
ROOT = sys.argv[3] if len(sys.argv) > 3 else os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../..'))
load = lambda n: json.load(open(os.path.join(OUT, n)))
DEG = math.pi / 180
AS = 180 / math.pi * 3600  # arcseconds per radian
A_WGS = 6378137.0

def gd2gc(lat, lon, h):
    return np.array(erfa.gd2gc(1, lon, lat, h))

def gc2gd(r):
    lon, lat, h = erfa.gc2gd(1, np.asarray(r, dtype=float))
    return float(lat), float(lon), float(h)

def normal(lat, lon):
    return np.array([math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)])

def angle(a, b):
    a = np.asarray(a, float) / np.linalg.norm(a); b = np.asarray(b, float) / np.linalg.norm(b)
    return math.atan2(np.linalg.norm(np.cross(a, b)), float(np.dot(a, b)))

# ------------------------------------------------------------------ pads
print('== 4a pads: groundPositionEci (sphere, catalogue latitude as geocentric) against ERFA gd2gc (WGS-84)')
pads = load('pads.json')
print('%-28s %8s %9s %6s | %9s %9s %9s %8s | %8s %8s | %9s' % (
    'pad', 'lat', 'lon', 'h m', '|dr| m', 'dRadius m', 'dHoriz m', 'angle deg', 'base m', 'appl m', 'pad-dir deg'))
rows = []
for p in pads['rows']:
    lat, lon, h = p['lat'] * DEG, p['lon'] * DEG, p['h']
    ref = gd2gc(lat, lon, h)
    app = np.array(p['app'])
    d = app - ref
    n = normal(lat, lon)
    rad = np.linalg.norm(app) - np.linalg.norm(ref)
    horiz = np.linalg.norm(d - np.dot(d, ref / np.linalg.norm(ref)) * ref / np.linalg.norm(ref))
    ang = angle(app, ref) / DEG
    # simulation.ts:291 padEcef: the catalogue latitude's unit vector, used as the pad's direction from the centre
    pdir = angle(p['padUnit'], ref) / DEG
    # the "up" the flight starts with (normalize(r), the sphere point's radial) against the plumb line's normal
    gup = angle(app, n) / DEG
    eb = np.linalg.norm(np.array(p['base']) - ref); ea = np.linalg.norm(np.array(p['applications']) - ref)
    rows.append((p['pad'], p['lat'], p['lon'], h, np.linalg.norm(d), rad, horiz, ang, eb, ea, pdir))
    print('%-28s %8.3f %9.3f %6.0f | %9.1f %9.1f %9.1f %8.4f | %8.1e %8.1e | %9.4f' % rows[-1])
r = np.array([x[4:] for x in rows], float)
print('largest |dr| %.1f m (%s), smallest %.1f m (%s); largest radius error %.1f m; largest horizontal %.1f m; largest angle %.4f deg'
      % (r[:, 0].max(), rows[int(r[:, 0].argmax())][0], r[:, 0].min(), rows[int(r[:, 0].argmin())][0], np.abs(r[:, 1]).max(), r[:, 2].max(), r[:, 3].max()))
print('the base forward and orbit/applications forward against ERFA: at most %.1e m and %.1e m' % (r[:, 4].max(), r[:, 5].max()))
print()

# ------------------------------------------------------------------ vertical along three ascents
print('== 4a vertical: the flight\'s radial up (enuFrame, normalize(r)) against the ellipsoid normal at the same point (ERFA gc2gd)')
print('   deflection = angle between them; dh = the flight\'s height |r| - R_EARTH minus the WGS-84 height')
for key in ['falcon9_iss_50', 'soyuz21a_iss_50', 'vegac_sso_50']:
    f = load('flight-%s.json' % key)
    R = f['R_EARTH']
    asc = [s for s in f['steps'] if s['s0'] == 'ascent' and s['mode'] == 'rk4']
    marks = [0, 1e3, 5e3, 10e3, 20e3, 50e3, 100e3, 150e3, 200e3]
    out = []
    lastcut = None
    for s in asc:
        rr = np.array(s['r0']); lat, lon, hgd = gc2gd(rr)
        hsp = np.linalg.norm(rr) - R
        defl = angle(rr, normal(lat, lon)) / DEG
        out.append((s['t0'], hsp, hgd, defl, lat / DEG, math.asin(rr[2] / np.linalg.norm(rr)) / DEG))
    out = np.array(out)
    print(' %s (%d ascent steps, T+%.1f to T+%.1f s)' % (key.replace('_', '/'), len(out), out[0, 0], out[-1, 0]))
    print('   %10s %10s %10s %10s %11s %11s' % ('T+ s', 'sphere km', 'WGS84 km', 'dh km', 'defl deg', 'gd lat deg'))
    for m in marks:
        k = int(np.argmax(out[:, 1] >= m)) if (out[:, 1] >= m).any() else None
        if k is None: continue
        t, hsp, hgd, defl, la, lc = out[k]
        print('   %10.1f %10.3f %10.3f %10.3f %11.4f %11.4f' % (t, hsp / 1e3, hgd / 1e3, (hsp - hgd) / 1e3, defl, la))
    t, hsp, hgd, defl, la, lc = out[-1]
    print('   %10.1f %10.3f %10.3f %10.3f %11.4f %11.4f  (last ascent step)' % (t, hsp / 1e3, hgd / 1e3, (hsp - hgd) / 1e3, defl, la))
    print('   over the ascent: deflection %.4f to %.4f deg; dh %.2f to %.2f km' % (out[:, 3].min(), out[:, 3].max(), (out[:, 1] - out[:, 2]).min() / 1e3, (out[:, 1] - out[:, 2]).max() / 1e3))
print()

# ------------------------------------------------------------------ Earth angle
print('== 4a Earth angle: the flight\'s theta = gmst0 + OMEGA_EARTH t and gmst(julianDate) against ERFA gmst82 (UT1) and gst00b')
eop = json.load(open(os.path.join(ROOT, 'public/data/earth-orientation.json')))['data']
y0, m0, d0 = map(int, eop['from'].split('-'))
jd_from = sum(erfa.cal2jd(y0, m0, d0))

def dut1_at(jd_utc):
    k = jd_utc - jd_from
    i = int(math.floor(k))
    if i < 0 or i + 1 >= len(eop['dut1']): return None
    a, b = eop['dut1'][i], eop['dut1'][i + 1]
    if abs(b - a) > 0.5: return a if k - i < 0.5 else b  # a leap second between the two days
    return a + (b - a) * (k - i)

def utc_parts(ms):
    # UTC as a two-part Julian date the way ERFA wants it (dtf2d handles the day of a leap second)
    import datetime
    t = datetime.datetime(1970, 1, 1) + datetime.timedelta(milliseconds=ms)
    sec = t.second + t.microsecond / 1e6
    return erfa.dtf2d('UTC', t.year, t.month, t.day, t.hour, t.minute, sec)

def wrap(x):
    return (x + math.pi) % (2 * math.pi) - math.pi

ang = load('angle.json')
print('%-20s %-24s %8s | %9s %9s %9s | %9s %9s | %9s %s' % ('case', 'launch UTC', 't s', 'th-g82 as', 'th-gst as', 'gJd-g82 as', 'th m@eq', 'gJd m@eq', 'dUT1 s', 'note'))
worst = {}
shown = {}
for row in ang['rows']:
    if row.get('missing'): continue
    first = row['launchMs'] not in shown
    shown.setdefault(row['launchMs'], []).append(row['key'])
    for smp in row['samples']:
        ms = row['launchMs'] + smp['t'] * 1000
        u1, u2 = utc_parts(ms)
        dut1 = dut1_at(u1 + u2)
        note = '' if dut1 is not None else 'no UT1 in the table: UT1 = UTC'
        d = dut1 or 0.0
        ut1 = erfa.utcut1(u1, u2, d)
        tai = erfa.utctai(u1, u2); tt = erfa.taitt(*tai)
        g82 = erfa.gmst82(*ut1); gst = erfa.gst00b(*ut1)
        a1 = wrap(smp['flight'] - g82) * AS; a2 = wrap(smp['flight'] - gst) * AS; a3 = wrap(smp['gmstJd'] - g82) * AS
        lab = {0: 'launch', 3600: '1 h', 36000: '10 h', 108000: '30 h'}.get(smp['t'], 'end')
        if first and lab in ('launch', '30 h') or lab == 'end' and smp['t'] > 5000:
            print('%-20s %-24s %8s | %9.4f %9.4f %9.4f | %9.1f %9.1f | %9.4f %s' % (
                row['key'], row['launchIso'][:19], lab if lab != 'end' else '%.0f' % smp['t'], a1, a2, a3, a1 / AS * A_WGS, a3 / AS * A_WGS, d, note))
        for k, val in (('flight-g82', a1), ('flight-gst00b', a2), ('gmstJd-g82', a3)):
            worst[k] = max(worst.get(k, 0), abs(val))
print('cases sharing a launch time (one row shown for launch and 30 h; "end" rows for flights longer than 5,000 s):')
for k, v in shown.items():
    print('   %s: %d cases (%s)' % (ang['rows'][[r.get('launchMs') for r in ang['rows']].index(k)]['launchIso'][:19], len(v), ', '.join(v)))
print('largest |difference| over every case and sample, arcsec: %s' % {k: round(float(v), 4) for k, v in worst.items()})
# the formula alone: gmst(jd) on the UTC day against gmst82 handed the same day as UT1
fx = []
for row in ang['rows']:
    if row.get('missing'): continue
    for smp in row['samples']:
        jd = row['launchMs'] / 86400000 + 2440587.5 + smp['t'] / 86400
        fx.append(abs(wrap(smp['gmstJd'] - erfa.gmst82(jd, 0.0))) * AS)
print('the formula alone (gmst(jd) against gmst82(jd as UT1)): at most %.2e arcsec' % max(fx))
om = ang['OMEGA_EARTH']
print('rates: OMEGA_EARTH %.10e rad/s; d(gmst82)/dt at 2026 %.10e rad/s; difference %.3e rad/s = %.3f m a day at the equator'
      % (om, (erfa.gmst82(2461300.5, 1.0) - erfa.gmst82(2461300.5, 0.0) + 2 * math.pi) / 86400, om - (erfa.gmst82(2461300.5, 1.0) - erfa.gmst82(2461300.5, 0.0) + 2 * math.pi) / 86400,
         (om - (erfa.gmst82(2461300.5, 1.0) - erfa.gmst82(2461300.5, 0.0) + 2 * math.pi) / 86400) * 86400 * A_WGS))
# Historical dates (1957 to 1969) are not compared: the table starts in 2019, and Delta T from Skyfield's built-in
# tables gave UT1 - UTC of +0.27 to +0.32 s for 1961 to 1969, which the 0.1 s steering of the UTC of those years
# contradicts, so no reference for UT1 then was trusted here (the report's "Not measured").
print()

# ------------------------------------------------------------------ Sun
print('== 4a Sun: sunDirectionEci and the base sunState (turned by biasPrecessionNutation) against Skyfield + DE421')
ld = Loader(EPH)
eph = ld('de421.bsp'); ts = ld.timescale(builtin=True)
earth, sun = eph['earth'], eph['sun']
sunrows = load('sun.json')['rows']

def R3(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])

stats = {}
named = []
for r in sunrows:
    ms = r['ms']
    if ms >= 2524608000000:  # 2050-01-01: DE421 ends
        continue
    import datetime
    dt = datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc) + datetime.timedelta(milliseconds=ms)
    t = ts.from_datetime(dt)
    tt1, tt2 = t.whole, t.tt_fraction
    e = earth.at(t)
    app_gcrs = e.observe(sun).apparent().position.au          # light time, aberration, deflection
    geo_gcrs = (sun.at(t) - e).position.au                       # geometric, same instant
    P = erfa.pmat06(tt1, tt2); N = erfa.pnm06a(tt1, tt2); ee = erfa.ee06a(tt1, tt2)
    mean_app = P @ app_gcrs; true_app = N @ app_gcrs; teme_app = R3(ee) @ true_app
    true_geo = N @ geo_gcrs
    a = np.array(r['app'])
    res = {
        'app vs apparent, mean of date': angle(a, mean_app),
        'app vs apparent, true of date': angle(a, true_app),
        'app vs apparent, TEME': angle(a, teme_app),
        'base of date vs geometric, true of date': angle(r['baseOfDate'], true_geo),
        'base GCRF vs geometric GCRS': angle(r['baseGcrf'], geo_gcrs),
        'base of date vs apparent, true of date': angle(r['baseOfDate'], true_app),
        'app vs base of date (what the swap moves)': angle(a, r['baseOfDate']),
    }
    ra_true = math.atan2(true_app[1], true_app[0])
    res['app RA - apparent RA of date (deg)'] = abs(wrap(r['appRa'] - ra_true))
    for k, x in res.items():
        stats.setdefault(k, []).append(x)
    if r['name']:
        named.append((r['name'], res, wrap(r['appRa'] - r['meanRa']) / DEG * 4, wrap(r['appRa'] - ra_true) / DEG))
print('over %d instants from 1957 to 2049 (2050 to 2100 not compared: DE421 ends in 2050):' % len(stats['app vs apparent, true of date']))
for k, x in stats.items():
    x = np.array(x) / DEG
    print('  %-44s max %.5f deg  rms %.5f deg  (%.1f arcsec max)' % (k, x.max(), math.sqrt((x ** 2).mean()), x.max() * 3600))
print('  named instants: angle of sunDirectionEci from the apparent Sun of date (true equator), deg; true minus mean Sun RA, minutes of time:')
for name, res, eot, dra in named:
    print('    %-34s %.5f  (mean-of-date %.5f; base %.5f)   true-mean %+.2f min   app RA - true RA %+.5f deg'
          % (name, res['app vs apparent, true of date'] / DEG, res['app vs apparent, mean of date'] / DEG, res['base of date vs apparent, true of date'] / DEG, eot, dra))
# the equation of time over 2026 as the two app conventions give it: what an LTAN would move by
eots = [wrap(a - b) / DEG for _, a, b in load('sun.json')['eot']]
print('  sunRightAscension - meanSunRightAscension, every day of 2026 at 12:00 UTC (%d days): %+.3f to %+.3f deg (%+.1f to %+.1f min of time)'
      % (len(eots), min(eots), max(eots), min(eots) * 4, max(eots) * 4))

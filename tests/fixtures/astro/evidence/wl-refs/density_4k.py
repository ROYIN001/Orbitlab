"""W-L measurement 4k: Launch's air density (src/physics/atmosphere.ts: USSA-76 to 86 km, Vallado's exponential table
to 1,000 km, read at the flight's sphere height |r| - R_EARTH) against the lifetime model's (src/astro/propagate/
density.ts: NRLMSISE-00 at the WGS-84 place) at the same states, 86 to 1,000 km (docs/development/plan/S20-WL.md
section 4; docs/development/reports/W-L-measure-refs.md). Evidence only: no test reads it. Both densities are the
app's own, evaluated by record.mjs; this script only tabulates them and makes one simple derived figure.

The derived figure (an estimate, labelled so in the report): the time a circular orbit takes to fall from h0 to
120 km, da/dt = -sqrt(mu a) rho(a) B with B = C_D A / m = 2.2 x 0.01 m^2/kg (the flight's separated payload:
cd 2.2, area = mass x 0.01, simulation.ts orbitArea), for Launch's table and for the lifetime model's density
averaged along 51.6 deg orbits (record.mjs), ECSS low, moderate and high activity. No rotation of the air, no
change of shape: the same simplification for both densities, so their ratio is the point, not the days.

Run:  python -I density_4k.py <out-folder>
"""
import json, math, os, sys
import numpy as np

D = json.load(open(os.path.join(sys.argv[1], 'density.json')))
MU = 3.986004418e14; RE = 6378137.0; B = 2.2 * 0.01
levels = list(D['levels'].keys())
print('== 4k: Launch density / lifetime-model density at the same position and instant (%s)' % D['date'])
print('   the position is at radius R_EARTH + h (the height the flight\'s sphere gives); latitudes 0, 28.5, 51.6, 80;')
print('   Earth-fixed longitudes 0, 90, 180, 270 at 12:00 UTC (local solar times about 12, 18, 0, 6 h)')
print('   ratio range over the 16 places: min .. max (and the geometric mean), per ECSS level')
print('%8s %11s | %s' % ('h km', 'Launch rho', ' | '.join('%-26s' % l for l in levels)))
rows = D['rows']
hs = sorted(set(r['h'] for r in rows))
show = [86, 90, 100, 110, 120, 130, 150, 180, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000]
summary = {l: [] for l in levels}
for h in hs:
    rr = [r for r in rows if r['h'] == h]
    cells = []
    for l in levels:
        q = np.array([r['launchSphere'] / r['msis'][l] for r in rr])
        summary[l].append((h, q.min(), q.max(), math.exp(np.log(q).mean())))
        cells.append('%7.3g .. %7.3g (%6.3g)' % (q.min(), q.max(), math.exp(np.log(q).mean())))
    if h in show:
        print('%8.0f %11.3e | %s' % (h, rr[0]['launchSphere'], ' | '.join(cells)))
for l in levels:
    s = np.array(summary[l])
    print('   %-8s over 86-1,000 km: ratio %.3g to %.3g' % (l, s[:, 1].min(), s[:, 2].max()))
print()
print('   the same, Launch\'s table read at the WGS-84 height instead of the sphere\'s (the datum part of W-L alone):')
for h in [86, 100, 120, 150, 200, 300, 400, 600, 1000]:
    rr = [r for r in rows if r['h'] == h]
    if not rr: continue
    cells = []
    for l in levels:
        q = np.array([r['launchGeodetic'] / r['msis'][l] for r in rr])
        cells.append('%7.3g .. %7.3g' % (q.min(), q.max()))
    dh = np.array([r['geodeticH'] / 1e3 - h for r in rr])
    print('%8.0f  WGS-84 height - sphere height %5.1f .. %5.1f km | %s' % (h, dh.min(), dh.max(), ' | '.join(cells)))
print()

# the derived figure
avg = D['orbitAvg']
H = np.array([a['h'] for a in avg], float)
def interp(vals):
    lv = np.log(np.array(vals, float))
    return lambda h: math.exp(np.interp(h, H, lv))
def fall_days(rho, h0, h1=120.0):
    # integrate dt = da / (sqrt(mu a) rho B) from h1 to h0 on a fine grid of heights (km)
    hh = np.linspace(h1, h0, 4001)
    a = RE + hh * 1e3
    integrand = 1.0 / (np.sqrt(MU * a) * np.array([rho(x) for x in hh]) * B)
    return float(np.trapezoid(integrand, a)) / 86400
fl = interp([a['launchSphere'] for a in avg])
fm = {l: interp([a['msis'][l] for a in avg]) for l in levels}
print('== 4k derived (an estimate): days for a circular 51.6 deg orbit to fall to 120 km, B = %.3f m^2/kg' % B)
print('%8s %12s | %s' % ('h0 km', 'Launch', ' | '.join('%-22s' % ('NRLMSISE-00 %s' % l) for l in levels)))
for h0 in [150, 180, 200, 250, 300, 350, 400]:
    dl = fall_days(fl, h0)
    cells = []
    for l in levels:
        dm = fall_days(fm[l], h0)
        cells.append('%9.2f (x%5.2f)' % (dm, dl / dm))
    print('%8.0f %12.2f | %s' % (h0, dl, ' | '.join('%-22s' % c for c in cells)))
print('   (x = Launch days / lifetime-model days)')

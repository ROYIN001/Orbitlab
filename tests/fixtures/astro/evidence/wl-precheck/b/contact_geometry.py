"""W-L pre-check B, bound 4: the contact (i), geometry only, reference tools only.

For each of the 20 sites of src/data/sites.ts (from probe_B.json, with the stack as the app forms it at T-10 s at
c27b3754: aero.referenceLength, the radius of simulation.ts:1268-1274, cg and activeBase), in the Earth-fixed frame
(a turn about z changes no height, so the T-10 s rotation is left out):
  pad P = ERFA gd2gc(WGS84, lon, lat, alt), the catalogue latitude as geodetic and the altitude as ellipsoidal height;
  n = the ellipsoid normal (cos lat cos lon, cos lat sin lon, sin lat); u = P/|P| the radial.
A stack levelled on n with its tail centre at P (the CG at P + n (cg - activeBase)), and rigidContactMetrics'
rule for the contact point (debris-runtime.ts:113-119): side = -radius * unit(projection of the reference direction
perpendicular to the axis), none when that projection is under 1e-12; clearance = ellipsoidal height of the point
less the ground (the site's altitude near the pad, simulation.ts:640-664). Heights of points off the pad are
solved in mpmath at 40 digits (the clearances are below a micrometre); ERFA gc2gd is shown beside them.
Cases:
  levelled on n, reference direction the radial of the tail centre (today's rule kept)       -> the new code's likely form
  levelled on n, reference direction n (earth.vertical)                                      -> projection ~0, the centre
  levelled on u (today's levelling), reference direction u                                   -> the centre; hides a tilt
  levelled on u, reference direction n                                                       -> the downhill rim
  the true lowest point of a stack levelled on u (its downhill rim, found by search)
and the terms: the angle delta between n and u, radius * sin(delta), the curvature radius^2 / (2 rho) for the
meridian and prime-vertical radii, and a levelling error of 1e-11 rad. (A pad placed with one Earth angle and
evaluated with another is the whole stack turned about the polar axis, which changes no ellipsoidal height: the
clearance cannot see it, and it is not a term here.)

Run:  python3 contact_geometry.py <probe_B.json> > contact_geometry.txt
"""
import json, math, sys
import erfa
import mpmath as mp

mp.mp.dps = 40
A = mp.mpf(6378137); F = 1 / mp.mpf('298.257223563'); E2 = F * (2 - F)
P = json.load(open(sys.argv[1]))

def height(x, y, z):
    """mpmath geodetic height of an Earth-fixed point (fixed-point iteration on the latitude, converged to 40 digits)."""
    x, y, z = mp.mpf(x), mp.mpf(y), mp.mpf(z)
    p = mp.sqrt(x * x + y * y); phi = mp.atan2(z, p * (1 - E2))
    for _ in range(80):
        N = A / mp.sqrt(1 - E2 * mp.sin(phi) ** 2)
        phi = mp.atan2(z + E2 * N * mp.sin(phi), p)
    N = A / mp.sqrt(1 - E2 * mp.sin(phi) ** 2)
    return p * mp.cos(phi) + z * mp.sin(phi) - A * mp.sqrt(1 - E2 * mp.sin(phi) ** 2)

def unit(v):
    n = mp.sqrt(sum(c * c for c in v)); return [c / n for c in v]
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def add(a, b, s=1): return [x + s * y for x, y in zip(a, b)]
def scale(a, s): return [x * s for x in a]
def contact(Pp, axis, ref_dir, radius):
    """rigidContactMetrics' tail point: the tail centre P, moved by -radius along the reference direction's part
    perpendicular to the axis (none when that part is under 1e-12)."""
    proj = add(ref_dir, scale(axis, dot(ref_dir, axis)), -1)
    m = mp.sqrt(dot(proj, proj))
    side = scale(proj, -radius / m) if m > mp.mpf('1e-12') else [mp.mpf(0)] * 3
    return add(Pp, side), m

print('== bound 4: a six-DOF stack on its pad at each site (length %.3f m, radius %.2f m, CG %.3f m above the base, activeBase %s)'
      % (P['pads'][0]['referenceLength'], P['pads'][0]['radius'], P['pads'][0]['cg'][0], P['pads'][0]['activeBase']))
hdr = '%-12s %8s %6s | %9s %8s | %10s %10s | %10s %10s %10s %10s | %9s %9s'
print(hdr % ('site', 'lat', 'alt', 'delta', 'R sin d', 'n, ref u', 'n, ref n', 'u, ref u', 'u, ref n', 'u lowest', 'ERFA chk', 'R^2/2M', 'R^2/2N'))
print(hdr % ('', 'deg', 'm', 'mrad', 'mm', 'm', 'm', 'm', 'm', 'm', 'm', 'm', 'm'))
rows = []
for s in P['pads']:
    lat, lon, h, R = math.radians(s['lat']), math.radians(s['lon']), s['alt'], mp.mpf(s['radius'])
    Pp = [mp.mpf(c) for c in erfa.gd2gc(1, lon, lat, h)]
    hP = height(*Pp)
    n = [mp.cos(lat) * mp.cos(lon), mp.cos(lat) * mp.sin(lon), mp.sin(lat)]
    u = unit(Pp)
    delta = mp.acos(min(mp.mpf(1), dot(n, u)))
    c1, _ = contact(Pp, n, u, R)            # levelled on n, today's reference direction (the radial of the centre)
    c2, m2 = contact(Pp, n, n, R)           # levelled on n, reference direction n
    c3, _ = contact(Pp, u, u, R)            # levelled on u, reference u
    c4, _ = contact(Pp, u, n, R)            # levelled on u, reference n
    cl = [height(*c) - h for c in (c1, c2, c3, c4)]
    # the true lowest rim point of a stack levelled on u: search the rim
    e1 = unit(add(n, scale(u, dot(n, u)), -1)); e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]]
    low_u = min(height(*add(Pp, add(scale(e1, R * mp.cos(a)), scale(e2, R * mp.sin(a))))) - h for a in [2 * mp.pi * k / 72 for k in range(72)])
    # ERFA's inverse at the first contact point (a check of the mpmath height at this size)
    erfa_c1 = erfa.gc2gd(1, [float(c) for c in c1])[2] - h
    # curvature radii
    sl = mp.sin(lat); M = A * (1 - E2) / (1 - E2 * sl * sl) ** mp.mpf(1.5); N = A / mp.sqrt(1 - E2 * sl * sl)
    rows.append((s['site'], float(delta), [float(x) for x in cl], float(low_u), float(R * mp.sin(delta)), float(R * R / (2 * M)), float(R * R / (2 * N)), float(hP - h)))
    print('%-12s %8.4f %6.0f | %9.4f %8.3f | %+10.2e %+10.2e | %+10.2e %+10.2e %+10.2e %+10.2e | %9.2e %9.2e   pad h - alt %+.1e, |proj| for ref n %.0e'
          % (s['site'], s['lat'], h, float(delta) * 1e3, float(R * mp.sin(delta)) * 1e3, *[float(x) for x in cl], float(low_u), erfa_c1,
             float(R * R / (2 * M)), float(R * R / (2 * N)), float(hP - h), float(m2)))
print()
c_ok = [r[2][0] for r in rows] + [r[2][1] for r in rows]
print('a correctly placed, correctly levelled stack: clearance %+.2e to %+.2e m (reference direction the radial: the rim, R^2/2rho);'
      ' %+.1e to %+.1e m (reference direction the vertical: the centre)' % (min(r[2][0] for r in rows), max(r[2][0] for r in rows), min(r[2][1] for r in rows), max(r[2][1] for r in rows)))
print('levelled on the radial instead: the contact rule on the radial shows %+.1e to %+.1e m (the centre: the tilt is not seen); on the vertical, %.2f to %.2f mm;'
      ' the stack\'s true lowest point is %.2f to %.2f mm below the ground' % (min(r[2][2] for r in rows), max(r[2][2] for r in rows), min(r[2][3] for r in rows) * 1e3, max(r[2][3] for r in rows) * 1e3,
                                                                          min(r[3] for r in rows) * 1e3, max(r[3] for r in rows) * 1e3))
print('delta (normal against radial) %.3f to %.3f mrad; radius x sin(delta) %.2f to %.2f mm; curvature over the footprint %.2e to %.2e m'
      % (min(r[1] for r in rows) * 1e3, max(r[1] for r in rows) * 1e3, min(r[4] for r in rows) * 1e3, max(r[4] for r in rows) * 1e3, min(r[6] for r in rows), max(r[5] for r in rows)))
print('a levelling error of 1e-11 rad moves the rim by radius x 1e-11 = %.1e m and the tail (28.7 m below the CG) by 28.7 x (1e-11)^2/2 = %.1e m'
      % (2.6e-11, 28.7 * 1e-22 / 2))
print('the pad itself: ERFA gd2gc against the mpmath height: largest |h(P) - alt| %.1e m' % max(abs(r[7]) for r in rows))

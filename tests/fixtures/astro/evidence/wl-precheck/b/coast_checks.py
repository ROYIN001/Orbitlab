"""W-L pre-check B, bounds 2 and 3, second script: how good is the DOP853 reference, and what do the bounds catch.

The same field, state and stand-in as coast_ref.py (copied here, not imported, so that coast_ref.txt stays the output
of coast_ref.py as it is).
1. An independent reference: RK4 at 1.25 s and 0.625 s on the same field, Richardson-extrapolated (error ~h^4, so
   R = y(0.625) + (y(0.625) - y(1.25))/15). DOP853 at three tolerances against R; the stand-in's errors at
   10, 5 and 2.5 s against R and the ratios.
2. Defects the bounds should see, on the stand-in at 10 s (each a deliberate mistake, not a measurement of any code):
   (a) the field evaluated at the time since the coast's start instead of the flight clock (t0 dropped);
   (b) physicalApsides' refinement evaluated at t0 instead of t0 + beforeTime;
   (c) the field cut to degree 2 (C20 alone);
   (d) the step 20 s in place of 10 s;
   (e) every RK4 stage turned at its step's start time (the stage times not advanced).

Run:  python3 coast_checks.py <probe_B.json> <wl checkout> > coast_checks.txt
"""
import importlib.util, json, math, sys, time
import numpy as np
import erfa
from scipy.integrate import solve_ivp

P = json.load(open(sys.argv[1]))
WL = sys.argv[2]
spec = importlib.util.spec_from_file_location('pf13', WL + '/tests/fixtures/astro/evidence/pf13_gravity_precheck.py')
pf13 = importlib.util.module_from_spec(spec); spec.loader.exec_module(pf13)
gm_s, R_s, Cs, Ss = pf13.read_gfc(WL + '/tests/fixtures/astro/gravity/EGM2008-to-20.gfc', 20)
GM, RF = float(gm_s), float(R_s)
Cn = {k: float(v) for k, v in Cs.items()}; Sn = {k: float(v) for k, v in Ss.items()}
C20 = {(n, m): (Cn[(n, m)] if (n, m) == (2, 0) else 0.0) for (n, m) in Cn}; S0 = {k: 0.0 for k in Sn}
C = P['coast']
JD0, T0, MU, RE = C['jd0'], C['t0'], C['MU_EARTH'], C['R_EARTH']
Y0 = np.array(C['r'] + C['v'], float)
DUR = 6050.0
MODE = {'tshift': 0.0, 'c': Cn, 's': Sn, 'frozen': False}

def gravity(t, r):
    th = erfa.gmst82(JD0, (t - MODE['tshift']) / 86400.0)
    c, s = math.cos(th), math.sin(th)
    rf = (c * r[0] + s * r[1], -s * r[0] + c * r[1], r[2])
    a = pf13.accel_cunningham(rf, GM, RF, MODE['c'], MODE['s'], 20)
    return np.array([c * a[0] - s * a[1], s * a[0] + c * a[1], a[2]])

def rk4(t, r, v, dt):
    fz = MODE['frozen']
    k1v = gravity(t, r); k1r = v
    r2 = r + k1r * (dt / 2); v2 = v + k1v * (dt / 2); k2v = gravity(t if fz else t + dt / 2, r2); k2r = v2
    r3 = r + k2r * (dt / 2); v3 = v + k2v * (dt / 2); k3v = gravity(t if fz else t + dt / 2, r3); k3r = v3
    r4 = r + k3r * dt; v4 = v + k3v * dt; k4v = gravity(t if fz else t + dt, r4); k4r = v4
    return (r + (k1r + 2 * k2r + 2 * k3r + k4r) * (dt / 6), v + (k1v + 2 * k2v + 2 * k3v + k4v) * (dt / 6))

def coast(dt, dur=DUR):
    r, v = Y0[:3].copy(), Y0[3:].copy(); time_ = 0.0
    while time_ < dur:
        h = min(dt, dur - time_); r, v = rk4(T0 + time_, r, v, h); time_ += h
    return np.concatenate([r, v])

def dop(t1, rtol, ar, av):
    rhs = lambda t, y: np.concatenate([y[3:], gravity(t, y[:3])])
    return solve_ivp(rhs, (T0, t1), Y0, method='DOP853', rtol=rtol, atol=np.array([ar] * 3 + [av] * 3)).y[:, -1]

# ---------------------------------------------------------------- 1. the independent reference
t = time.time()
y125, y0625 = coast(1.25), coast(0.625)
R = y0625 + (y0625 - y125) / 15
print('== 1. RK4 at 1.25 s and 0.625 s, Richardson-extrapolated, at t0 + 6,050 s (%.0f s)' % (time.time() - t))
print('   y(0.625) - y(1.25): |dr| %.3e m |dv| %.3e m/s, so the extrapolation removes about that over 15'
      % (np.linalg.norm((y0625 - y125)[:3]), np.linalg.norm((y0625 - y125)[3:])))
ref = coast_ref = json.load(open(sys.argv[1].replace('probe_B.json', 'coast_ref.json')))
D = {}
for name, tol in (('loose (1e-12)', (1e-12, 1e-6, 1e-9)), ('refs 4b (1e-13)', (1e-13, 1e-7, 1e-10)), ('tight (3e-14)', (3e-14, 1e-8, 1e-11))):
    D[name] = dop(T0 + DUR, *tol)
    d = D[name] - R
    print('   DOP853 %-16s minus R: |dr| %.3e m  |dv| %.3e m/s' % (name, np.linalg.norm(d[:3]), np.linalg.norm(d[3:])))
print('   (refs 4b end state in coast_ref.json minus this run\'s: %.1e m)' % np.linalg.norm(np.array(ref['ref_end'][:3]) - D['refs 4b (1e-13)'][:3]))
print()
print('== the stand-in RK4 against R and against DOP853 at refs 4b\'s tolerances')
E = {}
for dt in (20.0, 10.0, 5.0, 2.5):
    y = np.array(ref['rk4_%g' % dt])
    eR, eD = y - R, y - D['refs 4b (1e-13)']
    E[dt] = (np.linalg.norm(eR[:3]), np.linalg.norm(eR[3:]), np.linalg.norm(eD[:3]), np.linalg.norm(eD[3:]))
    print('   stepS %5.2f: against R |dr| %.4e m |dv| %.4e m/s;   against DOP853 (4b) |dr| %.4e m |dv| %.4e m/s' % (dt, *E[dt]))
for a, b in ((20.0, 10.0), (10.0, 5.0), (5.0, 2.5)):
    print('   ratio e(%g)/e(%g): against R position %.3f velocity %.3f;  against DOP853 (4b) position %.3f velocity %.3f'
          % (a, b, E[a][0] / E[b][0], E[a][1] / E[b][1], E[a][2] / E[b][2], E[a][3] / E[b][3]))

# ---------------------------------------------------------------- 2. defects
def radial_speed(r, v): return (r @ v) / np.linalg.norm(r)
def next_apsis(r, v, t0, kind, step, max_time, tol=1e-5):
    sign = 1 if kind == 'apoapsis' else -1
    rad = radial_speed(r, v); armed = sign * rad > 1e-7; time_ = 0.0
    while time_ < max_time:
        h = min(step, max_time - time_); ra, va = rk4(t0 + time_, r, v, h); arad = radial_speed(ra, va)
        if armed and sign * rad > 0 and sign * arad <= 0:
            lo, hi = 0.0, h
            while hi - lo > tol:
                mid = (lo + hi) / 2
                if sign * radial_speed(*rk4(t0 + time_, r, v, mid)) > 0: lo = mid
                else: hi = mid
            off = (lo + hi) / 2; rr_, vv_ = rk4(t0 + time_, r, v, off)
            return (time_ + off, np.linalg.norm(rr_))
        if sign * arad > 1e-7: armed = True
        r, v, rad, time_ = ra, va, arad, time_ + h
    return None
e0 = Y0[3:] @ Y0[3:] / 2 - MU / np.linalg.norm(Y0[:3]); PERIOD = 2 * math.pi * math.sqrt((-MU / (2 * e0)) ** 3 / MU)
def physical_apsides(step, refine_at_t0=False):
    r, v = Y0[:3].copy(), Y0[3:].copy()
    low = high = (np.linalg.norm(r), (r, v), 0.0, 0.0); time_ = 0.0
    while time_ < PERIOD:
        h = min(step, PERIOD - time_); ra, va = rk4(T0 + time_, r, v, h); rad = np.linalg.norm(ra)
        if rad < low[0]: low = (rad, (r, v), time_, time_ + h)
        if rad > high[0]: high = (rad, (r, v), time_, time_ + h)
        r, v, time_ = ra, va, time_ + h
    def refined(sample, kind):
        f = next_apsis(*sample[1], T0 + (0.0 if refine_at_t0 else sample[2]), kind, step, 2 * step)
        better = f is not None and (f[1] > sample[0] if kind == 'apoapsis' else f[1] < sample[0])
        return (f[1], sample[2] + f[0]) if better else (sample[0], sample[3])
    return refined(low, 'periapsis'), refined(high, 'apoapsis')
A = ref['apsides_ref']
print()
print('== 2. what the bounds see: deliberate mistakes in the stand-in at stepS 10 s, against the references')
def show(label, end, aps):
    e = end - np.array(ref['ref_end'])
    (rp, tp), (ra, ta) = aps
    print('   %-62s coast end |dr| %.3e m |dv| %.3e m/s; lowest %+.3e m at %+.1e s; highest %+.3e m at %+.1e s'
          % (label, np.linalg.norm(e[:3]), np.linalg.norm(e[3:]), rp - A['peri_r'], tp - A['peri_t'], ra - A['apo_r'], ta - A['apo_t']))
show('as specified', coast(10.0), physical_apsides(10.0))
MODE['tshift'] = T0
show('(a) the field turned at the time since the coast start', coast(10.0), physical_apsides(10.0))
MODE['tshift'] = 0.0
show('(b) the refinement turned at t0, not t0 + beforeTime', coast(10.0), physical_apsides(10.0, refine_at_t0=True))
MODE['c'], MODE['s'] = C20, S0
show('(c) the field cut to C20', coast(10.0), physical_apsides(10.0))
MODE['c'], MODE['s'] = Cn, Sn
show('(d) stepS 20 s', coast(20.0), physical_apsides(20.0))
MODE['frozen'] = True
show('(e) every stage turned at its step\'s start', coast(10.0), physical_apsides(10.0))
MODE['frozen'] = False
json.dump({'richardson_end': R.tolist(), 'errs_vs_R': {str(k): v for k, v in E.items()}}, open(sys.argv[1].replace('probe_B.json', 'coast_checks.json'), 'w'), indent=1)

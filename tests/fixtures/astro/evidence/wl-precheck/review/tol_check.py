"""W-L pre-check B, review: the apsis time error of the stand-in search against the bisection tolerance.

Checks the clause "a test that passes its own timeToleranceS takes that as the bound" (W-L-precheck-B.md section 3;
S20-WL Task 1, `astro-wl: the gates' measure`). The field, the RK4 stand-in and today's nextJ2Apsis search on the field
are coast_ref.py's own code, copied unchanged (its setup, rk4 and next_apsis); only the loop at the end is new. From
ariane64/gto/50's coast start (probe_B.json), nextApsis at stepS 10 s finds the periapsis and the apoapsis with
timeToleranceS 1e-5, 4e-6, 2e-6, 1e-6 and 1e-7 s; each time is compared with the DOP853 reference apsis times of
coast_ref.json (refs 4b's tolerances). Below about 2e-6 s the error stops shrinking with the tolerance: RK4's own root
shift at 10 s (about 1e-6 s at the periapsis) is a floor, so a bound equal to the tolerance fails a correct search.

Run (PF-13's field script and the EGM2008 file are read from a checkout <wl>):
  PYTHONDONTWRITEBYTECODE=1 python3 tol_check.py <probe_B.json> <wl> <coast_ref.json> > tol_check.txt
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

C = P['coast']
JD0, T0 = C['jd0'], C['t0']
MU, RE = C['MU_EARTH'], C['R_EARTH']
Y0 = np.array(C['r'] + C['v'], float)
DUR = 6050.0
NEV = [0]

def gravity(t, r):
    NEV[0] += 1
    th = erfa.gmst82(JD0, t / 86400.0)
    c, s = math.cos(th), math.sin(th)
    rf = (c * r[0] + s * r[1], -s * r[0] + c * r[1], r[2])
    a = pf13.accel_cunningham(rf, GM, RF, Cn, Sn, 20)
    return np.array([c * a[0] - s * a[1], s * a[0] + c * a[1], a[2]])

def rhs(t, y):
    return np.concatenate([y[3:], gravity(t, y[:3])])

TOLS = {'loose (1e-12)': (1e-12, 1e-6, 1e-9), 'refs 4b (1e-13)': (1e-13, 1e-7, 1e-10), 'tight (3e-14)': (3e-14, 1e-8, 1e-11)}
def dop(t1, tol, dense=False, events=None, t0=T0, y0=Y0):
    rtol, ar, av = tol
    return solve_ivp(rhs, (t0, t1), y0, method='DOP853', rtol=rtol, atol=np.array([ar] * 3 + [av] * 3),
                     dense_output=dense, events=events)

def rk4(t, r, v, dt):
    k1v = gravity(t, r); k1r = v
    r2 = r + k1r * (dt / 2); v2 = v + k1v * (dt / 2); k2v = gravity(t + dt / 2, r2); k2r = v2
    r3 = r + k2r * (dt / 2); v3 = v + k2v * (dt / 2); k3v = gravity(t + dt / 2, r3); k3r = v3
    r4 = r + k3r * dt; v4 = v + k3v * dt; k4v = gravity(t + dt, r4); k4r = v4
    return (r + (k1r + 2 * k2r + 2 * k3r + k4r) * (dt / 6), v + (k1v + 2 * k2v + 2 * k3v + k4v) * (dt / 6))

def radial_speed(r, v): return (r @ v) / np.linalg.norm(r)
def next_apsis(r, v, t0, kind, step=10.0, max_time=None, include_initial=False, tol=1e-5):
    e = v @ v / 2 - MU / np.linalg.norm(r)
    a = -MU / (2 * e) if e < 0 else math.inf
    per = 2 * math.pi * math.sqrt(a ** 3 / MU) if math.isfinite(a) else 28800
    dur = max_time if max_time is not None else min(172800, 1.5 * per)
    sign = 1 if kind == 'apoapsis' else -1
    rad = radial_speed(r, v)
    racc = (v @ v + r @ gravity(t0, r) - rad ** 2) / np.linalg.norm(r)
    if include_initial and abs(rad) < 1e-7 and sign * racc < -1e-9: return (0.0, np.linalg.norm(r))
    armed = sign * rad > 1e-7; time_ = 0.0
    while time_ < dur:
        h = min(step, dur - time_); ra, va = rk4(t0 + time_, r, v, h)
        if not np.linalg.norm(ra) > RE: return None
        arad = radial_speed(ra, va)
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


import json
A=json.load(open(sys.argv[3]))['apsides_ref']
r0,v0=Y0[:3],Y0[3:]
for tol in (1e-5, 4e-6, 2e-6, 1e-6, 1e-7):
    p=next_apsis(r0,v0,T0,'periapsis',step=10.0,tol=tol); a=next_apsis(r0,v0,T0,'apoapsis',step=10.0,tol=tol)
    print('timeToleranceS %.0e: periapsis time error %+.2e s, apoapsis %+.2e s; |err|/tol %.2f, %.2f' % (tol, p[0]-A['peri_t'], a[0]-A['apo_t'], abs(p[0]-A['peri_t'])/tol, abs(a[0]-A['apo_t'])/tol))

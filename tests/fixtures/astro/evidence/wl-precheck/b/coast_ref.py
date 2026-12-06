"""W-L pre-check B, bounds 2 and 3: the coast integration and the gates' measure, reference tools only.

Field: PF-13's Python field (tests/fixtures/astro/evidence/pf13_gravity_precheck.py, its accel_cunningham and
read_gfc, imported unchanged) on tests/fixtures/astro/gravity/EGM2008-to-20.gfc, degree and order 20, its own GM and
radius; turned by ERFA gmst82 with zero Earth orientation (UT1 = UTC, xp = yp = 0), as the plan's FlightEarth forms
it: theta(t) = gmst82(jd0, t/86400), r_fixed = R3(theta) r, a = R3(theta)^T accel(r_fixed). t is the flight clock.
State: ariane64/gto/50's coast start at c27b3754 (probe_B.json, written by probe_B.ts.txt).

Reference: SciPy 1.18.1 DOP853 at refs 4b's tolerances (rtol 1e-13, atol 1e-7 m and 1e-10 m/s), and at a looser and
a tighter pair for its own uncertainty. Apsides: solve_ivp events on r.v (dense output root), each checked by a
fresh integration that ends exactly at the event time.
Stand-in (NOT the implementation): RK4 written as src/physics/integrator.ts's rk4Step, full steps then one shorter
last one (orbit-prediction.ts:54-70), and today's physicalApsides / nextJ2Apsis search (orbit-prediction.ts:72-155)
with this field in place of J2.

Run:  python3 coast_ref.py <probe_B.json> <wl checkout> > coast_ref.txt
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

out = {}
print('== state: ariane64/gto/50 coast start at c27b3754, t0 = %.6f s, jd0 = %.1f; osculating %.3f x %.3f km, period %.4f s'
      % (T0, JD0, C['osculating']['periapsisAlt'] / 1e3, C['osculating']['apoapsisAlt'] / 1e3, C['osculating']['period']))

# ---- the field against the app's (probe_B.json fieldCheck: the app's fieldAcceleration through the same turn)
worst = 0.0
for f in P['fieldCheck']:
    a = gravity(f['t'], np.array(f['r'])); b = np.array(f['a'])
    worst = max(worst, np.linalg.norm(a - b) / np.linalg.norm(b))
    dth = erfa.gmst82(JD0, f['t'] / 86400.0) - f['theta']
print('field: this Python field against the app\'s fieldAcceleration + gmst1982 turn, 4 instants: worst relative %.2e; last angle difference %.1e rad' % (worst, dth))

# ---- bound 2: the reference at 6,050 s and its own uncertainty
ref = {}
for name, tol in TOLS.items():
    NEV[0] = 0; t = time.time()
    sol = dop(T0 + DUR, tol)
    ref[name] = sol.y[:, -1]
    print('DOP853 %-16s end at t0 + %.1f s: %d evaluations, %.1f s' % (name, DUR, NEV[0], time.time() - t))
R0 = ref['refs 4b (1e-13)']
for name in TOLS:
    d = ref[name] - R0
    print('   %-16s minus refs 4b: |dr| %.3e m  |dv| %.3e m/s' % (name, np.linalg.norm(d[:3]), np.linalg.norm(d[3:])))
unc_r = max(np.linalg.norm((ref[n] - R0)[:3]) for n in TOLS)
unc_v = max(np.linalg.norm((ref[n] - R0)[3:]) for n in TOLS)
out['ref_end'] = R0.tolist(); out['ref_unc'] = [unc_r, unc_v]

# ---- the stand-in RK4 (rk4Step's operation order) on the same field
def rk4(t, r, v, dt):
    k1v = gravity(t, r); k1r = v
    r2 = r + k1r * (dt / 2); v2 = v + k1v * (dt / 2); k2v = gravity(t + dt / 2, r2); k2r = v2
    r3 = r + k2r * (dt / 2); v3 = v + k2v * (dt / 2); k3v = gravity(t + dt / 2, r3); k3r = v3
    r4 = r + k3r * dt; v4 = v + k3v * dt; k4v = gravity(t + dt, r4); k4r = v4
    return (r + (k1r + 2 * k2r + 2 * k3r + k4r) * (dt / 6), v + (k1v + 2 * k2v + 2 * k3v + k4v) * (dt / 6))

def coast(dt, dur=DUR):
    r, v = Y0[:3].copy(), Y0[3:].copy(); time_ = 0.0
    while time_ < dur:
        h = min(dt, dur - time_)
        r, v = rk4(T0 + time_, r, v, h)
        time_ += h
    return np.concatenate([r, v])

print()
print('== bound 2: stand-in RK4 (Python) at t0 + 6,050 s against DOP853 (refs 4b tolerances); and the TS stand-in on the app\'s field')
errs = {}
for dt in (20.0, 10.0, 5.0, 2.5, 1.25):
    t = time.time(); y = coast(dt)
    e = y - R0; errs[dt] = (np.linalg.norm(e[:3]), np.linalg.norm(e[3:]))
    rr = R0[:3] / np.linalg.norm(R0[:3]); h = np.cross(R0[:3], R0[3:]); w = h / np.linalg.norm(h); s_ = np.cross(w, rr)
    line = 'stepS %5.2f: |dr| %.4e m  |dv| %.4e m/s  (radial %+.3e, along %+.3e, cross %+.3e m)' % (dt, *errs[dt], e[:3] @ rr, e[:3] @ s_, e[:3] @ w)
    key = 'coast_%g' % dt
    if key in P['standin']:
        ts = np.array(P['standin'][key]['r'] + P['standin'][key]['v'])
        line += '; TS stand-in minus Python stand-in |dr| %.1e m |dv| %.1e m/s' % (np.linalg.norm((ts - y)[:3]), np.linalg.norm((ts - y)[3:]))
    print(line + ' [%.1f s]' % (time.time() - t))
    out['rk4_%g' % dt] = y.tolist()
for a, b in ((20.0, 10.0), (10.0, 5.0), (5.0, 2.5), (2.5, 1.25)):
    print('   ratio e(%g)/e(%g): position %.3f, velocity %.3f' % (a, b, errs[a][0] / errs[b][0], errs[a][1] / errs[b][1]))
print('   reference uncertainty (largest tolerance change): |dr| %.1e m, |dv| %.1e m/s; at 1.25 s the RK4 error is %.1e m, %.1e m/s'
      % (unc_r, unc_v, *errs[1.25]))
out['rk4_errs'] = {str(k): v for k, v in errs.items()}

# ---- bound 3: the reference apsides over one osculating period
r0, v0 = Y0[:3], Y0[3:]
energy = v0 @ v0 / 2 - MU / np.linalg.norm(r0)
PERIOD = 2 * math.pi * math.sqrt((-MU / (2 * energy)) ** 3 / MU)
print()
print('== bound 3: one osculating period (MU_EARTH, as physicalApsides forms it): %.6f s' % PERIOD)
def ev_peri(t, y): return y[:3] @ y[3:]
ev_peri.direction = 1          # r.v from - to +: a periapsis
def ev_apo(t, y): return y[:3] @ y[3:]
ev_apo.direction = -1
aps = {}
for name, tol in TOLS.items():
    sol = dop(T0 + PERIOD, tol, dense=True, events=[ev_peri, ev_apo])
    tp, ta = sol.t_events[0], sol.t_events[1]
    # the endpoints
    rend = np.linalg.norm(sol.y[:3, -1]); rbeg = np.linalg.norm(Y0[:3])
    res = {'peri_t': list(tp - T0), 'apo_t': list(ta - T0), 'peri_r_dense': [np.linalg.norm(sol.sol(t)[:3]) for t in tp],
           'apo_r_dense': [np.linalg.norm(sol.sol(t)[:3]) for t in ta], 'r_begin': rbeg, 'r_end': rend}
    # fresh integrations ending exactly at the event times
    res['peri_r_fresh'] = [np.linalg.norm(dop(t, tol).y[:3, -1]) for t in tp]
    res['apo_r_fresh'] = [np.linalg.norm(dop(t, tol).y[:3, -1]) for t in ta]
    # dense output sampled at 0.01 s around each event: the extreme radius sampled (not at the root)
    res['peri_r_scan'] = [min(np.linalg.norm(sol.sol(t + d)[:3]) for d in np.linspace(-0.5, 0.5, 101)) for t in tp]
    res['apo_r_scan'] = [max(np.linalg.norm(sol.sol(t + d)[:3]) for d in np.linspace(-0.5, 0.5, 101)) for t in ta]
    aps[name] = res
    print('DOP853 %-16s periapsis at t0 + %s s, r %s (fresh %s); apoapsis at t0 + %s s, r %s (fresh %s); r(0) %.6f, r(P) %.6f'
          % (name, ['%.7f' % x for x in res['peri_t']], ['%.6f' % x for x in res['peri_r_dense']], ['%.6f' % x for x in res['peri_r_fresh']],
             ['%.7f' % x for x in res['apo_t']], ['%.6f' % x for x in res['apo_r_dense']], ['%.6f' % x for x in res['apo_r_fresh']], rbeg, rend))
A0 = aps['refs 4b (1e-13)']
assert len(A0['peri_t']) == 1 and len(A0['apo_t']) == 1
ref_tp, ref_ta = A0['peri_t'][0], A0['apo_t'][0]
ref_rp, ref_ra = A0['peri_r_fresh'][0], A0['apo_r_fresh'][0]
u_tp = max(abs(aps[n]['peri_t'][0] - ref_tp) for n in TOLS); u_ta = max(abs(aps[n]['apo_t'][0] - ref_ta) for n in TOLS)
u_rp = max(max(abs(aps[n]['peri_r_fresh'][0] - ref_rp), abs(aps[n]['peri_r_dense'][0] - ref_rp)) for n in TOLS)
u_ra = max(max(abs(aps[n]['apo_r_fresh'][0] - ref_ra), abs(aps[n]['apo_r_dense'][0] - ref_ra)) for n in TOLS)
print('reference: lowest radius %.6f m (alt %.3f m above R_EARTH) at t0 + %.7f s; highest %.6f m (alt %.3f m) at t0 + %.7f s'
      % (ref_rp, ref_rp - RE, ref_tp, ref_ra, ref_ra - RE, ref_ta))
print('   its uncertainty (three tolerances, dense against fresh): radius %.1e m (low), %.1e m (high); time %.1e s (low), %.1e s (high)'
      % (u_rp, u_ra, u_tp, u_ta))
print('   endpoints: r(0) - lowest = %.1f m, r(P) - lowest = %.1f m; the dense scan at 0.01 s finds the lowest %.1e m above the root\'s radius'
      % (A0['r_begin'] - ref_rp, A0['r_end'] - ref_rp, A0['peri_r_scan'][0] - ref_rp))
out['apsides_ref'] = {'peri_t': ref_tp, 'apo_t': ref_ta, 'peri_r': ref_rp, 'apo_r': ref_ra, 'unc': [u_rp, u_ra, u_tp, u_ta], 'period': PERIOD}

# ---- the stand-in of today's search, Python, on the field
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

def physical_apsides(step):
    r, v = Y0[:3].copy(), Y0[3:].copy()
    low = high = (np.linalg.norm(r), (r, v), 0.0, 0.0)
    time_ = 0.0
    while time_ < PERIOD:
        h = min(step, PERIOD - time_); ra, va = rk4(T0 + time_, r, v, h); rad = np.linalg.norm(ra)
        if rad < low[0]: low = (rad, (r, v), time_, time_ + h)
        if rad > high[0]: high = (rad, (r, v), time_, time_ + h)
        r, v, time_ = ra, va, time_ + h
    def refined(sample, kind):
        f = next_apsis(*sample[1], T0 + sample[2], kind, step=step, max_time=2 * step, include_initial=True)
        better = f is not None and (f[1] > sample[0] if kind == 'apoapsis' else f[1] < sample[0])
        return (f[1], sample[2] + f[0]) if better else (sample[0], sample[3])
    return refined(low, 'periapsis'), refined(high, 'apoapsis')

print()
print('== bound 3: stand-in of today\'s search on the field (Python; the TS stand-in on the app\'s field beside it)')
for step in (10.0, 5.0, 2.5):
    (rp, tp), (ra, ta) = physical_apsides(step)
    ts = P['standin'].get('apsides_%g' % step)
    np_ = next_apsis(Y0[:3], Y0[3:], T0, 'periapsis', step=step); na = next_apsis(Y0[:3], Y0[3:], T0, 'apoapsis', step=step)
    print('stepS %4.1f physicalApsides: lowest %+.3e m, at %+.2e s; highest %+.3e m, at %+.2e s   (against the reference)' % (step, rp - ref_rp, tp - ref_tp, ra - ref_ra, ta - ref_ta))
    if ts:
        print('            TS stand-in:      lowest %+.3e m, at %+.2e s; highest %+.3e m, at %+.2e s'
              % (ts['periapsisRadius'] - ref_rp, ts['periapsisTimeS'] - ref_tp, ts['apoapsisRadius'] - ref_ra, ts['apoapsisTimeS'] - ref_ta))
    print('            nextApsis:        periapsis at %+.2e s (r %+.3e m); apoapsis at %+.2e s (r %+.3e m)' % (np_[0] - ref_tp, np_[1] - ref_rp, na[0] - ref_ta, na[1] - ref_ra))
    tn = P['standin'].get('next_%g' % step)
    if tn:
        print('            TS nextApsis:     periapsis at %+.2e s; apoapsis at %+.2e s' % (tn['periapsis']['timeS'] - ref_tp, tn['apoapsis']['timeS'] - ref_ta))
    out['standin_apsides_%g' % step] = [rp, tp, ra, ta, np_[0], np_[1], na[0], na[1]]

# what the radius error is made of at 10 s: the RK4 trajectory's own radius error at the apsis time (no search)
for step in (10.0,):
    for label, tt, rref in (('lowest', ref_tp, ref_rp), ('highest', ref_ta, ref_ra)):
        y = coast(step, tt)
        print('the RK4 trajectory at stepS %g ended exactly at the reference %s time: |r| - reference %+.3e m; r.v/|r| %.2e m/s'
              % (step, label, np.linalg.norm(y[:3]) - rref, radial_speed(y[:3], y[3:])))
json.dump(out, open(sys.argv[1].replace('probe_B.json', 'coast_ref.json'), 'w'), indent=1)

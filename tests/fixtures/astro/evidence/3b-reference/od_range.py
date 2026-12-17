"""OE-8: the reference tool's Range and RangeRate measurements, tried with its batch least-squares estimator, alone
and with azimuth and elevation. station (PF-16), level D, one site (13.7 N, 100.5 E, 10 m), as p3-precheck's od.py.

    python od_range.py models    what the reference's measurements are: which corrections are on, one-way against
                                 two-way, and each against the plain geometry at the instant of reception
    python od_range.py fits      the estimator on each kind alone and together, one pass and one day, no noise
    python od_range.py noise     the same day with seeded noise, thirty draws: the error over the formal sigma
    python od_range.py mismatch  observations made by the plain geometry, fitted by the reference's own models
Seed 20261216."""
import time
from ref import *
from org.orekit.estimation.leastsquares import BatchLSEstimator
from org.orekit.estimation.measurements import Range, RangeRate, AngularAzEl, ObservableSatellite, GroundStation
from org.orekit.propagation.conversion import NumericalPropagatorBuilder, DormandPrince853IntegratorBuilder
from org.orekit.bodies import GeodeticPoint
from org.orekit.frames import TopocentricFrame
from org.hipparchus.optim.nonlinear.vector.leastsquares import GaussNewtonOptimizer, LevenbergMarquardtOptimizer
from org.hipparchus.linear import QRDecomposer

C_LIGHT = 299792458.0
SEED = 20261216
SIG_RANGE, SIG_RATE, SIG_ANGLE = 10.0, 0.1, 1e-4        # m, m/s, rad: the sigmas given to the estimator
name, a, e, inc, raan, argp, nu, days = ORBITS[0]
o = orbit(a, e, inc, raan, argp, nu)
forces = dict(levels(name))['D']
truth0 = np.array(pv6(SpacecraftState(o)))
sat = ObservableSatellite(0)
topo = TopocentricFrame(earth, GeodeticPoint(math.radians(13.7), math.radians(100.5), 10.0), 'site')
site = GroundStation(topo)
for g in ('PrimeMeridianOffset', 'PrimeMeridianDrift', 'PolarOffsetX', 'PolarDriftX', 'PolarOffsetY', 'PolarDriftY'):
    getattr(site, f'get{g}Driver')().setReferenceDate(t0)


def truth(span, step):
    p = propagator(o, forces, 1e-9); out = []
    for k in range(int(span / step) + 1):
        s = p.propagate(t0.shiftedBy(k * step)); out.append((k * step, s))
    return out


def elevation(s): return topo.getElevation(s.getPosition(gcrf), gcrf, s.getDate())


def passes(states, mask_deg=5.0):
    """The states above the mask, grouped into passes."""
    out, cur = [], []
    for t, s in states:
        if elevation(s) > math.radians(mask_deg): cur.append((t, s))
        elif cur: out.append(cur); cur = []
    if cur: out.append(cur)
    return out


def v3(x): return np.array([float(x.getX()), float(x.getY()), float(x.getZ())])


def geometry(s):
    """The plain geometry at the instant: range, range rate, azimuth, elevation, with the satellite and the site both
    taken at the state's own date (no time of flight, no atmosphere)."""
    d = s.getDate(); pv = s.getPVCoordinates(gcrf); st = topo.getPVCoordinates(d, gcrf)
    dr, dv = v3(pv.getPosition()) - v3(st.getPosition()), v3(pv.getVelocity()) - v3(st.getVelocity())
    rho = np.linalg.norm(dr)
    return rho, dr @ dv / rho, topo.getAzimuth(pv.getPosition(), gcrf, d), topo.getElevation(pv.getPosition(), gcrf, d)


def with_flight_time(s):
    """Written here, for a check of what the reference does: the satellite at the instant the signal left it, the site
    at the instant of reception. One-way range, and the range rate along that line."""
    d = s.getDate(); st = topo.getPVCoordinates(d, gcrf); rs, vs = v3(st.getPosition()), v3(st.getVelocity()); tau = 0.0
    for _ in range(6):
        pv = s.shiftedBy(-tau).getPVCoordinates(gcrf); dr = v3(pv.getPosition()) - rs; tau = np.linalg.norm(dr) / C_LIGHT
    rho = np.linalg.norm(dr)
    return rho, dr @ (v3(pv.getVelocity()) - vs) / rho


def value(m, s): return [float(x) for x in m.estimateWithoutDerivatives([s]).getEstimatedValue()]


def make(kind, s, obs=None, two_way=True):
    """A measurement of one kind at the state's date; its observed value is the reference's own model unless given."""
    d = s.getDate()
    if kind == 'range':
        m = lambda v: Range(site, two_way, d, float(v[0]), SIG_RANGE, 1.0, sat)
    elif kind == 'rate':
        m = lambda v: RangeRate(site, d, float(v[0]), SIG_RATE, 1.0, two_way, sat)
    else:
        m = lambda v: AngularAzEl(site, d, [float(v[0]), float(v[1])], [SIG_ANGLE, SIG_ANGLE], [1.0, 1.0], sat)
    if obs is None: obs = value(m([0.0, 0.0]), s)
    return m(obs)


def cart_at(y, date):
    return CartesianOrbit(PVCoordinates(Vector3D(float(y[0]), float(y[1]), float(y[2])), Vector3D(float(y[3]), float(y[4]), float(y[5]))), gcrf, date, GM)


def estimate(measurements, guess, date=None, max_iter=25, lm=False):
    """The state is fitted at `date` (the epoch t0 unless given)."""
    b = NumericalPropagatorBuilder(cart_at(guess, date or t0), DormandPrince853IntegratorBuilder(1e-3, 300.0, 1e-6), PositionAngleType.TRUE, 1.0)
    b.setMass(MASS)
    for f in forces: b.addForceModel(f)
    est = BatchLSEstimator(LevenbergMarquardtOptimizer() if lm else GaussNewtonOptimizer(QRDecomposer(1e-11), False), [b])
    for m in measurements: est.addMeasurement(m)
    est.setParametersConvergenceThreshold(1e-4); est.setMaxIterations(4 * max_iter if lm else max_iter); est.setMaxEvaluations(8 * max_iter if lm else 2 * max_iter)
    out = est.estimate()
    y = np.array(pv6(out[0].getInitialState()))
    cov = np.array(mat(est.getPhysicalCovariances(1e-14)))
    res = {}
    for em in est.getLastEstimations().values():
        key = str(em.getObservedMeasurement().getClass().getSimpleName())
        ev = np.array([float(x) for x in em.getEstimatedValue()]); ob = np.array([float(x) for x in em.getObservedValue()])
        res.setdefault(key, []).append(ev - ob)
    return y, cov, est.getIterationsCount(), {k: np.sqrt((np.array(v) ** 2).mean()) for k, v in res.items()}


def report(label, measurements, guess, date=None, true_state=None, lm=False):
    w = time.time(); true_state = truth0 if true_state is None else true_state
    try:
        y, cov, it, rms = estimate(measurements, guess, date, lm=lm)
    except Exception as ex:
        print(f'{label}: {len(measurements)} measurements; no answer: {str(ex).splitlines()[0][:160]}', flush=True); return None
    d = y - true_state; sig = np.sqrt(np.diag(cov)); corr = cov / np.outer(sig, sig)
    # in radial, along-track and cross-track axes of the fitted state
    A = rtn_axes(y); srtn = np.sqrt(np.diag(A @ cov[:3, :3] @ A.T))
    print(f'{label}: {len(measurements)} measurements, {it} iterations, {time.time() - w:.0f} s; off the truth {np.linalg.norm(d[:3]):.2e} m, {np.linalg.norm(d[3:]):.2e} m/s; '
          f'formal sigma {np.linalg.norm(sig[:3]):.3e} m ({srtn[0]:.2e} radial, {srtn[1]:.2e} along-track, {srtn[2]:.2e} cross-track), {np.linalg.norm(sig[3:]):.3e} m/s; '
          f'condition number of the correlation matrix {np.linalg.cond(corr):.1e}; residual RMS ' + ', '.join(f'{k} {v:.2e}' for k, v in rms.items()), flush=True)
    return y, cov


KINDS = {'range': ['range'], 'range rate': ['rate'], 'range and range rate': ['range', 'rate'], 'azimuth and elevation': ['azel'],
         'range with azimuth and elevation': ['range', 'azel'], 'all three': ['range', 'rate', 'azel']}
OFF_1KM = np.array([600.0, -600.0, 500.0, 0.6, 0.6, -0.5])


def mode_models():
    r = Range(site, True, t0, 0.0, SIG_RANGE, 1.0, sat); rr = RangeRate(site, t0, 0.0, SIG_RATE, 1.0, True, sat)
    az = AngularAzEl(site, t0, [0.0, 0.0], [SIG_ANGLE, SIG_ANGLE], [1.0, 1.0], sat)
    print('as constructed, with nothing added: modifiers on Range', r.getModifiers().size(), ', RangeRate', rr.getModifiers().size(), ', AngularAzEl', az.getModifiers().size())
    print('parameter drivers of a Range and how many are selected for estimation:', [str(d.getName()) for d in r.getParametersDrivers()], sum(1 for d in r.getParametersDrivers() if d.isSelected()))
    print('values of those drivers:', [float(d.getValue()) for d in r.getParametersDrivers()])
    ps = passes(truth(86400.0, 10.0))
    print(f'passes above 5 degrees in 24 h: {len(ps)}; their lengths in s and highest elevations in degrees:', [(int(p[-1][0] - p[0][0]), round(max(math.degrees(elevation(s)) for t, s in p), 1)) for p in ps])
    high = max(ps, key=lambda p: max(elevation(s) for t, s in p))
    print('the highest pass, every 30 s. Columns: s from the epoch | elevation deg | geometric range km | reference one-way less geometric, m | reference two-way less one-way, m | '
          'one-way less the flight-time form written here, m | geometric range rate m/s | reference one-way rate less geometric, m/s | two-way rate less one-way, m/s | '
          'one-way rate less the flight-time form, m/s | reference azimuth, elevation less geometric, arc seconds')
    worst = np.zeros(8)
    for p in ps:
        for t, s in p:
            g = geometry(s); lt = with_flight_time(s)
            r1 = value(make('range', s, [0.0], False), s)[0]; r2 = value(make('range', s, [0.0], True), s)[0]
            d1 = value(make('rate', s, [0.0], False), s)[0]; d2 = value(make('rate', s, [0.0], True), s)[0]
            ae = value(make('azel', s, [0.0, 0.0]), s)
            daz = (ae[0] - g[2] + math.pi) % (2 * math.pi) - math.pi
            row = np.array([r1 - g[0], r2 - r1, r1 - lt[0], d1 - g[1], d2 - d1, d1 - lt[1], math.degrees(daz) * 3600 * math.cos(g[3]), math.degrees(ae[1] - g[3]) * 3600])
            worst = np.maximum(worst, np.abs(row))
            if p is high and int(t) % 30 == 0:
                print(f'{int(t):6d} | {math.degrees(g[3]):5.1f} | {g[0] / 1000:8.2f} | {row[0]:+8.3f} | {row[1]:+.2e} | {row[2]:+.1e} | {g[1]:+9.2f} | {row[3]:+.4f} | {row[4]:+.2e} | {row[5]:+.1e} | {row[6]:+.2f} {row[7]:+.2f}')
    print('the largest over every pass of the day (every 10 s): one-way range less geometric %.2f m; two-way less one-way %.1e m; one-way less the flight-time form %.1e m; '
          'one-way rate less geometric %.4f m/s; two-way rate less one-way %.1e m/s; one-way rate less the flight-time form %.1e m/s; azimuth (on the sky) %.2f, elevation %.2f arc seconds' % tuple(worst))
    # the troposphere and the refraction the reference can add, for their size
    try:
        from org.orekit.models.earth.troposphere import ModifiedSaastamoinenModel
        from org.orekit.estimation.measurements.modifiers import RangeTroposphericDelayModifier, RangeRateTroposphericDelayModifier
        model = ModifiedSaastamoinenModel.getStandardModel()
        print('with the reference\'s RangeTroposphericDelayModifier and RangeRateTroposphericDelayModifier (ModifiedSaastamoinenModel, its standard atmosphere), the highest pass:')
        for t, s in high:
            if int(t) % 60: continue
            m = make('range', s, [0.0], True); b0 = value(m, s)[0]; m.addModifier(RangeTroposphericDelayModifier(model)); b1 = value(m, s)[0]
            q = make('rate', s, [0.0], True); c0 = value(q, s)[0]; q.addModifier(RangeRateTroposphericDelayModifier(model, True)); c1 = value(q, s)[0]
            print(f'   elevation {math.degrees(elevation(s)):5.1f} deg: range {b1 - b0:+.3f} m, range rate {c1 - c0:+.5f} m/s')
    except Exception as ex:
        print('troposphere modifiers:', type(ex).__name__, str(ex)[:300])
    try:
        from org.orekit.models.earth import ITURP834AtmosphericRefraction
        from org.orekit.estimation.measurements.modifiers import AngularRadioRefractionModifier
        refr = ITURP834AtmosphericRefraction(10.0)
        print('with the reference\'s AngularRadioRefractionModifier (ITURP834AtmosphericRefraction at a height of 10 m), the highest pass:')
        for t, s in high:
            if int(t) % 60: continue
            m = make('azel', s, [0.0, 0.0]); b0 = value(m, s); m.addModifier(AngularRadioRefractionModifier(refr)); b1 = value(m, s)
            print(f'   elevation {math.degrees(elevation(s)):5.1f} deg: elevation {math.degrees(b1[1] - b0[1]) * 3600:+.1f} arc seconds')
    except Exception as ex:
        print('refraction modifier:', type(ex).__name__, str(ex)[:300])


def measurements(states, kinds, two_way=True, rng=None, geometric=False):
    out = []
    for t, s in states:
        for k in kinds:
            if geometric:
                g = geometry(s); obs = {'range': [g[0]], 'rate': [g[1]], 'azel': [g[2], g[3]]}[k]
            else:
                obs = value(make(k, s, [0.0, 0.0], two_way), s)
            if rng is not None:
                obs = [x + rng.normal(0, {'range': SIG_RANGE, 'rate': SIG_RATE, 'azel': SIG_ANGLE}[k]) for x in obs]
            out.append(make(k, s, obs, two_way))
    return out


def fit_cases():
    """(group, label, kinds, which states, two-way). The one pass is fitted at its own first instant; the others at the epoch."""
    out = []
    for group in ('one pass', 'two passes', 'one day'):
        for label, kinds in KINDS.items(): out.append((group, label, kinds, True))
    out.append(('one day', 'range and range rate, one-way', ['range', 'rate'], False))
    for label in ('range', 'range rate', 'range and range rate'): out.append(('one pass, Levenberg-Marquardt', label, KINDS[label], True))
    return out


def mode_fits():
    """python od_range.py fits [k]: every case, or case k alone (a case that does not end can then be stopped from outside)."""
    day = passes(truth(86400.0, 10.0)); one = max(day, key=lambda p: max(elevation(s) for t, s in p)); allday = [x for p in day for x in p]
    cases = fit_cases(); pick = [int(sys.argv[2])] if len(sys.argv) > 2 else range(len(cases))
    for k in pick:
        group, label, kinds, tw = cases[k]
        if k == 0 or len(sys.argv) <= 2 and cases[k - 1][0] != group or len(sys.argv) > 2 and k in (0, 6, 12, 19):
            if k == 0: print(f'sigmas given: range {SIG_RANGE} m, range rate {SIG_RATE} m/s, angles {SIG_ANGLE} rad; observations every 10 s above 5 degrees; two-way range and range rate unless said; no noise')
            print({'one pass': f'--- one pass (the day\'s highest, {int(one[0][0])} to {int(one[-1][0])} s from the epoch, {len(one)} instants); the state fitted at the pass\'s first instant, started 100 m and 0.1 m/s off',
                   'one pass, Levenberg-Marquardt': '--- the same pass by the Levenberg-Marquardt optimizer in place of Gauss-Newton (up to 100 iterations)',
                   'two passes': f'--- the first two passes of the day ({int(day[0][0][0])} to {int(day[1][-1][0])} s, {len(day[0]) + len(day[1])} instants); the state fitted at the epoch, started 1 km and 1 m/s off',
                   'one day': f'--- every pass of 24 h ({len(day)} passes, {len(allday)} instants); the state fitted at the epoch, started 1 km and 1 m/s off'}[group])
        if group.startswith('one pass'):
            s0 = one[0][1]; y0 = np.array(pv6(s0))
            report(label, measurements(one, kinds, tw), y0 + OFF_1KM / 10, s0.getDate(), y0, lm=group.endswith('Marquardt'))
        else:
            report(label, measurements(day[0] + day[1] if group == 'two passes' else allday, kinds, tw), truth0 + OFF_1KM)


def mode_noise(draws=30):
    day = passes(truth(86400.0, 10.0)); allday = [x for p in day for x in p]
    print(f'every pass of 24 h, seeded noise at the sigmas given (range {SIG_RANGE} m, range rate {SIG_RATE} m/s, angles {SIG_ANGLE} rad), {draws} draws a case, started 1 km and 1 m/s off')
    for label in ('range', 'range rate', 'range and range rate', 'all three'):
        rng = np.random.default_rng(SEED); z = []; rmss = []; m2 = []
        for k in range(draws):
            y, cov, it, rms = estimate(measurements(allday, KINDS[label], rng=rng), truth0 + OFF_1KM)
            z.append((y - truth0) / np.sqrt(np.diag(cov))); rmss.append(rms); m2.append((y - truth0) @ np.linalg.solve(cov, y - truth0))
            if k == 0: first = (np.linalg.norm((y - truth0)[:3]), np.linalg.norm(np.sqrt(np.diag(cov))[:3]), it)
        z = np.array(z)
        print(f'{label}: first draw off the truth {first[0]:.3f} m with a formal sigma of {first[1]:.3f} m in {first[2]} iterations; the error over the formal sigma, {draws} draws by 6 components: '
              f'RMS {np.sqrt((z ** 2).mean()):.2f}, largest {np.abs(z).max():.2f}; the error against the whole formal covariance, d^T C^-1 d over 6, mean over the draws {np.mean(m2) / 6:.2f} '
              f'(a correct estimator gives 1, with a spread of {np.sqrt(2 / (6 * draws)):.2f} at this count); residual RMS, mean over the draws: '
              + ', '.join(f'{k} {np.mean([r[k] for r in rmss]):.3e}' for k in rmss[0]), flush=True)


def mode_mismatch():
    day = passes(truth(86400.0, 10.0)); allday = [x for p in day for x in p]
    print('observations made by the plain geometry at the instant of reception (no time of flight), fitted by the reference\'s models (time of flight on), every pass of 24 h, no noise:')
    for label, kinds, tw in (('range and range rate, two-way', ['range', 'rate'], True), ('range and range rate, one-way', ['range', 'rate'], False), ('azimuth and elevation', ['azel'], True), ('all three, two-way', ['range', 'rate', 'azel'], True)):
        report(label, measurements(allday, kinds, two_way=tw, geometric=True), truth0 + OFF_1KM)


{'models': mode_models, 'fits': mode_fits, 'noise': mode_noise, 'mismatch': mode_mismatch}[sys.argv[1]]()

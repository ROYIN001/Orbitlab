"""OE-9: the node's rate and the nodal period of the pre-check's orbits by the reference tool, measured without any
conversion to mean elements: the reference's numerical propagator flies each orbit's first state, and the rate of the
node and the nodal period are read from the upward crossings of the true equator themselves.

    python oe9_reference.py eop     the reference's Earth orientation for the runs' dates, to $P3_OUT/oe9-eop.json
    python oe9_reference.py run     after node/oe9_cases.mjs: every case of $P3_OUT/oe9-cases.json

The equator is the true equator of the run's middle instant, held fixed (the reference's TEME frame of that instant,
frozen), as the pre-check's own runs take it; the same figures in GCRF and in the true equator of each instant are
printed beside them. The field is PF-16's (EGM2008 to degree 20, its GM), zonals only or whole; no Sun, Moon,
radiation or drag. States every 10 s; a crossing is found by a cubic through the two states that bracket it."""
import json
import time
from ref import *

TAU = 2 * math.pi
D = 180 / math.pi
SUN_APP = TAU / (365.2422 * 86400)          # the app's rate of the Sun (src/physics)
EARTH_APP = 7.2921159e-5                    # the app's rate of the Earth's turn, as the pre-check's repeat.mjs uses it
STEP = 10.0
teme = FramesFactory.getTEME()
provZ = GravityFieldFactory.getNormalizedProvider(20, 0)
EPOCH = AbsoluteDate(2025, 1, 1, 0, 0, 0.0, utc)


def rot(frame_from, frame_to, date):
    m = frame_from.getStaticTransformTo(frame_to, date).getRotation().getMatrix()
    return np.array([[float(m[i][j]) for j in range(3)] for i in range(3)])


def mode_eop():
    h = FramesFactory.getEOPHistory(IERSConventions.IERS_2010, True)
    print('the reference\'s Earth orientation history ends', h.getEndDate().toString())
    out = []
    for k in range(0, 33):
        d = EPOCH.shiftedBy(k * 86400.0); pc = h.getPoleCorrection(d)
        out.append(dict(dut1=float(h.getUT1MinusUTC(d)), xp=float(pc.getXp()), yp=float(pc.getYp())))
    (OUT / 'oe9-eop.json').write_text(json.dumps(out))
    print('UT1 - UTC, s, and the pole, arc seconds, at the epoch and 30 days on:', out[0]['dut1'], out[0]['xp'] * 206264.806, out[0]['yp'] * 206264.806, '|', out[30]['dut1'], out[30]['xp'] * 206264.806, out[30]['yp'] * 206264.806)


def fit(xs, ys):
    xs, ys = np.asarray(xs, float), np.asarray(ys, float); mx, my = xs.mean(), ys.mean()
    return ((xs - mx) * (ys - my)).sum() / ((xs - mx) ** 2).sum()


def raan_of(y):
    hx, hy = y[1] * y[5] - y[2] * y[4], y[2] * y[3] - y[0] * y[5]
    return math.atan2(hx, -hy)


def hermite_root(t0_, t1_, z0, z1, v0, v1):
    """The instant between two states at which z is zero, by the cubic that has their z and dz/dt."""
    h = t1_ - t0_; lo, hi = 0.0, 1.0
    f = lambda u: (2 * u ** 3 - 3 * u ** 2 + 1) * z0 + (u ** 3 - 2 * u ** 2 + u) * h * v0 + (-2 * u ** 3 + 3 * u ** 2) * z1 + (u ** 3 - u ** 2) * h * v1
    for _ in range(60):
        mid = (lo + hi) / 2
        if (f(mid) > 0) == (z1 > 0): hi = mid
        else: lo = mid
    return (lo + hi) / 2


def hermite(u, h, p0, p1, d0, d1):
    return (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * h * d0 + (-2 * u ** 3 + 3 * u ** 2) * p1 + (u ** 3 - u ** 2) * h * d1


def crossings(ts, Y):
    """Upward crossings of the plane z = 0 of the frame the states Y are in: the instant and the right ascension there."""
    out = []
    for k in range(len(ts) - 1):
        if Y[k, 2] < 0 <= Y[k + 1, 2]:
            h = ts[k + 1] - ts[k]; u = hermite_root(ts[k], ts[k + 1], Y[k, 2], Y[k + 1, 2], Y[k, 5], Y[k + 1, 5])
            x = hermite(u, h, Y[k, 0], Y[k + 1, 0], Y[k, 3], Y[k + 1, 3]); y = hermite(u, h, Y[k, 1], Y[k + 1, 1], Y[k, 4], Y[k + 1, 4])
            out.append((ts[k] + u * h, math.atan2(y, x)))
    return out


def unwrap(a): return np.unwrap(np.asarray(a, float))


def node_and_period(ts, Y):
    c = crossings(ts, Y); tc = np.array([x[0] for x in c]); om = unwrap([x[1] for x in c]); k = np.arange(len(c))
    return dict(n=len(c), node_fit=fit(tc, om), node_ends=(om[-1] - om[0]) / (tc[-1] - tc[0]), period_fit=fit(k, tc), period_ends=(tc[-1] - tc[0]) / (len(c) - 1), tc=tc, om=om)


def mean_by_theories(y_frozen, frozen, date):
    """The mean semi-major axis and inclination the reference's own theories give for the first state."""
    out = {}
    o = CartesianOrbit(PVCoordinates(Vector3D(*[float(x) for x in y_frozen[:3]]), Vector3D(*[float(x) for x in y_frozen[3:]])), frozen, date, GM)
    try:
        from org.orekit.propagation.conversion.osc2mean import FixedPointConverter, BrouwerLyddaneTheory, EcksteinHechlerTheory, DSSTTheory
        unn = GravityFieldFactory.getUnnormalizedProvider(provZ)
        from org.orekit.propagation.analytical import BrouwerLyddanePropagator
        for label, make in (('Brouwer-Lyddane (J2 to J5)', lambda: BrouwerLyddaneTheory(GravityFieldFactory.getUnnormalizedProvider(5, 0), BrouwerLyddanePropagator.M2)),
                            ('Eckstein-Hechler (J2 to J6)', lambda: EcksteinHechlerTheory(GravityFieldFactory.getUnnormalizedProvider(6, 0)))):
            try:
                m = KeplerianOrbit(FixedPointConverter(make()).convertToMean(o))
                out[label] = (float(m.getA()), math.degrees(float(m.getI())))
            except Exception as ex:
                out[label] = str(ex).splitlines()[0][:120]
        try:
            from org.orekit.propagation.semianalytical.dsst.forces import DSSTZonal
            from java.util import ArrayList
            fm = ArrayList(); fm.add(DSSTZonal(GravityFieldFactory.getUnnormalizedProvider(20, 0)))
            m = KeplerianOrbit(FixedPointConverter(DSSTTheory(fm)).convertToMean(o))
            out['DSST (zonals to J20)'] = (float(m.getA()), math.degrees(float(m.getI())))
        except Exception as ex:
            out['DSST (zonals to J20)'] = str(ex).splitlines()[0][:120]
    except Exception as ex:
        out['theories'] = str(ex).splitlines()[0][:160]
    return out


def mode_run():
    cases = json.loads((OUT / 'oe9-cases.json').read_text())
    print('field GM', GM, '| the Sun\'s rate the app uses', SUN_APP * D * 86400, 'deg/day')
    for c in cases:
        w = time.time()
        full = c['field']['order'] > 0
        prov_c = GravityFieldFactory.getNormalizedProvider(20, 20 if full else 0)
        mid = EPOCH.shiftedBy(c['midDays'] * 86400.0)
        M = rot(gcrf, teme, mid)                                   # GCRF components into the true equator of the middle
        y0 = np.array(c['gcrf0'])
        o = CartesianOrbit(PVCoordinates(Vector3D(*[float(x) for x in y0[:3]]), Vector3D(*[float(x) for x in y0[3:]])), gcrf, EPOCH, GM)
        p = propagator(o, [HolmesFeatherstoneAttractionModel(itrf, prov_c)], 1e-9)
        span = c['days'] * 86400.0 + (9000.0 if c['kind'] == 'repeat' else 0.0)     # a cycle and more, so that crossing N + 1 is in
        n = int(span / STEP); ts = np.arange(n + 1) * STEP; Y = np.zeros((n + 1, 6))
        for k in range(n + 1): Y[k] = pv6(p.propagate(EPOCH.shiftedBy(float(ts[k]))))
        F = np.hstack([Y[:, :3] @ M.T, Y[:, 3:] @ M.T])            # the same states in the held true equator
        first_teme = np.array(c['teme0'])
        r = node_and_period(ts, F); g = node_and_period(ts, Y)
        # the osculating node at every state, a straight line through it (a second way to the same rate)
        osc = fit(ts, unwrap([raan_of(y) for y in F]))
        # the true equator of each instant in place of the held one, every 600 s
        sub = range(0, n + 1, 60); od = []
        for k in sub:
            Mk = rot(gcrf, teme, EPOCH.shiftedBy(float(ts[k]))); od.append(raan_of(np.concatenate([Mk @ Y[k, :3], Mk @ Y[k, 3:]])))
        of_date = fit(ts[list(sub)], unwrap(od)); held_sub = fit(ts[list(sub)], unwrap([raan_of(F[k]) for k in sub]))
        app, appm = c['app']['precheck'], c['app']['matched']
        dpos = lambda run: max(np.linalg.norm(np.array(s[1:4]) - Y[int(round(s[0] / STEP)), :3]) for s in run['states'])
        dend = lambda run: np.linalg.norm(np.array(run['states'][-1][1:4]) - Y[int(round(run['states'][-1][0] / STEP)), :3])
        pct = lambda x, ref: f'{(x / ref - 1) * 100:+.4f} %'
        rate = lambda x: f'{x * D * 86400:.6f}'
        print(f'\n{c["name"]}, {c["fname"]} ({c["days"]} days, {r["n"]} upward crossings, {time.time() - w:.0f} s)')
        print(f'  the first state in the reference\'s held true equator against the app\'s own: {np.linalg.norm(M @ y0[:3] - first_teme[:3]):.2e} m, {np.linalg.norm(M @ y0[3:] - first_teme[3:]):.2e} m/s')
        print(f'  the two tools state by state, largest distance over the run: the app as the pre-check flew it {dpos(app):.3f} m (at the end {dend(app):.3f}); the app with the reference\'s Earth orientation {dpos(appm):.3f} m (at the end {dend(appm):.3f})')
        print(f'  node rate, deg/day: reference, crossings, straight line {rate(r["node_fit"])}; first to last crossing {rate(r["node_ends"])}; straight line through the osculating node {rate(osc)}')
        print(f'     the app\'s Cowell run by the pre-check\'s method {rate(app["nodeRate"])} ({pct(app["nodeRate"], r["node_fit"])} from the reference); with the reference\'s Earth orientation {rate(appm["nodeRate"])} ({pct(appm["nodeRate"], r["node_fit"])})')
        print(f'     the three closed models against the reference: first {pct(c["models"]["first"], r["node_fit"])}, second {pct(c["models"]["second"], r["node_fit"])}, zonals {pct(c["models"]["zonals"], r["node_fit"])}')
        print(f'     the same crossings\' rate in GCRF {rate(g["node_fit"])} ({pct(g["node_fit"], r["node_fit"])}); osculating node every 600 s in the true equator of each instant {rate(of_date)} against held {rate(held_sub)} ({pct(of_date, held_sub)})')
        print(f'  nodal period, s: reference, straight line through the crossings {r["period_fit"]:.4f}; first to last {r["period_ends"]:.4f}; the app\'s run by the pre-check\'s method {TAU / app["latRate"]:.4f} ({TAU / app["latRate"] - r["period_fit"]:+.4f} s); with the reference\'s Earth orientation {TAU / appm["latRate"]:.4f}')
        if c['kind'] == 'repeat':
            N, days = c['revs'], c['days']; want = days * 86400.0 / N
            tc, om = r['tc'], r['om']
            # the pre-check's own measure of the miss, with the reference's rates
            f = N * r['period_fit'] * (EARTH_APP - r['node_fit']) - days * TAU
            # and directly: the Earth-fixed longitude of crossing N + 1 against crossing 1
            def lon_at(t):
                k = int(t / STEP); u = (t - ts[k]) / STEP; pos = np.array([hermite(u, STEP, Y[k, j], Y[k + 1, j], Y[k, 3 + j], Y[k + 1, 3 + j]) for j in range(3)])
                q = rot(gcrf, itrf, EPOCH.shiftedBy(float(t))) @ pos; return math.atan2(q[1], q[0])
            dl = (lon_at(tc[N]) - lon_at(tc[0]) + math.pi) % TAU - math.pi if len(tc) > N else float('nan')
            print(f'  the cycle: nodal period wanted {want:.4f} s, the reference\'s less that {r["period_fit"] - want:+.4f} s; node rate less the Sun\'s (the app\'s 0.985647) {(r["node_fit"] - SUN_APP) * D * 86400:+.6f} deg/day')
            print(f'     the track\'s miss at the equator after {N} revolutions: by the pre-check\'s measure with the reference\'s rates {f * 6378.137:+.2f} km; by the Earth-fixed longitude of crossing {N + 1} against crossing 1 {dl * 6378.137:+.2f} km; '
                  f'the app\'s run by the pre-check\'s measure {(N * (TAU / app["latRate"]) * (EARTH_APP - app["nodeRate600"]) - days * TAU) * 6378.137:+.2f} km')
        else:
            th = mean_by_theories(F[0], teme.getFrozenFrame(gcrf, mid, 'held true equator'), EPOCH)
            print(f'  the first state\'s mean axis and inclination: the app started from {c["a"] / 1000:.4f} km, {c["i"] * D:.4f} deg; the reference\'s own theories give ' +
                  '; '.join(f'{k}: {v[0] / 1000:.4f} km ({v[0] - c["a"]:+.1f} m), {v[1]:.4f} deg' if isinstance(v, tuple) else f'{k}: {v}' for k, v in th.items()))
        sys.stdout.flush()


{'eop': mode_eop, 'run': mode_run}[sys.argv[1]]()

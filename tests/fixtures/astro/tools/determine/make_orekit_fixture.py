"""OE-8 Task 3 (S20-3B-OE8 section 8, reference (b)): the reference tool's measurements of one orbit and its
batch least-squares estimates from them.

Run in the reference environment, outside CI: Python with tests/fixtures/astro/trajectories/requirements-orekit.txt
(Orekit 13.1.9 through orekit_jpype), Java 21 and the orekit-data archive at the commit PF-16 pins. The set-up is
the Phase 3 pre-check's ok.py (tests/fixtures/astro/evidence/p3-precheck/): the same data set, field, frames,
bodies and levels of force model as PF-16's generator. Nothing here runs the application or its code.

The truth: PF-16's `station` orbit from its stored level-D start state (tests/fixtures/astro/trajectories/
orekit-station.json, levels.D.states[0], GCRF, 2024-03-20T12:00:00Z), flown at level D (the 20 x 20 field, the Sun
and the Moon) by the reference's numerical propagator with a position tolerance of 1e-9 m. The measurements, each
dated at its instant (the instant of reception), with no modifier, over one day from the start (0 <= t < 86400 s):
- from the first and third sites of section 7 (13.7 N 100.5 E 10 m and 0.2 S 78.5 W 2,850 m on WGS 84, each a
  `GroundStation` whose drivers are all zero), every 60 s where the satellite's elevation at that instant (the
  reference's `TopocentricFrame.getElevation` of the state's position, no time of flight) is above 5 deg:
  `AngularAzEl` (azimuth in [0, 2 pi)), `Range` and `RangeRate` one-way, and `Range` and `RangeRate` two-way;
- `Position` in GCRF every 600 s from the start, with no test of visibility.
The values with no noise are the reference's own estimates on the truth (`estimate(0, 0, [state])`). Then 20 draws
of noise (random.Random(SEED).gauss, in the order draw, measurement, number): sigmas 1e-4 rad, 10 m, 0.01 m/s and
10 m. A noisy value is the value plus sigma times the draw, rounded to 1e-6 of its sigma (10, 5, 8 and 5 decimals),
so that it is stored in few digits; the rounded number is what the reference tool is given, and what is stored. An
azimuth is brought back into [0, 2 pi) after its noise.

Six data sets, each from both sites: angles; range (one-way); range rate (one-way); the three together; two-way
range and range rate; positions. For each, with no noise and with each draw: `BatchLSEstimator` (Gauss-Newton with a
QR decomposition, parameters convergence threshold 1e-5 on the drivers normalised with a position scale of 1 m, at
most 30 iterations) on a `NumericalPropagatorBuilder` of the same force model (Dormand-Prince 8(5,3), position
tolerance 1e-9 m, Cartesian, GCRF) whose orbit is at the set's first measurement, `epoch`: the truth there moved by
(600, -480, 640) m and (0.36, 0.8, -0.48) m/s. Stored: the estimated state at `epoch` and
`getPhysicalCovariances` (x, y, z, vx, vy, vz: its upper triangle, 21 numbers, row-major), with the iterations
and evaluations.

    P3_DATA=<orekit-data archive> P3_OUT=<a scratch folder outside the repository> python make_orekit_fixture.py

writes orekit-determine.json beside this file; each data set runs in a process of its own (its estimates go to
$P3_OUT/determine-<n>.json first), at most three at once. Self-check, stored in meta: every estimate with no noise
within 1e-3 m and 1e-6 m/s of the truth (the reference fitting its own measurements); the file is not written when
it fails, when an estimate does not converge or when the file passes 400 kB.
"""
import json
import math
import os
import platform
import random
import subprocess
import sys
from importlib import metadata
from pathlib import Path

HERE = Path(__file__).resolve().parent
NAME = 'make_orekit_fixture.py'
VERSION = 1
SEED = 20261219
DRAWS = 20
STEP, POSITION_STEP, SPAN, MASK = 60.0, 600.0, 86400.0, 5.0
TOLERANCE = 1e-9
SITES = (('13.7 N 100.5 E 10 m', 13.7, 100.5, 10.0), ('0.2 S 78.5 W 2,850 m', -0.2, -78.5, 2850.0))
SIGMA = {'azimuth-elevation': 1e-4, 'range': 10.0, 'range-rate': 0.01, 'position': 10.0}
DECIMALS = {'azimuth-elevation': 10, 'range': 5, 'range-rate': 8, 'position': 5}
MOVE = (600.0, -480.0, 640.0, 0.36, 0.8, -0.48)
SETS = (('angles', lambda m: m['kind'] == 'azimuth-elevation'),
        ('range', lambda m: m['kind'] == 'range' and not m['twoWay']),
        ('range rate', lambda m: m['kind'] == 'range-rate' and not m['twoWay']),
        ('all three', lambda m: m['kind'] == 'azimuth-elevation' or (m['kind'] in ('range', 'range-rate') and not m['twoWay'])),
        ('two-way', lambda m: m['kind'] in ('range', 'range-rate') and m['twoWay']),
        ('positions', lambda m: m['kind'] == 'position'))
CONVERGENCE, ITERATIONS = 1e-5, 30
SELF_CHECK = (1e-3, 1e-6)
LIMIT = 400_000
PARALLEL = 3


def start():
    sys.path.insert(0, str(HERE.parents[1] / 'evidence' / 'p3-precheck'))
    import ok  # noqa: F401  (starts the Java machine; needs P3_DATA and P3_OUT)
    return ok


def station_of(ok, lat, lon, h, label):
    from org.orekit.estimation.measurements import GroundStation
    from org.orekit.bodies import GeodeticPoint
    from org.orekit.frames import TopocentricFrame
    topo = TopocentricFrame(ok.earth, GeodeticPoint(math.radians(lat), math.radians(lon), h), label)
    st = GroundStation(topo)
    for g in ('PrimeMeridianOffset', 'PrimeMeridianDrift', 'PolarOffsetX', 'PolarDriftX', 'PolarOffsetY', 'PolarDriftY'):
        getattr(st, f'get{g}Driver')().setReferenceDate(ok.t0)
    drivers = [st.getClockOffsetDriver(), st.getClockDriftDriver(), st.getClockAccelerationDriver(), st.getEastOffsetDriver(),
               st.getNorthOffsetDriver(), st.getZenithOffsetDriver(), st.getPrimeMeridianOffsetDriver(), st.getPrimeMeridianDriftDriver(),
               st.getPolarOffsetXDriver(), st.getPolarDriftXDriver(), st.getPolarOffsetYDriver(), st.getPolarDriftYDriver()]
    assert all(float(d.getValue()) == 0.0 and not d.isSelected() for d in drivers), label
    return topo, st


def measurement(ok, stations, m, value, sat):
    """The reference's measurement of one entry, with `value` as its observed value and the entry's sigma."""
    from org.orekit.estimation.measurements import Range, RangeRate, AngularAzEl, Position
    date = ok.t0.shiftedBy(m['t'])
    s = SIGMA[m['kind']]
    if m['kind'] == 'position':
        return Position(date, ok.Vector3D(*[float(x) for x in value]), s, 1.0, sat)
    st = stations[m['site']]
    if m['kind'] == 'azimuth-elevation':
        return AngularAzEl(st, date, [float(x) for x in value], [s, s], [1.0, 1.0], sat)
    if m['kind'] == 'range':
        return Range(st, m['twoWay'], date, float(value[0]), s, 1.0, sat)
    return RangeRate(st, date, float(value[0]), s, 1.0, m['twoWay'], sat)


def truth_propagator(ok):
    t = json.loads((HERE.parents[1] / 'trajectories' / 'orekit-station.json').read_text())
    assert t['epoch']['utc'] == '2024-03-20T12:00:00Z' and t['gm'] == ok.GM_FIELD, 'station: not the epoch or GM of ok.py'
    return ok.propagator(ok.cart(t['levels']['D']['states'][0]), dict(ok.levels('station'))['D'], TOLERANCE), t['levels']['D']['states'][0]


def measure(ok):
    """The truth, the measurements with no noise and the draws."""
    from org.orekit.estimation.measurements import ObservableSatellite
    sat = ObservableSatellite(0)
    stations = [station_of(ok, lat, lon, h, label) for label, lat, lon, h in SITES]
    p, y0 = truth_propagator(ok)
    truth, ms = {}, []
    k = 0
    while k * STEP < SPAN:
        t = k * STEP
        date = ok.t0.shiftedBy(t)
        s = p.propagate(date)
        here = []
        for i, (topo, st) in enumerate(stations):
            el = float(topo.getElevation(s.getPVCoordinates(ok.gcrf).getPosition(), ok.gcrf, date))
            if el > math.radians(MASK):
                for kind, two in (('azimuth-elevation', False), ('range', False), ('range-rate', False), ('range', True), ('range-rate', True)):
                    here.append({'t': t, 'site': i, 'kind': kind, 'twoWay': two})
        if t % POSITION_STEP == 0:
            here.append({'t': t, 'site': -1, 'kind': 'position', 'twoWay': False})
        for m in here:
            probe = [math.pi, 0.0] if m['kind'] == 'azimuth-elevation' else [0.0, 0.0, 0.0] if m['kind'] == 'position' else [0.0]
            em = measurement(ok, [st for _, st in stations], m, probe, sat)
            assert em.getModifiers().size() == 0
            m['value'] = [float(x) for x in em.estimate(0, 0, [s]).getEstimatedValue()]
            if m['kind'] == 'azimuth-elevation' and not 0.0 <= m['value'][0] < 2 * math.pi:
                raise SystemExit(f'azimuth {m["value"][0]} outside [0, 2 pi)')
            ms.append(m)
        if here:
            truth[t] = ok.pv6(s)
        k += 1
    rng = random.Random(SEED)
    draws = []
    for _ in range(DRAWS):
        d = []
        for m in ms:
            s, n = SIGMA[m['kind']], DECIMALS[m['kind']]
            v = [float(f'{x + s * rng.gauss(0.0, 1.0):.{n}f}') for x in m['value']]
            if m['kind'] == 'azimuth-elevation' and not 0.0 <= v[0] < 2 * math.pi:
                v[0] = float(f'{v[0] % (2 * math.pi):.{n}f}') % (2 * math.pi)
            d.append(v)
        draws.append(d)
    return y0, truth, ms, draws


def estimate_set(ok, n, data):
    """Every estimate of data set n: with no noise and with each draw."""
    from org.orekit.estimation.measurements import ObservableSatellite
    from org.orekit.estimation.leastsquares import BatchLSEstimator
    from org.orekit.propagation.conversion import NumericalPropagatorBuilder, DormandPrince853IntegratorBuilder
    from org.orekit.orbits import PositionAngleType
    from org.hipparchus.optim.nonlinear.vector.leastsquares import GaussNewtonOptimizer
    from org.hipparchus.linear import QRDecomposer
    sat = ObservableSatellite(0)
    stations = [station_of(ok, lat, lon, h, label)[1] for label, lat, lon, h in SITES]
    ms = data['measurements']
    members = data['sets'][n]['members']
    first = data['sets'][n]['epoch']
    y = data['truth']['states'][data['truth']['seconds'].index(first)]
    guess = [y[i] + MOVE[i] for i in range(6)]
    epoch = ok.t0.shiftedBy(first)
    forces = dict(ok.levels('station'))['D']
    out = []
    for draw in range(DRAWS + 1):
        o = ok.CartesianOrbit(ok.PVCoordinates(ok.Vector3D(*guess[:3]), ok.Vector3D(*guess[3:])), ok.gcrf, epoch, ok.GM)
        b = NumericalPropagatorBuilder(o, DormandPrince853IntegratorBuilder(1e-3, 300.0, TOLERANCE), PositionAngleType.TRUE, 1.0)
        b.setMass(ok.MASS)
        for f in forces: b.addForceModel(f)
        est = BatchLSEstimator(GaussNewtonOptimizer(QRDecomposer(1e-11), False), b)
        for j in members:
            value = ms[j]['value'] if draw == 0 else data['draws'][draw - 1][j]
            est.addMeasurement(measurement(ok, stations, ms[j], value, sat))
        est.setParametersConvergenceThreshold(CONVERGENCE)
        est.setMaxIterations(ITERATIONS)
        est.setMaxEvaluations(2 * ITERATIONS)
        props = est.estimate()
        names = [str(d.getName()) for d in est.getOrbitalParametersDrivers(True).getDrivers()]
        assert names == ['Px', 'Py', 'Pz', 'Vx', 'Vy', 'Vz'], names
        state = ok.pv6(props[0].getInitialState())
        assert float(props[0].getInitialState().getDate().durationFrom(epoch)) == 0.0
        cov = est.getPhysicalCovariances(1e-10)
        assert cov.getRowDimension() == 6
        out.append({'set': data['sets'][n]['name'], 'draw': draw, 'state': state,
                    'covariance': [float(cov.getEntry(i, j)) for i in range(6) for j in range(i, 6)],
                    'asymmetry': max(abs(float(cov.getEntry(i, j)) - float(cov.getEntry(j, i))) / math.sqrt(float(cov.getEntry(i, i)) * float(cov.getEntry(j, j)))
                                     for i in range(6) for j in range(6)),
                    'iterations': int(est.getIterationsCount()), 'evaluations': int(est.getEvaluationsCount())})
        print(f"{data['sets'][n]['name']}, draw {draw}: {out[-1]['iterations']} iterations", flush=True)
    return out


def main():
    out_dir = Path(os.environ['P3_OUT']).resolve()
    if len(sys.argv) == 3 and sys.argv[1] == '--set':
        ok = start()
        n = int(sys.argv[2])
        data = json.loads((out_dir / 'determine-data.json').read_text())
        (out_dir / f'determine-{n}.json').write_text(json.dumps(estimate_set(ok, n, data)))
        return
    ok = start()
    y0, truth, ms, draws = measure(ok)
    seconds = sorted(truth)
    sets = []
    for name, keep in SETS:
        members = [j for j, m in enumerate(ms) if keep(m)]
        sets.append({'name': name, 'epoch': min(ms[j]['t'] for j in members), 'members': members})
    data = {'truth': {'seconds': seconds, 'states': [truth[t] for t in seconds]}, 'measurements': ms, 'draws': draws, 'sets': sets}
    (out_dir / 'determine-data.json').write_text(json.dumps(data))
    print(f'{len(ms)} measurements at {len(seconds)} instants; sets: ' + ', '.join(f"{s['name']} {len(s['members'])} from {s['epoch']:.0f} s" for s in sets), flush=True)
    raw_c20 = float(ok.prov.onDate(ok.t0).getNormalizedCnm(2, 0))
    field = {'gm': ok.GM, 'j2': -math.sqrt(5.0) * raw_c20, 'radius': float(ok.prov.getAe())}
    tools = {'python': platform.python_version(), 'orekit_jpype': metadata.version('orekit_jpype'),
             'java': str(ok.jpype.java.lang.System.getProperty('java.version'))}
    # each data set in a process of its own, at most PARALLEL at once
    me = [sys.executable, '-I', '-B', str(Path(__file__).resolve())]
    pending, running = list(range(len(SETS))), []
    while pending or running:
        while pending and len(running) < PARALLEL:
            n = pending.pop(0)
            running.append((n, subprocess.Popen(me + ['--set', str(n)], env=os.environ.copy())))
        n, proc = running.pop(0)
        if proc.wait(timeout=7200) != 0:
            raise SystemExit(f'data set {SETS[n][0]}: the estimates did not finish')
    estimates = []
    for n in range(len(SETS)):
        estimates += json.loads((out_dir / f'determine-{n}.json').read_text())
    asymmetry = max(e.pop('asymmetry') for e in estimates)
    worst = [0.0, 0.0]
    for e in estimates:
        if e['draw'] == 0:
            s = next(x for x in sets if x['name'] == e['set'])
            y = truth[s['epoch']]
            worst[0] = max(worst[0], math.dist(e['state'][:3], y[:3]))
            worst[1] = max(worst[1], math.dist(e['state'][3:], y[3:]))
    print(f'self-check: estimates with no noise against the truth {worst[0]:.2e} m, {worst[1]:.2e} m/s (bounds {SELF_CHECK[0]:.0e}, {SELF_CHECK[1]:.0e})')
    if not (worst[0] <= SELF_CHECK[0] and worst[1] <= SELF_CHECK[1]):
        raise SystemExit('self-check failed: the fixture is not written')
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the reference tool\'s measurements of the station orbit at level D and its BatchLSEstimator\'s estimates from them, for S20-3B-OE8 section 8 (b)',
        'tools': tools, 'data': {'commit': ok.COMMIT},
        'start': {'utc': '2024-03-20T12:00:00Z', 'utcJd': {'a': 2460389.5, 'b': 0.5}, 'state': y0,
                  'from': 'tests/fixtures/astro/trajectories/orekit-station.json, levels.D.states[0], GCRF'},
        'flight': {'orbit': 'station', 'level': 'D', 'forces': 'the 20 x 20 field, the Sun and the Moon (PF-16 level D)', 'positionTolerance': TOLERANCE},
        'sites': [{'site': l, 'latitude': a, 'longitude': b, 'height': c, 'ellipsoid': 'WGS 84'} for l, a, b, c in SITES],
        'instants': {'step': STEP, 'positionStep': POSITION_STEP, 'span': SPAN, 'mask': MASK},
        'noise': {'seed': SEED, 'draws': DRAWS, 'sigma': SIGMA, 'decimals': DECIMALS, 'generator': 'random.Random(seed).gauss(0, 1), in the order draw, measurement, number'},
        'guess': {'move': MOVE, 'what': 'the truth at the set\'s epoch moved by these, GCRF m and m/s'},
        'estimator': {'class': 'BatchLSEstimator', 'optimizer': 'GaussNewtonOptimizer(QRDecomposer(1e-11), false)',
                      'parametersConvergenceThreshold': CONVERGENCE, 'maxIterations': ITERATIONS, 'positionScale': 1.0,
                      'integrator': 'DormandPrince853IntegratorBuilder(1e-3, 300, 1e-9)', 'covariance': 'getPhysicalCovariances(1e-10)'},
        'layout': {
            'truth': 'seconds from the start of every instant with a measurement, and the truth\'s GCRF state there',
            'measurements': 't (s from the start, the instant of reception), site (index into sites; -1 for a position), kind, twoWay, value with no noise',
            'draws': 'one list per draw of the noisy values, one entry per measurement, in its order',
            'sets': 'name, epoch (s from the start: the first measurement of the set), members (indices into measurements)',
            'estimates': 'set, draw (0 with no noise, then 1 to 20), state at the set\'s epoch, covariance (its upper triangle, row-major: 21 numbers, (0,0), (0,1), ..., (0,5), (1,1), ..., (5,5)), iterations, evaluations',
        },
        'selfChecks': {'noNoiseAgainstTruth': {'bound': list(SELF_CHECK), 'worst': worst}},
        'covarianceAsymmetry': {'what': 'the largest |C(i,j) - C(j,i)| / sqrt(C(i,i) C(j,j)) of the reference\'s covariances (not checked; the upper triangle is stored)', 'worst': asymmetry},
        'counts': {'measurements': len(ms), 'instants': len(seconds), 'estimates': len(estimates)},
    }
    out = {'meta': meta, 'field': field, 'truth': data['truth'], 'measurements': ms, 'draws': draws, 'sets': sets, 'estimates': estimates}
    text = json.dumps(out, separators=(',', ':'), allow_nan=False) + '\n'
    if len(text.encode()) > LIMIT:
        raise SystemExit(f'{len(text.encode())} bytes, over {LIMIT}: the fixture is not written')
    path = HERE / 'orekit-determine.json'
    path.write_text(text)
    print(f'wrote {len(estimates)} estimates, {path.stat().st_size} bytes')


if __name__ == '__main__':
    main()

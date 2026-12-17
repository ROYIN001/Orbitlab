"""OE-8 Task 2 (S20-3B-OE8 section 7): the reference tool's own measurements, with their state derivatives.

Run in the reference environment, outside CI: Python with tests/fixtures/astro/trajectories/requirements-orekit.txt
(Orekit 13.1.9 through orekit_jpype), Java 21 and the orekit-data archive at the commit PF-16 pins. The set-up is
the Phase 3 pre-check's ok.py (tests/fixtures/astro/evidence/p3-precheck/): the same data set, field, frames,
bodies and levels of force model as PF-16's generator. Nothing here runs the application or its code.

Three of PF-16's orbits, `station` (about 400 km, 51.6 deg), `gps` (the navigation orbit) and `molniya`, each from
its stored level-D start state (tests/fixtures/astro/trajectories/orekit-<name>.json, levels.D.states[0], GCRF) at
the stored epoch, flown at level D (the 20 x 20 field, the Sun and the Moon) by the reference's numerical
propagator with a position tolerance of 1e-9 m over one day. Two sites on WGS 84: 13.7 N 100.5 E 10 m and
0.2 S 78.5 W 2,850 m, each a `GroundStation` whose drivers are all zero. Every 60 s from the epoch, an instant
where the satellite's elevation at that instant (the reference's `TopocentricFrame.getElevation` of the state's
position, no time of flight) is above 5 deg is taken, the first 20 of each orbit and site: 120 cases.

At each instant, five measurements with no modifier, dated at the instant (the instant of reception): `AngularAzEl`,
one-way `Range` and `RangeRate`, two-way `Range` and `RangeRate`, each estimated with its state derivatives
(`estimate(0, 0, [state])`). A case stores the satellite's state in GCRF at the instant, the station's position,
velocity and acceleration in GCRF at the instant and its east, north and zenith axes turned into GCRF, and for
each kind the value, the down leg's time of flight (the instant less the date of the satellite's participant) and
the derivatives to the Cartesian state in GCRF. `field` is what the module is called with: the field's gm, the
radius of its coefficients and j2 = -sqrt(5) times its normalized C(2,0).

    P3_DATA=<orekit-data archive> P3_OUT=<a scratch folder outside the repository> python make_orekit_fixture.py

writes orekit-observe.json beside this file. Self-check, stored in meta: the one-way range against the
time-of-flight form of docs/development/reports/3B-reference-precheck.md section 5 (the state shifted back by the
reference's own `shiftedBy` to the instant of emission, against the station at reception), within 1e-7 m (the text
first said 1e-8 m; ruled 2026-12-17 on the reference author's figure, 2.98e-8 m); the file is not written when it
fails. Beside it, and not checked, how far the reference's own participants sit from their double forms: its
satellite at emission from `shiftedBy` of the same state, its station at reception from
`TopocentricFrame.getPVCoordinates`.
"""
import json
import math
import platform
import sys
from importlib import metadata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'evidence' / 'p3-precheck'))
from ok import *          # noqa: E402,F401  (starts the Java machine; needs P3_DATA and P3_OUT)
from org.orekit.estimation.measurements import Range, RangeRate, AngularAzEl, ObservableSatellite, GroundStation  # noqa: E402
from org.orekit.bodies import GeodeticPoint  # noqa: E402
from org.orekit.frames import TopocentricFrame  # noqa: E402

NAME = 'make_orekit_fixture.py'
VERSION = 1
TRAJECTORIES = HERE.parents[1] / 'trajectories'
C_LIGHT = 299792458.0
ORBIT_NAMES = ('station', 'gps', 'molniya')
SITES = (('13.7 N 100.5 E 10 m', 13.7, 100.5, 10.0), ('0.2 S 78.5 W 2,850 m', -0.2, -78.5, 2850.0))
STEP, SPAN, MASK, COUNT = 60.0, 86400.0, 5.0, 20
TOLERANCE = 1e-9
KINDS = ('angles', 'range', 'rangeRate', 'range2', 'rangeRate2')
SELF_CHECK = 1e-7


def v3(x):
    return [float(x.getX()), float(x.getY()), float(x.getZ())]


def station_of(lat, lon, h, label):
    topo = TopocentricFrame(earth, GeodeticPoint(math.radians(lat), math.radians(lon), h), label)
    st = GroundStation(topo)
    for g in ('PrimeMeridianOffset', 'PrimeMeridianDrift', 'PolarOffsetX', 'PolarDriftX', 'PolarOffsetY', 'PolarDriftY'):
        getattr(st, f'get{g}Driver')().setReferenceDate(t0)
    drivers = [st.getClockOffsetDriver(), st.getClockDriftDriver(), st.getClockAccelerationDriver(), st.getEastOffsetDriver(),
               st.getNorthOffsetDriver(), st.getZenithOffsetDriver(), st.getPrimeMeridianOffsetDriver(), st.getPrimeMeridianDriftDriver(),
               st.getPolarOffsetXDriver(), st.getPolarDriftXDriver(), st.getPolarOffsetYDriver(), st.getPolarDriftYDriver()]
    assert all(float(d.getValue()) == 0.0 and not d.isSelected() for d in drivers), label
    return topo, st


def station_numbers(topo, date):
    """The station's position, velocity and acceleration in GCRF at the date, and its east, north and zenith axes."""
    pv = topo.getPVCoordinates(date, gcrf)
    turn = itrf.getStaticTransformTo(gcrf, date)
    axes = [v3(turn.transformVector(a)) for a in (topo.getEast(), topo.getNorth(), topo.getZenith())]
    return v3(pv.getPosition()) + v3(pv.getVelocity()) + v3(pv.getAcceleration()) + sum(axes, [])


def flight_time_form(s, rs):
    """3B-reference-precheck section 5: the state shifted back to emission, against the station at reception."""
    tau = 0.0
    for _ in range(8):
        q = v3(s.shiftedBy(-tau).getPVCoordinates(gcrf).getPosition())
        d = [q[i] - rs[i] for i in range(3)]
        tau = math.sqrt(sum(x * x for x in d)) / C_LIGHT
    return math.sqrt(sum(x * x for x in d))


def main():
    sat = ObservableSatellite(0)
    raw_c20 = float(prov.onDate(t0).getNormalizedCnm(2, 0))
    field = {'gm': GM, 'j2': -math.sqrt(5.0) * raw_c20, 'radius': float(prov.getAe())}
    cases, worst = [], {'oneWayRangeAgainstFlightTimeForm': 0.0, 'satelliteParticipantAgainstShiftedBy': 0.0, 'stationParticipantAgainstTopocentric': 0.0}
    passes = {}
    for name in ORBIT_NAMES:
        t = json.loads((TRAJECTORIES / f'orekit-{name}.json').read_text())
        assert t['epoch']['utc'] == '2024-03-20T12:00:00Z' and t['gm'] == GM_FIELD, f'{name}: not the epoch or GM of ok.py'
        y0 = t['levels']['D']['states'][0]
        forces = dict(levels(name))['D']
        for label, lat, lon, h in SITES:
            topo, st = station_of(lat, lon, h, label)
            p = propagator(cart(y0), forces, TOLERANCE)
            found, k = [], 0
            while len(found) < COUNT and k * STEP <= SPAN:
                date = t0.shiftedBy(k * STEP)
                s = p.propagate(date)
                el = float(topo.getElevation(s.getPVCoordinates(gcrf).getPosition(), gcrf, date))
                if el > math.radians(MASK):
                    found.append((k * STEP, date, s, el))
                k += 1
            assert len(found) == COUNT, f'{name} from {label}: {len(found)} instants above {MASK} deg in a day'
            passes[f'{name} | {label}'] = [found[0][0], found[-1][0]]
            for seconds, date, s, el in found:
                station = station_numbers(topo, date)
                kinds = {}
                for kind in KINDS:
                    if kind == 'angles':
                        m = AngularAzEl(st, date, [math.pi, 0.0], [1.0, 1.0], [1.0, 1.0], sat)
                    elif kind.startswith('range') and not kind.startswith('rangeRate'):
                        m = Range(st, kind == 'range2', date, 0.0, 1.0, 1.0, sat)
                    else:
                        m = RangeRate(st, date, 0.0, 1.0, 1.0, kind == 'rangeRate2', sat)
                    assert m.getModifiers().size() == 0
                    em = m.estimate(0, 0, [s])
                    value = [float(x) for x in em.getEstimatedValue()]
                    parts = em.getParticipants()
                    sat_date = parts[1].getDate() if kind.endswith('2') else parts[0].getDate()
                    delay = float(date.durationFrom(sat_date))
                    rows = [[float(x) for x in row] for row in em.getStateDerivatives(0)]
                    assert len(rows) == len(value) and all(len(r) == 6 for r in rows)
                    kinds[kind] = {'value': value, 'delay': delay, 'orekit': sum(rows, [])}
                    if kind == 'range':
                        off = abs(value[0] - flight_time_form(s, station[:3]))
                        worst['oneWayRangeAgainstFlightTimeForm'] = max(worst['oneWayRangeAgainstFlightTimeForm'], off)
                        shifted = v3(s.shiftedBy(-delay).getPVCoordinates(gcrf).getPosition())
                        worst['satelliteParticipantAgainstShiftedBy'] = max(worst['satelliteParticipantAgainstShiftedBy'], math.dist(shifted, v3(parts[0].getPosition())))
                        worst['stationParticipantAgainstTopocentric'] = max(worst['stationParticipantAgainstTopocentric'], math.dist(station[:3], v3(parts[1].getPosition())))
                if not (0.0 <= kinds['angles']['value'][0] < 2 * math.pi):
                    raise SystemExit(f'azimuth {kinds["angles"]["value"][0]} outside [0, 2 pi)')
                cases.append({'site': label, 'orbit': name, 'seconds': seconds, 'elevation': math.degrees(el), 'sat': pv6(s),
                              'station': station, 'kinds': kinds})
            print(f'{name} from {label}: instants {found[0][0]:.0f} s to {found[-1][0]:.0f} s, elevations '
                  f'{min(math.degrees(c[3]) for c in found):.1f} to {max(math.degrees(c[3]) for c in found):.1f} deg', flush=True)
    print(f"self-check: one-way range against the flight-time form {worst['oneWayRangeAgainstFlightTimeForm']:.2e} m (bound {SELF_CHECK:.0e})")
    if not worst['oneWayRangeAgainstFlightTimeForm'] <= SELF_CHECK:
        raise SystemExit('self-check failed: the fixture is not written')
    meta = {
        'generator': NAME, 'version': VERSION,
        'what': 'the reference tool\'s AngularAzEl, Range and RangeRate (one-way and two-way), no modifier, with their state derivatives, for S20-3B-OE8 section 7 (b)',
        'tools': {'python': platform.python_version(), 'orekit_jpype': metadata.version('orekit_jpype'), 'java': str(jpype.java.lang.System.getProperty('java.version'))},
        'data': {'commit': COMMIT},
        'epoch': {'utc': '2024-03-20T12:00:00Z'},
        'orbits': {n: 'tests/fixtures/astro/trajectories/orekit-%s.json, levels.D.states[0], flown at level D (20 x 20, the Sun, the Moon), position tolerance 1e-9 m' % n for n in ORBIT_NAMES},
        'sites': [{'site': l, 'latitude': a, 'longitude': b, 'height': c, 'ellipsoid': 'WGS 84'} for l, a, b, c in SITES],
        'instants': {'step': STEP, 'span': SPAN, 'mask': MASK, 'count': COUNT, 'first and last, s from the epoch': passes},
        'layout': {
            'sat': 'GCRF position, m, and velocity, m/s, at the instant of reception',
            'station': 'GCRF at the instant: position, velocity, acceleration (TopocentricFrame.getPVCoordinates), then east, north and zenith (getEast, getNorth, getZenith turned from ITRF): eighteen numbers',
            'kinds': 'angles (AngularAzEl: azimuth in [0, 2 pi), elevation), range and rangeRate (one-way), range2 and rangeRate2 (two-way)',
            'value': 'the reference\'s estimated value: rad, m, m/s',
            'delay': 'the instant less the date of the satellite\'s participant, s (the down leg)',
            'orekit': 'getStateDerivatives(0), row-major: rows of six, d(value) / d(GCRF x, y, z, vx, vy, vz) at the instant',
            'elevation': 'deg, the selection\'s geometric elevation at the instant',
        },
        'selfChecks': {'oneWayRangeAgainstFlightTimeForm': {'bound': SELF_CHECK, 'worst': worst['oneWayRangeAgainstFlightTimeForm'],
                                                           'boundFirst': 1e-8, 'ruled': '2026-12-17, on the reference author\'s send-back'}},
        'participants': {
            'what': 'how far the reference\'s own participants of the one-way range sit from their double forms, m, the largest over the cases (not checked)',
            'satelliteAtEmissionAgainstShiftedBy': worst['satelliteParticipantAgainstShiftedBy'],
            'stationAtReceptionAgainstTopocentricFrame': worst['stationParticipantAgainstTopocentric'],
        },
        'measuredByTheReferenceAuthor': {
            'what': 'the reference author\'s own coding of section 7 in doubles against this file, 2026-12-17, before the test was written (row O5, block measure)',
            'rangeRatePositionBlock': 3.43e-5, 'rangeRatePositionBlockWhere': 'molniya from 0.2 S 78.5 W 2,850 m, 6480 s; gps 1.8e-5, station 2.4e-6',
            'rangeRatePositionBlockWithGZero': 9.3e-10,
            'note': 'the same coding with G = 0 (the satellite\'s acceleration held over the time of flight) meets the reference\'s derivatives to 9.3e-10 for both rates and 1.0e-14 for the range and the angles',
            'angles': 1.4e-10, 'range': 1.7e-10,
        },
        'counts': {'cases': len(cases)},
    }
    out = {'meta': meta, 'field': field, 'cases': cases}
    path = HERE / 'orekit-observe.json'
    path.write_text(write(out) + '\n')
    print(f'wrote {len(cases)} cases, {path.stat().st_size} bytes')


def number(x):
    if not math.isfinite(float(x)): raise ValueError('a number that is not finite')
    return '%.17g' % float(x)


def write(obj):
    """The fixture's own writer: no spaces, every number with 17 significant digits."""
    if isinstance(obj, dict):
        return '{' + ','.join(json.dumps(k) + ':' + write(v) for k, v in obj.items()) + '}'
    if isinstance(obj, (list, tuple)):
        return '[' + ','.join(write(v) for v in obj) + ']'
    if isinstance(obj, bool) or obj is None or isinstance(obj, str):
        return json.dumps(obj)
    if isinstance(obj, int):
        return str(obj)
    return number(obj)


if __name__ == '__main__':
    main()

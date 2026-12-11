"""The orchestrating session's held-out set for W-L Task 2's gate (HANDOVER-S20 section 4, item 6): the flight's Earth
(src/physics/flight-earth.ts) at instants and places of its own, from a sampler other than the fixtures' (numpy's PCG64,
seed 20261209, uniform; the fixtures use Halton sequences), with hard points added by hand: the table's first instant
(2019-01-01T00:00Z) and a millisecond either side, its last day and a second either side, days after it, the poles,
the equator, and heights at and a millimetre about 86 km and 1,000 km.

References: ERFA (pyerfa) for the turn (pom00 . R3(gmst82(UT1))), the pads (gd2gc on WGS-84) and the turn from GCRS to
ITRS (c2t06a); Skyfield with JPL DE421 for the geometric Sun. The Earth orientation is the committed table
(public/data/earth-orientation.json), read by the rule the interface states (zero before 2019-01-01, linear between
days, the last values held after the last day), in the base's date arithmetic (one sum a + b, as eopAt reads it).
The TEME of the Sun is reached by an independent route: GCRS -> ITRS by IAU 2006/2000A (c2t06a), then ITRS -> TEME by the
transposed turn. TT is the base's (TAI - UTC from erfa.dat for the day, + 32.184 s).

Run:  PYTHONDONTWRITEBYTECODE=1 python3 heldout_flight_earth.py <repository root> <folder holding de421.bsp> <out.json>
"""
import datetime, json, math, pathlib, sys
import numpy as np
import erfa
from skyfield.api import load_file

ROOT, BSPDIR, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
TABLE = json.loads((ROOT / 'public/data/earth-orientation.json').read_text())['data']
FIRST_JD = 2458484.5
N = len(TABLE['dut1'])
AS = math.pi / 648000
rng = np.random.Generator(np.random.PCG64(20261209))
eph = load_file(str(BSPDIR / 'de421.bsp'))
earth, sun = eph['earth'], eph['sun']
from skyfield.api import load
ts = load.timescale(builtin=True)

def eop(a, b):
    jd = a + b
    if not (jd >= FIRST_JD): return 0.0, 0.0, 0.0
    x = jd - FIRST_JD
    if x <= 0: k = 0; return TABLE['dut1'][0], TABLE['xp'][0] * AS, TABLE['yp'][0] * AS
    if x >= N - 1: return TABLE['dut1'][N - 1], TABLE['xp'][N - 1] * AS, TABLE['yp'][N - 1] * AS
    k = math.floor(x); f = x - k
    lerp = lambda s: s[k] + (s[k + 1] - s[k]) * f
    d = TABLE['dut1']
    dut1 = d[k] if abs(d[k + 1] - d[k]) > 0.5 else lerp(d)
    return dut1, lerp(TABLE['xp']) * AS, lerp(TABLE['yp']) * AS

def turn(a, b):
    dut1, xp, yp = eop(a, b)
    g = erfa.gmst82(a, b + dut1 / 86400)
    return erfa.pom00(xp, yp, 0.0) @ erfa.rz(g, np.eye(3)), (dut1, xp, yp)

def tt_of(a, b):
    jd = a + b
    y, m, d, fr = erfa.jd2cal(a, b)
    dat = erfa.dat(y, m, d, fr) if jd >= 2436934.5 else erfa.dat(1960, 1, 1, 0.0)
    return a, b + (dat + 32.184) / 86400

# instants (jd0, t): jd0 one number, t in s; the flight's date is { a: jd0, b: t / 86400 }
inst = []
for _ in range(400):   # inside the table
    inst.append((FIRST_JD + float(rng.uniform(0, N - 1.5)), float(rng.uniform(-300, 30000))))
for _ in range(100):   # before it, 1990 on
    inst.append((float(rng.uniform(2447892.5, FIRST_JD - 1)), float(rng.uniform(-300, 30000))))
for _ in range(60):    # after its last day, to 2030
    inst.append((float(rng.uniform(FIRST_JD + N, 2462502.5)), float(rng.uniform(-300, 30000))))
last = FIRST_JD + (N - 1)
inst += [(FIRST_JD, 0.0), (FIRST_JD, -1e-3), (FIRST_JD, 1e-3), (FIRST_JD - 0.5, 43200.0), (last, 0.0), (last, -1.0),
         (last, 1.0), (last + 30, 0.0), (FIRST_JD + 1000.25, 0.0)]

turns, suns, states = [], [], []
for a, t in inst:
    b = t / 86400
    m, e = turn(a, b)
    turns.append({'jd0': a, 't': t, 'eop': list(e), 'turn': m.reshape(9).tolist()})
    if a + b < 2469807.5:   # DE421 ends in 2050
        tta, ttb = tt_of(a, b)
        tt = ts.tt_jd(tta, ttb)
        s = (sun.at(tt) - earth.at(tt)).position.km * 1000.0
        ri = erfa.c2t06a(tta, ttb, a, b + e[0] / 86400, e[1], e[2]) @ s
        r = m.T @ ri
        suns.append({'jd0': a, 't': t, 'sun': (r / np.linalg.norm(r)).tolist()})

# places: geodetic latitude, longitude, height on WGS-84, at the turn's instants
hard = [(math.pi / 2, 0.3, 400e3), (-math.pi / 2, -2.0, 400e3), (0.0, 0.0, 0.0), (0.7, 1.1, 86e3), (0.7, 1.1, 86e3 + 1e-3),
        (-0.4, 2.5, 86e3 - 1e-3), (0.2, -1.0, 1e6), (0.2, -1.0, 1e6 + 1e-3), (-1.2, 0.4, 1e6 - 1e-3)]
for i in range(len(inst)):
    for j in range(3):
        lat = math.asin(float(rng.uniform(-1, 1))); lon = float(rng.uniform(-math.pi, math.pi)); h = float(rng.uniform(0, 2e6))
        if i < 3: lat, lon, h = hard[i * 3 + j]   # the hard places at the first three instants
        a, t = inst[i]
        m = np.array(turns[i]['turn']).reshape(3, 3)
        p = erfa.gd2gc(1, lon, lat, h)
        states.append({'i': i, 'lat': lat, 'lon': lon, 'h': h, 'r': (m.T @ p).tolist()})

pads = []
for _ in range(300):
    lat = float(rng.uniform(-90, 90)); lon = float(rng.uniform(-180, 180)); alt = float(rng.uniform(-500, 5000))
    pads.append({'latitude': lat, 'longitude': lon, 'altitude': alt, 'p': erfa.gd2gc(1, math.radians(lon), math.radians(lat), alt).tolist()})
for lat, lon, alt in [(90, 0, 0), (-90, 45, 10), (0, 180, 0), (0, -180, 0), (45.965, 63.305, 90)]:
    pads.append({'latitude': lat, 'longitude': lon, 'altitude': alt, 'p': erfa.gd2gc(1, math.radians(lon), math.radians(lat), alt).tolist()})

OUT.write_text(json.dumps({
    'generator': 'tests/fixtures/astro/evidence/wl-gate2/heldout_flight_earth.py', 'seed': 20261209, 'sampler': 'numpy PCG64, uniform',
    'libraries': {'pyerfa': erfa.__version__, 'numpy': np.__version__, 'skyfield': __import__('skyfield').__version__, 'kernel': 'de421.bsp'},
    'turns': turns, 'suns': suns, 'states': states, 'pads': pads}, separators=(',', ':')))
print(len(turns), 'instants,', len(suns), 'suns,', len(states), 'states,', len(pads), 'pads')

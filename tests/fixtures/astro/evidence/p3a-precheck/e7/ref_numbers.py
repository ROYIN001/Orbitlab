"""Point 3, second half: files WRITTEN BY THE REFERENCE. (1) 20,000 seeded states (position, velocity, acceleration:
180,000 numbers) given to Orekit's own OEM writer; (2) an OEM of a propagation (2 days at 10 s, 17,281 states with
accelerations: 155,529 numbers). For every number: the metre double Orekit held; the km text Orekit wrote; the metre
double Orekit's own reader gives back; the metre double the proposed rule (decimal point moved in the text, one
conversion) gives; float(text) * 1000; the exactly rounded value of text * 1000 (decimal arithmetic)."""
import collections, random, time
from decimal import Decimal
from e7ok import *
import mock_odm as M
from org.orekit.utils import TimeStampedPVCoordinates, AbsolutePVCoordinates

OUT.mkdir(parents=True, exist_ok=True)


def writer(sw, name, acc=True):
    gen = KvnGenerator(sw, 25, name, 1.0, 0)
    header = OdmHeader(); header.setOriginator('PRECHECK'); header.setFormatVersion(3.0)
    md = OemMetadata(7)
    md.setObjectName('STATION'); md.setObjectID('2024-999A'); md.setTimeSystem(TimeSystem.UTC)
    md.setCenter(BodyFacade('EARTH', CelestialBodyFactory.getEarth())); md.setReferenceFrame(FrameFacade.map(gcrf))
    return StreamingOemWriter(gen, WriterBuilder().buildOemWriter(), header, md, False, acc)


def study(label, path, held):
    """held: the metre doubles given to the writer, in file order (9 per state)"""
    text = path.read_text()
    t = time.time(); oem = parse_oem(path); t_ref = time.time() - t
    ref = []
    for seg in oem.getSegments():
        for c in seg.getCoordinates():
            for vec in (c.getPosition(), c.getVelocity(), c.getAcceleration()):
                ref += [float(vec.getX()), float(vec.getY()), float(vec.getZ())]
    t = time.time(); mock = M.parse_oem(text); t_mock = time.time() - t
    assert mock['ok'], mock
    mine, words = [], []
    for seg in mock['value']['segments']:
        for s in seg['states']: mine += list(s['r'] + s['v'] + s['a'])
    for line in text.splitlines():
        w = line.split()
        if len(w) == 10 and w[0][:2] == '20': words += w[1:]
    n = len(words)
    assert n == len(ref) == len(mine) == len(held), (n, len(ref), len(mine), len(held))
    print(f'\n== {label}: {path.name}, {len(text.splitlines())} lines, {n} numbers; longest line {max(len(l) for l in text.splitlines())} characters; '
          f'read by the reference in {t_ref:.2f} s, by the mock in {t_mock:.2f} s')
    naive = [float(w) * 1000 for w in words]
    exact = [float(Decimal(w) * 1000) for w in words]            # Decimal * 1000 is exact; float() rounds once, correctly
    count = lambda a, b: collections.Counter(min(ulps(x, y), 3) for x, y in zip(a, b))
    show = lambda c: f'same bits {c[0]} ({100 * c[0] / n:.2f} %), 1 ulp apart {c[1]} ({100 * c[1] / n:.2f} %), 2 ulp {c[2]}, more {c[3]}'
    print('   the reference\'s reading against float(text) * 1000          :', show(count(ref, naive)))
    print('   the reference\'s reading against the exactly rounded text*1000:', show(count(ref, exact)))
    print('   the mock\'s reading      against the exactly rounded text*1000:', show(count(mine, exact)))
    print('   the mock\'s reading      against the reference\'s reading      :', show(count(mine, ref)))
    print('   the reference\'s reading against the metres it had written    :', show(count(ref, held)))
    print('   the mock\'s reading      against the metres the reference had :', show(count(mine, held)))
    div = sum(1 for w, x in zip(words, held) if float(w) == x / 1000)
    mul = sum(1 for w, x in zip(words, held) if float(w) == x * 0.001)
    short = sum(1 for w, x in zip(words, held) if M.canon(float(w))[0] == M.NUM.match(w).group(0).split('E')[0].replace('-', '').replace('.', '').strip('0'))
    digits = collections.Counter(len(w.split('E')[0].replace('-', '').replace('.', '').lstrip('0')) for w in words)
    print(f'   how the reference writes: the km text is the double x / 1000 in {div} of {n}, the double x * 0.001 in {mul}; the text is the shortest that reads back as that double in {short};')
    print(f'      digits written (leading zeros not counted): ' + ', '.join(f'{k}: {digits[k]}' for k in sorted(digits)) + f'; exponent form in {sum(1 for w in words if "E" in w)}')
    worst = max(zip(mine, ref, words), key=lambda z: abs(z[0] - z[1]))
    print(f'   largest difference mock - reference: {abs(worst[0] - worst[1]):.3e} (text {worst[2]}: mock {worst[0]!r}, reference {worst[1]!r})')
    wp = max((abs(a - b) for j, (a, b) in enumerate(zip(mine, ref)) if j % 9 < 3), default=0.0)
    print(f'   largest difference in a POSITION component: {wp:.3e} m')
    return n


# (1) seeded states
rng = random.Random(SEED)
N = 20000
sw = StringWriter(); w = writer(sw, 'seeded.oem'); seg = w.newSegment()
held, first = [], None
for i in range(N):
    p = [rng.uniform(-5e7, 5e7) for _ in range(3)]; v = [rng.uniform(-1.2e4, 1.2e4) for _ in range(3)]; a = [rng.uniform(-10, 10) for _ in range(3)]
    held += p + v + a
    pv = TimeStampedPVCoordinates(t0.shiftedBy(10.0 * i), Vector3D(*p), Vector3D(*v), Vector3D(*a))
    s = SpacecraftState(AbsolutePVCoordinates(gcrf, pv))
    if i == 0: seg.init(s, t0.shiftedBy(10.0 * (N - 1)), 10.0)
    seg.handleStep(s)
seg.finish(s); w.close()
p1 = OUT / 'seeded.oem'; p1.write_text(str(sw.toString()))
n1 = study(f'seeded states (random.Random({SEED}), positions +-5e7 m, velocities +-1.2e4 m/s, accelerations +-10 m/s^2)', p1, held)

# (2) a propagation: the station orbit, force level D, 2 days at 10 s
name, a, e, inc, raan, argp, nu, days = ORBITS[0]
o = orbit(a, e, inc, raan, argp, nu)
sw = StringWriter(); w = writer(sw, 'propagated.oem')
held = []
Handler = jpype.JClass('org.orekit.propagation.sampling.OrekitFixedStepHandler')
inner = w.newSegment()


def step(s):
    pv = s.getPVCoordinates(gcrf)
    for vec in (pv.getPosition(), pv.getVelocity(), pv.getAcceleration()): held.extend([float(vec.getX()), float(vec.getY()), float(vec.getZ())])
    inner.handleStep(s)


p = propagator(o, dict(levels(name))['D'], 1e-9)
p.setStepHandler(10.0, jpype.JProxy(Handler, dict={'init': lambda s, t, h: inner.init(s, t, h), 'handleStep': step, 'finish': lambda s: inner.finish(s)}))
p.propagate(t0.shiftedBy(2 * 86400.0)); w.close()
p2 = OUT / 'propagated.oem'; p2.write_text(str(sw.toString()))
n2 = study('propagation, station orbit, Earth 20x20 + Sun + Moon, 2 days at 10 s', p2, held)
print(f'\ntotal numbers written by the reference and compared: {n1 + n2}')

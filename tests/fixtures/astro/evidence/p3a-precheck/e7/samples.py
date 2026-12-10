"""Point 6: the mock writer's files read by the reference, and the reference's files read by the mock reader.
Writes the four sample files samples/mock.opm, samples/mock.oem, samples/reference.opm, samples/reference.oem.
All content is made here (the station orbit of the project's reference trajectories); nothing comes from the standard."""
import collections
from fractions import Fraction
from e7ok import *
import mock_odm as M

SAMPLES.mkdir(exist_ok=True)
name, a, e, inc, raan, argp, nu, days = ORBITS[0]
o = orbit(a, e, inc, raan, argp, nu)
y0 = pv6(SpacecraftState(o))
iso = M.parse_iso


def states(start, step, n, acc):
    """n states of the station orbit (force level D) from `start` seconds after t0, every `step` seconds; metres as the reference holds them"""
    p = propagator(o, dict(levels(name))['D'], 1e-9)
    out = []
    for k in range(n):
        s = p.propagate(t0.shiftedBy(start + step * k))
        pv = s.getPVCoordinates(gcrf)
        v3 = lambda v: (float(v.getX()), float(v.getY()), float(v.getZ()))
        st = {'t': iso(M.iso_of((2460389.5, 0.5 + (start + step * k) / 86400), 3)), 'r': v3(pv.getPosition()), 'v': v3(pv.getVelocity())}
        if acc: st['a'] = v3(pv.getAcceleration())
        out.append(st)
    return out


cov = [f'CX_X = 1.0E-6 [km**2]'] + [f'{k} = {"1.0E-6" if k in ("CY_Y", "CZ_Z") else "1.0E-12" if k in ("CX_DOT_X_DOT", "CY_DOT_Y_DOT", "CZ_DOT_Z_DOT") else "0.0"}' for k in M.COV[2:]]
opm = {
    'header': {'version': '3.0', 'comments': ['E-7 pre-check sample written by the mock writer', 'not a product file'], 'classification': 'public',
               'creationDate': '2026-12-09T00:00:00', 'originator': 'ORBITLAB', 'messageId': 'E7-SAMPLE-OPM'},
    'metadata': {'comments': ['the station orbit of the reference trajectories'], 'objectName': 'STATION', 'objectId': '2024-999A', 'centerName': 'EARTH',
                 'refFrame': 'GCRF', 'timeSystem': 'UTC'},
    'comments': ['state at the start of the reference trajectories'],
    'epoch': iso('2024-03-20T12:00:00'), 'state': {'r': tuple(y0[:3]), 'v': tuple(y0[3:])},
    'spacecraft': {'comments': ['the spacecraft of the reference trajectories'], 'mass': MASS, 'solarRadArea': SRP_AREA, 'solarRadCoeff': CR, 'dragArea': DRAG_AREA, 'dragCoeff': CD},
    'other': [{'key': 'COMMENT', 'value': 'osculating elements of the same state'},
              {'key': 'SEMI_MAJOR_AXIS', 'value': f'{M.num_text(a, 3)} [km]'}, {'key': 'ECCENTRICITY', 'value': M.num_text(e)}, {'key': 'INCLINATION', 'value': f'{M.num_text(inc)} [deg]'},
              {'key': 'RA_OF_ASC_NODE', 'value': f'{M.num_text(raan)} [deg]'}, {'key': 'ARG_OF_PERICENTER', 'value': f'{M.num_text(argp)} [deg]'},
              {'key': 'TRUE_ANOMALY', 'value': f'{M.num_text(nu)} [deg]'}, {'key': 'GM', 'value': f'{M.num_text(GM, 9)} [km**3/s**2]'},
              {'key': 'COMMENT', 'value': 'a made-up covariance'}, {'key': 'COV_REF_FRAME', 'value': 'RTN'}] + [dict(zip(('key', 'value'), c.split(' = '))) for c in cov]
             + [{'key': 'COMMENT', 'value': 'a made-up maneuver'}, {'key': 'MAN_EPOCH_IGNITION', 'value': '2024-03-20T13:00:00'}, {'key': 'MAN_DURATION', 'value': '0.0 [s]'},
                {'key': 'MAN_DELTA_MASS', 'value': '-1.0 [kg]'}, {'key': 'MAN_REF_FRAME', 'value': 'RTN'}, {'key': 'MAN_DV_1', 'value': '0.001 [km/s]'},
                {'key': 'MAN_DV_2', 'value': '0.0 [km/s]'}, {'key': 'MAN_DV_3', 'value': '0.0 [km/s]'}, {'key': 'USER_DEFINED_FORCE_MODEL', 'value': 'level D'}]}
md = dict(opm['metadata'], comments=['first segment: no accelerations'])
seg1 = {'metadata': dict(md, startTime=iso('2024-03-20T12:00:00'), useableStartTime=iso('2024-03-20T12:03:00'), useableStopTime=iso('2024-03-20T12:57:00'),
                         stopTime=iso('2024-03-20T13:00:00'), interpolation='HERMITE', interpolationDegree=7),
        'comments': ['states every 60 s'], 'states': states(0.0, 60.0, 61, False), 'covarianceText': []}
seg2 = {'metadata': dict(md, comments=['second segment: with accelerations'], startTime=iso('2024-03-20T13:00:00.125'), stopTime=iso('2024-03-20T13:15:00.125')),
        'comments': ['states every 30 s, epochs with a fraction of a second'], 'states': states(3600.125, 30.0, 31, True),
        'covarianceText': ['COMMENT a made-up covariance', 'EPOCH = 2024-03-20T13:00:00.125', 'COV_REF_FRAME = RTN', '1.0E-6', '0.0 1.0E-6', '0.0 0.0 1.0E-6',
                           '0.0 0.0 0.0 1.0E-12', '0.0 0.0 0.0 0.0 1.0E-12', '0.0 0.0 0.0 0.0 0.0 1.0E-12']}
oem = {'header': dict(opm['header'], messageId='E7-SAMPLE-OEM'), 'segments': [seg1, seg2]}

w_opm, w_oem = M.write_opm(opm), M.write_oem(oem)
assert w_opm['ok'] and w_oem['ok'], (w_opm, w_oem)
(SAMPLES / 'mock.opm').write_text(w_opm['value']); (SAMPLES / 'mock.oem').write_text(w_oem['value'])
print(f'mock writer: samples/mock.opm {len(w_opm["value"].splitlines())} lines, samples/mock.oem {len(w_oem["value"].splitlines())} lines (longest {max(map(len, w_oem["value"].splitlines()))} characters)')
assert M.parse_opm(w_opm['value'])['value'] == opm and M.parse_oem(w_oem['value'])['value'] == oem
print('mock reader on the mock writer\'s files: the whole content comes back equal (every text, every number bit for bit, every two-part date): True')

# ---- the reference reads the mock's files
count = lambda pairs: collections.Counter(min(ulps(x, y), 3) for x, y in pairs)
show = lambda c: f'{sum(c.values())} numbers: same bits {c[0]}, 1 ulp apart {c[1]}, 2 ulp {c[2]}, more {c[3]}'
v3 = lambda v: [float(v.getX()), float(v.getY()), float(v.getZ())]


def exact_day(date_, scale=utc):
    """the reference's instant as (year, month, day, exact fraction of the day) in the file's time system"""
    c = date_.getComponents(scale); d, t = c.getDate(), c.getTime()
    sp = t.getSplitSecond()
    return (d.getYear(), d.getMonth(), d.getDay(), Fraction(3600 * t.getHour() + 60 * t.getMinute() + int(sp.getSeconds())) + Fraction(int(sp.getAttoSeconds()), 10 ** 18))


def exact_text(text):
    m = M.ISO.match(text)
    return (int(m.group(1)), int(m.group(2)), int(m.group(3)), Fraction(3600 * int(m.group(5)) + 60 * int(m.group(6))) + Fraction(m.group(7)))


r_opm = parse_opm(SAMPLES / 'mock.opm'); r_oem = parse_oem(SAMPLES / 'mock.oem')
sv = r_opm.getData().getStateVectorBlock(); pv = sv.toTimeStampedPVCoordinates()
ref_state = v3(pv.getPosition()) + v3(pv.getVelocity())
c = count(zip(ref_state, y0))
print(f'\nthe reference reads samples/mock.opm: state against the metres written: {show(c)}')
print(f'   epoch: the reference holds {exact_day(sv.getEpoch())}, the text written is {exact_text(M.iso_of(opm["epoch"]))}: equal {exact_day(sv.getEpoch()) == exact_text(M.iso_of(opm["epoch"]))}')
d = r_opm.getData(); sp = d.getSpacecraftParametersBlock(); kp = d.getKeplerianElementsBlock()
print(f'   spacecraft: mass {float(sp.getMass())!r}, areas {float(sp.getSolarRadArea())!r} {float(sp.getDragArea())!r}, coefficients {float(sp.getSolarRadCoeff())!r} {float(sp.getDragCoeff())!r} '
      f'(written {MASS!r}, {SRP_AREA!r} {DRAG_AREA!r}, {CR!r} {CD!r})')
print(f'   kept as text by the mock, understood by the reference: a = {float(kp.getA())!r} m (written {a!r}), GM = {float(kp.getMu())!r} (written {GM!r}), '
      f'{d.getNbManeuvers()} maneuver, covariance {"present" if d.getCovarianceBlock() is not None else "absent"}, user-defined {dict(d.getUserDefinedBlock().getParameters())}')
h = r_opm.getHeader(); mdr = r_opm.getMetadata()
print(f'   comments: header {list(map(str, h.getComments()))}, metadata {list(map(str, mdr.getComments()))}, state {list(map(str, sv.getComments()))}, '
      f'keplerian {list(map(str, kp.getComments()))}, spacecraft {list(map(str, sp.getComments()))}, covariance {list(map(str, d.getCovarianceBlock().getComments()))}, maneuver {list(map(str, d.getManeuvers().get(0).getComments()))}')
print(f'   header: classification {h.getClassification()}, creation {h.getCreationDate()}, originator {h.getOriginator()}, message id {h.getMessageId()}')

pairs, epochs_equal, n_ep = [], 0, 0
for seg_ref, seg in zip(r_oem.getSegments(), oem['segments']):
    coords = list(seg_ref.getCoordinates())
    assert len(coords) == len(seg['states'])
    for cr, s in zip(coords, seg['states']):
        mine = list(s['r'] + s['v'] + s.get('a', ()))
        theirs = v3(cr.getPosition()) + v3(cr.getVelocity()) + (v3(cr.getAcceleration()) if 'a' in s else [])
        pairs += list(zip(theirs, mine))
        n_ep += 1; epochs_equal += exact_day(cr.getDate()) == exact_text(M.iso_of(s['t'], 9, trim=False))
    mr = seg_ref.getMetadata()
    for key, got in (('startTime', mr.getStartTime()), ('stopTime', mr.getStopTime()), ('useableStartTime', mr.getUseableStartTime()), ('useableStopTime', mr.getUseableStopTime())):
        if key in seg['metadata']: n_ep += 1; epochs_equal += exact_day(got) == exact_text(M.iso_of(seg['metadata'][key], 9, trim=False))
    print(f'the reference reads samples/mock.oem, segment: {len(coords)} states, interpolation {mr.getInterpolationMethod()} degree {mr.getInterpolationDegree()}, '
          f'comments metadata {list(map(str, mr.getComments()))} data {list(map(str, seg_ref.getData().getComments()))}, covariance matrices {len(list(seg_ref.getCovarianceMatrices()))}')
c = count(pairs)
print(f'   states against the metres written: {show(c)}; largest difference {max(abs(x - y) for x, y in pairs):.3e}')
print(f'   epochs (states and metadata times): {epochs_equal} of {n_ep} are held by the reference exactly as the text written')
naive_pairs = [(float(M.num_text(y, 3)) * 1000, x) for x, y in pairs]
print(f'   float(text) * 1000 against the reference\'s reading: {show(count(naive_pairs))}')

# ---- the reference writes what it has read; the mock reads it
for kind, msg, writer in (('opm', r_opm, WriterBuilder().buildOpmWriter()), ('oem', r_oem, WriterBuilder().buildOemWriter())):
    sw = StringWriter(); writer.writeMessage(KvnGenerator(sw, 25, f'reference.{kind}', 1.0, 60), msg)
    (SAMPLES / f'reference.{kind}').write_text(str(sw.toString()))
t_opm = (SAMPLES / 'reference.opm').read_text(); t_oem = (SAMPLES / 'reference.oem').read_text()
print(f'\nreference writer: samples/reference.opm {len(t_opm.splitlines())} lines, samples/reference.oem {len(t_oem.splitlines())} lines (longest {max(map(len, t_oem.splitlines()))} characters)')
m_opm, m_oem = M.parse_opm(t_opm), M.parse_oem(t_oem)
print('the mock reads samples/reference.opm:', 'ok' if m_opm['ok'] else m_opm['error'], '; samples/reference.oem:', 'ok' if m_oem['ok'] else m_oem['error'])
if m_opm['ok']:
    v = m_opm['value']; mine = list(v['state']['r'] + v['state']['v'])
    print(f'   OPM state: against what the reference held {show(count(zip(mine, ref_state)))}; against the metres first written {show(count(zip(mine, y0)))}')
    print(f'   OPM epoch two-part date equal to the one first written: {v["epoch"] == opm["epoch"]}; spacecraft equal: {v["spacecraft"] == opm["spacecraft"]}')
    for part in ('header', 'metadata', 'comments', 'other'):
        if v[part] != opm[part]:
            if isinstance(v[part], dict): diff = {k: (opm[part].get(k), v[part].get(k)) for k in set(v[part]) | set(opm[part]) if v[part].get(k) != opm[part].get(k)}
            else: diff = [(x, y) for x, y in zip(opm[part], v[part]) if x != y][:12], f'lengths {len(opm[part])} and {len(v[part])}'
            print(f'   OPM {part} differs from what was first written (first written, read from the reference\'s file): {diff}')
if m_oem['ok']:
    mine, held, first = [], [x for x, _ in pairs], [y for _, y in pairs]
    t_same = 0; n_t = 0
    for seg_m, seg in zip(m_oem['value']['segments'], oem['segments']):
        for s_m, s in zip(seg_m['states'], seg['states']):
            mine += list(s_m['r'] + s_m['v'] + s_m.get('a', ())); n_t += 1; t_same += s_m['t'] == s['t']
        for k in set(seg['metadata']) | set(seg_m['metadata']):
            if seg['metadata'].get(k) != seg_m['metadata'].get(k): print(f'   OEM metadata {k}: first written {seg["metadata"].get(k)!r}, read from the reference\'s file {seg_m["metadata"].get(k)!r}')
        if seg['comments'] != seg_m['comments']: print(f'   OEM data comments differ: {seg["comments"]} / {seg_m["comments"]}')
        if seg['covarianceText'] != seg_m['covarianceText']: print(f'   OEM covariance text: first written {seg["covarianceText"][:4]}..., from the reference\'s file {seg_m["covarianceText"][:5]}...')
    print(f'   OEM states: against what the reference held {show(count(zip(mine, held)))}; against the metres first written {show(count(zip(mine, first)))}')
    print(f'   OEM state epochs: two-part date the same bits as first written in {t_same} of {n_t}')
    hm = m_oem['value']['header']
    print(f'   OEM header read from the reference\'s file: {hm}')

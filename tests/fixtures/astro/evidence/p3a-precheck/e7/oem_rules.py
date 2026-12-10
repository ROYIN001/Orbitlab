"""Point 9: OEM specifics. What the reference enforces of: the order of states in a segment, the span START_TIME..STOP_TIME,
several segments, the acceleration columns, the covariance section, the interpolation keywords; beside the mock."""
from cases import *
lines = OEM.splitlines()
L = lines[12:15]
meta = '\n'.join(lines[3:12]) + '\n'
head = '\n'.join(lines[:3]) + '\n'
seg = lambda hour, body=None: (meta + (body if body is not None else '\n'.join(L) + '\n')).replace('T12:', f'T{hour:02d}:')
ACC = ' -0.0024 -0.0058 -0.0059'
COVB = 'COVARIANCE_START\nEPOCH = 2024-03-20T12:00:00\nCOV_REF_FRAME = RTN\n1.0E-6\n0.0 1.0E-6\n0.0 0.0 1.0E-6\n0.0 0.0 0.0 1.0E-12\n0.0 0.0 0.0 0.0 1.0E-12\n0.0 0.0 0.0 0.0 0.0 1.0E-12\nCOVARIANCE_STOP\n'


def use(m):
    """what happens when the reference is asked for an ephemeris of the message it has read"""
    segs = list(m.getSegments())
    out = f'{len(segs)} segment(s), states {[len(list(s.getCoordinates())) for s in segs]}'
    sats = list(m.getSatellites().values())
    if not sats: return out + '; no satellite in the message'
    sat = sats[0]
    k, v = reaction(lambda: sat.getPropagator().propagate(sat.getStart().shiftedBy(45.0)))
    return out + '; an ephemeris built from it and asked 45 s after its start: ' + ('ok' if k == 'ok' else tidy(v)[:70])


rows = []
def case(label, data): rows.append((label, ref_oem(data, use), mock_oem(data)))

case('the base OEM (one segment, three states)', OEM)
case('two segments, the second one hour later', head + seg(12) + seg(13))
case('two segments, the second one hour EARLIER', head + seg(13) + seg(12))
case('two segments over the same span (repeated time tags)', head + seg(12) + seg(12))
case('states 2 and 3 swapped', OEM.replace(L[1] + '\n' + L[2], L[2] + '\n' + L[1]))
case('states in descending order', head + meta + '\n'.join(reversed(L)) + '\n')
case('state 2 written twice', OEM.replace(L[1], L[1] + '\n' + L[1]))
case('two states at the same epoch with different positions', OEM.replace(L[1], L[1] + '\n' + L[1].replace('1507.81', '1507.82')))
case('START_TIME after the first state', OEM.replace('START_TIME = 2024-03-20T12:00:00', 'START_TIME = 2024-03-20T12:00:30'))
case('STOP_TIME before the last state', OEM.replace('STOP_TIME = 2024-03-20T12:02:00', 'STOP_TIME = 2024-03-20T12:01:30'))
case('START_TIME after STOP_TIME', OEM.replace('START_TIME = 2024-03-20T12:00:00', 'START_TIME = 2024-03-20T12:05:00'))
case('START_TIME and STOP_TIME wider than the states', OEM.replace('START_TIME = 2024-03-20T12:00:00', 'START_TIME = 2024-03-20T11:00:00').replace('STOP_TIME = 2024-03-20T12:02:00', 'STOP_TIME = 2024-03-20T13:00:00'))
case('USEABLE_START_TIME before START_TIME', OEM.replace('STOP_TIME', 'USEABLE_START_TIME = 2024-03-20T11:00:00\nSTOP_TIME'))
case('USEABLE_STOP_TIME before USEABLE_START_TIME', OEM.replace('STOP_TIME', 'USEABLE_START_TIME = 2024-03-20T12:01:30\nUSEABLE_STOP_TIME = 2024-03-20T12:00:30\nSTOP_TIME'))
case('a segment with no data line', head + meta)
case('a segment with one state', head + meta + L[0] + '\n')
case('the header alone (no segment)', head)
case('data lines before any META_START', head + L[0] + '\n' + meta + '\n'.join(L) + '\n')
case('META_STOP missing', OEM.replace('META_STOP\n', ''))
case('META_START twice', OEM.replace('META_START\n', 'META_START\nMETA_START\n'))
table('order, span, segments', rows); rows = []

case('accelerations on every line', OEM.replace(L[0], L[0] + ACC).replace(L[1], L[1] + ACC).replace(L[2], L[2] + ACC))
case('accelerations on the second line only', OEM.replace(L[1], L[1] + ACC))
k, v = reaction(lambda: parse_oem(OEM.replace(L[1], L[1] + ACC)))
if k == 'ok':
    cs = list(list(v.getSegments())[0].getCoordinates())
    print('\nthe reference, accelerations on the second line only: accelerations held (m/s^2):', [[float(c.getAcceleration().getX()), float(c.getAcceleration().getY()), float(c.getAcceleration().getZ())] for c in cs])
r = M.parse_oem(OEM.replace(L[1], L[1] + ACC))
print('the mock, same file: accelerations held:', [s.get('a') for s in r['value']['segments'][0]['states']] if r['ok'] else r['error'])
case('INTERPOLATION = HERMITE without INTERPOLATION_DEGREE', OEM.replace('META_STOP', 'INTERPOLATION = HERMITE\nMETA_STOP'))
case('INTERPOLATION_DEGREE = 7 without INTERPOLATION', OEM.replace('META_STOP', 'INTERPOLATION_DEGREE = 7\nMETA_STOP'))
case('INTERPOLATION_DEGREE = 7.5', OEM.replace('META_STOP', 'INTERPOLATION = HERMITE\nINTERPOLATION_DEGREE = 7.5\nMETA_STOP'))
case('INTERPOLATION = SPLINE (not a method the reference knows)', OEM.replace('META_STOP', 'INTERPOLATION = SPLINE\nINTERPOLATION_DEGREE = 3\nMETA_STOP'))
case('INTERPOLATION = hermite (lower case)', OEM.replace('META_STOP', 'INTERPOLATION = hermite\nINTERPOLATION_DEGREE = 3\nMETA_STOP'))
table('acceleration columns and interpolation keywords', rows); rows = []

case('a covariance section after the states', OEM + COVB)
case('two matrices in one covariance section', OEM + COVB.replace('COVARIANCE_STOP\n', 'EPOCH = 2024-03-20T12:01:00\n' + '\n'.join(COVB.splitlines()[3:9]) + '\nCOVARIANCE_STOP\n'))
case('two covariance sections after one block of states', OEM + COVB + COVB)
case('the covariance section before the states', head + meta + COVB + '\n'.join(L) + '\n')
case('COVARIANCE_STOP missing', OEM + COVB.replace('COVARIANCE_STOP\n', ''))
case('a covariance row with a number too many', OEM + COVB.replace('\n0.0 1.0E-6\n', '\n0.0 1.0E-6 0.0\n'))
case('no EPOCH in the covariance section', OEM + COVB.replace('EPOCH = 2024-03-20T12:00:00\n', ''))
case('a COMMENT first in the covariance section', OEM + COVB.replace('COVARIANCE_START\n', 'COVARIANCE_START\nCOMMENT about the covariance\n'))
case('a covariance section, then a second segment', head + seg(12) + COVB + seg(13))
table('covariance section (the mock keeps its lines as text and does not look inside)', rows)

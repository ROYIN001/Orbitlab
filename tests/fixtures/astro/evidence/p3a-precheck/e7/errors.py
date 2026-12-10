"""Point 7: one minimal broken file for each error code (kept under samples/broken/), what the mock answers and what the
reference reader does with the same file. Then the writer's refusals."""
from cases import *
BROKEN = SAMPLES / 'broken'
BROKEN.mkdir(parents=True, exist_ok=True)
L1 = OEM.splitlines()[12]; L2 = OEM.splitlines()[13]
files = [  # (code expected, file name, text, what was changed)
    ('not-an-odm', 'not-an-odm.opm', OPM.replace('CCSDS_OPM_VERS = 3.0\n', ''), 'the version line removed'),
    ('unsupported-version', 'unsupported-version.opm', OPM.replace('VERS = 3.0', 'VERS = 4.0'), 'version 4.0'),
    ('missing-keyword', 'missing-keyword.opm', OPM.replace('Z_DOT = 3.0079058368505093 [km/s]\n', ''), 'Z_DOT removed'),
    ('missing-keyword', 'missing-keyword-header.opm', OPM.replace('ORIGINATOR = PRECHECK\n', ''), 'ORIGINATOR removed'),
    ('missing-keyword', 'missing-keyword.oem', OEM.replace('STOP_TIME = 2024-03-20T12:02:00\n', ''), 'STOP_TIME removed'),
    ('missing-keyword', 'missing-keyword-group.opm', OPM.replace('MASS = ', 'SEMI_MAJOR_AXIS = 6778.137 [km]\nECCENTRICITY = 0.001\nMASS = '), 'two of the seven Keplerian keywords added after the state'),
    ('keyword-out-of-place', 'keyword-out-of-place.opm', OPM.replace('X = 1935.684328945994 [km]\nY = 4580.815434390072 [km]\n', 'Y = 4580.815434390072 [km]\nX = 1935.684328945994 [km]\n'), 'X and Y swapped'),
    ('keyword-out-of-place', 'keyword-out-of-place-twice.opm', OPM.replace('OBJECT_ID = 2024-999A\n', 'OBJECT_ID = 2024-999A\nOBJECT_ID = 2024-999A\n'), 'OBJECT_ID written twice'),
    ('keyword-out-of-place', 'keyword-out-of-place-comment.oem', OEM.replace(L1 + '\n', L1 + '\nCOMMENT between two states\n'), 'a COMMENT between two data lines'),
    ('unknown-keyword', 'unknown-keyword.opm', OPM.replace('TIME_SYSTEM = UTC\n', 'TIME_SYSTEM = UTC\nFOO = 1\n'), 'FOO = 1 added (code proposed, not in the draft)'),
    ('bad-number', 'bad-number.opm', OPM.replace('X = 1935.684328945994', 'X = 1935,684328945994'), 'a comma for the decimal point'),
    ('bad-number', 'bad-number.oem', OEM.replace('4580.815434390072', '4580.815434390072km'), 'km glued to a number of a data line'),
    ('bad-epoch', 'bad-epoch.opm', OPM.replace('EPOCH = 2024-03-20T12:00:00', 'EPOCH = 2024-02-30T12:00:00'), '30 February'),
    ('bad-epoch', 'bad-epoch-leap.opm', OPM.replace('EPOCH = 2024-03-20T12:00:00', 'EPOCH = 2016-12-31T23:59:60'), 'seconds 60 (a true leap second)'),
    ('bad-epoch', 'bad-epoch.oem', OEM.replace('2024-03-20T12:01:00 ', '2024-03-20T12:01 '), 'a state epoch without seconds'),
    ('bad-unit', 'bad-unit.opm', OPM.replace('X = 1935.684328945994 [km]', 'X = 1935684.328945994 [m]'), 'X given in [m]'),
    ('bad-line', 'bad-line.opm', OPM.replace('OBJECT_NAME = STATION', 'OBJECT_NAME STATION'), 'the = of a line removed'),
    ('bad-line', 'bad-line.oem', OEM.replace(L2, ' '.join(L2.split()[:6])), 'a data line of six fields'),
    ('empty-segment', 'empty-segment.oem', '\n'.join(OEM.splitlines()[:12]) + '\n', 'all data lines removed'),
    ('not-ascending', 'not-ascending.oem', OEM.replace(L1 + '\n' + L2 + '\n', L2 + '\n' + L1 + '\n'), 'the first two states swapped'),
    ('not-ascending', 'not-ascending-twice.oem', OEM.replace(L1 + '\n', L1 + '\n' + L1 + '\n'), 'the first state written twice'),
    ('outside-segment-span', 'outside-segment-span.oem', OEM.replace('STOP_TIME = 2024-03-20T12:02:00', 'STOP_TIME = 2024-03-20T12:01:30'), 'STOP_TIME before the last state'),
    ('not-finite', 'not-finite.opm', OPM.replace('X = 1935.684328945994', 'X = 1.0E999'), 'a number too large for a double'),
    ('time-system-changes', 'time-system-changes.oem', OEM + 'META_START' + OEM.split('META_START')[1].replace('2024-03-20T12', '2024-03-20T13').replace('= UTC', '= TAI'),
     'a second segment in TAI (code proposed, not in the draft)'),
]
print('| file under samples/broken/ | what is wrong | the mock | the reference reader |')
print('|---|---|---|---|')
ok = True
for code, fname, text, what in files:
    (BROKEN / fname).write_text(text)
    is_opm = fname.endswith('.opm')
    r = (M.parse_opm if is_opm else M.parse_oem)(text)
    got = 'ok' if r['ok'] else f"{r['error']['code']}, line {r['error']['line']}"
    if r['ok'] or r['error']['code'] != code: ok = False; got += f' (EXPECTED {code})'
    ref = (ref_opm if is_opm else ref_oem)(BROKEN / fname)
    if not is_opm and ref.startswith('ok'):
        # the reference reads it: does anything fail when the ephemeris is used?
        def use(m):
            sat = list(m.getSatellites().values())[0]
            return f'{sum(len(list(s.getCoordinates())) for s in m.getSegments())} states; using it: ' + reaction(lambda: sat.getPropagator().propagate(sat.getStart().shiftedBy(30.0)))[0]
        k, v = reaction(lambda: use(parse_oem(BROKEN / fname)))
        ref = 'ok, ' + (v if k == 'ok' else 'then ' + tidy(v))
    print(f'| {fname} | {what} | {got} | {ref} |')
print(f'\nevery broken file gets the expected code from the mock: {ok}; {len(files)} files, {len(set(c for c, _, _, _ in files))} codes')

print('\n### the writer\'s refusals (mock)')
good = M.parse_opm(OPM)['value']; good_oem = M.parse_oem(OEM)['value']
import copy, math


def w(label, change, oem=False):
    m = copy.deepcopy(good_oem if oem else good); change(m)
    r = (M.write_oem if oem else M.write_opm)(m)
    print(f'- {label}: ' + ('a file is written' if r['ok'] else f"{r['error']['code']} (line {r['error']['line']}: {r['error']['text'][:50]})"))


w('unchanged content', lambda m: None)
w('a NaN position component', lambda m: m['state'].update(r=(math.nan, 1.0, 2.0)))
w('an infinite velocity component', lambda m: m['state'].update(v=(1.0, -math.inf, 2.0)))
w('a NaN mass', lambda m: m['spacecraft'].update(mass=math.nan))
w('a NaN in the epoch', lambda m: m.update(epoch=(2460389.5, math.nan)))
w('an epoch in the year 12000', lambda m: m.update(epoch=(6100000.5, 0.0)))
w('a comment with a line break in it', lambda m: m['header'].update(comments=['one\nX = 1']))
w('a non-ASCII object name', lambda m: m['metadata'].update(objectName='STATIÖN'))
w('an empty originator', lambda m: m['header'].update(originator=''))
w('a creation date that is no epoch', lambda m: m['header'].update(creationDate='today'))
w('a lower-case key in `other`', lambda m: m['other'].append({'key': 'user_defined_x', 'value': '1'}))
w('a key in `other` that the standard does not have', lambda m: m['other'].append({'key': 'FOO', 'value': '1'}))
w('half a Keplerian block in `other`', lambda m: m['other'].append({'key': 'SEMI_MAJOR_AXIS', 'value': '7000.0 [km]'}))
w('`other` entries in the wrong order (user-defined before a maneuver)', lambda m: m['other'].extend([{'key': 'USER_DEFINED_A', 'value': '1'}, {'key': 'MAN_EPOCH_IGNITION', 'value': '2024-03-20T13:00:00'}]))
w('a comment of 300 characters', lambda m: m['header'].update(comments=['x' * 300]))
w('OEM: unchanged content', lambda m: None, True)
w('OEM: a NaN acceleration', lambda m: m['segments'][0]['states'][1].update(a=(math.nan, 0.0, 0.0)), True)
w('OEM: states not ascending', lambda m: m['segments'][0]['states'].reverse(), True)
w('OEM: a state after stopTime', lambda m: m['segments'][0]['metadata'].update(stopTime=M.parse_iso('2024-03-20T12:01:30')), True)
w('OEM: no states', lambda m: m['segments'][0].update(states=[]), True)
w('OEM: no segments', lambda m: m.update(segments=[]), True)
w('OEM: a two-part date split another way (a = 2460390.0, b = 0.0) for the first state', lambda m: m['segments'][0]['states'][0].update(t=(2460390.0, 0.0)), True)

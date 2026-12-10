"""Point 1: for every keyword of an OPM and of an OEM, in version 3.0 and in version 2.0, what the reference reader does
when the line is removed, written twice, swapped with the next line, moved to the top or to the end of the message.
Output: one table per message and version. 'ok' means the reader returned a message without complaint."""
import re
from e7ok import *
import mock_odm as M

OPM = """CCSDS_OPM_VERS = {v}
COMMENT header comment
CLASSIFICATION = public
CREATION_DATE = 2026-12-09T00:00:00
ORIGINATOR = PRECHECK
MESSAGE_ID = E7-0001
COMMENT metadata comment
OBJECT_NAME = STATION
OBJECT_ID = 2024-999A
CENTER_NAME = EARTH
REF_FRAME = GCRF
REF_FRAME_EPOCH = 2000-01-01T12:00:00
TIME_SYSTEM = UTC
COMMENT state comment
EPOCH = 2024-03-20T12:00:00
X = 1935.684328945994 [km]
Y = 4580.8154343900715 [km]
Z = 4595.710716119462 [km]
X_DOT = -7.062287242791492 [km/s]
Y_DOT = -0.033423382211827876 [km/s]
Z_DOT = 3.0079058368505094 [km/s]
COMMENT keplerian comment
SEMI_MAJOR_AXIS = 6778.137 [km]
ECCENTRICITY = 0.001
INCLINATION = 51.6 [deg]
RA_OF_ASC_NODE = 20.0 [deg]
ARG_OF_PERICENTER = 60.0 [deg]
TRUE_ANOMALY = 0.0 [deg]
GM = 398600.4415 [km**3/s**2]
COMMENT spacecraft comment
MASS = 1000.0 [kg]
SOLAR_RAD_AREA = 10.0 [m**2]
SOLAR_RAD_COEFF = 1.5
DRAG_AREA = 10.0 [m**2]
DRAG_COEFF = 2.2
COMMENT covariance comment
COV_REF_FRAME = RTN
CX_X = 1.0e-6 [km**2]
CY_X = 0.0 [km**2]
CY_Y = 1.0e-6 [km**2]
CZ_X = 0.0 [km**2]
CZ_Y = 0.0 [km**2]
CZ_Z = 1.0e-6 [km**2]
CX_DOT_X = 0.0 [km**2/s]
CX_DOT_Y = 0.0 [km**2/s]
CX_DOT_Z = 0.0 [km**2/s]
CX_DOT_X_DOT = 1.0e-12 [km**2/s**2]
CY_DOT_X = 0.0 [km**2/s]
CY_DOT_Y = 0.0 [km**2/s]
CY_DOT_Z = 0.0 [km**2/s]
CY_DOT_X_DOT = 0.0 [km**2/s**2]
CY_DOT_Y_DOT = 1.0e-12 [km**2/s**2]
CZ_DOT_X = 0.0 [km**2/s]
CZ_DOT_Y = 0.0 [km**2/s]
CZ_DOT_Z = 0.0 [km**2/s]
CZ_DOT_X_DOT = 0.0 [km**2/s**2]
CZ_DOT_Y_DOT = 0.0 [km**2/s**2]
CZ_DOT_Z_DOT = 1.0e-12 [km**2/s**2]
COMMENT maneuver comment
MAN_EPOCH_IGNITION = 2024-03-20T13:00:00
MAN_DURATION = 0.0 [s]
MAN_DELTA_MASS = -1.0 [kg]
MAN_REF_FRAME = RTN
MAN_DV_1 = 0.001 [km/s]
MAN_DV_2 = 0.0 [km/s]
MAN_DV_3 = 0.0 [km/s]
USER_DEFINED_EARTH_MODEL = WGS-84
USER_DEFINED_NOTE = second
"""
OEM = """CCSDS_OEM_VERS = {v}
COMMENT header comment
CLASSIFICATION = public
CREATION_DATE = 2026-12-09T00:00:00
ORIGINATOR = PRECHECK
MESSAGE_ID = E7-0002
META_START
COMMENT metadata comment
OBJECT_NAME = STATION
OBJECT_ID = 2024-999A
CENTER_NAME = EARTH
REF_FRAME = GCRF
REF_FRAME_EPOCH = 2000-01-01T12:00:00
TIME_SYSTEM = UTC
START_TIME = 2024-03-20T12:00:00
USEABLE_START_TIME = 2024-03-20T12:01:00
USEABLE_STOP_TIME = 2024-03-20T12:02:00
STOP_TIME = 2024-03-20T12:03:00
INTERPOLATION = LAGRANGE
INTERPOLATION_DEGREE = 3
META_STOP
COMMENT data comment
2024-03-20T12:00:00 1935.684328945994 4580.8154343900715 4595.710716119462 -7.062287242791492 -0.033423382211827876 3.0079058368505094
2024-03-20T12:01:00 1507.8102816694848 4568.250851099118 4765.420387646301 -7.194692939550834 -0.38521981817149753 2.64691840281913
2024-03-20T12:02:00 1072.985222973576 4534.626392673454 4913.098076297568 -7.293901450698044 -0.7351497837689406 2.273790359113919
2024-03-20T12:03:00 633.2149433590256 4480.102415111119 5038.066968608071 -7.359473370155933 -1.0816034687561447 1.8902506970017683
COVARIANCE_START
COMMENT covariance comment
EPOCH = 2024-03-20T12:00:00
COV_REF_FRAME = RTN
1.0e-6
0.0 1.0e-6
0.0 0.0 1.0e-6
0.0 0.0 0.0 1.0e-12
0.0 0.0 0.0 0.0 1.0e-12
0.0 0.0 0.0 0.0 0.0 1.0e-12
COVARIANCE_STOP
"""
V2_ONLY_REMOVED = ('CLASSIFICATION', 'MESSAGE_ID')


def short(r, lines=None):
    kind, val = r
    if kind == 'ok': return 'ok'
    s = re.sub(r'file x\.(opm|oem)', 'file', val).replace('OrekitException: ', '').replace('OrekitIllegalArgumentException: ', 'IAE: ')
    s = re.sub(r'unexpected keyword in CCSDS line number (\d+) of file:? ?(.*)', lambda m: f'unexpected keyword, line {m.group(1)}: "{m.group(2)[:34]}"', s)
    return s[:120].replace('|', '/')


def variants(text, kind):
    """yield (label of the line, section, action, new text)"""
    lines = text.splitlines()
    section = 'header'
    for i, line in enumerate(lines):
        key = line.split('=')[0].split()[0] if not line[0].isdigit() and not line[0] == '-' else '(data line)'
        if kind == 'opm':
            if key == 'OBJECT_NAME' or (key == 'COMMENT' and 'metadata' in line): section = 'metadata'
            if key == 'COMMENT' and 'state' in line: section = 'data'
        else:
            if key == 'META_START': section = 'metadata'
            if key == 'META_STOP': section = 'data'
            if key == 'COVARIANCE_START': section = 'covariance'
        label = key if key != 'COMMENT' else 'COMMENT (' + line.split()[1] + ')'
        if key == '(data line)': label = f'(line {i + 1}: {len(line.split())} numbers)'
        rest = lines[:i] + lines[i + 1:]
        yield label, section, 'missing', '\n'.join(rest) + '\n'
        yield label, section, 'twice', '\n'.join(lines[:i + 1] + [line] + lines[i + 1:]) + '\n'
        if i + 1 < len(lines): yield label, section, 'swapped with next', '\n'.join(lines[:i] + [lines[i + 1], line] + lines[i + 2:]) + '\n'
        else: yield label, section, 'swapped with next', None
        yield label, section, 'moved to line 2', ('\n'.join(lines[:1] + [line] + lines[1:i] + lines[i + 1:]) + '\n') if i > 1 else None
        yield label, section, 'moved to the end', ('\n'.join(rest + [line]) + '\n') if i + 1 < len(lines) else None


for kind, base, parse in (('opm', OPM, parse_opm), ('oem', OEM, parse_oem)):
    for v in ('3.0', '2.0'):
        text = base.format(v=v)
        if v == '2.0': text = '\n'.join(l for l in text.splitlines() if l.split()[0] not in V2_ONLY_REMOVED) + '\n'
        print(f'\n=== {kind.upper()} version {v}: the full message ({len(text.splitlines())} lines) is read by the reference: {short(reaction(lambda: parse(text)))}')
        if v == '2.0':
            for k in V2_ONLY_REMOVED:
                t2 = base.format(v=v); t2 = '\n'.join(l for l in t2.splitlines() if l.split()[0] not in [x for x in V2_ONLY_REMOVED if x != k]) + '\n'
                print(f'    with {k} kept in a version 2.0 message: {short(reaction(lambda: parse(t2)))}')
        mock = M.parse_opm if kind == 'opm' else M.parse_oem
        mr = mock(text)
        print(f'    the mock reads the full message: {"ok" if mr["ok"] else mr["error"]}')
        print('| keyword | section | reference: missing | reference: written twice | reference: swapped with the next line | reference: moved to line 2 | reference: moved to the end | mock: missing | mock: twice | mock: swapped with next |')
        print('|---|---|---|---|---|---|---|---|---|---|')
        mock_cells = {}
        row, cur = [], None
        for label, section, action, new in variants(text, kind):
            if (label, section) != cur:
                if row: print('| ' + ' | '.join(row + mock_cells[cur]) + ' |')
                cur, row = (label, section), [label, section]
            row.append('-' if new is None else short(reaction(lambda: parse(new))))
            if action in ('missing', 'twice', 'swapped with next'):
                mr = mock(new) if new is not None else None
                mock_cells.setdefault(cur, []).append('-' if mr is None else 'ok' if mr['ok'] else f"{mr['error']['code']} ({mr['error']['text'][:22]})")
        print('| ' + ' | '.join(row + mock_cells[cur]) + ' |')

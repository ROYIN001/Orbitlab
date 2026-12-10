"""Base messages and helpers shared by lines.py, epochs.py, frames.py, errors.py, oem_rules.py."""
import re
from e7ok import *
import mock_odm as M

OPM = """CCSDS_OPM_VERS = 3.0
CREATION_DATE = 2026-12-09T00:00:00
ORIGINATOR = PRECHECK
OBJECT_NAME = STATION
OBJECT_ID = 2024-999A
CENTER_NAME = EARTH
REF_FRAME = GCRF
TIME_SYSTEM = UTC
EPOCH = 2024-03-20T12:00:00
X = 1935.684328945994 [km]
Y = 4580.815434390072 [km]
Z = 4595.710716119462 [km]
X_DOT = -7.062287242791492 [km/s]
Y_DOT = -0.03342338221182788 [km/s]
Z_DOT = 3.0079058368505093 [km/s]
MASS = 1000.0 [kg]
SOLAR_RAD_COEFF = 1.5
"""
OEM = """CCSDS_OEM_VERS = 3.0
CREATION_DATE = 2026-12-09T00:00:00
ORIGINATOR = PRECHECK
META_START
OBJECT_NAME = STATION
OBJECT_ID = 2024-999A
CENTER_NAME = EARTH
REF_FRAME = GCRF
TIME_SYSTEM = UTC
START_TIME = 2024-03-20T12:00:00
STOP_TIME = 2024-03-20T12:02:00
META_STOP
2024-03-20T12:00:00 1935.684328945994 4580.815434390072 4595.710716119462 -7.062287242791492 -0.03342338221182788 3.0079058368505093
2024-03-20T12:01:00 1507.8102816694847 4568.250851099118 4765.420387646301 -7.194692939550834 -0.38521981817149754 2.64691840281913
2024-03-20T12:02:00 1072.985222973576 4534.626392673454 4913.098076297568 -7.293901450698044 -0.7351497837689406 2.273790359113919
"""
XLINE = 'X = 1935.684328945994 [km]'


def tidy(msg):
    s = re.sub(r',? ?(of |in )?file [\w.<>\- ]*?\.(opm|oem)', '', msg).replace('OrekitException: ', '').replace('OrekitIllegalArgumentException: ', '')
    s = re.sub(r'unexpected keyword in CCSDS line number (\d+):? ?(.*)', lambda m: f'unexpected keyword, line {m.group(1)} "{m.group(2)[:30]}"', s)
    s = re.sub(r'unable to parse line (\d+):? ?(.*)', lambda m: f'unable to parse line {m.group(1)} "{m.group(2)[:30]}"', s)
    return s[:110].replace('|', '/')


def ref_opm(data, show='x'):
    """the reference reader on an OPM given as text or bytes: 'ok' and what it read, or the exception"""
    kind, val = reaction(lambda: parse_opm(data))
    if kind != 'ok': return tidy(val)
    try:
        sv = val.getData().getStateVectorBlock()
        if show == 'x': return f'ok, X = {float(sv.toTimeStampedPVCoordinates().getPosition().getX())!r} m'
        if show == 'epoch': return f'ok, EPOCH = {sv.getEpoch().toString()}'
        if show == 'name': return f'ok, OBJECT_NAME = "{val.getMetadata().getObjectName()}"'
        if show == 'comments': return f'ok, comments: header {len(val.getHeader().getComments())}, metadata {len(val.getMetadata().getComments())}, state {len(sv.getComments())}, spacecraft {len(val.getData().getSpacecraftParametersBlock().getComments()) if val.getData().getSpacecraftParametersBlock() else "-"}'
        return 'ok, ' + show(val)
    except jpype.JException as ex:
        return 'ok at parse, then ' + tidy(str(ex))


def ref_oem(data, show=None):
    kind, val = reaction(lambda: parse_oem(data))
    if kind != 'ok': return tidy(val)
    try:
        if show: return 'ok, ' + show(val)
        segs = list(val.getSegments())
        c = list(segs[0].getCoordinates())
        return f'ok, {len(segs)} segment(s), {sum(len(list(s.getCoordinates())) for s in segs)} states, first X = {float(c[0].getPosition().getX())!r} m' if c else f'ok, {len(segs)} segment(s), 0 states'
    except jpype.JException as ex:
        return 'ok at parse, then ' + tidy(str(ex))


def text_of(data):
    return data.decode('utf-8', errors='replace') if isinstance(data, bytes) else data


def mock_opm(data, show='x'):
    r = M.parse_opm(text_of(data))
    if not r['ok']: return f"{r['error']['code']} (line {r['error']['line']}: {r['error']['text'][:40]})"
    v = r['value']
    if show == 'x': return f"ok, X = {v['state']['r'][0]!r} m"
    if show == 'epoch': return f"ok, EPOCH = {M.iso_of(v['epoch'], 9)} (b = {v['epoch'][1]!r})"
    if show == 'name': return f"ok, OBJECT_NAME = \"{v['metadata']['objectName']}\""
    if show == 'comments': return f"ok, comments: header {len(v['header']['comments'])}, metadata {len(v['metadata']['comments'])}, state {len(v['comments'])}, spacecraft {len(v['spacecraft']['comments']) if 'spacecraft' in v else '-'}"
    return 'ok'


def mock_oem(data, show=None):
    r = M.parse_oem(text_of(data))
    if not r['ok']: return f"{r['error']['code']} (line {r['error']['line']}: {r['error']['text'][:40]})"
    segs = r['value']['segments']
    return f"ok, {len(segs)} segment(s), {sum(len(s['states']) for s in segs)} states, first X = {segs[0]['states'][0]['r'][0]!r} m"


def table(title, rows):
    print(f'\n### {title}')
    print('| case | the reference reader (Orekit 13.1.9) | the mock (proposed rules) |')
    print('|---|---|---|')
    for label, a, b in rows: print(f'| {label} | {a} | {b} |')

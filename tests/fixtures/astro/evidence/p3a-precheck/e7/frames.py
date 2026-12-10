"""Point 5: the names the reference accepts in REF_FRAME, TIME_SYSTEM and CENTER_NAME, and what it does with an
unknown one, at reading and when the state is then used. The mock keeps every name as text and does not judge it."""
from cases import *


def frame_view(m):
    f = m.getMetadata().getReferenceFrame()
    cb = f.asCelestialBodyFrame(); orf = f.asOrbitRelativeFrame(); fr = f.asFrame()
    out = f'name "{f.getName()}", known as ' + (f'celestial-body frame {cb}' if cb is not None else f'orbit-relative frame {orf}' if orf is not None else 'nothing')
    out += f'; Orekit frame: {fr.getName() if fr is not None else "none"}'
    try:
        m.generateCartesianOrbit(); out += '; an orbit can be built'
    except jpype.JException as ex:
        out += '; building an orbit throws: ' + tidy(str(ex))[:70]
    return out


rows = []
for name in ('GCRF', 'EME2000', 'TEME', 'ICRF', 'ITRF2014', 'ITRF2020', 'ITRF2000', 'ITRF-93', 'ITRF93', 'ITRF1993', 'ITRF-97', 'ITRF', 'TOD', 'MOD', 'GRC', 'GTOD', 'TDR', 'MCI', 'J2000',
             'gcrf', 'Gcrf', 'RTN', 'TNW', 'FOO', 'GCRF 2', ''):
    data = OPM.replace('REF_FRAME = GCRF', 'REF_FRAME = ' + name)
    r = M.parse_opm(data)
    rows.append((f'`REF_FRAME = {name}`', ref_opm(data, frame_view), f"ok, refFrame \"{r['value']['metadata']['refFrame']}\"" if r['ok'] else mock_opm(data)))
table('REF_FRAME', rows)

rows = []
ts_view = lambda m: f'time system {m.getMetadata().getTimeSystem()}, EPOCH = {m.getData().getStateVectorBlock().getEpoch().toString()} (UTC)'
for name in ('UTC', 'TAI', 'TT', 'GPS', 'TDB', 'TCB', 'TCG', 'UT1', 'GMST', 'MET', 'MRT', 'SCLK', 'utc', 'Utc', 'QZSS', 'GST', 'FOO', ''):
    data = OPM.replace('TIME_SYSTEM = UTC', 'TIME_SYSTEM = ' + name)
    r = M.parse_opm(data)
    rows.append((f'`TIME_SYSTEM = {name}`', ref_opm(data, ts_view), f"ok, timeSystem \"{r['value']['metadata']['timeSystem']}\", epoch {r['value']['epoch']}" if r['ok'] else mock_opm(data)))
table('TIME_SYSTEM (the epoch text is 2024-03-20T12:00:00 in every case)', rows)

rows = []
c_view = lambda m: f'center name "{m.getMetadata().getCenter().getName()}", body {m.getMetadata().getCenter().getBody().getName() if m.getMetadata().getCenter().getBody() is not None else "none"}'
for name in ('EARTH', 'MOON', 'SUN', 'MARS', 'EARTH BARYCENTER', 'EARTH-MOON', 'SOLAR SYSTEM BARYCENTER', 'earth', 'STS 106', 'FOO'):
    data = OPM.replace('CENTER_NAME = EARTH', 'CENTER_NAME = ' + name)
    r = M.parse_opm(data)
    rows.append((f'`CENTER_NAME = {name}`', ref_opm(data, c_view), f"ok, centerName \"{r['value']['metadata']['centerName']}\"" if r['ok'] else mock_opm(data)))
table('CENTER_NAME', rows)

# an OEM with two segments in different time systems (the standard: TIME_SYSTEM must remain fixed within an OEM)
seg2 = OEM.split('META_START')[1].replace('2024-03-20T12', '2024-03-20T13').replace('TIME_SYSTEM = UTC', 'TIME_SYSTEM = TAI')
two = OEM + 'META_START' + seg2
print('\n### an OEM whose second segment has TIME_SYSTEM = TAI after a first in UTC')
print('- the reference:', ref_oem(two)); print('- the mock:', mock_oem(two))
two = OEM + 'META_START' + seg2.replace('TIME_SYSTEM = TAI', 'TIME_SYSTEM = UTC').replace('REF_FRAME = GCRF', 'REF_FRAME = EME2000').replace('OBJECT_ID = 2024-999A', 'OBJECT_ID = 2024-998B')
print('### an OEM whose second segment has another REF_FRAME and another OBJECT_ID')
print('- the reference:', ref_oem(two)); print('- the mock:', mock_oem(two))

"""Point 2: line forms. Each case is a small change of a valid OPM or OEM; the reference reader's reaction and the
mock's (the proposed rules, which follow the standard's section 7) side by side."""
from cases import *
sub = lambda a, b, base=OPM: base.replace(a, b)
ins = lambda after, line, base=OPM: base.replace(after + '\n', after + '\n' + line + '\n')
B = lambda t: t.encode('utf-8')

rows = []
def opm(label, data, show='x'): rows.append((label, ref_opm(data, show), mock_opm(data, show)))
def oem(label, data): rows.append((label, ref_oem(data), mock_oem(data)))

opm('the base OPM', OPM)
opm('`X=1935.684328945994 [km]` (no spaces round =)', sub('X = 1935', 'X=1935'))
opm('`X       =      1935.684328945994     [km]`', sub('X = 1935.684328945994 [km]', 'X       =      1935.684328945994     [km]'))
opm('four spaces before the keyword', sub('\nX = ', '\n    X = '))
opm('trailing spaces on every line', OPM.replace('\n', '   \n'))
opm('a TAB on each side of =', sub('X = 1935', 'X\t=\t1935'))
opm('a TAB between value and units', sub('5994 [km]', '5994\t[km]'))
opm('lower-case keyword `x = ...`', sub('\nX = ', '\nx = '))
opm('mixed case `Object_Name = STATION`', sub('OBJECT_NAME', 'Object_Name'), 'name')
opm('two assignments on a line `X = 1.0 Y = 2.0`', sub(XLINE + '\nY = 4580.815434390072 [km]', 'X = 1.0 Y = 2.0'))
opm('value with = inside (`OBJECT_NAME = A = B`)', sub('= STATION', '= A = B'), 'name')
opm('value with inner blanks (`OBJECT_NAME = SPACE   STATION`)', sub('= STATION', '= SPACE   STATION'), 'name')
opm('empty value `OBJECT_NAME =`', sub('OBJECT_NAME = STATION', 'OBJECT_NAME ='), 'name')
opm('empty value `X =`', sub(XLINE, 'X ='))
opm('a keyword twice with two values (`OBJECT_NAME = FIRST`, then `OBJECT_NAME = SECOND`)', sub('OBJECT_NAME = STATION\n', 'OBJECT_NAME = FIRST\nOBJECT_NAME = SECOND\n'), 'name')
opm('`X = 1.0 [km]`, then `X = 2.0 [km]`', sub(XLINE + '\n', 'X = 1.0 [km]\nX = 2.0 [km]\n'))
opm('unknown keyword `FOO = 1` after ORIGINATOR', ins('ORIGINATOR = PRECHECK', 'FOO = 1'))
opm('a keyword of another message (`X_DDOT = 1.0` after Z_DOT)', ins('Z_DOT = 3.0079058368505093 [km/s]', 'X_DDOT = 1.0'))
opm('a line that is no assignment (`hello`)', ins('ORIGINATOR = PRECHECK', 'hello'))
table('keyword = value lines', rows); rows = []

opm('no units at all', OPM.replace(' [km]', '').replace(' [km/s]', '').replace(' [kg]', ''))
opm('`[km]` without a blank before it', sub('5994 [km]', '5994[km]'))
opm('`X = 1935684.328945994 [m]` (another unit of length)', sub(XLINE, 'X = 1935684.328945994 [m]'))
opm('`X = 1935.684328945994 [km/s]` (wrong dimension)', sub(XLINE, 'X = 1935.684328945994 [km/s]'))
opm('`[KM]`', sub('5994 [km]', '5994 [KM]'))
opm('`[ km ]`', sub('5994 [km]', '5994 [ km ]'))
opm('`[]`', sub('5994 [km]', '5994 []'))
opm('`[furlong]`', sub('5994 [km]', '5994 [furlong]'))
opm('`SOLAR_RAD_COEFF = 1.5 [km]` (units on a pure number)', sub('COEFF = 1.5', 'COEFF = 1.5 [km]'))
opm('`SOLAR_RAD_COEFF = 1.5 [n/a]`', sub('COEFF = 1.5', 'COEFF = 1.5 [n/a]'))
opm('`OBJECT_NAME = STATION [km]` (units on a text)', sub('= STATION', '= STATION [km]'), 'name')
opm('`EPOCH = 2024-03-20T12:00:00 [s]`', sub('T12:00:00\nX', 'T12:00:00 [s]\nX'), 'epoch')
opm('`MASS = 1000.0 [g]`', sub('[kg]', '[g]'), lambda m: f'mass {float(m.getData().getMass())!r} kg')
table('units in square brackets (the reference at its default, ParsedUnitsBehavior.CONVERT_COMPATIBLE)', rows); rows = []

strict = ParserBuilder().withMu(GM).withParsedUnitsBehavior(jpype.JClass('org.orekit.files.ccsds.ndm.ParsedUnitsBehavior').STRICT_COMPLIANCE)
ignore = ParserBuilder().withMu(GM).withParsedUnitsBehavior(jpype.JClass('org.orekit.files.ccsds.ndm.ParsedUnitsBehavior').IGNORE_PARSED)
print('\n### the reference with its two other settings')
for label, data in (('`X = 1935684.328945994 [m]`', sub(XLINE, 'X = 1935684.328945994 [m]')), ('`X = 1935.684328945994 [km/s]`', sub(XLINE, 'X = 1935.684328945994 [km/s]')),
                    ('`[KM]`', sub('5994 [km]', '5994 [KM]'))):
    for nm, pb in (('STRICT_COMPLIANCE', strict), ('IGNORE_PARSED', ignore)):
        k, v = reaction(lambda: parse_opm(data, pb))
        print(f'- {label} with {nm}: ' + (f'ok, X = {float(v.getData().getStateVectorBlock().toTimeStampedPVCoordinates().getPosition().getX())!r} m' if k == 'ok' else tidy(v)))

c = 'COMMENT a comment'
opm('COMMENT after the version line', ins('CCSDS_OPM_VERS = 3.0', c), 'comments')
opm('COMMENT after CREATION_DATE (inside the header)', ins('CREATION_DATE = 2026-12-09T00:00:00', c), 'comments')
opm('COMMENT after ORIGINATOR (= start of the metadata)', ins('ORIGINATOR = PRECHECK', c), 'comments')
opm('COMMENT after OBJECT_NAME (inside the metadata)', ins('OBJECT_NAME = STATION', c), 'comments')
opm('COMMENT before EPOCH (= start of the state)', ins('TIME_SYSTEM = UTC', c), 'comments')
opm('COMMENT between X and Y (inside the state)', ins(XLINE, c), 'comments')
opm('COMMENT before MASS (= start of the spacecraft block)', ins('Z_DOT = 3.0079058368505093 [km/s]', c), 'comments')
opm('COMMENT between MASS and SOLAR_RAD_COEFF', ins('MASS = 1000.0 [kg]', c), 'comments')
opm('COMMENT as the last line', OPM + c + '\n', 'comments')
opm('COMMENT as the first line', c + '\n' + OPM, 'comments')
opm('COMMENT before a USER_DEFINED_ keyword', OPM + c + '\nUSER_DEFINED_A = 1\n', 'comments')
opm('a bare `COMMENT`', ins('CCSDS_OPM_VERS = 3.0', 'COMMENT'), 'comments')
opm('`COMMENTtext` (no blank)', ins('CCSDS_OPM_VERS = 3.0', 'COMMENTtext'), 'comments')
opm('`comment text` (lower case)', ins('CCSDS_OPM_VERS = 3.0', 'comment text'), 'comments')
opm('`COMMENT = text`', ins('CCSDS_OPM_VERS = 3.0', 'COMMENT = text'), lambda m: f'header comment "{m.getHeader().getComments().get(0)}"')
rows.append(('the text kept of `COMMENT   two   spaces  `', ref_opm(ins('CCSDS_OPM_VERS = 3.0', 'COMMENT   two   spaces  '), lambda m: f'"{m.getHeader().getComments().get(0)}"'),
             '"' + M.parse_opm(ins('CCSDS_OPM_VERS = 3.0', 'COMMENT   two   spaces  '))['value']['header']['comments'][0] + '"'))
table('COMMENT lines', rows); rows = []

opm('a blank line after every line', OPM.replace('\n', '\n\n'))
opm('lines of spaces only between the lines', OPM.replace('\n', '\n   \n'))
opm('three blank lines first', '\n\n\n' + OPM)
opm('no line end after the last line', OPM.rstrip('\n'))
opm('CR LF line ends', B(OPM.replace('\n', '\r\n')))
opm('CR alone as line end', B(OPM.replace('\n', '\r')))
opm('LF CR line ends', B(OPM.replace('\n', '\n\r')))
opm('a byte-order mark (EF BB BF) first', b'\xef\xbb\xbf' + B(OPM))
opm('a byte-order mark and CR LF', b'\xef\xbb\xbf' + B(OPM.replace('\n', '\r\n')))
opm('UTF-16 with its byte-order mark', OPM.encode('utf-16'))
opm('a non-ASCII letter in a comment (UTF-8)', B(ins('CCSDS_OPM_VERS = 3.0', 'COMMENT café')), 'comments')
opm('a non-ASCII letter in OBJECT_NAME', B(sub('= STATION', '= STATIÖN')), 'name')
opm('a line of 300 characters (a comment)', ins('CCSDS_OPM_VERS = 3.0', 'COMMENT ' + 'x' * 292), 'comments')
opm('`META_START` / `META_STOP` round the metadata of an OPM', sub('OBJECT_NAME', 'META_START\nOBJECT_NAME').replace('TIME_SYSTEM = UTC', 'TIME_SYSTEM = UTC\nMETA_STOP'))
table('blank lines, line ends, encodings, line length', rows); rows = []

for t in ('+1935.684328945994', '1935.', '.5', '1935', '1E3', '1e3', '1.0E+3', '1D3', '1935,684', '1_935.6', '0x1p3', '1935.6f', '1935.6d', 'NaN', 'Infinity', '-Infinity', '1e999', '1e-999',
          '0001935.684328945994', '1935.68432894599400000000000000000000001', '1 935.6', '١٢٣'):
    opm(f'`X = {t} [km]`', B(sub('X = 1935.684328945994', 'X = ' + t)))
table('number forms', rows); rows = []

for v in ('3.0', '3', '03.0', '3.00', '2.0', '1.0', '4.0', '2.1', '0.9', 'abc', ''):
    opm(f'`CCSDS_OPM_VERS = {v}`', sub('VERS = 3.0', 'VERS = ' + v), lambda m: f'version {float(m.getHeader().getFormatVersion())}')
for v in ('3.0', '2.0', '1.0', '4.0'):
    data = OEM.replace('VERS = 3.0', 'VERS = ' + v)
    rows.append((f'`CCSDS_OEM_VERS = {v}`', ref_oem(data, lambda m: f'version {float(m.getHeader().getFormatVersion())}'), mock_oem(data)))
acc = OEM.replace('3.0079058368505093\n', '3.0079058368505093 -0.0024 -0.0058 -0.0059\n')
rows.append(('`CCSDS_OEM_VERS = 1.0` with acceleration columns', ref_oem(acc.replace('VERS = 3.0', 'VERS = 1.0')), mock_oem(acc.replace('VERS = 3.0', 'VERS = 1.0'))))
opm('an OEM given to the OPM reader', OEM)
rows.append(('an OPM given to the OEM reader', ref_oem(OPM), mock_oem(OPM)))
opm('`CCSDS_OMM_VERS = 3.0` first', sub('CCSDS_OPM_VERS', 'CCSDS_OMM_VERS'))
opm('an XML OPM (`<?xml ...><opm ...>`)', '<?xml version="1.0" encoding="UTF-8"?>\n<opm id="CCSDS_OPM_VERS" version="3.0"></opm>\n')
opm('an empty text', '')
opm('ordinary prose', 'hello world\n')
table('version line and kind of message', rows); rows = []

MAN = 'MAN_EPOCH_IGNITION = 2024-03-20T13:00:00\nMAN_DURATION = 0.0 [s]\nMAN_DELTA_MASS = -1.0 [kg]\nMAN_REF_FRAME = RTN\nMAN_DV_1 = 0.001 [km/s]\nMAN_DV_2 = 0.0 [km/s]\nMAN_DV_3 = 0.0 [km/s]\n'
KEP = 'SEMI_MAJOR_AXIS = 6778.137 [km]\nECCENTRICITY = 0.001\nINCLINATION = 51.6 [deg]\nRA_OF_ASC_NODE = 20.0 [deg]\nARG_OF_PERICENTER = 60.0 [deg]\nTRUE_ANOMALY = 0.0 [deg]\nGM = 398600.4415 [km**3/s**2]\n'
grp = lambda m: f'mass {float(m.getData().getMass())!r}, maneuvers {m.getData().getNbManeuvers()}, Keplerian block {"present" if m.getData().getKeplerianElementsBlock() is not None else "absent"}'
no_sc = OPM.replace('MASS = 1000.0 [kg]\n', '').replace('SOLAR_RAD_COEFF = 1.5\n', '')
opm('a spacecraft block with SOLAR_RAD_COEFF only (no MASS, no maneuver)', OPM.replace('MASS = 1000.0 [kg]\n', ''), grp)
opm('no spacecraft block, no maneuver', no_sc, grp)
opm('no spacecraft block, one maneuver', no_sc + MAN, grp)
opm('MASS and two maneuvers', OPM + MAN + MAN, grp)
opm('a maneuver without MAN_DV_3', OPM + MAN.replace('MAN_DV_3 = 0.0 [km/s]\n', ''), grp)
opm('a maneuver with MAN_DURATION before MAN_EPOCH_IGNITION', OPM + 'MAN_DURATION = 0.0 [s]\n' + MAN.replace('MAN_DURATION = 0.0 [s]\n', ''), grp)
opm('a Keplerian block before MASS', OPM.replace('MASS =', KEP + 'MASS ='), grp)
opm('a Keplerian block with MEAN_ANOMALY for TRUE_ANOMALY', OPM.replace('MASS =', KEP.replace('TRUE_', 'MEAN_') + 'MASS ='), grp)
opm('a Keplerian block with both anomalies', OPM.replace('MASS =', KEP.replace('GM =', 'MEAN_ANOMALY = 0.0 [deg]\nGM =') + 'MASS ='), grp)
opm('a Keplerian block without GM', OPM.replace('MASS =', KEP.replace('GM = 398600.4415 [km**3/s**2]\n', '') + 'MASS ='), grp)
opm('a Keplerian block AFTER the spacecraft block', OPM + KEP, grp)
opm('a USER_DEFINED_ keyword before MASS', OPM.replace('MASS =', 'USER_DEFINED_A = 1\nMASS ='), grp)
table('conditional groups of an OPM (the reference shows: mass, number of maneuvers, Keplerian block)', rows); rows = []

L = OEM.splitlines()[12]
oem('the base OEM', OEM)
oem('several spaces between the columns', OEM.replace(L, L.replace(' ', '    ')))
oem('TABs between the columns', OEM.replace(L, L.replace(' ', '\t')))
oem('spaces before and after a data line', OEM.replace(L, '   ' + L + '   '))
oem('commas between the columns', OEM.replace(L, L.replace(' ', ',')))
oem('a line of 6 fields (one number missing)', OEM.replace(L, ' '.join(L.split()[:6])))
oem('a line of 8 fields', OEM.replace(L, L + ' 1.0'))
oem('a line of 10 fields (accelerations)', OEM.replace(L, L + ' -0.0024 -0.0058 -0.0059'))
oem('a line of 11 fields', OEM.replace(L, L + ' -0.0024 -0.0058 -0.0059 1.0'))
oem('units on a data line (`... [km]`)', OEM.replace(L, L + ' [km]'))
oem('`META_START` written `meta_start`', OEM.replace('META_START', 'meta_start'))
oem('`META_START = 1`', OEM.replace('META_START', 'META_START = 1'))
oem('`  META_START  ` with blanks round it', OEM.replace('META_START', '  META_START  '))
oem('a COMMENT between two data lines', OEM.replace(L + '\n', L + '\nCOMMENT in the data\n'))
oem('a COMMENT after META_STOP', OEM.replace('META_STOP\n', 'META_STOP\nCOMMENT data comment\n'))
oem('a COMMENT before META_START', OEM.replace('META_START\n', 'COMMENT early\nMETA_START\n'))
oem('a COMMENT before META_STOP', OEM.replace('META_STOP\n', 'COMMENT late\nMETA_STOP\n'))
oem('CR LF line ends', B(OEM.replace('\n', '\r\n')))
oem('a blank line after every line', OEM.replace('\n', '\n\n'))
table('OEM lines', rows)

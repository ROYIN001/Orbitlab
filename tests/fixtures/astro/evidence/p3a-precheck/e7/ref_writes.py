"""Point 11: what the reference WRITES that a reader here must accept although the planned writer does not produce it.
The reference's writers are run with several settings of its KVN generator (key padding width, units column) on the
sample content, and on an OEM written by its streaming writer with nothing set by hand; each output is described from
its own text and read by the mock."""
import re, collections
from e7ok import *
import mock_odm as M

opm = parse_opm(SAMPLES / 'mock.opm'); oem = parse_oem(SAMPLES / 'mock.oem')


def features(text):
    lines = text.splitlines()
    kv = [l for l in lines if re.match(r'[A-Z_0-9]+ *=', l)]
    pad = collections.Counter(l.index('=') for l in kv)
    units = collections.Counter(l.index('[') for l in kv if l.rstrip().endswith(']'))
    blank = [i + 1 for i, l in enumerate(lines) if not l.strip()]
    com = [l for l in lines if l.startswith('COMMENT')]
    data = [l for l in lines if re.match(r'\d{4}-', l)]
    nums = [w for l in data for w in l.split()[1:]]
    out = [f'{len(lines)} lines, longest {max(map(len, lines))} characters; line end {"CR LF" if chr(13) in text else "LF"}; last line ends with a line end: {text.endswith(chr(10))}',
           f'column of the = sign: {dict(pad)}; column of the [ of units: {dict(units) or "no units written"}',
           f'blank lines at lines {blank[:12]}{"..." if len(blank) > 12 else ""}',
           f'a comment line: {com[0]!r}' if com else 'no comment line',
           'epoch-valued lines: ' + '; '.join(l.replace(' ', '') for l in kv if re.search(r'= *\d{4}-\d\d-\d\dT', l))[:230]]
    if data:
        out.append(f'data lines: {len(data)}, fields per line {dict(collections.Counter(len(l.split()) for l in data))}, separator {"one blank" if all("  " not in l for l in data) else "several blanks"}, '
                   f'epoch form {data[0].split()[0]!r}; numbers in exponent form {sum(1 for w in nums if "E" in w)} of {len(nums)}, with a lower-case e {sum(1 for w in nums if "e" in w)}, '
                   f'with more than 16 digits {sum(1 for w in nums if sum(c.isdigit() for c in w.split("E")[0]) > 16)}, smallest exponent form {min((w for w in nums if "E" in w), key=lambda w: abs(float(w)), default="-")}, '
                   f'largest fixed form {max((w for w in nums if "E" not in w), key=lambda w: abs(float(w)), default="-")}')
    return out


def report(label, text, kind):
    print(f'\n### {label}')
    for f in features(text): print('-', f)
    r = (M.parse_opm if kind == 'opm' else M.parse_oem)(text)
    print('- the mock reads it:', 'ok' if r['ok'] else r['error'])
    return r


for pad, col in ((0, 0), (18, 0), (25, 60), (40, 90)):
    sw = StringWriter(); WriterBuilder().buildOpmWriter().writeMessage(KvnGenerator(sw, pad, 'x.opm', 1.0, col), opm)
    report(f'OPM written by the reference, KvnGenerator(padding width {pad}, units column {col})', str(sw.toString()), 'opm')
for pad, col in ((0, 0), (20, 0), (25, 60)):
    sw = StringWriter(); WriterBuilder().buildOemWriter().writeMessage(KvnGenerator(sw, pad, 'x.oem', 1.0, col), oem)
    report(f'OEM written by the reference, KvnGenerator(padding width {pad}, units column {col})', str(sw.toString()), 'oem')
print('\n(the reference\'s own defaults: OpmWriter.KVN_PADDING_WIDTH =', jpype.JClass('org.orekit.files.ccsds.ndm.odm.opm.OpmWriter').KVN_PADDING_WIDTH,
      ', OemWriter.KVN_PADDING_WIDTH =', jpype.JClass('org.orekit.files.ccsds.ndm.odm.oem.OemWriter').KVN_PADDING_WIDTH, ')')

# the streaming writer with a header that has no creation date, and small / large numbers (accelerations of a high orbit)
name, a, e, inc, raan, argp, nu, days = ORBITS[3]                     # geostationary: accelerations of 2e-4 km/s^2, positions of 4e4 km
o = orbit(a, e, inc, raan, argp, nu)
sw = StringWriter()
header = OdmHeader(); header.setOriginator('PRECHECK'); header.setFormatVersion(3.0); header.setMessageId('E7-0003'); header.setClassification('public')
md = OemMetadata(7)
md.setObjectName('GEO'); md.setObjectID('2024-998A'); md.setTimeSystem(TimeSystem.TAI)
md.setCenter(BodyFacade('EARTH', CelestialBodyFactory.getEarth())); md.setReferenceFrame(FrameFacade.map(FramesFactory.getEME2000()))
w = StreamingOemWriter(KvnGenerator(sw, 20, 'geo.oem', 1.0, 0), WriterBuilder().buildOemWriter(), header, md, False, True)
p = propagator(o, dict(levels(name))['D'], 1e-9)
p.setStepHandler(600.0, w.newSegment()); p.propagate(t0.shiftedBy(0.123456789).shiftedBy(6 * 3600.0)); w.close()
text = str(sw.toString())
r = report('OEM written by the reference\'s streaming writer: no creation date set, MESSAGE_ID and CLASSIFICATION set, TIME_SYSTEM = TAI, REF_FRAME = EME2000, accelerations', text, 'oem')
print('- its first lines:'); print('\n'.join('      ' + l for l in text.splitlines()[:17])[:2300])
(OUT / 'reference-streaming.oem').write_text(text)

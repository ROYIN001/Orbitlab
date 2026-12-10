"""E-7 pre-check: a MOCK reader and writer of CCSDS OPM and OEM messages in KVN, in plain Python, following the proposed
rules exactly. It stands in for the future TypeScript module src/astro/tools/odm.ts as a measuring device (it is not the
product and is not in the repository). Shapes follow the draft interface: dicts with the interface's field names; a
two-part date is (a, b); a state is {'r': (x, y, z), 'v': (x, y, z)} in metres and m/s.
WRONG is a set of switches that turn on deliberately wrong variants (see wrong.py); empty = the proposed rules."""
import math, re
from datetime import date
from fractions import Fraction

WRONG = set()


class OdmError(Exception):
    def __init__(self, line, code, text):
        super().__init__(f'line {line}: {code}: {text}'); self.line, self.code, self.text = line, code, text


# ---------------------------------------------------------------- numbers (point 3)
def canon(x):
    """finite x != 0 -> (s, p): s the shortest digit string (no leading or trailing zero) with |x| == 0.s * 10**p"""
    m, e = ('%.14e' % abs(x) if '15-digits' in WRONG else repr(abs(x))), 0
    if 'e' in m: m, e = m.split('e'); e = int(e)
    i, _, f = m.partition('.')
    s = (i + f).lstrip('0')
    return s.rstrip('0'), len(i) + e - (len(i + f) - len(s))


def num_text(x, k=0):
    """the text of x / 10**k (k = 3: metres written as km) without any arithmetic on x"""
    if not math.isfinite(x): raise OdmError(0, 'not-finite', repr(x))
    sign = '-' if math.copysign(1.0, x) < 0 else ''
    if x == 0: return sign + '0.0'
    if 'naive-scale' in WRONG: x, k = x / 10 ** k, 0
    s, p = canon(x); q = p - k
    if -2 <= q <= 0: t = '0.' + '0' * -q + s
    elif 1 <= q <= 21: t = s + '0' * (q - len(s)) + '.0' if len(s) <= q else s[:q] + '.' + s[q:]
    else: t = s[0] + '.' + (s[1:] or '0') + 'E' + str(q - 1)
    return sign + t


NUM = re.compile(r'([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$')
LENIENT = re.compile(r'[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?')


def num_of(text, k=0, line=0):
    """the double of text * 10**k: the decimal point is moved in the text, then ONE conversion"""
    if 'unit-in-number-lenient' in WRONG:          # like JavaScript's parseFloat: the leading number, the rest ignored
        m = LENIENT.match(text)
        if m: text = m.group(0)
    m = NUM.match(text)
    if not m: raise OdmError(line, 'bad-number', text)
    sign, i, f, e = m.group(1), m.group(2), m.group(3) or '', int(m.group(4) or 0)
    if 'km-as-m' in WRONG: k = 0
    x = float(sign + i + f + 'e' + str(e - len(f) + k)) if 'naive-scale' not in WRONG else float(text) * 10 ** k
    if not math.isfinite(x): raise OdmError(line, 'not-finite', text)
    return x


# ---------------------------------------------------------------- epochs (point 4): a mock of E-0's parseIso and isoOf
ISO = re.compile(r'(\d{4})-(?:(\d{2})-(\d{2})|(\d{3}))T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$')
JD_OF_ORDINAL_0 = 1721424.5


def parse_iso(text, line=0):
    m = ISO.match(text)
    try:
        if not m: raise ValueError
        y, h, mi, s = int(m.group(1)), int(m.group(5)), int(m.group(6)), float(m.group(7))
        if m.group(4):
            doy = int(m.group(4)) + ('doy-off-by-one' in WRONG)
            n = date(y, 1, 1).toordinal() + doy - 1
            if doy < 1 or date.fromordinal(n).year != y: raise ValueError
        else:
            n = date(y, int(m.group(2)), int(m.group(3))).toordinal()
        if h > 23 or mi > 59 or s >= 60: raise ValueError
    except ValueError:
        raise OdmError(line, 'bad-epoch', text) from None
    return (n + JD_OF_ORDINAL_0, (60 * (60 * h + mi) + s) / 86400)


def iso_of(t, decimals=9, trim=True):
    """'YYYY-MM-DDThh:mm:ss.d...' of a two-part date split in any way, rounded to `decimals` places and carried
    (exact arithmetic here: the mock is a measuring device); trim removes trailing zeros of the fraction"""
    if not (math.isfinite(t[0]) and math.isfinite(t[1])): raise OdmError(0, 'not-finite', repr(t))
    unit = 10 ** decimals
    ticks = math.floor((Fraction(t[0]) + Fraction(t[1]) - Fraction(JD_OF_ORDINAL_0)) * 86400 * unit + Fraction(1, 2))
    n, rem = divmod(ticks, 86400 * unit)
    sec, frac = divmod(rem, unit)
    if not 1 <= n <= 3652059: raise OdmError(0, 'bad-epoch', repr(t))
    d = date.fromordinal(n)
    text = f'{d.year:04d}-{d.month:02d}-{d.day:02d}T{sec // 3600:02d}:{sec // 60 % 60:02d}:{sec % 60:02d}'
    f = f'{frac:0{decimals}d}' if decimals else ''
    if trim: f = f.rstrip('0')
    return text + ('.' + f if f else '')


# ---------------------------------------------------------------- the standard's tables (CCSDS 502.0-B-3, tables 3-1..3-3, 5-2, 5-3)
# (keyword, block, mandatory)   blocks carry the comment rule: COMMENT lines only before the first keyword of a block
HEADER = [('CLASSIFICATION', 'header', 0), ('CREATION_DATE', 'header', 1), ('ORIGINATOR', 'header', 1), ('MESSAGE_ID', 'header', 0)]
META = [('OBJECT_NAME', 'meta', 1), ('OBJECT_ID', 'meta', 1), ('CENTER_NAME', 'meta', 1), ('REF_FRAME', 'meta', 1),
        ('REF_FRAME_EPOCH', 'meta', 0), ('TIME_SYSTEM', 'meta', 1)]
OEM_META = META + [('START_TIME', 'meta', 1), ('USEABLE_START_TIME', 'meta', 0), ('USEABLE_STOP_TIME', 'meta', 0),
                   ('STOP_TIME', 'meta', 1), ('INTERPOLATION', 'meta', 0), ('INTERPOLATION_DEGREE', 'meta', 0)]
STATE = ['EPOCH', 'X', 'Y', 'Z', 'X_DOT', 'Y_DOT', 'Z_DOT']
KEPLER = ['SEMI_MAJOR_AXIS', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'TRUE_ANOMALY', 'GM']
SPACECRAFT = ['MASS', 'SOLAR_RAD_AREA', 'SOLAR_RAD_COEFF', 'DRAG_AREA', 'DRAG_COEFF']
COV = ['COV_REF_FRAME'] + [f'C{a}_{b}' for i, a in enumerate(('X', 'Y', 'Z', 'X_DOT', 'Y_DOT', 'Z_DOT'))
                           for b in ('X', 'Y', 'Z', 'X_DOT', 'Y_DOT', 'Z_DOT')[:i + 1]]
MAN = ['MAN_EPOCH_IGNITION', 'MAN_DURATION', 'MAN_DELTA_MASS', 'MAN_REF_FRAME', 'MAN_DV_1', 'MAN_DV_2', 'MAN_DV_3']
OPM_DATA = ([(k, 'state', 1) for k in STATE] + [(k, 'kepler', 2) for k in KEPLER] + [(k, 'spacecraft', 0) for k in SPACECRAFT]
            + [(k, 'cov', 0 if k == 'COV_REF_FRAME' else 2) for k in COV] + [(k, 'man', 2) for k in MAN] + [('USER_DEFINED_', 'user', 0)])
OEM_KEYS = {k for k, _, _ in HEADER + OEM_META} | {'CCSDS_OEM_VERS', 'META_START', 'META_STOP', 'COVARIANCE_START', 'COVARIANCE_STOP', 'EPOCH', 'COV_REF_FRAME'}
UNITS = {'X': 'km', 'Y': 'km', 'Z': 'km', 'X_DOT': 'km/s', 'Y_DOT': 'km/s', 'Z_DOT': 'km/s', 'MASS': 'kg', 'SOLAR_RAD_AREA': 'm**2', 'DRAG_AREA': 'm**2'}
FIELD = {'MASS': 'mass', 'SOLAR_RAD_AREA': 'solarRadArea', 'SOLAR_RAD_COEFF': 'solarRadCoeff', 'DRAG_AREA': 'dragArea', 'DRAG_COEFF': 'dragCoeff',
         'OBJECT_NAME': 'objectName', 'OBJECT_ID': 'objectId', 'CENTER_NAME': 'centerName', 'REF_FRAME': 'refFrame', 'REF_FRAME_EPOCH': 'refFrameEpoch',
         'TIME_SYSTEM': 'timeSystem', 'START_TIME': 'startTime', 'USEABLE_START_TIME': 'useableStartTime', 'USEABLE_STOP_TIME': 'useableStopTime',
         'STOP_TIME': 'stopTime', 'INTERPOLATION': 'interpolation', 'INTERPOLATION_DEGREE': 'interpolationDegree',
         'CLASSIFICATION': 'classification', 'CREATION_DATE': 'creationDate', 'ORIGINATOR': 'originator', 'MESSAGE_ID': 'messageId'}
VERSIONS = ('1.0', '2.0', '3.0')
KVN = re.compile(r'[ ]*([A-Z][A-Z0-9_]*)[ ]*=[ ]*(.*?)[ ]*$')
COMMENT = re.compile(r'[ ]*COMMENT(?:[ ]+(.*?))?[ ]*$')
UNIT = re.compile(r'(.*?)[ ]+\[([^\[\] ]*)\]$')


# ---------------------------------------------------------------- reading
def lines_of(text):
    """(line number, text) of the non-blank lines; line ends CR LF, LF CR, LF or CR; one leading byte-order mark is skipped"""
    if text[:1] == '﻿': text = text[1:]
    out = []
    for n, raw in enumerate(re.split(r'\r\n|\n\r|\n|\r', text), 1):
        if raw.strip(' '):
            if re.search(r'[^\x20-\x7e]', raw): raise OdmError(n, 'bad-line', 'a character outside printable ASCII')
            out.append((n, raw))
    return out


def kvn_block(lines, i, table, stops=(), known=('CCSDS_OPM_VERS',)):
    """Read keyword and comment lines from lines[i] on, until a line whose keyword is in `stops` or the end, enforcing the
    table's order, the comment places, the mandatory keywords and the all-or-nothing groups.
    Returns (entries [(line, key, value, block)], with comments as key 'COMMENT' in the block of the keyword after them, i).
    A value is read (number, epoch) when its line is read, so that faults are reported in reading order."""
    rank = {k: j for j, (k, _, _) in enumerate(table)}
    block = {k: b for k, b, _ in table}
    entries, pending, pos, last_block, seen, first_pending = [], [], -1, None, set(), i
    while i < len(lines):
        n, raw = lines[i]
        c = COMMENT.match(raw)
        if c:
            if not pending: first_pending = i
            pending.append((n, c.group(1) or '')); i += 1; continue
        m = KVN.match(raw)
        key = m.group(1) if m else raw.strip(' ')
        if key in stops: break
        if not m: raise OdmError(n, 'bad-line', raw[:40])
        k = 'USER_DEFINED_' if key.startswith('USER_DEFINED_') and 'USER_DEFINED_' in rank else 'TRUE_ANOMALY' if key == 'MEAN_ANOMALY' else key
        if k not in rank: raise OdmError(n, 'keyword-out-of-place' if k in known else 'unknown-keyword', key)
        r, b = rank[k], block[k]
        new_man = k == MAN[0] and pos == rank[MAN[-1]]
        if new_man: seen -= set(MAN)
        if r <= pos and not new_man and k != 'USER_DEFINED_': raise OdmError(n, 'keyword-out-of-place', key)
        if b == 'man' and r != (rank[MAN[0]] if pos < rank[MAN[0]] or new_man else pos + 1):
            raise OdmError(n, 'missing-keyword', MAN[0] if pos < rank[MAN[0]] or new_man else table[pos + 1][0])
        if pending and ((b == last_block and not new_man) or b == 'user'): raise OdmError(pending[0][0], 'keyword-out-of-place', 'COMMENT')
        if m.group(2) == '': raise OdmError(n, 'missing-keyword', key + ' has no value')
        entries += [(pn, 'COMMENT', t, b) for pn, t in pending] + [(n, key, read_value(n, key, m.group(2)), b)]
        pending = []; seen.add(k); pos, last_block = r, b; i += 1
    if pending:
        if not stops: raise OdmError(pending[0][0], 'keyword-out-of-place', 'COMMENT')
        i = first_pending                              # comments before a stop keyword belong to what follows
    end = lines[i][0] if i < len(lines) else (lines[-1][0] + 1 if lines else 1)
    for k, b, mandatory in table:
        if k not in seen and (mandatory == 1 or (mandatory == 2 and any(block[s] == b and s != 'COV_REF_FRAME' for s in seen))):
            raise OdmError(end, 'missing-keyword', k if k != 'TRUE_ANOMALY' else 'TRUE_ANOMALY or MEAN_ANOMALY')
    return entries, i


def read_value(n, key, value):
    """the value of an interpreted keyword: an epoch, a number with optional units in square brackets (which must be the
    standard's for that keyword), an integer; any other value stays text"""
    if key in ('EPOCH', 'START_TIME', 'STOP_TIME', 'USEABLE_START_TIME', 'USEABLE_STOP_TIME'): return parse_iso(value, n)
    if key in ('CREATION_DATE', 'REF_FRAME_EPOCH'): parse_iso(value, n)
    elif key == 'INTERPOLATION_DEGREE':
        if not re.fullmatch(r'[+-]?\d+', value): raise OdmError(n, 'bad-number', value)
        return int(value)
    elif key in STATE or key in SPACECRAFT:
        u = UNIT.match(value)
        if 'unit-in-number' in WRONG or 'unit-in-number-lenient' in WRONG: u = None
        if u:
            if UNITS.get(key) != u.group(2): raise OdmError(n, 'bad-unit', value)
            value = u.group(1)
        return num_of(value, 3 if key in STATE else 0, n)
    return value


def version_of(lines, kind):
    if not lines: raise OdmError(1, 'not-an-odm', 'empty')
    n, raw = lines[0]
    m = KVN.match(raw)
    if not m or m.group(1) != f'CCSDS_{kind}_VERS': raise OdmError(n, 'not-an-odm', raw[:40])
    if m.group(2) not in VERSIONS: raise OdmError(n, 'unsupported-version', m.group(2))
    return m.group(2)


def fields_of(entries, block, extra=None):
    """the keywords of one block as the interface's fields, and its comments"""
    out = dict(extra or {}, comments=[v for _, key, v, b in entries if key == 'COMMENT' and b == block])
    out.update({FIELD[key]: v for _, key, v, b in entries if b == block and key != 'COMMENT'})
    return out


def parse_opm_or_raise(text):
    lines = lines_of(text)
    version = version_of(lines, 'OPM')
    entries, _ = kvn_block(lines, 1, HEADER + META + OPM_DATA)
    d = {key: v for _, key, v, _ in entries}
    opm = {'header': fields_of(entries, 'header', {'version': version}), 'metadata': fields_of(entries, 'meta'),
           'comments': [v for _, key, v, b in entries if key == 'COMMENT' and b == 'state'], 'epoch': d['EPOCH'],
           'state': {'r': (d['X'], d['Y'], d['Z']), 'v': (d['X_DOT'], d['Y_DOT'], d['Z_DOT'])}}
    if any(b == 'spacecraft' for _, _, _, b in entries): opm['spacecraft'] = fields_of(entries, 'spacecraft')
    if MAN[0] in d and 'MASS' not in d and version == '3.0': raise OdmError(lines[-1][0] + 1, 'missing-keyword', 'MASS')
    opm['other'] = [{'key': key, 'value': v} for _, key, v, b in entries if b in ('kepler', 'cov', 'man', 'user')]
    return opm


def parse_oem_or_raise(text):
    lines = lines_of(text)
    version = version_of(lines, 'OEM')
    entries, i = kvn_block(lines, 1, HEADER, ('META_START',) + tuple(k for k, _, _ in OEM_META), OEM_KEYS)
    header, segments = fields_of(entries, 'header', {'version': version}), []
    while i < len(lines):
        n, raw = lines[i]
        if raw.strip(' ') != 'META_START':
            raise OdmError(n, *(('keyword-out-of-place', 'COMMENT') if COMMENT.match(raw) else ('missing-keyword', 'META_START')))
        entries, i = kvn_block(lines, i + 1, OEM_META, ('META_STOP',), OEM_KEYS)
        if i >= len(lines): raise OdmError(lines[-1][0] + 1, 'missing-keyword', 'META_STOP')
        if COMMENT.match(lines[i][1]): raise OdmError(lines[i][0], 'keyword-out-of-place', 'COMMENT')
        md = fields_of(entries, 'meta')
        if 'interpolation' in md and 'interpolationDegree' not in md: raise OdmError(lines[i][0], 'missing-keyword', 'INTERPOLATION_DEGREE')
        if segments and md['timeSystem'] != segments[0]['metadata']['timeSystem']: raise OdmError(lines[i][0], 'time-system-changes', md['timeSystem'])
        seg = {'metadata': md, 'comments': [], 'states': [], 'covarianceText': []}
        i += 1
        while i < len(lines) and COMMENT.match(lines[i][1]): seg['comments'].append(COMMENT.match(lines[i][1]).group(1) or ''); i += 1
        last = None
        while i < len(lines):
            n, raw = lines[i]
            w = raw.split()
            if w[0] in ('META_START', 'COVARIANCE_START'): break
            if COMMENT.match(raw) or KVN.match(raw): raise OdmError(n, 'keyword-out-of-place', w[0])
            if len(w) not in (7, 10): raise OdmError(n, 'bad-line', f'{len(w)} fields')
            t = parse_iso(w[0], n)
            x = [num_of(s, 3, n) for s in w[1:]]
            if 'swap-rv' in WRONG: x[0:6] = x[3:6] + x[0:3]
            if last is not None and not t > last and 'accept-unordered' not in WRONG: raise OdmError(n, 'not-ascending', w[0])
            if not md['startTime'] <= t <= md['stopTime']: raise OdmError(n, 'outside-segment-span', w[0])
            st = {'t': t, 'r': tuple(x[0:3]), 'v': tuple(x[3:6])}
            if len(x) == 9: st['a'] = tuple(x[6:9])
            seg['states'].append(st); last = t; i += 1
        if not seg['states']: raise OdmError(lines[i][0] if i < len(lines) else lines[-1][0] + 1, 'empty-segment', '')
        if i < len(lines) and lines[i][1].strip(' ') == 'COVARIANCE_START':
            j = i + 1
            while j < len(lines) and lines[j][1].strip(' ') != 'COVARIANCE_STOP': j += 1
            if j == len(lines): raise OdmError(lines[-1][0] + 1, 'missing-keyword', 'COVARIANCE_STOP')
            seg['covarianceText'] = [raw.strip(' ') for _, raw in lines[i + 1:j]]; i = j + 1
        segments.append(seg)
    if not segments: raise OdmError(lines[-1][0] + 1, 'missing-keyword', 'META_START')
    return {'header': header, 'segments': segments}


# ---------------------------------------------------------------- writing (always version 3.0)
def header_lines(kind, h):
    out = [f'CCSDS_{kind}_VERS = 3.0'] + ['COMMENT ' + c for c in h.get('comments', [])]
    return out + [f'{k} = {h[FIELD[k]]}' for k, _, _ in HEADER if h.get(FIELD[k]) is not None]


def meta_lines(md, table):
    out = ['COMMENT ' + c for c in md.get('comments', [])]
    for k, _, _ in table:
        v = md.get(FIELD[k])
        if v is not None: out.append(f'{k} = {iso_of(v) if isinstance(v, tuple) else v}')
    return out


def write_opm_or_raise(m):
    out = header_lines('OPM', m['header']) + meta_lines(m['metadata'], META) + ['COMMENT ' + c for c in m.get('comments', [])]
    out.append('EPOCH = ' + iso_of(m['epoch']))
    out += [f'{k} = {num_text(x, 3)} [{UNITS[k]}]' for k, x in zip(STATE[1:], m['state']['r'] + m['state']['v'])]
    sc = m.get('spacecraft') or {}
    craft = ['COMMENT ' + c for c in sc.get('comments', [])]
    craft += [f'{k} = {num_text(sc[FIELD[k]])}' + (f' [{UNITS[k]}]' if k in UNITS else '') for k in SPACECRAFT if sc.get(FIELD[k]) is not None]
    other = [e['key'] + (' = ' if e['key'] != 'COMMENT' else ' ') + e['value'] for e in m.get('other', [])]
    keys = [e['key'] for e in m.get('other', [])]
    split = next((j for j in range(len(keys)) if not any(k in KEPLER + ['MEAN_ANOMALY'] for k in keys[j:])), len(keys))
    return finish(out + other[:split] + craft + other[split:], parse_opm_or_raise)


def write_oem_or_raise(m):
    out = header_lines('OEM', m['header'])
    for seg in m['segments']:
        out += ['META_START'] + meta_lines(seg['metadata'], OEM_META) + ['META_STOP'] + ['COMMENT ' + c for c in seg.get('comments', [])]
        for s in seg['states']:
            out.append(' '.join([iso_of(s['t'])] + [num_text(x, 3) for x in s['r'] + s['v'] + s.get('a', ())]))
        if seg.get('covarianceText'): out += ['COVARIANCE_START'] + list(seg['covarianceText']) + ['COVARIANCE_STOP']
    return finish(out, parse_oem_or_raise)


def finish(out, check):
    """the writer refuses what its own reader refuses: the text is read back before it is returned"""
    for n, line in enumerate(out, 1):
        if len(line) > 254 or re.search(r'[^\x20-\x7e]', line): raise OdmError(n, 'bad-line', 'longer than 254 characters' if len(line) > 254 else 'a character outside printable ASCII')
    text = '\n'.join(out) + '\n'
    if 'no-self-check' not in WRONG: check(text)
    return text


def result(fn, arg):
    try:
        return {'ok': True, 'value': fn(arg)}
    except OdmError as ex:
        return {'ok': False, 'error': {'line': ex.line, 'code': ex.code, 'text': ex.text}}


def parse_opm(text): return result(parse_opm_or_raise, text)
def parse_oem(text): return result(parse_oem_or_raise, text)
def write_opm(m): return result(write_opm_or_raise, m)
def write_oem(m): return result(write_oem_or_raise, m)

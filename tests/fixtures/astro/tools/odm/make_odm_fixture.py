"""P3-E7 fixture: the orbit data messages (OPM and OEM, KVN) of src/astro/tools/odm.ts.

    python3 -m venv astro-venv && astro-venv/bin/pip install -r tests/fixtures/astro/trajectories/requirements-orekit.txt
    PYTHONDONTWRITEBYTECODE=1 astro-venv/bin/python -B make_odm_fixture.py <orekit-data zip>

The zip is the archive of https://gitlab.orekit.org/orekit/orekit-data at the commit COMMIT below (its comment holds the
commit id, which is checked), as for tests/fixtures/astro/trajectories/make_trajectories.py. Java 17 or later must be on
the path. Nothing machine-specific is written: the generator finds the repository by its own path. It uses pyerfa, numpy
and Orekit 13.1.9 (orekit_jpype), and EDGES of tests/fixtures/astro/evidence/p3a-precheck/e7/sample.py (imported, found
from this file's own path).

Writes beside this script, every file by this script and none by hand (LF line ends only):
  odm.json                    compact (separators (',', ':')), every float with 17 significant digits; see `layout` in it
  base.opm, base.oem          two minimal messages: 17 and 15 lines
  written.opm, written.oem    this script's writer's text of the full messages `opm` and `oem` of odm.json
  reference.opm, reference.oem  the same content written by Orekit 13.1.9 (WriterBuilder, KVN: padding 25, units column 60)
  broken/                     41 files, each base.opm or base.oem with one change

This script holds its own writer and reader of the two messages, by the rules of the task's text (Task 4 of the plan, with
"Settled on 2026-12-10"). Its number and epoch functions are those of tests/fixtures/astro/evidence/p3a-precheck/e7/
mock_odm.py (copied, marked); its reader and writer are written again from the text, which is not what that mock does in
nine places (listed at the head of the reader below).

The draws, in order, from numpy default_rng(20261209): 1,000 magnitudes 10^U(-3, 9) with the signs of a random
permutation of 500 negative and 500 positive; 1,000 raw bit patterns (uint64 as float64; the non-finite ones redrawn
until 1,000 are finite); then, for `epochs`, per text in turn: the day (an MJD from 1960-01-01 to 2100-12-31), the form
(calendar or day of year), Z or not, the count of decimals (0 to 9), the hour, the minute, the second, the fraction's
digits, and whether the last digits are zeroed; then, for `dates`, 200 days (the same span) and 200 fractions from rng.random().

Before it writes, the generator asserts every count of the task's row `the fixture is whole` (2,044 numbers; 300 epoch
texts; 200 dates; 41 broken files; 14 distinct codes among them); that each broken file gets from its own reader exactly
the code, and the line where the task's table pins one; that base.opm has 17 lines and base.oem 15; that the writer's text
of `opm` and `oem` reads back to the same content (every number bit for bit); that every number of `numbers` comes back
through its text at both shifts; that its reader reads Orekit's files and the two readings are one step apart at most;
and that the files are under 1 MB.
"""
import hashlib, json, math, re, struct, sys, tempfile, zipfile
sys.dont_write_bytecode = True
from collections import Counter
from datetime import date
from fractions import Fraction
from importlib.metadata import version as pkg_version
from pathlib import Path
import numpy as np
import erfa

HERE = Path(__file__).resolve().parent
ASTRO = HERE.parent.parent
E7 = ASTRO / 'evidence' / 'p3a-precheck' / 'e7'
sys.path.insert(0, str(E7))
from sample import EDGES  # noqa: E402  the 44 edge values of the number rule (zero, 1e-7, 1.5e21, powers of ten, subnormals ...)

SEED = 20261209
COMMIT = '2d6edc9118983d95c51303df05db16ada90b7ee2'
GFC = ASTRO / 'gravity' / 'EGM2008-to-20.gfc'
GFC_SHA256 = 'a11a7dcc6fb9760783819655d195e5459522f7b1f96438ff2550754399b18621'
GFC_NAME = 'pf16-egm2008-to-20.gfc'
GM_FIELD = 398600441500000.0
STATION = ASTRO / 'trajectories' / 'orekit-station.json'
MASS, SRP_AREA, CR, DRAG_AREA, CD = 1000.0, 10.0, 1.5, 10.0, 2.2
MAX_SIZE = 1024 * 1024


class OdmError(Exception):
    def __init__(self, line, code, text):
        super().__init__(f'line {line}: {code}: {text}')
        self.line, self.code, self.text = line, code, text


# ======================================================================================================================
# numbers (the task's "Numbers: a state comes back bit for bit"); canon and num_text are those of mock_odm.py
# ======================================================================================================================
def canon(x):
    """finite x != 0 -> (s, p): s the shortest digit string (no leading or trailing zero) with |x| == 0.s * 10**p.
    From mock_odm.py (E-7 pre-check)."""
    m, e = repr(abs(x)), 0
    if 'e' in m:
        m, e = m.split('e'); e = int(e)
    i, _, f = m.partition('.')
    s = (i + f).lstrip('0')
    return s.rstrip('0'), len(i) + e - (len(i + f) - len(s))


def num_text(x, k=0):
    """Writing x with shift k: the text of x / 10**k by the task's steps 1 to 6, with no arithmetic on x. From mock_odm.py."""
    if not math.isfinite(x): raise OdmError(0, 'not-finite', repr(x))
    sign = '-' if math.copysign(1.0, x) < 0 else ''
    if x == 0: return sign + '0.0'
    s, p = canon(x); q = p - k
    if -2 <= q <= 0: t = '0.' + '0' * -q + s
    elif 1 <= q <= 21: t = s + '0' * (q - len(s)) + '.0' if len(s) <= q else s[:q] + '.' + s[q:]
    else: t = s[0] + '.' + (s[1:] or '0') + 'E' + str(q - 1)
    return sign + t


NUM = re.compile(r'([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?', re.ASCII)


def num_of(text, k=0, line=0):
    """Reading a token with shift k: the decimal point moved in the text, then ONE conversion. From mock_odm.py."""
    m = NUM.fullmatch(text)
    if not m: raise OdmError(line, 'bad-number', text)
    sign, i, f, e = m.group(1), m.group(2), m.group(3) or '', int(m.group(4) or 0)
    x = float(sign + i + f + 'e' + str(e - len(f) + k))
    if not math.isfinite(x): raise OdmError(line, 'not-finite', text)
    return x


# ======================================================================================================================
# epochs: a mock of calendar.ts's parseIso and isoOf (from mock_odm.py; fullmatch and ASCII digits)
# ======================================================================================================================
ISO = re.compile(r'(\d{4})-(?:(\d{2})-(\d{2})|(\d{3}))T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?', re.ASCII)
JD_OF_ORDINAL_0 = 1721424.5


def parse_iso(text, line=0):
    """{'a': the Julian date of 0 h of the day, 'b': the fraction of the day}; b is (60 * (60 * h + mi) + s) / 86400 as
    calendar.ts forms it. A seconds field of 60 or more is refused."""
    m = ISO.fullmatch(text)
    try:
        if not m: raise ValueError
        y, h, mi, s = int(m.group(1)), int(m.group(5)), int(m.group(6)), float(m.group(7))
        if m.group(4):
            doy = int(m.group(4))
            n = date(y, 1, 1).toordinal() + doy - 1
            if doy < 1 or date.fromordinal(n).year != y: raise ValueError
        else:
            n = date(y, int(m.group(2)), int(m.group(3))).toordinal()
        if h > 23 or mi > 59 or s >= 60: raise ValueError
    except ValueError:
        raise OdmError(line, 'bad-epoch', text) from None
    return {'a': n + JD_OF_ORDINAL_0, 'b': (60 * (60 * h + mi) + s) / 86400}


def iso_of(t, decimals=9, trim=True):
    """'YYYY-MM-DDThh:mm:ss.d...' of a two-part date, rounded to `decimals` places and carried (exact arithmetic);
    trim removes the trailing zeros of the fraction and a bare point. From mock_odm.py."""
    if not (math.isfinite(t['a']) and math.isfinite(t['b'])): raise OdmError(0, 'not-finite', repr(t))
    unit = 10 ** decimals
    ticks = math.floor((Fraction(t['a']) + Fraction(t['b']) - Fraction(JD_OF_ORDINAL_0)) * 86400 * unit + Fraction(1, 2))
    n, rem = divmod(ticks, 86400 * unit)
    sec, frac = divmod(rem, unit)
    if not 1 <= n <= 3652059: raise OdmError(0, 'bad-epoch', repr(t))
    d = date.fromordinal(n)
    text = f'{d.year:04d}-{d.month:02d}-{d.day:02d}T{sec // 3600:02d}:{sec // 60 % 60:02d}:{sec % 60:02d}'
    f = f'{frac:0{decimals}d}' if decimals else ''
    if trim: f = f.rstrip('0')
    return text + ('.' + f if f else '')


def jd_of(y, m, d):
    return date(y, m, d).toordinal() + JD_OF_ORDINAL_0


# ======================================================================================================================
# the tables (the task's two tables): (keyword, block, need) with need 1 = mandatory, 2 = all or none within its block
# ======================================================================================================================
HEADER = [('CLASSIFICATION', 'header', 0), ('CREATION_DATE', 'header', 1), ('ORIGINATOR', 'header', 1), ('MESSAGE_ID', 'header', 0)]
META = [('OBJECT_NAME', 'meta', 1), ('OBJECT_ID', 'meta', 1), ('CENTER_NAME', 'meta', 1), ('REF_FRAME', 'meta', 1),
        ('REF_FRAME_EPOCH', 'meta', 0), ('TIME_SYSTEM', 'meta', 1)]
OEM_META = META + [('START_TIME', 'meta', 1), ('USEABLE_START_TIME', 'meta', 0), ('USEABLE_STOP_TIME', 'meta', 0),
                   ('STOP_TIME', 'meta', 1), ('INTERPOLATION', 'meta', 0), ('INTERPOLATION_DEGREE', 'meta', 0)]
STATE = ['EPOCH', 'X', 'Y', 'Z', 'X_DOT', 'Y_DOT', 'Z_DOT']
KEPLER = ['SEMI_MAJOR_AXIS', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'TRUE_ANOMALY', 'GM']
SPACECRAFT = ['MASS', 'SOLAR_RAD_AREA', 'SOLAR_RAD_COEFF', 'DRAG_AREA', 'DRAG_COEFF']
AXES = ('X', 'Y', 'Z', 'X_DOT', 'Y_DOT', 'Z_DOT')
COV_ROWS = [f'C{a}_{b}' for i, a in enumerate(AXES) for b in AXES[:i + 1]]
assert len(COV_ROWS) == 21 and COV_ROWS[:6] == ['CX_X', 'CY_X', 'CY_Y', 'CZ_X', 'CZ_Y', 'CZ_Z'] and COV_ROWS[-1] == 'CZ_DOT_Z_DOT'
COV = ['COV_REF_FRAME'] + COV_ROWS
MAN = ['MAN_EPOCH_IGNITION', 'MAN_DURATION', 'MAN_DELTA_MASS', 'MAN_REF_FRAME', 'MAN_DV_1', 'MAN_DV_2', 'MAN_DV_3']
OPM_TABLE = (HEADER + META + [(k, 'state', 1) for k in STATE] + [(k, 'kepler', 2) for k in KEPLER]
             + [(k, 'spacecraft', 0) for k in SPACECRAFT] + [(k, 'cov', 0 if k == 'COV_REF_FRAME' else 2) for k in COV]
             + [(k, 'man', 2) for k in MAN] + [('USER_DEFINED_', 'user', 0)])
OPM_BLOCKS = ['header', 'meta', 'state', 'kepler', 'spacecraft', 'cov', 'man', 'user']
STANDALONE = ('META_START', 'META_STOP', 'COVARIANCE_START', 'COVARIANCE_STOP')
HEADER_KEYS = {k for k, _, _ in HEADER}
META_KEYS = {k for k, _, _ in OEM_META}
UNITS = {'X': 'km', 'Y': 'km', 'Z': 'km', 'X_DOT': 'km/s', 'Y_DOT': 'km/s', 'Z_DOT': 'km/s', 'MASS': 'kg', 'SOLAR_RAD_AREA': 'm**2',
         'DRAG_AREA': 'm**2'}
EPOCH_KEYS = ('EPOCH', 'START_TIME', 'STOP_TIME', 'USEABLE_START_TIME', 'USEABLE_STOP_TIME')
FIELD = {'OBJECT_NAME': 'objectName', 'OBJECT_ID': 'objectId', 'CENTER_NAME': 'centerName', 'REF_FRAME': 'refFrame',
         'REF_FRAME_EPOCH': 'refFrameEpoch', 'TIME_SYSTEM': 'timeSystem', 'START_TIME': 'startTime',
         'USEABLE_START_TIME': 'useableStartTime', 'USEABLE_STOP_TIME': 'useableStopTime', 'STOP_TIME': 'stopTime',
         'INTERPOLATION': 'interpolation', 'INTERPOLATION_DEGREE': 'interpolationDegree', 'CLASSIFICATION': 'classification',
         'CREATION_DATE': 'creationDate', 'ORIGINATOR': 'originator', 'MESSAGE_ID': 'messageId', 'MASS': 'mass',
         'SOLAR_RAD_AREA': 'solarRadArea', 'SOLAR_RAD_COEFF': 'solarRadCoeff', 'DRAG_AREA': 'dragArea', 'DRAG_COEFF': 'dragCoeff'}
KEYWORD = re.compile(r' *([A-Z][A-Z0-9_]*) *= *(.*?) *', re.ASCII)
COMMENT = re.compile(r' *COMMENT(?: +(.*?))? *', re.ASCII)
UNIT = re.compile(r'(.*?) +\[([^\[\]]*)\]', re.ASCII)
BAD_CHAR = re.compile(r'[^\x20-\x7e]')
VERSIONS = ('2.0', '3.0')


# ======================================================================================================================
# the reader, by the text of the task. It differs from mock_odm.py where the text does (and where the text leaves a seat):
#  1. versions 2.0 and 3.0 only (the mock takes 1.0);
#  2. INTERPOLATION_DEGREE is required with INTERPOLATION in a 3.0 file only (the mock wants it in 2.0 too);
#  3. a missing mandatory keyword, and a part of an all-or-none group, is found where the block ends, in the OPM too (the
#     mock looks at the end of the file); likewise a maneuver cut short, and the MASS that a maneuver in a 3.0 file needs
#     (found at the first maneuver keyword, not at the end of the file);
#  4. 'time-system-changes' is reported at the TIME_SYSTEM line, as it is read (the mock: at META_STOP);
#  5. a line end is LF, CR LF or CR (the mock also takes LF CR as one);
#  6. a TAB or a character outside printable ASCII is judged where the line is read (the mock looks at every line first,
#     so that a TAB at line 10 came before a not-an-odm at line 1);
#  7. a COMMENT in the wrong place is reported at its own line before the keyword after it is judged (the mock: after);
#  8. standalone keywords out of place (META_START inside a metadata block, a COVARIANCE_STOP among the data lines, a
#     second COVARIANCE_START) are 'keyword-out-of-place' (the mock: 'bad-line' or 'missing-keyword');
#  R. the rulings of the review round: a COMMENT before the first USER_DEFINED_x is read into `other`; an empty comment is
#     written `COMMENT`; an empty version value is 'missing-keyword'; in an OEM a metadata keyword before META_START is
#     'keyword-out-of-place'; a well-formed keyword the message lacks is 'unknown-keyword' wherever it stands (FOO among the
#     data lines, EPOCH in an OEM header, a bare META_START in an OPM); a data line after COVARIANCE_STOP is 'bad-line'.
#  9. a bracket after a value is read as units when it follows a blank, whatever it holds (`[ km ]` is 'bad-unit'; the
#     mock: 'bad-number'); USER_DEFINED_ wants a character after the underscore; `COMMENT = x` is 'bad-line'.
# ======================================================================================================================
class Src:
    """The non-blank lines of a text, with their numbers. A line is judged for its characters when it is first looked at."""

    def __init__(self, text):
        if text[:1] == '﻿': text = text[1:]
        self.raw = re.split(r'\r\n|\n|\r', text)
        self.idx = [i for i, r in enumerate(self.raw) if r.strip(' ') != '']
        self.k = 0

    def peek(self):
        if self.k >= len(self.idx): return None
        i = self.idx[self.k]
        raw = self.raw[i]
        if BAD_CHAR.search(raw): raise OdmError(i + 1, 'bad-line', 'a character outside printable ASCII')
        return i + 1, raw

    def next(self): self.k += 1

    def end_line(self):
        return self.idx[-1] + 2 if self.idx else 1


def read_version(src, kind):
    it = src.peek()
    if it is None: raise OdmError(1, 'not-an-odm', 'no line')
    n, raw = it
    m = KEYWORD.fullmatch(raw)
    if not m or m.group(1) != f'CCSDS_{kind}_VERS': raise OdmError(n, 'not-an-odm', raw[:40])
    if m.group(2) == '': raise OdmError(n, 'missing-keyword', 'the version has no value')
    if m.group(2) not in VERSIONS: raise OdmError(n, 'unsupported-version', m.group(2))
    src.next()
    return m.group(2)


def read_value(n, key, value):
    """An interpreted keyword's value: an epoch, a number with the units the standard gives (square brackets after a blank),
    an integer; any other value stays text."""
    if key in EPOCH_KEYS: return parse_iso(value, n)
    if key in ('CREATION_DATE', 'REF_FRAME_EPOCH'):
        parse_iso(value, n)
        return value
    if key == 'INTERPOLATION_DEGREE':
        if not re.fullmatch(r'[+-]?\d+', value, re.ASCII): raise OdmError(n, 'bad-number', value)
        return int(value)
    if key in AXES or key in SPACECRAFT:
        u = UNIT.fullmatch(value)
        if u:
            if UNITS.get(key) != u.group(2): raise OdmError(n, 'bad-unit', value)
            value = u.group(1)
        return num_of(value, 3 if key in AXES else 0, n)
    return value


def check_block(table, name, seen, line):
    """What must be there when block `name` ends: every mandatory keyword; every member of an all-or-none group once any
    member (COV_REF_FRAME apart) has been read."""
    started = any(k in seen for k, b, _ in table if b == name and k != 'COV_REF_FRAME')
    for k, b, need in table:
        if b != name: continue
        if (need == 1 or (need == 2 and started)) and k not in seen:
            raise OdmError(line, 'missing-keyword', 'TRUE_ANOMALY or MEAN_ANOMALY' if k == 'TRUE_ANOMALY' else k)


def read_block(src, table, blocks, foreign, standalone, stops, version=None, first_time_system=None):
    """Keyword and comment lines from the current line on, until a stop line (left unread) or the end of the text.
    Returns (entries [(line, key, value, text, block)] with a comment as key 'COMMENT' in the block of the keyword after it,
    the set of keywords seen). foreign(key) says what a keyword the table lacks is: 'stop', 'out' or 'unknown'."""
    rank = {k: j for j, (k, _, _) in enumerate(table)}
    block_of = {k: b for k, b, _ in table}
    entries, pending, seen = [], [], set()
    pos, last_block, checked, stop_line = -1, None, 0, None
    while True:
        it = src.peek()
        if it is None: break
        n, raw = it
        c = COMMENT.fullmatch(raw)
        if c:
            pending.append((n, c.group(1) or '')); src.next(); continue
        stripped = raw.strip(' ')
        if stripped in STANDALONE:
            if stripped in stops: stop_line = n; break
            raise OdmError(n, 'keyword-out-of-place' if stripped in standalone else 'unknown-keyword', stripped)
        m = KEYWORD.fullmatch(raw)
        if not m or m.group(1) == 'COMMENT': raise OdmError(n, 'bad-line', raw[:40])
        key, value = m.group(1), m.group(2)
        k = 'USER_DEFINED_' if key.startswith('USER_DEFINED_') and len(key) > 13 and 'USER_DEFINED_' in rank \
            else 'TRUE_ANOMALY' if key == 'MEAN_ANOMALY' and 'TRUE_ANOMALY' in rank else key
        if k not in rank:
            f = foreign(key)
            if f == 'stop': stop_line = n; break
            raise OdmError(n, 'keyword-out-of-place' if f == 'out' else 'unknown-keyword', key)
        b, r = block_of[k], rank[k]
        bi = blocks.index(b)
        first = pending[0][0] if pending else n
        while checked < bi:                                   # the blocks before this one end here
            check_block(table, blocks[checked], seen, first); checked += 1
        new_man = k == MAN[0] and pos == rank[MAN[-1]]
        if new_man: seen -= set(MAN)
        if pending and b == last_block and not new_man:
            raise OdmError(pending[0][0], 'keyword-out-of-place', 'COMMENT')
        if r <= pos and not new_man and k != 'USER_DEFINED_': raise OdmError(n, 'keyword-out-of-place', key)
        if b == 'man':
            if version == '3.0' and 'MASS' not in seen: raise OdmError(n, 'missing-keyword', 'MASS (a maneuver in a 3.0 file)')
            want = rank[MAN[0]] if pos < rank[MAN[0]] or new_man else pos + 1
            if r != want: raise OdmError(n, 'missing-keyword', table[want][0])
        if value == '': raise OdmError(n, 'missing-keyword', key + ' has no value')
        v = read_value(n, key, value)
        if k == 'TIME_SYSTEM' and first_time_system is not None and value != first_time_system:
            raise OdmError(n, 'time-system-changes', value)
        entries += [(pn, 'COMMENT', t, t, b) for pn, t in pending] + [(n, key, v, value, b)]
        pending = []
        seen.add(k); pos, last_block = r, b
        src.next()
    end = pending[0][0] if pending else (stop_line if stop_line is not None else src.end_line())
    while checked < len(blocks):
        check_block(table, blocks[checked], seen, end); checked += 1
    if pending: raise OdmError(pending[0][0], 'keyword-out-of-place', 'COMMENT')
    return entries, seen


def fields_of(entries, block, extra=None):
    out = dict(extra or {}, comments=[v for _, key, v, _, b in entries if key == 'COMMENT' and b == block])
    out.update({FIELD[key]: v for _, key, v, _, b in entries if b == block and key != 'COMMENT'})
    return out


def parse_opm_raw(text):
    src = Src(text)
    version = read_version(src, 'OPM')
    entries, _ = read_block(src, OPM_TABLE, OPM_BLOCKS, lambda key: 'out' if key == 'CCSDS_OPM_VERS' else 'unknown', (), (), version)
    d = {key: v for _, key, v, _, _ in entries}
    opm = {'header': fields_of(entries, 'header', {'version': version}), 'metadata': fields_of(entries, 'meta'),
           'comments': [v for _, key, v, _, b in entries if key == 'COMMENT' and b == 'state'], 'epoch': d['EPOCH'],
           'state': {'r': {'x': d['X'], 'y': d['Y'], 'z': d['Z']}, 'v': {'x': d['X_DOT'], 'y': d['Y_DOT'], 'z': d['Z_DOT']}}}
    if any(b == 'spacecraft' for _, _, _, _, b in entries): opm['spacecraft'] = fields_of(entries, 'spacecraft')
    opm['other'] = [{'key': key, 'value': text_} for _, key, _, text_, b in entries if b in ('kepler', 'cov', 'man', 'user')]
    return opm


def parse_oem_raw(text):
    src = Src(text)
    version = read_version(src, 'OEM')
    oem_known = HEADER_KEYS | META_KEYS | {'CCSDS_OEM_VERS'}

    def header_foreign(key):
        return 'out' if key in oem_known else 'unknown'

    entries, _ = read_block(src, HEADER, ['header'], header_foreign, STANDALONE, ('META_START',))
    header, segments = fields_of(entries, 'header', {'version': version}), []
    while True:
        it = src.peek()
        if it is None: break
        n, raw = it
        if raw.strip(' ') != 'META_START':
            if COMMENT.fullmatch(raw) or raw.strip(' ') in STANDALONE: raise OdmError(n, 'keyword-out-of-place', raw.strip(' ')[:40])
            km = KEYWORD.fullmatch(raw)
            if km: raise OdmError(n, 'keyword-out-of-place' if km.group(1) in oem_known else 'unknown-keyword', km.group(1))
            raise OdmError(n, 'bad-line', raw[:40])      # a data line where none may stand
        src.next()
        entries, seen = read_block(src, OEM_META, ['meta'], lambda key: 'out' if key in oem_known else 'unknown', STANDALONE,
                                   ('META_STOP',), None, segments[0]['metadata']['timeSystem'] if segments else None)
        it = src.peek()
        if it is None: raise OdmError(src.end_line(), 'missing-keyword', 'META_STOP')
        stop_n = it[0]
        src.next()
        md = fields_of(entries, 'meta')
        if version == '3.0' and 'INTERPOLATION' in seen and 'INTERPOLATION_DEGREE' not in seen:
            raise OdmError(stop_n, 'missing-keyword', 'INTERPOLATION_DEGREE')
        seg = {'metadata': md, 'comments': [], 'states': [], 'covarianceText': []}
        while True:
            it = src.peek()
            if it is None or not COMMENT.fullmatch(it[1]): break
            seg['comments'].append(COMMENT.fullmatch(it[1]).group(1) or ''); src.next()
        last = None
        while True:
            it = src.peek()
            if it is None: break
            n, raw = it
            stripped = raw.strip(' ')
            if stripped in ('META_START', 'COVARIANCE_START'): break
            if COMMENT.fullmatch(raw) or stripped in STANDALONE: raise OdmError(n, 'keyword-out-of-place', stripped[:40])
            km = KEYWORD.fullmatch(raw)
            if km: raise OdmError(n, 'keyword-out-of-place' if km.group(1) in oem_known else 'unknown-keyword', km.group(1))
            w = [x for x in raw.split(' ') if x]
            if len(w) not in (7, 10): raise OdmError(n, 'bad-line', f'{len(w)} fields')
            t = parse_iso(w[0], n)
            x = [num_of(s, 3, n) for s in w[1:]]
            if last is not None and not (t['a'], t['b']) > (last['a'], last['b']): raise OdmError(n, 'not-ascending', w[0])
            if not ((md['startTime']['a'], md['startTime']['b']) <= (t['a'], t['b']) <= (md['stopTime']['a'], md['stopTime']['b'])):
                raise OdmError(n, 'outside-segment-span', w[0])
            st = {'t': t, 'r': {'x': x[0], 'y': x[1], 'z': x[2]}, 'v': {'x': x[3], 'y': x[4], 'z': x[5]}}
            if len(x) == 9: st['a'] = {'x': x[6], 'y': x[7], 'z': x[8]}
            seg['states'].append(st); last = t
            src.next()
        if not seg['states']:
            it = src.peek()
            raise OdmError(it[0] if it else src.end_line(), 'empty-segment', '')
        it = src.peek()
        if it is not None and it[1].strip(' ') == 'COVARIANCE_START':
            src.next()
            while True:
                it = src.peek()
                if it is None: raise OdmError(src.end_line(), 'missing-keyword', 'COVARIANCE_STOP')
                src.next()
                if it[1].strip(' ') == 'COVARIANCE_STOP': break
                seg['covarianceText'].append(it[1].strip(' '))
        segments.append(seg)
    if not segments: raise OdmError(src.end_line(), 'missing-keyword', 'META_START')
    return {'header': header, 'segments': segments}


# ======================================================================================================================
# the writer (always version 3.0; it reads its text back before it returns it)
# ======================================================================================================================
def comment_lines(c): return ['COMMENT' + (' ' + x if x else '') for x in (c or [])]


def check_finite(o):
    if isinstance(o, dict):
        for v in o.values(): check_finite(v)
    elif isinstance(o, list):
        for v in o: check_finite(v)
    elif isinstance(o, float) and not isinstance(o, bool) and not math.isfinite(o): raise OdmError(0, 'not-finite', repr(o))


def header_lines(kind, h):
    out = [f'CCSDS_{kind}_VERS = 3.0'] + comment_lines(h.get('comments'))
    return out + [f'{k} = {h[FIELD[k]]}' for k, _, _ in HEADER if h.get(FIELD[k]) is not None]


def meta_lines(md, table):
    out = comment_lines(md.get('comments'))
    for k, _, _ in table:
        v = md.get(FIELD[k])
        if v is not None: out.append(f'{k} = {iso_of(v) if isinstance(v, dict) else v}')
    return out


def finish(out, check):
    for n, line in enumerate(out, 1):
        if len(line) > 254 or BAD_CHAR.search(line):
            raise OdmError(n, 'bad-line', 'longer than 254 characters' if len(line) > 254 else 'a character outside printable ASCII')
    text = '\n'.join(out) + '\n'
    check(text)
    return text


def write_opm_raw(m):
    check_finite(m)
    out = header_lines('OPM', m['header']) + meta_lines(m['metadata'], META) + comment_lines(m.get('comments'))
    out.append('EPOCH = ' + iso_of(m['epoch']))
    s = m['state']
    out += [f'{k} = {num_text(s[g][c], 3)} [{UNITS[k]}]' for k, (g, c) in zip(AXES, [('r', 'x'), ('r', 'y'), ('r', 'z'), ('v', 'x'), ('v', 'y'), ('v', 'z')])]
    sc = m.get('spacecraft') or {}
    craft = comment_lines(sc.get('comments'))
    craft += [f'{k} = {num_text(sc[FIELD[k]])}' + (f' [{UNITS[k]}]' if k in UNITS else '') for k in SPACECRAFT if sc.get(FIELD[k]) is not None]
    other = [(e['key'] + (' ' + e['value'] if e['value'] else '') if e['key'] == 'COMMENT' else e['key'] + ' = ' + e['value']) for e in m.get('other', [])]
    keys = [e['key'] for e in m.get('other', [])]
    split = next((j for j in range(len(keys)) if not any(k in KEPLER + ['MEAN_ANOMALY'] for k in keys[j:])), len(keys))
    return finish(out + other[:split] + craft + other[split:], parse_opm_raw)


def write_oem_raw(m):
    check_finite(m)
    out = header_lines('OEM', m['header'])
    for seg in m['segments']:
        out += ['META_START'] + meta_lines(seg['metadata'], OEM_META) + ['META_STOP'] + comment_lines(seg.get('comments'))
        for st in seg['states']:
            nums = [st[g][c] for g in ('r', 'v', 'a') if g in st for c in 'xyz']
            out.append(' '.join([iso_of(st['t'])] + [num_text(x, 3) for x in nums]))
        if seg.get('covarianceText'): out += ['COVARIANCE_START'] + list(seg['covarianceText']) + ['COVARIANCE_STOP']
    return finish(out, parse_oem_raw)


def result(fn, arg):
    try:
        return {'ok': True, 'value': fn(arg)}
    except OdmError as ex:
        return {'ok': False, 'error': {'line': ex.line, 'code': ex.code, 'text': ex.text}}


parse_opm = lambda t: result(parse_opm_raw, t)
parse_oem = lambda t: result(parse_oem_raw, t)
write_opm = lambda m: result(write_opm_raw, m)
write_oem = lambda m: result(write_oem_raw, m)


# ======================================================================================================================
# the JSON writer: compact, floats with 17 significant digits ('%.17g'), integers as integers
# ======================================================================================================================
def dump(o):
    if isinstance(o, dict): return '{' + ','.join(json.dumps(k) + ':' + dump(v) for k, v in o.items()) + '}'
    if isinstance(o, (list, tuple)): return '[' + ','.join(dump(v) for v in o) + ']'
    if isinstance(o, bool): return 'true' if o else 'false'
    if o is None: return 'null'
    if isinstance(o, int): return str(o)
    if isinstance(o, float):
        assert math.isfinite(o), o
        return '%.17g' % o
    if isinstance(o, str): return json.dumps(o)
    raise TypeError(type(o))


def same(x, y):
    """Equal in every text and in every number bit for bit (a number is compared by its 17 digits, which tell -0 from 0)."""
    def norm(o):
        return json.loads(dump(o), parse_float=lambda s: ('f', s), parse_int=lambda s: ('i', s))
    return norm(x) == norm(y)


def write_text(path, text):
    assert '\r' not in text and text.endswith('\n') and text.isascii()
    path.write_bytes(text.encode('ascii'))


def sub1(text, old, new):
    assert text.count(old) == 1, (old, text.count(old))
    return text.replace(old, new)


# ======================================================================================================================
# Orekit 13.1.9: set up as make_trajectories.py sets it up (data set, field, frames, level D of the force model)
# ======================================================================================================================
def start_orekit(data_zip, scratch):
    import jpype, orekit_jpype
    with zipfile.ZipFile(data_zip) as z:
        comment = z.comment.decode().strip()
        assert comment == COMMIT, f'{data_zip.name}: the comment is {comment!r}, expected {COMMIT}'
        members = sorted(n for n in z.namelist() if not n.endswith('/'))
        content = hashlib.sha256()
        for n in members: content.update(n.split('/', 1)[1].encode() + b'\0' + hashlib.sha256(z.read(n)).hexdigest().encode() + b'\n')
    raw = data_zip.read_bytes()
    data = dict(repository='https://gitlab.orekit.org/orekit/orekit-data', commit=COMMIT,
                archive=dict(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest()), contentSha256=content.hexdigest(), files=len(members),
                contentHow='SHA-256 of the files sorted by path, top folder removed: per file the path, NUL, its SHA-256 in hex, newline')
    src = GFC.read_bytes()
    assert hashlib.sha256(src).hexdigest() == GFC_SHA256, f'{GFC.name}: SHA-256 changed'
    gdir = scratch / 'pf16-gravity'
    gdir.mkdir(parents=True)
    lines = []
    for line in src.decode().splitlines(keepends=True):
        p = line.split()
        if p and p[0] == 'max_degree': line = 'max_degree                  20\n'
        assert not (p and p[0] == 'gfc' and int(p[1]) > 20)
        lines.append(line)
    (gdir / GFC_NAME).write_text(''.join(lines))

    orekit_jpype.initVM()
    from java.io import File, StringWriter, ByteArrayInputStream
    from java.lang import System
    from org.orekit.data import DataContext, ZipJarCrawler, DirectoryCrawler, DataSource
    from org.orekit.frames import FramesFactory
    from org.orekit.time import AbsoluteDate, TimeScalesFactory
    from org.orekit.orbits import CartesianOrbit, OrbitType
    from org.orekit.propagation import SpacecraftState
    from org.orekit.propagation.numerical import NumericalPropagator
    from org.orekit.forces.gravity import HolmesFeatherstoneAttractionModel, ThirdBodyAttraction
    from org.orekit.forces.gravity.potential import GravityFieldFactory, ICGEMFormatReader
    from org.orekit.bodies import CelestialBodyFactory
    from org.orekit.utils import IERSConventions, PVCoordinates
    from org.orekit.files.ccsds.ndm import ParserBuilder, WriterBuilder
    from org.orekit.files.ccsds.utils.generation import KvnGenerator
    from org.hipparchus.geometry.euclidean.threed import Vector3D
    from org.hipparchus.ode.nonstiff import DormandPrince853Integrator

    def jar_of(name):
        return Path(str(jpype.JClass(name).class_.getProtectionDomain().getCodeSource().getLocation().getPath())).name
    versions = dict(orekit=jar_of('org.orekit.time.AbsoluteDate').removeprefix('orekit-').removesuffix('.jar'),
                    hipparchus=jar_of('org.hipparchus.ode.nonstiff.DormandPrince853Integrator').removeprefix('hipparchus-ode-').removesuffix('.jar'),
                    orekit_jpype=pkg_version('orekit_jpype'), jpype1=pkg_version('jpype1'), java=str(System.getProperty('java.version')),
                    pyerfa=pkg_version('pyerfa'), numpy=np.__version__)
    assert versions['orekit'] == '13.1.9' and versions['orekit_jpype'] == '13.1.9.0' and versions['jpype1'] == '1.7.1', versions
    mgr = DataContext.getDefault().getDataProvidersManager()
    mgr.clearProviders()
    mgr.addProvider(ZipJarCrawler(File(str(data_zip)))); mgr.addProvider(DirectoryCrawler(File(str(gdir))))
    GravityFieldFactory.clearPotentialCoefficientsReaders()
    GravityFieldFactory.addPotentialCoefficientsReader(ICGEMFormatReader(GFC_NAME, False))
    prov = GravityFieldFactory.getNormalizedProvider(20, 20)
    gm = float(prov.getMu())
    assert gm == GM_FIELD
    utc = TimeScalesFactory.getUTC()
    gcrf, itrf = FramesFactory.getGCRF(), FramesFactory.getITRF(IERSConventions.IERS_2010, True)
    t0 = AbsoluteDate(2024, 3, 20, 12, 0, 0.0, utc)
    forces = [HolmesFeatherstoneAttractionModel(itrf, prov), ThirdBodyAttraction(CelestialBodyFactory.getSun()), ThirdBodyAttraction(CelestialBodyFactory.getMoon())]
    # the station orbit's initial state, as the reference trajectories hold it (level D, at the epoch)
    station = json.loads(STATION.read_text())
    y0 = station['levels']['D']['states'][0]
    orbit = CartesianOrbit(PVCoordinates(Vector3D(*y0[:3]), Vector3D(*y0[3:])), gcrf, t0, gm)
    tol = NumericalPropagator.tolerances(1e-9, orbit, OrbitType.CARTESIAN)
    integ = DormandPrince853Integrator(1e-3, 300.0, jpype.JArray(jpype.JDouble)(tol[0]), jpype.JArray(jpype.JDouble)(tol[1]))
    prop = NumericalPropagator(integ); prop.setOrbitType(OrbitType.CARTESIAN); prop.setMu(gm)
    prop.setInitialState(SpacecraftState(orbit).withMass(MASS))
    for f in forces: prop.addForceModel(f)

    def v3(v): return {'x': float(v.getX()), 'y': float(v.getY()), 'z': float(v.getZ())}

    def state_at(seconds, acc):
        """the state `seconds` after the epoch: metres, m/s, m/s^2 (a, when asked)"""
        pv = prop.propagate(t0.shiftedBy(seconds)).getPVCoordinates(gcrf)
        out = {'r': v3(pv.getPosition()), 'v': v3(pv.getVelocity())}
        if acc: out['a'] = v3(pv.getAcceleration())
        return out

    def datasource(text, name):
        data_ = text.encode('utf-8')
        Opener = jpype.JClass('org.orekit.data.DataSource$StreamOpener')
        return DataSource(name, jpype.JProxy(Opener, dict={'openOnce': lambda: ByteArrayInputStream(data_)}))

    pb = ParserBuilder().withMu(gm)

    def reference_write(kind, text):
        """Orekit reads `text` and writes it again: padding 25, units column 60, maximum relative offset 1.0"""
        msg = (pb.buildOpmParser() if kind == 'opm' else pb.buildOemParser()).parseMessage(datasource(text, f'x.{kind}'))
        sw = StringWriter()
        (WriterBuilder().buildOpmWriter() if kind == 'opm' else WriterBuilder().buildOemWriter()).writeMessage(
            KvnGenerator(sw, 25, f'reference.{kind}', 1.0, 60), msg)
        return str(sw.toString())

    def reference_read(kind, text):
        """Orekit's own reading of a file: the numbers of the state lines (metres, m/s, m/s^2) and of the spacecraft block"""
        if kind == 'opm':
            msg = pb.buildOpmParser().parseMessage(datasource(text, 'reference.opm'))
            sv = msg.getData().getStateVectorBlock().toTimeStampedPVCoordinates()
            out = [float(c) for vec in (sv.getPosition(), sv.getVelocity()) for c in (vec.getX(), vec.getY(), vec.getZ())]
            sp = msg.getData().getSpacecraftParametersBlock()
            craft = {} if sp is None else dict(mass=sp.getMass(), solarRadArea=sp.getSolarRadArea(), solarRadCoeff=sp.getSolarRadCoeff(),
                                                   dragArea=sp.getDragArea(), dragCoeff=sp.getDragCoeff())
            return out, {k: float(v) for k, v in craft.items()}
        msg = pb.buildOemParser().parseMessage(datasource(text, 'reference.oem'))
        segs = []
        for seg in msg.getSegments():
            rows = []
            for c in seg.getCoordinates():
                row = [float(q) for vec in (c.getPosition(), c.getVelocity()) for q in (vec.getX(), vec.getY(), vec.getZ())]
                acc = c.getAcceleration()
                rows.append(row + [float(acc.getX()), float(acc.getY()), float(acc.getZ())])    # zero where the file has none
            segs.append(rows)
        return segs

    return dict(data=data, versions=versions, y0=y0, state_at=state_at, reference_write=reference_write,
                reference_read=reference_read, gm=gm)


# ======================================================================================================================
def ulps(a, b):
    """the distance of two finite doubles in steps of a double (0 = the same bits; +0 and -0 are 0 apart)"""
    def ordinal(x):
        i = struct.unpack('<q', struct.pack('<d', x))[0]
        return -(i & 0x7fffffffffffffff) if i < 0 else i
    return abs(ordinal(a) - ordinal(b))


def exact_value(text, shift):
    """the correctly rounded double of text * 10^shift (rational arithmetic), with the sign of a negative zero kept"""
    x = float(Fraction(text) * 10 ** shift)
    return -0.0 if x == 0 and text.lstrip().startswith('-') else x


def main():
    if len(sys.argv) != 2:
        sys.exit('usage: make_odm_fixture.py <orekit-data zip>')
    data_zip = Path(sys.argv[1]).resolve()
    with tempfile.TemporaryDirectory() as tmp:
        build(data_zip, Path(tmp))


def build(data_zip, scratch):
    import warnings
    warnings.simplefilter('ignore', erfa.ErfaWarning)
    rng = np.random.default_rng(SEED)

    # ---- numbers: 1,000 of orbital size, 1,000 raw bit patterns, the 44 EDGES
    mag = 10.0 ** rng.uniform(-3, 9, 1000)
    neg = rng.permutation(np.array([True] * 500 + [False] * 500))
    orbital = [float(-m if s else m) for m, s in zip(mag, neg)]
    raw_bits = []
    while len(raw_bits) < 1000:
        for x in rng.integers(0, 2 ** 64, 1000 - len(raw_bits), dtype=np.uint64).view(np.float64):
            if math.isfinite(float(x)): raw_bits.append(float(x))
    assert len(EDGES) == 44
    doubles = orbital + raw_bits + [float(x) for x in EDGES]
    assert len(doubles) == 2044 and all(math.isfinite(x) for x in doubles)
    numbers = []
    for x in doubles:
        t3, t0_ = num_text(x, 3), num_text(x, 0)
        for t, k in ((t3, 3), (t0_, 0)):
            back = num_of(t, k)
            assert struct.pack('<d', back) == struct.pack('<d', x), (x, t, k)            # comes back bit for bit
            assert struct.pack('<d', exact_value(t, k)) == struct.pack('<d', x), (x, t, k)  # in exact arithmetic, too
        assert x == 0 or len(canon(x)[0]) <= 17
        numbers.append({'x': x, 'text3': t3, 'text0': t0_})
    assert len(numbers) == 2044

    # ---- Orekit and the station orbit
    ok = start_orekit(data_zip, scratch)
    y0 = ok['y0']
    state_at = ok['state_at']
    assert ok['gm'] == GM_FIELD
    s0 = {'r': {'x': y0[0], 'y': y0[1], 'z': y0[2]}, 'v': {'x': y0[3], 'y': y0[4], 'z': y0[5]}}
    p0 = state_at(0.0, False)
    assert same(p0, s0), 'the propagator does not give the initial state back at the epoch'

    def at_text(seconds):
        """the epoch `seconds` after 2024-03-20T12:00:00 as the text of at most 3 decimals, and its date"""
        text = iso_of({'a': jd_of(2024, 3, 20), 'b': 0.5 + seconds / 86400}, 3)
        return text, parse_iso(text)

    # ---- the base messages (17 and 15 lines)
    header = {'version': '3.0', 'comments': [], 'creationDate': '2026-12-09T00:00:00', 'originator': 'ORBITLAB'}
    meta = {'comments': [], 'objectName': 'STATION', 'objectId': '2024-999A', 'centerName': 'EARTH', 'refFrame': 'GCRF', 'timeSystem': 'UTC'}
    base_opm = {'header': dict(header), 'metadata': dict(meta), 'comments': [], 'epoch': at_text(0.0)[1], 'state': s0,
                'spacecraft': {'comments': [], 'mass': MASS, 'solarRadCoeff': CR}, 'other': []}
    base_oem = {'header': dict(header), 'segments': [{
        'metadata': dict(meta, startTime=at_text(0.0)[1], stopTime=at_text(120.0)[1]), 'comments': [],
        'states': [dict(t=at_text(60.0 * k)[1], **state_at(60.0 * k, False)) for k in range(3)], 'covarianceText': []}]}
    w = write_opm(base_opm); assert w['ok'], w
    base_opm_text = w['value']
    w = write_oem(base_oem); assert w['ok'], w
    base_oem_text = w['value']
    assert len(base_opm_text.splitlines()) == 17 and len(base_oem_text.splitlines()) == 15
    bl = base_opm_text.split('\n')
    assert bl[0] == 'CCSDS_OPM_VERS = 3.0' and bl[3].startswith('OBJECT_NAME = ') and bl[8] == 'EPOCH = 2024-03-20T12:00:00' and bl[9].startswith('X = ')
    assert bl[14].startswith('Z_DOT = ') and bl[15] == 'MASS = 1000.0 [kg]' and bl[16] == 'SOLAR_RAD_COEFF = 1.5'
    ol = base_oem_text.split('\n')
    assert ol[3] == 'META_START' and ol[9].startswith('START_TIME = ') and ol[10].startswith('STOP_TIME = ') and ol[11] == 'META_STOP' and ol[12][:19] == '2024-03-20T12:00:00'
    for text, parse, content in ((base_opm_text, parse_opm, base_opm), (base_oem_text, parse_oem, base_oem)):
        r = parse(text); assert r['ok'] and same(r['value'], content), r

    # ---- the full messages
    ep0 = jd_of(2024, 3, 20)
    kepler_text = [('SEMI_MAJOR_AXIS', num_text(6778137.0, 3) + ' [km]'), ('ECCENTRICITY', num_text(0.001)), ('INCLINATION', num_text(51.6) + ' [deg]'),
                   ('RA_OF_ASC_NODE', num_text(20.0) + ' [deg]'), ('ARG_OF_PERICENTER', num_text(60.0) + ' [deg]'), ('TRUE_ANOMALY', num_text(0.0) + ' [deg]'),
                   ('GM', num_text(GM_FIELD, 9) + ' [km**3/s**2]')]
    cov_text = [('COV_REF_FRAME', 'RTN')] + [(k, ('1.0E-6' if k in ('CX_X', 'CY_Y', 'CZ_Z') else '1.0E-12' if k in ('CX_DOT_X_DOT', 'CY_DOT_Y_DOT', 'CZ_DOT_Z_DOT')
                                                  else '0.0')) for k in COV_ROWS]
    cov_text = [(k, v + (' [km**2]' if k == 'CX_X' else '')) for k, v in cov_text]
    maneuver = lambda when, dv: [('MAN_EPOCH_IGNITION', when), ('MAN_DURATION', '0.0 [s]'), ('MAN_DELTA_MASS', '-1.0 [kg]'), ('MAN_REF_FRAME', 'RTN'),
                                 ('MAN_DV_1', f'{dv} [km/s]'), ('MAN_DV_2', '0.0 [km/s]'), ('MAN_DV_3', '0.0 [km/s]')]
    entry = lambda kv: {'key': kv[0], 'value': kv[1]}
    other = ([{'key': 'COMMENT', 'value': 'osculating elements of the same state'}] + [entry(kv) for kv in kepler_text]
             + [{'key': 'COMMENT', 'value': 'a made-up covariance'}] + [entry(kv) for kv in cov_text]
             + [{'key': 'COMMENT', 'value': 'a made-up maneuver'}] + [entry(kv) for kv in maneuver('2024-03-20T13:00:00', '0.001')]
             + [{'key': 'COMMENT', 'value': 'and a second one'}] + [entry(kv) for kv in maneuver('2024-03-20T14:30:00.5', '-0.0005')]
             + [{'key': 'USER_DEFINED_FORCE_MODEL', 'value': 'level D'}, {'key': 'USER_DEFINED_NOTE', 'value': 'made by the generator'}])
    opm = {'header': {'version': '3.0', 'comments': ['P3-E7 sample written by the generator', 'not a product file'], 'classification': 'public',
                      'creationDate': '2026-12-09T00:00:00', 'originator': 'ORBITLAB', 'messageId': 'E7-SAMPLE-OPM'},
           'metadata': {'comments': ['the station orbit of the reference trajectories'], 'objectName': 'STATION', 'objectId': '2024-999A',
                        'centerName': 'EARTH', 'refFrame': 'GCRF', 'timeSystem': 'UTC'},
           'comments': ['the state at the start of the reference trajectories'], 'epoch': at_text(0.0)[1], 'state': s0,
           'spacecraft': {'comments': ['the spacecraft of the reference trajectories'], 'mass': MASS, 'solarRadArea': SRP_AREA, 'solarRadCoeff': CR,
                          'dragArea': DRAG_AREA, 'dragCoeff': CD}, 'other': other}
    md = dict(opm['metadata'], comments=['first segment: no accelerations'])
    seg1 = {'metadata': dict(md, startTime=at_text(0.0)[1], useableStartTime=at_text(180.0)[1], useableStopTime=at_text(3420.0)[1],
                             stopTime=at_text(3600.0)[1], interpolation='HERMITE', interpolationDegree=7),
            'comments': ['states every 60 s'], 'states': [dict(t=at_text(60.0 * k)[1], **state_at(60.0 * k, False)) for k in range(61)], 'covarianceText': []}
    t_start = at_text(3600.125)[1]
    seg2 = {'metadata': dict(md, comments=['second segment: with accelerations'], startTime=t_start, stopTime=at_text(4500.125)[1]),
            'comments': ['states every 30 s, epochs with a fraction of a second'],
            'states': [dict(t=at_text(3600.125 + 30.0 * k)[1], **state_at(3600.125 + 30.0 * k, True)) for k in range(31)],
            'covarianceText': ['COMMENT a made-up covariance', 'EPOCH = ' + iso_of(t_start), 'COV_REF_FRAME = RTN', '1.0E-6', '0.0 1.0E-6', '0.0 0.0 1.0E-6',
                               '0.0 0.0 0.0 1.0E-12', '0.0 0.0 0.0 0.0 1.0E-12', '0.0 0.0 0.0 0.0 0.0 1.0E-12']}
    oem = {'header': dict(opm['header'], messageId='E7-SAMPLE-OEM'), 'segments': [seg1, seg2]}
    for m, parse in ((opm, parse_opm), (oem, parse_oem)):
        for t in ([m['epoch']] if 'epoch' in m else []) + ([x for s in m['segments'] for x in [s['metadata'][k] for k in ('startTime', 'stopTime', 'useableStartTime', 'useableStopTime') if k in s['metadata']]
                                                          + [st['t'] for st in s['states']]] if 'segments' in m else []):
            text = iso_of(t, 9)
            assert same(parse_iso(text), t), 'a date of the content is not the parse of a text of at most nine decimals'
    w_opm, w_oem = write_opm(opm), write_oem(oem)
    assert w_opm['ok'] and w_oem['ok'], (w_opm, w_oem)
    written_opm, written_oem = w_opm['value'], w_oem['value']
    r_opm, r_oem = parse_opm(written_opm), parse_oem(written_oem)
    assert r_opm['ok'] and same(r_opm['value'], opm) and r_oem['ok'] and same(r_oem['value'], oem), 'the writer\'s text does not read back to the same content'
    assert max(map(len, written_oem.split('\n'))) <= 254
    assert len(oem['segments'][0]['states']) == 61 and len(oem['segments'][1]['states']) == 31

    # ---- Orekit's files and its reading
    ref_opm_text, ref_oem_text = ok['reference_write']('opm', written_opm), ok['reference_write']('oem', written_oem)
    assert '\r' not in ref_opm_text and '\r' not in ref_oem_text
    for text in (ref_opm_text, ref_oem_text): assert text.endswith('\n') and text.isascii(), 'Orekit wrote a file this generator cannot keep'
    got_opm, got_oem = parse_opm(ref_opm_text), parse_oem(ref_oem_text)
    assert got_opm['ok'], got_opm
    assert got_oem['ok'], got_oem

    def tokens(text, kind):
        """the number tokens of a file in file order with their shifts: state lines and the spacecraft block"""
        out = []
        for line in text.split('\n'):
            m_ = KEYWORD.fullmatch(line)
            if kind == 'opm' and m_ and (m_.group(1) in AXES or m_.group(1) in SPACECRAFT):
                v = UNIT.fullmatch(m_.group(2)); out.append((v.group(1) if v else m_.group(2), 3 if m_.group(1) in AXES else 0))
            elif kind == 'oem' and re.match(r'\d{4}-', line):
                out += [(x, 3) for x in line.split()[1:]]
        return out

    ref = {}
    orekit_opm, craft = ok['reference_read']('opm', ref_opm_text)
    toks = tokens(ref_opm_text, 'opm')
    present = [k for k in SPACECRAFT if FIELD[k] in got_opm['value'].get('spacecraft', {})]
    assert [k for k in craft] == [FIELD[k] for k in present] or set(craft) >= {FIELD[k] for k in present}, (craft, present)
    ref['opm'] = {'exact': [exact_value(t, k) for t, k in toks], 'orekit': orekit_opm + [craft[FIELD[k]] for k in present]}
    assert len(toks) == 6 + len(present) == len(ref['opm']['orekit'])
    segs = ok['reference_read']('oem', ref_oem_text)
    toks = tokens(ref_oem_text, 'oem')
    widths = [len(line.split()) - 1 for line in ref_oem_text.split('\n') if re.match(r'\d{4}-', line)]      # 6 or 9 numbers on a line
    rows_all = [row for rows in segs for row in rows]
    assert len(widths) == len(rows_all) and set(widths) == {6, 9}
    flat = [x for row, wd in zip(rows_all, widths) for x in row[:wd]]
    assert len(toks) == len(flat), (len(toks), len(flat))
    assert sum(len(rows) for rows in segs) == sum(len(s['states']) for s in got_oem['value']['segments']) and len(segs) == 2
    ref['oem'] = {'exact': [exact_value(t, k) for t, k in toks], 'orekit': flat}

    def flat_opm(v):
        s = v['state']; out = [s[g][c] for g in ('r', 'v') for c in 'xyz']
        return out + [v['spacecraft'][FIELD[k]] for k in present]

    def flat_oem(v):
        return [st[g][c] for sg in v['segments'] for st in sg['states'] for g in ('r', 'v', 'a') if g in st for c in 'xyz']

    reading = {}
    for kind, mine in (('opm', flat_opm(got_opm['value'])), ('oem', flat_oem(got_oem['value']))):
        assert len(mine) == len(ref[kind]['exact'])
        assert all(struct.pack('<d', a) == struct.pack('<d', b) for a, b in zip(mine, ref[kind]['exact'])), 'the reader does not give the correctly rounded value'
        d = [ulps(a, b) for a, b in zip(ref[kind]['exact'], ref[kind]['orekit'])]
        assert max(d) <= 2, max(d)
        reading[kind] = Counter(d)
    flat_all = ref['opm']['orekit'] + ref['oem']['orekit']
    assert all(math.isfinite(x) for x in flat_all)

    # ---- epochs (300): texts with 0 to 9 decimals, both forms, with and without Z
    mjd0, mjd1 = int(erfa.cal2jd(1960, 1, 1)[1]), int(erfa.cal2jd(2100, 12, 31)[1])
    epochs = []
    for i in range(300):
        mjd = int(rng.integers(mjd0, mjd1 + 1))
        doy_form, z, dec = bool(rng.integers(0, 2)), bool(rng.integers(0, 2)), int(rng.integers(0, 10))
        h, mi, s = int(rng.integers(0, 24)), int(rng.integers(0, 60)), int(rng.integers(0, 60))
        frac = int(rng.integers(0, 10 ** dec)) if dec else 0
        zero_tail = int(rng.integers(0, 5))
        if dec and zero_tail == 0: frac = 0                                    # a fraction of zeros: no fraction in the canonical text
        elif dec and zero_tail == 1 and dec > 1: frac -= frac % 10 ** int(rng.integers(1, dec))  # trailing zeros
        y, mo, d_, _ = erfa.jd2cal(2400000.5, float(mjd))
        y, mo, d_ = int(y), int(mo), int(d_)
        ds = f'{s:02d}' + (f'.{frac:0{dec}d}' if dec else '')
        if doy_form:
            doy = date(y, mo, d_).toordinal() - date(y, 1, 1).toordinal() + 1
            text = f'{y:04d}-{doy:03d}T{h:02d}:{mi:02d}:{ds}'
        else:
            text = f'{y:04d}-{mo:02d}-{d_:02d}T{h:02d}:{mi:02d}:{ds}'
        text += 'Z' if z else ''
        a, b = erfa.dtf2d('TAI', y, mo, d_, h, mi, float(ds))
        fr = f'{frac:0{dec}d}'.rstrip('0') if dec else ''
        canonical = f'{y:04d}-{mo:02d}-{d_:02d}T{h:02d}:{mi:02d}:{s:02d}' + ('.' + fr if fr else '')
        mine = parse_iso(text)
        assert struct.pack('<dd', float(a), float(b)) == struct.pack('<dd', mine['a'], mine['b']), text       # ERFA's parts are the reader's
        assert iso_of({'a': float(a), 'b': float(b)}, 9) == canonical, (text, canonical)                     # the writer's text
        ey, em, ed, hmsf = erfa.d2dtf('TAI', 9, float(a), float(b))                                          # and ERFA's own fields
        assert (int(ey), int(em), int(ed), int(hmsf['h']), int(hmsf['m']), int(hmsf['s']), int(hmsf['f'])) == (y, mo, d_, h, mi, s, frac * 10 ** (9 - dec) if dec else 0)
        epochs.append({'text': text, 'a': float(a), 'b': float(b), 'canonical': canonical})
    assert len(epochs) == 300 and len({e['text'] for e in epochs}) == 300
    assert {e['text'].endswith('Z') for e in epochs} == {True, False} and {len(e['text'].split('T')[0]) for e in epochs} == {10, 8}
    assert sorted({len(e['text'].split('T')[1].rstrip('Z').partition('.')[2]) for e in epochs}) == list(range(10))
    assert sum(e['text'].rstrip('Z') != e['canonical'] for e in epochs if len(e['text'].split('T')[0]) == 10) > 20

    # ---- dates (200), each in the first three splits of Task 1's fixture
    days = rng.integers(mjd0, mjd1 + 1, 200)
    fracs = rng.random(200)
    dates, worst = [], Fraction(0)
    for mjd, fr in zip(days, fracs):
        mjd, fr = int(mjd), float(fr)
        day = 2400000.5 + float(mjd)
        splits = [{'a': day, 'b': fr}, {'a': 2400000.5, 'b': float(mjd) + fr}, {'a': day + fr, 'b': 0.0}]
        for sp in splits:
            r_ = write_opm(dict(base_opm, epoch=sp)); assert r_['ok'], (sp, r_)
            back = parse_opm(r_['value'])['value']['epoch']
            err = abs(Fraction(back['a']) + Fraction(back['b']) - Fraction(sp['a']) - Fraction(sp['b'])) * 86400
            worst = max(worst, err)
        dates.append({'mjd': mjd, 'fraction': fr, 'splits': splits})
    assert len(dates) == 200 and worst <= Fraction(7, 10 ** 10), float(worst)

    # ---- the broken files (41)
    L = base_opm_text.split('\n'); O = base_oem_text.split('\n')
    state1, state2 = O[12], O[13]
    x_line, y_line = L[9], L[10]
    first_number = state1.split(' ')[1]
    broken = [
        ('not-an-odm.opm', sub1(base_opm_text, L[0] + '\n', ''), 'not-an-odm', 1),
        ('unsupported-version.opm', sub1(base_opm_text, 'CCSDS_OPM_VERS = 3.0', 'CCSDS_OPM_VERS = 4.0'), 'unsupported-version', 1),
        ('missing-keyword.opm', sub1(base_opm_text, L[14] + '\n', ''), 'missing-keyword', None),
        ('missing-keyword-header.opm', sub1(base_opm_text, L[2] + '\n', ''), 'missing-keyword', None),
        ('missing-keyword.oem', sub1(base_oem_text, O[10] + '\n', ''), 'missing-keyword', None),
        ('missing-keyword-group.opm', sub1(base_opm_text, L[15] + '\n', 'SEMI_MAJOR_AXIS = 6778.137 [km]\nECCENTRICITY = 0.001\n' + L[15] + '\n'), 'missing-keyword', None),
        ('keyword-out-of-place.opm', sub1(base_opm_text, x_line + '\n' + y_line + '\n', y_line + '\n' + x_line + '\n'), 'keyword-out-of-place', 11),
        ('keyword-out-of-place-twice.opm', sub1(base_opm_text, L[4] + '\n', L[4] + '\n' + L[4] + '\n'), 'keyword-out-of-place', 6),
        ('keyword-out-of-place-comment.oem', sub1(base_oem_text, state1 + '\n', state1 + '\nCOMMENT between two states\n'), 'keyword-out-of-place', 14),
        ('unknown-keyword.opm', sub1(base_opm_text, L[8] + '\n', 'FOO = 1\n' + L[8] + '\n'), 'unknown-keyword', 9),
        ('bad-number.opm', sub1(base_opm_text, x_line, x_line.replace('.', ',', 1)), 'bad-number', 10),
        ('bad-number.oem', sub1(base_oem_text, state1, state1.replace(first_number, first_number + 'km', 1)), 'bad-number', 13),
        ('bad-epoch.opm', sub1(base_opm_text, L[8], 'EPOCH = 2024-02-30T12:00:00'), 'bad-epoch', 9),
        ('bad-epoch-leap.opm', sub1(base_opm_text, L[8], 'EPOCH = 2016-12-31T23:59:60'), 'bad-epoch', 9),
        ('bad-epoch.oem', sub1(base_oem_text, state2, state2.replace('2024-03-20T12:01:00', '2024-03-20T12:01', 1)), 'bad-epoch', 14),
        ('bad-unit.opm', sub1(base_opm_text, x_line, x_line.replace('[km]', '[m]')), 'bad-unit', 10),
        ('bad-unit-mass.opm', sub1(base_opm_text, L[15], L[15].replace('[kg]', '[g]')), 'bad-unit', 16),
        ('bad-line.opm', sub1(base_opm_text, L[3], L[3].replace(' = ', ' ', 1)), 'bad-line', 4),
        ('bad-line.oem', sub1(base_oem_text, state2, ' '.join(state2.split(' ')[:6])), 'bad-line', 14),
        ('empty-segment.oem', sub1(base_oem_text, '\n'.join(O[12:15]) + '\n', ''), 'empty-segment', None),
        ('not-ascending.oem', sub1(base_oem_text, state1 + '\n' + state2 + '\n', state2 + '\n' + state1 + '\n'), 'not-ascending', 14),
        ('not-ascending-twice.oem', sub1(base_oem_text, state1 + '\n', state1 + '\n' + state1 + '\n'), 'not-ascending', 14),
        ('outside-segment-span.oem', sub1(base_oem_text, 'STOP_TIME = 2024-03-20T12:02:00', 'STOP_TIME = 2024-03-20T12:01:00'), 'outside-segment-span', 15),
        ('outside-segment-span-start.oem', sub1(base_oem_text, 'START_TIME = 2024-03-20T12:00:00', 'START_TIME = 2024-03-20T12:01:00'), 'outside-segment-span', 13),
        ('not-finite.opm', sub1(base_opm_text, x_line, 'X = 1E999 [km]'), 'not-finite', 10),
        ('time-system-changes.oem', base_oem_text + 'META_START' + base_oem_text.split('META_START')[1].replace('2024-03-20T12', '2024-03-20T13').replace('TIME_SYSTEM = UTC', 'TIME_SYSTEM = TAI'),
         'time-system-changes', 21),
    ]
    man_lines = [f'{k} = {v}' for k, v in maneuver('2024-03-20T13:00:00', '0.001')]
    nl = lambda ls: '\n'.join(ls) + '\n'
    broken += [   # the review round
        ('bad-number-unit-glued.opm', sub1(base_opm_text, x_line, x_line.replace(' [km]', '[km]')), 'bad-number', 10),
        ('missing-keyword-maneuver-member.opm', base_opm_text + nl(man_lines[:1] + man_lines[2:]), 'missing-keyword', 19),
        ('missing-keyword-maneuver-cut.opm', base_opm_text + nl(man_lines[:6]), 'missing-keyword', None),
        ('missing-keyword-covariance.opm', base_opm_text + nl(['COV_REF_FRAME = RTN'] + [f'{k} = 0.0' for k in COV_ROWS[:20]]), 'missing-keyword', None),
        ('keyword-out-of-place-comment.opm', sub1(base_opm_text, L[8] + '\n', L[8] + '\nCOMMENT late\n'), 'keyword-out-of-place', 10),
        ('keyword-out-of-place-comment-metadata.oem', sub1(base_oem_text, O[4] + '\n', O[4] + '\nCOMMENT late\n'), 'keyword-out-of-place', 6),
        ('missing-keyword-metadata.opm', sub1(base_opm_text, L[4] + '\n', ''), 'missing-keyword', None),
        ('missing-keyword-metadata.oem', sub1(base_oem_text, O[5] + '\n', ''), 'missing-keyword', None),
        ('bad-epoch-ref-frame.opm', sub1(base_opm_text, L[6] + '\n', L[6] + '\nREF_FRAME_EPOCH = soon\n'), 'bad-epoch', 8),
        ('bad-unit-coeff.opm', sub1(base_opm_text, L[16], L[16] + ' [m**2]'), 'bad-unit', 17),
        ('bad-number-degree.oem', sub1(base_oem_text, O[10] + '\n', O[10] + '\nINTERPOLATION = LAGRANGE\nINTERPOLATION_DEGREE = 7.0\n'), 'bad-number', 13),
        ('keyword-out-of-place-meta.oem', sub1(base_oem_text, 'META_START\n', ''), 'keyword-out-of-place', 4),
        ('unknown-keyword-data.oem', sub1(base_oem_text, state1 + '\n', state1 + '\nFOO = 1\n'), 'unknown-keyword', 14),
        ('bad-line-after-covariance.oem', base_oem_text + nl(['COVARIANCE_START', '1.0E-6', 'COVARIANCE_STOP', state1]), 'bad-line', 19),
        ('missing-keyword-version.opm', sub1(base_opm_text, 'CCSDS_OPM_VERS = 3.0', 'CCSDS_OPM_VERS ='), 'missing-keyword', 1),
    ]
    assert len(broken) == 41 and len({b[0] for b in broken}) == 41 and len({b[2] for b in broken}) == 14
    for name, text, code, line in broken:
        r_ = (parse_opm if name.endswith('.opm') else parse_oem)(text)
        got = ('ok', None) if r_['ok'] else (r_['error']['code'], r_['error']['line'])
        assert got[0] == code, f'BLOCKED {name}: the reader gives {got}, the table says {code} at {line}'
        assert line is None or got[1] == line, f'BLOCKED {name}: the reader gives {got}, the table says {code} at {line}'
    broken_found = {name: (parse_opm if name.endswith('.opm') else parse_oem)(text)['error'] for name, text, _, _ in broken}

    # ---- the writer's refusals, as data for the test: [path, value] changes, the code the writer must give
    nonfinite = [('NaN', 'NaN'), ('+Infinity', 'Infinity'), ('-Infinity', '-Infinity')]
    zero3 = {'x': 0.0, 'y': 0.0, 'z': 0.0}
    refuse = []
    for label, path in [('epoch.a', ['epoch', 'a']), ('epoch.b', ['epoch', 'b'])] + [(f'state.{g}.{c}', ['state', g, c]) for g in 'rv' for c in 'xyz'] \
            + [(f'spacecraft.{f}', ['spacecraft', f]) for f in ('mass', 'solarRadArea', 'solarRadCoeff', 'dragArea', 'dragCoeff')]:
        for nm, v in nonfinite:
            refuse.append({'name': f'opm {label} {nm}', 'kind': 'opm', 'changes': [[path, {'num': v}]], 'code': 'not-finite'})
    for label, path in [(f'segments.0.metadata.{k}.{p}', ['segments', 0, 'metadata', k, p]) for k in ('startTime', 'stopTime') for p in 'ab'] \
            + [(f'segments.0.states.{i}.t.{p}', ['segments', 0, 'states', i, 't', p]) for i in range(3) for p in 'ab'] \
            + [(f'segments.0.states.{i}.{g}.{c}', ['segments', 0, 'states', i, g, c]) for i in range(3) for g in 'rva' for c in 'xyz'] \
            + [(f'segments.0.metadata.{k}.{p}', ['segments', 0, 'metadata', k, p]) for k in ('useableStartTime', 'useableStopTime') for p in 'ab']:
        for nm, v in nonfinite:
            changes = []
            if path[2] == 'states' and path[4] == 'a':                                                    # an acceleration the base state lacks
                changes.append([path[:5], dict(zero3)])
            if path[2] == 'metadata' and path[3] in ('useableStartTime', 'useableStopTime'):              # a useable time the base lacks
                changes.append([path[:4], dict(base_oem['segments'][0]['metadata']['startTime'])])
            refuse.append({'name': f'oem {label} {nm}', 'kind': 'oem', 'changes': changes + [[path, {'num': v}]], 'code': 'not-finite'})
    # the year 12000: the Julian date of 12000-06-15 0 h in the proleptic Gregorian calendar (Fliegel and Van Flandern)
    yy, mm, dd = 12000, 6, 15
    jdn = (1461 * (yy + 4800 + (mm - 14) // 12)) // 4 + (367 * (mm - 2 - 12 * ((mm - 14) // 12))) // 12 - (3 * ((yy + 4900 + (mm - 14) // 12) // 100)) // 4 + dd - 32075
    year12000 = {'a': jdn - 0.5, 'b': 0.0}
    assert year12000['a'] > jd_of(9999, 12, 31) + 1
    refuse += [
        {'name': 'opm an epoch in the year 12000', 'kind': 'opm', 'changes': [[['epoch'], year12000]], 'code': 'bad-epoch'},
        {'name': 'opm a creationDate of today', 'kind': 'opm', 'changes': [[['header', 'creationDate'], 'today']], 'code': 'bad-epoch'},
        {'name': 'oem a stopTime in the year 12000', 'kind': 'oem', 'changes': [[['segments', 0, 'metadata', 'stopTime'], year12000]], 'code': 'bad-epoch'},
        {'name': 'opm a line break in a comment', 'kind': 'opm', 'changes': [[['header', 'comments'], ['one\nX = 1']]], 'code': 'bad-line'},
        {'name': 'opm a non-ASCII object name', 'kind': 'opm', 'changes': [[['metadata', 'objectName'], 'STATIÖN']], 'code': 'bad-line'},
        {'name': 'opm a comment of 300 characters', 'kind': 'opm', 'changes': [[['header', 'comments'], ['x' * 300]]], 'code': 'bad-line'},
        {'name': 'oem a comment of 300 characters', 'kind': 'oem', 'changes': [[['segments', 0, 'comments'], ['x' * 300]]], 'code': 'bad-line'},
        {'name': 'oem states out of order', 'kind': 'oem', 'changes': [[['segments', 0, 'states'], 'reverse']], 'code': 'not-ascending'},
        {'name': 'oem a state after stopTime', 'kind': 'oem', 'changes': [[['segments', 0, 'metadata', 'stopTime'], at_text(90.0)[1]]], 'code': 'outside-segment-span'},
        {'name': 'oem no states', 'kind': 'oem', 'changes': [[['segments', 0, 'states'], []]], 'code': 'empty-segment'},
        {'name': 'oem no segments', 'kind': 'oem', 'changes': [[['segments'], []]], 'code': 'missing-keyword'},
        {'name': 'opm an empty originator', 'kind': 'opm', 'changes': [[['header', 'originator'], '']], 'code': 'missing-keyword'},
        {'name': 'opm two of the seven Keplerian entries', 'kind': 'opm',
         'changes': [[['other'], [{'key': 'SEMI_MAJOR_AXIS', 'value': '6778.137 [km]'}, {'key': 'ECCENTRICITY', 'value': '0.001'}]]], 'code': 'missing-keyword'},
        {'name': 'opm a key the standard does not have', 'kind': 'opm', 'changes': [[['other'], [{'key': 'FOO', 'value': '1'}]]], 'code': 'unknown-keyword'},
        {'name': 'opm a user-defined entry before a maneuver', 'kind': 'opm',
         'changes': [[['other'], [{'key': 'USER_DEFINED_A', 'value': '1'}, {'key': 'MAN_EPOCH_IGNITION', 'value': '2024-03-20T13:00:00'}]]], 'code': 'keyword-out-of-place'},
    ]

    def apply(content, changes):
        import copy
        m = copy.deepcopy(content)
        for path, value in changes:
            o = m
            for p in path[:-1]: o = o[p]
            if value == 'reverse': o[path[-1]].reverse()
            elif isinstance(value, dict) and set(value) == {'num'}: o[path[-1]] = float(value['num'])
            else: o[path[-1]] = copy.deepcopy(value)
        return m

    for nm, v in nonfinite:
        refuse.append({'name': f'oem interpolationDegree {nm}', 'kind': 'oem', 'changes': [[['segments', 0, 'metadata', 'interpolationDegree'], {'num': v}]], 'code': 'not-finite'})
    expected_refusals = Counter()
    for rf in refuse:
        content = apply(base_opm if rf['kind'] == 'opm' else base_oem, rf['changes'])
        r_ = (write_opm if rf['kind'] == 'opm' else write_oem)(content)
        assert not r_['ok'] and r_['error']['code'] == rf['code'], (rf['name'], r_)
        expected_refusals[rf['code']] += 1
    assert len(expected_refusals) == 9

    # ---- the longest line: nine numbers of -1.2345678901234567e-300 at nine decimals, 254 characters
    x = -1.2345678901234567e-300
    t_long = parse_iso('2024-03-20T12:00:00.123456789')
    long_oem = {'header': base_oem['header'], 'segments': [{'metadata': dict(meta, startTime=t_long, stopTime=t_long), 'comments': [],
                'states': [{'t': t_long, 'r': {'x': x, 'y': x, 'z': x}, 'v': {'x': x, 'y': x, 'z': x}, 'a': {'x': x, 'y': x, 'z': x}}], 'covarianceText': []}]}
    r_ = write_oem(long_oem)
    assert r_['ok'] and len(r_['value'].split('\n')[-2]) == 254 and same(parse_oem(r_['value'])['value'], long_oem)
    assert r_['value'].split('\n')[-2] == ' '.join(['2024-03-20T12:00:00.123456789'] + ['-1.2345678901234568E-303'] * 9)

    # ---- the files
    layout = dict(
        numbers='[{x, text3, text0}]: 2,000 doubles (1,000 of orbital size, magnitudes 10^U(-3, 9), half negative; 1,000 raw bit patterns, finite) and the 44 EDGES; text3 and text0 are the texts at shift 3 and 0',
        baseOpm='the content of base.opm in the interface\'s shape (Opm); a two-part date is {a, b}, a vector {x, y, z}; metres, m/s, kg',
        baseOem='the content of base.oem (Oem)',
        epochs='[{text, a, b, canonical}]: 300 texts of 0 to 9 decimals, calendar and day-of-year forms, with and without Z; a and b of erfa.dtf2d(TAI, ...); canonical the calendar form, no Z, the fraction\'s trailing zeros and a bare point removed',
        dates='[{mjd, fraction, splits: [{a, b} x 3]}]: 200 dates in three splits: (the day\'s JD at 0 h, the fraction), (2400000.5, mjd + fraction), (the whole date, 0)',
        opm='a full OPM (Opm): every block, a second maneuver; written.opm is the generator\'s writer\'s text of it',
        oem='a full OEM (Oem): two segments (the second with accelerations), comments, a covariance section; written.oem is the text of it',
        referenceReading='{opm, oem}: {exact, orekit}, one number each for the state lines (and the OPM\'s spacecraft block: shift 0) of reference.opm and reference.oem in file order: the correctly rounded value of its text times 10^shift, and Orekit\'s own reading of it',
        broken='[{file, code, line}]: 41 files of broken/; line is null where the table does not pin one',
        writerRefuses='[{name, kind, changes, code}]: changes are [path, value] applied to baseOpm or baseOem; a value {num: "NaN"|"Infinity"|"-Infinity"} is that number; "reverse" reverses the array at the path; the writer must refuse with `code`')
    doc = dict(
        generator=f'this script\'s own writer and reader of OPM and OEM (KVN) by the task\'s text; Orekit {ok["versions"]["orekit"]} (orekit_jpype {ok["versions"]["orekit_jpype"]}), '
                  f'NumericalPropagator with DormandPrince853Integrator, level D, from the initial state of orekit-station.json, and its WriterBuilder and ParserBuilder for reference.opm and reference.oem; '
                  f'pyerfa {ok["versions"]["pyerfa"]} dtf2d and d2dtf for the epochs; numpy {ok["versions"]["numpy"]} default_rng({SEED}) for the draws',
        script='make_odm_fixture.py', versions=ok['versions'], seed=SEED, data=ok['data'],
        sources=['tests/fixtures/astro/evidence/p3a-precheck/e7/sample.py (EDGES, imported)', 'tests/fixtures/astro/evidence/p3a-precheck/e7/mock_odm.py (number and epoch functions, copied and marked)',
                 'tests/fixtures/astro/trajectories/make_trajectories.py (the Orekit set-up, copied)', 'tests/fixtures/astro/trajectories/orekit-station.json (the initial state)'],
        layout=layout, numbers=numbers, baseOpm=base_opm, baseOem=base_oem, epochs=epochs, dates=dates, opm=opm, oem=oem,
        referenceReading=ref, broken=[{'file': n, 'code': c, 'line': l} for n, _, c, l in broken], writerRefuses=refuse)
    text = dump(doc) + '\n'
    back = json.loads(text)
    assert [len(back[k]) for k in ('numbers', 'epochs', 'dates', 'broken')] == [2044, 300, 200, 41] and len({b['code'] for b in back['broken']}) == 14

    files = {'base.opm': base_opm_text, 'base.oem': base_oem_text, 'written.opm': written_opm, 'written.oem': written_oem,
             'reference.opm': ref_opm_text, 'reference.oem': ref_oem_text}
    for name, t, _, _ in broken: files['broken/' + name] = t
    assert max(len(t.encode()) for t in files.values()) < MAX_SIZE and len(text.encode()) < MAX_SIZE
    (HERE / 'broken').mkdir(exist_ok=True)
    for name, t in files.items(): write_text(HERE / name, t)
    (HERE / 'odm.json').write_bytes(text.encode('ascii'))

    # ---- what it found
    sizes = {n: len(t.encode()) for n, t in files.items()}
    big = max(sizes, key=sizes.get)
    print(f'odm.json: {len(text.encode())} bytes; the largest other file: {big} {sizes[big]} bytes')
    print(f'counts: numbers {len(numbers)}, epochs {len(epochs)}, dates {len(dates)}, broken {len(broken)}, codes {len({b[2] for b in broken})}; '
          f'base.opm {len(base_opm_text.splitlines())} lines, base.oem {len(base_oem_text.splitlines())} lines; writer refusals {len(refuse)} ({dict(expected_refusals)})')
    print('broken:', ', '.join(f'{n} {broken_found[n]["code"]}@{broken_found[n]["line"]}' for n, _, _, _ in broken))
    for kind in ('opm', 'oem'):
        c = reading[kind]; n = sum(c.values())
        print(f'Orekit against the correctly rounded value, {kind}: {n} numbers, same {c[0]}, one step apart {c[1]}, two {c[2]}; worst {max(c)} step(s)')
    print(f'any date and back: worst {float(worst):.3e} s over {3 * len(dates)} cases; longest line of written.oem {max(map(len, written_oem.split(chr(10))))} characters')
    print('versions', ok['versions'])


if __name__ == '__main__':
    main()

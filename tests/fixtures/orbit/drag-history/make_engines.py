"""
H11 of S20-3B-OE9 section 11: real satellites that held their orbit by an engine, a year of sets each, for
tests/heavy/drag-history.test.ts. The objects and years were fixed by the reference author on 2026-12-23 before any
of their sets was fetched or run (the rule is RULE below, and the README of the hand-over):

- ISS (Zarya, 25544) in 2000, 2001, 2002 and 2003; Mir (16609) in 1995 and 1998;
- sun-synchronous imagers that kept their ground track by burns: Landsat 5 (14780) 1995, SPOT 2 (20436) 1995,
  ERS-2 (23560) 2000, Landsat 7 (25682) 2001, Terra (25994) 2001;
- the Iridium payload with the lowest catalogue number among those launched in 1997 that GCAT does not list as
  decayed before 2004 (Iridium 8, 24792), in 2001.

The year is the 365 days up to Jan 1 of the next year, 0 h UTC, as make_drag_history.py's window() takes them (the
development half's generator, /mnt/project-files/orbitlab/drag-history/); only sets of NORAD origin, all before
2004. Each object-year gives two histories: `thinned`, by that generator's thinned() unchanged, and `all`, every NOR
set of the window in file order. An object-year whose window fails that generator's test_lead is dropped and named.
The archive's reader and its rules are tests/fixtures/reentry/make_agencies.py's, copied below unchanged (ddate,
num, exponential, readable, nor_sets, fetch), with window, test_lead and thinned from make_drag_history.py.

    python3 make_engines.py satcat.tsv cache/ engines.json

Files missing from cache/ are fetched, one a second.
"""
import datetime as dt
import json
import math
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ARCHIVE = 'https://planet4589.org/space/elements/{dir:05d}/S{num:05d}'
CHOSEN = [
    (25544, 'ISS (Zarya)', 'station', (2000, 2001, 2002, 2003)),
    (16609, 'Mir', 'station', (1995, 1998)),
    (14780, 'Landsat 5', 'sun-synchronous imager', (1995,)),
    (20436, 'SPOT 2', 'sun-synchronous imager', (1995,)),
    (23560, 'ERS-2', 'sun-synchronous imager', (2000,)),
    (25682, 'Landsat 7', 'sun-synchronous imager', (2001,)),
    (25994, 'Terra', 'sun-synchronous imager', (2001,)),
    (24792, 'Iridium 8', 'low communications', (2001,)),
]


# ---- copied from make_agencies.py -----------------------------------------------------------------------------
def ddate(d):
    """GCAT's DDate as a time: to the minute where given, noon for a day; None if not to the day."""
    m = re.match(r'(\d{4}) (\w{3})\s+(\d+)(?:\s+(\d{2})(\d{2}))?', d)
    if not m:
        return None, None
    day = dt.datetime.strptime(f'{m[1]} {m[2]} {m[3]}', '%Y %b %d')
    if m[4]:
        return day.replace(hour=int(m[4]), minute=int(m[5])), 'minute'
    return day.replace(hour=12), 'day'


def num(f):
    f = f.strip()
    return float(f) if re.fullmatch(r'[+-]?(\d+\.?\d*|\.\d+)', f) else None


def exponential(f):
    f = f.ljust(8)[:8]
    if f.strip() == '':
        return 0.0
    sign, digits, esign, edigit = f[0], f[1:6].replace(' ', '0'), f[6], '0' if f[7] == ' ' else f[7]
    if sign not in ' +-' or not re.fullmatch(r'\d{5}', digits) or esign not in ' +-' or not edigit.isdigit():
        return None
    return float(f"{'-' if sign == '-' else ''}0.{digits}") * 10 ** int(f"{'-' if esign == '-' else ''}{edigit}")


def readable(l1, l2):
    """The checks src/orbit/tle.ts parseTle makes; the epoch, or None."""
    l1, l2 = l1.rstrip(), l2.rstrip()
    if not (len(l1) >= 64 and l1.startswith('1 ') and l1[23] == '.'):
        return None
    if not (len(l2) >= 63 and l2.startswith('2 ') and all(l2[k] == '.' for k in (11, 20, 37, 46))):
        return None
    if not (l1[2:7].strip().isdigit() and l1[2:7].strip() == l2[2:7].strip()):
        return None
    yy, days = num(l1[18:20]), num(l1[20:32])
    if None in (yy, days, num(l1[33:43]), exponential(l1[44:52]), exponential(l1[53:61])):
        return None
    ecc = l2[26:33].replace(' ', '0')
    if None in (num(l2[8:16]), num(l2[17:25]), num(l2[34:42]), num(l2[43:51]), num(l2[52:63])) or not re.fullmatch(r'\d{7}', ecc):
        return None
    year = int(yy) + (2000 if yy < 57 else 1900)
    return dt.datetime(year, 1, 1) + dt.timedelta(days=days - 1)


def nor_sets(text):
    """The readable sets of NORAD origin in one archive file, in file order."""
    lines = text.splitlines()
    out = []
    for i in range(len(lines) - 2):
        l1, l2, l3 = lines[i], lines[i + 1], lines[i + 2]
        if not (l1.startswith('1') and l2.startswith('2') and l3.startswith('3')):
            continue
        origin, problem = l3[14:20].strip(), l3[21:23].strip()
        eltype, frame, tsys, primary = l3[24:28].strip(), l3[29:33].strip(), l3[34:38].strip(), l3[39:69].strip()
        if origin != 'NOR' or l3[12:13] not in ('1', ' ', ''):
            continue
        if eltype not in ('', 'SGP4') or frame not in ('', 'TEME') or tsys not in ('', 'UTC') or primary not in ('', 'Earth'):
            continue
        epoch = readable(l1, l2)
        if epoch is None:
            continue
        out.append({'epoch': epoch, 'line1': l1.rstrip(), 'line2': l2.rstrip(), 'line3': l3.rstrip(), 'problem': problem})
    return out


def fetch(norad, cache, state):
    path = cache / f'S{norad:05d}'
    if path.exists():
        return path.read_text(encoding='latin-1')
    if Path(f'{path}.404').exists():
        return None
    wait = state['last'] + 1.0 - time.monotonic()
    if wait > 0:
        time.sleep(wait)
    url = ARCHIVE.format(dir=norad // 100 * 100, num=norad)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Orbitlab fixture builder (one request a second)'})
        body = urllib.request.urlopen(req, timeout=60).read()
    except urllib.error.HTTPError as e:
        state['last'] = time.monotonic()
        if e.code == 404:
            Path(f'{path}.404').write_text('')
            return None
        raise
    state['last'] = time.monotonic()
    path.write_bytes(body)
    return body.decode('latin-1')
# ---- end of the copy ------------------------------------------------------------------------------------------


def ecc(s):
    return float('0.' + s['line2'][26:33].replace(' ', '0'))


def window(sets, lead):
    lo = lead - dt.timedelta(days=365)
    return [s for s in sets if lo < s['epoch'] <= lead]


def test_lead(sets, lead):
    """None when the lead passes, else the reason it fails."""
    w = window(sets, lead)
    if len(w) < 12:
        return 'fewer than 12 sets in the 365 days'
    first, last = min(s['epoch'] for s in w), max(s['epoch'] for s in w)
    if (last - first).total_seconds() < 200 * 86400:
        return 'sets span less than 200 days'
    if (lead - last).total_seconds() > 10 * 86400:
        return 'last set more than 10 days before the lead'
    lastset = next(s for s in w if s['epoch'] == last)
    if not ecc(lastset) < 0.1:
        return 'eccentricity of the last set 0.1 or more'
    return None


def thinned(sets, lead):
    w = window(sets, lead)
    keep = []
    for j in range(37):
        mark = lead - dt.timedelta(days=10 * j)
        best = None
        for s in w:
            if best is None or abs(s['epoch'] - mark) < abs(best['epoch'] - mark):
                best = s
        if best is not None and all(best is not k for k in keep):
            keep.append(best)
    last = max(w, key=lambda s: s['epoch'])
    last = next(s for s in w if s['epoch'] == last['epoch'])
    if all(last is not k for k in keep):
        keep.append(last)
    return sorted(keep, key=lambda s: s['epoch'])


iso = lambda d: d.strftime('%Y-%m-%dT%H:%M:%S.%fZ')
out_set = lambda s: {'epoch': iso(s['epoch']), 'line1': s['line1'], 'line2': s['line2'], 'line3': s['line3']}


satcat, cache, out_path = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
rows = {}
with open(satcat, encoding='utf-8') as f:
    names = f.readline().lstrip('#').rstrip('\n').split('\t')
    for line in f:
        if not line.startswith('#'):
            r = dict(zip(names, [x.strip() for x in line.rstrip('\n').split('\t')]))
            if r['Satcat'].isdigit():
                rows[int(r['Satcat'])] = r
updated = re.search(r'Updated (.+)', open(satcat, encoding='utf-8').read(4000))
cache.mkdir(parents=True, exist_ok=True)
state = {'last': 0.0}
histories, dropped = [], []
for norad, label, kind, years in CHOSEN:
    r = rows[norad]
    assert label.split(' (')[0].split()[0].lower() in (r['Name'] + ' ' + r['PLName'] + ' ' + label).lower(), (norad, r['Name'])
    text = fetch(norad, cache, state)
    sets = nor_sets(text) if text else []
    for year in years:
        lead = dt.datetime(year + 1, 1, 1)
        why = test_lead(sets, lead) if sets else 'no file in the archive'
        if why is not None:
            dropped.append({'norad': norad, 'name': label, 'year': year, 'why': why})
            continue
        histories.append({
            'norad': norad, 'name': label, 'gcatName': r['Name'], 'kind': kind, 'year': year, 'lead': iso(lead),
            'thinned': [out_set(s) for s in thinned(sets, lead)],
            'all': [out_set(s) for s in window(sets, lead)],
        })
attribution = ('Catalogue: J. McDowell, General Catalog of Artificial Space Objects, https://planet4589.org/space/gcat '
               f'(satcat.tsv, {updated[1].strip() if updated else "?"}), CC BY 4.0. Element sets: J. McDowell, historical '
               'element sets, https://planet4589.org/space/ele.html, only sets of origin NOR (NORAD, before 2004, distributed '
               f'without restriction), fetched {dt.date.today().isoformat()}.')
out = {'attribution': attribution, 'rule': __doc__.strip().split('\n\n')[1], 'dropped': dropped, 'histories': histories}
Path(out_path).write_text(json.dumps(out, indent=1) + '\n')
print(json.dumps({'histories': len(histories), 'dropped': dropped,
                  'sets': [(h['name'], h['year'], len(h['thinned']), len(h['all'])) for h in histories]}, indent=1), file=sys.stderr)

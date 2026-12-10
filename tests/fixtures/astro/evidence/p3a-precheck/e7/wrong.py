"""The deliberately wrong variants (switches of mock_odm.WRONG) against the assertions proposed for the test file.
Run after ref_numbers.py, samples.py and errors.py (it reads their files). No Orekit here: the reference's reading of a
number is float(text) * 1000, as ref_numbers.py measured on 335,529 numbers."""
import os, struct, sys
from decimal import Decimal
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mock_odm as M
from sample import doubles
HERE, OUT = Path(__file__).resolve().parent, Path(os.environ['P3_OUT'])
bits = lambda x: struct.pack('<d', x)


def ulps(a, b):
    ia, ib = (struct.unpack('<q', bits(v))[0] for v in (a, b))
    f = lambda i: i if i >= 0 else -(i & (2 ** 63 - 1))
    return abs(f(ia) - f(ib))


xs = doubles()
seeded = (OUT / 'seeded.oem').read_text()
words = [w for line in seeded.splitlines() if line[:2] == '20' for w in line.split()[1:]]
exact = [float(Decimal(w) * 1000) for w in words]
ref = [float(w) * 1000 for w in words]
mock_oem = (HERE / 'samples/mock.oem').read_text(); ref_opm = (HERE / 'samples/reference.opm').read_text()
truth = M.parse_oem(mock_oem)['value']
broken = lambda name: (HERE / 'samples/broken' / name).read_text()


def flat(v):
    return [x for seg in v['segments'] for s in seg['states'] for x in s['r'] + s['v'] + s.get('a', ())]


def assertions():
    """each proposed assertion -> (holds?, what was measured)"""
    out = {}
    bad = sum(1 for x in xs if bits(M.num_of(M.num_text(x, 3), 3)) != bits(x))
    out['A write then read returns the same bits (1,000,000 seeded doubles)'] = (bad == 0, f'{bad} differ')
    r = M.parse_oem(seeded)
    if r['ok']:
        mine = flat(r['value'])
        nb = sum(1 for a, b in zip(mine, exact) if bits(a) != bits(b)); worst = max(ulps(a, b) for a, b in zip(mine, ref))
        out['B a reference-written OEM (180,000 numbers): same bits as the exactly rounded text * 1000'] = (nb == 0, f'{nb} differ')
        out['C the same file: within 1 ulp of the reference\'s own reading'] = (worst <= 1, f'worst {worst} ulp' if worst < 1e6 else f'worst {worst:.1e} ulp')
    else:
        out['B a reference-written OEM (180,000 numbers): same bits as the exactly rounded text * 1000'] = (False, 'not read: ' + r['error']['code'])
        out['C the same file: within 1 ulp of the reference\'s own reading'] = (False, 'not read: ' + r['error']['code'])
    r = M.parse_oem(mock_oem)
    same = r['ok'] and r['value'] == truth
    out['D samples/mock.oem read: every state equal to the fixture\'s (bits)'] = (same, 'equal' if same else ('not read: ' + r['error']['code'] if not r['ok'] else
                                                                                  f"{sum(1 for a, b in zip(flat(r['value']), flat(truth)) if bits(a) != bits(b))} of {len(flat(truth))} numbers differ, "
                                                                                  f"largest difference {max(abs(a - b) for a, b in zip(flat(r['value']), flat(truth))):.3e}"))
    r = M.parse_opm(ref_opm)
    out['E samples/reference.opm (units, padded keys) is read, X = 1935684.328945994 m'] = (r['ok'] and r['value']['state']['r'][0] == 1935684.328945994,
                                                                                          repr(r['value']['state']['r'][0]) if r['ok'] else 'not read: ' + r['error']['code'])
    w = M.write_oem(truth)
    out['F the writer\'s text of the fixture content equals samples/mock.oem'] = (w['ok'] and w['value'] == mock_oem, 'equal' if w['ok'] and w['value'] == mock_oem else
                                                                               (f"{sum(1 for a, b in zip(w['value'].split(), mock_oem.split()) if a != b)} words differ" if w['ok'] else w['error']['code']))
    for doy, cal in (('2024-080T12:00:07.5', '2024-03-20T12:00:07.5'), ('2023-365T00:00:00', '2023-12-31T00:00:00')):
        key = f'G day-of-year form {doy} gives the two-part date of {cal}'
        try:
            a, b = M.parse_iso(doy), M.parse_iso(cal)
            out[key] = (a == b, 'equal' if a == b else f'{a[0] - b[0]:+.1f} day')
        except M.OdmError as ex:
            out[key] = (False, ex.code)
    for name, code in (('not-ascending.oem', 'not-ascending'), ('not-ascending-twice.oem', 'not-ascending'), ('bad-unit.opm', 'bad-unit'), ('bad-number.oem', 'bad-number')):
        r = (M.parse_opm if name.endswith('opm') else M.parse_oem)(broken(name))
        got = 'ok' if r['ok'] else r['error']['code']
        if r['ok'] and name == 'bad-unit.opm': got += f", X = {r['value']['state']['r'][0]!r} m"
        out[f'H samples/broken/{name} gives {code}'] = (got == code, got)
    return out


base = assertions()
names = list(base)
print('the proposed rules (no switch): ' + ('every assertion holds' if all(v[0] for v in base.values()) else 'SOME ASSERTION FAILS: ' + str({k: v for k, v in base.items() if not v[0]})))
for k, v in base.items(): print(f'   {k}: {v[1]}')
variants = [('km-as-m', 'km read as metres (no factor of 1,000)'), ('swap-rv', 'velocity and position columns swapped in an OEM line'),
            ('doy-off-by-one', 'the day-of-year form read one day off'), ('15-digits', 'numbers written with 15 significant digits'),
            ('accept-unordered', 'an OEM segment\'s states accepted out of order'), ('unit-in-number', 'units in square brackets treated as part of the number (strict number form)'),
            ('unit-in-number-lenient', 'units treated as part of the number, the number read like parseFloat (leading part)'),
            ('naive-scale', 'the naive way: x / 1000 written, text * 1000 read')]
print('\n| wrong variant | assertions that fail (what was measured) | caught |')
print('|---|---|---|')
for switch, label in variants:
    M.WRONG.clear(); M.WRONG.add(switch)
    res = assertions()
    failed = [f'{k.split(" ")[0]}: {v[1]}' for k, v in res.items() if not v[0]]
    print(f'| {label} | {"; ".join(failed) or "none"} | {"yes" if failed else "NO"} |')
M.WRONG.clear()

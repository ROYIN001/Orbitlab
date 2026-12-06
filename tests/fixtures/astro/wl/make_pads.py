"""The pads' reference (plan S20-WL, Task 1, `astro-wl: pads`): ERFA gd2gc on WGS-84 for the 20 sites of
src/data/sites.ts and their named pads, the catalogue latitude taken as geodetic and the site's altitude as height above
the ellipsoid (a named pad carries no altitude and takes its site's). Writes pads.json beside itself.

The catalogue is read from src/data/sites.ts's text (degrees as written there); the test holds the fixture's inputs to
the catalogue it imports, so a parse that went wrong fails there, not silently.

Run:  PYTHONDONTWRITEBYTECODE=1 python3 tests/fixtures/astro/wl/make_pads.py
"""
import json, math, pathlib, re, sys
import erfa

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[3]
text = (REPO / 'src/data/sites.ts').read_text()
body = text[text.index('export const SITES'):] if 'export const SITES' in text else text

NUM = r'(-?\d+(?:\.\d+)?)'
site_re = re.compile(r"^  \{ id: '([a-z0-9]+)', name: (?:'[^']*'|\"[^\"]*\"), country: '[A-Z]+', latitude: " + NUM + ', longitude: ' + NUM + ', altitude: ' + NUM + ',', re.M)
pad_re = re.compile(r"\{ id: '([a-z0-9]+)', name: (?:'[^']*'|\"[^\"]*\"), latitude: " + NUM + ', longitude: ' + NUM + r' \}')

sites = []
matches = list(site_re.finditer(text))
for i, m in enumerate(matches):
    end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
    chunk = text[m.end():end]
    pads = []
    if 'pads: [' in chunk:
        block = chunk[chunk.index('pads: ['):chunk.index(']', chunk.index('pads: ['))]
        pads = [{'id': p.group(1), 'latitude': float(p.group(2)), 'longitude': float(p.group(3))} for p in pad_re.finditer(block)]
    sites.append({'id': m.group(1), 'latitude': float(m.group(2)), 'longitude': float(m.group(3)), 'altitude': float(m.group(4)), 'pads': pads})
assert len(sites) == 20, len(sites)
assert sum(len(s['pads']) for s in sites) == 4

DEG = math.pi / 180
rows = []
for s in sites:
    for pid, lat, lon in [(None, s['latitude'], s['longitude'])] + [(p['id'], p['latitude'], p['longitude']) for p in s['pads']]:
        x, y, z = erfa.gd2gc(1, lon * DEG, lat * DEG, s['altitude'])
        rows.append({'site': s['id'], 'pad': pid, 'latitude': lat, 'longitude': lon, 'altitude': s['altitude'], 'itrf': [float(x), float(y), float(z)]})

def f17(o):
    if isinstance(o, float):
        return float(f'{o:.17g}')
    if isinstance(o, dict):
        return {k: f17(v) for k, v in o.items()}
    return [f17(v) for v in o] if isinstance(o, list) else o

out = {
    'generator': 'tests/fixtures/astro/wl/make_pads.py',
    'libraries': 'pyerfa %s (gd2gc, ellipsoid 1 = WGS84); Python %s' % (erfa.__version__, '.'.join(map(str, sys.version_info[:3]))),
    'note': 'the catalogue of src/data/sites.ts: latitude and longitude in degrees (geodetic), altitude in m above the ellipsoid; itrf in m; pad null for the site\'s own point',
    'rows': rows,
}
(HERE / 'pads.json').write_text(json.dumps(f17(out), indent=1) + '\n')
print('pads.json: %d sites, %d points' % (len(sites), len(rows)))

"""OE-8 Task 4 (S20-3B-OE8 section 9, "The reference" (b)): the reference tool's optical refraction on a grid of
elevations, for the app's `refraction` (src/orbit/visibility.ts) to be held against it (row T5 of tests/oe8.test.ts).

Run in the reference environment, outside CI: Python with tests/fixtures/astro/trajectories/requirements-orekit.txt
(Orekit 13.1.9 through orekit_jpype) and Java 21. The model reads no data files, so no orekit-data archive is loaded.
Nothing here runs the application or its code.

The model: `EarthStandardAtmosphereRefraction()` with its default pressure and temperature (101,000 Pa and 283 K,
read back and stored), `getRefraction(trueElevation)` in radians. The elevations: the grid of the pre-check's table
from -1 deg to 89.8 deg (-1, 0, 0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30, 45, 60, 89.8) and every 0.1 deg from 0 to 20 deg
(k / 10 for k = 0 to 200), sorted, each once. Each row stores the elevation in degrees, the radians handed to the
model (math.radians of the degrees, so that the test hands the app the same double) and the model's answer in
radians. The output is byte-identical from run to run.

    python make_orekit_fixture.py [out.json]
"""
import json
import math
import os
import sys

import orekit_jpype

orekit_jpype.initVM()
from org.orekit.models.earth import EarthStandardAtmosphereRefraction  # noqa: E402

GRID = [-1, 0, 0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30, 45, 60, 89.8]
degrees = sorted(set(float(x) for x in GRID) | {k / 10 for k in range(201)})
model = EarthStandardAtmosphereRefraction()
rows = []
for d in degrees:
    e = math.radians(d)
    rows.append({'degrees': d, 'elevation': e, 'refraction': float(model.getRefraction(e))})
out = {
    'what': 'Orekit 13.1.9 EarthStandardAtmosphereRefraction().getRefraction(trueElevation) at its defaults; '
            'elevation and refraction in radians, the elevation also in degrees',
    'model': {'class': 'org.orekit.models.earth.EarthStandardAtmosphereRefraction',
              'pressurePa': float(model.getPressure()), 'temperatureK': float(model.getTemperature())},
    'rows': rows,
}
path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'orekit-refraction.json')
with open(path, 'w') as f:
    json.dump(out, f, indent=1)
    f.write('\n')
print(len(rows), 'rows ->', path)

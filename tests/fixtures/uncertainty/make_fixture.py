"""Expected values for tests/set-scatter.test.ts and tests/uncertainty.test.ts, worked out apart from the app.

    python3 make_fixture.py                      expected.json from sets.json
    python3 make_fixture.py HISTORY.json 58016…  sets.json too, from {number: [OMM records]}

Needs the sgp4 package (Brandon Rhodes's port of Vallado's code) and numpy; nothing is taken from the app.
The method is the one written in docs/development/reports/S20-P5-uncertainty.md. sets.json: element sets
of a few objects from CelesTrak (https://celestrak.org/NORAD/elements/), a month up to 28 December 2026.
"""
import datetime, json, math, os, sys
import numpy as np
from sgp4.model import WGS72, Satrec     # the port written in Python, which keeps its coefficients in sight

HERE = os.path.dirname(os.path.abspath(__file__)); TAU = 2 * math.pi; RAD = math.pi / 180
FIELDS = ('OBJECT_NAME', 'OBJECT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER',
          'MEAN_ANOMALY', 'NORAD_CAT_ID', 'ELEMENT_SET_NO', 'REV_AT_EPOCH', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT')
GROWTH = {'low': (38, 120, 38), 'mid': (88, 276, 34), 'high': (220, 1970, 690)}
DRAG_SHARE, HISTORY, FEWEST, FROM, TO, POINTS, CAP = 0.23, 30, 8, 0.5, 7.5, 8, 25


class Set:
    def __init__(self, r):
        self.t = (datetime.datetime.fromisoformat(r['EPOCH'][:26]) - datetime.datetime(1949, 12, 31)).total_seconds() / 86400
        self.s = Satrec(); n = r['MEAN_MOTION'] * TAU / 1440
        self.s.sgp4init(WGS72, 'i', r['NORAD_CAT_ID'], self.t, r['BSTAR'], 0, 0, r['ECCENTRICITY'], r['ARG_OF_PERICENTER'] * RAD,
                        r['INCLINATION'] * RAD, r['MEAN_ANOMALY'] * RAD, n, r['RA_OF_ASC_NODE'] * RAD)

    def at(self, days):
        e, r, v = self.s.sgp4_tsince(days * 1440)
        assert e == 0
        return np.array(r) * 1e3, np.array(v)

    def growth(self, days):
        s = self.s; t = days * 1440
        a = s.a * 6378135.0; perigee = a * (1 - s.ecco) - 6378135.0
        g = GROWTH['low' if perigee < 2e6 else 'mid' if perigee < 25e6 else 'high']
        drag = abs(a * s.no_unkozai * t * t * (s.t2cof + t * (s.t3cof + t * (s.t4cof + t * s.t5cof))))
        d = abs(days); wrong = DRAG_SHARE * drag
        # along = 3/4 n (da/dt) t^2 and the height then is (da/dt) t too low, so 4/3 along / (n t)
        lower = 4 / 3 * wrong / (s.no_unkozai * abs(t))
        return np.array([math.hypot(g[0] * d, lower), math.hypot(g[1] * d, wrong), g[2] * d])


def difference(early, late):
    """Mean squares over a revolution round the later epoch, in the earlier state's axes; the radial one of the distances from the Earth's centre."""
    dt = late.t - early.t; period = TAU / late.s.no_unkozai / 1440; out = np.zeros(3)
    for k in range(POINTS):
        h = (k / POINTS - 0.5) * period; r, v = early.at(dt + h); q, _ = late.at(h)
        R = r / np.linalg.norm(r); N = np.cross(r, v); N /= np.linalg.norm(N); T = np.cross(N, R)
        out += np.array([np.linalg.norm(r) - np.linalg.norm(q), (r - q) @ T, (r - q) @ N]) ** 2 / POINTS
    return out


def factor(sets):
    sets = sorted(sets, key=lambda x: x.t)
    sets = [x for x, after in zip(sets, sets[1:] + [None]) if after is None or after.t - x.t > 1e-6]    # of two of one epoch the later given
    last = sets[-1].t; sets = [x for x in sets if x.t >= last - HISTORY - 1e-9]
    assert len(sets) - 1 >= FEWEST                      # before the last one
    total, weight, days = np.zeros(3), 0.0, set()
    for i, a in enumerate(sets):
        for b in sets[i + 1:]:
            dt = b.t - a.t
            if FROM <= dt <= TO:
                total += np.minimum(difference(a, b) / a.growth(dt) ** 2, CAP) / dt; weight += 1 / dt; days.add(math.floor(a.t))
    n = len(days) / 2
    return np.sqrt(np.maximum(0.04, (total / weight * n + 1) / (n + 1)))


if __name__ == '__main__':
    if len(sys.argv) > 1:
        history = json.load(open(sys.argv[1])); out = {}
        for number in sys.argv[2:]:
            rows = sorted(({k: r[k] for k in FIELDS} for r in history[number]), key=lambda r: r['EPOCH'])
            end = datetime.datetime.fromisoformat(rows[-1]['EPOCH'][:26])
            early = [r for r in rows if datetime.datetime.fromisoformat(r['EPOCH'][:26]) <= end - datetime.timedelta(days=30)]
            rows = rows[len(early) - 1:]                # the month compared, and one set before it: the history is a month long
            out[number] = [[r[k] for k in FIELDS] for r in rows]
        with open(os.path.join(HERE, 'sets.json'), 'w') as f:
            f.write(json.dumps({'fields': FIELDS, 'sets': out}, separators=(',', ':')).replace('],[', '],\n[') + '\n')
    data = json.load(open(os.path.join(HERE, 'sets.json'))); expected = {}
    for number, rows in data['sets'].items():
        sets = [Set(dict(zip(data['fields'], r))) for r in rows]; last = max(sets, key=lambda x: x.t)
        expected[number] = {'factor': [round(float(x), 6) for x in factor(sets)],
                            'growth': {str(d): [round(float(x), 2) for x in last.growth(d)] for d in (-2, 1, 3, 7)}}
    json.dump(expected, open(os.path.join(HERE, 'expected.json'), 'w'), indent=1); print(json.dumps(expected))

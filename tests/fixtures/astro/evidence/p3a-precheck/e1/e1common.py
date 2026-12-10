"""Shared by the E-1 scripts: paths from the environment, the catalogue, the list of asked slots."""
import json, math, os, sys

REPO = os.environ['P3_REPO']
OUT = os.environ['P3_OUT']
sys.dont_write_bytecode = True
LAMBERT_DIR = os.path.join(REPO, 'tests/fixtures/astro/evidence/p3-precheck/lambert')
if LAMBERT_DIR not in sys.path:
    sys.path.insert(0, LAMBERT_DIR)

GROUPS = ['audit', 'general', 'inclined', 'near180', 'near0-360', 'tmin-edge', 'n0-special']
R_SURFACE = 6378137.0


def load():
    P = json.load(open(os.path.join(OUT, 'cases.json')))
    C = json.load(open(os.path.join(OUT, 'mp_catalogue.json')))
    return P, C


def asked_slots(P, C):
    """The 596 asked slots: each problem's own way, its listed (N, branch)."""
    out = []
    for p in P:
        for N, br in p['slots']:
            key = '%s|%d|%s' % (p['way'], N, br)
            out.append((p, N, br, key, C[p['id']][key]))
    return out


def all_entries(P, C):
    """Every catalogue entry (both ways of every problem): 1192."""
    out = []
    for p in P:
        for key, e in C[p['id']].items():
            way, N, br = key.split('|')
            out.append((p, way, int(N), None if br == 'None' else br, key, e))
    return out


def norm(a):
    return math.hypot(a[0], a[1], a[2])


def sub(a, b):
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]


def med(xs):
    xs = sorted(xs)
    n = len(xs)
    if n == 0:
        return float('nan')
    return xs[n // 2] if n % 2 else 0.5 * (xs[n // 2 - 1] + xs[n // 2])


def angle_deg(r1, r2):
    c = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]]
    return math.degrees(math.atan2(norm(c), r1[0] * r2[0] + r1[1] * r2[1] + r1[2] * r2[2]))


def all_sets():
    """[(name, problems, catalogue)]: the repository's catalogue, E-1's extra problems, E-1's seeded sample."""
    sets = [('catalogue',) + load()]
    for name, a, b in (('extra', 'extra_cases.json', 'extra_catalogue.json'), ('sample', 'sample_cases.json', 'sample_catalogue.json')):
        sets.append((name, json.load(open(os.path.join(OUT, a))), json.load(open(os.path.join(OUT, b)))))
    return sets


def all_slots():
    out = []
    for name, P, C in all_sets():
        out += asked_slots(P, C)
    return out


def problems_by_id():
    d = {}; c = {}
    for name, P, C in all_sets():
        d.update({p['id']: p for p in P}); c.update(C)
    return d, c

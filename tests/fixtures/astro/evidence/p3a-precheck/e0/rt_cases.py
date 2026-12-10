"""Writes $P3_OUT/rt_cases.json: the seeded states and instants of the round-trip measurement (claim 3) and the
states and difference vectors of the radial / along-track / cross-track check.
Generator: numpy.random.default_rng(20261209) (PCG64). Run: python rt_cases.py"""
import json
import os
import sys
from pathlib import Path

import erfa
import numpy as np

GM = 398600441500000.0
OUT = Path(os.environ['P3_OUT'])


def unit(rng, n):
    u = rng.normal(size=(n, 3))
    return u / np.linalg.norm(u, axis=1)[:, None]


def main():
    rng = np.random.default_rng(20261209)
    bands = [(6.6e6, 8.0e6), (8.0e6, 2.0e7), (2.0e7, 4.0e7), (4.0e7, 4.5e7)]
    cases = []
    jd0 = sum(erfa.cal2jd(2019, 1, 1)); jd1 = sum(erfa.cal2jd(2028, 1, 1))

    def add(kind, radius, speed):
        n = len(radius)
        r = unit(rng, n) * radius[:, None]; v = unit(rng, n) * speed[:, None]
        day = np.floor(rng.uniform(jd0, jd1, n) - 0.5) + 0.5; frac = rng.random(n)
        for i in range(n):
            cases.append({'kind': kind, 'utc': {'a': float(day[i]), 'b': float(frac[i])},
                          'r': dict(zip('xyz', r[i].tolist())), 'v': dict(zip('xyz', v[i].tolist()))})
    for lo, hi in bands:                                  # 2,000 seeded states, 500 per band of radius
        radius = rng.uniform(lo, hi, 500)
        add('seeded', radius, rng.uniform(0.3, 1.41, 500) * np.sqrt(GM / radius))     # below the escape speed sqrt(2 GM / r)
    add('7000 km', np.full(300, 7.0e6), np.full(300, np.sqrt(GM / 7.0e6)))             # the two radii the claim names
    add('42164 km', np.full(300, 4.2164e7), np.full(300, np.sqrt(GM / 4.2164e7)))
    (OUT / 'rt_cases.json').write_text(json.dumps(cases))
    print(f'wrote rt_cases.json: {len(cases)} states (2,000 seeded in four bands of radius, 300 at 7,000 km, 300 at 42,164 km), instants 2019-01-01 to 2027-12-31')
    return 0


if __name__ == '__main__':
    sys.exit(main())

"""Writes $P3_OUT/cal_cases.json for cal_js.mjs: every 20th instant of the seeded sample in six splits with ERFA's
fields at decimals 0..9 and ERFA's parts, the hand cases, and seeded texts with ERFA's parts.
Run: python cal_js_cases.py     (prints one line; cal_js.mjs prints the comparison)"""
import json
import os
import sys
from pathlib import Path

import erfa
import numpy as np

import cal
from samples import SEED, population, splits, hand_cases
from cal_roundtrip import texts

OUT = Path(os.environ['P3_OUT'])


def main():
    rng = np.random.default_rng(SEED)
    mjd, fr, lab = population(rng)
    sp = splits(mjd, fr, rng)
    hc = hand_cases()
    groups = {name: (a[::20], b[::20]) for name, (a, b) in sp.items()}
    groups['hand cases'] = (np.array([h[1] for h in hc]), np.array([h[2] for h in hc]))
    out = {'groups': [], 'texts': []}
    for name, (a, b) in groups.items():
        g = {'name': name, 'a': a.tolist(), 'b': b.tolist(), 'fields': [], 'parts': []}
        for n in range(10):
            iy, im, idd, hmsf = erfa.d2dtf('TAI', n, a, b)
            sec = (hmsf['s'] * cal.POW10[n] + hmsf['f']) / cal.POW10[n]
            d1, d2 = erfa.dtf2d('TAI', iy, im, idd, hmsf['h'], hmsf['m'], sec)
            g['fields'].append(np.stack([iy, im, idd, hmsf['h'], hmsf['m'], hmsf['s'], hmsf['f']], axis=1).tolist())
            g['parts'].append(np.stack([d1, d2], axis=1).tolist())
        out['groups'].append(g)
    trng = np.random.default_rng(SEED)
    for n in range(10):
        tx = texts(trng, n, 5000)
        ys = np.array([int(t[0][:4]) for t in tx]); ms = np.array([int(t[0][5:7]) for t in tx]); ds = np.array([int(t[0][8:10]) for t in tx])
        hs = np.array([int(t[0][11:13]) for t in tx]); mis = np.array([int(t[0][14:16]) for t in tx]); ss = np.array([float(t[0][17:]) for t in tx])
        d1, d2 = erfa.dtf2d('TAI', ys, ms, ds, hs, mis, ss)
        doy = [f'{t[0][:4]}-{int(erfa.cal2jd(int(t[0][:4]), int(t[0][5:7]), int(t[0][8:10]))[1] - erfa.cal2jd(int(t[0][:4]), 1, 1)[1]) + 1:03d}{t[0][10:]}' for t in tx]
        out['texts'].append({'n': n, 'text': [t[0] for t in tx], 'doy': doy, 'parts': np.stack([d1, d2], axis=1).tolist()})
    p = OUT / 'cal_cases.json'
    p.write_text(json.dumps(out))
    print(f'wrote cal_cases.json: {sum(len(g["a"]) for g in out["groups"])} instants in {len(out["groups"])} groups x 10 decimals, {sum(len(t["text"]) for t in out["texts"])} texts')
    return 0


if __name__ == '__main__':
    sys.exit(main())

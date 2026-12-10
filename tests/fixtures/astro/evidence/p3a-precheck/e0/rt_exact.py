"""Claim 3, the part that is not rounding: the round trip evaluated in exact rational arithmetic on the base's own
double matrices (what a transpose used as the inverse leaves however carefully it is multiplied), beside what the
doubles returned. Reads $P3_OUT/rt_frames.json written by rt.mjs. Run: python rt_exact.py > raw/rt_exact.txt"""
import json
import math
import os
import sys
from fractions import Fraction as F
from pathlib import Path


def mv(m, v): return [sum(m[3 * i + k] * v[k] for k in range(3)) for i in range(3)]
def tr(m): return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]
def vec(d): return [F(d['x']), F(d['y']), F(d['z'])]
def length(v): return math.sqrt(float(sum(x * x for x in v)))
def sub(a, b): return [x - y for x, y in zip(a, b)]


def main():
    rows = json.loads((Path(os.environ['P3_OUT']) / 'rt_frames.json').read_text())
    print(f'{len(rows)} states (the first 100 of each group of rt.mjs). Worst over each group, relative to |r| and |v|:')
    print('  "matrices": |exact round trip - s|, the transposes not being exact inverses; "rounding": |doubles - exact round trip|;')
    print('  "total": |doubles - s| as rt.mjs measures it.')
    print(f'  {"frame":8s} {"group":18s} {"matrices r":>11s} {"rounding r":>11s} {"total r":>9s}   {"matrices v":>11s} {"rounding v":>11s} {"total v":>9s}')
    worst = {}
    for frame in ('eme2000', 'teme', 'itrf'):
        for group in dict.fromkeys(r['group'] for r in rows):
            w = [0.0] * 6
            for row in (r for r in rows if r['group'] == group):
                r, v = vec(row['r']), vec(row['v'])
                m = {k: [F(x) for x in val] for k, val in row['m'].items()}
                if frame == 'itrf':
                    om = F(row['w']); pef, pole = m['gcrfToPef'], m['pole']
                    rp = mv(pef, r); up = mv(pef, v)
                    vp = [up[0] + om * rp[1], up[1] - om * rp[0], up[2]]
                    ri, vi = mv(pole, rp), mv(pole, vp)
                    rb = mv(tr(pole), ri); ub = mv(tr(pole), vi)
                    vb = [ub[0] - om * rb[1], ub[1] + om * rb[0], ub[2]]
                    re, ve = mv(tr(pef), rb), mv(tr(pef), vb)
                else:
                    M = m['gcrfToEme2000' if frame == 'eme2000' else 'gcrfToTeme']
                    re, ve = mv(tr(M), mv(M, r)), mv(tr(M), mv(M, v))
                rd, vd = vec(row['back'][frame]['r']), vec(row['back'][frame]['v'])
                nr, nv = length(r), length(v)
                vals = [length(sub(re, r)) / nr, length(sub(rd, re)) / nr, length(sub(rd, r)) / nr,
                        length(sub(ve, v)) / nv, length(sub(vd, ve)) / nv, length(sub(vd, v)) / nv]
                w = [max(a, b) for a, b in zip(w, vals)]
            worst[frame] = [max(a, b) for a, b in zip(worst.get(frame, [0.0] * 6), w)]
            print(f'  {frame:8s} {group:18s} {w[0]:11.2e} {w[1]:11.2e} {w[2]:9.2e}   {w[3]:11.2e} {w[4]:11.2e} {w[5]:9.2e}')
    print()
    for frame, w in worst.items():
        print(f'  {frame}: matrices {w[0]:.2e} / rounding {w[1]:.2e} / total {w[2]:.2e} of |r|; matrices {w[3]:.2e} / rounding {w[4]:.2e} / total {w[5]:.2e} of |v|')
    return 0


if __name__ == '__main__':
    sys.exit(main())

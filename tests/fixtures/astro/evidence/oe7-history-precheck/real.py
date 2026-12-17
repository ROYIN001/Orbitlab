"""OE-7 Task 3 pre-check, part 4: what the differences of real element sets look like. tests/fixtures/reentry/agencies.json
holds, for 100 objects that re-entered between 1985 and 2004 (GCAT, J. McDowell; NORAD sets, see the file's attribution),
pairs of real sets about 7 days apart, the newer one 30, 10 and 5 days before re-entry. For each pair the older set is
carried to the newer set's epoch by SGP4 (sgp4 package 2.27) and its difference from the newer set's state is taken in the
newer set's radial, along-track and cross-track axes. These are objects in heavy drag, the hardest case for the method.
Prints, per lead time: the count, the span between the sets, and the median and the 10th to 90th percentile of
|difference| on each axis, km.     REPO=<work tree> python real.py"""
import json, os
import numpy as np
from sgp4.api import Satrec, WGS72
d = json.load(open(os.path.join(os.environ['REPO'], 'tests/fixtures/reentry/agencies.json')))
def axes(y):
    r, v = y[:3], y[3:]; R = r / np.linalg.norm(r); W = np.cross(r, v); W /= np.linalg.norm(W); return np.array([R, np.cross(W, R), W])
for lead in ('30', '10', '5'):
    rows = []; spans = []; bad = 0
    for o in d['objects']:
        s = o['sets'].get(lead)
        if not s or len(s) != 2: continue
        a, b = (Satrec.twoline2rv(x['line1'], x['line2'], WGS72) for x in s)
        if (a.jdsatepoch + a.jdsatepochF) > (b.jdsatepoch + b.jdsatepochF): a, b = b, a
        e1, r1, v1 = a.sgp4(b.jdsatepoch, b.jdsatepochF); e0, r0, v0 = b.sgp4(b.jdsatepoch, b.jdsatepochF)
        if e1 or e0: bad += 1; continue
        y0 = np.array(r0 + v0); y1 = np.array(r1 + v1); A = axes(y0); rows.append(np.abs(A @ (y1 - y0)[:3])); spans.append((b.jdsatepoch - a.jdsatepoch) + (b.jdsatepochF - a.jdsatepochF))
    R = np.array(rows); q = lambda k: ' '.join(f'{np.percentile(R[:, k], p):.1f}' for p in (10, 50, 90))
    print(f"newer set {lead:>2s} d before re-entry: {len(R)} pairs ({bad} refused by SGP4), {np.median(spans):.1f} d apart (from {min(spans):.1f} to {max(spans):.1f}); |difference| km, 10th 50th 90th percentile: radial {q(0)}; along-track {q(1)}; cross-track {q(2)}")

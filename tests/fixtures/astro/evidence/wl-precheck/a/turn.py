"""W-L pre-check A, bound 1: the Earth-fixed turn with the committed table, against ERFA.

Reads turn.json (wlprobe/turn.ts: the base's framesAt(utc, eop).temeToItrf and the table's dut1, xp, yp at
20,000 instants seeded uniform in UTC over 2019-01-01 .. 2028-01-01, in three date splits) and forms the reference
with pyerfa 2.0.1.5 only: UT1 as the base forms it (utc.a, utc.b + dut1/86400), gmst82(ut1a, ut1b), then
rxr(pom00(xp, yp, sp), rz(gmst82, ir())). sp = 0 (the base's convention: polarMotion = pom00(xp, yp, 0)), and,
for information, sp = sp00(TT). A subset is also evaluated in mpmath (60 digits) on the same doubles, to say how
far each double-precision route is from the formula's exact value.

Run:  python -I turn.py raw/turn.json
"""
import json, sys, math
import numpy as np
import erfa
import mpmath as mp

d = json.load(open(sys.argv[1]))
print('stand-in earth.turn(t) vs framesAt(...).temeToItrf (flight split):', d['standinEqualsFramesAt'])
print('instants:', d['N'], 'per split; range', d['range'], '; table', d['lastTableDay'])

mp.mp.dps = 60
A_, B_, C_, D_ = mp.mpf('24110.54841') - 43200, mp.mpf('8640184.812866'), mp.mpf('0.093104'), mp.mpf('-6.2e-6')
def gmst82_mp(d1, d2, ds2r=None):
    if d1 > d2: d1, d2 = d2, d1
    d1 = mp.mpf(d1); d2 = mp.mpf(d2)
    t = (d1 + (d2 - 2451545)) / 36525
    f = 86400 * (mp.fmod(d1, 1) + mp.fmod(d2, 1))
    k = (2 * mp.pi / 86400) if ds2r is None else mp.mpf(ds2r)
    g = k * ((A_ + (B_ + (C_ + D_ * t) * t) * t) + f)
    return g - 2 * mp.pi * mp.floor(g / (2 * mp.pi))
def turn_mp(g, xp, yp):
    c, s = mp.cos(g), mp.sin(g)
    R = mp.matrix([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    # pom00(xp, yp, 0) = Rx(-yp) Ry(-xp) (ERFA's ry/rx turn the frame)
    cx, sx = mp.cos(-mp.mpf(xp)), mp.sin(-mp.mpf(xp))
    cy, sy = mp.cos(-mp.mpf(yp)), mp.sin(-mp.mpf(yp))
    Ry = mp.matrix([[cx, 0, -sx], [0, 1, 0], [sx, 0, cx]])
    Rx = mp.matrix([[1, 0, 0], [0, cy, sy], [0, -sy, cy]])
    return Rx * Ry * R

for key, rows in d['rows'].items():
    rows = np.array(rows)
    worst = 0.0; worst_g = 0.0; worst_sp = 0.0; nexact = 0; nover = 0
    per_elem = np.zeros(9)
    for r in rows:
        a, b, dut1, xp, yp, gbase = r[:6]
        M = r[6:15]
        ub = b + dut1 / 86400.0         # utcToUt1: { a, b + dut1 / DAY }
        g = erfa.gmst82(a, ub)
        R = erfa.rz(g, erfa.ir())
        ref = erfa.rxr(erfa.pom00(xp, yp, 0.0), R).reshape(9)
        diff = np.abs(M - ref)
        per_elem = np.maximum(per_elem, diff)
        worst = max(worst, diff.max()); worst_g = max(worst_g, abs(gbase - g))
        if diff.max() == 0: nexact += 1
        if diff.max() > 1e-14: nover += 1
        # s' = sp00(TT): what a reference that keeps the TIO locator would differ by
        tai = erfa.utctai(a, b); tt = erfa.taitt(*tai)
        ref_sp = erfa.rxr(erfa.pom00(xp, yp, erfa.sp00(*tt)), R).reshape(9)
        worst_sp = max(worst_sp, np.abs(M - ref_sp).max())
    print('\n[%s] %d instants' % (key, len(rows)))
    print('  base temeToItrf vs ERFA pom00(xp, yp, 0)·rz(gmst82): largest per-element |diff| %.3e; %d of %d bit for bit; %d over 1e-14'
          % (worst, nexact, len(rows), nover))
    print('  per element (row-major) largest: ' + ' '.join('%.1e' % x for x in per_elem))
    print('  gmst82 base vs ERFA, largest |diff| rad: %.3e' % worst_g)
    print('  against pom00(xp, yp, sp00(TT)) instead (s\' kept): largest per-element |diff| %.3e' % worst_sp)

# mpmath on a subset: the exact value of the same formula on the same doubles
rows = np.array(d['rows']['flight'])[:2000]
e_base = 0.0; e_erfa = 0.0; e_ds2r = 0.0
for r in rows:
    a, b, dut1, xp, yp = r[:5]
    M = r[6:15]
    ub = b + dut1 / 86400.0
    Mx = turn_mp(gmst82_mp(a, ub), xp, yp)
    ex = np.array([float(Mx[i, j]) for i in range(3) for j in range(3)])
    Mx2 = turn_mp(gmst82_mp(a, ub, ds2r=7.272205216643039903848712e-5), xp, yp)
    ex2 = np.array([float(Mx2[i, j]) for i in range(3) for j in range(3)])
    ref = erfa.rxr(erfa.pom00(xp, yp, 0.0), erfa.rz(erfa.gmst82(a, ub), erfa.ir())).reshape(9)
    e_base = max(e_base, np.abs(M - ex).max()); e_erfa = max(e_erfa, np.abs(ref - ex).max())
    e_ds2r = max(e_ds2r, np.abs(ex2 - ex).max())
print('\n[mpmath, 60 digits, first 2,000 of the flight split] the formula exact on the same doubles (UT1 = a + (b + dut1/86400) as rounded):')
print('  base vs exact %.3e; ERFA vs exact %.3e (largest per element); the double DS2R constant alone moves the exact value by %.3e'
      % (e_base, e_erfa, e_ds2r))

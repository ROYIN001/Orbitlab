"""Claim 2: the two round trips of the text form, the day-of-year form and what parseIso refuses.
Run: python cal_roundtrip.py > raw/cal_roundtrip.txt"""
import datetime
import math
import sys
import warnings
from fractions import Fraction

import erfa
import numpy as np

import cal
from samples import SEED, MJD0, MJD1, population, splits, hand_cases, leap


def texts(rng, n, count):
    """`count` seeded texts with n decimals: three quarters uniform, an eighth with extreme digits, an eighth in the
    last minute of the day. Returns (text, units of 10^-n s since 0 h, MJD)."""
    mjd = rng.integers(MJD0, MJD1 + 1, count)
    y, m, d, _ = erfa.jd2cal(2400000.5, mjd.astype(float))
    h = rng.integers(0, 24, count); mi = rng.integers(0, 60, count); s = rng.integers(0, 60, count)
    p = 10 ** n
    fr = [int(v) for v in rng.integers(0, p, count)] if n <= 18 else None
    kind = rng.integers(0, 8, count)
    ext = [0, 1, p - 1, p // 2, max(p // 2 - 1, 0), p // 10 * 5 + 5 if n > 1 else 0]
    pick = rng.integers(0, len(ext), count)
    out = []
    for i in range(count):
        f = fr[i]
        hh, mm, ss = int(h[i]), int(mi[i]), int(s[i])
        if kind[i] == 6: f = ext[pick[i]] % p
        if kind[i] == 7: hh, mm, ss = 23, 59, 59 if pick[i] % 2 else ss
        t = f'{int(y[i]):04d}-{int(m[i]):02d}-{int(d[i]):02d}T{hh:02d}:{mm:02d}:{ss:02d}' + (f'.{f:0{n}d}' if n else '')
        out.append((t, ((hh * 60 + mm) * 60 + ss) * p + f, int(mjd[i])))
    return out


def main():
    rng = np.random.default_rng(SEED)
    print(f'pyerfa {erfa.__version__}; seed {SEED}, numpy default_rng (PCG64)')
    print()
    print('1. Text round trip isoOf(parseIso(text), n) == text, 200,000 seeded texts per n over 1900 to 2100 plus the hand')
    print('   texts (23:59:59.99..9, 00:00:00.00..1, .49..9, .50..0 on the first and last day of every month of 1900, 2000,')
    print('   2024, 2100). "noise": worst |10^n * (86400 * b) - the text\'s value| in units of the last decimal (it must stay')
    print('   under 0.5). "b = 1": texts whose parsed b is exactly 1. ERFA column: dtf2d then d2dtf give the fields back.')
    print(f'   {"n":>2s} {"texts":>7s} {"failures":>8s} {"noise (units)":>14s} {"b = 1":>6s}  ERFA')
    hc_days = sorted({(h[0][:10]) for h in hand_cases()})
    for n in range(0, 13):
        tx = texts(rng, n, 200_000)
        p = 10 ** n
        for day in hc_days:
            for hh, mm, ss in ((23, 59, 59), (0, 0, 0), (12, 34, 59), (12, 59, 59)):
                for f in sorted({p - 1, 0, 1 % p, p // 2, max(p // 2 - 1, 0)}):
                    y, mo, d = int(day[:4]), int(day[5:7]), int(day[8:10])
                    t = f'{day}T{hh:02d}:{mm:02d}:{ss:02d}' + (f'.{f:0{n}d}' if n else '')
                    tx.append((t, ((hh * 60 + mm) * 60 + ss) * p + f, int(erfa.cal2jd(y, mo, d)[1])))
        fail = 0; worst = Fraction(0); b1 = 0; first = None
        for t, units, mjd in tx:
            a, b = cal.parseIso(t)
            assert a == 2400000.5 + mjd
            if b == 1.0: b1 += 1
            back = cal.isoOf(a, b, n)
            if back != t:
                fail += 1
                if first is None: first = (t, back)
            e = abs(Fraction(cal.POW10[n] * (86400.0 * b)) - units)
            if e > worst: worst = e
        ref = ''
        if n <= 9:
            # the reference's own round trip, vectorised
            ys = np.array([int(t[0][:4]) for t in tx]); ms = np.array([int(t[0][5:7]) for t in tx]); ds = np.array([int(t[0][8:10]) for t in tx])
            hs = np.array([int(t[0][11:13]) for t in tx]); mis = np.array([int(t[0][14:16]) for t in tx]); ss = np.array([float(t[0][17:]) for t in tx])
            d1, d2 = erfa.dtf2d('TAI', ys, ms, ds, hs, mis, ss)
            iy, im, idd, hmsf = erfa.d2dtf('TAI', n, d1, d2)
            units = np.array([t[1] for t in tx], dtype=np.int64)
            back = ((hmsf['h'].astype(np.int64) * 60 + hmsf['m']) * 60 + hmsf['s']) * p + hmsf['f']
            same = (back == units) & (iy == ys) & (im == ms) & (idd == ds)
            ref = f'{int((~same).sum())} failures'
        else:
            ref = 'not run (ERFA holds the fraction in a 32-bit int: 9 decimals at most)'
        print(f'   {n:2d} {len(tx):7d} {fail:8d} {float(worst):14.4f} {b1:6d}  {ref}' + (f'   first: {first[0]} -> {first[1]}' if first else ''))
    print('   The bound behind it: |sec - S| <= 3.6e-15 s (half a step at 60), the sum 60*(60h+m)+sec rounds by <= 7.3e-12 s')
    print('   (half a step at 86,400), dividing by 86,400 and multiplying back <= 2 * 1.1e-16 * 86,400 = 1.9e-11 s, the scaling')
    print('   by 10^n <= 1.1e-16 relative: at most 2.65e-11 s * 10^n + 9.6e-18 * 86,400 * 10^n units = 0.036 at n = 9, 0.36 at n = 10,')
    print('   3.6 at n = 11. So the round trip is certain to n = 10 in this arithmetic and fails from n = 11.')
    print()

    # 2. time round trip, exactly
    mjd, fr, lab = population(rng := np.random.default_rng(SEED))
    sp = splits(mjd, fr, rng)
    print('2. Time round trip parseIso(isoOf(t, n)) - t in seconds, 200,000 instants per split. "exact": the difference of the')
    print('   two instants in rational arithmetic. "in doubles": ((a2 - a) + (b2 - b)) * 86400 as a test would form it.')
    print(f'   {"split":26s} {"n":>2s} {"worst exact (s)":>16s} {"worst in doubles (s)":>21s} {"doubles - exact (s)":>20s}  one step of the instant (s)')
    for name, (a, b) in sp.items():
        for n in ((9, 6, 3, 0) if name.startswith('S1') else (9,)):
            we = Fraction(0); wd = 0.0; wdiff = Fraction(0)
            for x, y in zip(a.tolist(), b.tolist()):
                a2, b2 = cal.parseIso(cal.isoOf(x, y, n))
                ex = ((Fraction(a2) - Fraction(x)) + (Fraction(b2) - Fraction(y))) * 86400
                db = ((a2 - x) + (b2 - y)) * 86400.0
                if abs(ex) > we: we = abs(ex)
                if abs(db) > wd: wd = abs(db)
                if abs(Fraction(db) - ex) > wdiff: wdiff = abs(Fraction(db) - ex)
            step = {'S1': 2.0 ** -53, 'S2': math.ulp(60000.0), 'S3': math.ulp(2460000.0), 'S4': 2.0 ** -52 * 2, 'S5': math.ulp(9000.0), 'S6': math.ulp(2460000.0)}[name[:2]]
            print(f'   {name:26s} {n:2d} {float(we):16.4e} {wd:21.4e} {float(wdiff):20.3e}  {step * 86400:.2e}')
    print('   (S6 holds the fraction exactly in a; the step shown for it is that of b, which is a whole day number there.)')
    print()

    # 3. the day-of-year form against Python's calendar
    print('3. The day-of-year form against Python datetime, every day of 1900-01-01 to 2100-12-31:')
    o0 = datetime.date(1858, 11, 17).toordinal()
    bad = 0; cnt = 0; bad_cal = 0
    for m_ in range(MJD0, MJD1 + 1):
        dt = datetime.date.fromordinal(m_ + o0)
        doy = dt.timetuple().tm_yday
        t = f'{dt.year:04d}-{doy:03d}T12:34:56.789'
        a, b = cal.parseIso(t)
        a2, b2 = cal.parseIso(f'{dt.year:04d}-{dt.month:02d}-{dt.day:02d}T12:34:56.789')
        cnt += 1
        if a != 2400000.5 + m_ or b != (60.0 * (60 * 12 + 34) + 56.789) / 86400.0: bad += 1
        if (a, b) != (a2, b2): bad_cal += 1
    print(f'   {cnt} days: parts differing from 0 h of that day + the stated b: {bad}; differing from the calendar form of the same day: {bad_cal}')
    rej = 0; cnt = 0
    for y in range(1900, 2101):
        for doy, valid in ((0, False), (365, True), (366, leap(y)), (367, False)):
            a, b = cal.parseIso(f'{y:04d}-{doy:03d}T00:00:00')
            cnt += 1
            if (a == a) != valid: rej += 1
    print(f'   days 000, 365, 366, 367 of every year 1900 to 2100 ({cnt} texts): {rej} accepted or refused wrongly')
    print()

    # 4. what is refused
    print('4. What parseIso gives for texts at the edges (NaN = refused); ERFA\'s dtf2d status where the fields can be handed to it:')
    cases = ['2024-03-20T12:00:00', '2024-03-20T12:00:00Z', '2024-03-20T12:00:00.5Z', '2024-080T12:00:00', '2024-366T23:59:59.999Z',
             '2023-366T00:00:00', '2024-000T00:00:00', '2024-02-30T00:00:00', '2023-02-29T00:00:00', '1900-02-29T00:00:00',
             '2100-02-29T00:00:00', '2000-02-29T00:00:00', '2024-13-01T00:00:00', '2024-00-10T00:00:00', '2024-01-00T00:00:00',
             '2024-01-01T24:00:00', '2024-01-01T23:60:00', '2024-01-01T23:59:60', '2024-01-01T23:59:60.5', '2016-12-31T23:59:60',
             '2024-01-01T23:59:59.99999999999999999', '2024-01-01T23:59:59.999999999999', '2024-01-01T23:59:59.99999999999',
             '2024-1-01T00:00:00', '2024-01-01t00:00:00', '2024-01-01 00:00:00', '2024-01-01T00:00:00z', '2024-01-01T00:00:00+00:00',
             '2024-01-01T00:00:00,5', '2024-01-01T00:00:00.', '2024-01-01T00:00', '2024-01-01', ' 2024-01-01T00:00:00', '2024-01-01T00:00:00 ',
             '2024-01-01T00:00:00ZZ', '-2024-01-01T00:00:00', '+2024-01-01T00:00:00', '12024-01-01T00:00:00', '0000-01-01T00:00:00',
             '9999-12-31T23:59:59.999999999', '2024-01-01T00:00:1e1', '2024-01-01T-1:00:00', '', 'NaN']
    for t in cases:
        a, b = cal.parseIso(t)
        m = cal.ISO_CAL.fullmatch(t)
        st = ''
        if m:
            with warnings.catch_warnings(record=True) as w:
                warnings.simplefilter('always')
                try:
                    r = erfa.dtf2d('TAI', int(m[1]), int(m[2]), int(m[3]), int(m[4]), int(m[5]), float(m[6]))
                    st = 'ERFA: ' + (str(w[0].message).split('yielded ')[-1] if w else f'ok ({float(r[0])!r}, {float(r[1])!r})')
                except Exception as e:
                    st = 'ERFA: error ' + str(e).split('yielded ')[-1]
        print(f'   {t!r:44s} -> ({a!r}, {b!r})  {st}')
    return 0


if __name__ == '__main__':
    sys.exit(main())

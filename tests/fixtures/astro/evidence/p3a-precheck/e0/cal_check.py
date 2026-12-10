"""Claim 1: the plain-float calendar of cal.py against pyerfa's d2dtf / dtf2d with the scale 'TAI', jd2cal and cal2jd.
200,000 seeded instants over 1900-01-01 to 2100-12-31, six splits of the two-part date, decimals 0 to 9, and the
hand cases; then how close ERFA's own rounding is to the exact rounding of the exact instant (fractions).
Run: python cal_check.py > raw/cal_check.txt"""
import datetime
import sys
import warnings
from fractions import Fraction
from multiprocessing import Pool

import erfa
import numpy as np

import cal
from samples import SEED, MJD0, MJD1, population, splits, hand_cases

warnings.simplefilter('error')      # an ERFA warning (dubious year, time after end of day) would stop the run


def mine(args):
    a, b, n = args
    rows, parts = [], []
    for x, y in zip(a, b):
        f = cal.fields(x, y, n)
        rows.append(f)
        parts.append(cal.jd2OfCalendar(*f[:5], cal.second_of(f[5], f[6], n)))
    return np.array(rows, dtype=np.int64), np.array(parts)


def bits(x): return np.asarray(x, dtype=np.float64).view(np.int64)


def compare(pool, a, b, n):
    """(number of samples whose seven fields differ, number whose two parts differ in any bit, carried to next day)."""
    iy, im, idd, hmsf = erfa.d2dtf('TAI', n, a, b)
    ref = np.stack([iy, im, idd, hmsf['h'], hmsf['m'], hmsf['s'], hmsf['f']], axis=1).astype(np.int64)
    chunks = np.array_split(np.arange(len(a)), 8)
    res = pool.map(mine, [(a[c].tolist(), b[c].tolist(), n) for c in chunks])
    got = np.concatenate([r[0] for r in res]); parts = np.concatenate([r[1] for r in res])
    sec = (ref[:, 5] * cal.POW10[n] + ref[:, 6]) / cal.POW10[n]
    d1, d2 = erfa.dtf2d('TAI', ref[:, 0], ref[:, 1], ref[:, 2], ref[:, 3], ref[:, 4], sec)
    bad_f = np.any(got != ref, axis=1)
    bad_p = (bits(parts[:, 0]) != bits(d1)) | (bits(parts[:, 1]) != bits(d2))
    # jd2cal alone: the date and the fraction of the day
    return int(bad_f.sum()), int(bad_p.sum()), ref, d1, d2


def main():
    rng = np.random.default_rng(SEED)
    mjd, fr, lab = population(rng)
    sp = splits(mjd, fr, rng)
    print(f'pyerfa {erfa.__version__}; numpy {np.__version__}; seed {SEED}, numpy default_rng (PCG64)')
    print(f'{len(mjd)} instants, MJD {MJD0} to {MJD1} (1900-01-01 to 2100-12-31): ' +
          ', '.join(f'{k} {int((lab == k).sum())}' for k in dict.fromkeys(lab.tolist())))
    print()
    print('1. Fields (year, month, day, hour, minute, second, fraction) against erfa.d2dtf("TAI", n, a, b), and the two')
    print('   parts of jd2OfCalendar(those fields) against erfa.dtf2d("TAI", ...), compared bit for bit.')
    print('   Cells: samples whose fields differ / samples whose parts differ in any bit.')
    print(f'{"split":26s}' + ''.join(f'  n={n:<5d}' for n in range(10)) + '  to next day (n=0 .. n=9)')
    total = 0; tot_f = 0; tot_p = 0
    with Pool(4) as pool:
        for name, (a, b) in sp.items():
            cells = []; carried = []
            for n in range(10):
                bf, bp, ref, d1, d2 = compare(pool, a, b, n)
                total += len(a); tot_f += bf; tot_p += bp
                cells.append(f'{bf}/{bp}')
                # carried: the date printed is the day after the unrounded date
                y0, m0, dd0, _ = erfa.jd2cal(a, b)
                carried.append(int(np.sum((ref[:, 2] != dd0) | (ref[:, 1] != m0))))
            print(f'{name:26s}' + ''.join(f'  {c:7s}' for c in cells) + '  ' + ' '.join(str(c) for c in carried))
        print(f'   comparisons: {total}; fields differing: {tot_f}; parts differing: {tot_p}')
        print()

        # jd2cal alone, and cal2jd alone
        print('2. The date and the fraction of the day alone (split_day + gregorian against erfa.jd2cal), all six splits:')
        for name, (a, b) in sp.items():
            y, m, d, f = erfa.jd2cal(a, b)
            got = [cal.split_day(x, z) for x, z in zip(a.tolist(), b.tolist())]
            g = np.array([cal.gregorian(j) for j, _ in got])
            ff = np.array([q for _, q in got])
            nd = int(np.sum((g[:, 0] != y) | (g[:, 1] != m) | (g[:, 2] != d))); nf = int(np.sum(bits(ff) != bits(f)))
            print(f'   {name:26s} dates differing {nd}, fractions differing in any bit {nf}; fraction in [{ff.min():.3g}, {ff.max():.17g}]')
        print()

        # the hand cases
        hc = hand_cases()
        ha = np.array([h[1] for h in hc]); hb = np.array([h[2] for h in hc])
        nb = 0; nbp = 0
        shown = {}
        for n in range(10):
            bf, bp, ref, d1, d2 = compare(pool, ha, hb, n)
            nb += bf; nbp += bp
            for (label, _, _), r in zip(hc, ref):
                shown[(label, n)] = r
        print(f'3. Hand cases: {len(hc)} instants (first and last day of each month of 1900, 2000, 2024, 2100 at 0 h, 12 h,')
        print(f'   23:59:59.9996 and one step of a double before midnight) x decimals 0..9 = {len(hc) * 10} comparisons:')
        print(f'   fields differing {nb}; parts differing {nbp}')
        for label, n in (('2024-02-29 23:59:59.9996', 3), ('2024-02-29 23:59:59.9996', 4), ('2024-01-31 23:59:59.9996', 3),
                         ('1900-02-28 23:59:59.9996', 3), ('2100-02-28 23:59:59.9996', 3), ('2000-02-29 23:59:59.9996', 3),
                         ('2024-12-31 23:59:59.9996', 3), ('2024-12-31 24h-1ulp', 9), ('2024-12-31 24h-1ulp', 0),
                         ('1900-12-31 24h-1ulp', 9), ('2100-01-01 00:00:00', 9), ('2024-03-01 00:00:00', 0)):
            a_, b_ = next((h[1], h[2]) for h in hc if h[0] == label)
            print(f'   {label:26s} n={n}: ERFA {tuple(int(v) for v in shown[(label, n)])}   here {cal.isoOf(a_, b_, n)}')
    print()

    # ERFA's "tomorrow" (jd2cal(a + 1.5, b - fd)) against the day number + 1: covered by the equality above. Count them:
    a, b = sp['S1 a=day.5, b in [0,1)']
    print('4. How good the reference is: ERFA rounds the double 10^n * (86400 * f). Against the exact value of the Jd2')
    print('   (fractions), split S1, the whole sample: worst |double product - exact| in units of the last decimal, and')
    print('   the number of samples where ERFA\'s fields differ from the exact instant rounded half up exactly.')
    al, bl = a.tolist(), b.tolist()
    print(f'   (in split S1 the fraction of the day jd2cal returns is b itself in {int(np.sum(bits(erfa.jd2cal(a, b)[3]) == bits(b)))} of {len(b)} samples)')
    for n in range(10):
        iy, im, idd, hmsf = erfa.d2dtf('TAI', n, a, b)
        units_ref = ((hmsf['h'].astype(np.int64) * 60 + hmsf['m']) * 60 + hmsf['s']) * 10 ** n + hmsf['f']
        y0, m0, dd0, _ = erfa.jd2cal(a, b)
        nextday = (idd != dd0) | (im != m0)
        units_ref = units_ref + nextday * 86400 * 10 ** n
        worst = Fraction(0); diff = 0; bylab = {}
        for i, y in enumerate(bl):
            ex = Fraction(y) * 86400 * 10 ** n
            prod = cal.POW10[n] * (86400.0 * y)
            e = abs(Fraction(prod) - ex)
            if e > worst: worst = e
            r = (2 * ex.numerator + ex.denominator) // (2 * ex.denominator)      # floor(ex + 1/2)
            if r != int(units_ref[i]):
                diff += 1
                bylab[str(lab[i])] = bylab.get(str(lab[i]), 0) + 1
        print(f'   n={n}: worst product error {float(worst):.3e} units ({float(worst) / 10 ** n:.2e} s); fields differ from exact rounding in {diff} of {len(bl)} {bylab if diff else ""}')
    print()

    # the day number against an independent calendar (Python's datetime), every day of years 1 to 9999
    print('5. The day algorithm against Python datetime (proleptic Gregorian, independent of ERFA):')
    bad = 0; bad_inv = 0; cnt = 0
    o0 = datetime.date(1858, 11, 17).toordinal()       # MJD 0
    for o in range(datetime.date(1, 1, 1).toordinal(), datetime.date(9999, 12, 31).toordinal() + 1):
        m = o - o0
        dt = datetime.date.fromordinal(o)
        if cal.gregorian(m + 2400001) != (dt.year, dt.month, dt.day): bad += 1
        if cal.mjd_of(dt.year, dt.month, dt.day) != m: bad_inv += 1
        cnt += 1
    print(f'   every day of 0001-01-01 to 9999-12-31 ({cnt} days): day number -> date differing {bad}; date -> day number differing {bad_inv}')
    days = np.arange(MJD0, MJD1 + 1)
    y, m, d, f = erfa.jd2cal(2400000.5, days.astype(float))
    dj0, djm = erfa.cal2jd(y, m, d)
    ok = all((datetime.date.fromordinal(int(q) + o0).timetuple()[:3] == (int(a_), int(b_), int(c_))) for q, a_, b_, c_ in zip(days, y, m, d))
    print(f'   erfa.jd2cal and erfa.cal2jd against datetime, every day of 1900-01-01 to 2100-12-31 ({len(days)} days): '
          f'jd2cal {"all agree" if ok else "DIFFER"}; cal2jd round trip {"all agree" if np.all(djm == days) else "DIFFER"}')
    # validation: every (year, month, day 0..32) of the four hand years plus others
    bad = 0; cnt = 0
    for yy in list(range(1896, 1906)) + list(range(1996, 2006)) + list(range(2020, 2030)) + list(range(2096, 2106)):
        for mm in range(0, 14):
            for dd in range(0, 33):
                cnt += 1
                try:
                    datetime.date(yy, mm, dd); valid = True
                except ValueError:
                    valid = False
                try:
                    with warnings.catch_warnings():
                        warnings.simplefilter('error')
                        erfa.dtf2d('TAI', yy, mm, dd, 0, 0, 0.0); ev = True
                except Exception:
                    ev = False
                got = cal.jd2OfCalendar(yy, mm, dd, 0, 0, 0.0)
                if (got[0] == got[0]) != valid or ev != valid: bad += 1
    print(f'   which dates are accepted (40 years around 1900, 2000, 2024, 2100; month 0..13, day 0..32; {cnt} triples): '
          f'{bad} disagreements among datetime, erfa.dtf2d (status 0) and jd2OfCalendar (not NaN)')
    return 0


if __name__ == '__main__':
    sys.exit(main())

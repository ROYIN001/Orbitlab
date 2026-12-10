"""The deliberately wrong calendars of cal.py against each proposed check: which check fails which variant.
Run: python cal_wrong.py > raw/cal_wrong.txt"""
import datetime
import sys
from fractions import Fraction
from multiprocessing import Pool

import erfa
import numpy as np

import cal
from samples import SEED, MJD0, MJD1, population, splits, hand_cases
from cal_roundtrip import texts

VARIANTS = [(), ('julian-leap',), ('truncate',), ('carry-minute',), ('no-day-carry',), ('doy-leap',), ('b-sum',),
            ('naive-split',), ('scale-first',), ('sec-sum',)]
NAME = lambda w: w[0] if w else 'correct'


def bits(x): return np.asarray(x, dtype=np.float64).view(np.int64)


def run_fields(args):
    a, b, n, w = args
    return [cal.fields(x, y, n, w) for x, y in zip(a, b)]


def k_fields(pool, a, b, w, ns=range(10)):
    """Samples (summed over the decimals) whose seven fields differ from erfa.d2dtf, and the first of them."""
    bad = 0; first = None; per_n = []
    for n in ns:
        iy, im, idd, hmsf = erfa.d2dtf('TAI', n, a, b)
        ref = np.stack([iy, im, idd, hmsf['h'], hmsf['m'], hmsf['s'], hmsf['f']], axis=1).astype(np.int64)
        chunks = np.array_split(np.arange(len(a)), 4 if len(a) > 4000 else 1)
        got = np.array(sum(pool.map(run_fields, [(a[c].tolist(), b[c].tolist(), n, w) for c in chunks]), []), dtype=np.int64)
        d = np.any(got != ref, axis=1)
        per_n.append(int(d.sum()))
        if d.any() and first is None:
            i = int(np.argmax(d)); first = (n, i, tuple(int(v) for v in ref[i]), tuple(int(v) for v in got[i]))
        bad += int(d.sum())
    return bad, first, per_n


def main():
    rng = np.random.default_rng(SEED)
    mjd, fr, lab = population(rng)
    sp = splits(mjd, fr, rng)
    a1, b1 = sp['S1 a=day.5, b in [0,1)']
    a3, b3 = sp['S3 a=whole date, b=0']
    hc = hand_cases()
    # the hand cases of the brief plus two carries inside the day, on the same days
    extra = []
    for label, a, b in hc:
        if label.endswith('12:00:00'):
            extra.append((label[:10] + ' 12:34:59.9996', a, (60.0 * (60 * 12 + 34) + 59.9996) / 86400.0))
            extra.append((label[:10] + ' 12:59:59.9996', a, (60.0 * (60 * 12 + 59) + 59.9996) / 86400.0))
    ha = np.array([h[1] for h in hc]); hb = np.array([h[2] for h in hc])
    xa = np.array([h[1] for h in extra]); xb = np.array([h[2] for h in extra])
    trng = np.random.default_rng(SEED)
    tx = {n: texts(trng, n, 50_000) for n in (0, 3, 6, 9)}
    o0 = datetime.date(1858, 11, 17).toordinal()
    print(f'pyerfa {erfa.__version__}; seed {SEED}, numpy default_rng (PCG64). Each cell: failures / comparisons.')
    print()
    rows = []
    with Pool(4) as pool:
        for w in VARIANTS:
            r = {}
            # K1 the seeded sample, split S1 and S3, decimals 0..9
            bad1, f1, pn1 = k_fields(pool, a1, b1, w)
            bad3, f3, pn3 = k_fields(pool, a3, b3, w)
            r['K1 fields, sample S1'] = (bad1, 10 * len(a1), pn1)
            r['K1 fields, sample S3'] = (bad3, 10 * len(a3), pn3)
            # by population at n = 3 and n = 9 in S1
            # K2 the hand cases
            badh, fh, pnh = k_fields(pool, ha, hb, w)
            r['K2 fields, hand cases'] = (badh, 10 * len(ha), pnh, fh and (hc[fh[1]][0], fh[0], fh[2], fh[3]))
            badx, fx, pnx = k_fields(pool, xa, xb, w)
            r['K2b fields, carries inside the day'] = (badx, 10 * len(xa), pnx, fx and (extra[fx[1]][0], fx[0], fx[2], fx[3]))
            # K3 the parts: jd2OfCalendar(ERFA's own fields) against erfa.dtf2d, S1 at n = 9 and the hand cases at n = 3
            bad = 0; cnt = 0
            for (aa, bb, n) in ((a1, b1, 9), (ha, hb, 3)):
                iy, im, idd, hmsf = erfa.d2dtf('TAI', n, aa, bb)
                sec = (hmsf['s'] * cal.POW10[n] + hmsf['f']) / cal.POW10[n]
                d1, d2 = erfa.dtf2d('TAI', iy, im, idd, hmsf['h'], hmsf['m'], sec)
                got = np.array([cal.jd2OfCalendar(int(y), int(m), int(d), int(h), int(mi), float(s), w)
                                for y, m, d, h, mi, s in zip(iy, im, idd, hmsf['h'], hmsf['m'], sec)])
                bad += int(np.sum((bits(got[:, 0]) != bits(d1)) | (bits(got[:, 1]) != bits(d2)))); cnt += len(aa)
            r['K3 parts bit for bit'] = (bad, cnt)
            # K4 text round trip
            bad = 0; cnt = 0; per = []
            for n, lst in tx.items():
                f = sum(1 for t, _, _ in lst if cal.isoOf(*cal.parseIso(t, w), n, w) != t)
                per.append(f); bad += f; cnt += len(lst)
            r['K4 text round trip (n = 0, 3, 6, 9)'] = (bad, cnt, per)
            # K5 time round trip at 9 decimals, split S1, every fourth instant: the worst exact difference in seconds
            worst = Fraction(0); over6 = 0; over7 = 0; over10 = 0; cnt = 0
            for x, y in zip(a1[::4].tolist(), b1[::4].tolist()):
                a2, b2 = cal.parseIso(cal.isoOf(x, y, 9, w), w)
                cnt += 0
                if a2 != a2:            # the variant's own text was refused
                    cnt += 1; over6 += 1; over7 += 1; over10 += 1
                    continue
                e = abs(((Fraction(a2) - Fraction(x)) + (Fraction(b2) - Fraction(y))) * 86400)
                cnt += 1
                if e > worst: worst = e
                if e > Fraction(6, 10 ** 10): over6 += 1
                if e > Fraction(7, 10 ** 10): over7 += 1
                if e > Fraction(1, 10 ** 9): over10 += 1
            r['K5 time round trip, bound 6e-10 s'] = (over6, cnt)
            r['K5 time round trip, bound 7e-10 s'] = (over7, cnt)
            r['K5 time round trip, bound 1e-9 s'] = (over10, cnt, None, f'worst {float(worst):.4e} s')
            # K6 the day-of-year form, every day of 1900..2100
            bad = 0; cnt = 0
            for m_ in range(MJD0, MJD1 + 1):
                dt = datetime.date.fromordinal(m_ + o0)
                a, b = cal.parseIso(f'{dt.year:04d}-{dt.timetuple().tm_yday:03d}T00:00:00', w)
                cnt += 1
                if a != 2400000.5 + m_ or b != 0.0: bad += 1
            r['K6 day-of-year, every day'] = (bad, cnt)
            # K7 what must be refused
            must = ['1900-02-29T00:00:00', '2100-02-29T00:00:00', '1900-366T00:00:00', '2100-366T00:00:00', '2023-02-29T00:00:00', '2023-366T00:00:00']
            r['K7 refused dates'] = (sum(1 for t in must if cal.parseIso(t, w)[0] == cal.parseIso(t, w)[0]), len(must))
            # K8 the second as one double: calendarOf's second against (s * 10^n + f) / 10^n from ERFA's integers, S1
            bad = 0; cnt = 0; per = []
            for n in range(10):
                iy, im, idd, hmsf = erfa.d2dtf('TAI', n, a1[::4], b1[::4])
                want = (hmsf['s'] * cal.POW10[n] + hmsf['f']) / cal.POW10[n]
                got = np.array([cal.second_of(int(s), int(f), n, w) for s, f in zip(hmsf['s'], hmsf['f'])])
                # the correct form is also what the text reads as: float('ss.ddd')
                per.append(int(np.sum(bits(got) != bits(want)))); cnt += len(want)
            bad = sum(per)
            r['K8 second as a double'] = (bad, cnt, per)
            rows.append((w, r))
            print(f'== {NAME(w)}')
            for k, v in r.items():
                line = f'   {k:38s} {v[0]:8d} / {v[1]}'
                if len(v) > 2 and v[2]: line += f'   by decimals {v[2]}'
                if len(v) > 3 and v[3]: line += f'   {v[3]}'
                print(line)
            sys.stdout.flush()
        # K8 cross-check: the correct second equals float(text)
        n_bad = 0
        for n in (1, 3, 6, 9):
            for t, units, _ in tx.get(n, []):
                s = float(t[17:])
                p = 10 ** n
                if s != cal.second_of((units // p) % 60, units % p, n): n_bad += 1
        print()
        print(f'(s * 10^n + f) / 10^n against float("ss.ddd") on the texts of n = 3, 6, 9: {n_bad} differ')

        # by population: which kind of sample sees 'truncate', 'carry-minute', 'scale-first', 'naive-split' at n = 3 and n = 9
        print()
        print('By kind of instant (split S1): samples whose fields differ from ERFA at n = 0, 3, 6, 9')
        for w in (('truncate',), ('carry-minute',), ('no-day-carry',), ('scale-first',), ('naive-split',)):
            for p in dict.fromkeys(lab.tolist()):
                sel = lab == p
                _, _, per = k_fields(pool, a1[sel], b1[sel], w, ns=(0, 3, 6, 9))
                print(f'   {NAME(w):14s} {p:12s} {per} of {int(sel.sum())}')
        # how far the other order of forming b lies from ERFA's
        print()
        print('b = hour/24 + minute/1440 + second/86400 against (60 * (60 * hour + minute) + second) / 86400, ERFA fields of S1:')
        for n in (0, 3, 9):
            iy, im, idd, hmsf = erfa.d2dtf('TAI', n, a1, b1)
            sec = (hmsf['s'] * cal.POW10[n] + hmsf['f']) / cal.POW10[n]
            good = (60.0 * (60 * hmsf['h'] + hmsf['m']) + sec) / 86400.0
            other = hmsf['h'] / 24.0 + hmsf['m'] / 1440.0 + sec / 86400.0
            d = np.abs(other - good)
            print(f'   n={n}: differ in {int(np.sum(d > 0))} of {len(d)} ({100 * np.mean(d > 0):.1f} %); worst {d.max():.3e} day = {d.max() * 86400:.2e} s = {d.max() / 2.0 ** -53:.1f} steps of a double below 1')
    print()
    print('Summary: which checks fail each wrong variant (a variant no check fails would be a defect of the checks)')
    for w, r in rows:
        caught = [k.split(' ')[0] for k, v in r.items() if v[0] > 0]
        print(f'   {NAME(w):14s} {", ".join(dict.fromkeys(caught)) if caught else "none"}')
    return 0


if __name__ == '__main__':
    sys.exit(main())

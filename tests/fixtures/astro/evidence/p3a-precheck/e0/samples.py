"""The seeded sample of instants, the splits of the two-part date and the hand cases, shared by the calendar scripts.
Generator: numpy.random.default_rng(20261209) (PCG64)."""
import numpy as np
import erfa

SEED = 20261209
MJD0 = int(erfa.cal2jd(1900, 1, 1)[1])       # 15020
MJD1 = int(erfa.cal2jd(2100, 12, 31)[1])     # 88433
HAND_YEARS = (1900, 2000, 2024, 2100)
MLEN = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)


def leap(y): return y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)


def population(rng):
    """200,000 instants as (integer MJD, fraction of the day in [0, 1), label)."""
    out = []
    # P1: uniform over the span, the fraction a uniform double
    n = 100_000
    out.append((rng.integers(MJD0, MJD1 + 1, n), rng.random(n), np.full(n, 'P1-uniform')))
    # P2: decimal times of day with k decimals of a second, formed as the interface forms b
    n = 40_000
    k = rng.integers(0, 10, n)
    units = rng.integers(0, 86400 * 10 ** k, dtype=np.int64)          # units of 10^-k s in the day
    h = units // (3600 * 10 ** k); r = units - h * 3600 * 10 ** k
    mi = r // (60 * 10 ** k); r = r - mi * 60 * 10 ** k
    sec = r / 10.0 ** k                                                # the double nearest the decimal second
    out.append((rng.integers(MJD0, MJD1 + 1, n), (60.0 * (60 * h + mi) + sec) / 86400.0, np.full(n, 'P2-decimal')))
    # P3: decimal half-way cases: k + 1 decimals with a final 5 (k = 0..8), formed the same way
    n = 30_000
    k = rng.integers(0, 9, n)
    units = rng.integers(0, 86400 * 10 ** k, dtype=np.int64) * 10 + 5   # units of 10^-(k+1) s
    p = 10 ** (k + 1)
    h = units // (3600 * p); r = units - h * 3600 * p
    mi = r // (60 * p); r = r - mi * 60 * p
    sec = r / 10.0 ** (k + 1)
    out.append((rng.integers(MJD0, MJD1 + 1, n), (60.0 * (60 * h + mi) + sec) / 86400.0, np.full(n, 'P3-half')))
    # P4: the last second of the day and the first: 1 - j steps of a double, 1 - 10^-e, j steps after 0 h
    n = 30_000
    kind = rng.integers(0, 4, n)
    j = rng.integers(1, 2000, n)
    e = rng.uniform(3.0, 15.9, n)
    fr = np.where(kind == 0, 1.0 - j * 2.0 ** -53,
         np.where(kind == 1, 1.0 - 10.0 ** -e,
         np.where(kind == 2, j * 2.0 ** -70, 10.0 ** -e)))
    out.append((rng.integers(MJD0, MJD1 + 1, n), fr, np.full(n, 'P4-midnight')))
    mjd = np.concatenate([o[0] for o in out]).astype(np.int64)
    fr = np.concatenate([o[1] for o in out])
    lab = np.concatenate([o[2] for o in out])
    assert np.all((fr >= 0) & (fr < 1))
    return mjd, fr, lab


def splits(mjd, fr, rng):
    """The same instants split six ways (the instant is rounded where a part cannot carry it)."""
    day = mjd + 2400000.5
    k = rng.choice(np.array([-3, -2, -1, 1, 2, 3]), len(mjd))
    return {
        'S1 a=day.5, b in [0,1)': (day, fr),
        'S2 a=2400000.5, b=MJD': (np.full(len(mjd), 2400000.5), mjd + fr),
        'S3 a=whole date, b=0': (day + fr, np.zeros(len(mjd))),
        'S4 a=day.5+k, b=fr-k': (day + k, fr - k),
        'S5 a=2451545.0, b=rest': (np.full(len(mjd), 2451545.0), (day - 2451545.0) + fr),
        'S6 a=fraction, b=day.5': (fr, day),
    }


def hand_cases():
    """(label, a, b): first and last day of each month of 1900, 2000, 2024, 2100 at 0 h, 12 h, 23:59:59.9996 and
    one step of a double before midnight; a = the day's 0 h."""
    out = []
    for y in HAND_YEARS:
        for m in range(1, 13):
            last = MLEN[m - 1] + (1 if m == 2 and leap(y) else 0)
            for d in (1, last):
                a = 2400000.5 + float(erfa.cal2jd(y, m, d)[1])
                for name, b in (('00:00:00', 0.0), ('12:00:00', 0.5),
                                ('23:59:59.9996', (60.0 * (60 * 23 + 59) + 59.9996) / 86400.0),
                                ('24h-1ulp', 1.0 - 2.0 ** -53)):
                    out.append((f'{y:04d}-{m:02d}-{d:02d} {name}', a, b))
    return out

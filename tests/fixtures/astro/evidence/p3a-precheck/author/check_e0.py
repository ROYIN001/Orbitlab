"""The author's own check of E-0's printed calendar steps (1 to 16), coded literally from the plan's text and sharing no
code with the helper's scripts, against pyerfa's d2dtf and dtf2d with the scale name 'TAI'."""
import math, random, re
import erfa
P = [1, 10, 100, 1000, 10000, 100000, 1000000, 10000000, 100000000, 1000000000]
def nint(x): return 0.0 if abs(x) < 0.5 else (math.floor(x + 0.5) if x >= 0 else math.ceil(x - 0.5))
def div(x, y): return math.floor(x / y)
def day_fraction(a, b):
    d1 = nint(a); f1 = a - d1; d2 = nint(b); f2 = b - d2; J = d1 + d2
    s = 0.5; c = 0.0
    for x in (f1, f2):
        t = s + x
        c += (s - t) + x if abs(s) >= abs(x) else (x - t) + s
        s = t
        if s >= 1: J += 1; s -= 1
    f = s + c; c = f - s
    if f < 0:
        f = s + 1; c += (1 - f) + s; s = f; f = s + c; c = f - s; J -= 1
    if f - 1 >= -2.0 ** -54:
        t = s - 1; c += (s - t) - 1; s = t; f = s + c
        if f > -2.0 ** -53: J += 1; f = max(f, 0.0)
    return J, f
def fields(a, b, n):
    J, f = day_fraction(a, b)
    u = nint(P[n] * (86400 * abs(f)))
    hour = math.floor(u / (3600 * P[n])); u -= hour * 3600 * P[n]
    minute = math.floor(u / (60 * P[n])); u -= minute * 60 * P[n]
    s = math.floor(u / P[n]); frac = u - s * P[n]
    if hour > 23: J += 1; hour = 0
    l = J + 68569; N = div(4 * l, 146097); l -= div(146097 * N + 3, 4); i = div(4000 * (l + 1), 1461001)
    l -= div(1461 * i, 4) - 31; k = div(80 * l, 2447); day = l - div(2447 * k, 80); l = div(k, 11)
    month = k + 2 - 12 * l; year = 100 * (N - 49) + i + l
    return int(year), int(month), int(day), int(hour), int(minute), int(s), int(frac)
def leap(y): return y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)
def jd2_of(year, month, day, hour, minute, second):
    ml = [31, 29 if leap(year) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    if not (1 <= month <= 12 and 1 <= day <= ml[month - 1] and 0 <= hour <= 23 and 0 <= minute <= 59 and 0 <= second < 60): return (math.nan, math.nan)
    my = -1 if month <= 2 else 0; y = year + my
    M = div(1461 * (y + 4800), 4) + div(367 * (month - 2 - 12 * my), 12) - div(3 * div(y + 4900, 100), 4) + day - 2432076
    return 2400000.5 + M, (60 * (60 * hour + minute) + second) / 86400
rng = random.Random(20261209)
bad_fields = bad_parts = n_cmp = 0
lo, hi = 2415020.5, 2488434.5           # 1900-01-01 to 2100-12-31
for _ in range(100000):
    jd = rng.uniform(lo, hi); day = math.floor(jd - 0.5) + 0.5; fr = rng.random()
    if rng.random() < 0.02: fr = rng.choice([0.0, 1 - 2.0 ** -53, 86399.9996 / 86400, 0.5, (rng.randrange(86400) + 0.5) / 86400])
    for (a, b) in ((day, fr), (2400000.5, day - 2400000.5 + fr), (day + fr, 0.0), (day - 3.0, fr + 3.0), (fr, day)):
        for n in (0, 3, 6, 9):
            y, m, d, hmsf = erfa.d2dtf('TAI', n, a, b)
            ref = (int(y), int(m), int(d), int(hmsf['h']), int(hmsf['m']), int(hmsf['s']), int(hmsf['f']))
            got = fields(a, b, n); n_cmp += 1
            if got != ref: bad_fields += 1
            sec = (got[5] * P[n] + got[6]) / P[n]
            a2, b2 = jd2_of(got[0], got[1], got[2], got[3], got[4], sec)
            ra, rb = erfa.dtf2d('TAI', ref[0], ref[1], ref[2], ref[3], ref[4], float(f'{ref[5]}.{ref[6]:0{n}d}') if n else float(ref[5]))
            if (a2, b2) != (float(ra), float(rb)): bad_parts += 1
print(f'{n_cmp} comparisons, 1900 to 2100, five splits, decimals 0, 3, 6, 9: fields differing from d2dtf {bad_fields}; parts differing from dtf2d {bad_parts}')
print('23:59:59.9996 on 2024-02-29 at 3 and at 4 decimals:', fields(2460369.5, 86399.9996 / 86400, 3), fields(2460369.5, 86399.9996 / 86400, 4))

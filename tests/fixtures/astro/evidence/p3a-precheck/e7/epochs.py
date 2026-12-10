"""Point 4: epochs. (A) which forms the reference reads, beside the mock (E-0's parseIso as drafted); (B) how many
decimals the reference writes and keeps; (C) the fraction of a day b: the formula of E-0's jd2OfCalendar against other
ways of forming it; (D) how many decimals a writer needs for b to come back bit for bit; (E) what a test can demand."""
import random, math, struct, collections
from fractions import Fraction
from cases import *
import erfa

sub = lambda new, base=OPM: base.replace('EPOCH = 2024-03-20T12:00:00', 'EPOCH = ' + new)
rows = []
for label, t in (('calendar, no fraction', '2024-03-20T12:00:07'), ('with Z', '2024-03-20T12:00:07Z'), ('3 decimals', '2024-03-20T12:00:07.125'),
                 ('9 decimals', '2024-03-20T12:00:07.123456789'), ('18 decimals', '2024-03-20T12:00:07.123456789012345678'), ('22 decimals', '2024-03-20T12:00:07.1234567890123456789012'),
                 ('a point and no digit', '2024-03-20T12:00:07.'), ('day of year 080 (leap year: 20 March)', '2024-080T12:00:07.5'), ('day of year with Z', '2024-080T12:00:07Z'),
                 ('day 366 of a leap year', '2024-366T00:00:00'), ('day 366 of a common year', '2023-366T00:00:00'), ('day 000', '2024-000T00:00:00'), ('day 60 written `2024-60T...`', '2024-60T00:00:00'),
                 ('lower-case t', '2024-03-20t12:00:07'), ('a blank for the T', '2024-03-20 12:00:07'), ('no leading zeros `2024-3-20T1:02:03`', '2024-3-20T1:02:03'),
                 ('date only', '2024-03-20'), ('no seconds `T12:00`', '2024-03-20T12:00'), ('offset `+01:00`', '2024-03-20T12:00:07+01:00'), ('comma for the point', '2024-03-20T12:00:07,5'),
                 ('30 February', '2024-02-30T00:00:00'), ('29 February of a common year', '2023-02-29T00:00:00'), ('month 13', '2024-13-01T00:00:00'),
                 ('hour 24', '2024-03-20T24:00:00'), ('minute 60', '2024-03-20T12:60:00'), ('seconds 60 on a day with no leap second', '2024-03-20T12:00:60'),
                 ('seconds 60.5 in the leap second of 2016-12-31 (UTC)', '2016-12-31T23:59:60.5'), ('seconds 61.5 on that day (UTC)', '2016-12-31T23:59:61.5'),
                 ('year 1858', '1858-11-17T00:00:00'), ('year 0001', '0001-01-01T00:00:00'), ('year 9999', '9999-12-31T23:59:59.999'), ('five-digit year', '12024-03-20T12:00:07'),
                 ('negative year', '-2024-03-20T12:00:07')):
    rows.append((f'{label}: `{t}`', ref_opm(sub(t), 'epoch'), mock_opm(sub(t), 'epoch')))
tai = OPM.replace('TIME_SYSTEM = UTC', 'TIME_SYSTEM = TAI')
show_tai = lambda m: 'EPOCH = ' + str(m.getData().getStateVectorBlock().getEpoch().toString(TimeScalesFactory.getTAI())) + ' TAI'
for label, t in (('TIME_SYSTEM = TAI, seconds 60.5', '2016-12-31T23:59:60.5'), ('TIME_SYSTEM = TAI, ordinary', '2016-12-31T23:59:59.5')):
    rows.append((f'{label}: `{t}`', ref_opm(sub(t, tai), show_tai), mock_opm(sub(t, tai), 'epoch')))
table('(A) epoch forms (the reference prints the instant in UTC; the mock prints its two-part date back with 9 decimals)', rows)

print('\n### (B) decimals the reference writes (an OPM read by it and written by it again)')
for frac in ('', '.5', '.123', '.1234', '.123456789', '.000000000001', '.123456789012345678', '.1234567890123456789012', '.999999999999999999'):
    m = parse_opm(sub('2024-03-20T12:00:07' + frac))
    sw = StringWriter(); WriterBuilder().buildOpmWriter().writeMessage(KvnGenerator(sw, 0, 'x.opm', 1.0, 0), m)
    line = [l for l in str(sw.toString()).splitlines() if l.startswith('EPOCH')][0]
    split = m.getData().getStateVectorBlock().getEpoch().getComponents(utc).getTime().getSplitSecond()
    print(f'- read `12:00:07{frac}` -> held as {split.getSeconds()} s + {split.getAttoSeconds()} as -> written `{line}`')

# (C) the fraction of a day
print('\n### (C) the fraction of a day b formed from hh:mm:ss.d...: E-0\'s formula against other ways, 1,000,000 seeded times')
rng = random.Random(SEED)
N = 1_000_000
times = []
for _ in range(N):
    d = rng.randrange(10)
    times.append((rng.randrange(24), rng.randrange(60), rng.randrange(60), rng.randrange(10 ** d), d))
same = lambda a, b: struct.pack('<d', a) == struct.pack('<d', b)
alt = collections.Counter(); erfa_diff = 0; worst = Fraction(0)
texts = []
for h, mi, s, f, d in times:
    sec_text = f'{s:02d}' + (f'.{f:0{d}d}' if d else '')
    sec = float(sec_text)
    b = (60 * (60 * h + mi) + sec) / 86400
    exact = Fraction(3600 * h + 60 * mi + s) / 86400 + Fraction(f, 10 ** d) / 86400
    if not same(b, (h * 3600 + mi * 60 + sec) / 86400): alt['(h*3600 + m*60 + s) / 86400'] += 1
    if not same(b, h / 24 + mi / 1440 + sec / 86400): alt['h/24 + m/1440 + s/86400'] += 1
    if not same(b, (h + (mi + sec / 60) / 60) / 24): alt['(h + (m + s/60)/60) / 24'] += 1
    if not same(b, float(exact)): alt['the correctly rounded fraction of a day'] += 1
    if not same(b, (60 * (60 * h + mi) + s + f / 10 ** d) / 86400): alt['seconds built as integer + fraction / 10**d'] += 1
    worst = max(worst, abs(Fraction(b) - exact) * 86400)
    texts.append((h, mi, sec_text, b))
print(f'- sample: random.Random({SEED}); hour, minute, second uniform, 0 to 9 decimals (count uniform), fraction uniform')
for k, v in alt.items(): print(f'- `{k}` gives another double than the formula in {v} of {N} ({100 * v / N:.2f} %)')
print(f'- the formula\'s b against the exact time of day: worst {float(worst):.3e} s (one step of b just below 1 is {math.ulp(0.99) * 86400:.3e} s; one step of the seconds of day above 65,536 is {math.ulp(70000.0):.3e} s)')
sub_n = 200000
for h, mi, sec_text, b in texts[:sub_n]:
    d1, d2 = erfa.dtf2d('TAI', 2024, 3, 20, h, mi, float(sec_text))
    if not (same(d2, b) and d1 == 2460389.5): erfa_diff += 1
a_mock = M.parse_iso('2024-03-20T00:00:00')[0]
print(f'- ERFA dtf2d (scale TAI) on the first {sub_n}: its second part differs from the formula\'s b in {erfa_diff}; its first part for 2024-03-20 is {erfa.dtf2d("TAI", 2024, 3, 20, 0, 0, 0.0)[0]!r}, the mock\'s {a_mock!r}')

# (D) decimals needed
print('\n### (D) b -> text with n decimals (exactly rounded) -> b by the formula: how many of 1,000,000 seeded b in [0, 1) do not come back')
rng = random.Random(SEED + 1)
bs = [rng.random() for _ in range(N)]


def text_of_b(b, n):
    """hh:mm:ss.d...(n decimals) of the fraction of a day b, rounded half up in exact arithmetic; None when it rounds up to 24 h"""
    ticks = math.floor(Fraction(b) * 86400 * 10 ** n + Fraction(1, 2))
    sec, frac = divmod(ticks, 10 ** n)
    if sec >= 86400: return None
    return sec // 3600, sec // 60 % 60, f'{sec % 60:02d}' + (f'.{frac:0{n}d}' if n else '')


def b_of(parts):
    h, mi, s = parts
    return (60 * (60 * h + mi) + float(s)) / 86400


print('| decimals | not the same b | of which rounded up to the next day | worst difference, s |')
print('|---|---|---|---|')
for n in (6, 9, 10, 11, 12, 13, 14, 15, 16, 17):
    bad, carry, worst = 0, 0, 0.0
    for b in bs:
        p = text_of_b(b, n)
        if p is None: carry += 1; bad += 1; continue
        b2 = b_of(p)
        if not same(b, b2): bad += 1; worst = max(worst, abs(b2 - b) * 86400)
    print(f'| {n} | {bad} ({100 * bad / N:.2f} %) | {carry} | {worst:.2e} |')
# is b reachable at all? the formula gives fl(T / 86400) for a double T (the seconds of day); try the doubles T next to 86400 b
unreach = 0
for b in bs:
    T = float(Fraction(b) * 86400)
    cands = [T]
    for _ in range(3): cands = [math.nextafter(cands[0], 0.0)] + cands + [math.nextafter(cands[-1], 1e9)]
    if not any(same(c / 86400, b) for c in cands): unreach += 1
print(f'- b that NO seconds-of-day double T gives (T / 86400 never equals b, T tried 3 steps each side of 86400 b): {unreach} of {N} ({100 * unreach / N:.2f} %): no count of decimals can bring these back')
bands = collections.Counter()
for b in bs:
    T = float(Fraction(b) * 86400)
    ok = any(same(c / 86400, b) for c in (math.nextafter(T, 0.0), T, math.nextafter(T, 1e9)))
    bands[('b < 0.379 (T < 32,768 s)' if T < 32768 else '0.379 <= b < 0.5' if b < 0.5 else '0.5 <= b < 0.7585' if T < 65536 else 'b >= 0.7585 (T >= 65,536 s)', ok)] += 1
for k in sorted(set(k for k, _ in bands)): print(f'    {k}: reachable {bands[(k, True)]}, not reachable {bands[(k, False)]}')

# (E) what can be demanded
print('\n### (E) what a test can demand')
# 1. epochs that came from a text: text (d decimals) -> Jd2 -> text at 9 decimals -> Jd2
for dmax in (9, 10, 11, 12):
    rng = random.Random(SEED + 2)
    bad_text = bad_b = bad_dbl = 0
    n_e = 300000
    for _ in range(n_e):
        d = rng.randrange(dmax + 1)
        day = rng.randrange(1, 366)
        h, mi, s, f = rng.randrange(24), rng.randrange(60), rng.randrange(60), rng.randrange(10 ** d)
        text = f'2023-{day:03d}T{h:02d}:{mi:02d}:{s:02d}' + (f'.{f:0{d}d}' if d else '')
        t = M.parse_iso(text)
        back = M.iso_of(t, dmax, trim=False)
        t2 = M.parse_iso(back)
        canon_text = M.iso_of(M.parse_iso(text[:8].replace('T', 'T') + text[8:]), 0)[:10] + 'T' + text.split('T')[1] + ('' if d == dmax else ('.' if d == 0 else '') + '0' * (dmax - d))
        if back != canon_text: bad_text += 1
        if t2 != t: bad_b += 1
        # the same with a plain double calendar step: floor(b * 86400 * 10**n + 0.5)
        ticks = math.floor(t[1] * 86400 * 10 ** dmax + 0.5)
        if ticks != (3600 * h + 60 * mi + s) * 10 ** dmax + f * 10 ** (dmax - d): bad_dbl += 1
    print(f'- epochs read from a text of 0..{dmax} decimals ({n_e} seeded, day-of-year form), written with {dmax} decimals, read again: text not the same in {bad_text}, two-part date not the same bits in {bad_b}; '
          f'with the rounding done in doubles (floor(b * 86400 * 10**{dmax} + 0.5)) the ticks are wrong in {bad_dbl}')
# 2. any two-part date, any split: the instant comes back within half a unit of the last decimal plus rounding
rng = random.Random(SEED + 3)
worst9 = Fraction(0); worst_trunc = Fraction(0); worst8 = Fraction(0)
for i in range(200000):
    jd = 2451545.0 + rng.uniform(-36525, 36525)
    split = rng.choice(('jd-0', 'mjd', 'day-frac', 'random'))
    if split == 'jd-0': a, b = jd, 0.0
    elif split == 'mjd': a, b = 2400000.5, jd - 2400000.5
    elif split == 'day-frac': a = math.floor(jd - 0.5) + 0.5; b = rng.random()
    else: a = rng.uniform(0, jd); b = jd - a
    exact = Fraction(a) + Fraction(b)
    for dec, var in ((9, 'w9'), (8, 'w8')):
        t2 = M.parse_iso(M.iso_of((a, b), dec))
        err = abs(Fraction(t2[0]) + Fraction(t2[1]) - exact) * 86400
        if dec == 9: worst9 = max(worst9, err)
        else: worst8 = max(worst8, err)
    # a writer that truncates instead of rounding (wrong variant)
    ticks = math.floor(exact * 86400 * 10 ** 9)
    worst_trunc = max(worst_trunc, abs(Fraction(ticks, 10 ** 9) - exact * 86400))
print(f'- any two-part date (200,000 seeded, 1900 to 2100, four kinds of split), written with 9 decimals and read again: the instant differs by at most {float(worst9):.4e} s '
      f'(half a unit of the ninth decimal is 5e-10 s; one step of b is up to {math.ulp(0.99) * 86400:.2e} s)')
print(f'  wrong variants: 8 decimals: worst {float(worst8):.3e} s; 9 decimals truncated instead of rounded: worst {float(worst_trunc):.3e} s')
print(f'  the split does not come back: the reader always returns a = the Julian date of 0 h (it ends in .5) and 0 <= b < 1')

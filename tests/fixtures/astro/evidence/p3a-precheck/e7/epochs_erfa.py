"""Point 4, a cross-check: the mock's isoOf (exact arithmetic) against ERFA's d2dtf with the scale name 'TAI' (what E-0
says its calendarOf agrees with), on epochs read from texts with 0 to 9 decimals and on arbitrary two-part dates."""
import random, sys
from fractions import Fraction
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import erfa
import mock_odm as M
rng = random.Random(20261209 + 2)
bad_grid = bad_any = 0
worst = worst_back = Fraction(0)
N = 200000
for i in range(N):
    d = rng.randrange(10)
    text = f'{rng.randrange(1900, 2101)}-{rng.randrange(1, 366):03d}T{rng.randrange(24):02d}:{rng.randrange(60):02d}:{rng.randrange(60):02d}' + (f'.{rng.randrange(10 ** d):0{d}d}' if d else '')
    t = M.parse_iso(text)
    y, mo, dd, hmsf = (int(v) if not hasattr(v, '__len__') else v for v in erfa.d2dtf('TAI', 9, t[0], t[1]))
    e_text = f'{y:04d}-{mo:02d}-{dd:02d}T{int(hmsf[0]):02d}:{int(hmsf[1]):02d}:{int(hmsf[2]):02d}.{int(hmsf[3]):09d}'
    if e_text != M.iso_of(t, 9, trim=False): bad_grid += 1
    t = (2451545.0 + rng.uniform(-36525, 36525), rng.random())
    y, mo, dd, hmsf = (int(v) if not hasattr(v, '__len__') else v for v in erfa.d2dtf('TAI', 9, t[0], t[1]))
    e_text = f'{y:04d}-{mo:02d}-{dd:02d}T{int(hmsf[0]):02d}:{int(hmsf[1]):02d}:{int(hmsf[2]):02d}.{int(hmsf[3]):09d}'
    if e_text != M.iso_of(t, 9, trim=False): bad_any += 1
    exact = Fraction(t[0]) + Fraction(t[1])
    back = M.parse_iso(e_text)
    day = Fraction(back[0]) + (Fraction(3600 * int(hmsf[0]) + 60 * int(hmsf[1]) + int(hmsf[2])) + Fraction(int(hmsf[3]), 10 ** 9)) / 86400
    worst = max(worst, abs(day - exact) * 86400); worst_back = max(worst_back, abs(Fraction(back[0]) + Fraction(back[1]) - exact) * 86400)
print(f'random.Random(20261209 + 2), {N} cases each, 9 decimals:')
print(f'- epochs read from a text of 0 to 9 decimals (two-part date as parseIso forms it): ERFA d2dtf gives another text than the exactly rounded one in {bad_grid}')
print(f'- arbitrary two-part dates (a = a Julian date within 100 years of J2000, b = a random fraction added to it): ERFA d2dtf gives another text in {bad_any} '
      f'(ERFA rounds in doubles; a text one unit of the ninth decimal away is still within the bound proposed for arbitrary dates)')
print(f'- the same arbitrary dates: the instant ERFA\'s 9-decimal text names is off the exact a + b by at most {float(worst):.4e} s; read back by the formula, by at most {float(worst_back):.4e} s')

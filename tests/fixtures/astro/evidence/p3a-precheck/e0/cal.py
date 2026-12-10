"""E-0 pre-check: the calendar conversions of the draft interface as reference-side scratch code in plain Python
floats (IEEE doubles, the same operations a JavaScript port would make). A measuring device, not the product.

calendarOf / jd2OfCalendar / isoOf / parseIso follow ERFA 2.0.1.5's jd2cal, d2tf, d2dtf (scale other than 'UTC'),
cal2jd and dtf2d operation for operation. Every deliberately wrong variant is switched by a name in `wrong`:
  'julian-leap'    the leap rule without the century exception (every fourth year), anchored so 2000 is right
  'truncate'       the last decimal truncated instead of rounded half up
  'carry-minute'   hour, minute from the unrounded time; the second alone rounded (59.9996 -> 60.000)
  'no-day-carry'   the time carried to 00:00:00 but the date not advanced
  'doy-leap'       the day-of-year form one day late after February in a leap year
  'b-sum'          b = hour/24 + minute/1440 + second/86400
  'naive-split'    day and fraction from the single sum a + b
  'scale-first'    round(f * (86400 * 10^n)) instead of round(10^n * (86400 * f))
  'sec-sum'        second = s + frac / 10^n instead of (s * 10^n + frac) / 10^n
"""
import math
import re

POW10 = [1.0, 10.0, 100.0, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12]   # exact in a double
EPS = 2.220446049250313e-16
NAN2 = (float('nan'), float('nan'))
MONTH = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)


def dnint(x):
    """ERFA_DNINT: nearest whole number, halves away from zero."""
    if abs(x) < 0.5: return 0.0
    return float(math.ceil(x - 0.5)) if x < 0.0 else float(math.floor(x + 0.5))


def split_day(a, b, wrong=()):
    """(Julian day number at the last 0 h + 0.5 as an integer, fraction of the day): jd2cal's first half."""
    if 'naive-split' in wrong:
        x = a + b + 0.5
        jd = math.floor(x)
        return jd, x - jd
    d = dnint(a); f1 = a - d; jd = int(d)
    d = dnint(b); f2 = b - d; jd += int(d)
    s = 0.5; cs = 0.0
    for x in (f1, f2):
        t = s + x
        cs += (s - t) + x if abs(s) >= abs(x) else (x - t) + s
        s = t
        if s >= 1.0:
            jd += 1
            s -= 1.0
    f = s + cs
    cs = f - s
    if f < 0.0:
        f = s + 1.0
        cs += (1.0 - f) + s
        s = f
        f = s + cs
        cs = f - s
        jd -= 1
    if (f - 1.0) >= -EPS / 4.0:
        t = s - 1.0
        cs += (s - t) - 1.0
        s = t
        f = s + cs
        if -EPS / 2.0 < f:
            jd += 1
            f = max(f, 0.0)
    return jd, f


def gregorian(jd, wrong=()):
    """(year, month, day) of the integer jd (the Julian day number of the day's noon): jd2cal's second half."""
    if 'julian-leap' in wrong:
        c = jd + 13 + 32082
        d = (4 * c + 3) // 1461
        e = c - (1461 * d) // 4
        m = (5 * e + 2) // 153
        return d - 4800 + m // 10, m + 3 - 12 * (m // 10), e - (153 * m + 2) // 5 + 1
    l = jd + 68569
    n = (4 * l) // 146097
    l -= (146097 * n + 3) // 4
    i = (4000 * (l + 1)) // 1461001
    l -= (1461 * i) // 4 - 31
    k = (80 * l) // 2447
    day = l - (2447 * k) // 80
    l = k // 11
    return 100 * (n - 49) + i + l, k + 2 - 12 * l, day


def is_leap(y, wrong=()):
    if 'julian-leap' in wrong: return y % 4 == 0
    return y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)


def mjd_of(y, m, d, wrong=()):
    """Modified Julian day number of a calendar day (cal2jd), an integer; no validation."""
    if 'julian-leap' in wrong:
        a = (14 - m) // 12
        yy = y + 4800 - a
        mm = m + 12 * a - 3
        return d + (153 * mm + 2) // 5 + 365 * yy + yy // 4 - 32083 - 13 - 2400001
    my = -1 if m <= 2 else 0
    yp = y + my
    return (1461 * (yp + 4800)) // 4 + (367 * (m - 2 - 12 * my)) // 12 - (3 * ((yp + 4900) // 100)) // 4 + d - 2432076


def fields(a, b, n, wrong=()):
    """(year, month, day, hour, minute, whole second, fraction in units of 10^-n s): d2dtf for a scale without leap seconds."""
    jd, f = split_day(a, b, wrong)
    rs = POW10[n]; rm = rs * 60.0; rh = rm * 60.0
    if 'carry-minute' in wrong:
        x = 86400.0 * abs(f)
        h = math.floor(x / 3600.0); x -= h * 3600.0
        mi = math.floor(x / 60.0); x -= mi * 60.0
        t = dnint(rs * x)                       # may be 60 * rs: printed as 60.000
        s = math.floor(t / rs)
        y, mo, d = gregorian(jd, wrong)
        return y, mo, d, int(h), int(mi), int(s), int(t - s * rs)
    if 'scale-first' in wrong: t = dnint(abs(f) * (86400.0 * rs))
    elif 'truncate' in wrong: t = float(math.floor(rs * (86400.0 * abs(f))))
    else: t = dnint(rs * (86400.0 * abs(f)))
    ah = float(math.floor(t / rh)); t -= ah * rh
    am = float(math.floor(t / rm)); t -= am * rm
    as_ = float(math.floor(t / rs)); af = t - as_ * rs
    if ah > 23.0:
        if 'no-day-carry' not in wrong: jd += 1
        ah = am = as_ = 0.0
    y, mo, d = gregorian(jd, wrong)
    return y, mo, d, int(ah), int(am), int(as_), int(af)


def second_of(s, frac, n, wrong=()):
    """The second as one double: the double nearest the decimal value (one division of an exact integer)."""
    rs = POW10[n]
    return s + frac / rs if 'sec-sum' in wrong else (s * rs + frac) / rs


def calendarOf(a, b, n, wrong=()):
    if not (math.isfinite(a) and math.isfinite(b)): return (float('nan'),) * 6
    y, mo, d, h, mi, s, fr = fields(a, b, n, wrong)
    return y, mo, d, h, mi, second_of(s, fr, n, wrong)


def jd2OfCalendar(y, mo, d, h, mi, sec, wrong=()):
    for v in (y, mo, d, h, mi):
        if not (isinstance(v, int) or (isinstance(v, float) and v.is_integer())): return NAN2
    if not math.isfinite(sec): return NAN2
    y, mo, d, h, mi = int(y), int(mo), int(d), int(h), int(mi)
    if mo < 1 or mo > 12: return NAN2
    if d < 1 or d > MONTH[mo - 1] + (1 if mo == 2 and is_leap(y, wrong) else 0): return NAN2
    if h < 0 or h > 23 or mi < 0 or mi > 59 or not (0.0 <= sec < 60.0): return NAN2
    a = 2400000.5 + mjd_of(y, mo, d, wrong)
    if 'b-sum' in wrong: return a, h / 24.0 + mi / 1440.0 + sec / 86400.0
    return a, (60.0 * (60 * h + mi) + sec) / 86400.0


def isoOf(a, b, n, wrong=()):
    if not (math.isfinite(a) and math.isfinite(b)): return 'NaN'
    y, mo, d, h, mi, s, fr = fields(a, b, n, wrong)
    text = f'{y:04d}-{mo:02d}-{d:02d}T{h:02d}:{mi:02d}:{s:02d}'
    return text + (f'.{fr:0{n}d}' if n > 0 else '')


ISO_CAL = re.compile(r'(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?', re.ASCII)
ISO_DOY = re.compile(r'(\d{4})-(\d{3})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?', re.ASCII)


def parseIso(text, wrong=()):
    m = ISO_CAL.fullmatch(text)
    if m:
        return jd2OfCalendar(int(m[1]), int(m[2]), int(m[3]), int(m[4]), int(m[5]), float(m[6]), wrong)
    m = ISO_DOY.fullmatch(text)
    if not m: return NAN2
    y, doy, h, mi, sec = int(m[1]), int(m[2]), int(m[3]), int(m[4]), float(m[5])
    if doy < 1 or doy > 365 + (1 if is_leap(y, wrong) else 0): return NAN2
    a, b = jd2OfCalendar(y, 1, 1, h, mi, sec, wrong)
    if 'doy-leap' in wrong and is_leap(y) and doy > 59: doy += 1
    return a + (doy - 1), b

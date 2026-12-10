// E-0 pre-check: the calendar of cal.py once more in JavaScript, operation for operation, to show that Node's doubles,
// Math.floor and Number() give the same fields, parts and texts. Reference-side scratch code, not the product.
const POW10 = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9];
const EPS = 2.220446049250313e-16;
const MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const NAN2 = () => ({ a: NaN, b: NaN });
const dnint = (x) => (Math.abs(x) < 0.5 ? 0 : x < 0 ? Math.ceil(x - 0.5) : Math.floor(x + 0.5));
const div = (x, y) => Math.floor(x / y);          // every use has x >= 0, y > 0 and both far below 2^53
const isLeap = (y) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
const pad = (v, n) => String(v).padStart(n, '0');

export function splitDay(a, b) {
  let d = dnint(a); const f1 = a - d; let jd = d;
  d = dnint(b); const f2 = b - d; jd += d;
  let s = 0.5, cs = 0.0;
  for (const x of [f1, f2]) {
    const t = s + x;
    cs += Math.abs(s) >= Math.abs(x) ? (s - t) + x : (x - t) + s;
    s = t;
    if (s >= 1.0) { jd++; s -= 1.0; }
  }
  let f = s + cs;
  cs = f - s;
  if (f < 0.0) {
    f = s + 1.0;
    cs += (1.0 - f) + s;
    s = f;
    f = s + cs;
    cs = f - s;
    jd--;
  }
  if (f - 1.0 >= -EPS / 4.0) {
    const t = s - 1.0;
    cs += (s - t) - 1.0;
    s = t;
    f = s + cs;
    if (-EPS / 2.0 < f) { jd++; f = Math.max(f, 0.0); }
  }
  return { jd, f };
}

export function gregorian(jd) {
  let l = jd + 68569;
  const n = div(4 * l, 146097);
  l -= div(146097 * n + 3, 4);
  const i = div(4000 * (l + 1), 1461001);
  l -= div(1461 * i, 4) - 31;
  const k = div(80 * l, 2447);
  const day = l - div(2447 * k, 80);
  l = div(k, 11);
  return { year: 100 * (n - 49) + i + l, month: k + 2 - 12 * l, day };
}

export function mjdOf(y, m, d) {
  const my = m <= 2 ? -1 : 0, yp = y + my;
  return div(1461 * (yp + 4800), 4) + div(367 * (m - 2 - 12 * my), 12) - div(3 * div(yp + 4900, 100), 4) + d - 2432076;
}

/** year, month, day, hour, minute, whole second s and the fraction in units of 10^-n s, all integers. */
export function fields(t, n) {
  let { jd, f } = splitDay(t.a, t.b);
  const rs = POW10[n], rm = rs * 60, rh = rm * 60;
  let u = dnint(rs * (86400 * Math.abs(f)));
  let hour = Math.floor(u / rh); u -= hour * rh;
  let minute = Math.floor(u / rm); u -= minute * rm;
  let s = Math.floor(u / rs);
  const frac = u - s * rs;
  if (hour > 23) { jd += 1; hour = 0; minute = 0; s = 0; }
  return { ...gregorian(jd), hour, minute, s, frac };
}

const valid = (n) => Number.isInteger(n) && n >= 0 && n <= 9;

export function calendarOf(t, n) {
  if (!Number.isFinite(t.a) || !Number.isFinite(t.b) || !valid(n)) return { year: NaN, month: NaN, day: NaN, hour: NaN, minute: NaN, second: NaN };
  const c = fields(t, n);
  return { year: c.year, month: c.month, day: c.day, hour: c.hour, minute: c.minute, second: (c.s * POW10[n] + c.frac) / POW10[n] };
}

export function jd2OfCalendar(c) {
  const { year: y, month: m, day: d, hour: h, minute: mi, second: sec } = c;
  if (![y, m, d, h, mi].every(Number.isInteger) || !Number.isFinite(sec)) return NAN2();
  if (m < 1 || m > 12 || d < 1 || d > MONTH[m - 1] + (m === 2 && isLeap(y) ? 1 : 0)) return NAN2();
  if (h < 0 || h > 23 || mi < 0 || mi > 59 || !(sec >= 0 && sec < 60)) return NAN2();
  return { a: 2400000.5 + mjdOf(y, m, d), b: (60 * (60 * h + mi) + sec) / 86400 };
}

export function isoOf(t, n) {
  if (!Number.isFinite(t.a) || !Number.isFinite(t.b) || !valid(n)) return 'NaN';
  const c = fields(t, n);
  return `${pad(c.year, 4)}-${pad(c.month, 2)}-${pad(c.day, 2)}T${pad(c.hour, 2)}:${pad(c.minute, 2)}:${pad(c.s, 2)}` + (n > 0 ? '.' + pad(c.frac, n) : '');
}

const ISO_CAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$/;
const ISO_DOY = /^(\d{4})-(\d{3})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$/;

export function parseIso(text) {
  if (typeof text !== 'string') return NAN2();
  let m = ISO_CAL.exec(text);
  if (m) return jd2OfCalendar({ year: +m[1], month: +m[2], day: +m[3], hour: +m[4], minute: +m[5], second: Number(m[6]) });
  m = ISO_DOY.exec(text);
  if (!m) return NAN2();
  const y = +m[1], doy = +m[2];
  if (doy < 1 || doy > 365 + (isLeap(y) ? 1 : 0)) return NAN2();
  const t = jd2OfCalendar({ year: y, month: 1, day: 1, hour: +m[3], minute: +m[4], second: Number(m[5]) });
  return { a: t.a + (doy - 1), b: t.b };
}

/**
 * The calendar of the astro tools (P3-E0): a two-part Julian date to a date and time of day and back, and the text form.
 * Plain functions, no state, nothing imported but the type of a two-part date.
 *
 * It follows ERFA 2.0.1.5 `jd2cal.c`, `cal2jd.c`, `d2tf.c`, `d2dtf.c` and `dtf2d.c` operation for operation, as they
 * behave for a scale without leap seconds: every day has 86,400 s and there is no 23:59:60. The order of the operations
 * decides the last bit, so it is not to be tidied.
 *
 * - The Gregorian calendar is proleptic; 0001-01-01 to 9999-12-31 are answered, judged after rounding.
 * - A seconds field of 60 or more is refused (NaN), never moved to the next day.
 * - A non-finite number in any input gives NaN in every number returned (the text 'NaN' for `isoOf`); nothing throws.
 */
import type { Jd2 } from '../base/time';

export interface Calendar { year: number; month: number; day: number; hour: number; minute: number; second: number }

const P = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9];
const NAN_CAL: Calendar = Object.freeze({ year: NaN, month: NaN, day: NaN, hour: NaN, minute: NaN, second: NaN });
const NAN_JD = (): Jd2 => ({ a: NaN, b: NaN });
const J_MIN = 1721426, J_MAX = 5373484;

const nint = (x: number) => (Math.abs(x) < 0.5 ? 0 : x < 0 ? Math.ceil(x - 0.5) : Math.floor(x + 0.5));
const div = (x: number, y: number) => Math.floor(x / y);

interface Fields { year: number; month: number; day: number; hour: number; minute: number; s: number; frac: number }

/** The fields of a date at n decimals (steps 1 to 9), or null when the input or the range is refused. */
function fieldsOf(t: Jd2, n: number): Fields | null {
  if (!Number.isFinite(t.a) || !Number.isFinite(t.b) || !Number.isInteger(n) || n < 0 || n > 9) return null;
  // 1 to 5: the day number and the fraction of the day, compensated
  const d1 = nint(t.a), f1 = t.a - d1, d2 = nint(t.b), f2 = t.b - d2;
  let J = d1 + d2;
  let s = 0.5, c = 0;
  for (const x of [f1, f2]) {
    const tt = s + x;
    c += Math.abs(s) >= Math.abs(x) ? (s - tt) + x : (x - tt) + s;
    s = tt;
    if (s >= 1) { J += 1; s -= 1; }
  }
  let f = s + c;
  c = f - s;
  if (f < 0) {
    f = s + 1;
    c += (1 - f) + s;
    s = f;
    f = s + c;
    c = f - s;
    J -= 1;
  }
  if (f - 1 >= -(2 ** -54)) {
    const tt = s - 1;
    c += (s - tt) - 1;
    s = tt;
    f = s + c;
    if (f > -(2 ** -53)) { J += 1; f = Math.max(f, 0); }
  }
  // 6 and 7: the time of day at n decimals
  const pn = P[n];
  let u = nint(pn * (86400 * Math.abs(f)));
  let hour = Math.floor(u / (3600 * pn));
  u -= hour * 3600 * pn;
  const minute = Math.floor(u / (60 * pn));
  u -= minute * 60 * pn;
  const sec = Math.floor(u / pn);
  const frac = u - sec * pn;
  // 8: a carry across midnight
  let mm = minute;
  if (hour > 23) { J += 1; hour = 0; mm = 0; }
  if (!(J >= J_MIN && J <= J_MAX)) return null;
  // 9: the day number to the date
  let l = J + 68569;
  const N = div(4 * l, 146097);
  l -= div(146097 * N + 3, 4);
  const i = div(4000 * (l + 1), 1461001);
  l -= div(1461 * i, 4) - 31;
  const k = div(80 * l, 2447);
  const day = l - div(2447 * k, 80);
  l = div(k, 11);
  return { year: 100 * (N - 49) + i + l, month: k + 2 - 12 * l, day, hour, minute: mm, s: sec, frac };
}

/** The proleptic Gregorian date and the time of day of a two-part Julian date, in a scale whose days all have 86,400 s,
 *  with the time of day rounded to `decimals` places of a second (an integer 0 to 9) and carried. */
export function calendarOf(t: Jd2, decimals: number): Calendar {
  const q = fieldsOf(t, decimals);
  if (!q) return { ...NAN_CAL };
  const pn = P[decimals];
  return { year: q.year, month: q.month, day: q.day, hour: q.hour, minute: q.minute, second: (q.s * pn + q.frac) / pn };
}

const pad = (x: number, w: number) => String(x).padStart(w, '0');

/** 'YYYY-MM-DDThh:mm:ss', with a point and `decimals` digits when decimals > 0. */
export function isoOf(t: Jd2, decimals: number): string {
  const q = fieldsOf(t, decimals);
  if (!q) return 'NaN';
  const text = `${pad(q.year, 4)}-${pad(q.month, 2)}-${pad(q.day, 2)}T${pad(q.hour, 2)}:${pad(q.minute, 2)}:${pad(q.s, 2)}`;
  return decimals > 0 ? `${text}.${pad(q.frac, decimals)}` : text;
}

const isLeap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);

/** The inverse: a is the Julian date of 0 h of that day, b the fraction of the day. */
export function jd2OfCalendar(c: Calendar): Jd2 {
  const { year, month, day, hour, minute, second } = c;
  // 12: the fields are refused unless they are a real time of day on a real date
  if (![year, month, day, hour, minute].every(Number.isInteger)) return NAN_JD();
  if (!(year >= 1 && year <= 9999 && month >= 1 && month <= 12)) return NAN_JD();
  const len = month === 2 ? (isLeap(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
  if (!(day >= 1 && day <= len && hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 && second >= 0 && second < 60)) return NAN_JD();
  // 13 and 14
  const my = month <= 2 ? -1 : 0;
  const y = year + my;
  const M = div(1461 * (y + 4800), 4) + div(367 * (month - 2 - 12 * my), 12) - div(3 * div(y + 4900, 100), 4) + day - 2432076;
  return { a: 2400000.5 + M, b: (60 * (60 * hour + minute) + second) / 86400 };
}

/** Reads 'YYYY-MM-DDThh:mm:ss[.d…][Z]' and the day-of-year form 'YYYY-DDDThh:mm:ss[.d…][Z]'. */
export function parseIso(text: string): Jd2 {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$/.exec(text);
  if (m) {
    return jd2OfCalendar({ year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), hour: Number(m[4]), minute: Number(m[5]), second: Number(m[6]) });
  }
  const o = /^(\d{4})-(\d{3})T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$/.exec(text);
  if (o) {
    const year = Number(o[1]), ddd = Number(o[2]);
    if (!(ddd >= 1 && ddd <= (isLeap(year) ? 366 : 365))) return NAN_JD();
    const t = jd2OfCalendar({ year, month: 1, day: 1, hour: Number(o[3]), minute: Number(o[4]), second: Number(o[5]) });
    return { a: t.a + (ddd - 1), b: t.b };
  }
  return NAN_JD();
}

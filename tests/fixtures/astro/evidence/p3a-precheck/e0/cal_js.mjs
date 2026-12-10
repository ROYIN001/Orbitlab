// The JavaScript copy of the calendar (cal.mjs) against ERFA's values written by cal_js_cases.py, and against
// JavaScript's own Date for the day number. Run: node cal_js.mjs > raw/cal_js.txt   (P3_OUT set, after cal_js_cases.py)
import fs from 'node:fs';
import path from 'node:path';
import { calendarOf, jd2OfCalendar, isoOf, parseIso, fields, gregorian, mjdOf } from './cal.mjs';

const cases = JSON.parse(fs.readFileSync(path.join(process.env.P3_OUT, 'cal_cases.json'), 'utf8'));
console.log(`node ${process.version}`);
console.log('1. fields(t, n) against ERFA d2dtf, calendarOf(t, n).second against (s * 10^n + f) / 10^n, and jd2OfCalendar(calendarOf(t, n))');
console.log('   against ERFA dtf2d (Object.is on both parts); decimals 0..9');
let total = 0, badF = 0, badS = 0, badP = 0;
for (const g of cases.groups) {
  let f = 0, s = 0, p = 0, cnt = 0;
  for (let n = 0; n < 10; n++) {
    for (let i = 0; i < g.a.length; i++) {
      const t = { a: g.a[i], b: g.b[i] };
      const c = fields(t, n), r = g.fields[n][i];
      cnt++;
      if (c.year !== r[0] || c.month !== r[1] || c.day !== r[2] || c.hour !== r[3] || c.minute !== r[4] || c.s !== r[5] || c.frac !== r[6]) f++;
      const cal = calendarOf(t, n);
      if (!Object.is(cal.second, (r[5] * 10 ** n + r[6]) / 10 ** n) || !Object.is(cal.second, Number(`${r[5]}.${String(r[6]).padStart(n, '0')}`.replace(/\.$/, '')))) s++;
      const back = jd2OfCalendar(cal), want = g.parts[n][i];
      if (!Object.is(back.a, want[0]) || !Object.is(back.b, want[1])) p++;
    }
  }
  console.log(`   ${g.name.padEnd(26)} ${String(cnt).padStart(7)} comparisons: fields differing ${f}, second differing ${s}, parts differing ${p}`);
  total += cnt; badF += f; badS += s; badP += p;
}
console.log(`   total ${total}: fields ${badF}, second ${badS}, parts ${badP}`);

console.log('2. texts: parseIso(text) against ERFA dtf2d (bit for bit), isoOf(parseIso(text), n) === text, and the day-of-year form of the same instant');
let tb = 0, tr = 0, td = 0, tc = 0;
for (const g of cases.texts) {
  for (let i = 0; i < g.text.length; i++) {
    const t = parseIso(g.text[i]), w = g.parts[i];
    tc++;
    if (!Object.is(t.a, w[0]) || !Object.is(t.b, w[1])) tb++;
    if (isoOf(t, g.n) !== g.text[i]) tr++;
    const d = parseIso(g.doy[i] + 'Z');
    if (!Object.is(d.a, w[0]) || !Object.is(d.b, w[1])) td++;
  }
}
console.log(`   ${tc} texts (5,000 per decimals 0..9): parts differing ${tb}; round trip failing ${tr}; day-of-year form differing ${td}`);

console.log('3. the day number against JavaScript Date (an independent proleptic Gregorian calendar), every day of 0001-01-01 to 9999-12-31');
let days = 0, bad = 0, badInv = 0;
const d0 = new Date(0); d0.setUTCFullYear(1, 0, 1); d0.setUTCHours(0, 0, 0, 0);
const d1 = Date.UTC(9999, 11, 31);
for (let ms = d0.getTime(); ms <= d1; ms += 86400000) {
  const dt = new Date(ms), mjd = ms / 86400000 + 40587;
  const g = gregorian(mjd + 2400001);
  days++;
  if (g.year !== dt.getUTCFullYear() || g.month !== dt.getUTCMonth() + 1 || g.day !== dt.getUTCDate()) bad++;
  if (mjdOf(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()) !== mjd) badInv++;
}
console.log(`   ${days} days: day number -> date differing ${bad}; date -> day number differing ${badInv}`);

console.log('4. bad input');
const show = (v) => JSON.stringify(v, (k, x) => (typeof x === 'number' && !Number.isFinite(x) ? String(x) : x));
for (const [label, v] of [
  ['calendarOf({a: NaN, b: 0}, 3)', calendarOf({ a: NaN, b: 0 }, 3)], ['calendarOf({a: 2460389.5, b: Infinity}, 3)', calendarOf({ a: 2460389.5, b: Infinity }, 3)],
  ['isoOf({a: NaN, b: 0}, 3)', isoOf({ a: NaN, b: 0 }, 3)], ['isoOf(t, 2.5)', isoOf({ a: 2460389.5, b: 0.5 }, 2.5)], ['isoOf(t, 10)', isoOf({ a: 2460389.5, b: 0.5 }, 10)],
  ['isoOf(t, -1)', isoOf({ a: 2460389.5, b: 0.5 }, -1)],
  ['jd2OfCalendar(second 60)', jd2OfCalendar({ year: 2024, month: 3, day: 20, hour: 12, minute: 0, second: 60 })],
  ['jd2OfCalendar(day 2.5)', jd2OfCalendar({ year: 2024, month: 3, day: 2.5, hour: 12, minute: 0, second: 0 })],
  ['jd2OfCalendar(second -0)', jd2OfCalendar({ year: 2024, month: 3, day: 20, hour: 0, minute: 0, second: -0 })],
  ['jd2OfCalendar(1900-02-29)', jd2OfCalendar({ year: 1900, month: 2, day: 29, hour: 0, minute: 0, second: 0 })],
  ['parseIso("2024-03-20T12:00:00.5Z")', parseIso('2024-03-20T12:00:00.5Z')], ['parseIso("2024-080T12:00:00")', parseIso('2024-080T12:00:00')],
  ['parseIso("2024-03-20T12:00:60")', parseIso('2024-03-20T12:00:60')], ['parseIso("2024-03-20 12:00:00")', parseIso('2024-03-20 12:00:00')],
  ['parseIso("٢٠٢٤-03-20T12:00:00") (non-ASCII digits)', parseIso('٢٠٢٤-03-20T12:00:00')], ['parseIso(42)', parseIso(42)],
  ['isoOf of year 10000 (a = 5373484.5)', isoOf({ a: 5373484.5, b: 0 }, 0)], ['isoOf of year -1 (a = 1721057.5)', isoOf({ a: 1721057.5, b: 0 }, 0)],
  ['isoOf({a: 1e9, b: 0}, 0)', isoOf({ a: 1e9, b: 0 }, 0)],
]) console.log(`   ${label.padEnd(52)} ${show(v)}`);

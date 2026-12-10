/**
 * The calendar of src/astro/tools (P3-E0, Task 1) against ERFA's d2dtf, dtf2d and cal2jd, bit for bit
 * (tests/fixtures/astro/tools/calendar/, made by make_calendar_fixture.py there).
 *
 * Every stored value is ERFA's own. The cases are the rows of the task's table; a bound is the table's.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/calendar/erfa-calendar.json';
import { calendarOf, isoOf, jd2OfCalendar, parseIso, type Calendar } from '../src/astro/tools/calendar';
import type { Jd2 } from '../src/astro/base/time';

/** 10^n written as literals, as the text of the steps has it. */
const P = [1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9];
const NS = [0, 3, 6, 9];
const pad = (n: number, w: number) => String(n).padStart(w, '0');

interface Split { a: number; b: number; fields: Record<string, number[]> }
const instants = fixture.instants as unknown as { mjd: number; fraction: number; splits: Split[] }[];
const hand = fixture.hand as unknown as { name: string; a: number; b: number; rows: number[][] }[];
const parts = fixture.parts as unknown as number[][];
const refused = fixture.refused as string[];
const edge = fixture.edge as unknown as { name: string; a: number; b: number; rows: number[][] }[];
const at = (sp: Split, n: number): number[] => sp.fields[String(n)];

/** ERFA's seven integers: year, month, day, hour, minute, whole second, fraction in units of 1e-n s. */
const secondOf = (f: number[], n: number) => (f[5] * P[n] + f[6]) / P[n];
const isoFrom = (f: number[], n: number) =>
  `${pad(f[0], 4)}-${pad(f[1], 2)}-${pad(f[2], 2)}T${pad(f[3], 2)}:${pad(f[4], 2)}:${pad(f[5], 2)}` + (n > 0 ? `.${pad(f[6], n)}` : '');
/** x − y in seconds, part by part. */
const diff = (x: Jd2, y: Jd2) => ((x.a - y.a) + (x.b - y.b)) * 86400;
const T = (sp: { a: number; b: number }): Jd2 => ({ a: sp.a, b: sp.b });

function expectFields(c: Calendar, f: number[], n: number, label: string) {
  expect(c.year, `${label} year`).toBe(f[0]);
  expect(c.month, `${label} month`).toBe(f[1]);
  expect(c.day, `${label} day`).toBe(f[2]);
  expect(c.hour, `${label} hour`).toBe(f[3]);
  expect(c.minute, `${label} minute`).toBe(f[4]);
  expect(c.second, `${label} second`).toBe(secondOf(f, n));
}

const expectNaN2 = (t: Jd2, label: string) => {
  expect(t.a, `${label} a`).toBeNaN();
  expect(t.b, `${label} b`).toBeNaN();
};
const expectCalendarNaN = (c: Calendar, label: string) => {
  for (const k of ['year', 'month', 'day', 'hour', 'minute', 'second'] as const) expect(c[k], `${label} ${k}`).toBeNaN();
};
const expectFinite2 = (t: Jd2, label: string) => {
  expect(Number.isFinite(t.a), `${label} a`).toBe(true);
  expect(Number.isFinite(t.b), `${label} b`).toBe(true);
};

describe('astro tools calendar', () => {
  it('the fixture is whole', () => {
    expect(instants).toHaveLength(700);
    for (const i of instants) {
      expect(i.splits).toHaveLength(4);
      for (const sp of i.splits) for (const n of NS) expect(at(sp, n), `${i.mjd} n=${n}`).toHaveLength(7);
    }
    expect(hand).toHaveLength(390);
    for (const h of hand) {
      expect(h.rows, h.name).toHaveLength(10);
      for (const r of h.rows) expect(r, h.name).toHaveLength(7);
    }
    expect(parts).toHaveLength(700);
    expect(refused).toHaveLength(8);
    expect(edge).toHaveLength(103);
    for (const e of edge) {
      expect(e.rows, e.name).toHaveLength(10);
      for (const r of e.rows) expect(r, e.name).toHaveLength(7);
    }
  });

  it("fields equal ERFA's", () => {
    instants.forEach((inst, i) => {
      inst.splits.forEach((sp, k) => {
        for (const n of NS) expectFields(calendarOf(T(sp), n), at(sp, n), n, `instant ${i} split ${k} n=${n}`);
      });
    });
  });

  it('the hand cases', () => {
    for (const h of hand) {
      for (let n = 0; n <= 9; n++) expectFields(calendarOf(T(h), n), h.rows[n], n, `${h.name} n=${n}`);
    }
    // the edge instants: splits with a negative or a tiny part
    for (const e of edge) {
      for (let n = 0; n <= 9; n++) expectFields(calendarOf(T(e), n), e.rows[n], n, `${e.name} n=${n}`);
    }
    // the end of February in a leap year rounds across midnight into March, and does not at four decimals
    const feb = hand.find((h) => h.name === '2024-02-29 23:59:59.9996')!;
    expect(feb).toBeDefined();
    const three = calendarOf(T(feb), 3);
    expect(three).toEqual({ year: 2024, month: 3, day: 1, hour: 0, minute: 0, second: 0 });
    const four = calendarOf(T(feb), 4);
    expect(four).toEqual({ year: 2024, month: 2, day: 29, hour: 23, minute: 59, second: 59.9996 });
    expect(isoOf(T(feb), 3)).toBe('2024-03-01T00:00:00.000');
    expect(isoOf(T(feb), 4)).toBe('2024-02-29T23:59:59.9996');
  });

  it("the parts equal ERFA's", () => {
    instants.forEach((inst, i) => {
      const f = at(inst.splits[0], 9);
      const t = jd2OfCalendar({ year: f[0], month: f[1], day: f[2], hour: f[3], minute: f[4], second: (f[5] * 1e9 + f[6]) / 1e9 });
      expect(t.a, `instant ${i} a`).toBe(parts[i][0]);
      expect(t.b, `instant ${i} b`).toBe(parts[i][1]);
    });
  });

  it('the text and back', () => {
    let count = 0;
    const check = (t: Jd2, f: number[], n: number, label: string) => {
      const text = isoOf(t, n);
      expect(text, `${label} text`).toBe(isoFrom(f, n));
      expect(isoOf(parseIso(text), n), `${label} round trip`).toBe(text);
      count++;
    };
    instants.forEach((inst, i) => inst.splits.forEach((sp, k) => { for (const n of NS) check(T(sp), at(sp, n), n, `instant ${i} split ${k} n=${n}`); }));
    for (const h of hand) for (const n of NS) check(T(h), h.rows[n], n, `${h.name} n=${n}`);
    expect(count).toBe(700 * 4 * 4 + 390 * 4);
    // 0001-01-01 and 9999-12-31 are among the hand instants: the day number is held outside 1900 to 2100 in both directions
    for (const name of ['0001-01-01 00:00:00', '0001-01-01 12:00:00', '9999-12-31 00:00:00', '9999-12-31 12:00:00']) {
      expect(hand.some((h) => h.name === name), name).toBe(true);
    }
  });

  it('the instant and back', () => {
    for (const [i, inst] of instants.entries()) {
      const t = T(inst.splits[0]);
      const back = parseIso(isoOf(t, 9));
      expect(Math.abs(diff(back, t)), `instant ${i}`).toBeLessThanOrEqual(7e-10);
    }
  });

  it('the day-of-year form', () => {
    const MLEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let days = 0;
    for (const year of [1900, 2000, 2024, 2100]) {
      const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      const len = leap ? 366 : 365;
      let doy = 0;
      for (let month = 1; month <= 12; month++) {
        const n = MLEN[month - 1] + (month === 2 && leap ? 1 : 0);
        for (let day = 1; day <= n; day++) {
          doy++;
          const viaDoy = parseIso(`${year}-${pad(doy, 3)}T12:00:00`);
          const viaCal = parseIso(`${year}-${pad(month, 2)}-${pad(day, 2)}T12:00:00`);
          expectFinite2(viaCal, `${year} day ${doy}`);
          expect(viaDoy.a, `${year} day ${doy} a`).toBe(viaCal.a);
          expect(viaDoy.b, `${year} day ${doy} b`).toBe(viaCal.b);
          days++;
        }
      }
      expect(doy).toBe(len);
    }
    expect(days).toBe(365 + 366 + 366 + 365);
    for (const text of ['2024-000T12:00:00', '1900-366T12:00:00', '2100-366T12:00:00', '2024-367T12:00:00']) expectNaN2(parseIso(text), text);
  });

  it('refused texts and dates', () => {
    for (const date of refused) {
      const [year, month, day] = date.split('-').map(Number);
      expectNaN2(jd2OfCalendar({ year, month, day, hour: 0, minute: 0, second: 0 }), `${date} as a calendar`);
      expectNaN2(parseIso(`${date}T00:00:00`), `${date} as a text`);
    }
    const texts: [string, string][] = [
      ['year 0', '0000-01-01T00:00:00'],
      ['hour 24', '2024-01-01T24:00:00'],
      ['seconds field 60', '2016-12-31T23:59:60'],
      ['seconds field 60.5', '2016-12-31T23:59:60.5'],
      ['lower-case t', '2024-01-01t00:00:00'],
      ['lower-case z', '2024-01-01T00:00:00z'],
      ['leading blank', ' 2024-01-01T00:00:00'],
      ['trailing blank', '2024-01-01T00:00:00 '],
      ['offset', '2024-01-01T00:00:00+07:00'],
      ['comma for the point', '2024-01-01T00:00:00,5'],
      ['point with no digit', '2024-01-01T00:00:00.'],
      ['missing digit', '2024-01-01T00:00:0'],
      ['two-digit year', '24-01-01T00:00:00'],
      ['empty', ''],
    ];
    for (const [name, text] of texts) expectNaN2(parseIso(text), name);
    // the same refusals through the calendar form
    const ok = { year: 2024, month: 3, day: 20, hour: 12, minute: 34, second: 56.5 };
    expectFinite2(jd2OfCalendar(ok), 'the calendar the refusals start from');
    expectNaN2(jd2OfCalendar({ ...ok, year: 0 }), 'year 0');
    expectNaN2(jd2OfCalendar({ ...ok, hour: 24 }), 'hour 24');
    expectNaN2(jd2OfCalendar({ ...ok, second: 60 }), 'second 60');
    expectNaN2(jd2OfCalendar({ ...ok, second: 60.5 }), 'second 60.5');
    // the integer rule: a half in any of year, month, day, hour, minute; and a negative second
    expectFinite2(jd2OfCalendar({ ...ok }), 'the unchanged calendar');
    for (const k of ['year', 'month', 'day', 'hour', 'minute'] as const) expectNaN2(jd2OfCalendar({ ...ok, [k]: ok[k] + 0.5 }), `${k} + 0.5`);
    expectNaN2(jd2OfCalendar({ ...ok, second: -0.5 }), 'second -0.5');
  });

  it('outside the range', () => {
    const first = hand.find((h) => h.name === '0001-01-01 00:00:00')!;
    const last = hand.find((h) => h.name === '9999-12-31 00:00:00')!;
    // before 0001-01-01 and after 9999-12-31
    const outside: [string, Jd2][] = [
      ['0000-12-31 0 h', { a: first.a - 1, b: 0 }],
      ['0000-12-31 12 h', { a: first.a - 1, b: 0.5 }],
      ['10000-01-01 0 h', { a: last.a + 1, b: 0 }],
      ['10000-01-01 12 h', { a: last.a + 1, b: 0.5 }],
    ];
    for (const [name, t] of outside) {
      for (const n of [0, 3, 9]) {
        expectCalendarNaN(calendarOf(t, n), `${name} n=${n}`);
        expect(isoOf(t, n), `${name} n=${n}`).toBe('NaN');
      }
    }
    // judged after rounding: 9999-12-31 at 23:59:59.9996 is the next day at three decimals, and not at four
    const end: Jd2 = { a: last.a, b: 86399.9996 / 86400 };
    expectCalendarNaN(calendarOf(end, 3), 'end of 9999 at 3 decimals');
    expect(isoOf(end, 3)).toBe('NaN');
    expect(calendarOf(end, 4)).toEqual({ year: 9999, month: 12, day: 31, hour: 23, minute: 59, second: 59.9996 });
    expect(isoOf(end, 4)).toBe('9999-12-31T23:59:59.9996');
    // and the same at the start: 0000-12-31 at 23:59:59.9996 is 0001-01-01 at three decimals, and not at four
    const start: Jd2 = { a: first.a - 1, b: 86399.9996 / 86400 };
    expect(calendarOf(start, 3)).toEqual({ year: 1, month: 1, day: 1, hour: 0, minute: 0, second: 0 });
    expect(isoOf(start, 3)).toBe('0001-01-01T00:00:00.000');
    expectCalendarNaN(calendarOf(start, 4), 'start of 0001 at 4 decimals');
    expect(isoOf(start, 4)).toBe('NaN');
    // decimals that are not an integer from 0 to 9
    const t: Jd2 = { a: 2460476.5, b: 0.524 };
    expect(calendarOf(t, 0).year).toBe(2024);
    for (const n of [-1, 10, 2.5]) {
      expectCalendarNaN(calendarOf(t, n), `decimals ${n}`);
      expect(isoOf(t, n), `decimals ${n}`).toBe('NaN');
    }
  });

  it('a non-finite input gives NaN in every number returned', () => {
    const BAD = [NaN, Infinity, -Infinity];
    const t: Jd2 = { a: 2460476.5, b: 0.524 };
    // a good call first, so that the walk below is not against a function that always answers NaN
    expect(Number.isNaN(calendarOf(t, 3).second)).toBe(false);
    expect(isoOf(t, 3)).not.toBe('NaN');
    expectFinite2(jd2OfCalendar({ year: 2024, month: 6, day: 15, hour: 12, minute: 34, second: 56.5 }), 'a good calendar');
    for (const bad of BAD) {
      expectCalendarNaN(calendarOf({ a: bad, b: t.b }, 3), `calendarOf a=${bad}`);
      expectCalendarNaN(calendarOf({ a: t.a, b: bad }, 3), `calendarOf b=${bad}`);
      expectCalendarNaN(calendarOf(t, bad), `calendarOf decimals=${bad}`);
      expect(isoOf({ a: bad, b: t.b }, 3), `isoOf a=${bad}`).toBe('NaN');
      expect(isoOf({ a: t.a, b: bad }, 3), `isoOf b=${bad}`).toBe('NaN');
      expect(isoOf(t, bad), `isoOf decimals=${bad}`).toBe('NaN');
      const c: Calendar = { year: 2024, month: 6, day: 15, hour: 12, minute: 34, second: 56.5 };
      for (const k of ['year', 'month', 'day', 'hour', 'minute', 'second'] as const) {
        expectNaN2(jd2OfCalendar({ ...c, [k]: bad }), `jd2OfCalendar ${k}=${bad}`);
      }
    }
    // parseIso takes no number: the words are not a date
    expectNaN2(parseIso('NaN'), 'NaN');
    expectNaN2(parseIso('Infinity'), 'Infinity');
  });
});

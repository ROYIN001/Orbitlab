/**
 * The one Earth-orientation table of every page, worker and test (PA-P, Task 3; plan
 * docs/development/plan/S20-audit-followup.md, section 3.2, "Earth orientation (I4)"), written before the module existed.
 *
 * src/orbit/eop-table.ts exports `EOP_TABLE`, the `data` of public/data/earth-orientation.json as an `EopTable`, and
 * `tableEop: EopAt`:
 * - for a UTC instant on or after 2019-01-01T00:00Z (JD 2458484.5): `eopAt(EOP_TABLE, utc)` of src/astro/base/time.ts;
 * - before it: zero orientation (UT1 - UTC 0, pole 0 and 0), the flight's rule of S20-WL (UT1 = UTC before the first
 *   day), where `eopAt` alone would hold the first day's values;
 * - after the table's last day: whatever `eopAt` gives there (it holds the last values);
 * - a non-finite instant: what `eopAt` gives (NaN in the three numbers for a NaN or for infinities of opposite sign).
 *
 * Tests read the committed file, as S20-WL's do. The expected values come from the file's numbers and from the base's
 * `eopAt` only where a check says bit for bit against it; the independent anchors (the first and last day's values, the
 * linear middle of two days, the arcsecond) are written from the file and the definition of the arcsecond.
 */
import { describe, expect, it } from 'vitest';
import { eopAt, type EopTable, type Jd2 } from '../src/astro/base/time';
import { EOP_TABLE, tableEop } from '../src/orbit/eop-table';
import FILE from '../public/data/earth-orientation.json';

const DATA = FILE.data as EopTable;
const FIRST_JD = 2458484.5;
const LAST_DAY = DATA.dut1.length - 1;
const ARCSEC = Math.PI / (180 * 3600);
const same = (x: number, y: number): boolean => Object.is(x, y);

/** A seeded generator (mulberry32), so the 50 instants are the same on every run. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the table', () => {
  it('is the data of the committed file: the same first day and the same daily numbers', () => {
    expect(DATA.from).toBe('2019-01-01');
    expect(LAST_DAY).toBeGreaterThan(3000);
    expect(EOP_TABLE.from).toBe(DATA.from);
    expect(EOP_TABLE.dut1).toEqual(DATA.dut1);
    expect(EOP_TABLE.xp).toEqual(DATA.xp);
    expect(EOP_TABLE.yp).toEqual(DATA.yp);
  });
});

describe('tableEop inside the table', () => {
  it('is eopAt on the committed file, bit for bit, at 50 seeded instants (days, fractions of a day, split either way)', () => {
    const rnd = seeded(20261202);
    for (let k = 0; k < 50; k++) {
      const day = Math.floor(rnd() * LAST_DAY), frac = rnd();
      // two ways to write the same kind of instant: the day boundary in `a`, or the half-day offset in `b`
      const utc: Jd2 = k % 2 === 0 ? { a: FIRST_JD + day, b: frac } : { a: 2458484 + day, b: 0.5 + frac };
      const want = eopAt(DATA, utc), got = tableEop(utc);
      expect(same(got.dut1, want.dut1), `${k}: dut1 ${got.dut1} against ${want.dut1}`).toBe(true);
      expect(same(got.xp, want.xp), `${k}: xp`).toBe(true);
      expect(same(got.yp, want.yp), `${k}: yp`).toBe(true);
    }
  });

  it('the first day itself is the first row of the file, in seconds and radians (the arcsecond is pi / 648000)', () => {
    const got = tableEop({ a: FIRST_JD, b: 0 });
    expect(got.dut1).toBe(DATA.dut1[0]);
    expect(got.dut1, 'not the zero of the days before').not.toBe(0);
    expect(got.xp / (DATA.xp[0] * ARCSEC) - 1).toBeCloseTo(0, 14);
    expect(got.yp / (DATA.yp[0] * ARCSEC) - 1).toBeCloseTo(0, 14);
  });

  it('is the linear middle of two days between them', () => {
    const rnd = seeded(77);
    for (let n = 0; n < 5; n++) {
      const k = 100 + Math.floor(rnd() * (LAST_DAY - 200));
      if (Math.abs(DATA.dut1[k + 1] - DATA.dut1[k]) > 0.5) continue;
      const got = tableEop({ a: FIRST_JD + k, b: 0.5 });
      expect(Math.abs(got.dut1 - (DATA.dut1[k] + DATA.dut1[k + 1]) / 2), `day ${k}: dut1`).toBeLessThan(1e-12);
      expect(Math.abs(got.xp - ((DATA.xp[k] + DATA.xp[k + 1]) / 2) * ARCSEC), `day ${k}: xp`).toBeLessThan(1e-15);
      expect(Math.abs(got.yp - ((DATA.yp[k] + DATA.yp[k + 1]) / 2) * ARCSEC), `day ${k}: yp`).toBeLessThan(1e-15);
    }
  });
});

describe('tableEop before the first day: zero orientation, not the first day\'s values held', () => {
  it.each([
    ['1970-01-01', { a: 2440587.5, b: 0 }],
    ['J2000', { a: 2451545.0, b: 0 }],
    ['2018-12-31T12:00Z', { a: 2458484.0, b: 0 }],
    ['a millisecond before 2019-01-01', { a: 2458484.5, b: -1e-3 / 86400 }],
  ] as const)('%s', (_, utc) => {
    const got = tableEop(utc);
    expect(Math.abs(got.dut1)).toBe(0);
    expect(Math.abs(got.xp)).toBe(0);
    expect(Math.abs(got.yp)).toBe(0);
    // the base's own function holds the first row there, which is what this rule exists not to do
    expect(eopAt(DATA, utc).dut1).toBe(DATA.dut1[0]);
  });
});

describe('tableEop after the last day: the last values held', () => {
  it.each([0, 1, 40, 3650])('%d days after the last day', (extra) => {
    const utc: Jd2 = { a: FIRST_JD + LAST_DAY + extra, b: 0 };
    const got = tableEop(utc), want = eopAt(DATA, utc);
    expect(same(got.dut1, want.dut1) && same(got.xp, want.xp) && same(got.yp, want.yp)).toBe(true);
    // and independently: the file's last row
    expect(got.dut1).toBe(DATA.dut1[LAST_DAY]);
    expect(got.xp / (DATA.xp[LAST_DAY] * ARCSEC) - 1).toBeCloseTo(0, 14);
    expect(got.yp / (DATA.yp[LAST_DAY] * ARCSEC) - 1).toBeCloseTo(0, 14);
  });
});

describe('tableEop on a non-finite instant: what eopAt gives', () => {
  it.each([
    ['NaN in the day', { a: NaN, b: 0 }],
    ['NaN in the fraction', { a: FIRST_JD + 100, b: NaN }],
    ['infinities of opposite sign', { a: Infinity, b: -Infinity }],
    ['+Infinity (held at the last values)', { a: Infinity, b: 0 }],
  ] as const)('%s', (_, utc) => {
    let got: ReturnType<typeof tableEop> | undefined;
    expect(() => { got = tableEop(utc); }).not.toThrow();
    const want = eopAt(DATA, utc);
    expect(same(got!.dut1, want.dut1), `dut1 ${got!.dut1} against ${want.dut1}`).toBe(true);
    expect(same(got!.xp, want.xp), `xp ${got!.xp} against ${want.xp}`).toBe(true);
    expect(same(got!.yp, want.yp), `yp ${got!.yp} against ${want.yp}`).toBe(true);
  });

  it('what eopAt gives there is NaN for NaN, so a stand-in that returned zero would be caught', () => {
    expect(Number.isNaN(tableEop({ a: NaN, b: 0 }).dut1)).toBe(true);
    expect(Number.isNaN(tableEop({ a: FIRST_JD + 100, b: NaN }).xp)).toBe(true);
  });
});

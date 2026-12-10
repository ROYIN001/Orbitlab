/**
 * The Moon and the Sun for Apollo 11 (roadmap C01, src/physics/lunar/ephemeris.ts):
 * JPL's DE441 states, interpolated, precessed to the simulation's mean equator of
 * date — checked against the table itself, the precession against its own
 * rates, and the fallback outside the table against the table; and the way the Moon
 * faces (src/physics/lunar/orientation.ts). The whole chain, frames and forces,
 * is checked in tests/historical-vehicles.test.ts, where the flown injection
 * state, propagated, meets the Moon where the Mission Report said it would.
 */
import { describe, expect, it } from 'vitest';
import { MOON_1969, SUN_1969 } from '../src/data/ephemeris-1969';
import { inEphemerisTable, moonState, precessionFromJ2000, sunState, TDB_MINUS_UTC_1969 } from '../src/physics/lunar/ephemeris';
import { moonState as baseMoonState, sunState as baseSunState } from '../src/astro/base/sun-moon';
import { jd2, utcToTt } from '../src/astro/base/time';
import { eciToSelenographic, moonBodyToEci, selenographicToEci } from '../src/physics/lunar/orientation';
import { hex, sha256 } from './eo-phy-6/harness';

const utc = (jdTdb: number) => jdTdb - TDB_MINUS_UTC_1969 / 86400;
const norm = (x: number, y: number, z: number) => Math.hypot(x, y, z);
/**
 * The Moon of Apollo's fallback outside the DE441 week, geocentric, GCRF (the ICRF's axes, to 23 mas), m: from plan
 * S20-WL's group (j) on, the base's `moonState` (moon98) at the TT of the UTC date `jd`, where it was the low-precision
 * series of src/physics/ephemeris-series.ts, which W-L deletes (§6, "Deletions": lunar/ephemeris.ts:18 onto the base's
 * sunState and moonState). The bounds are the series' own, unchanged.
 */
const fallbackMoon = (jd: number): [number, number, number] => {
  const r = baseMoonState(utcToTt(jd2(jd))).r;
  return [r.x, r.y, r.z];
};

describe('the Moon for Apollo 11', () => {
  it('interpolates the DE441 states to the metre at the table\'s own hours, and smoothly between them', () => {
    for (const i of [0, 50, 120, 196]) {
      const k = i * 6, jd = MOON_1969.jd0 + i / 24;
      const s = moonState(utc(jd));
      // back to the ICRF: the precession is a rotation, so its transpose
      const p = precessionFromJ2000(utc(jd));
      const x = p[0] * s.r.x + p[3] * s.r.y + p[6] * s.r.z, y = p[1] * s.r.x + p[4] * s.r.y + p[7] * s.r.z, z = p[2] * s.r.x + p[5] * s.r.y + p[8] * s.r.z;
      expect(norm(x - MOON_1969.data[k] * 1e3, y - MOON_1969.data[k + 1] * 1e3, z - MOON_1969.data[k + 2] * 1e3)).toBeLessThan(1);
    }
    // halfway between two hours, the interpolated velocity is the derivative of the interpolated position
    const jd = utc(MOON_1969.jd0 + 10.5 / 24), d = 1 / 86400;
    const a = moonState(jd - d), b = moonState(jd + d), m = moonState(jd);
    expect(norm((b.r.x - a.r.x) / 2 - m.v.x, (b.r.y - a.r.y) / 2 - m.v.y, (b.r.z - a.r.z) / 2 - m.v.z)).toBeLessThan(1e-2);
    expect(inEphemerisTable(2440423.5)).toBe(true);
    expect(inEphemerisTable(2451545)).toBe(false);
  });

  it('precesses the ICRF to the mean equator of 1969 by the IAU 1976 angles: a rotation, the 30 years since 1969', () => {
    const jd = 2440419.0, p = precessionFromJ2000(jd);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const dot = p[i * 3] * p[j * 3] + p[i * 3 + 1] * p[j * 3 + 1] + p[i * 3 + 2] * p[j * 3 + 2];
      expect(dot).toBeCloseTo(i === j ? 1 : 0, 12);
    }
    // the J2000 pole seen from 1969's equator: 30.46 years of 20.04″ a year in declination
    expect(Math.acos(p[8]) / (Math.PI / 180 / 3600)).toBeCloseTo(30.461 * 20.043, -1);
    // the J2000 equinox in 1969's frame: 30.46 years of ζ + z, 46.12″ a year in right ascension, backwards
    const ra = Math.atan2(p[3], p[0]) / (Math.PI / 180);
    expect(ra).toBeCloseTo(-(46.1244 * 30.461) / 3600, 3);
  });

  it('keeps the fallback (the drawing\'s, outside the table) within a few hundred kilometres', () => {
    const jd = utc(MOON_1969.jd0 + 3), s = moonState(jd);
    const p = precessionFromJ2000(jd), q = fallbackMoon(jd);
    const r = { x: p[0] * q[0] + p[1] * q[1] + p[2] * q[2], y: p[3] * q[0] + p[4] * q[1] + p[5] * q[2], z: p[6] * q[0] + p[7] * q[1] + p[8] * q[2] };
    expect(norm(r.x - s.r.x, r.y - s.r.y, r.z - s.r.z)).toBeLessThan(1500e3);
    // the Sun an astronomical unit away, the Moon 356–407 thousand km
    expect(norm(sunState(jd).r.x, sunState(jd).r.y, sunState(jd).r.z) / 1.496e11).toBeCloseTo(1.016, 2);
    expect(norm(s.r.x, s.r.y, s.r.z)).toBeGreaterThan(356e6);
    expect(norm(s.r.x, s.r.y, s.r.z)).toBeLessThan(407e6);
  });

  it('calls the base outside the table: the Moon and the Sun of the TT of the UTC date, precessed, to the millimetre', () => {
    // The interface of plan S20-WL §6 "Deletions" (lunar/ephemeris.ts:18 onto the base's sunState and moonState), as
    // ruled at group (j)'s hand-off: outside the DE441 week, r = P · b(jd) and v = P · (b(jd + 60 s) − b(jd − 60 s)) / 120 s,
    // P = precessionFromJ2000(jd), b(jd) the base's state's r (GCRF, m) at utcToTt(jd2(jd)). The dates lie far from 1969
    // and either side of the Earth-orientation table's start: Vostok 1's morning (1961-04-12 06:00 UTC), J2000.0,
    // 2026-09-15 12:00 UTC and 2049-06-01 00:00 UTC.
    const at = (f: typeof baseMoonState, jd: number) => f(utcToTt(jd2(jd))).r;
    const pv = (p: ArrayLike<number>, q: { x: number; y: number; z: number }) => ({
      x: p[0] * q.x + p[1] * q.y + p[2] * q.z, y: p[3] * q.x + p[4] * q.y + p[5] * q.z, z: p[6] * q.x + p[7] * q.y + p[8] * q.z,
    });
    const dt = 60 / 86400;
    for (const jd of [2437401.75, 2451545.0, 2461299.0, 2469593.5]) {
      expect(inEphemerisTable(jd)).toBe(false);
      const p = precessionFromJ2000(jd);
      for (const [app, base] of [[moonState, baseMoonState], [sunState, baseSunState]] as const) {
        const s = app(jd), r = pv(p, at(base, jd));
        const a = at(base, jd - dt), b = at(base, jd + dt);
        const v = pv(p, { x: (b.x - a.x) / 120, y: (b.y - a.y) / 120, z: (b.z - a.z) / 120 });
        expect(norm(s.r.x - r.x, s.r.y - r.y, s.r.z - r.z)).toBeLessThan(1e-3);
        expect(norm(s.v.x - v.x, s.v.y - v.y, s.v.z - v.z)).toBeLessThan(1e-6);
      }
      // the bound tells a late Moon from a punctual one: the base's Moon a minute on is about 60 km away
      // (its geocentric speed, 0.96-1.08 km/s, times 60 s: 58-65 km), and the Moon from the Sun by far more
      const m = moonState(jd), late = pv(p, at(baseMoonState, jd + dt)), sun = sunState(jd);
      expect(norm(m.r.x - late.x, m.r.y - late.y, m.r.z - late.z)).toBeGreaterThan(50e3);
      expect(norm(m.r.x - sun.r.x, m.r.y - sun.r.y, m.r.z - sun.r.z)).toBeGreaterThan(1e11);
    }
  });
});

describe('which way the Moon faces', () => {
  it('turns its near side to the Earth, within the librations, through Apollo 11\'s week', () => {
    for (let jd = MOON_1969.jd0; jd < MOON_1969.jd0 + 8; jd += 0.5) {
      const m = moonBodyToEci(jd);
      // a rotation
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const dot = m[i] * m[j] + m[3 + i] * m[3 + j] + m[6 + i] * m[6 + j];
        expect(dot).toBeCloseTo(i === j ? 1 : 0, 10);
      }
      // the sub-Earth point: the Earth seen from the Moon's centre, within 8° of 0° N 0° E
      const r = moonState(jd).r;
      const sub = eciToSelenographic({ x: -r.x, y: -r.y, z: -r.z }, jd);
      expect(Math.abs(sub.lat)).toBeLessThan(7.5);
      expect(Math.abs(sub.lon)).toBeLessThan(8.5);
    }
  });

  it('puts Tranquility Base back where it was', () => {
    const jd = 2440423.2, p = selenographicToEci(0.67408, 23.47297, 1737.4e3, jd);
    const back = eciToSelenographic(p, jd);
    expect(back.lat).toBeCloseTo(0.67408, 9);
    expect(back.lon).toBeCloseTo(23.47297, 9);
    expect(back.r).toBeCloseTo(1737.4e3, 3);
  });
});

describe('the DE441 table, Apollo 11\'s week, packed as integers', () => {
  // The one-week table (fetched 2026-09-27, 198 rows, to 07-24 18:00 TDB) as it was written out in decimals,
  // each double as 16 hex digits big-endian, hashed with SHA-256: the packed table must give the same, bit for bit.
  const ONE_WEEK = {
    moon: '49c29dba8a750da1d3c62d3d84c15ba4842c9560ace65199e56fb9e62cd4f6a7',
    sun: '9edeb0e75a6480849115fe7ece90e653d7f5a112c31383eeacf3a79a99662cac',
  };
  it('is the one-week table, to the bit', async () => {
    for (const [T, want] of [[MOON_1969, ONE_WEEK.moon], [SUN_1969, ONE_WEEK.sun]] as const) {
      expect(T.jd0).toBe(2440419.041666667);
      expect(T.stepHours).toBe(1);
      expect(T.count).toBe(198);
      expect(T.data.length).toBe(198 * 6);
      expect(await sha256(T.data.map(hex).join(''))).toBe(want);
    }
  });

  it('is smooth to its rounding over every hour: the positions\' five-point derivative is the velocity column', () => {
    // positions to the metre, velocities to 1e-7 km/s: the derivative's own rounding is (1 + 8 + 8 + 1) × 0.5 m / 12 h ≈ 2.1e-4 m/s
    for (const T of [MOON_1969, SUN_1969]) {
      const h = T.stepHours * 3600, at = (i: number, c: number) => T.data[i * 6 + c];
      let worst = 0;
      for (let i = 2; i < T.count - 2; i++) for (let c = 0; c < 3; c++) {
        const fd = (at(i - 2, c) - 8 * at(i - 1, c) + 8 * at(i + 1, c) - at(i + 2, c)) / (12 * h);
        worst = Math.max(worst, Math.abs(fd - at(i, c + 3)) * 1e3);
      }
      expect(worst).toBeLessThan(2.1e-4 + 1e-4);
    }
  });

  it('keeps the Moon and the Sun at their distances of July 1969, and the fallback within a few hundred kilometres', () => {
    for (let i = 0; i < MOON_1969.count; i++) {
      const k = i * 6, m = norm(MOON_1969.data[k], MOON_1969.data[k + 1], MOON_1969.data[k + 2]);
      const su = norm(SUN_1969.data[k], SUN_1969.data[k + 1], SUN_1969.data[k + 2]) * 1e3 / 1.495978707e11;
      expect(m).toBeGreaterThan(356e3);
      expect(m).toBeLessThan(407e3);
      expect(su).toBeGreaterThan(1.01);
      expect(su).toBeLessThan(1.017);
      if (i % 24 === 0) {
        const jd = utc(MOON_1969.jd0 + i / 24), st = moonState(jd), p = precessionFromJ2000(jd), q = fallbackMoon(jd);
        const r = { x: p[0] * q[0] + p[1] * q[1] + p[2] * q[2], y: p[3] * q[0] + p[4] * q[1] + p[5] * q[2], z: p[6] * q[0] + p[7] * q[1] + p[8] * q[2] };
        expect(norm(r.x - st.r.x, r.y - st.r.y, r.z - st.r.z)).toBeLessThan(500e3);
      }
    }
    // the table's span, UTC: 16 July 1969 12:59:20 to 24 July 17:59:20
    const end = MOON_1969.jd0 + (MOON_1969.count - 1) / 24;
    expect(inEphemerisTable(utc(MOON_1969.jd0))).toBe(true);
    expect(inEphemerisTable(utc(end))).toBe(true);
    expect(inEphemerisTable(utc(end) + 1 / 86400)).toBe(false);
    expect(inEphemerisTable(utc(MOON_1969.jd0) - 1 / 86400)).toBe(false);
  });
});

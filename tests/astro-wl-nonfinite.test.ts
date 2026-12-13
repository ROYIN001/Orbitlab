/**
 * `astro-wl: non-finite input` (plan S20-WL, Task 1; rule 3), but for `propagateCoast`, which travels with group (c).
 * With each argument position in turn non-finite (NaN, +∞, −∞), `angle`, `turn`, `gravity`, `height`, `density`, `sun`,
 * `vertical`, `indices` and `padPosition` of src/physics/flight-earth.ts, and `sunOfDate`, `raanForLtan`, `ltanOfRaan`
 * and `sunTrack`'s function of src/astro/base/ltan.ts, return NaN in every number and do not throw. The named
 * exceptions: `utc(t)` keeps a = jd0 (its b is NaN for a NaN t; the interface's t / 86400 is ±∞ for ±∞, which is read here
 * as "not finite"); `eop(t)` for a non-finite t is zero orientation with quality 'none', by its own test; `indices` guards
 * its own input, whatever the activity (a series or fixed indices). The arguments not under test are ordinary values.
 * It fails today: the modules do not exist yet.
 */
import { describe, expect, it } from 'vitest';
import { flightEarth, padPosition, TABLE_DATA } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { ltanOfRaan, raanForLtan, sunOfDate, sunTrack } from '../src/astro/base/ltan';
import { tableEop } from '../src/orbit/eop-table';
import type { Vec3 } from '../src/physics/vec3';

const BAD = [NaN, Infinity, -Infinity];
const JD0 = 2461299.0;   // the fleet's lift-off, 2026-09-15 12:00 UTC
const T = 1234.5;
const R: Vec3 = { x: 6778137 * 0.6, y: 6778137 * 0.64, z: 6778137 * 0.48 };   // 400 km up, at 28.7° N
const UTC = { a: 2461298.5, b: 0.5 };
const EOP = { dut1: -0.0071, xp: 9.3e-7, yp: 1.6e-6 };

/** Every number in a returned value (a number, a vector, a matrix, an object of numbers). */
function numbers(x: unknown): number[] {
  if (typeof x === 'number') return [x];
  if (Array.isArray(x)) return x.flatMap(numbers);
  if (x && typeof x === 'object') return Object.values(x).flatMap(numbers);
  return [];
}
const allNaN = (x: unknown) => { const n = numbers(x); return n.length > 0 && n.every((v) => Number.isNaN(v)); };
/** r with one component replaced. */
const withR = (k: 'x' | 'y' | 'z', v: number): Vec3 => ({ ...R, [k]: v });

describe('astro-wl: non-finite input', () => {
  for (const [name, data] of [['FLIGHT_DATA', FLIGHT_DATA], ['TABLE_DATA', TABLE_DATA]] as const) {
    it(`the flight's Earth (${name}) gives NaN for a non-finite time or position, and does not throw`, () => {
      const earth = flightEarth(JD0, data);
      // the ordinary values are numbers, so a NaN below is the input's
      for (const ok of [earth.angle(T), earth.turn(T), earth.gravity(T, R), earth.height(T, R), earth.density(T, R), earth.sun(T),
        earth.vertical(T, R), earth.indices(T)]) expect(numbers(ok).every((v) => Number.isFinite(v))).toBe(true);
      for (const bad of BAD) {
        const at = `${name}, ${bad}`;
        expect(allNaN(earth.angle(bad)), `angle(t) ${at}`).toBe(true);
        expect(allNaN(earth.turn(bad)), `turn(t) ${at}`).toBe(true);
        expect(numbers(earth.turn(bad))).toHaveLength(9);
        expect(allNaN(earth.sun(bad)), `sun(t) ${at}`).toBe(true);
        const ind = earth.indices(bad);
        expect(Object.keys(ind).sort(), `indices(t) ${at}`).toEqual(['ap', 'f107', 'f107a']);
        expect(allNaN(ind), `indices(t) ${at}`).toBe(true);
        for (const f of ['gravity', 'height', 'density', 'vertical'] as const) {
          expect(allNaN(earth[f](bad, R)), `${f}(t, r) with t ${at}`).toBe(true);
          for (const k of ['x', 'y', 'z'] as const) expect(allNaN(earth[f](T, withR(k, bad))), `${f}(t, r) with r.${k} ${at}`).toBe(true);
        }
        for (const f of ['gravity', 'vertical'] as const) expect(numbers(earth[f](bad, R))).toHaveLength(3);
        // the named exceptions
        const u = earth.utc(bad);
        expect(u.a, `utc(t) ${at}`).toBe(JD0);
        expect(Number.isFinite(u.b), `utc(t) ${at}`).toBe(false);
        if (Number.isNaN(bad)) expect(u.b).toBeNaN();
        expect(earth.eop(bad), `eop(t) ${at}`).toEqual({ dut1: 0, xp: 0, yp: 0, quality: 'none' });
      }
    });
  }

  it('padPosition gives NaN in every coordinate for a non-finite latitude, longitude or altitude', () => {
    const site = { latitude: 28.562, longitude: -80.577, altitude: 3 };
    expect(numbers(padPosition(site)).every((v) => Number.isFinite(v))).toBe(true);
    for (const bad of BAD) {
      for (const k of ['latitude', 'longitude', 'altitude'] as const) {
        const p = padPosition({ ...site, [k]: bad });
        expect(numbers(p)).toHaveLength(3);
        expect(allNaN(p), `${k} ${bad}`).toBe(true);
      }
    }
  });

  it('the Sun of date and the LTAN functions give NaN for any non-finite argument, and do not throw', () => {
    const cheap = sunTrack(tableEop);
    for (const ok of [sunOfDate(UTC, EOP), raanForLtan(10.5, UTC, EOP), ltanOfRaan(1, UTC, EOP), cheap(UTC)]) {
      expect(numbers(ok).every((v) => Number.isFinite(v))).toBe(true);
    }
    for (const bad of BAD) {
      const utcs = [{ ...UTC, a: bad }, { ...UTC, b: bad }];
      const eops = [{ ...EOP, dut1: bad }, { ...EOP, xp: bad }, { ...EOP, yp: bad }];
      for (const u of utcs) {
        expect(allNaN(sunOfDate(u, EOP)), `sunOfDate utc ${JSON.stringify(u)}`).toBe(true);
        expect(allNaN(raanForLtan(10.5, u, EOP)), `raanForLtan utc ${JSON.stringify(u)}`).toBe(true);
        expect(allNaN(ltanOfRaan(1, u, EOP)), `ltanOfRaan utc ${JSON.stringify(u)}`).toBe(true);
        expect(allNaN(cheap(u)), `sunTrack's function, utc ${JSON.stringify(u)}`).toBe(true);
        expect(numbers(cheap(u))).toHaveLength(3);
      }
      for (const e of eops) {
        expect(allNaN(sunOfDate(UTC, e)), `sunOfDate eop ${JSON.stringify(e)}`).toBe(true);
        expect(allNaN(raanForLtan(10.5, UTC, e)), `raanForLtan eop ${JSON.stringify(e)}`).toBe(true);
        expect(allNaN(ltanOfRaan(1, UTC, e)), `ltanOfRaan eop ${JSON.stringify(e)}`).toBe(true);
      }
      expect(allNaN(raanForLtan(bad, UTC, EOP)), `raanForLtan h ${bad}`).toBe(true);
      expect(allNaN(ltanOfRaan(bad, UTC, EOP)), `ltanOfRaan raan ${bad}`).toBe(true);
    }
  });
});

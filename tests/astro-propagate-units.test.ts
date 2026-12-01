/**
 * W-O's propagator (src/astro/propagate): its constants, its secular rates and its TEME conversion, as
 * docs/development/plan/S20-WO.md, section 7, Task 1 fixes them ("units: …" in "The cases"), written before the
 * module existed.
 *
 * - The app's constants: the radiation pressure is 1361 W/m² over the speed of light (D-41); the Moon's and the
 *   Sun's GM are those of src/physics/lunar/ephemeris.ts bit for bit ("2.ก"); and radiation pressure acts in
 *   proportion to the constant (on `geostationary` level E, within 1 %: S20-WO §5, item 3, measured 0.2 %).
 * - The secular rates: J2's node and perigee rates with the field's GM, radius and J2.
 * - The TEME round trip, at zero orientation and with the reference's Earth orientation.
 *
 * Metres, metres per second, seconds, radians; dates in two parts (UTC).
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONSTANTS, gcrfToTemeState, propagateCowell, secularRates, temeToGcrfState } from '../src/astro/propagate';
import { MU_MOON, MU_SUN } from '../src/physics/lunar/ephemeris';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { framesAt, matT, matVec, type State } from '../src/astro/base/frames';
import type { Jd2 } from '../src/astro/base/time';
import lifetimes from './fixtures/astro/propagate/lifetimes.json';
import {
  REFERENCE_CONSTANTS, bodyOf, dist, levelForces, orbit, referenceEop, stateOf, statesOf, timesOf, vec,
  type Constants, type CowellRun, type EopAt, type Level,
} from './fixtures/astro/propagate/pf16-cases';

const C_LIGHT = 299792458;

describe('W-O propagator, constants and conversions (S20-WO §7, Task 1)', () => {
  it('units: the constants of the app', { timeout: 600_000 }, () => {
    const d: Constants = DEFAULT_CONSTANTS;
    expect(d.radiationPressure).toBe(1361 / C_LIGHT);
    expect(d.gmMoon).toBe(MU_MOON);
    expect(d.gmSun).toBe(MU_SUN);
    expect(d.referenceDistance).toBe(149597870700);
    expect(d.sunRadius).toBe(695700000);

    // on geostationary, every other constant the reference's: the radiation term scales with the pressure
    const o = orbit('geostationary');
    const s0 = stateOf(statesOf(o, 'D')[0]);
    const end = (level: Level, constants: Constants) => {
      const r: CowellRun = propagateCowell(s0.r, s0.v, o.epoch.utcJd, {
        forces: levelForces(o, level), body: bodyOf(o), constants, eop: referenceEop, times: timesOf(o),
      });
      return r.states[r.states.length - 1].r;
    };
    const P_REF = 4.56e-6;
    expect(REFERENCE_CONSTANTS.radiationPressure).toBe(P_REF);
    const e0 = end('E', REFERENCE_CONSTANTS);
    const e1 = end('E', { ...REFERENCE_CONSTANTS, radiationPressure: 1361 / C_LIGHT });
    const d0 = end('D', REFERENCE_CONSTANTS);
    const product = (1 - (1361 / C_LIGHT) / P_REF) * dist(e0, d0);
    const moved = dist(e1, e0);
    console.log(`geostationary E: 1361/c against 4.56e-6 moves the end by ${moved.toFixed(4)} m; (1 - ratio) x |E - D| = ${product.toFixed(4)} m (|E - D| ${dist(e0, d0).toFixed(3)} m): ${(moved / product - 1).toExponential(3)} relative`);
    expect(Math.abs(moved - product)).toBeLessThanOrEqual(0.01 * product);
  });

  it('units: the secular rates', () => {
    const GM = EGM2008_20.gm, R = EGM2008_20.radius, J2 = -EGM2008_20.c[3] * Math.sqrt(5);
    const ids = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12', 'M13', 'M14', 'M15', 'M16', 'M18'];
    const cases = (lifetimes as unknown as { cases: { id: string; request: { r0: number[]; v0: number[] } }[] }).cases;
    expect(ids).toHaveLength(17);
    for (const id of ids) {
      const c = cases.find((x) => x.id === id);
      if (!c) throw new Error(`no case ${id}`);
      const r = vec(c.request.r0[0], c.request.r0[1], c.request.r0[2]), v = vec(c.request.v0[0], c.request.v0[1], c.request.v0[2]);
      // the epoch elements, with the field's GM (local arithmetic, not the module's)
      const rn = Math.hypot(r.x, r.y, r.z), v2 = v.x * v.x + v.y * v.y + v.z * v.z, rv = r.x * v.x + r.y * v.y + r.z * v.z;
      const a = 1 / (2 / rn - v2 / GM);
      const ev = [r.x, r.y, r.z].map((x, k) => ((v2 - GM / rn) * x - rv * [v.x, v.y, v.z][k]) / GM);
      const e = Math.hypot(ev[0], ev[1], ev[2]);
      const h = vec(r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x);
      const i = Math.acos(h.z / Math.hypot(h.x, h.y, h.z));
      // S20-WO §7, "The secular rates"
      const n = Math.sqrt(GM / a ** 3), p = a * (1 - e * e), k = 1.5 * J2 * (R / p) ** 2 * n;
      const want = { node: -k * Math.cos(i), perigee: k * (2 - 2.5 * Math.sin(i) ** 2) };
      const got: { node: number; perigee: number } = secularRates(a, e, i);
      expect(Math.abs(got.node / want.node - 1), `${id} node`).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(got.perigee / want.perigee - 1), `${id} perigee`).toBeLessThanOrEqual(1e-12);
    }
  });

  it('units: the TEME round trip', () => {
    const zero: EopAt = () => ({ dut1: 0, xp: 0, yp: 0 });
    const newYear: Jd2 = { a: Date.UTC(2026, 0, 1) / 86400000 + 2440587.5, b: 0 };
    expect(newYear.a).toBe(2461041.5);
    const stationEpoch = orbit('station').epoch.utcJd;
    const s3 = 1 / Math.sqrt(3), s2 = 1 / Math.sqrt(2);
    // position directions, each with a direction at right angles to it for the velocity
    const directions: [[number, number, number], [number, number, number]][] = [
      [[1, 0, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 0]], [[s3, s3, s3], [s2, -s2, 0]],
    ];
    let n = 0;
    for (const [utc, eop, what] of [[newYear, zero, '2026-01-01, zero orientation'], [stationEpoch, referenceEop, "station's epoch, the reference's orientation"]] as [Jd2, EopAt, string][]) {
      const M = matT(framesAt(utc, eop(utc)).gcrfToTeme);   // TEME -> GCRF
      for (const radius of [7000e3, 42000e3]) for (const speed of [7500, 3100]) for (const [u, w] of directions) {
        const s: State = { r: vec(radius * u[0], radius * u[1], radius * u[2]), v: vec(speed * w[0], speed * w[1], speed * w[2]) };
        const g: State = temeToGcrfState(s, utc, eop);
        const back: State = gcrfToTemeState(g, utc, eop);
        const label = `${what}: ${radius / 1e3} km, ${speed} m/s, along (${u.map((x) => x.toFixed(3)).join(', ')})`;
        // the interface's definition: the state turned by framesAt(utc, eop(utc)).gcrfToTeme's transpose
        expect(dist(g.r, matVec(M, s.r)), `${label}: TEME to GCRF, position`).toBeLessThanOrEqual(1e-6);
        expect(dist(g.v, matVec(M, s.v)), `${label}: TEME to GCRF, velocity`).toBeLessThanOrEqual(1e-9);
        expect(dist(back.r, s.r), `${label}: round trip, position`).toBeLessThanOrEqual(1e-6);
        expect(dist(back.v, s.v), `${label}: round trip, velocity`).toBeLessThanOrEqual(1e-9);
        n++;
      }
    }
    expect(n).toBe(24);
  });
});

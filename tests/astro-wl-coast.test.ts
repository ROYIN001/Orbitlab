/**
 * The flight's coast (plan S20-WL, Task 1; group (c): src/physics/rigid/orbit-prediction.ts on the flight's field):
 *   - `astro-wl: the coast integration`: `propagateCoast` with a FlightEarth at zero orientation, no drag, from the
 *     state stored in coast.json (ariane64/gto/50's coast start at the base commit, coast-start.json, t0 = 792.31 s, with
 *     its jd0) over 6,050 s (605 steps of 10 s), at stepS 10 s within 0.025 m and 3.2e-5 m/s of SciPy DOP853 on the same
 *     field (make_coast.py: PF-13's Python field, EGM2008 to 20 turned by ERFA gmst82, at refs 4b's tolerances), and the
 *     position error's ratio 15 to 17 when stepS halves from 10 s to 5 s (pre-check B section 2: 12.24 mm, 1.59e-5 m/s,
 *     16.21; the halving to 2.5 s meets the reference's own 1.3e-5 m and is not asserted);
 *   - `astro-wl: the gates' measure`: `physicalApsides(earth, s, t0)` from that state finds the lowest and highest
 *     radius of the DOP853 trajectory over one osculating period (6,451.37 s) within 7e-3 m each, and `physicalApsides`
 *     and `nextApsis` the times of its apsides within 1e-5 s, the default `timeToleranceS` (pre-check B section 3:
 *     3.27 mm and 0.19 mm, 3.1e-6 and 1.2e-6 s). The times are read from the initial state, as PhysicalApsides' and
 *     J2Apsis' fields are today (the interface keeps the types);
 *   - `astro-wl: non-finite input`, for `propagateCoast`: it keeps propagateJ2Coast's behaviour, a RangeError for a
 *     non-finite duration (and, as today, for a non-finite state or step); a non-finite date t0 never gives a finite state.
 * It fails today: the functions take no `earth` (today's propagateJ2Coast flies J2). The deliberate breaks: a 20 s
 * step (the coast integration); the field's degree cut to 2 (the gates' measure).
 */
import { describe, expect, it } from 'vitest';
import { nextApsis, physicalApsides, propagateCoast } from '../src/physics/rigid/orbit-prediction';
import { flightEarth, TABLE_DATA, type EarthData, type FlightEarth } from '../src/physics/flight-earth';
import { R_EARTH } from '../src/physics/constants';
import { v3, type Vec3 } from '../src/physics/vec3';
import type { PointState } from '../src/physics/integrator';
import COAST from './fixtures/astro/wl/coast.json';

/** The table left out: zero Earth orientation (UT1 = UTC, no pole), the fixture's field. The air is not flown. */
const ZERO: EarthData = { ...TABLE_DATA, eop: null, record: { eopAsOf: null, eopLastDay: null, activityLastMeasured: null, spaceWeatherAsOf: null } };
const earth: FlightEarth = flightEarth(COAST.jd0, ZERO);
const T0 = COAST.t0;
const start = (): PointState => ({ r: v3(COAST.r0[0], COAST.r0[1], COAST.r0[2]), v: v3(COAST.v0[0], COAST.v0[1], COAST.v0[2]) });
const dist = (a: Vec3, b: number[]) => Math.hypot(a.x - b[0], a.y - b[1], a.z - b[2]);

describe('astro-wl: the coast integration', () => {
  it('the fixture is the one the case names', () => {
    expect([COAST.jd0, COAST.coast.duration, COAST.tolerances]).toEqual([2461299, 6050, { rtol: 1e-13, atolR: 1e-7, atolV: 1e-10 }]);
    expect(T0).toBeCloseTo(792.31, 2);
    expect(earth.eop(T0)).toEqual({ dut1: 0, xp: 0, yp: 0, quality: 'none' });
  });

  it('flies 6,050 s at stepS 10 s within 0.025 m and 3.2e-5 m/s of DOP853, and halving the step cuts the error 15 to 17 times', () => {
    const end = (stepS?: number) => {
      const s = propagateCoast(earth, start(), T0, COAST.coast.duration, stepS === undefined ? {} : { stepS });
      expect(s, `stepS ${stepS}`).not.toBeNull();
      return s!;
    };
    const at10 = end(10), at5 = end(5);
    const err10 = dist(at10.r, COAST.coast.r), err5 = dist(at5.r, COAST.coast.r);
    expect(err10).toBeLessThanOrEqual(0.025);
    expect(dist(at10.v, COAST.coast.v)).toBeLessThanOrEqual(3.2e-5);
    expect(err10 / err5).toBeGreaterThanOrEqual(15);
    expect(err10 / err5).toBeLessThanOrEqual(17);
    // the default step is 10 s
    expect(end()).toEqual(at10);
    // the reference's own uncertainty is far under the bound
    expect(COAST.coast.uncertainty.r).toBeLessThan(1e-3);
  });
});

describe('astro-wl: the gates\' measure', () => {
  const A = COAST.apsides;
  it('physicalApsides finds the lowest and highest radius of one revolution within 7e-3 m, and their times within 1e-5 s', () => {
    expect(A.period).toBeCloseTo(6451.37, 2);
    const p = physicalApsides(earth, start(), T0);
    expect(p).not.toBeNull();
    expect(Math.abs(p!.periapsisAlt + R_EARTH - A.lowest.radius)).toBeLessThanOrEqual(7e-3);
    expect(Math.abs(p!.apoapsisAlt + R_EARTH - A.highest.radius)).toBeLessThanOrEqual(7e-3);
    expect(Math.abs(p!.periapsisTimeS - A.lowest.time)).toBeLessThanOrEqual(1e-5);
    expect(Math.abs(p!.apoapsisTimeS - A.highest.time)).toBeLessThanOrEqual(1e-5);
  });

  it('nextApsis finds the times of both apsides within 1e-5 s', () => {
    for (const [kind, want] of [['periapsis', A.lowest], ['apoapsis', A.highest]] as const) {
      const a = nextApsis(earth, start(), T0, kind);
      expect(a, kind).not.toBeNull();
      expect(a!.kind).toBe(kind);
      expect(Math.abs(a!.timeS - want.time), kind).toBeLessThanOrEqual(1e-5);
    }
  });
});

describe('astro-wl: non-finite input, for propagateCoast', () => {
  const BAD = [NaN, Infinity, -Infinity];
  it('keeps propagateJ2Coast\'s RangeError for a non-finite duration, state or step, and never gives a finite state for a non-finite date', () => {
    expect(propagateCoast(earth, start(), T0, 60)).not.toBeNull();
    for (const bad of BAD) {
      expect(() => propagateCoast(earth, start(), T0, bad), `duration ${bad}`).toThrow(RangeError);
      expect(() => propagateCoast(earth, start(), T0, 60, { stepS: bad }), `stepS ${bad}`).toThrow(RangeError);
      for (const part of ['r', 'v'] as const) {
        for (const k of ['x', 'y', 'z'] as const) {
          const s = start();
          s[part] = { ...s[part], [k]: bad };
          expect(() => propagateCoast(earth, s, T0, 60), `${part}.${k} ${bad}`).toThrow(RangeError);
        }
      }
      let out: PointState | null = null, threw = false;
      try { out = propagateCoast(earth, start(), bad, 60); } catch (e) { threw = e instanceof RangeError; if (!threw) throw e; }
      const finite = out !== null && [out.r.x, out.r.y, out.r.z, out.v.x, out.v.y, out.v.z].every(Number.isFinite);
      expect(finite, `t0 ${bad}: ${JSON.stringify(out)}`).toBe(false);
    }
  });
});

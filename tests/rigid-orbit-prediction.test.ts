/**
 * The coast forecasts of src/physics/rigid/orbit-prediction.ts, on the flight's field since plan S20-WL's group (c):
 * `propagateJ2Coast`, `nextJ2Apsis`, `physicalApsides`, `shootJ2Altitude` and `shootJ2ApsisVelocity` became
 * `propagateCoast`, `nextApsis`, `physicalApsides`, `shootAltitude` and `shootApsisVelocity`, each taking the flight's
 * Earth and the state's flight time first. Rewritten in (c)'s check commit on those calls alone: the states here have no
 * date of their own and are flown at the fleet's lift-off (the interface), the Falcon cut-off at its own flight time.
 * J2 supplies initial conditions and an archived checkpoint. Check today's field against finer steps here
 * and against the independent integration in tests/astro-wl-coast.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { propagateCoast, nextApsis, physicalApsides, shootApsisVelocity, shootAltitude } from '../src/physics/rigid/orbit-prediction';
import { gravityJ2 } from './fixtures/astro/wl/legacy/gravity';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { J2_EARTH, MU_EARTH, R_EARTH } from '../src/physics/constants';
import { norm, scale, sub, v3 } from '../src/physics/vec3';
import { elementsFromState, julianDate, propagateKepler, timeToApoapsis } from '../src/physics/orbital';

const EARTH = flightEarth(julianDate(new Date(Date.UTC(2026, 8, 15, 12, 0, 0))), FLIGHT_DATA);

// The archived checkpoint was flown under J2 alone. Keep the fixture local to this file.
const ARCHIVED = Object.create(EARTH) as typeof EARTH;
ARCHIVED.gravity = (_t, r) => gravityJ2(r);

// Accepted physical SECO snapshot from the bounded Falcon probe, 2026-09-19.
// The full logged coast and reproducible script live outside the product in
// audit-2026-09-19/sixdof-falcon-j2-coast.{json,mjs}.
const cutoff = {
  r: { x: -1911760.9277536185, y: 5531958.611252583, z: 3002423.2014054745 },
  v: { x: -7529.928274189406, y: -1983.8878754978946, z: -1141.0086645731217 },
};
/** The cut-off's flight time, s (the checkpoint below is 3180.008… s). */
const T_CUT = 476.0780467593383;
const potentialEquator = (r: number) => -MU_EARTH / r * (1 + 0.5 * J2_EARTH * (R_EARTH / r) ** 2);

describe('Flight-field coast prediction for finite-attitude orbital planning', () => {
  it('converges on an equatorial coast and leaves inputs unchanged', () => {
    const r = R_EARTH + 500e3;
    const speed = Math.sqrt(MU_EARTH / r * (1 + 1.5 * J2_EARTH * (R_EARTH / r) ** 2));
    const initial = { r: v3(r, 0, 0), v: v3(0, speed, 0) };
    const saved = structuredClone(initial);
    const duration = 3000;
    const expected = propagateCoast(EARTH, initial, 0, duration, { stepS: 0.25 })!;
    const forecast = propagateCoast(EARTH, initial, 0, duration)!;
    expect(norm(sub(forecast.r, expected.r))).toBeLessThan(0.03);
    expect(norm(sub(forecast.v, expected.v))).toBeLessThan(0.00004);
    expect(initial).toEqual(saved);
    expect(propagateCoast(EARTH, initial, 0, 0)).toEqual(initial);
    expect(propagateCoast(EARTH, initial, 0, 0)?.r).not.toBe(initial.r);
  });

  it('finds the physical apex absent from the frozen osculating conic and converges under 40-fold refinement', () => {
    const element = elementsFromState(cutoff.r, cutoff.v);
    const conicAt = propagateKepler(cutoff.r, cutoff.v, timeToApoapsis(element));
    const apex = nextApsis(EARTH, cutoff, T_CUT, 'apoapsis')!;
    const fine = nextApsis(EARTH, cutoff, T_CUT, 'apoapsis', { stepS: 0.25 })!;
    expect(apex.radiusM - R_EARTH).toBeCloseTo(488212.615, 2);
    const archived = nextApsis(ARCHIVED, cutoff, T_CUT, 'apoapsis')!;
    expect(archived.radiusM - R_EARTH).toBeGreaterThan(488000);
    expect(archived.radiusM - R_EARTH).toBeLessThan(488040);
    expect(norm(conicAt.r) - archived.radiusM).toBeGreaterThan(10e3);
    expect(norm(conicAt.r) - apex.radiusM).toBeCloseTo(9957.017, 2);
    expect(Math.abs(apex.radiusM - fine.radiusM)).toBeLessThan(0.02);
    expect(Math.abs(apex.timeS - fine.timeS)).toBeLessThan(0.001);
    expect(Math.abs(apex.radialSpeedMS)).toBeLessThan(0.00001);
    const before = propagateCoast(EARTH, cutoff, T_CUT, apex.timeS - 10)!;
    const after = propagateCoast(EARTH, cutoff, T_CUT, apex.timeS + 10)!;
    expect(norm(before.r)).toBeLessThan(apex.radiusM);
    expect(norm(after.r)).toBeLessThan(apex.radiusM);
  });

  it('shoots an apex with a stable velocity under refinement', () => {
    const peri = R_EARTH + 200e3, apo = R_EARTH + 500e3;
    const seedSpeed = Math.sqrt(2 * (potentialEquator(apo) - potentialEquator(peri)) / (1 - (peri / apo) ** 2));
    const initial = { r: v3(peri, 0, 0), v: v3(0, seedSpeed - 20, 0) };
    const shoot = (stepS: number) => shootApsisVelocity(EARTH, initial, 0, v3(0, 1, 0), apo, 'apoapsis', {
      minSpeedMS: seedSpeed - 25, maxSpeedMS: seedSpeed + 25, radiusToleranceM: 0.05, stepS,
    })!;
    const shot = shoot(10);
    expect(shot).not.toBeNull();
    expect(Math.abs(shot.speedMS - shoot(1).speedMS)).toBeLessThan(0.00003);
    expect(Math.abs(shot.missM)).toBeLessThanOrEqual(0.05);
    const fine = nextApsis(EARTH, { r: initial.r, v: shot.velocity }, 0, 'apoapsis', { stepS: 0.25 })!;
    expect(Math.abs(fine.radiusM - apo)).toBeLessThan(0.07);
    expect(norm(sub(fine.v, shot.apsis.v))).toBeLessThan(0.001);
    // At apoapsis the equatorial orbit is on the opposite side, so h_z=r×v
    // remains positive although both x and the transverse y velocity are negative.
    expect(fine.v.y).toBeLessThan(0);
  });

  it('checks the archived J2 checkpoint in its own field and refines the same coast on the current field', () => {
    // Same loaded-source probe as the cutoff above; still coasting, before the
    // first thrust tick. The forecast deliberately excludes aero and RCS loads.
    const time = 3180.008046782618 - 476.0780467593383;
    const observed = {
      r: v3(1729004.5284566535, -5840649.753604865, -3168342.9868914364),
      v: v3(7299.10483753357, 1628.94500752685, 961.154192163563),
    };
    const legacy = propagateCoast(ARCHIVED, cutoff, T_CUT, time)!;
    expect(norm(sub(legacy.r, observed.r))).toBeLessThan(5);
    expect(norm(sub(legacy.v, observed.v))).toBeLessThan(0.01);
    const forecast = propagateCoast(EARTH, cutoff, T_CUT, time)!;
    const fine = propagateCoast(EARTH, cutoff, T_CUT, time, { stepS: 0.25 })!;
    expect(norm(sub(forecast.r, fine.r))).toBeLessThan(0.03);
    expect(norm(sub(forecast.v, fine.v))).toBeLessThan(0.00004);
  });

  it('can include an initial apsis explicitly, or find the following one', () => {
    const peri = R_EARTH + 200e3, apo = R_EARTH + 500e3;
    const speed = Math.sqrt(2 * (potentialEquator(apo) - potentialEquator(peri)) / (1 - (peri / apo) ** 2));
    const initial = { r: v3(peri, 0, 0), v: v3(0, speed, 0) };
    expect(nextApsis(EARTH, initial, 0, 'periapsis', { includeInitial: true })?.timeS).toBe(0);
    const next = nextApsis(EARTH, initial, 0, 'periapsis')!;
    expect(next.timeS).toBeGreaterThan(5000);
    const fine = nextApsis(EARTH, initial, 0, 'periapsis', { stepS: 0.25 })!;
    expect(Math.abs(next.radiusM - fine.radiusM)).toBeLessThan(0.03);
    expect(Math.abs(next.radiusM - peri - 56.00482)).toBeLessThan(0.03);
  });

  it('gives the lowest and highest altitude of the next revolution, which the osculating apsides are not', () => {
    // Brute force: every second of one revolution.
    const extremes = (initial: { r: ReturnType<typeof v3>; v: ReturnType<typeof v3> }, t0: number) => {
      const period = elementsFromState(initial.r, initial.v).period;
      let state = initial, low = Infinity, high = -Infinity;
      for (let t = 0; t < period; t++) {
        state = propagateCoast(EARTH, state, t0 + t, 1, { stepS: 1 })!;
        low = Math.min(low, norm(state.r)); high = Math.max(high, norm(state.r));
      }
      return { periapsisAlt: low - R_EARTH, apoapsisAlt: high - R_EARTH };
    };
    // Falcon 9's cut-off: its physical apex is the one `nextApsis` finds.
    const falcon = physicalApsides(EARTH, cutoff, T_CUT)!, falconFine = extremes(cutoff, T_CUT);
    expect(Math.abs(falcon.apoapsisAlt - falconFine.apoapsisAlt)).toBeLessThan(2);
    expect(Math.abs(falcon.periapsisAlt - falconFine.periapsisAlt)).toBeLessThan(2);
    expect(Math.abs(falcon.apoapsisAlt - (nextApsis(EARTH, cutoff, T_CUT, 'apoapsis')!.radiusM - R_EARTH))).toBeLessThan(2);
    // A circle at 500 km and 51.6°, set up from its osculating elements: under
    // J2 it rises and falls by kilometres, and the osculating apsides of the
    // instant are off both extremes.
    const r = R_EARTH + 500e3, speed = Math.sqrt(MU_EARTH / r), inc = 51.6 * Math.PI / 180;
    const circle = { r: v3(r, 0, 0), v: v3(0, speed * Math.cos(inc), speed * Math.sin(inc)) };
    const physical = physicalApsides(EARTH, circle, 0)!, fine = extremes(circle, 0), osculating = elementsFromState(circle.r, circle.v);
    expect(Math.abs(physical.apoapsisAlt - fine.apoapsisAlt)).toBeLessThan(2);
    expect(Math.abs(physical.periapsisAlt - fine.periapsisAlt)).toBeLessThan(2);
    expect(physical.apoapsisAlt - physical.periapsisAlt).toBeGreaterThan(2e3);
    expect(Math.abs(osculating.periapsisAlt - physical.periapsisAlt)).toBeGreaterThan(1e3);
    // Unbound or through the surface: no orbit to judge.
    expect(physicalApsides(EARTH, { r: v3(R_EARTH + 300e3, 0, 0), v: v3(0, 12000, 0) }, 0)).toBeNull();
    expect(physicalApsides(EARTH, { r: v3(R_EARTH + 100e3, 0, 0), v: v3(0, 5000, 0) }, 0)).toBeNull();
  });

  it('reads the apsides of a revolution whose last step is shorter than an apsis is timed to', () => {
    // Electron with 150 kg in the auto-tuner, 2026-12-29: 5.3 µs were left of the revolution after its last full step, the lowest point was the end of them,
    // and refining it threw "Invalid apsis root time tolerance" out of the burn planner, which ended the flight.
    const r = v3(-5208786.061451691, -1384739.6467339993, 4267665.827952373), v = v3(1193.9935475689447, -7460.680294563109, -963.4875391930095), t0 = 3255.003101759153;
    const read = physicalApsides(EARTH, { r, v }, t0, { forecast: true })!;
    expect(read.periapsisTimeS).toBeCloseTo(5677.926637, 5);
    // a hair's breadth beside it, where the last step is long enough to be refined
    const beside = physicalApsides(EARTH, { r, v: scale(v, 1 + 1e-8) }, t0, { forecast: true })!;
    expect(Math.abs(read.periapsisAlt - beside.periapsisAlt)).toBeLessThan(1);
    expect(Math.abs(read.apoapsisAlt - beside.apoapsisAlt)).toBeLessThan(1);
  });

  it('shoots the speed whose next revolution puts its lowest, highest or mean altitude on a target', () => {
    // A 51.6° orbit whose lowest point is 489 km, at its highest point.
    const r = R_EARTH + 500e3, inc = 51.6 * Math.PI / 180;
    const speed = Math.sqrt(MU_EARTH * (2 / r - 2 / (r + R_EARTH + 489e3)));
    const orbit = { r: v3(r, 0, 0), v: v3(0, speed * Math.cos(inc), speed * Math.sin(inc)) };
    const extremes = physicalApsides(EARTH, orbit, 0)!;
    const top = propagateCoast(EARTH, orbit, 0, extremes.apoapsisTimeS)!, tTop = extremes.apoapsisTimeS;
    // The time of the highest point is where the highest point is.
    expect(Math.abs(norm(top.r) - R_EARTH - extremes.apoapsisAlt)).toBeLessThan(1);
    const bracket = { minSpeedMS: norm(top.v) - 30, maxSpeedMS: norm(top.v) + 30 };
    const lowest = shootAltitude(EARTH, top, tTop, top.v, 'lowest', 494e3, bracket)!;
    expect(Math.abs(physicalApsides(EARTH, { r: top.r, v: lowest.velocity }, tTop)!.periapsisAlt - 494e3)).toBeLessThan(1);
    // Raising the lowest point costs speed: prograde and a few m/s.
    expect(lowest.speedMS - norm(top.v)).toBeGreaterThan(0.5);
    expect(lowest.speedMS - norm(top.v)).toBeLessThan(10);
    // The middle of the swing can always be put on a target near the burn
    // point; the lowest point cannot be lifted to the burn point's own height.
    const mean = shootAltitude(EARTH, top, tTop, top.v, 'mean', extremes.apoapsisAlt, bracket)!;
    const after = physicalApsides(EARTH, { r: top.r, v: mean.velocity }, tTop)!;
    expect(Math.abs((after.periapsisAlt + after.apoapsisAlt) / 2 - extremes.apoapsisAlt)).toBeLessThan(1);
    expect(shootAltitude(EARTH, top, tTop, top.v, 'lowest', extremes.apoapsisAlt + 2e3, bracket)).toBeNull();
  });

  it('does not manufacture a solution for a missing root, unbracketed target or surface crossing', () => {
    const escape = { r: v3(R_EARTH + 300e3, 0, 0), v: v3(12000, 0, 0) };
    expect(nextApsis(EARTH, escape, 0, 'apoapsis', { maxTimeS: 1000 })).toBeNull();
    const fall = { r: v3(R_EARTH + 1, 0, 0), v: v3(-100, 0, 0) };
    expect(propagateCoast(EARTH, fall, 0, 1)).toBeNull();
    expect(nextApsis(EARTH, fall, 0, 'periapsis')).toBeNull();
    expect(shootApsisVelocity(EARTH, cutoff, T_CUT, cutoff.v, R_EARTH + 2000e3, 'apoapsis', {
      minSpeedMS: 7869, maxSpeedMS: 7871,
    })).toBeNull();
    // A revolution longer than the forecast budget — Apollo 11's translunar
    // ellipse, 186 × 370 000 km, ten days round — is not forecast (C01): no
    // apsides, and no throw from a burn sequencer that asks.
    const rp = R_EARTH + 186e3, ra = R_EARTH + 370000e3;
    const translunar = { r: v3(rp, 0, 0), v: v3(0, Math.sqrt(MU_EARTH * (2 / rp - 2 / (rp + ra))), 0) };
    expect(physicalApsides(EARTH, translunar, 0)).toBeNull();
    expect(() => propagateCoast(EARTH, cutoff, T_CUT, Infinity)).toThrow(RangeError);
    expect(() => nextApsis(EARTH, cutoff, T_CUT, 'apoapsis', { stepS: 0 })).toThrow(RangeError);
  });
});

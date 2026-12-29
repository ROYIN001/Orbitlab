/** Gravity-consistent coast forecasts: the one coast of the flight (plan S20-WL, group (c)), its forecasts and its
 * gates. These are advisory states, never replacements for the integrated vehicle, except where a flight flies its
 * coast on `propagateCoast` itself (the point mass above the air, the six-DOF's held coast). Cowell propagation
 * integrates Cartesian r/v in the flight's field (`earth.gravity`: EGM2008 to degree and order 20, turned by the
 * flight's own Earth at each evaluation's own time, t0 plus the time into the coast). No thrust or RCS translation is
 * assumed during the forecast interval; `propagateCoast` flies drag where its caller gives it (`J2CoastOptions.drag`:
 * the drag of `sim/forces.ts` in the flight's air, `earth.density`, plan S20-WL group (d)), and the apsis, gate and
 * shooting functions fly none (forecasts).
 * Cache at burn/replan boundaries: this is not a per-controller-tick function.
 * Osculating conic elements describe one instant, not a future trajectory in the field:
 * https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/oscelt_c.html
 */
import { flightMath as Math } from '../../astro/base/flight-math';
import { MU_EARTH, R_EARTH } from '../constants';
import type { FlightEarth } from '../flight-earth';
import { rk4Step, type PointState } from '../integrator';
import { heldDensity, pointMassAcceleration } from '../sim/forces';
import { dot, norm, norm2, normalize, scale, v3, type Vec3 } from '../vec3';

export type ApsisKind = 'apoapsis' | 'periapsis';
export interface J2CoastOptions {
  /** Maximum RK4 step. Default 10 s (30 s with `forecast`); use finer steps for convergence checks. */
  stepS?: number;
  /**
   * A forecast made for a decision (W-L, Task 3, "Then", item 2, K2's S30 and Sa): the step is 30 s when no `stepS`
   * is given (the given one otherwise), lengthened at each step's start by max(1, (|r| / (R + 200 km))^1.5), at most
   * 600 s; an apsis is refined about its sample at the step that sample was taken with. Absent or false, as before:
   * the flown coasts, which never ask it, keep their steps.
   */
  forecast?: boolean;
  /**
   * `propagateCoast` only (the apsis, gate and shooting functions fly no drag): absent or null, the field alone; given,
   * the drag of `sim/forces.ts` at `earth.density` on `mass` kg through `area` m², `cd` undefined meaning
   * `dragCoefficient(mach)` as `stepOrbit` flies it, else the tumbling body's, and the Monte Carlo `densityFactor` of
   * the flight that owns the coast, where it has one.
   */
  drag?: { area: number; mass: number; cd?: number; densityFactor?: number;
    /**
     * the air held over each step (K2's Va1 and Da1): its density asked once, at the step's start, and taken by each
     * stage at or above 86 km (`heldDensity`, `sim/forces.ts`); absent or false, each stage asks its own
     */
    holdAir?: boolean; } | null;
}
export interface J2ApsisOptions extends J2CoastOptions {
  /** Finite search horizon. Default 1.5 osculating periods, capped at 2 days. */
  maxTimeS?: number;
  /** Normally skip an apsis at t=0 and find the next one. */
  includeInitial?: boolean;
  timeToleranceS?: number;
}
export interface J2Apsis extends PointState {
  kind: ApsisKind;
  timeS: number;
  radiusM: number;
  radialSpeedMS: number;
}

const MAX_DURATION = 172800;
const MAX_STEPS = 500000;
/** How closely an apsis is timed when the caller does not say, s. */
const APSIS_TIME_TOLERANCE_S = 1e-5;
const finiteVector = (v: Vec3) => [v.x, v.y, v.z].every(Number.isFinite);
const copy = (state: PointState): PointState => ({ r: { ...state.r }, v: { ...state.v } });
const radialSpeed = (state: PointState) => dot(state.r, state.v) / norm(state.r);
/** One RK4 step of `dt` from the flight time `t` in the flight's field, each stage at its own time. */
const step = (earth: FlightEarth, t: number, state: PointState, dt: number) => rk4Step(t, state, dt, (time, r) => earth.gravity(time, r));
/** The sphere of the ellipsoid's equatorial radius, squared: no point of the WGS-84 ellipsoid lies beyond it. */
const EQUATORIAL_RADIUS2 = R_EARTH * R_EARTH;
/**
 * Above the ground: the height above the WGS-84 ellipsoid at the flight time `t` (`earth.height`), asked only of a
 * point within the sphere of the equatorial radius; a point beyond that sphere is above the ellipsoid (W-L, Task 3,
 * "Then", item 2, K2's G: the answer the same, the geodetic conversion spared).
 */
const aboveGround = (earth: FlightEarth, t: number, r: Vec3) => norm2(r) > EQUATORIAL_RADIUS2 || earth.height(t, r) > 0;

/** A forecast's step when none is given, s (K2's S30). */
const FORECAST_STEP_S = 30;
/** A forecast's longest step, s (K2's Sa). */
const FORECAST_MAX_STEP_S = 600;
/** The radius at which a forecast's step starts to lengthen, m (K2's Sa). */
const FORECAST_RADIUS = R_EARTH + 200e3;

/** How a call steps: its step `dt` (the given or default one), and whether each step is lengthened from where it starts. */
interface Stepping { dt: number; lengthened: boolean }
/** The step that starts at `r`: `dt`, or with the forecast rule dt · max(1, (|r| / (R + 200 km))^1.5), at most 600 s. */
const stepFrom = (stepping: Stepping, r: Vec3) => stepping.lengthened
  ? Math.min(FORECAST_MAX_STEP_S, stepping.dt * Math.max(1, Math.pow(norm(r) / FORECAST_RADIUS, 1.5))) : stepping.dt;

function checkedState(earth: FlightEarth, state: PointState, t0: number): void {
  if (!finiteVector(state.r) || !finiteVector(state.v) || !aboveGround(earth, t0, state.r)) throw new RangeError('Coast forecast requires a finite state above the surface');
}

function checkedStep(earth: FlightEarth, state: PointState, t0: number, options: J2CoastOptions): Stepping {
  checkedState(earth, state, t0);
  const dt = options.stepS ?? (options.forecast ? FORECAST_STEP_S : 10);
  if (!Number.isFinite(dt) || !(dt > 0) || dt > 60) throw new RangeError('Coast forecast step must be in (0, 60] seconds');
  return { dt, lengthened: options.forecast === true };
}

function checkedDuration(duration: number, dt: number): void {
  if (!Number.isFinite(duration) || duration < 0 || duration > MAX_DURATION || Math.ceil(duration / dt) > MAX_STEPS) {
    throw new RangeError('Coast forecast exceeds its finite duration/step budget');
  }
}

/**
 * The coast from `initial` at the flight time `t0` over `durationS` seconds, in the flight's field (and its air, where
 * `options.drag` gives the body): full steps of `stepS`, then one shorter last step. A null result means the ballistic path meets the ground (the WGS-84 ellipsoid).
 */
export function propagateCoast(earth: FlightEarth, initial: PointState, t0: number, durationS: number, options: J2CoastOptions = {}): PointState | null {
  const stepping = checkedStep(earth, initial, t0, options);
  checkedDuration(durationS, stepping.dt);
  const drag = options.drag;
  // the drag of the point mass's own closure with no thrust and a constant mass (its t0 then plays no part); with the
  // air held, a closure per step, holding the density at the step's start
  const field = drag && !drag.holdAir ? pointMassAcceleration(earth, 0, v3(), drag.mass, 0, t0, drag.area, drag.cd, drag.densityFactor) : null;
  const heldField = (t: number, r: Vec3) => pointMassAcceleration(earth, 0, v3(), drag!.mass, 0, t0, drag!.area, drag!.cd, drag!.densityFactor,
    heldDensity(earth, t, r));
  let state = copy(initial);
  for (let time = 0; time < durationS;) {
    const h = Math.min(stepFrom(stepping, state.r), durationS - time);
    state = field ? rk4Step(t0 + time, state, h, field)
      : drag?.holdAir ? rk4Step(t0 + time, state, h, heldField(t0 + time, state.r)) : step(earth, t0 + time, state, h);
    time += h;
    if (!aboveGround(earth, t0 + time, state.r)) return null;
  }
  return state;
}

/** Locate a physical radius extremum using r·v/|r|, rather than a Kepler
 * anomaly. Refine the crossing by reintegrating from its bracketing state;
 * interpolation of osculating apsides would retain the original mismatch.
 * Returns null when no requested apsis occurs before impact/search horizon.
 */
export function nextApsis(earth: FlightEarth, initial: PointState, t0: number, kind: ApsisKind, options: J2ApsisOptions = {}): J2Apsis | null {
  return apsisSearch(earth, initial, t0, kind, options, checkedStep(earth, initial, t0, options));
}

/** `nextApsis` stepping as `stepping` says (the forecast's refinement of an apsis gives its sample's step, as it is). */
function apsisSearch(earth: FlightEarth, initial: PointState, t0: number, kind: ApsisKind, options: J2ApsisOptions, stepping: Stepping): J2Apsis | null {
  const dt = stepping.dt;
  const energy = dot(initial.v, initial.v) / 2 - MU_EARTH / norm(initial.r);
  const semimajor = energy < 0 ? -MU_EARTH / (2 * energy) : Infinity;
  const period = Number.isFinite(semimajor) ? 2 * Math.PI * Math.sqrt(Math.pow(semimajor, 3) / MU_EARTH) : 28800;
  const duration = options.maxTimeS ?? Math.min(MAX_DURATION, 1.5 * period);
  checkedDuration(duration, dt);
  const tolerance = options.timeToleranceS ?? APSIS_TIME_TOLERANCE_S;
  if (!Number.isFinite(tolerance) || !(tolerance > 0) || tolerance > dt) throw new RangeError('Invalid apsis root time tolerance');
  const sign = kind === 'apoapsis' ? 1 : -1;
  const result = (state: PointState, timeS: number): J2Apsis => ({ ...state, kind, timeS, radiusM: norm(state.r), radialSpeedMS: radialSpeed(state) });
  let state = copy(initial), radial = radialSpeed(state);
  const radialAcceleration = (dot(state.v, state.v) + dot(state.r, earth.gravity(t0, state.r)) - radial ** 2) / norm(state.r);
  if (options.includeInitial && Math.abs(radial) < 1e-7 && sign * radialAcceleration < -1e-9) return result(state, 0);
  // A circular orbit with numerical radial noise must not create a fake apsis.
  let armed = sign * radial > 1e-7;
  for (let time = 0; time < duration;) {
    const h = Math.min(stepFrom(stepping, state.r), duration - time), after = step(earth, t0 + time, state, h);
    if (!aboveGround(earth, t0 + time + h, after.r)) return null;
    const afterRadial = radialSpeed(after);
    if (armed && sign * radial > 0 && sign * afterRadial <= 0) {
      let low = 0, high = h;
      while (high - low > tolerance) {
        const mid = (low + high) / 2;
        if (sign * radialSpeed(step(earth, t0 + time, state, mid)) > 0) low = mid;
        else high = mid;
      }
      const offset = (low + high) / 2;
      return result(step(earth, t0 + time, state, offset), time + offset);
    }
    if (sign * afterRadial > 1e-7) armed = true;
    state = after; radial = afterRadial; time += h;
  }
  return null;
}

export interface PhysicalApsides {
  periapsisAlt: number;
  apoapsisAlt: number;
  /** from the initial state to the lowest and to the highest point, s */
  periapsisTimeS: number;
  apoapsisTimeS: number;
}

/**
 * The lowest and highest altitude of the next revolution in the flight's field from the flight time `t0`, m: the
 * apsides an orbit is judged on, in both flight models (M-LAUNCH-031, "11 ก"). The osculating ellipse of one instant
 * swings several kilometres around them in low orbit — a 500 km circle reads
 * anywhere from 501 to 515 km of apoapsis round one revolution — so a mission
 * judged on it passes or fails by where on the orbit its last burn ended.
 * Sampled at the forecast step and refined to the apsis on either side of each
 * extreme sample. Null when the path is unbound, reaches the surface, or
 * takes longer than the forecast budget to go round.
 */
export function physicalApsides(earth: FlightEarth, initial: PointState, t0: number, options: J2CoastOptions = {}): PhysicalApsides | null {
  const stepping = checkedStep(earth, initial, t0, options), dt = stepping.dt;
  const energy = dot(initial.v, initial.v) / 2 - MU_EARTH / norm(initial.r);
  if (!(energy < 0)) return null;
  const period = 2 * Math.PI * Math.sqrt(Math.pow(-MU_EARTH / (2 * energy), 3) / MU_EARTH);
  // A revolution longer than the forecast budget (Apollo 11's translunar
  // ellipse, ten days) is not sampled: the caller keeps the osculating
  // apsides, which the field barely moves that far out.
  if (period > MAX_DURATION || Math.ceil(period / dt) > MAX_STEPS) return null;
  checkedDuration(period, dt);
  let state = copy(initial);
  // Each extreme sample keeps the state one step before it (the initial
  // state for the starting point itself) and when that was.
  // and the step it was taken with (the starting point's: `dt`)
  let low = { radius: norm(state.r), before: state, beforeTime: 0, time: 0, h: dt }, high = low;
  for (let time = 0; time < period;) {
    const h = Math.min(stepFrom(stepping, state.r), period - time), after = step(earth, t0 + time, state, h), radius = norm(after.r);
    if (!aboveGround(earth, t0 + time + h, after.r)) return null;
    if (radius < low.radius) low = { radius, before: state, beforeTime: time, time: time + h, h };
    if (radius > high.radius) high = { radius, before: state, beforeTime: time, time: time + h, h };
    state = after; time += h;
  }
  const refined = (sample: typeof low, kind: ApsisKind) => {
    // the revolution's last step is what the others leave of it, and can be shorter than an apsis is timed to: there is nothing to refine
    if (sample.h < APSIS_TIME_TOLERANCE_S) return sample;
    // a forecast refines about the sample at the step that sample was taken with, as it is (up to 600 s)
    const found = stepping.lengthened
      ? (checkedState(earth, sample.before, t0 + sample.beforeTime),
        apsisSearch(earth, sample.before, t0 + sample.beforeTime, kind, { maxTimeS: 2 * sample.h, includeInitial: true }, { dt: sample.h, lengthened: false }))
      : nextApsis(earth, sample.before, t0 + sample.beforeTime, kind, { stepS: dt, maxTimeS: 2 * dt, includeInitial: true });
    const better = found && (kind === 'apoapsis' ? found.radiusM > sample.radius : found.radiusM < sample.radius);
    return better ? { radius: found.radiusM, time: sample.beforeTime + found.timeS } : sample;
  };
  const lowest = refined(low, 'periapsis'), highest = refined(high, 'apoapsis');
  return { periapsisAlt: lowest.radius - R_EARTH, apoapsisAlt: highest.radius - R_EARTH,
    periapsisTimeS: lowest.time, apoapsisTimeS: highest.time };
}

/** What a six-DOF correction aims at: the lowest, the highest, or the mean of the two altitudes of the next revolution. */
export type AltitudeMeasure = 'lowest' | 'highest' | 'mean';

/**
 * The speed along `direction` that puts one measure of the next revolution
 * in the flight's field, from the flight time `t0`, at `targetAltM`. Every measure rises with the speed, so the scan
 * brackets the first crossing and bisects it. The mean of the lowest and
 * highest altitude is what a correction to a circular target aims at: a J2
 * orbit through the burn point rises and falls by kilometres whatever the
 * speed (Electron's 600 km sun-synchronous "circle" ran 599.6–616.5 km), so
 * its lowest point cannot be put AT the target from the top of that swing, but
 * its middle always can. Null when no crossing lies in the bracket.
 */
export function shootAltitude(earth: FlightEarth, initial: PointState, t0: number, direction: Vec3, measure: AltitudeMeasure, targetAltM: number,
  options: J2ShootingOptions): { velocity: Vec3; speedMS: number; altitudeM: number } | null {
  checkedStep(earth, initial, t0, options);
  if (!finiteVector(direction) || !(norm(direction) > 0) || !Number.isFinite(targetAltM)
    || !(options.minSpeedMS > 0) || !(options.maxSpeedMS > options.minSpeedMS)) throw new RangeError('Invalid altitude shooting bracket');
  const tolerance = options.radiusToleranceM ?? 0.5;
  const unit = normalize(direction);
  const evaluate = (speedMS: number) => {
    const velocity = scale(unit, speedMS), apsides = physicalApsides(earth, { r: initial.r, v: velocity }, t0, options);
    if (!apsides) return null;
    const altitudeM = measure === 'lowest' ? apsides.periapsisAlt : measure === 'highest' ? apsides.apoapsisAlt
      : (apsides.periapsisAlt + apsides.apoapsisAlt) / 2;
    return { velocity, speedMS, altitudeM, missM: altitudeM - targetAltM };
  };
  let left: ReturnType<typeof evaluate> = null, right: ReturnType<typeof evaluate> = null;
  for (let index = 0; index <= 8; index++) {
    const candidate = evaluate(options.minSpeedMS + (options.maxSpeedMS - options.minSpeedMS) * index / 8);
    if (candidate && Math.abs(candidate.missM) <= tolerance) return candidate;
    if (left && candidate && Math.sign(left.missM) !== Math.sign(candidate.missM)) { right = candidate; break; }
    left = candidate;
  }
  if (!left || !right) return null;
  for (let iteration = 0; iteration < 40; iteration++) {
    const mid = evaluate((left.speedMS + right.speedMS) / 2);
    if (!mid) return null;
    if (Math.abs(mid.missM) <= tolerance) return mid;
    if (Math.sign(mid.missM) === Math.sign(left.missM)) left = mid;
    else right = mid;
  }
  return null;
}

export interface J2ApsisShot {
  /** An advisory desired velocity, not an impulse applied to vehicle state. */
  velocity: Vec3;
  speedMS: number;
  apsis: J2Apsis;
  missM: number;
}
export interface J2ShootingOptions extends J2ApsisOptions {
  minSpeedMS: number;
  maxSpeedMS: number;
  radiusToleranceM?: number;
}

/** Bounded scalar shooting along a caller-supplied inertial direction. Searches
 * for a bracket on the first requested physical apsis, then bisects it. Null
 * means no feasible continuous bracket/converged solution was found; callers
 * must replan or report that limitation, never apply a fabricated velocity.
 * The direction can already include a planned plane change. Finite-duration
 * engine performance and attitude feasibility remain the caller's problem.
 */
export function shootApsisVelocity(earth: FlightEarth, initial: PointState, t0: number, direction: Vec3, targetRadiusM: number,
  kind: ApsisKind, options: J2ShootingOptions): J2ApsisShot | null {
  checkedStep(earth, initial, t0, options);
  if (!finiteVector(direction) || !(norm(direction) > 0) || !Number.isFinite(targetRadiusM) || !(targetRadiusM > R_EARTH)
    || !Number.isFinite(options.minSpeedMS) || !Number.isFinite(options.maxSpeedMS)
    || !(options.minSpeedMS > 0) || !(options.maxSpeedMS > options.minSpeedMS)) throw new RangeError('Invalid apsis shooting bracket');
  const tolerance = options.radiusToleranceM ?? 0.5;
  if (!Number.isFinite(tolerance) || !(tolerance > 0)) throw new RangeError('Invalid apsis shooting radius tolerance');
  const unit = normalize(direction);
  const evaluate = (speedMS: number): J2ApsisShot | null => {
    const velocity = scale(unit, speedMS);
    const apsis = nextApsis(earth, { r: initial.r, v: velocity }, t0, kind, { ...options, includeInitial: false });
    return apsis ? { velocity, speedMS, apsis, missM: apsis.radiusM - targetRadiusM } : null;
  };
  let left: J2ApsisShot | null = null, right: J2ApsisShot | null = null;
  // Invalid/impact samples break continuity; never bracket across them.
  for (let index = 0; index <= 8; index++) {
    const candidate = evaluate(options.minSpeedMS + (options.maxSpeedMS - options.minSpeedMS) * index / 8);
    if (candidate && Math.abs(candidate.missM) <= tolerance) return candidate;
    if (left && candidate && Math.sign(left.missM) !== Math.sign(candidate.missM)) { right = candidate; break; }
    left = candidate;
  }
  if (!left || !right) return null;
  for (let iteration = 0; iteration < 40; iteration++) {
    const mid = evaluate((left.speedMS + right.speedMS) / 2);
    if (!mid) return null;
    if (Math.abs(mid.missM) <= tolerance) return mid;
    if (Math.sign(mid.missM) === Math.sign(left.missM)) left = mid;
    else right = mid;
  }
  return null;
}

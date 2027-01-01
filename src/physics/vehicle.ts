/**
 * Runtime vehicle model: propellant bookkeeping, thrust at altitude,
 * staging state, frontal area and delta-v accounting.
 */
import { flightMath as Math, mathCache } from '../astro/base/flight-math';
import type { VehicleSpec, StageSpec, BoosterGroupSpec, EngineSpec, FinalThrustSpec, SatelliteSpec, RecoveryMode, RecoveryPlan, TargetedRecovery } from '../types';
import { G0, P0 } from './constants';
import { engineThrustAt, nozzleFlow, nozzleModel } from './nozzle';

export { engineThrustAt } from './nozzle';

export interface BoosterState {
  spec: BoosterGroupSpec;
  propellant: number;
  attached: boolean;
  ignited: boolean;
  burnedOut: boolean;
  /** mission time at burnout, for jettison delay */
  burnoutTime: number;
  /** mission time the motor was lit, s (start-up transient) */
  startTime: number;
  /** thrust level (fraction of full) the motor was running at, last step */
  level: number;
  /** level it was running at when it ran dry, the start of its tail-off */
  stopLevel: number;
  /** the integrator its commanded steps and cut-off are issued from, s (`StageState.commandClock`) */
  commandClock: number;
}

export interface StageState {
  index: number;
  spec: StageSpec;
  propellant: number;
  attached: boolean;
  ignited: boolean;
  /** engine commanded off (cutoff) */
  cutoff: boolean;
  /** propellant exhausted */
  burnedOut: boolean;
  /** fraction of engines still running (engine-out failures) */
  engineFraction: number;
  /** G08: the engines the FDIR shut down, by engine index; they are the first of the share `engineFraction` lost */
  shutEngines?: number[];
  /** C01: how many of the stage's `engineEvents` have happened */
  engineEventsDone?: number;
  /** C01: how many of the stage's `jettisons` have happened */
  jettisonsDone?: number;
  boosters: BoosterState[];
  /** mission time of first ignition */
  ignitionTime: number;
  /** mission time the stage was separated */
  sepTime: number;
  /** mission time at cutoff/burnout */
  cutoffTime: number;
  /** number of ignitions performed */
  ignitions: number;
  /** mission time of the latest ignition — or of the burn actually starting to thrust, s */
  startTime: number;
  /** thrust level (fraction of full, all factors) the core was running at, last step */
  level: number;
  /** level at the latest shutdown, the start of its tail-off */
  stopLevel: number;
  /**
   * The integrator a commanded step or cut-off (`StageSpec.cutoffAt`,
   * `BoosterGroupSpec.thrustSteps`) is issued from, s, started at ignition. The
   * R-7 issues them when the apparent velocity reaches the value set for it
   * (Andrienko, Tropova and Chadaev 2013), which a nominal flight reaches at the
   * published times. The model integrates the throttle the guidance holds the
   * engines at, which at full thrust is the mission clock itself, so the
   * published times are flown exactly; held back by an acceleration limit, a
   * stage is cut off later with about the propellant a nominal flight leaves, as
   * the integrator would cut it off, instead of on time with its tanks half full.
   */
  commandClock: number;
  /**
   * Engines lit, by engine index, when not all of them are: Starship's ship
   * lands on its three sea-level Raptors and leaves the vacuum ones cold.
   * Absent, every engine runs.
   */
  litEngines?: readonly number[];
  /**
   * The stage is flying itself back to the surface after a suborbital cut-off
   * (`ShipDescent`): its landing propellant sits in its header tanks and its
   * flaps are working.
   */
  descent?: boolean;
}

/**
 * Engine start-up and shutdown transients.
 *
 * A rocket engine does not go from nothing to full thrust in a step. A
 * pump-fed liquid engine spins its turbopump up and reaches rated chamber
 * pressure in about a second; a solid motor's igniter pressurises the grain in
 * a few tenths. After shutdown, liquid engines tail off as the lines and the
 * pump run down, over a few tenths of a second, and a solid motor's burn-out
 * is the slivers of grain left against the case burning away over a second or
 * two. The propellant for all of it comes out of the tanks, so the mass flow
 * follows the thrust through both transients at the engine's own Isp.
 *
 * Instantaneous thrust switching was the model before this, and it matters
 * most where a large thrust disappears at once — four Soyuz strap-ons burning
 * out together took ~3.3 MN off the stack in one 10 ms step, and the six-DOF
 * attitude loop answered it with a nose dip.
 */
export const LIQUID_STARTUP_S = 1.0;
export const SOLID_STARTUP_S = 0.3;
export const LIQUID_TAILOFF_S = 0.25;
export const SOLID_TAILOFF_S = 1.0;
/** A tail-off is over after this many time constants (e⁻⁵ ≈ 0.7 % of its start). */
export const TAILOFF_SPAN = 5;
/**
 * How long after its ignition a core that burns with strap-ons is throttled back (`StageSpec.throttleWithBoosters`), s.
 * The step starting there applies it: the nanosecond of slack makes the step landed on the instant (`nextKnownChange`)
 * read it as reached whatever the rounding of the sum (plan S20-WL, group (k), V).
 */
export const THROTTLE_WITH_BOOSTERS_AFTER_S = 20;
/** The same for one stage: its own published time, or the general one, s after its ignition. */
const throttledAfter = (spec: StageSpec): number => spec.throttleWithBoostersAfter ?? THROTTLE_WITH_BOOSTERS_AFTER_S;
/** The level `since` s into a ramp of `ramp` s from `from` to `to`; `to` at once without a ramp. */
const ramped = (from: number, to: number, since: number, ramp = 0): number =>
  since >= ramp ? to : since <= 0 ? from : from + (to - from) * since / ramp;
/**
 * The level a core runs at beside its strap-ons once it has been throttled back there (`StageSpec.throttleWithBoosters`): no lower
 * than its engine goes, so 1 on an engine that cannot be throttled, and 1 without the field.
 */
export const coreLevelBeside = (core: StageSpec): number =>
  core.throttleWithBoosters === undefined ? 1 : Math.max(core.throttleWithBoosters, core.engine.solid ? 1 : core.engine.minThrottle ?? 1);
/**
 * The seconds at full thrust that a core burns in the `span` s from `lit` s after its ignition with its strap-ons beside it:
 * fewer than `span` where it is throttled back beside them (`coreLevelBeside`).
 */
export function coreTimeBeside(core: StageSpec, lit: number, span: number): number {
  const low = coreLevelBeside(core);
  if (low === 1) return span;
  // the ramp ends sooner on an engine that does not go as low as it is told
  const ramp = (core.throttleWithBoostersRamp ?? 0) * ((1 - low) / (1 - core.throttleWithBoosters!));
  // the seconds lost by `x` s after the throttle-down begins
  const lost = (x: number): number => (1 - low) * (x <= 0 ? 0 : x < ramp ? x * x / (2 * ramp) : x - ramp / 2);
  return span - lost(lit + span - throttledAfter(core)) + lost(lit - throttledAfter(core));
}
/**
 * The most an engine may run at on `usable` kg, going down to its final thrust stage (`FinalThrustSpec`) before the
 * cut-off; `flow` is its flow at full thrust. It reads the tanks and no clock: down a ramp of `ramp` s the flow goes from
 * full to `level` evenly in time, so what is left to burn on it rises with the square of the level.
 */
function finalLevel(f: FinalThrustSpec | undefined, e: EngineSpec, usable: number, flow: number): number {
  if (!f) return 1;
  const low = lowestFinal(f, e), left = usable / flow - low * finalHold(f, e);
  return left <= 0 ? low : f.ramp > 0 ? Math.min(1, Math.sqrt(low * low + 2 * (1 - low) * left / f.ramp)) : 1;
}
/** The level of the final thrust stage, never under what the engine throttles to. */
const lowestFinal = (f: FinalThrustSpec, e: EngineSpec): number => Math.max(f.level, e.solid ? 1 : e.minThrottle ?? 1);
/** How long the final thrust stage's load lasts at its level, s: its hold, and what the tail-off after it burns. */
const finalHold = (f: FinalThrustSpec, e: EngineSpec): number => engineTailoffS(e) * (1 - Math.exp(-TAILOFF_SPAN)) + f.hold;

/** A stretch of a burn at one level of the engines' thrust: what it burns, and the empty tank let go at its end, kg. */
export interface BurnStretch { level: number; propellant: number; drops: number }

/** A last stage held to a share of its thrust, all the way or from the mission time `from` on (`AscentDesign.throttle`). */
export interface HeldBurn { share: number; from?: number }

/** `stretches` of a burn whose engines, giving `flow` kg/s at full thrust, are held to `share` of it after its first `wait` seconds. */
export function heldFrom(stretches: readonly BurnStretch[], flow: number, wait: number, share: number): BurnStretch[] {
  let left = Math.max(0, wait);
  return stretches.flatMap((s): BurnStretch[] => {
    const full = Math.min(s.propellant, left * flow * s.level), low = Math.min(s.level, share);
    left -= full / (flow * s.level);
    if (full >= s.propellant) return [s];
    return [...(full > 0 ? [{ ...s, propellant: full, drops: 0 }] : []), { level: low, propellant: s.propellant - full, drops: s.drops }];
  });
}

/** The last `usable` kg of a burn as `finalLevel` has it, for the walks that plan ahead: full thrust, the ramp at its mean level, the final thrust stage; `flow` is the engines' at full thrust, kg/s. */
export function finalStretches(f: FinalThrustSpec | undefined, e: EngineSpec, usable: number, flow: number): BurnStretch[] {
  if (!f) return [{ level: 1, propellant: usable, drops: 0 }];
  const low = lowestFinal(f, e), held = Math.min(usable, low * finalHold(f, e) * flow), falling = Math.min(usable - held, (1 + low) / 2 * f.ramp * flow);
  return [[1, usable - held - falling], [(finalLevel(f, e, usable, flow) + low) / 2, falling], [low, held]]
    .filter(([, propellant]) => propellant > 0).map(([level, propellant]) => ({ level, propellant, drops: 0 }));
}

export function engineStartupS(e: EngineSpec): number {
  return e.startupS ?? (e.solid ? SOLID_STARTUP_S : LIQUID_STARTUP_S);
}
export function engineTailoffS(e: EngineSpec): number {
  return e.tailoffS ?? (e.solid ? SOLID_TAILOFF_S : LIQUID_TAILOFF_S);
}

/** Smooth start-up rise: 0 at ignition, 1 after `startup` s. */
function rise(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x * x * (3 - 2 * x);
}
/** ∫ rise, for the step average. */
function riseIntegral(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 0.5 + (x - 1);
  return x * x * x - 0.5 * x * x * x * x;
}

/**
 * Mean start-up factor over [since, since + dt] s after ignition (the value at
 * `since` when dt is 0), so that a step's thrust and its propellant use are the
 * same integral whatever the step length.
 */
export function startupFactor(e: EngineSpec, since: number, dt = 0): number {
  const T = engineStartupS(e);
  if (!(T > 0) || since >= T) return 1;
  if (!(dt > 0)) return rise(since / T);
  return (riseIntegral((since + dt) / T) - riseIntegral(since / T)) * T / dt;
}

/** Mean tail-off factor over [since, since + dt] s after shutdown (0 once it is over). */
export function tailoffFactor(e: EngineSpec, since: number, dt = 0): number {
  const tau = engineTailoffS(e);
  const end = TAILOFF_SPAN * tau;
  if (!(tau > 0) || since >= end || since < 0) return 0;
  if (!(dt > 0)) return Math.exp(-since / tau);
  const b = Math.min(end, since + dt);
  return tau * (Math.exp(-since / tau) - Math.exp(-b / tau)) / dt;
}

/**
 * Whether an engine shut down at `stopTime` is still tailing off at `t`. The
 * nanosecond of slack makes the end of a tail-off, `stopTime + span`, count as
 * over whatever the rounding of that sum: an action scheduled for the moment
 * a tail-off ends must find it ended.
 */
export function inTailoff(e: EngineSpec, stopTime: number, t: number): boolean {
  return t - stopTime >= 0 && t - stopTime < TAILOFF_SPAN * engineTailoffS(e) - 1e-9;
}

/**
 * Impulse one engine still gives in a tail-off from level `level`, N·s, from
 * `from` time constants after the shutdown to the end of the decay
 * (`TAILOFF_SPAN`), at ambient pressure `p`. In vacuum the law is linear in the
 * level and the integral is closed; in air it is not (the air takes p·A_e at
 * every level), so it is summed (Simpson, 24 intervals).
 */
export function tailoffImpulse(e: EngineSpec, p: number, level: number, tau: number, from = 0): number {
  if (!(level > 0) || !(from < TAILOFF_SPAN)) return 0;
  if (!(p > 0)) return level * e.thrustVac * tau * (Math.exp(-from) - Math.exp(-TAILOFF_SPAN));
  const n = 24, h = (TAILOFF_SPAN - from) / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const w = i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2;
    sum += w * engineThrustAt(e, p, level * Math.exp(-(from + i * h)));
  }
  return sum * h / 3 * tau;
}

export interface ThrustResult {
  /** total thrust, N */
  thrust: number;
  /** total mass flow, kg/s */
  mdot: number;
  /** vacuum-equivalent thrust of running engines at full throttle (for limits) */
  thrustFullVac: number;
  /**
   * Fraction of full thrust the core engines of the active stage are actually
   * producing: the commanded throttle after the engine's minimum-throttle
   * clamp and the `throttleWithBoosters` clamp, times a solid motor's thrust
   * profile. 0 when the core is not burning.
   *
   * It is an *output*, recorded on `SimState` and read by the renderer for the
   * plume (`StageFrame.effectiveThrottle`). Nothing in the physics reads it
   * back — `thrust` itself is already the clamped number.
   */
  coreThrottle: number;
  /** the same for the strap-on boosters of the active stage (solid profile included) */
  boosterThrottle: number;
  /**
   * The level the core is flying at, unclamped: a solid motor's regressive
   * profile runs above its mean thrust early in the burn (Zefiro 9 1.24 ×), and a
   * six-DOF body pushed at the clamped `coreThrottle` delivers less impulse
   * than the propellant `consume` takes for it.
   */
  coreLevel: number;
  /**
   * The level of each strap-on group of the active stage, by group index, also
   * unclamped. `boosterThrottle` is the strongest of them clamped to 1, which is
   * every group's level while they light and burn out together; PSLV's air-lit
   * pair lights 25 s after the ground-lit four and outlives them, and a
   * six-DOF body or a propellant boundary sized on the pair's level for the
   * four is wrong.
   */
  boosterLevels: number[];
  /**
   * The level of a hot-staged stage lit above the active one and still
   * attached to it (`VehicleModel.hotStage`), unclamped; absent when there is
   * none, which is every vehicle but the ones that hot-stage.
   */
  hotLevel?: number;
  /** any engine currently producing thrust */
  burning: boolean;
  /**
   * Engines running at a steady level with the flow separated inside their
   * nozzles (src/physics/nozzle.ts): the core, a strap-on group by its index,
   * or the hot stage above. The start-up and the tail-off are left out — every
   * engine passes through separated flow there, on the pad or not. Absent
   * when there is none.
   */
  separated?: SeparatedEngine[];
}

/** One engine group running with the flow separated in its nozzles (`ThrustResult.separated`). */
export interface SeparatedEngine {
  where: 'core' | 'hot' | number;
  engine: EngineSpec;
  /** area ratio at the separation point, and the nozzle's own */
  areaRatio: number;
  expansionRatio: number;
}

/**
 * Sea-level thrust of one engine at full throttle, N: the thrust law
 * (src/physics/nozzle.ts) at p₀. For an engine with a sea-level operating
 * point it is the catalogue's `thrustSL` exactly (attached flow, its qualified
 * point); for a `vacuumOnly` engine, whose `thrustSL` is a placeholder never
 * read, it is what its nozzle gives at sea level with the flow separated.
 */
export function engineThrustSL(e: EngineSpec): number {
  return engineThrustAt(e, P0, 1);
}

/**
 * Full-throttle mass flow of one engine, kg/s.
 *
 * Physically ṁ is a property of the turbopump and the injector, not of the
 * ambient pressure: thrust is linear in ambient pressure because the nozzle exit
 * term is, while the propellant flow is unchanged. So ṁ = F_vac/(g₀ Isp_vac) and
 * F_SL/(g₀ Isp_SL) are the *same* number, and a data pair that says otherwise is
 * inconsistent. The model takes the vacuum pair as authoritative (it is the one
 * every source quotes for every engine, and the one a vacuum-only engine has at
 * all) and back-solves the sea-level Isp from it — see `engineIsp`. A level λ
 * scales it: ṁ(λ) = λ·ṁ.
 */
export function engineMassFlow(e: EngineSpec): number {
  return e.thrustVac / (G0 * e.ispVac);
}

/**
 * Isp of one engine at ambient pressure p (Pa) and level λ, s.
 *
 * Derived from the thrust the law gives and the flow at that level, so that
 * F = λ·ṁ·g₀·Isp holds exactly at every altitude and level. In vacuum it is
 * `ispVac` at any level; in air it falls as the engine is throttled, because
 * the air takes p·A_e whatever the level (separation in the nozzle takes back
 * part of that loss). At λ = 1 and p₀ it is thrustSL/(ṁ g₀), the Isp the
 * vehicle *delivers* and not necessarily the `ispSL` the data file quotes;
 * `data-consistency` asserts the two agree to 1 % for every ground-lit engine.
 */
export function engineIsp(e: EngineSpec, p: number, level = 1): number {
  const mdot = engineMassFlow(e);
  if (!Number.isFinite(p) || !Number.isFinite(level)) return Number.NaN;
  if (mdot <= 0 || !(level > 0)) return e.ispVac;
  return engineThrustAt(e, p, level) / (G0 * mdot * level);
}

/** Delivered sea-level Isp, s: what `ispSL` in the data file has to agree with. */
export function deliveredIspSL(e: EngineSpec): number {
  return engineIsp(e, P0);
}

/**
 * Tail fraction of the regressive ramp, cached per peak factor.
 *
 * The profile is a function of the fraction of grain BURNED, but the quantity
 * that has to come out right is the burn TIME — `thrustVac` is defined as the
 * mean thrust that reproduces the published burn time at constant flow, so the
 * profile must not change it. Those are not the same normalisation, and the
 * difference is not small: a ramp that is symmetric about 1 in burned fraction
 * spends longer at low flow than at high flow, so
 *
 *   t_burn = (m/ṁ) ∫₀¹ df / p(f)
 *
 * and for a 1.52 → 0.48 ramp that integral is 1.108 — an 11 % longer burn,
 * which on Ariane 6 moved P120C separation from T+140 s to T+153 s against a
 * published 130–140 s. So the tail is solved for instead: with p(f) = P(1 − cf),
 * c is the root of ln(1/(1−c)) = Pc, which makes ∫₀¹ df/p(f) exactly 1 and
 * leaves the published burn time untouched whatever the peak is. For P = 1.2 it
 * gives 1.2 → 0.82, which is why the file's original hand-picked 1.2 → 0.8 ramp
 * was very nearly right; for P = 1.52 it gives 1.52 → 0.60.
 */
const solidTailCache = mathCache(() => new Map<number, number>());
function solidTail(peak: number): number {
  const hit = solidTailCache().get(peak);
  if (hit !== undefined) return hit;
  // ln(1/(1-c))/(P c) rises monotonically from 1/P (< 1) to infinity on (0, 1).
  let lo = 1e-9;
  let hi = 1 - 1e-9;
  for (let k = 0; k < 80; k++) {
    const c = (lo + hi) / 2;
    if (Math.log(1 / (1 - c)) / (peak * c) > 1) hi = c;
    else lo = c;
  }
  const c = (lo + hi) / 2;
  solidTailCache().set(peak, c);
  return c;
}

/**
 * Regressive thrust profile factor for solid motors.
 *
 * `thrustVac` is the *mean* thrust (grain mass / published burn time) and a real
 * grain delivers a head-end peak and a long tail-off around it. `peakFactor` is
 * that head over the mean, per motor (src/data/parts.ts, SOLID MOTORS), and the
 * fleet default of 1.2 is what every motor used before the field existed. The
 * ramp is normalised so the burn time is unchanged; see `solidTail`.
 */
export function solidProfile(fractionBurned: number, peakFactor = 1.2): number {
  const p = Math.max(1, peakFactor);
  if (p <= 1) return 1;
  const f = Math.min(1, Math.max(0, fractionBurned));
  return p * (1 - solidTail(p) * f);
}

/** A thrust history's area up to each of its points, and over the whole burn; kept per curve. */
const curveAreas = new WeakMap<[number, number][], number[]>();
function curveArea(curve: [number, number][]): number[] {
  let areas = curveAreas.get(curve);
  if (!areas) {
    areas = [0];
    for (let i = 1; i < curve.length; i++) areas.push(areas[i - 1] + (curve[i][0] - curve[i - 1][0]) * (curve[i][1] + curve[i - 1][1]) / 2);
    curveAreas.set(curve, areas);
  }
  return areas;
}

/**
 * A solid motor's thrust over its mean at the fraction of the grain it has burned: its published history
 * (`EngineSpec.thrustCurve`) where it has one, else the falling ramp of `solidProfile`.
 *
 * The grain burns as the thrust, so the fraction burned is the history's area so far, and between two points, where the
 * thrust runs straight in time at the slope s, F² = F₀² + 2 s ΔA. The mean over the burn time is 1 whatever the curve is.
 */
export function solidLevel(e: EngineSpec, fractionBurned: number): number {
  const curve = e.thrustCurve;
  if (!curve || curve.length < 2) return solidProfile(fractionBurned, e.peakFactor);
  const areas = curveArea(curve), total = areas[areas.length - 1];
  const area = Math.min(1, Math.max(0, fractionBurned)) * total;
  let i = 1;
  while (i < curve.length - 1 && areas[i] <= area) i++;
  const [t0, f0] = curve[i - 1], [t1, f1] = curve[i];
  const thrust = Math.sqrt(Math.max(0, f0 * f0 + 2 * ((f1 - f0) / (t1 - t0)) * (area - areas[i - 1])));
  return thrust * (curve[curve.length - 1][0] - curve[0][0]) / total;
}
/** The highest of it over the burn. */
export function solidPeak(e: EngineSpec): number {
  const curve = e.thrustCurve;
  if (!curve || curve.length < 2) return e.peakFactor ?? 1.2;
  return Math.max(...curve.map(([, f]) => f)) * (curve[curve.length - 1][0] - curve[0][0]) / curveArea(curve)[curve.length - 1];
}

/**
 * Propellant fractions held back for recovery, core and strap-ons.
 *
 * Without a plan every recovered body keeps the vehicle's `recoveryReserve`
 * and lands where it comes down. With one, a body flown back to a landing zone
 * keeps the larger `returnReserve` for its boostback, one landed on a drone
 * ship keeps `recoveryReserve`, and a body the plan does not name is expended
 * and keeps nothing. The strap-ons of one group share a propellant state, so
 * the group keeps the largest reserve any of them needs.
 */
/** A mode that flies the stage to a target, rather than down where it falls or not at all. */
export const targetedRecovery = (mode: RecoveryMode | undefined): mode is TargetedRecovery =>
  mode?.kind === 'droneShip' || mode?.kind === 'landingZone';

export function recoveryReserves(spec: VehicleSpec, boosterRecovery: boolean, plan?: RecoveryPlan): { core: number; boosters: number } {
  if (!boosterRecovery || !spec.recoverable) return { core: 0, boosters: 0 };
  const base = spec.recoveryReserve ?? 0;
  if (!plan) return { core: base, boosters: base };
  const of = (mode: RecoveryMode | undefined): number => !mode || mode.kind === 'expended' ? 0
    : mode.kind === 'landingZone' ? spec.returnReserve ?? base : base;
  return { core: of(plan.core), boosters: Math.max(0, ...(plan.boosters ?? []).map(of)) };
}

/** Δv a returning stage keeps for its landing burn, m/s (as `LANDING_BURN_DV`, src/physics/sim/debris.ts). */
const RESERVE_LANDING_DV = 800;
/**
 * Gravity, drag and steering losses a first stage flies to separation with,
 * m/s: Falcon 9 on Demo-2 has 2.95 km/s of ideal Δv to separation with the 12 %
 * reserve and separates at 1.85 km/s.
 */
const RESERVE_ASCENT_LOSSES = 1100;
/** The airspeed the entry burn is sized to end at, m/s (the return to the site's, `RETURN_ENTRY_TARGET_SPEED`). */
const RESERVE_ENTRY_SPEED = 550;
/** Share of the entry propellant's ideal Δv the burn takes off (as `ENTRY_DV_USE`). */
const RESERVE_ENTRY_USE = 0.75;

/**
 * The propellant fraction a lone first stage keeps for a drone-ship return
 * (roadmap C01), sized for the mission rather than one fraction for all: the
 * landing burn's 800 m/s, and an entry burn from the speed the stage
 * separates at down to 550 m/s — estimated with the rocket equation over the
 * mass the stage lifts, less `RESERVE_ASCENT_LOSSES`, iterated because the
 * reserve itself sets the separation speed. A heavy payload separates slower
 * and needs less: Demo-2's 13 t crew Dragon keeps about 9 % where the fixed
 * 12 % left its second stage 100 m/s short in the point-mass model. Never
 * more than `base`, the vehicle's `recoveryReserve`; a stage with strap-ons
 * (Falcon Heavy's core) keeps `base`, its separation is not a lone stage's.
 */
export function droneShipReserve(spec: VehicleSpec, payloadMass: number, base: number): number {
  const s1 = spec.stages[0];
  if (!s1 || (s1.boosters?.length ?? 0) > 0 || s1.propellantMass <= 0) return base;
  const upper = spec.stages.slice(1).reduce((m, st) => m + st.dryMass + st.propellantMass, 0) + (spec.fairing?.mass ?? 0) + payloadMass;
  const e = s1.engine;
  const isp = (e.ispSL + e.ispVac) / 2;
  const landing = s1.dryMass * (Math.exp(RESERVE_LANDING_DV / (G0 * e.ispSL)) - 1);
  const m0 = s1.dryMass + s1.propellantMass + upper;
  let r = base;
  for (let i = 0; i < 20; i++) {
    const vSep = isp * G0 * Math.log(m0 / (s1.dryMass + r * s1.propellantMass + upper)) - RESERVE_ASCENT_LOSSES;
    const dv = Math.max(0, vSep - RESERVE_ENTRY_SPEED);
    const entry = (s1.dryMass + landing) * (Math.exp(dv / (G0 * e.ispVac)) - 1) / RESERVE_ENTRY_USE;
    r = 0.5 * r + 0.5 * Math.min(base, (landing + entry) / s1.propellantMass);
  }
  return r;
}

/**
 * How long a planned thrust step takes, s: Soyuz-2's strap-ons go from full to
 * their intermediate level between 3.981 g at T+111.99 s and 3.367 g at
 * T+112.24 s on Arianespace's acceleration trace (CSG User's Manual, Fig. 3.2.1a).
 */
export const THRUST_STEP_RAMP_S = 0.25;

/** A strap-on group's planned thrust level at mission time `t` (`BoosterGroupSpec.thrustSteps`), ramped over `THRUST_STEP_RAMP_S`; a level-0 step is its cut-off, `boosterCutoffAt`. */
export function boosterStepLevel(spec: BoosterGroupSpec, t: number): number {
  let level = 1;
  for (const step of spec.thrustSteps ?? []) {
    if (t < step.t || step.level <= 0) continue;
    level += (step.level - level) * Math.min(1, (t - step.t) / THRUST_STEP_RAMP_S);
  }
  return level;
}

/** When a strap-on group is shut down by command, s after liftoff: its level-0 thrust step (`BoosterGroupSpec.thrustSteps`), else never. */
export function boosterCutoffAt(spec: BoosterGroupSpec): number {
  return spec.thrustSteps?.find((step) => step.level === 0)?.t ?? Infinity;
}

export class VehicleModel {
  readonly spec: VehicleSpec;
  readonly stages: StageState[];
  fairingAttached: boolean;
  payloadMass: number;
  payloadAttached = true;
  /** C01: the parts `StageSpec.jettisons` has dropped so far */
  jettisoned = { interstage: false, tower: false, aftSkirt: false };
  /**
   * A crewed Soyuz's escape tower on the fairing's nose, kg, until its nominal
   * jettison (`ESCAPE.towerJettison`); 0 on every other flight. The crew ship
   * flies as a stage of its own (`hasSpacecraftStage`), so the tower cannot
   * come off `payloadMass` as the Saturn V's does through `StageSpec.jettisons`.
   */
  escapeTowerMass = 0;
  activeIndex = 0;
  /** first-stage (core) propellant fraction reserved for recovery */
  recoveryReserve: number;
  /** strap-on propellant fraction reserved for recovery */
  boosterRecoveryReserve: number;

  /** index of the last launcher stage (excludes the spacecraft stage) */
  readonly lastLauncherIndex: number;
  readonly hasSpacecraftStage: boolean;

  constructor(spec: VehicleSpec, payloadMass: number, boosterRecovery = false, spacecraft?: SatelliteSpec, plan?: RecoveryPlan) {
    this.spec = spec;
    this.fairingAttached = spec.fairing !== null;
    const reserves = recoveryReserves(spec, boosterRecovery, plan);
    this.recoveryReserve = plan?.core?.kind === 'droneShip' ? droneShipReserve(spec, payloadMass, reserves.core) : reserves.core;
    this.boosterRecoveryReserve = reserves.boosters;
    const stageSpecs: StageSpec[] = [...spec.stages];
    this.lastLauncherIndex = spec.stages.length - 1;
    this.hasSpacecraftStage = false;
    // A suborbital test flight may carry no payload at all, and nothing is
    // left of a spacecraft to fly on its own engine.
    if (spacecraft?.propulsion && payloadMass > 0) {
      const pr = spacecraft.propulsion;
      stageSpecs.push({
        id: 'spacecraft', name: spacecraft.name, dryMass: payloadMass * (1 - pr.propellantFraction),
        propellantMass: payloadMass * pr.propellantFraction,
        engine: { name: 'Spacecraft engine', count: 1, thrustSL: pr.thrust, thrustVac: pr.thrust, ispSL: pr.isp, ispVac: pr.isp },
        diameter: spacecraft.size?.width ?? 2, length: spacecraft.size?.height ?? 3, restartable: true, sepDelay: 3, ignitionDelay: 5,
        color: '#d0d4dc', isSpacecraft: true,
      });
      this.hasSpacecraftStage = true;
      this.payloadMass = 0;
    } else {
      this.payloadMass = payloadMass;
    }
    this.stages = stageSpecs.map((s, index) => ({
      index,
      spec: s,
      propellant: s.propellantMass,
      attached: true,
      ignited: false,
      cutoff: false,
      burnedOut: false,
      engineFraction: 1,
      boosters: (s.boosters ?? []).map((b) => ({
        spec: b,
        propellant: b.propellantMass,
        attached: true,
        ignited: false,
        burnedOut: false,
        burnoutTime: 0,
        startTime: -Infinity,
        level: 0,
        stopLevel: 0,
        commandClock: 0,
      })),
      ignitionTime: 0,
      sepTime: 0,
      cutoffTime: 0,
      ignitions: 0,
      startTime: -Infinity,
      level: 0,
      stopLevel: 0,
      commandClock: 0,
    }));
  }

  get active(): StageState | null {
    return this.activeIndex < this.stages.length ? this.stages[this.activeIndex] : null;
  }

  /**
   * A hot-staged stage (`StageSpec.hotStage`) lit while still attached above
   * the active one, firing through the truss between them; null once the
   * stage below has separated, and on every vehicle that does not hot-stage.
   * The stage below stays the active one until then.
   */
  hotStage(): StageState | null {
    const st = this.stages[this.activeIndex + 1];
    return st && st.spec.hotStage && st.attached && st.ignited && this.stages[this.activeIndex].attached ? st : null;
  }
  /** The hot-staged stage above `st` that has yet to light, if any. */
  private hotPending(st: StageState): StageState | null {
    const n = this.stages[st.index + 1];
    return n && n.spec.hotStage && n.attached && !n.ignited ? n : null;
  }
  /** The time `st`'s command integrator reaches its hot stage's lead before `cutoffAt`, or undefined. */
  private hotLightAt(st: StageState): number | undefined {
    const pending = this.hotPending(st);
    return pending && st.spec.cutoffAt !== undefined ? st.spec.cutoffAt - pending.spec.hotStage!.leadS : undefined;
  }

  /**
   * A lit hot stage's level over [t, t + dt], with what full thrust it is
   * commanded to: the core formula, start-up and tank limit included, or its
   * tail-off once it has been shut down.
   */
  private hotStageLevel(hot: StageState, t: number, throttleCmd: number, dt: number): { level: number; thr: number; burning: boolean } {
    const e = hot.spec.engine;
    if (throttleCmd > 0 && !hot.cutoff && !hot.burnedOut && this.usablePropellant(hot) > 0 && hot.engineFraction > 0) {
      const thr = Math.max(e.solid ? 1 : e.minThrottle ?? 1, Math.min(1, throttleCmd));
      const profile = e.solid ? this.solidProfileFor(hot) : 1;
      const level = VehicleModel.withinTank(thr * profile * startupFactor(e, t - hot.startTime, dt), this.usablePropellant(hot),
        VehicleModel.enginesRunning(hot) * engineMassFlow(e), dt);
      return { level, thr, burning: true };
    }
    if (this.coreTailingOff(hot, t)) return { level: this.coreTailLevel(hot, t, dt), thr: 0, burning: false };
    return { level: 0, thr: 0, burning: false };
  }

  /** Usable propellant of a stage (excluding recovery reserve on stage 0/boosters). */
  usablePropellant(st: StageState): number {
    const reserve = st.index === 0 ? this.recoveryReserve * st.spec.propellantMass : 0;
    return Math.max(0, st.propellant - reserve);
  }
  usableBoosterPropellant(bs: BoosterState): number {
    const reserve = this.boosterRecoveryReserve * bs.spec.propellantMass;
    return Math.max(0, bs.propellant - reserve);
  }

  /**
   * Fraction of the *usable* grain a solid motor has burned, which is what the
   * regressive thrust profile is a function of. Keying it to the loaded mass
   * instead would mean a motor with a recovery reserve never reaches the
   * tail-off, because the reserve it may not touch still counts as unburned.
   */
  private solidProfileFor(st: StageState): number {
    const usable = Math.max(1e-9, st.spec.propellantMass - (st.index === 0 ? this.recoveryReserve * st.spec.propellantMass : 0));
    return solidLevel(st.spec.engine, 1 - this.usablePropellant(st) / usable);
  }
  private solidProfileForBooster(b: BoosterState): number {
    const usable = Math.max(1e-9, b.spec.propellantMass * (1 - this.boosterRecoveryReserve));
    return solidLevel(b.spec.engine, 1 - this.usableBoosterPropellant(b) / usable);
  }

  totalMass(): number {
    let m = this.payloadAttached ? this.payloadMass : 0;
    if (this.fairingAttached && this.spec.fairing) m += this.spec.fairing.mass + this.escapeTowerMass;
    for (const st of this.stages) {
      if (!st.attached) continue;
      m += st.spec.dryMass + st.propellant;
      for (const b of st.boosters) {
        if (!b.attached) continue;
        m += (b.spec.dryMass + b.propellant) * b.spec.count;
      }
    }
    return m;
  }

  /** Frontal (reference) area for drag, m^2. */
  frontalArea(): number {
    // The override short-circuits before the sum, not after it: this runs on
    // every integration sub-step of every flight (audit item B39(7)).
    if (this.spec.dragArea !== undefined) return this.spec.dragArea;
    let maxD = 0;
    // a satellite inside the fairing meets no air, whatever its own width
    for (const st of this.stages) if (st.attached && !(st.spec.isSpacecraft && this.fairingAttached)) maxD = Math.max(maxD, st.spec.diameter);
    if (this.fairingAttached && this.spec.fairing) maxD = Math.max(maxD, this.spec.fairing.diameter);
    if (this.payloadAttached && this.spec.exposedPayload) maxD = Math.max(maxD, this.spec.exposedPayload.diameter);
    let area = Math.PI * (maxD / 2) ** 2;
    const act = this.active;
    if (act) {
      for (const b of act.boosters) {
        if (b.attached) area += b.spec.count * Math.PI * (b.spec.diameter / 2) ** 2;
      }
    }
    return area;
  }

  /**
   * With engines of the active stage failed, the share left of the acceleration the whole stage would have over its
   * weight; undefined while none has. `thrust` is what the stack gives at full throttle, N, at ambient pressure `p`.
   * Engines shut down as planned (`engineEvents`) are not failures. The failed ones count at full throttle, which a core
   * held back beside its strap-ons goes to once they are off: they are missing from the whole climb, not from the moment.
   */
  climbShare(thrust: number, p: number): number | undefined {
    const lost = this.enginesLost();
    if (!lost) return undefined;
    const weight = this.totalMass() * G0;
    return Math.max(0, thrust - weight) / Math.max(1, thrust + lost.failed * engineThrustAt(this.active!.spec.engine, p, 1) - weight);
  }

  /** With engines of the active stage failed, the share left of those that should be running; undefined while none has. */
  enginesLeft(): number | undefined {
    const lost = this.enginesLost();
    return lost && Math.max(0, 1 - lost.failed / lost.due);
  }

  /** The active stage's engines that failed, and those that should be running, the ones shut down as planned taken off; undefined while none failed. */
  private enginesLost(): { failed: number; due: number } | undefined {
    const st = this.active;
    if (!st) return undefined;
    const n = st.spec.engine.count, planned = (st.spec.engineEvents ?? []).slice(0, st.engineEventsDone ?? 0).reduce((sum, e) => sum + (e.shutdown?.length ?? 0), 0);
    const failed = n * (1 - st.engineFraction) - planned;
    return failed < 0.5 ? undefined : { failed, due: n - planned };
  }

  /**
   * Thrust and mass flow at mission time t, ambient pressure p, with a commanded
   * throttle (0..1) for the core engines. Does not consume propellant.
   *
   * `dt` > 0 averages the start-up and tail-off transients over [t, t + dt],
   * which is what the step that follows will fly; `consume` takes the same
   * average, so a step's impulse and its propellant always agree. A throttle
   * command of 0 lights nothing, but an engine already shut down keeps tailing
   * off whatever the command.
   */
  /** Engines of the stage running, counting failures and a partial light-up (`litEngines`). */
  static enginesRunning(st: StageState): number {
    return st.litEngines ? st.litEngines.length * st.engineFraction : st.spec.engine.count * st.engineFraction;
  }

  /**
   * The most the core may run at over [t, t + dt]: throttled back beside its strap-ons and up again after them
   * (`StageSpec.throttleWithBoosters` and the fields with it), and down to its final thrust stage.
   */
  private coreProgramme(st: StageState, t: number, dt: number): number {
    const s = st.spec, low = s.throttleWithBoosters;
    let level = 1;
    if (low !== undefined && st.boosters.some((b) => b.attached && b.ignited && !b.burnedOut)) {
      const since = t - st.ignitionTime - throttledAfter(s);
      // a ramp is read at the middle of the step, its mean there: the steps of the point mass end on its two ends (`nextKnownChange`)
      if (since >= -1e-9) level = ramped(1, low, since + 1e-9 + dt / 2, s.throttleWithBoostersRamp);
    } else {
      const up = this.throttleUp(st);
      if (up) level = ramped(up.from, 1, t + dt / 2 - up.at, s.throttleUpAfterBoosters!.ramp);
    }
    return s.finalThrust ? Math.min(level, finalLevel(s.finalThrust, s.engine, this.usablePropellant(st), VehicleModel.enginesRunning(st) * engineMassFlow(s.engine))) : level;
  }
  /** When a core throttled back beside strap-ons begins to go up again, s after liftoff: `delay` after the last of them goes; and the level it had come down to when the last of them ran dry. */
  throttleUp(st: StageState): { at: number; from: number } | undefined {
    const s = st.spec, up = s.throttleUpAfterBoosters, spent = up ? st.boosters.filter((b) => b.ignited && b.burnedOut) : [];
    if (!up || s.throttleWithBoosters === undefined || !spent.length) return undefined;
    // `burnoutTime` is the separation's once a group has gone (`jettisonBooster`)
    const parts = (b: BoosterState): number => b.spec.sepDelay ?? 2, dry = Math.max(...spent.map((b) => b.burnoutTime - (b.attached ? 0 : parts(b))));
    return {
      at: Math.max(...spent.map((b) => b.burnoutTime + (b.attached ? parts(b) : 0))) + up.delay,
      from: ramped(1, coreLevelBeside(s), dry - st.ignitionTime - throttledAfter(s), s.throttleWithBoostersRamp),
    };
  }

  /**
   * The burn of a stage's `usable` kg from `t` on with no strap-ons beside it, stretch by stretch as its programme has it,
   * for the walks that plan ahead (`burnAhead`, `burnProfile`): the core held down and brought up again after its strap-ons
   * (`up`, `throttleUp`'s), the tank it drops, its final thrust stage. A ramp is one stretch at its mean level. A stage with
   * none of these is one stretch at full thrust. `flow` is the engines' at full thrust, kg/s.
   */
  static burnStretches(st: StageState, t: number, usable: number, flow: number, up?: { at: number; from: number }): BurnStretch[] {
    const out: BurnStretch[] = [], rise = st.spec.throttleUpAfterBoosters;
    let left = usable;
    const take = (level: number, time: number, drops = 0, propellant = Math.min(left, level * flow * time)): void => {
      if (propellant > 0 || drops > 0) out.push({ level, propellant, drops });
      left -= propellant;
    };
    if (up && rise) {
      const since = Math.max(0, t - up.at);
      take(up.from, Math.max(0, up.at - t));
      take((ramped(up.from, 1, since, rise.ramp) + 1) / 2, Math.max(0, rise.ramp - since));
    }
    const tank = VehicleModel.dropTankLeft(st, left);
    if (tank) take(1, 0, tank.mass, tank.propellant);
    return [...out, ...finalStretches(st.spec.finalThrust, st.spec.engine, left, flow)];
  }

  /**
   * What a stage's programme still sets in burning its `usable` kg: its throttle settings (`engineEvents` that keep the specific impulse) and the batteries it
   * drops, for the walks that plan ahead and the Δv left. Stretch by stretch, `level` the share of the thrust its engines have now; none for a stage with
   * neither. Engines it shuts down and mixtures it shifts are `burnAhead`'s alone, and the other parts it drops (`StageSpec.jettisons`) nobody's.
   */
  static settingsAhead(st: StageState, usable: number): BurnStretch[] {
    const { engine, engineEvents = [], jettisons = [] } = st.spec;
    const points: { t: number; level?: number; drops: number }[] = [];
    for (const { t, mixture, shutdown } of engineEvents.slice(st.engineEventsDone ?? 0)) {
      if (mixture && !shutdown && mixture.ispVac === engine.ispVac) points.push({ t, level: mixture.thrustVac / engine.thrustVac, drops: 0 });
    }
    for (const { t, mass, part } of jettisons.slice(st.jettisonsDone ?? 0)) if (part === 'batteries') points.push({ t, drops: mass });
    if (!points.length) return [];
    points.sort((a, b) => a.t - b.t);
    const out: BurnStretch[] = [], flow = VehicleModel.enginesRunning(st) * engineMassFlow(engine);
    // the programme counts from the ignition, the clock from the lift-off
    let left = usable, at = st.ignited ? Math.max(0, st.commandClock - st.ignitionTime) : 0, level = 1;
    for (const p of points) {
      const propellant = flow * level * Math.max(0, p.t - at);
      if (propellant >= left) break; // dry before it
      if (propellant > 0 || p.drops > 0) out.push({ level, propellant, drops: p.drops });
      left -= propellant; at = Math.max(at, p.t); level = p.level ?? level;
    }
    out.push({ level, propellant: left, drops: 0 });
    return out;
  }

  thrust(t: number, p: number, throttleCmd: number, dt = 0): ThrustResult {
    const st = this.active;
    const out: ThrustResult = { thrust: 0, mdot: 0, thrustFullVac: 0, coreThrottle: 0, boosterThrottle: 0, coreLevel: 0, boosterLevels: [], burning: false };
    if (!st) return out;
    const e = st.spec.engine;
    const n = VehicleModel.enginesRunning(st);
    // core
    if (throttleCmd > 0 && st.ignited && !st.cutoff && !st.burnedOut && this.usablePropellant(st) > 0 && st.engineFraction > 0) {
      let thr = Math.min(throttleCmd, this.coreProgramme(st, t, dt));
      const minT = e.solid ? 1 : e.minThrottle ?? 1;
      thr = Math.max(minT, Math.min(1, thr));
      let profile = 1;
      if (e.solid) profile = this.solidProfileFor(st);
      const level = VehicleModel.withinTank(thr * profile * startupFactor(e, t - st.startTime, dt), this.usablePropellant(st), n * engineMassFlow(e), dt);
      const flow = nozzleFlow(e, p, level);
      out.thrust += n * flow.thrust;
      out.mdot += n * engineMassFlow(e) * level;
      if (flow.separated && t - st.startTime >= engineStartupS(e)) VehicleModel.reportSeparated(out, 'core', e, flow.separationAreaRatio);
      out.thrustFullVac += n * e.thrustVac * profile;
      // `* profile` so a solid core's plume follows its own thrust curve
      out.coreThrottle = Math.min(1, level);
      out.coreLevel = level;
      out.burning = true;
    } else if (this.coreTailingOff(st, t)) {
      const level = this.coreTailLevel(st, t, dt);
      out.thrust += n * engineThrustAt(e, p, level);
      out.mdot += n * engineMassFlow(e) * level;
      out.coreThrottle = Math.min(1, level);
      out.coreLevel = level;
      out.burning = level > 0;
    }
    // boosters
    out.boosterLevels = st.boosters.map(() => 0);
    for (const [group, b] of st.boosters.entries()) {
      if (!b.attached || !b.ignited) continue;
      const be = b.spec.engine;
      const nb = be.count * b.spec.count;
      let level = 0;
      if (!b.burnedOut) {
        if (!(throttleCmd > 0) || this.usableBoosterPropellant(b) <= 0) continue;
        let profile = 1;
        if (be.solid) profile = this.solidProfileForBooster(b);
        const thr = Math.min((be.solid ? 1 : Math.max(be.minThrottle ?? 1, Math.min(1, throttleCmd))) * boosterStepLevel(b.spec, b.commandClock), this.boosterFinalLevel(b));
        level = VehicleModel.withinTank(thr * profile * startupFactor(be, t - b.startTime, dt), this.usableBoosterPropellant(b), be.count * engineMassFlow(be), dt);
        out.thrustFullVac += nb * be.thrustVac * profile;
        const flow = nozzleFlow(be, p, level);
        out.thrust += nb * flow.thrust;
        if (flow.separated && t - b.startTime >= engineStartupS(be)) VehicleModel.reportSeparated(out, group, be, flow.separationAreaRatio);
      } else if (this.boosterTailingOff(b, t)) {
        level = this.boosterTailLevel(b, t, dt);
        out.thrust += nb * engineThrustAt(be, p, level);
      } else continue;
      out.mdot += nb * engineMassFlow(be) * level;
      // The strongest burning group wins: several groups on one stage (H3's
      // SRB-3 pair, Angara's four URM-1s) light and burn out together, so a
      // maximum and a per-group value differ only during the second in which
      // one of them has burned out and is about to be jettisoned.
      out.boosterThrottle = Math.max(out.boosterThrottle, Math.min(1, level));
      out.boosterLevels[group] = level;
      if (level > 0) out.burning = true;
    }
    // the stage above, lit through the truss before this one has gone
    const hot = this.hotStage();
    if (hot) {
      const he = hot.spec.engine, nh = VehicleModel.enginesRunning(hot);
      const h = this.hotStageLevel(hot, t, throttleCmd, dt);
      const flow = nozzleFlow(he, p, h.level);
      out.thrust += nh * flow.thrust;
      if (flow.separated && h.burning && t - hot.startTime >= engineStartupS(he)) VehicleModel.reportSeparated(out, 'hot', he, flow.separationAreaRatio);
      out.mdot += nh * engineMassFlow(he) * h.level;
      if (h.burning) out.thrustFullVac += nh * he.thrustVac;
      out.hotLevel = h.level;
      if (h.level > 0) out.burning = true;
    }
    return out;
  }

  private static reportSeparated(out: ThrustResult, where: SeparatedEngine['where'], engine: EngineSpec, areaRatio: number): void {
    (out.separated ??= []).push({ where, engine, areaRatio, expansionRatio: nozzleModel(engine).expansionRatio });
  }

  /**
   * A burning engine's level over [t, t + dt], never more than the tanks still
   * hold. Without it a step that runs through the depletion boundary burned
   * its full flow × dt, the tank was clamped back to empty, and the difference
   * was impulse no propellant paid for: 418 kg on Falcon 9's first stage at a
   * 0.5 s step (Isp 0.3 s high). `thrust` and `consume` both apply it, so the
   * two stay equal; the tail-off below has always done the same.
   */
  private static withinTank(level: number, usable: number, flowAtFull: number, dt: number): number {
    if (!(dt > 0) || !(flowAtFull > 0)) return level;
    return Math.min(level, usable / (flowAtFull * dt));
  }

  /**
   * Mean tail-off level over [t, t + dt], never more than the tanks still
   * hold: `thrust` and `consume` both use it, so the last step of a tail-off
   * cannot deliver impulse the propellant was not there for.
   */
  private coreTailLevel(st: StageState, t: number, dt: number): number {
    const e = st.spec.engine;
    const level = st.stopLevel * tailoffFactor(e, t - st.cutoffTime, dt);
    if (!(dt > 0)) return level;
    return Math.min(level, this.usablePropellant(st) / (VehicleModel.enginesRunning(st) * engineMassFlow(e) * dt));
  }
  private boosterFinalLevel(b: BoosterState): number {
    return finalLevel(b.spec.finalThrust, b.spec.engine, this.usableBoosterPropellant(b), b.spec.engine.count * engineMassFlow(b.spec.engine));
  }
  private boosterTailLevel(b: BoosterState, t: number, dt: number): number {
    const e = b.spec.engine;
    const level = b.stopLevel * tailoffFactor(e, t - b.burnoutTime, dt);
    if (!(dt > 0)) return level;
    return Math.min(level, this.usableBoosterPropellant(b) / (e.count * engineMassFlow(e) * dt));
  }

  /**
   * The next planned change in the active stage's thrust after `t`, s after
   * liftoff: a strap-on step or cut-off (`BoosterGroupSpec.thrustSteps`) or the
   * core's commanded cut-off (`StageSpec.cutoffAt`), so a step can end on it.
   */
  nextPlannedChange(t: number): number {
    const st = this.active;
    let next = Infinity;
    if (!st) return next;
    // at full thrust the integrators run with the clock (`commandClock`)
    if (st.ignited && !st.cutoff && !st.burnedOut && st.spec.cutoffAt !== undefined && st.spec.cutoffAt > st.commandClock) {
      next = t + (st.spec.cutoffAt - st.commandClock);
      // and the stage above lighting through the truss ahead of it
      const light = this.hotLightAt(st);
      if (light !== undefined && light > st.commandClock) next = Math.min(next, t + (light - st.commandClock));
    }
    for (const b of st.boosters) {
      if (!b.attached || !b.ignited || b.burnedOut) continue;
      for (const step of b.spec.thrustSteps ?? []) if (step.t > b.commandClock) next = Math.min(next, t + (step.t - b.commandClock));
    }
    return next;
  }

  /**
   * The next change after `t` that the flight knows in advance, s after liftoff, beyond `nextPlannedChange`'s: the ends of
   * a start-up and of a tail-off (the active core's, a strap-on group's, the hot stage's), the end of a thrust step's ramp,
   * the active stage's next engine event and jettison (`StageSpec.engineEvents`, `jettisons`), the strap-on throttle step
   * (`throttleWithBoosters`) and a fairing's timed jettison (`sepTime`, `sepAfterIgnition`). The point mass ends a step on it
   * (`Simulation.suggestedDt`; plan S20-WL, group (k), L). An instant within a nanosecond of `t` is reached, not ahead (a
   * fairing's, which its rule reads with no slack, is ahead until `t` is at it).
   */
  nextKnownChange(t: number): number {
    const st = this.active;
    let next = Infinity;
    // an instant within a nanosecond of `t` is reached, but for the fairing's: its rule reads `t >= instant` with no slack
    const after = (x: number, reached = 1e-9) => { if (x - t > reached && x < next) next = x; };
    if (st) {
      const e = st.spec.engine;
      const burning = st.ignited && !st.cutoff && !st.burnedOut;
      if (burning) after(st.startTime + engineStartupS(e));
      if (this.coreTailingOff(st, t)) after(st.cutoffTime + TAILOFF_SPAN * engineTailoffS(e));
      for (const b of st.boosters) {
        if (!b.attached || !b.ignited) continue;
        const be = b.spec.engine;
        if (b.burnedOut) {
          if (this.boosterTailingOff(b, t)) after(b.burnoutTime + TAILOFF_SPAN * engineTailoffS(be));
          continue;
        }
        after(b.startTime + engineStartupS(be));
        // the ramp's end (its start is `nextPlannedChange`'s), on the group's command clock
        for (const step of b.spec.thrustSteps ?? []) {
          if (step.level > 0 && step.t + THRUST_STEP_RAMP_S > b.commandClock) after(t + (step.t + THRUST_STEP_RAMP_S - b.commandClock));
        }
      }
      const hot = this.hotStage();
      if (hot && !hot.cutoff && !hot.burnedOut) after(hot.startTime + engineStartupS(hot.spec.engine));
      if (burning) {
        const events = st.spec.engineEvents ?? [], drops = st.spec.jettisons ?? [];
        const doneEvents = st.engineEventsDone ?? 0, doneDrops = st.jettisonsDone ?? 0;
        if (doneEvents < events.length) after(st.ignitionTime + events[doneEvents].t);
        if (doneDrops < drops.length) after(st.ignitionTime + drops[doneDrops].t);
        if (st.spec.throttleWithBoosters !== undefined && st.boosters.some((b) => b.attached && b.ignited && !b.burnedOut)) {
          after(st.ignitionTime + throttledAfter(st.spec));
          if (st.spec.throttleWithBoostersRamp) after(st.ignitionTime + throttledAfter(st.spec) + st.spec.throttleWithBoostersRamp);
        }
        const up = this.throttleUp(st);
        if (up) { after(up.at); after(up.at + st.spec.throttleUpAfterBoosters!.ramp); }
      }
    }
    // a fairing that goes on the clock or on a stage's ignition (the placard's own crossings are the flight's, `Staging.fairingGap`)
    const f = this.spec.fairing;
    if (this.fairingAttached && f) {
      if (f.sepTime !== undefined) after(f.sepTime, 0);
      else if (f.sepAfterIgnition) {
        const ruleStage = this.stages.find((x) => x.spec.id === f.sepAfterIgnition!.stage);
        if (ruleStage?.ignited) after(ruleStage.ignitionTime + f.sepAfterIgnition.delay, 0);
      }
    }
    return next;
  }

  /** Whether an engine burns at `t`, past its start-up: the thrust the stack is trimmed with. There is none between two stages. */
  inThrust(t: number): boolean {
    const st = this.active, hot = this.hotStage();
    const up = (e: EngineSpec, since: number) => t - since >= engineStartupS(e);
    return (!!st && st.ignited && !st.cutoff && !st.burnedOut && up(st.spec.engine, st.startTime))
      || (!!st && st.boosters.some((b) => b.attached && b.ignited && !b.burnedOut && up(b.spec.engine, b.startTime)))
      || (!!hot && hot.ignited && !hot.cutoff && !hot.burnedOut && up(hot.spec.engine, hot.startTime));
  }

  /** The stage's core was shut down (or ran dry) and is still tailing off at `t`. */
  coreTailingOff(st: StageState, t: number): boolean {
    return st.ignited && (st.cutoff || st.burnedOut) && st.stopLevel > 0 && st.engineFraction > 0
      && this.usablePropellant(st) > 0 && inTailoff(st.spec.engine, st.cutoffTime, t);
  }
  /** The strap-on group ran dry and is still tailing off at `t`. */
  boosterTailingOff(b: BoosterState, t: number): boolean {
    return b.burnedOut && b.stopLevel > 0 && this.usableBoosterPropellant(b) > 0 && inTailoff(b.spec.engine, b.burnoutTime, t);
  }

  /**
   * Propellant an engine running at `flow` kg/s still burns in its tail-off, kg.
   * The depletion sensor shuts the engine down with this much aboard, so the
   * tail-off runs on real propellant and ends with the tanks empty.
   */
  static tailoffReserve(e: EngineSpec, flow: number): number {
    return flow * engineTailoffS(e) * (1 - Math.exp(-TAILOFF_SPAN));
  }

  /**
   * The depletion sensor: the usable propellant is at the tail-off reserve, or within `flow × 1e-6` s of it. The slack is
   * the one the six-DOF's split at the propellant boundary uses (`Simulation.stepFlight`), so that a step landed on the
   * boundary trips the sensor and is not missed by the rounding of the landing (plan S20-WL, group (k), U).
   */
  private static depleted(usable: number, e: EngineSpec, flow: number): boolean {
    return usable <= VehicleModel.tailoffReserve(e, flow) + flow * 1e-6;
  }

  /**
   * An engine of the active stage (or one of its boosters) is spinning up or
   * tailing off at `t` — the thrust is changing faster than the ascent's normal
   * step resolves.
   */
  inTransient(t: number): boolean {
    const st = this.active;
    if (!st) return false;
    const e = st.spec.engine;
    if (st.ignited && !st.cutoff && !st.burnedOut && t - st.startTime < engineStartupS(e)) return true;
    if (this.coreTailingOff(st, t)) return true;
    for (const b of st.boosters) {
      if (!b.attached || !b.ignited) continue;
      if (!b.burnedOut && t - b.startTime < engineStartupS(b.spec.engine)) return true;
      if (this.boosterTailingOff(b, t)) return true;
    }
    const hot = this.hotStage();
    if (hot && !hot.cutoff && !hot.burnedOut && t - hot.startTime < engineStartupS(hot.spec.engine)) return true;
    return false;
  }

  /**
   * Velocity the active core's tail-off still adds after `t`, m/s along the
   * thrust axis, at ambient pressure `p` and stack mass `mass`: all of it if
   * the core were shut down at `t` from the level it ran at on the last step,
   * what is left of it if it is already tailing off. This is what a cut-off
   * has to anticipate — real ascent guidance subtracts the tail-off impulse
   * from its cut-off target in exactly this way — and what the orbit a cut-off
   * leaves behind is measured with.
   */
  tailoffDeltaV(t: number, p: number, mass: number): number {
    const st = this.active;
    if (!st || !(mass > 0) || !st.ignited || !(st.engineFraction > 0)) return 0;
    const e = st.spec.engine;
    const tau = engineTailoffS(e);
    let level: number;
    let from: number;
    if (!st.cutoff && !st.burnedOut) {
      level = st.level;
      from = 0;
    } else if (this.coreTailingOff(st, t)) {
      level = st.stopLevel;
      from = Math.max(0, t - st.cutoffTime) / tau;
    } else return 0;
    if (!(level > 0) || !(from < TAILOFF_SPAN)) return 0;
    return VehicleModel.enginesRunning(st) * tailoffImpulse(e, p, level, tau, from) / mass;
  }

  /** Consume propellant for dt seconds at the given conditions. Returns burnout flags. */
  consume(t: number, throttleCmd: number, dt: number): { coreBurnout: boolean; boosterBurnout: BoosterState[]; hotIgnition?: StageState } {
    const st = this.active;
    const res: { coreBurnout: boolean; boosterBurnout: BoosterState[]; hotIgnition?: StageState } = { coreBurnout: false, boosterBurnout: [] };
    if (!st) return res;
    const e = st.spec.engine;
    const n = VehicleModel.enginesRunning(st);
    if (throttleCmd > 0 && st.ignited && !st.cutoff && !st.burnedOut && st.engineFraction > 0) {
      let thr = Math.min(throttleCmd, this.coreProgramme(st, t, dt));
      const minT = e.solid ? 1 : e.minThrottle ?? 1;
      thr = Math.max(minT, Math.min(1, thr));
      let profile = 1;
      if (e.solid) profile = this.solidProfileFor(st);
      const level = VehicleModel.withinTank(thr * profile * startupFactor(e, t - st.startTime, dt), this.usablePropellant(st), n * engineMassFlow(e), dt);
      st.level = level;
      const flow = n * engineMassFlow(e) * level;
      st.propellant -= flow * dt;
      st.commandClock += thr * dt;
      // the stage above is due to light through the truss (`StageSpec.hotStage`)
      const light = this.hotLightAt(st);
      if (light !== undefined && st.commandClock >= light - 1e-9) res.hotIgnition = this.stages[st.index + 1];
      // Shut down by command (`StageSpec.cutoffAt`) with propellant aboard, as
      // the R-7 core is at GK-2, or by the depletion sensor with the tail-off's.
      if (st.spec.cutoffAt !== undefined && st.commandClock >= st.spec.cutoffAt - 1e-9 && this.usablePropellant(st) > VehicleModel.tailoffReserve(e, flow)) {
        st.burnedOut = true;
        st.cutoffTime = t + dt;
        st.stopLevel = level;
        res.coreBurnout = true;
      } else if (VehicleModel.depleted(this.usablePropellant(st), e, flow)) {
        st.propellant = Math.max(st.propellant, st.index === 0 ? this.recoveryReserve * st.spec.propellantMass : 0);
        st.burnedOut = true;
        st.cutoffTime = t + dt;
        // The sensor trips within a step of the reserve, so scale the tail-off
        // to burn exactly what is left.
        const perLevel = VehicleModel.tailoffReserve(e, n * engineMassFlow(e));
        st.stopLevel = perLevel > 0 ? Math.min(level, this.usablePropellant(st) / perLevel) : 0;
        res.coreBurnout = true;
      }
    } else if (this.coreTailingOff(st, t)) {
      const level = this.coreTailLevel(st, t, dt);
      st.propellant -= Math.min(this.usablePropellant(st), n * engineMassFlow(e) * level * dt);
      st.level = 0;
    } else {
      st.level = 0;
    }
    for (const b of st.boosters) {
      if (!b.attached || !b.ignited) continue;
      const be = b.spec.engine;
      const nb = be.count;
      if (!b.burnedOut) {
        if (!(throttleCmd > 0)) { b.level = 0; continue; }
        let profile = 1;
        if (be.solid) profile = this.solidProfileForBooster(b);
        const cmd = be.solid ? 1 : Math.max(be.minThrottle ?? 1, Math.min(1, throttleCmd));
        const thr = Math.min(cmd * boosterStepLevel(b.spec, b.commandClock), this.boosterFinalLevel(b));
        const level = VehicleModel.withinTank(thr * profile * startupFactor(be, t - b.startTime, dt), this.usableBoosterPropellant(b), nb * engineMassFlow(be), dt);
        b.level = level;
        const flow = nb * engineMassFlow(be) * level;
        b.propellant -= flow * dt;
        b.commandClock += cmd * dt;
        // Shut down by command (a level-0 thrust step) with propellant still aboard,
        // as Soyuz-2's strap-ons are, or by the depletion sensor.
        if (b.commandClock >= boosterCutoffAt(b.spec) - 1e-9) {
          b.burnedOut = true;
          b.burnoutTime = t + dt;
          b.stopLevel = level;
          res.boosterBurnout.push(b);
        } else if (VehicleModel.depleted(this.usableBoosterPropellant(b), be, flow)) {
          b.propellant = Math.max(b.propellant, this.boosterRecoveryReserve * b.spec.propellantMass);
          b.burnedOut = true;
          b.burnoutTime = t + dt;
          const perLevel = VehicleModel.tailoffReserve(be, nb * engineMassFlow(be));
          b.stopLevel = perLevel > 0 ? Math.min(level, this.usableBoosterPropellant(b) / perLevel) : 0;
          res.boosterBurnout.push(b);
        }
      } else if (this.boosterTailingOff(b, t)) {
        const level = this.boosterTailLevel(b, t, dt);
        b.propellant -= Math.min(this.usableBoosterPropellant(b), nb * engineMassFlow(be) * level * dt);
        b.level = 0;
      }
    }
    // a hot stage lit above this one burns from its own tanks
    const hot = this.hotStage();
    if (hot) {
      const he = hot.spec.engine, nh = VehicleModel.enginesRunning(hot);
      const h = this.hotStageLevel(hot, t, throttleCmd, dt);
      const flow = nh * engineMassFlow(he) * h.level;
      if (h.burning) {
        hot.level = h.level;
        hot.propellant -= flow * dt;
        hot.commandClock += h.thr * dt;
        if (VehicleModel.depleted(this.usablePropellant(hot), he, flow)) {
          hot.burnedOut = true;
          hot.cutoffTime = t + dt;
          const perLevel = VehicleModel.tailoffReserve(he, nh * engineMassFlow(he));
          hot.stopLevel = perLevel > 0 ? Math.min(h.level, this.usablePropellant(hot) / perLevel) : 0;
        }
      } else {
        hot.propellant -= Math.min(this.usablePropellant(hot), flow * dt);
        hot.level = 0;
      }
    }
    return res;
  }

  igniteStage(st: StageState, t: number): void {
    if (!st.ignited) {
      st.ignitionTime = t;
      st.commandClock = t;
    }
    st.ignited = true;
    st.cutoff = false;
    st.ignitions += 1;
    st.startTime = t;
  }
  /**
   * The run on the pad (`VehicleSpec.padBurnS`, the R-7's at intermediate
   * levels): `padBurnS` seconds of full flow taken off the first stage and its
   * lit liquid strap-ons at ignition, before the modelled burn. One rule for the
   * flight (`Simulation`) and for the design warning's hold-down replay.
   */
  takePadRun(padBurnS: number): void {
    const st0 = this.stages[0];
    if (!(padBurnS > 0) || st0.spec.engine.solid) return;
    st0.propellant = Math.max(0, st0.propellant - padBurnS * st0.spec.engine.count * engineMassFlow(st0.spec.engine));
    for (const b of st0.boosters) if (b.ignited) b.propellant = Math.max(0, b.propellant - padBurnS * b.spec.engine.count * engineMassFlow(b.spec.engine));
  }
  /**
   * Light a strap-on group. Without a time the motor is taken as already at
   * full thrust (a fixture that is not flying the start-up).
   */
  igniteBooster(b: BoosterState, t = -Infinity): void {
    b.ignited = true;
    b.startTime = t;
    b.commandClock = Number.isFinite(t) ? t : 0;
  }
  /**
   * The engine starts thrusting now rather than at ignition: an orbital burn
   * that was lit and then held at zero throttle until its attitude was right
   * spins up when it actually opens the valves.
   */
  markStart(st: StageState, t: number): void {
    st.startTime = t;
  }
  cutoffStage(st: StageState, t: number): void {
    if (st.ignited && !st.cutoff) {
      st.cutoff = true;
      // A stage that ran dry is already tailing off from its depletion time.
      if (!st.burnedOut) {
        st.cutoffTime = t;
        st.stopLevel = st.level;
      }
    }
  }
  jettisonBooster(b: BoosterState, t: number): void {
    b.attached = false;
    b.burnoutTime = t;
  }
  separateStage(st: StageState, t: number): void {
    st.attached = false;
    st.sepTime = t;
    for (const b of st.boosters) b.attached = false;
    if (this.activeIndex === st.index) this.activeIndex = st.index + 1;
  }
  jettisonFairing(): void {
    this.fairingAttached = false;
  }

  /** Whether the active stage can still produce thrust (has usable propellant and engines). */
  activeHasPropellant(): boolean {
    const st = this.active;
    if (!st) return false;
    return this.usablePropellant(st) > 0 && st.engineFraction > 0 && !st.burnedOut;
  }

  /** How long a stage's strap-ons have burnt, s, read from what the groups still aboard have used: the one that was lit first counts. */
  static strapOnsLitFor(st: StageState): number {
    let lit = 0;
    for (const b of st.boosters) if (b.attached) lit = Math.max(lit, (b.spec.propellantMass - b.propellant) / (b.spec.engine.count * engineMassFlow(b.spec.engine)));
    return lit;
  }

  /** What a stage's drop tank (`StageSpec.dropTank`) still holds of the stage's `usable` kg, with the tank's own mass; none once it is off. An empty one is off with the flight's next step. */
  static dropTankLeft(st: StageState, usable: number): { propellant: number; mass: number } | undefined {
    const tank = st.spec.dropTank, propellant = tank ? Math.max(0, st.propellant - (st.spec.propellantMass - tank.propellant)) : 0;
    return tank && propellant < usable ? { propellant, mass: tank.mass } : undefined;
  }

  /** What the stretches of `settingsAhead` give a stack of `mass` kg at the exhaust speed `ve`, m/s, and how long they last at the engines' full `flow`, kg/s. */
  static settingsDeltaV(set: readonly BurnStretch[], mass: number, ve: number, flow = 0): { dv: number; time: number; dropped: number } {
    let dv = 0, time = 0, dropped = 0;
    for (const s of set) {
      dv += ve * Math.log(mass / (mass - s.propellant));
      time += s.propellant > 0 ? s.propellant / (flow * s.level) : 0;
      mass -= s.propellant + s.drops; dropped += s.drops;
    }
    return { dv, time, dropped };
  }

  /**
   * Ideal remaining delta-v (vacuum Isp, no losses) from the current state,
   * summing the active stage and all stages above it.
   *
   * Two things this has to get right, because both are worth 5–19 % on a
   * booster-equipped launcher (audit item B13):
   *
   * - **Strap-ons are a separate phase, not a bigger tank.** Lumping the booster
   *   and core propellant into one burn at a flow-weighted Isp makes the core
   *   carry the booster dry mass until the *combined* load is gone, which on
   *   Ariane 64 is 52 t of empty P120C casings dragged through the whole Vulcain
   *   burn — 2 272 m/s of pure fiction. The burn is split at booster burnout:
   *   during the parallel phase the core consumes coreFlow/(coreFlow+boosterFlow)
   *   of the flow, the booster casings are dropped, and the core finishes alone.
   *   A core that is throttled back beside its strap-ons (Angara-A5's, Falcon
   *   Heavy's) consumes less, and has the rest to burn without the casings: at
   *   full thrust the sum of Angara-A5's three stages was 610 m/s short
   *   with 24.5 t on them and 960 with nothing.
   * - **The fairing comes off.** `totalMass()` includes it and the old walk never
   *   subtracted it, so every launcher carried 1–3.5 t of jettisoned composite to
   *   orbit. It is dropped where it really is: during the burn of the stage above
   *   the first, i.e. at the first staging boundary this walk crosses.
   */
  deltaVRemaining(): number {
    const act = this.active;
    if (!act) return 0;
    let dv = 0;
    let mass = this.totalMass();
    // a crewed Soyuz's escape tower goes before the fairing does (`escapeTowerMass`)
    let fairing = this.fairingAttached && this.spec.fairing ? this.spec.fairing.mass + this.escapeTowerMass : 0;
    const stagesAbove = this.stages.filter((s) => s.attached && s.index >= act.index && !s.spec.isSpacecraft);
    // The fairing is jettisoned a minute or so into the second stage's burn. If
    // the walk starts above the first stage the jettison is already imminent, so
    // it is dropped before the first stage of the walk rather than after it.
    if (fairing > 0 && act.index > 0) {
      mass -= fairing;
      fairing = 0;
    }
    for (const st of stagesAbove) {
      const e = st.spec.engine;
      const coreProp = this.usablePropellant(st);
      const veCore = G0 * e.ispVac;
      let boosterProp = 0;
      let boosterFlow = 0;
      let boosterDry = 0;
      let boosterVe = veCore;
      if (st.index === act.index) {
        for (const b of st.boosters) {
          if (!b.attached) continue;
          boosterProp += this.usableBoosterPropellant(b) * b.spec.count;
          boosterFlow += b.spec.count * b.spec.engine.count * engineMassFlow(b.spec.engine);
          boosterDry += (b.spec.dryMass + (b.propellant - this.usableBoosterPropellant(b))) * b.spec.count;
        }
        if (boosterProp > 0) boosterVe = G0 * st.boosters[0].spec.engine.ispVac;
      }
      const coreFlow = Math.max(1e-9, e.count * st.engineFraction * engineMassFlow(e));
      if (boosterProp > 0 && boosterFlow > 0) {
        // --- parallel phase: both burn until the strap-ons run dry
        const tPar = boosterProp / boosterFlow;
        const coreInPar = Math.min(coreProp, coreFlow * coreTimeBeside(st.spec, VehicleModel.strapOnsLitFor(st), tPar));
        const burned = boosterProp + coreInPar;
        const ve = st.spec.throttleWithBoosters === undefined ? (coreFlow * veCore + boosterFlow * boosterVe) / (coreFlow + boosterFlow) : (coreInPar * veCore + boosterProp * boosterVe) / burned;
        if (mass > burned) dv += ve * Math.log(mass / (mass - burned));
        mass -= burned + boosterDry;
        // --- core-only phase
        const coreLeft = coreProp - coreInPar;
        if (coreLeft > 0 && mass > coreLeft) dv += veCore * Math.log(mass / (mass - coreLeft));
        mass -= coreLeft;
      } else if (coreProp > 0 && mass > coreProp) {
        const tank = VehicleModel.dropTankLeft(st, coreProp), set = tank ? [] : VehicleModel.settingsAhead(st, coreProp);
        if (set.length) {
          const burn = VehicleModel.settingsDeltaV(set, mass, veCore);
          dv += burn.dv;
          mass -= coreProp;
        } else if (tank) {
          dv += veCore * Math.log(mass / (mass - tank.propellant));
          mass -= tank.propellant + tank.mass;
          dv += veCore * Math.log(mass / (mass - (coreProp - tank.propellant)));
          mass -= coreProp - tank.propellant - tank.mass;
        } else {
          dv += veCore * Math.log(mass / (mass - coreProp));
          mass -= coreProp;
        }
      } else {
        mass -= coreProp;
      }
      mass -= st.spec.dryMass + (st.propellant - coreProp);
      if (fairing > 0) {
        mass -= fairing;
        fairing = 0;
      }
    }
    return dv;
  }

  /**
   * Estimated burn time (s) needed to deliver `dv` m/s of ideal delta-v from the
   * current state, walking through the remaining stages (includes staging gaps).
   * From stage `from` on, where the ones under it are about to go: they are left out with their mass.
   */
  burnTimeFor(dv: number, includeSpacecraft = false, from = 0): number {
    const act = this.active;
    if (!act) return 0;
    let mass = this.totalMass();
    for (const st of this.stages) if (st.attached && st.index < act.index) mass -= st.spec.dryMass + st.propellant;
    let dvRem = Math.max(0, dv);
    let t = 0;
    for (const st of this.stages) if (st.attached && st.index >= act.index && st.index < from) mass -= st.spec.dryMass + st.propellant;
    const stagesAbove = this.stages.filter((s) => s.attached && s.index >= Math.max(act.index, from) && (includeSpacecraft || !s.spec.isSpacecraft));
    for (const st of stagesAbove) {
      const e = st.spec.engine;
      let prop = this.usablePropellant(st);
      let flow = e.count * st.engineFraction * engineMassFlow(e);
      let isp = e.ispVac;
      let boosterDry = 0;
      if (st.index === act.index) {
        let bProp = 0, bFlow = 0;
        for (const b of st.boosters) {
          if (!b.attached) continue;
          bProp += this.usableBoosterPropellant(b) * b.spec.count;
          bFlow += b.spec.count * b.spec.engine.count * engineMassFlow(b.spec.engine);
          boosterDry += (b.spec.dryMass + (b.propellant - this.usableBoosterPropellant(b))) * b.spec.count;
        }
        if (bProp > 0) {
          isp = (flow * e.ispVac + bFlow * st.boosters[0].spec.engine.ispVac) / (flow + bFlow);
          prop += bProp;
          flow += bFlow;
        }
      }
      if (flow <= 0 || prop <= 0) {
        mass -= st.spec.dryMass + st.propellant + boosterDry;
        t += 5;
        continue;
      }
      const ve = G0 * isp;
      const tank = VehicleModel.dropTankLeft(st, prop), set = tank || prop > this.usablePropellant(st) ? [] : VehicleModel.settingsAhead(st, prop);
      if (set.length) {
        let dropped = 0;
        for (const s of set) {
          const gives = ve * Math.log(mass / (mass - s.propellant));
          if (gives >= dvRem) return t + (mass / (flow * s.level)) * (1 - Math.exp(-dvRem / ve));
          t += s.propellant / (flow * s.level);
          dvRem -= gives;
          mass -= s.propellant + s.drops; dropped += s.drops;
        }
        t += 6; // staging gap
        mass -= st.spec.dryMass - dropped + (st.propellant - prop);
        continue;
      }
      if (tank) {
        const dvTank = ve * Math.log(mass / (mass - tank.propellant));
        if (dvTank < dvRem) {
          t += tank.propellant / flow;
          dvRem -= dvTank;
          mass -= tank.propellant + tank.mass;
          prop -= tank.propellant;
          boosterDry = -tank.mass;
        }
      }
      const dvStage = ve * Math.log(mass / (mass - prop));
      if (dvStage >= dvRem) {
        t += (mass / flow) * (1 - Math.exp(-dvRem / ve));
        return t;
      }
      t += prop / flow + 6; // staging gap
      dvRem -= dvStage;
      mass -= prop + boosterDry + st.spec.dryMass + (st.propellant - this.usablePropellant(st));
    }
    // out of stages: extrapolate with the last stage's acceleration
    return t + dvRem / 10;
  }

  /** Remaining full-throttle burn time of the active stage including attached boosters, s. */
  stageBurnTimeLeft(): number {
    const st = this.active;
    if (!st) return 0;
    const e = st.spec.engine;
    let prop = this.usablePropellant(st);
    let flow = e.count * st.engineFraction * engineMassFlow(e);
    let tBoost = 0;
    for (const b of st.boosters) {
      if (!b.attached || !b.ignited || b.burnedOut) continue;
      const f = b.spec.count * b.spec.engine.count * engineMassFlow(b.spec.engine);
      tBoost = Math.max(tBoost, this.usableBoosterPropellant(b) * b.spec.count / f);
    }
    const tCore = flow > 0 ? prop / flow : 0;
    return Math.max(tCore, tBoost);
  }

  /** Thrust acceleration of the next launcher stage at its ignition, m/s^2 (-1 if none). */
  nextStageAccel(): number {
    const st = this.active;
    if (!st) return -1;
    const next = this.stages[st.index + 1];
    if (!next || next.spec.isSpacecraft) return -1;
    let mass = 0;
    for (const s of this.stages) if (s.attached && s.index > st.index && !s.spec.isSpacecraft) mass += s.spec.dryMass + s.propellant;
    for (const s of this.stages) if (s.attached && s.spec.isSpacecraft) mass += s.spec.dryMass + s.propellant;
    mass += this.payloadMass;
    if (this.fairingAttached && this.spec.fairing) mass += this.spec.fairing.mass;
    return (next.spec.engine.count * next.spec.engine.thrustVac) / Math.max(1, mass);
  }

  /** Ideal delta-v of the spacecraft's own propulsion, m/s. */
  spacecraftDeltaV(): number {
    const sc = this.stages.find((s) => s.spec.isSpacecraft && s.attached);
    if (!sc) return 0;
    const m0 = sc.spec.dryMass + sc.propellant;
    return G0 * sc.spec.engine.ispVac * Math.log(m0 / sc.spec.dryMass);
  }

  /** Snapshot for UI display. */
  summary(): { stage: string; propellantFraction: number; stagesLeft: number } {
    const st = this.active;
    if (!st) return { stage: '—', propellantFraction: 0, stagesLeft: 0 };
    return {
      stage: st.spec.name,
      propellantFraction: st.spec.propellantMass > 0 ? st.propellant / st.spec.propellantMass : 0,
      stagesLeft: this.stages.length - st.index,
    };
  }
}

/** Ideal total delta-v of a vehicle spec for a payload (vacuum Isp, serial staging). */
export function idealDeltaV(spec: VehicleSpec, payloadMass: number): number {
  const vm = new VehicleModel(spec, payloadMass);
  return vm.deltaVRemaining();
}

/** Liftoff mass for a payload. */
export function liftoffMass(spec: VehicleSpec, payloadMass: number): number {
  return new VehicleModel(spec, payloadMass).totalMass();
}

/**
 * Sea-level liftoff thrust (all ground-lit engines), N.
 *
 * A solid motor's `thrustSL` is its *mean* thrust, so the thrust it actually
 * makes at t = 0 is the start of its thrust history — `solidLevel(e, 0)`, the
 * head of the falling ramp or the first point of its published curve (not
 * always its highest) — flown as a level through the thrust law (the air takes
 * p₀·A_e off that thrust, not a share of it). That
 * applies to a solid FIRST STAGE (Vega-C's P120C, PSLV's S139) exactly as it
 * does to a strap-on; the earlier form of this function applied it only to
 * boosters, so every solid-first-stage vehicle reported a liftoff thrust 20 %
 * (now up to 52 %) below the one it lifts off with, and the fleet T/W check was
 * measuring the wrong number for them.
 */
export function liftoffThrust(spec: VehicleSpec): number {
  const st = spec.stages[0];
  const core = st.engine;
  let T = core.count * engineThrustAt(core, P0, core.solid ? solidLevel(core, 0) : 1);
  for (const b of st.boosters ?? []) {
    if ((b.igniteAt ?? 0) > 0) continue;
    T += b.count * b.engine.count * engineThrustAt(b.engine, P0, b.engine.solid ? solidLevel(b.engine, 0) : 1);
  }
  return T;
}

/**
 * Explicit ascent guidance (roadmap G01): the Space Shuttle's Powered Explicit
 * Guidance and the Saturn V's Iterative Guidance Mode, for the stages that fly
 * out of the atmosphere into the insertion orbit.
 *
 * Both steer by the linear tangent law, the thrust direction
 *
 *   i_F(t) = unit(λ + λ̇·(t − t_λ)),
 *
 * whose small rotation leaves the velocity gained along λ (with t_λ = J/L) and
 * spends it on the position: λ̇ is what the terminal altitude and plane still
 * need. Both know the stages left — each stage's acceleration, exhaust velocity
 * and burn time, the acceleration ceiling, the staging gaps — through the thrust
 * integrals
 *
 *   L = ∫a dt,  J = ∫t·a dt,  S = ∫∫a,  Q = ∫∫t·a
 *
 * (Jaggers, *An Explicit Solution to the Exoatmospheric Powered Flight Guidance
 * and Trajectory Optimization Problem for Rocket Propelled Vehicles*, AIAA
 * 77-1051, 1977; Chandler & Smith, *Development of the Iterative Guidance Mode
 * with its Application to Various Vehicles and Missions*, J. Spacecraft 4,
 * 1967). They differ in how they know where they are going:
 *
 * - **PEG** carries the velocity to be gained v_go between cycles and corrects
 *   it with a prediction of the cut-off state — here integrated numerically,
 *   J2 gravity and the thrust law together — so its target is met in the
 *   gravity field the six-DOF flight flies in (the predictor–corrector of the
 *   Shuttle's Unified Powered Flight Guidance). The point-mass ascent flies
 *   spherical gravity until D-51; its cut-off moves by under 0.2 km for that.
 * - **IGM** solves in closed form in a terminal frame at the predicted cut-off
 *   point, with gravity taken as the mean of its value now and at the target,
 *   and the central angle to go estimated from the mean speed; in its last
 *   seconds it steers on the velocity alone (the Saturn's "χ̃ mode").
 *
 * The target is the insertion orbit's perigee: its radius, the perigee speed of
 * the insertion ellipse, a flight-path angle of zero, in the plane of the
 * mission's inclination through the vehicle's position. Near where the latitude
 * equals the inclination, which a minimum-inclination ascent passes, that plane is
 * ill-defined and jumps from one side to the other: the laws are given one that
 * turns toward it no faster than PLANE_TURN_RATE. The cut-off itself is still the
 * ascent's (src/physics/sim/ascent.ts).
 */
import { MU_EARTH, R_EARTH } from './constants';
import type { FlightEarth } from './flight-earth';
import { add, cross, dot, norm, normalize, rotateAxis, scale, slerpLimited, sub, v3, type Vec3 } from './vec3';
import { elementsFromState } from './orbital';
import { engineMassFlow, type HeldBurn, heldFrom, VehicleModel } from './vehicle';

/**
 * The fastest the target plane turns, rad/s (0.025 deg/s). The plane through the vehicle's position turns by about 0.02 deg/s
 * on the way into a plane (H3 to a sun-synchronous orbit) and is then the target to the bit; where it is ill-defined it jumps
 * by degrees, and is followed at this rate.
 */
export const PLANE_TURN_RATE = 0.025 * Math.PI / 180;

/** The unit vector `from` turned toward `to` by at most `max`, rad; `to` itself, to the bit, where that reaches it (`slerpLimited` normalises it again). */
export function turnedToward(from: Vec3, to: Vec3, max: number): Vec3 {
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(from, to))));
  if (!(angle > max)) return to;
  const s = Math.sin(angle);
  // opposite vectors have no one way between them, and no flight gives them
  return s > 1e-12 ? normalize(add(scale(from, Math.sin(angle - max) / s), scale(to, Math.sin(max) / s))) : to;
}

export type ExplicitLaw = 'peg' | 'igm';
/** A stretch of the burn ahead: constant thrust (the acceleration growing as the mass falls), constant acceleration (throttled at the ceiling), or a coast. */
export interface BurnSegment { kind: 'thrust' | 'accel' | 'coast'; a0: number; ve: number; tb: number; /** the stage it burns */ stage?: number }
export interface ThrustIntegrals { L: number; J: number; S: number; Q: number }

/** Seconds of t_go under which the laws stop re-solving and fly their last solution (PEG) or the velocity alone (IGM). */
export const PEG_TERMINAL_S = 8;
export const IGM_CHI_TILDE_S = 20;
export const IGM_TERMINAL_S = 3;
/** The command's low-pass filter, in guidance cycles. */
const FILTER_CYCLES = 2;
/** Seconds between two of the law's events about handing back and taking over. */
const EVENT_QUIET_S = 20;
/** Out of the atmosphere: the dynamic pressure, Pa, and the altitude, m, under and over which the laws may take over from the first stage. */
export const ENGAGE_Q_PA = 100;
export const ENGAGE_ALTITUDE_M = 70e3;
/** The largest steering the position constraint may add to the velocity's direction, rad: a long burn on weak stages climbs steeply first and turns over late. */
const MAX_TURN = 1.2;

// ------------------------------------------------------------------ the stages left
/**
 * The burn ahead, walking the stages still to fly as `VehicleModel.burnTimeFor`
 * does (the weak final stage left out when the ascent does not fly it): each
 * stage at vacuum thrust (the last at the share `last` holds it to) from its mass at ignition, capped at `maxAccel`, with
 * its staging gap, less what of it has been coasted by `t`. Null while strap-ons still burn: the laws take over after them.
 */
export function burnProfile(vehicle: VehicleModel, t: number, opts: { excludeWeakFinal: boolean; maxAccel: number; last?: HeldBurn }): BurnSegment[] | null {
  const act = vehicle.active;
  if (!act) return null;
  if (act.boosters.some((b) => b.attached && b.ignited && !b.burnedOut)) return null;
  let mass = vehicle.totalMass();
  // strap-ons burnt out and not yet let go
  for (const b of act.boosters) if (b.attached) mass -= (b.spec.dryMass + b.propellant) * b.spec.count;
  let fairing = vehicle.fairingAttached && vehicle.spec.fairing ? vehicle.spec.fairing.mass + vehicle.escapeTowerMass : 0;
  if (fairing > 0 && act.index > 0) { mass -= fairing; fairing = 0; }
  const out: BurnSegment[] = [];
  const stages = vehicle.stages.filter((s) => s.attached && s.index >= act.index && !s.spec.isSpacecraft
    && !(opts.excludeWeakFinal && s.index === vehicle.lastLauncherIndex && s.index !== act.index));
  for (const st of stages) {
    // The gap before a stage lights.
    // A hot-staged stage lights before the one below has gone: no gap.
    const below = vehicle.stages[st.index - 1], light = st.spec.ignitionDelay ?? 2, part = st.spec.sepDelay ?? 2;
    if (st !== act) out.push({ kind: 'coast', a0: 0, ve: 0, tb: st.spec.hotStage ? 0 : Math.max(0, part - (below === act && (act.cutoff || act.burnedOut) ? t - act.cutoffTime : 0)) + light });
    else if (!st.ignited) out.push({ kind: 'coast', a0: 0, ve: 0, tb: Math.max(0, light - (below && !below.attached ? t - below.sepTime : 0)) });
    const e = st.spec.engine, held = st.index === vehicle.lastLauncherIndex && st.index > 0 ? opts.last : undefined, level = e.count * st.engineFraction * (held && held.from === undefined ? held.share : 1);
    const flow = level * engineMassFlow(e), thrust = level * e.thrustVac;
    // a stage cut off by its clock (`cutoffAt`, which runs at the throttle) leaves the rest of its load in it
    const commanded = st.spec.cutoffAt === undefined ? Infinity : Math.max(0, st.spec.cutoffAt - (st.ignited ? st.commandClock : t + out.reduce((sum, g) => sum + g.tb, 0))) * e.count * st.engineFraction * engineMassFlow(e);
    const usable = vehicle.usablePropellant(st), prop = st.cutoff || st.burnedOut ? 0 : Math.min(usable, commanded);
    if (flow > 0 && prop > 0 && mass > prop) {
      const ve = thrust / flow, cap = opts.maxAccel > 0 ? opts.maxAccel : Infinity;
      let full = mass, left = prop;
      // one stretch at full thrust, or those of the stage's programme (`VehicleModel.settingsAhead`, `burnStretches`)
      const set = VehicleModel.settingsAhead(st, usable), lit = st.ignited ? t : t + out.reduce((sum, g) => sum + g.tb, 0);
      const stretches = set.length ? set : VehicleModel.burnStretches(st, t, usable, flow, vehicle.throttleUp(st));
      for (const s of held?.from !== undefined ? heldFrom(stretches, flow, held.from - lit, held.share) : stretches) {
        const burnt = Math.min(s.propellant, left), rate = flow * s.level, a0 = thrust * s.level / full, tb = burnt / rate;
        if (!(burnt > 0)) { full -= s.drops; continue; }
        if (a0 >= cap) {
          out.push({ kind: 'accel', a0: cap, ve, tb: ve / cap * Math.log(full / (full - burnt)), stage: st.index });
        } else {
          const tCap = cap < Infinity ? (ve / a0) * (1 - a0 / cap) : Infinity;
          if (tCap < tb) {
            out.push({ kind: 'thrust', a0, ve, tb: tCap, stage: st.index });
            const m = full - rate * tCap, p = burnt - rate * tCap;
            out.push({ kind: 'accel', a0: cap, ve, tb: ve / cap * Math.log(m / (m - p)), stage: st.index });
          } else out.push({ kind: 'thrust', a0, ve, tb, stage: st.index });
        }
        full -= burnt + s.drops; left -= burnt;
      }
    }
    mass -= prop + st.spec.dryMass + (st.propellant - prop);
    if (fairing > 0) { mass -= fairing; fairing = 0; }
  }
  return out;
}

/** The velocity the profile can still give, m/s. */
export function profileDeltaV(profile: readonly BurnSegment[]): number {
  return profile.reduce((sum, s) => sum + segment(s, s.tb).L, 0);
}

/** One segment's integrals over its first T seconds (local time). */
function segment(s: BurnSegment, T: number): { L: number; J: number; H: number } {
  if (s.kind === 'coast' || T <= 0) return { L: 0, J: 0, H: 0 };
  if (s.kind === 'accel') return { L: s.a0 * T, J: s.a0 * T * T / 2, H: s.a0 * T * T * T / 3 };
  const tau = s.ve / s.a0, L = -s.ve * Math.log(Math.max(1e-12, 1 - T / tau));
  const J = tau * L - s.ve * T;
  return { L, J, H: tau * J - s.ve * T * T / 2 };
}

/** L, J, S, Q over [0, T] of the profile (S = T·L − J and Q = T·J − H, H = ∫t²·a). */
export function thrustIntegrals(profile: readonly BurnSegment[], T: number): ThrustIntegrals {
  let L = 0, J = 0, H = 0, t0 = 0;
  for (const s of profile) {
    if (t0 >= T) break;
    const dt = Math.min(s.tb, T - t0), g = segment(s, dt);
    H += g.H + 2 * t0 * g.J + t0 * t0 * g.L;
    J += g.J + t0 * g.L;
    L += g.L;
    t0 += s.tb;
  }
  return { L, J, S: T * L - J, Q: T * J - H };
}

/** How long the profile takes to give `dv` of velocity, s; `short` with its deficit when it cannot. */
export function timeToGain(profile: readonly BurnSegment[], dv: number): { t: number; short: boolean; deficit: number } {
  let t = 0, got = 0;
  for (const s of profile) {
    if (s.kind === 'coast') { t += s.tb; continue; }
    const full = segment(s, s.tb).L;
    if (got + full >= dv) {
      const need = dv - got;
      return { t: t + (s.kind === 'accel' ? need / s.a0 : (s.ve / s.a0) * (1 - Math.exp(-need / s.ve))), short: false, deficit: 0 };
    }
    got += full; t += s.tb;
  }
  return { t, short: true, deficit: dv - got };
}

/** The thrust acceleration t seconds ahead, m/s². */
export function accelAt(profile: readonly BurnSegment[], t: number): number {
  let t0 = 0;
  for (const s of profile) {
    if (t < t0 + s.tb) {
      if (s.kind === 'coast') return 0;
      return s.kind === 'accel' ? s.a0 : s.a0 / (1 - (t - t0) / (s.ve / s.a0));
    }
    t0 += s.tb;
  }
  return 0;
}

// ------------------------------------------------------------------ the target
export interface InsertionTarget {
  /** radius and speed at cut-off, m and m/s; flight-path angle, rad */
  radius: number;
  speed: number;
  gamma: number;
  inclination: number;
}
/** The insertion orbit's perigee as the target: its radius, the ellipse's perigee speed, level. */
export function insertionTarget(insertionAltitude: number, insertionApoapsis: number, inclination: number, anomaly = 0): InsertionTarget {
  const rp = R_EARTH + insertionAltitude, ra = R_EARTH + insertionApoapsis;
  if (anomaly !== 0) {
    // the same ellipse, `anomaly` rad past its perigee
    const e = (ra - rp) / (ra + rp), p = rp * (1 + e), radius = p / (1 + e * Math.cos(anomaly)), h = Math.sqrt(MU_EARTH * p);
    const across = h / radius, out = MU_EARTH / h * e * Math.sin(anomaly);
    return { radius, speed: Math.hypot(across, out), gamma: Math.atan2(out, across), inclination };
  }
  return { radius: rp, speed: Math.sqrt(MU_EARTH * (2 / rp - 2 / (rp + ra))), gamma: 0, inclination };
}
const desiredVelocity = (target: InsertionTarget, rHat: Vec3, iy: Vec3): Vec3 =>
  scale(add(scale(rHat, Math.sin(target.gamma)), scale(normalize(cross(iy, rHat)), Math.cos(target.gamma))), target.speed);
const inPlane = (v: Vec3, iy: Vec3): Vec3 => normalize(sub(v, scale(iy, dot(v, iy))));

// ------------------------------------------------------------------ one solution
export interface LawInput {
  t: number; r: Vec3; v: Vec3; profile: readonly BurnSegment[]; target: InsertionTarget; iy: Vec3;
  /** where the nose is and the fastest it is swung, rad/s, which PEG's prediction flies; absent, the nose is on the law */
  nose?: Vec3; swingRate?: number;
}
export interface LawSolution {
  ok: boolean;
  reason?: 'short' | 'diverged';
  tGo: number;
  vGo: number;
  /** the cut-off state it predicts */
  rPredicted?: Vec3;
  vPredicted?: Vec3;
  /** |v_d − v_p| of the last correction (PEG), m/s */
  miss?: number;
  iterations: number;
  terminal: boolean;
  /** the steering law from this solution's time on */
  steer: (t: number) => Vec3;
}

/** The linear tangent law of one solution: λ, λ̇ and t_λ, from `t0`. */
function tangentLaw(t0: number, lambda: Vec3, lambdaDot: Vec3, tLambda: number): (t: number) => Vec3 {
  return (t: number) => normalize(add(lambda, scale(lambdaDot, t - t0 - tLambda)));
}

/** The nose on its way from `nose` to a law, swung no faster than `rate` rad/s; asked for at rising times. */
function followed(steer: (t: number) => Vec3, nose: Vec3, rate: number): (t: number) => Vec3 {
  let dir = nose, last = 0;
  return (t) => { dir = slerpLimited(dir, steer(t), rate * Math.max(0, t - last)); last = t; return dir; };
}

/** λ̇ from the position still to gain across λ, bounded so the law never turns more than `MAX_TURN` away from λ. */
function turnRate(rGo: Vec3, lambda: Vec3, I: ThrustIntegrals, tLambda: number, tGo: number): Vec3 {
  // Negative: thrust spent early moves the cut-off point further than thrust spent late.
  const denominator = I.Q - I.S * tLambda;
  if (!(Math.abs(denominator) > 1e-6)) return v3();
  let rate = scale(sub(rGo, scale(lambda, I.S)), 1 / denominator);
  rate = sub(rate, scale(lambda, dot(rate, lambda)));
  const reach = Math.max(tLambda, tGo - tLambda), size = norm(rate) * reach;
  return size > MAX_TURN ? scale(rate, MAX_TURN / size) : rate;
}

/**
 * The flight from (r, v) at the flight time `t0` over tGo on the law: the flight's field (plan S20-WL, group (c), by
 * 18.ข: J2 before), each evaluation at its own time, and the thrust, RK4 in steps of at most 2 s that break at every
 * staging boundary; with the thrust's own double integral, for PEG's gravity displacement. `steer` counts from `t0`.
 */
export function predictCutoff(earth: FlightEarth, t0: number, r: Vec3, v: Vec3, tGo: number, profile: readonly BurnSegment[],
  steer: (t: number) => Vec3): { r: Vec3; v: Vec3; rThrust: Vec3 } {
  const edges: number[] = [0];
  let tEdge = 0;
  for (const s of profile) { tEdge += s.tb; if (tEdge < tGo) edges.push(tEdge); }
  edges.push(tGo);
  let rr = r, vv = v, rt = v3(), vt = v3();
  const thrust = (t: number) => scale(steer(t), accelAt(profile, Math.min(t, tGo - 1e-9)));
  for (let k = 0; k + 1 < edges.length; k++) {
    const span = edges[k + 1] - edges[k];
    if (span <= 0) continue;
    const n = Math.max(1, Math.ceil(span / 2)), h = span / n;
    for (let i = 0; i < n; i++) {
      // Inside a segment the thrust is smooth: sample it just inside the edges.
      const ta = edges[k] + i * h + 1e-9, tm = ta + h / 2, tb = Math.min(ta + h, edges[k + 1]) - 1e-9;
      const f1 = thrust(ta), f2 = thrust(tm), f4 = thrust(tb);
      const ti = t0 + edges[k] + i * h;
      const a1 = add(earth.gravity(ti, rr), f1);
      const r2 = add(rr, scale(vv, h / 2)), v2 = add(vv, scale(a1, h / 2));
      const a2 = add(earth.gravity(ti + h / 2, r2), f2);
      const r3 = add(rr, scale(v2, h / 2)), v3_ = add(vv, scale(a2, h / 2));
      const a3 = add(earth.gravity(ti + h / 2, r3), f2);
      const r4 = add(rr, scale(v3_, h)), v4 = add(vv, scale(a3, h));
      const a4 = add(earth.gravity(ti + h, r4), f4);
      rr = add(rr, scale(add(add(vv, scale(add(v2, v3_), 2)), v4), h / 6));
      vv = add(vv, scale(add(add(a1, scale(add(a2, a3), 2)), a4), h / 6));
      // The thrust alone, twice integrated (Simpson on each step).
      const dvt = scale(add(add(f1, scale(f2, 4)), f4), h / 6);
      rt = add(rt, add(scale(vt, h), scale(add(f1, scale(f2, 2)), h * h / 6)));
      vt = add(vt, dvt);
    }
  }
  return { r: rr, v: vv, rThrust: rt };
}

/** Metres of cut-off position counted as one m/s in PEG's correction. */
const POSITION_SCALE = 100;
/** Seconds of t_go under which PEG gives up the height and the plane's distance: its turn rate stays, and it corrects the velocity alone (the Shuttle's released its position constraint 40 s before cut-off). */
export const PEG_POSITION_RELEASE_S = 40;
/** Seconds of t_go past that at which it takes them up again. */
const PEG_POSITION_TAKE_UP_S = 5;
/** The least step PEG's first sensitivities are measured on, m/s (and `POSITION_SCALE` m each). */
const PEG_PROBE = 5;

/**
 * Powered Explicit Guidance: a predictor–corrector on the velocity to be gained and the position to be gained by turning.
 *
 * The five numbers it corrects are the velocity to be gained and the two displacements (up and across) the turn is asked
 * for, κ = λ̇·(Q − S·t_λ); the five misses are the cut-off velocity, height and distance from the plane the prediction
 * ends with. The first solution measures how each number moves each miss, and every prediction after it corrects that
 * (Broyden's method). Correcting each number by its own miss alone, as the first version did, leaves out that a higher
 * path is a slower one: with ten minutes to go, on a weak last stage, the corrections grew instead of dying out, and an
 * Ariane 64 flew its core with the nose swinging 7° every 25 s.
 */
export class Peg {
  /** @param earth the flight's Earth, whose field the predictor flies (18.ข) */
  constructor(private readonly earth: FlightEarth) {}
  /** v_go and κ/`POSITION_SCALE`, m/s; what is still to be gained when `last` was the time. */
  private x?: number[];
  /** How far each unknown (the row) moves each miss (the column), as measured. */
  private moves?: number[][];
  /** λ̇ as it was when the position was released. */
  private released?: Vec3;
  private last?: { t: number; v: Vec3 };
  private solution?: LawSolution;

  solve(input: LawInput, iterations: number): LawSolution {
    const { r, v, t, target, iy } = input;
    if (this.solution?.terminal && this.last) return this.solution;
    if (!this.x) {
      const vGo = sub(desiredVelocity(target, inPlane(r, iy), iy), v);
      this.x = [vGo.x, vGo.y, vGo.z, 0, 0];
      this.moves = undefined;
    } else if (this.last) {
      // What the engines gave since the last cycle: the velocity change less the gravity's.
      const dt = t - this.last.t;
      const gained = sub(sub(v, this.last.v), scale(add(this.earth.gravity(t, r), this.earth.gravity(this.last.t, sub(r, scale(v, dt)))), dt / 2));
      this.x = [this.x[0] - gained.x, this.x[1] - gained.y, this.x[2] - gained.z, this.x[3], this.x[4]];
    }
    this.last = { t, v };
    const flown = (x: readonly number[]): Trial => this.trial(input, x);
    let now = flown(this.x), used = 1;
    if (!this.moves && now.misses) this.moves = [0, 1, 2, 3, 4].map((k) => {
      // the turn is probed inward: outward of its bound nothing moves
      const d = k > 2 && now.x![k] > 0 ? -PEG_PROBE : PEG_PROBE, probe = flown(now.x!.map((c, i) => i === k ? c + d : c));
      return probe.misses ? probe.misses.map((m, i) => (m - now.misses![i]) / d) : [0, 1, 2, 3, 4].map((i) => +(i === k));
    });
    const hold = this.released !== undefined, most = 0.3 * now.solution.vGo;
    while (now.misses && used < iterations) {
      const x0 = now.x!, miss0 = now.misses, far = Math.hypot(miss0[3], miss0[4]);
      let step = corrected(this.moves!, miss0, 5);
      // Released, the velocity alone is corrected. A turn past its bound is cut to it, and the velocity corrected for the turn that is flown.
      const asked = Math.hypot(x0[3] + step[3], x0[4] + step[4]), within = Math.min(1, now.most! / asked);
      const cut = hold || within < 1, turn = hold ? [0, 0] : [3, 4].map((i) => (x0[i] + step[i]) * within - x0[i]);
      if (cut) step = [...corrected(this.moves!, miss0.map((m, j) => m + turn[0] * this.moves![3][j] + turn[1] * this.moves![4][j]), 3), ...turn];
      if (now.solution.miss! < Math.max(0.2, 1e-3 * now.solution.vGo) && (far < 0.2 || cut && Math.hypot(...turn) < 1e-3 * now.most!)) break;
      const size = Math.hypot(...step);
      if (size > most) step = step.map((c) => c * most / size);
      const next = flown(x0.map((c, i) => c + step[i]));
      used++;
      // Broyden: the sensitivities take up what this step did
      if (next.misses && !hold) {
        const dx = next.x!.map((c, i) => c - x0[i]), long = dx.reduce((sum, c) => sum + c * c, 0), J = this.moves!;
        const off = next.misses.map((m, j) => m - miss0[j] - dx.reduce((sum, c, i) => sum + c * J[i][j], 0));
        if (long > 1e-6) this.moves = J.map((row, i) => row.map((c, j) => c + dx[i] * off[j] / long));
      }
      now = next;
    }
    this.x = now.x ?? this.x;
    let result: LawSolution = { ...now.solution, iterations: used };
    // A solution still far from its own prediction after its iterations has not converged.
    if (result.ok && (result.miss ?? 0) > Math.max(50, 0.1 * result.vGo)) result = { ...result, ok: false, reason: 'diverged' };
    if (result.reason === 'diverged') { this.moves = undefined; if (!Number.isFinite(result.miss ?? NaN)) this.x = undefined; }
    if (result.ok && result.tGo < PEG_POSITION_RELEASE_S) this.released ??= now.lambdaDot;
    // more to go again (an engine lost, a nose that could not follow): the height and the plane are taken up again
    else if (this.released && result.tGo > PEG_POSITION_RELEASE_S + PEG_POSITION_TAKE_UP_S) this.released = this.moves = undefined;
    this.solution = result;
    return result;
  }

  /** The flight the unknowns `x` stand for, and what it misses by. */
  private trial({ r, v, t, profile, target, iy, nose, swingRate }: LawInput, x: readonly number[]): Trial {
    const vGo = v3(x[0], x[1], x[2]), L = norm(vGo), lambda = normalize(vGo), time = timeToGain(profile, L);
    if (time.short) return { solution: { ok: false, reason: 'short', tGo: time.t, vGo: L, iterations: 1, terminal: false, steer: () => lambda } };
    const tGo = time.t, I = thrustIntegrals(profile, tGo), tLambda = I.J / I.L;
    // across λ, upward in the plane, and out of it
    const upward = normalize(cross(lambda, iy)), across = cross(upward, lambda);
    // Negative: thrust spent early moves the cut-off point further than thrust spent late.
    const D = I.Q - I.S * tLambda;
    const side = dot(upward, r) >= 0 ? 1 : -1;
    let lambdaDot = this.released ? sub(this.released, scale(lambda, dot(this.released, lambda)))
      : Math.abs(D) > 1e-6 ? scale(add(scale(upward, side * x[3]), scale(across, side * x[4])), POSITION_SCALE / D) : v3();
    const reach = Math.max(tLambda, tGo - tLambda), turn = norm(lambdaDot) * reach;
    if (turn > MAX_TURN) lambdaDot = scale(lambdaDot, MAX_TURN / turn);
    const steer = tangentLaw(t, lambda, lambdaDot, tLambda);
    const law = (s: number): Vec3 => steer(t + s);
    const p = predictCutoff(this.earth, t, r, v, tGo, profile, nose && swingRate ? followed(law, nose, swingRate) : law);
    const rdHat = inPlane(p.r, iy), miss = sub(p.v, desiredVelocity(target, rdHat, iy)), missSize = norm(miss);
    const solution: LawSolution = { ok: true, tGo, vGo: L, rPredicted: p.r, vPredicted: p.v, miss: missSize, iterations: 1, terminal: tGo < PEG_TERMINAL_S, steer };
    if (![missSize, tGo, p.r.x, p.r.y, p.r.z].every(Number.isFinite)) return { solution: { ...solution, ok: false, reason: 'diverged', terminal: false } };
    const asked = (along: Vec3): number => side * dot(lambdaDot, along) * D / POSITION_SCALE;
    return { solution, lambdaDot, x: [x[0], x[1], x[2], asked(upward), asked(across)], most: MAX_TURN * Math.abs(D) / (POSITION_SCALE * reach), misses: [miss.x, miss.y, miss.z, (dot(p.r, rdHat) - target.radius) / POSITION_SCALE, dot(p.r, iy) / POSITION_SCALE] };
  }
}
/** `x` is what was flown, its turn cut to the bound, which is `most` in κ's units. */
interface Trial { solution: LawSolution; lambdaDot?: Vec3; misses?: number[]; x?: number[]; most?: number }

/** The step of the first `n` unknowns that takes the first `n` misses to nothing. */
function corrected(moves: readonly (readonly number[])[], misses: readonly number[], n: number): number[] {
  const M = inverted(moves.slice(0, n).map((row) => row.slice(0, n)));
  return M.map((row) => -row.reduce((sum, c, j) => sum + c * misses[j], 0));
}

/** The inverse of the 5 × 5 matrix whose columns are `J`, by elimination; the identity when it has none. */
function inverted(J: readonly (readonly number[])[]): number[][] {
  const n = J.length, A = Array.from({ length: n }, (_, i) => [...J.map((col) => col[i]), ...J.map((_c, j) => +(i === j))]);
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
    if (!(Math.abs(A[p][k]) > 1e-9)) return J.map((_c, i) => J.map((_d, j) => +(i === j)));
    [A[k], A[p]] = [A[p], A[k]];
    const d = A[k][k];
    A[k] = A[k].map((c) => c / d);
    for (let i = 0; i < n; i++) if (i !== k) { const f = A[i][k]; A[i] = A[i].map((c, j) => c - f * A[k][j]); }
  }
  return A.map((row) => row.slice(n));
}

/**
 * The Iterative Guidance Mode: a closed-form solution in the terminal frame at
 * the predicted cut-off point, with the mean of today's and the target's gravity.
 */
export class Igm {
  private tGo = 0;
  private solution?: LawSolution;

  solve(input: LawInput): LawSolution {
    const { r, v, t, profile, target, iy } = input;
    if (this.solution?.terminal) return this.solution;
    const rm = norm(r), rHat = inPlane(r, iy);
    const vh = dot(v, normalize(cross(iy, rHat)));
    let tGo = this.tGo, eR = rHat, gAvg = v3(), dV = v3(), short = false, deficit = 0;
    for (let k = 0; k < 4; k++) {
      // The central angle to go at the mean horizontal speed and radius; the terminal frame there.
      const phi = tGo > 0 ? ((vh + target.speed * Math.cos(target.gamma)) / 2 * tGo) / ((rm + target.radius) / 2) : 0;
      eR = rotateAxis(rHat, iy, phi);
      gAvg = scale(add(scale(r, 1 / (rm * rm * rm)), scale(eR, 1 / (target.radius * target.radius))), -MU_EARTH / 2);
      const vT = desiredVelocity(target, eR, iy);
      dV = sub(sub(vT, v), scale(gAvg, tGo));
      const time = timeToGain(profile, norm(dV));
      short = time.short; deficit = time.deficit;
      tGo = time.t;
    }
    this.tGo = tGo;
    const u0 = normalize(dV), L = norm(dV);
    if (short) {
      this.solution = { ok: false, reason: 'short', tGo, vGo: L + deficit, iterations: 4, terminal: false, steer: () => u0 };
      return this.solution;
    }
    const I = thrustIntegrals(profile, tGo), tLambda = I.J / I.L;
    const rPred = add(add(add(r, scale(v, tGo)), scale(gAvg, tGo * tGo / 2)), scale(u0, I.S));
    // χ̃ mode near the end: the velocity alone.
    let lambdaDot = v3();
    if (tGo > IGM_CHI_TILDE_S) {
      // The terminal altitude and the plane, by the linear tangent terms (K1…K4 as one turn rate).
      const rGo = add(scale(eR, target.radius - dot(rPred, eR)), scale(iy, -dot(rPred, iy)));
      lambdaDot = turnRate(add(rGo, scale(u0, I.S)), u0, I, tLambda, tGo);
    }
    const steer = tangentLaw(t, u0, lambdaDot, tLambda);
    const rCut = add(rPred, scale(lambdaDot, I.Q - I.S * tLambda));
    const vCut = add(add(v, scale(gAvg, tGo)), scale(u0, L));
    const finite = [tGo, L, rCut.x, vCut.x].every(Number.isFinite);
    this.solution = finite
      ? { ok: true, tGo, vGo: L, rPredicted: rCut, vPredicted: vCut, iterations: 4, terminal: tGo < IGM_TERMINAL_S, steer }
      : { ok: false, reason: 'diverged', tGo, vGo: L, iterations: 4, terminal: false, steer };
    return this.solution;
  }
}

// ------------------------------------------------------------------ in flight
export type ExplicitStatus = 'standby' | 'engaged' | 'terminal' | 'short' | 'diverged';
/** What the telemetry carries of the explicit guidance. */
export interface ExplicitGuidanceRecord {
  law: ExplicitLaw;
  status: ExplicitStatus;
  /** time and velocity to go, s and m/s */
  tGo?: number;
  vGo?: number;
  /** the orbit it predicts at cut-off, and the target, m (altitudes) */
  predictedApoapsis?: number;
  predictedPeriapsis?: number;
  targetApoapsis: number;
  targetPeriapsis: number;
  /** PEG's last correction, m/s */
  miss?: number;
  /** the explicit law's pitch and yaw out of the target plane, and the standard law's pitch, deg */
  pitchDeg?: number;
  yawDeg?: number;
  standardPitchDeg: number;
  /** the stages the solution burns through */
  stages: number;
}

export interface ExplicitGuidanceOptions {
  law: ExplicitLaw; cycleS: number;
  /** the flight's Earth: PEG's predictor flies its field at the flight's own time (plan S20-WL, group (c), 18.ข) */
  earth: FlightEarth;
}
export interface ExplicitEvent { key: string; params: Record<string, string | number> }

/**
 * The explicit law in flight: when it takes over, its guidance cycle, the
 * steering between cycles, and handing back to the standard law when the stages
 * left cannot reach the target (or it diverges) — and taking over again when
 * they can.
 */
export class ExplicitGuidance {
  private readonly peg: Peg;
  private readonly igm = new Igm();
  private solution?: LawSolution;
  private nextCycle = -Infinity;
  private status: ExplicitStatus = 'standby';
  private stages = 0;
  private blend?: { from: (t: number) => Vec3; t0: number };
  /** The command after its low-pass filter, and when it was last given. */
  private filtered?: { dir: Vec3; t: number };
  private lastEventT = -Infinity;
  private readonly events: ExplicitEvent[] = [];
  /** The target plane's normal as the law was last given it, and when; a private copy. */
  private aimed?: { iy: Vec3; t: number };
  record?: ExplicitGuidanceRecord;

  constructor(readonly options: ExplicitGuidanceOptions, private readonly target: InsertionTarget, private readonly insertion: { periapsis: number; apoapsis: number }) {
    this.peg = new Peg(options.earth);
  }

  get engaged(): boolean { return this.status === 'engaged' || this.status === 'terminal'; }
  /** The normal of the plane the law steers into (a copy), undefined until it may first take over. */
  get plane(): Vec3 | undefined { return this.aimed && { ...this.aimed.iy }; }
  takeEvents(): ExplicitEvent[] { return this.events.splice(0); }

  /**
   * The explicit direction this step, or undefined for the standard law's. `ready` says whether
   * it may take over (the first stage out of the atmosphere, or a later stage lit).
   */
  update(input: { t: number; r: Vec3; v: Vec3; ready: boolean; profile: () => BurnSegment[] | null; iy: Vec3; standardDir: Vec3; plumb?: Vec3; nose?: Vec3; swingRate?: number }): Vec3 | undefined {
    // The readouts' vertical (the pitches recorded below): the plumb line when given (plan S20-WL, group (e), 2.ก: "the
    // pitch readout on the same vertical"), else the radius. PEG and IGM themselves fly the radius and never read it.
    const up = input.plumb ?? normalize(input.r), standardPitch = Math.asin(Math.max(-1, Math.min(1, dot(input.standardDir, up)))) * 180 / Math.PI;
    if (this.status === 'standby' && !input.ready) {
      this.record = { law: this.options.law, status: 'standby', targetApoapsis: this.insertion.apoapsis, targetPeriapsis: this.insertion.periapsis, standardPitchDeg: standardPitch, stages: 0 };
      return undefined;
    }
    // At every update, whether or not the law finds a solution: a law that comes back finds the plane where the flight is.
    const iy = this.aimed ? turnedToward(this.aimed.iy, input.iy, PLANE_TURN_RATE * (input.t - this.aimed.t)) : input.iy;
    this.aimed = { iy: { x: iy.x, y: iy.y, z: iy.z }, t: input.t };
    const terminal = this.solution?.ok && this.solution.terminal;
    if (input.t + 1e-9 >= this.nextCycle && !terminal) {
      const profile = input.profile();
      if (profile) {
        this.stages = new Set(profile.filter((s) => s.kind !== 'coast').map((s, i) => s.stage ?? i)).size;
        const lawInput = { t: input.t, r: input.r, v: input.v, profile, target: this.target, iy, nose: input.nose, swingRate: input.swingRate };
        const first = this.status === 'standby';
        // The last solution's law, blended into the new one over the cycle: a fresh solution never
        // steps the command (at a cycle's rate, steps of a few hundredths of a degree kept the
        // attitude thrusters firing the whole burn).
        this.blend = this.engaged && this.solution?.ok ? { from: this.solution.steer, t0: input.t } : undefined;
        this.solution = this.options.law === 'peg' ? this.peg.solve(lawInput, first ? 12 : 3) : this.igm.solve(lawInput);
        const next: ExplicitStatus = this.solution.ok ? (this.solution.terminal ? 'terminal' : 'engaged') : this.solution.reason!;
        const law = this.options.law.toUpperCase();
        // A law that hands back and takes over again on successive cycles says so once in a while, not every cycle.
        const quiet = input.t - this.lastEventT < EVENT_QUIET_S;
        if ((next === 'engaged' || next === 'terminal') && !this.engaged && (first || !quiet)) {
          this.events.push({ key: first ? 'evt.guidanceEngaged' : 'evt.guidanceResumed', params: { law, tGo: Math.round(this.solution.tGo), vGo: Math.round(this.solution.vGo) } });
          this.lastEventT = input.t;
        } else if ((next === 'short' || next === 'diverged') && next !== this.status && !quiet) {
          this.events.push({ key: next === 'short' ? 'evt.guidanceShort' : 'evt.guidanceDiverged', params: { law, vGo: Math.round(this.solution.vGo) } });
          this.lastEventT = input.t;
        }
        this.status = next;
      }
      this.nextCycle = input.t + this.options.cycleS;
    }
    const s = this.solution;
    let dir = this.engaged && s ? s.steer(input.t) : undefined;
    if (dir && this.blend) {
      const w = (input.t - this.blend.t0) / this.options.cycleS;
      if (w >= 1) this.blend = undefined;
      else { const k = w * w * (3 - 2 * w); dir = normalize(add(scale(this.blend.from(input.t), 1 - k), scale(dir, k))); }
    }
    // A first-order filter of two cycles smooths what the blend leaves of each cycle's ripple, which
    // the nozzles, lagging, left to the attitude thrusters: a Falcon Heavy upper stage spent half its
    // gas on it and had none left to point its last trim burn.
    if (dir) {
      // Shorter as the cut-off nears, where a lag would be flown uncorrected.
      const f = this.filtered, dt = f ? input.t - f.t : 0;
      const tau = Math.min(FILTER_CYCLES * this.options.cycleS, Math.max(0, s!.tGo - (input.t - (this.nextCycle - this.options.cycleS))) / 20);
      dir = f && dt > 0 && tau > 0 ? normalize(add(f.dir, scale(sub(dir, f.dir), Math.min(1, dt / tau)))) : f && dt === 0 ? f.dir : dir;
      this.filtered = { dir, t: input.t };
    } else this.filtered = undefined;
    const el = s?.rPredicted && s.vPredicted ? elementsFromState(s.rPredicted, s.vPredicted) : undefined;
    this.record = {
      law: this.options.law, status: this.status,
      ...(s ? { tGo: Math.max(0, s.tGo - (input.t - (this.nextCycle - this.options.cycleS))), vGo: s.vGo } : {}),
      ...(el && el.e < 1 ? { predictedApoapsis: el.apoapsisAlt, predictedPeriapsis: el.periapsisAlt } : {}),
      targetApoapsis: this.insertion.apoapsis, targetPeriapsis: this.insertion.periapsis,
      ...(s?.miss !== undefined ? { miss: s.miss } : {}),
      ...(dir ? { pitchDeg: Math.asin(Math.max(-1, Math.min(1, dot(dir, up)))) * 180 / Math.PI, yawDeg: Math.asin(Math.max(-1, Math.min(1, dot(dir, iy)))) * 180 / Math.PI } : {}),
      standardPitchDeg: standardPitch, stages: this.stages,
    };
    return dir;
  }
}

/** The engage rule (G01, the owner's choice): a later stage lit, or the first out of the atmosphere. */
export function explicitReady(input: { closedLoop: boolean; burning: boolean; activeIndex: number; q: number; altitude: number }): boolean {
  return input.closedLoop && input.burning && (input.activeIndex >= 1 || (input.q < ENGAGE_Q_PA && input.altitude > ENGAGE_ALTITUDE_M));
}

// ------------------------------------------------------------------ settings
export const EXPLICIT_LAWS: readonly ExplicitLaw[] = ['peg', 'igm'];
export const CYCLE_LIMITS = [0.1, 4] as const;
export const EXPLICIT_FIELD_KEYS = { title: 'setup.explicit.title', law: 'setup.explicit.law', cycleS: 'setup.explicit.cycle' } as const;

/** Every problem with an `explicitGuidance` object. */
export function explicitGuidanceProblems(value: unknown): { field: string; value: unknown; limits?: readonly [number, number] }[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [{ field: EXPLICIT_FIELD_KEYS.title, value }];
  const c = value as Record<string, unknown>, out: { field: string; value: unknown; limits?: readonly [number, number] }[] = [];
  for (const key of Object.keys(c)) if (key !== 'law' && key !== 'cycleS') out.push({ field: EXPLICIT_FIELD_KEYS.title, value: key });
  if (!(EXPLICIT_LAWS as readonly unknown[]).includes(c.law)) out.push({ field: EXPLICIT_FIELD_KEYS.law, value: c.law });
  if (c.cycleS !== undefined && !(typeof c.cycleS === 'number' && Number.isFinite(c.cycleS) && c.cycleS >= CYCLE_LIMITS[0] && c.cycleS <= CYCLE_LIMITS[1])) {
    out.push({ field: EXPLICIT_FIELD_KEYS.cycleS, value: c.cycleS, limits: CYCLE_LIMITS });
  }
  return out;
}
export const validExplicitGuidanceConfig = (value: unknown): boolean => explicitGuidanceProblems(value).length === 0;

/**
 * Ascent guidance: vertical rise → pitch-over kick → zero-angle-of-attack
 * gravity turn → closed-loop pitch/yaw steering into the insertion orbit.
 * The kick is made about the plumb line, toward the planned heading in its local-level frame (W-L, Task 3,
 * "Then", item 3, "What Falcon 9's row showed"): faded into the plane, it left the heading up to 8.6° off the plan.
 *
 * The closed-loop vertical channel is a linear-tangent law (the acceleration
 * profile is linear in time) written as two separable terms so that it stays
 * well behaved when the vehicle cannot fly the nominal profile:
 *
 *   a_z = (v_zT − v_z)/T            terminal vertical-speed nulling
 *       + clamp(−B·T/2, ±a_corr)    bounded altitude correction
 *
 * The unbounded version (the textbook two-point boundary solution) demands
 * arbitrarily large accelerations when the altitude error is large compared
 * with what the remaining burn can fix; the bound turns that into a graceful
 * "climb as fast as you usefully can" command instead of a command that
 * saturates the pitch limit for minutes at a time.
 *
 * Three further limits keep the law physical:
 *  - a dynamic-pressure angle-of-attack budget (q·α), so guidance has almost
 *    no authority in dense air and full authority above ~60 km;
 *  - a thrust-limited pitch cap: when the stage cannot hold altitude at any
 *    attitude, pointing the thrust up only costs horizontal acceleration, so
 *    the pitch is capped at the value that leaves the vehicle highest when the
 *    horizontal speed reaches the insertion speed;
 *  - an apoapsis ceiling: once the vehicle is near the insertion altitude with
 *    the osculating apoapsis already at (or above) the insertion apoapsis there
 *    is nothing to gain from climbing, so the pitch ceiling is squeezed toward
 *    level flight (or below it, above the insertion altitude). Together with
 *    the apoapsis cut-off in `Simulation.checkAscent` this is what stops the
 *    "parking orbit at 198 × 21 500 km" runaway.
 */
import { flightMath as Math } from '../astro/base/flight-math';
import type { GuidanceParams } from '../types';
import { DEG, MU_EARTH, R_EARTH } from './constants';
import { Vec3, v3, add, scale, dot, cross, norm, normalize, slerpLimited } from './vec3';
import { enuFrame, elementsFromState } from './orbital';
import { kickStageSink, ORBIT_INSERTION_FLOOR } from './mission';

export type AscentPhase = 'vertical' | 'kick' | 'gravityTurn' | 'pitchProgram' | 'closedLoop';

/** The stored programme's pitch at time `t`, deg (`GuidanceParams.pitchProgram`): linear between points, held past either end. */
export function programmePitch(programme: readonly (readonly [number, number])[], t: number): number {
  if (t <= programme[0][0]) return programme[0][1];
  for (let i = 1; i < programme.length; i++) {
    const [t1, p1] = programme[i];
    if (t <= t1) {
      const [t0, p0] = programme[i - 1];
      return p0 + (p1 - p0) * (t - t0) / (t1 - t0);
    }
  }
  return programme[programme.length - 1][1];
}

export interface GuidanceCommand {
  dir: Vec3;
  throttle: number;
  pitchDeg: number;
  phase: AscentPhase;
  /** apoapsis altitude the current plan expects at cut-off, m */
  predictedApoapsis: number;
}

/**
 * Angle-of-attack budget: the product q·α a launcher may fly, Pa·rad.
 * 2100 Pa·rad ≈ 3° at 40 kPa, 12° at 10 kPa, unlimited below ~1 kPa — the
 * usual shape of a structural/aerodynamic q·α placard.
 */
export const Q_ALPHA_BUDGET = 2100;

/** Highest altitude a stage aims for while another launcher stage is still to come, m. */
export const BOOSTER_TARGET_CEILING = 200e3;
const ALPHA_MIN = 1.5 * DEG;
const ALPHA_MAX = 60 * DEG;

/** Maximum angle of attack (rad) allowed at dynamic pressure q (Pa). */
export function alphaBudget(q: number): number {
  if (q < 150) return Math.PI;
  return Math.max(ALPHA_MIN, Math.min(ALPHA_MAX, Q_ALPHA_BUDGET / q));
}

/**
 * Unit normal of the orbit plane that contains rHat and has inclination inc,
 * choosing the solution closest to `currentNormal`. When the requested
 * inclination is lower than the latitude of rHat the closest achievable
 * plane (inclination = |latitude|) is returned.
 */
export function planeNormalThrough(rHat: Vec3, inc: number, currentNormal: Vec3): Vec3 {
  let e1 = cross(v3(0, 0, 1), rHat);
  if (norm(e1) < 1e-9) e1 = v3(1, 0, 0);
  e1 = normalize(e1);
  const e2 = cross(rHat, e1); // north-ish, e2.z = cos(lat)
  const cosLat = e2.z;
  let s = Math.abs(cosLat) > 1e-9 ? Math.cos(inc) / cosLat : 1;
  s = Math.max(-1, Math.min(1, s));
  const phi1 = Math.asin(s);
  const phi2 = Math.PI - phi1;
  const n1 = add(scale(e1, Math.cos(phi1)), scale(e2, Math.sin(phi1)));
  const n2 = add(scale(e1, Math.cos(phi2)), scale(e2, Math.sin(phi2)));
  return dot(n1, currentNormal) >= dot(n2, currentNormal) ? n1 : n2;
}

export interface GuidanceInputs {
  t: number;
  r: Vec3;
  v: Vec3;
  vAir: Vec3;
  /** Physical wind scenarios: a sideways/upwind tilt is not a completed kick
   * toward the planned launch azimuth. Omitted for legacy calibration. */
  requireDownrangeKick?: boolean;
  /** Optional Earth-relative trajectory reference for physical wind flight.
   * Air velocity still governs aerodynamic loads and the q·alpha placard. */
  vGround?: Vec3;
  /** altitude above the pad, m (the height above WGS-84 less the site's) */
  altitudeAGL: number;
  /** altitude in radius, m: |r| − 6,378.137 km, as the insertion orbit's apsides are counted */
  altitude: number;
  /**
   * height above WGS-84, m, which the air lies on (plan S20-WL, group (b), switch W's split): the gravity
   * turn's hand-over and its blend read it; absent, `altitude`
   */
  height?: number;
  /**
   * The plumb line at `r`, unit (the flight's `earth.vertical(t, r)`, the WGS-84 normal; plan S20-WL, group (e), 2.ก).
   * The vertical rise flies it; the kick, a stored programme and the gravity turn's floors and azimuth hold are
   * measured from it (guide-NOTES, c919a57, "Mode by mode"); the closed loop stays radial. Absent, the radius:
   * every command is the one before (e), bit for bit.
   */
  plumb?: Vec3;
  /** dynamic pressure, Pa */
  q: number;
  /** full-thrust acceleration available (vacuum), m/s^2 */
  thrustAccelFull: number;
  /** current thrust acceleration at the commanded throttle, m/s^2 */
  thrustAccel: number;
  /**
   * The thrust acceleration no throttle commands: engines of the stack shut down and tailing off (strap-ons after their
   * burnout, still attached), at the step's start, m/s^2. The acceleration limit counts it beside the commanded thrust
   * (plan S20-WL, Task 3 after (k)). Absent, none: every command is the one before, bit for bit.
   */
  thrustAccelTail?: number;
  /** estimated burn time to deliver a given delta-v with the remaining stages, s */
  timeToGo: (dv: number) => number;
  /** remaining burn time of the current stage (with its boosters), s */
  stageBurnTimeLeft: number;
  /** ideal delta-v still available from the current stage, m/s */
  stageDvLeft: number;
  /** thrust acceleration of the next launcher stage at its ignition, m/s^2 (-1 if none) */
  nextStageAccel: number;
  /**
   * Thrust acceleration of the stage that lights next when that stage is the
   * KICK stage, m/s² (-1 otherwise).
   *
   * `nextStageAccel` deliberately excludes a weak final stage — the ascent is
   * planned over the stages that actually fly it — and that exclusion used to
   * reach the lofted hand-off as well, which is the one place it must not. A
   * Proton-M third stage therefore believed it was the final stage, aimed at a
   * level cut-off at the insertion altitude, and handed a 19.6 kN Briz-M
   * (0.067 g under 29 t) a trajectory with nowhere to go but down. See the
   * lofted hand-off below.
   */
  kickStageAccel: number;
  /** osculating apoapsis altitude now, m (Infinity when unbound) */
  apoapsisAlt: number;
  isFirstStage: boolean;
  maxQThrottle?: { qStart: number; throttle: number };
  maxAccel: number;
  /** structural dynamic-pressure placard of the vehicle, Pa */
  maxQPlacard: number;
}

/**
 * Load relief. Every launcher protects its own structure: when the dynamic
 * pressure approaches the placard the engines are throttled back until it stops
 * rising. `maxQThrottle` in the vehicle data models the *planned* throttle
 * bucket of the vehicles that publish one (Falcon 9, Atlas V, Vulcan, Starship);
 * this is the closed-loop protection every vehicle has, and it only does
 * anything when a trajectory is heading for the placard anyway.
 *
 * Without it an underpowered stack — the closed loop sags, the vehicle falls
 * back into dense air at 5 km/s — simply explodes: nine of the fleet matrix's
 * rows ended `evt.structuralFailure` with between 1.0 and 7.8 km/s of unused
 * propellant. Under load relief the same flights throttle down, stop
 * accelerating into the atmosphere and end out of propellant, which is what the
 * vehicle is actually short of. The band starts at 95 % of the placard, so a
 * healthy ascent (the fleet peaks at 25–40 kPa against 35–70 kPa placards)
 * never touches it.
 */
export const LOAD_RELIEF_START = 0.95;
export const LOAD_RELIEF_MIN_THROTTLE = 0.4;

export function loadReliefThrottle(q: number, placard: number): number {
  if (!(placard > 0) || q <= placard * LOAD_RELIEF_START) return 1;
  const over = (q / placard - LOAD_RELIEF_START) / 0.15;
  return Math.max(LOAD_RELIEF_MIN_THROTTLE, 1 - (1 - LOAD_RELIEF_MIN_THROTTLE) * Math.min(1, over));
}

/** A suborbital target's ellipse: semi-major axis and semi-latus rectum, m. */
export interface SuborbitalAim { a: number; p: number }

/** Horizontal and (climbing) radial speed of an ellipse at radius `r`, m/s. */
export function ellipseVelocityAt(r: number, aim: SuborbitalAim): { horizontal: number; radial: number } {
  const horizontal = Math.sqrt(MU_EARTH * aim.p) / r;
  const speed2 = MU_EARTH * (2 / r - 1 / aim.a);
  return { horizontal, radial: Math.sqrt(Math.max(0, speed2 - horizontal * horizontal)) };
}

/**
 * A suborbital ascent holds its ellipse's flight-path angle within this far of
 * its cut-off height, m, or this long before its cut-off, s, taking up the
 * climb rate over `SUBORBITAL_TERMINAL_TAU` s — slowly enough for a six-DOF
 * stage whose command swings at `RIGID_ASCENT_COMMAND_RATE`.
 */
const SUBORBITAL_TERMINAL_BAND = 10e3;
const SUBORBITAL_TERMINAL_S = 60;
const SUBORBITAL_TERMINAL_TAU = 15;

/**
 * Θ_f, deg: a stored programme's across-plane lean (the plumb line's component across the flight plane) is faded out
 * over this much of its pitch-over, from 90° to 90° − Θ_f (plan S20-WL, group (e); answer 25 (ก)). A modelling
 * constant of W-L's, not a vehicle's figure: 1° is about T+5 to T+10 s of the R-7's programme.
 */
export const PROGRAMME_LEAN_FADE_DEG = 1;

export class AscentGuidance {
  phase: AscentPhase = 'vertical';
  private kickStart = -1;
  private kickEnd = -1;
  private readonly params: GuidanceParams;
  private readonly azimuthRotating: number;
  private readonly ascentInclination: number;
  private readonly insertionAltitude: number;
  private readonly insertionApoapsis: number;
  /**
   * A suborbital target's ellipse (semi-major axis and semi-latus rectum, m):
   * the ascent is cut off still climbing, on its way up to an apogee far
   * downrange, wherever it has the ellipse's own velocity. Absent for every
   * orbit, which is flown level to the perigee speed of its insertion orbit.
   */
  private readonly suborbital?: SuborbitalAim;
  /** The target orbit's plane, its unit normal, when the closed loop flies into it (`targetPlane`). */
  private readonly plane?: Vec3;
  lastPitch = 90;

  constructor(params: GuidanceParams, azimuthRotating: number, ascentInclination: number, insertionAltitude: number, insertionApoapsis = insertionAltitude,
    suborbital?: SuborbitalAim, plane?: Vec3) {
    this.params = params;
    this.azimuthRotating = azimuthRotating;
    this.ascentInclination = ascentInclination;
    this.insertionAltitude = insertionAltitude;
    this.insertionApoapsis = Math.max(insertionApoapsis, insertionAltitude);
    this.suborbital = suborbital;
    this.plane = plane;
  }

  update(inp: GuidanceInputs): GuidanceCommand {
    const p = this.params;
    const { east, north, up } = enuFrame(inp.r);
    const downrange = add(scale(north, Math.cos(this.azimuthRotating)), scale(east, Math.sin(this.azimuthRotating)));
    // Group (e) (2.ก; guide-NOTES, c919a57): the plumb line n̂ and the geodetic frame in the flight plane, ĉ = r̂ × d̂
    // the plane's normal, ε⊥ = n̂·ĉ the lean across it, n̂_p = normalize(n̂ − ε⊥ĉ) the geodetic vertical in the plane,
    // ĥ_p = ĉ × n̂_p its horizontal downrange. Without `plumb` these are today's r̂ and d̂ themselves.
    const plumb = inp.plumb;
    const nHat = plumb ?? up;
    let cHat = up, ePerp = 0, nP = up, hP = downrange;
    if (plumb) {
      cHat = normalize(cross(up, downrange));
      ePerp = dot(plumb, cHat);
      nP = normalize(add(plumb, scale(cHat, -ePerp)));
      hP = normalize(cross(cHat, nP));
    }
    /** The vertical with a fraction λ of the across lean left (λ = 1: n̂; λ = 0: n̂_p), and its horizontal downrange. */
    const leaned = (lambda: number): { v: Vec3; h: Vec3 } => {
      if (!plumb) return { v: up, h: downrange };
      const v = normalize(add(scale(nP, Math.sqrt(Math.max(0, 1 - ePerp * ePerp))), scale(cHat, lambda * ePerp)));
      return { v, h: normalize(cross(cHat, v)) };
    };
    const kickProgress = (): number => Math.min(1, (inp.t - this.kickStart) / Math.max(0.1, p.kickDuration));
    const turnVelocity = inp.vGround ?? inp.vAir;
    let dir = nHat;
    /** The vertical the reported pitch is measured from: the one the mode flies (radial in the closed loop). */
    let pitchUp = nHat;
    let pitchDeg = 90;
    let predictedApoapsis = 0;

    // ---------------------------------------------------------------- phases
    // A stored pitch programme (the R-7's) replaces the vertical rise, the kick
    // and the gravity turn, and hands over to the closed loop at its last point.
    const programme = p.pitchProgram && p.pitchProgram.length > 0 ? p.pitchProgram : undefined;
    if (programme && this.phase !== 'closedLoop') {
      const handover = programme[programme.length - 1][0];
      this.phase = inp.t >= handover ? 'closedLoop' : programmePitch(programme, inp.t) >= 90 - 1e-9 ? 'vertical' : 'pitchProgram';
    }
    if (this.phase === 'vertical' && !programme && inp.altitudeAGL > p.pitchOverAltitude) {
      this.phase = 'kick';
      this.kickStart = inp.t;
    }
    // The gravity turn's hand-over to the closed loop, read by the kick's backstop below and by the hand-over
    // itself: q below ~4 kPa high enough and late enough, or the altitude ceiling; or the fixed time; or a designed
    // ascent's own q (`AscentDesign`), at which the turn is not blended into the closed loop early either.
    const fixedHandover = p.closedLoopStart !== undefined || p.design !== undefined;
    const height = inp.height ?? inp.altitude;
    const handoverDue = p.design ? inp.q < p.design.handoverQ && inp.t > 60 && height > 25e3
      : fixedHandover ? inp.t >= p.closedLoopStart!
      : (inp.q < 4000 && height > 25e3 && inp.t > 30) || height >= p.gravityTurnEnd;
    if (this.phase === 'kick') {
      // measured about the plumb line for the whole kick, n̂ and ĉ × n̂ (W-L, Task 3, "Then", item 3)
      const frame = leaned(1);
      const kickVelocity = inp.requireDownrangeKick ? turnVelocity : inp.vAir;
      const kickSpeed = norm(kickVelocity);
      const upwardSpeed = dot(kickVelocity, frame.v);
      const angFromVertical = inp.requireDownrangeKick
        ? kickSpeed > 1 && upwardSpeed > 0 ? Math.atan2(dot(kickVelocity, frame.h), upwardSpeed) : 0
        : kickSpeed > 1 ? Math.acos(Math.max(-1, Math.min(1, upwardSpeed / kickSpeed))) : 0;
      if (inp.t - this.kickStart >= p.kickDuration && angFromVertical >= p.kickAngle * DEG) {
        this.phase = 'gravityTurn';
        this.kickEnd = inp.t;
      } else if (inp.requireDownrangeKick && handoverDue) {
        // Six-DOF form: a kick whose end test is never met (a dispersed flight whose ground velocity does not turn
        // the kick angle downrange, or a 0° kick drifting back-range) ends where the gravity turn would hand over
        // (owner's decision of 2026-12-16, docs/DECISIONS.md); the hand-over below then passes in this update.
        this.phase = 'gravityTurn';
        this.kickEnd = inp.t;
      }
    }
    // Hand over to closed-loop steering once the angle-of-attack budget is wide
    // enough for the command to be followed (q below ~4 kPa), or at the
    // altitude ceiling as a fallback.
    if (this.phase === 'gravityTurn' && handoverDue) {
      this.phase = 'closedLoop';
    }

    // --------------------------------------------------- closed-loop steering
    const closedLoopDir = (): Vec3 => {
      const rm = norm(inp.r);
      const rHat = up;
      const vz = dot(inp.v, up);
      const vh = add(inp.v, scale(up, -vz));
      const vhMag = norm(vh);
      const curNormal = normalize(cross(inp.r, inp.v));
      const nDes = this.plane ?? planeNormalThrough(rHat, this.ascentInclination, curNormal);
      const hDir = normalize(cross(nDes, rHat));
      // effective gravity: gravity reduced by the centrifugal term of the horizontal speed
      const gEff = MU_EARTH / (rm * rm) - (vhMag * vhMag) / rm;
      const rIns = R_EARTH + this.insertionAltitude;
      const aIns = (rIns + R_EARTH + this.insertionApoapsis) / 2;
      // Perigee speed of the insertion orbit; for a suborbital target, the
      // speed of its ellipse at the height it is cut off at.
      const aim = this.suborbital ? ellipseVelocityAt(rIns, this.suborbital) : null;
      const vIns = aim?.horizontal ?? Math.sqrt(MU_EARTH * (2 / rIns - 1 / aIns));
      const dvRem = Math.max(30, vIns - vhMag);
      // Planning horizon: burn time of the remaining stages, capped so that a weak
      // final stage does not force an inefficient loft.
      // A suborbital cut-off has a climb rate to arrive with, which a horizon
      // held at twelve seconds past the real one would not: planned too late,
      // the last seconds pitch down to keep off a height it would only have
      // reached after the cut-off.
      const T = Math.max(this.suborbital ? 2 : 12, Math.min(p.maxTimeToGo, inp.timeToGo(dvRem)));
      // Lofted hand-off: when the next stage cannot hold altitude at hand-off
      // speed (Centaur-class upper stages) the current stage has to hand over
      // *climbing*, so that the ballistic arc keeps the stack high while the
      // weak stage builds horizontal speed. The loft is expressed as the apex
      // the arc should reach, and turned into the vertical speed the booster
      // must still have at its own cut-off:  v_zT = sqrt(2 g_eff Δh).
      // While a launcher stage is still to come, the booster aims no higher than
      // the staging ceiling: its job is to leave the atmosphere and build speed,
      // not to reach the final altitude. Aiming the booster at a high direct
      // insertion altitude makes it climb steeply and arrive slow and eccentric.
      const hT = inp.nextStageAccel > 0
        ? Math.min(this.insertionAltitude, BOOSTER_TARGET_CEILING)
        : this.insertionAltitude;
      const finalSuborbital = aim !== null && !(inp.nextStageAccel > 0);
      let vzT = 0;
      let Tplan = T;
      // Whatever lights next is what has to be handed a flyable trajectory, and
      // for a stack that carries a kick stage that is the KICK stage — which is
      // exactly the hand-over this test used to skip, because `nextStageAccel`
      // excludes a weak final stage. Measured on Proton-M/Briz-M with the 7.15 t
      // crew ship: the third stage cut off level at 199 km, 664 m/s short of
      // orbital, and the Briz-M spent 666 s sinking from there into 46 kPa. The
      // stage that hands over to 0.067 g needs the lofted hand-off more than any
      // other stage in the fleet, and it was the only one that could not have it.
      const handoverAccel = inp.nextStageAccel > 0 ? inp.nextStageAccel : inp.kickStageAccel;
      // "There is meaningfully more burning to come after this stage." For a
      // launcher-stage hand-over that is the remaining stages' own horizon; for
      // a kick-stage hand-over `T` excludes the kick stage by construction, so
      // the question is asked of the kick stage directly — what it will still
      // owe once this stage is spent, at its own acceleration.
      const handsOver = inp.nextStageAccel > 0
        ? inp.stageBurnTimeLeft < T - 10
        : (dvRem - inp.stageDvLeft) / Math.max(0.01, inp.kickStageAccel) > 10;
      if (p.loftAltitude > 0 && handoverAccel > 0 && inp.stageBurnTimeLeft > 3 && handsOver) {
        const vhMeco = vhMag + 0.9 * inp.stageDvLeft;
        const gEffMeco = Math.max(0.5, MU_EARTH / (rm * rm) - (vhMeco * vhMeco) / rm);
        // How much apex the hand-over needs. For a launcher stage it is the
        // vehicle's own figure, which is what that parameter has always meant.
        // For a KICK stage it is only as much as the kick stage cannot avoid
        // losing: `kickStageSink` says how far it sinks closing the shortfall
        // it will be left with, the ascent already gives it the band between
        // the insertion altitude and the insertion floor, and the loft covers
        // the rest — capped at the vehicle's figure, because the apex is bought
        // with vertical speed the stage has to find somewhere.
        //
        // Flying the full figure at every kick-stage hand-over was tried and
        // measured: it is what Proton-M needs (its third stage owes the Briz-M
        // ~880 m/s at the point the decision is made, i.e. more sink than any
        // loft can cover, so the cap binds and it gets all 150 km), and it costs
        // Angara-A5 to a 600 km sun-synchronous orbit 626 s of insertion clock
        // for a hand-over that only needs ~57 km — the Briz-M is handed an arc
        // so high that it spends the time climbing back down to the orbit.
        const loft = inp.nextStageAccel > 0
          ? p.loftAltitude
          : Math.min(p.loftAltitude, Math.max(0, kickStageSink(
            dvRem - 0.9 * inp.stageDvLeft, vIns, inp.kickStageAccel, MU_EARTH / (rm * rm),
          ) - (this.insertionAltitude - ORBIT_INSERTION_FLOOR)));
        if (handoverAccel < 0.8 * gEffMeco && loft > 0) {
          vzT = Math.sqrt(2 * gEffMeco * loft);
          Tplan = Math.max(12, inp.stageBurnTimeLeft);
        }
      }
      const aT = Math.max(0.1, inp.thrustAccel);
      // linear-tangent profile a_z(t) = A + B t with h(Tplan) = hT, v_z(Tplan) = v_zT
      const B = (12 * (inp.altitude + 0.5 * Tplan * (vz + vzT) - hT)) / (Tplan * Tplan * Tplan);
      const aNull = (vzT - vz) / Tplan;
      // Bounded altitude correction. Unbounded this term is −B·Tplan/2 and blows up
      // whenever the altitude error cannot be flown out in the time available.
      const aCorrMax = Math.max(1.5, 0.6 * aT);
      const aCorr = Math.max(-aCorrMax, Math.min(aCorrMax, -B * Tplan * 0.5));
      let aZ = aNull + aCorr;
      // The last stage of a suborbital ascent is cut off climbing, at its
      // ellipse's flight-path angle: near its cut-off height, or in its last
      // minute, it holds the angle of the ellipse at the height it is at — the climb rate growing
      // with the horizontal speed — instead of flying level to it. The cut-off
      // comes when the periapsis reaches the target's, a few seconds before
      // the horizontal speed the plan's horizon counts to, so a climb rate
      // still to be taken up then would leave the apogee short. The height is
      // only gently trimmed: a few kilometres of it matter far less than the
      // angle, and a stiff trim fights the climb it is there to allow.
      if (finalSuborbital && (inp.altitude > hT - SUBORBITAL_TERMINAL_BAND || Tplan < SUBORBITAL_TERMINAL_S)) {
        const here = ellipseVelocityAt(rm, this.suborbital!);
        const trim = Math.max(-5, Math.min(5, (hT - inp.altitude) / 200));
        const ratio = here.radial / here.horizontal;
        // What the angle asks of the climb rate as the stage speeds up, plus the error.
        aZ = aT * ratio + (vhMag * ratio + trim - vz) / SUBORBITAL_TERMINAL_TAU;
      }
      let sinTheta = (aZ + gEff) / aT;
      sinTheta = Math.max(-1, Math.min(1, sinTheta));
      let theta = Math.asin(sinTheta) / DEG;
      // Thrust-limited cap. Pointing the thrust `theta` off the velocity vector
      // costs (1 − cos theta) of the horizontal acceleration; when the stage
      // cannot hold altitude at any attitude (g_eff > a_T, every hydrogen upper
      // stage with a heavy payload) that steering loss buys nothing, because
      // what ends the deficit is horizontal speed, not vertical thrust. Pick
      // the pitch that leaves the vehicle highest at the moment the horizontal
      // speed reaches the insertion speed; when the stage is strong enough the
      // optimum is pitchMax and this cap never binds.
      const D = Math.max(50, vIns - vhMag);
      // The sink is evaluated with the effective gravity AVERAGED over the burn,
      // not frozen at its present value: the centrifugal relief grows as the
      // horizontal speed climbs toward vIns (g_eff reaches zero at orbital
      // speed). With vh ramping roughly linearly from vh to vh + D, the mean of
      // vh² is (vh² + vh(vh + D) + (vh + D)²)/3. Frozen, a stage lighting at
      // 4.7 km/s is charged 5.4 m/s² of sink for the whole burn instead of an
      // average of about 2.5, which pushed the optimum toward a flat, short
      // burn and handed Centaur V and Vinci under 19 t trajectories that fell
      // back into the air.
      const vhEnd = vhMag + D;
      const gEffBurn = MU_EARTH / (rm * rm) - (vhMag * vhMag + vhMag * vhEnd + vhEnd * vhEnd) / (3 * rm);
      let capTheta = p.pitchMax;
      let bestH = -Infinity;
      for (let k = 0; k <= 10; k++) {
        const th = (p.pitchMin + ((p.pitchMax - p.pitchMin) * k) / 10) * DEG;
        const u = aT * Math.cos(th);
        if (u < 0.05) continue;
        const tg = Math.min(D / u, 3000);
        const hEnd = inp.altitude + vz * tg + 0.5 * (aT * Math.sin(th) - gEffBurn) * tg * tg;
        if (hEnd > bestH) {
          bestH = hEnd;
          capTheta = th / DEG;
        }
      }
      theta = Math.min(theta, capTheta);
      // Apoapsis ceiling: there is no point climbing once the osculating
      // apoapsis already reaches the insertion apoapsis. The ceiling is squeezed
      // from pitchMax down over one "excess apoapsis" band, which keeps the
      // steering continuous instead of switching. It only applies to a stage
      // that could hold altitude if it wanted to (g_eff < a_T); for a
      // thrust-deficient stage the apoapsis is not the problem — the periapsis
      // is — and the cap above already governs. The floor is level flight
      // unless the vehicle is also above the insertion altitude, in which case
      // it may descend toward it.
      // The ceiling engages as soon as the vehicle is out of the atmosphere, not
      // only within a band of the insertion altitude. A stage climbing from a
      // 200 km staging altitude to a 500 km circular target spends minutes
      // between the two, and with the old altitude gate nothing limited the
      // apoapsis over that whole stretch: it ran out to 2 474 km while the
      // periapsis chased it, which is what made direct insertion into a circular
      // orbit impossible for a stack with no restart. Above ~110 km there is no
      // aerodynamic reason to keep climbing once the apoapsis is where the plan
      // wants it, so the gate is the lower of the two.
      //
      // Not on the way down while still far from orbital speed. A heavily
      // lofted weak stage (Centaur V under 19 t) peaks above the insertion
      // apoapsis and then descends while it builds the last two kilometres per
      // second; its osculating apoapsis is then behind it and says nothing
      // about climbing, and squeezing the pitch to `pitchMin` there dived it
      // from 440 km into the air. What it lacks is periapsis, which is the
      // thrust-limited cap's business.
      const band = Math.max(15e3, 0.08 * this.insertionApoapsis);
      //
      // Nor while this stage is flying a lofted hand-off (`vzT > 0`): it is
      // handing over CLIMBING on purpose, so that the weak stage after it
      // keeps altitude while it builds speed, and an apoapsis past the
      // insertion apoapsis is the loft working. Squeezing the pitch there
      // flattened PSLV-XL's third stage at 210 km and left a 0.22 g PS4 to
      // sink into the air.
      const sinkingShort = vz < 0 && D > 500;
      if (gEff < aT && !sinkingShort && !(vzT > 0) && inp.altitude > Math.min(this.insertionAltitude - band, 110e3)) {
        const excess = isFinite(inp.apoapsisAlt) ? (inp.apoapsisAlt - this.insertionApoapsis) / band : 4;
        const f = Math.max(0, Math.min(1, excess));
        const floorTheta = inp.altitude > this.insertionAltitude - 15e3 ? p.pitchMin : Math.min(0, p.pitchMax);
        const pitchCeiling = p.pitchMax + f * (floorTheta - p.pitchMax);
        theta = Math.min(pitchCeiling, theta);
      }
      theta = Math.max(p.pitchMin, Math.min(p.pitchMax, theta));
      predictedApoapsis = inp.altitude + vz * Tplan + 0.5 * aZ * Tplan * Tplan;
      pitchDeg = theta;
      // yaw feedback: null the out-of-plane velocity component over ~min(T, 90 s);
      // into a fixed plane, the distance from it too — the lateral acceleration
      // that brings both to zero at the cut-off, T seconds out (held to a minute
      // at the end, where the gains would otherwise run away)
      const vOut = dot(inp.v, nDes);
      const Ty = Math.max(T, 60);
      const aLat = this.plane ? -(6 * dot(inp.r, nDes) / (Ty * Ty) + 4 * vOut / Ty) : -vOut / Math.min(T, 90);
      const lat = Math.max(-0.35, Math.min(0.35, aLat / aT));
      const inPlane = add(scale(hDir, Math.cos(theta * DEG)), scale(up, Math.sin(theta * DEG)));
      return normalize(add(scale(inPlane, Math.sqrt(Math.max(0, 1 - lat * lat))), scale(nDes, lat)));
    };

    switch (this.phase) {
      case 'vertical':
        // on the plumb line, on which the stack stands on its pad (group (b))
        dir = nHat;
        pitchDeg = 90;
        break;
      case 'pitchProgram': {
        // Pitch above the local horizon, on the launch azimuth over the ground
        // (the plan's rotating-frame azimuth, as the gravity turn's hold below).
        // That azimuth is the one that also takes the Earth's rotation out of
        // the plane: a plane fixed in inertial space where the programme starts
        // left the pad's eastward speed across it, 0.8° of RAAN off an ISS
        // target at insertion and up to 9° of yaw on Blok I (2026-10-01).
        // Measured from the geodetic vertical, the across-plane lean faded out over the first Θ_f of pitch-over.
        const theta = programmePitch(programme!, inp.t) * DEG;
        const frame = leaned(Math.max(0, 1 - (90 - theta / DEG) / PROGRAMME_LEAN_FADE_DEG));
        dir = normalize(add(scale(frame.v, Math.sin(theta)), scale(frame.h, Math.cos(theta))));
        pitchDeg = theta / DEG;
        pitchUp = frame.v;
        break;
      }
      case 'kick': {
        // About the plumb line: cos θ·n̂ + sin θ·ĥ, ĥ = ĉ × n̂, the pitch from n̂; fading the lean across the plane
        // over the kick left the ground heading up to 8.6° off the plan (W-L, Task 3, "Then", item 3).
        const f = kickProgress();
        const theta = p.kickAngle * DEG * f;
        const frame = leaned(1);
        dir = normalize(add(scale(frame.v, Math.cos(theta)), scale(frame.h, Math.sin(theta))));
        pitchDeg = 90 - theta / DEG;
        pitchUp = frame.v;
        break;
      }
      case 'gravityTurn': {
        const turnSpeed = norm(turnVelocity);
        // It follows the velocity; its azimuth hold and pitch floor are measured in the geodetic plane frame (n̂_p, ĥ_p).
        let vDir = turnSpeed > 1 ? scale(turnVelocity, 1 / turnSpeed) : nP;
        // A pitch programme flown open-loop to a fixed hand-over (`closedLoopStart`)
        // holds the launch azimuth, as the R-7's lateral stabilisation held its
        // strap-ons in the firing plane (PHY-01). Following the ground track
        // instead, a six-DOF flight let the wind and its own attitude loop turn the
        // plane for 140 s that the closed loop, steering into the plane through
        // wherever the vehicle is, could not take back: an ISS target's RAAN missed
        // by 0.8° calm and up to 2.1° in the reference winds (0.1° held). A closed loop that will fly into the target
        // plane (`this.plane`) steers it out itself; the point mass has neither wind
        // nor an attitude loop (six-DOF only, `requireDownrangeKick`).
        if (fixedHandover && !this.plane && inp.requireDownrangeKick) {
          const climb = Math.max(-1, Math.min(1, dot(vDir, nP)));
          vDir = normalize(add(scale(nP, climb), scale(hP, Math.sqrt(1 - climb * climb))));
        }
        // Pitch-program limit: do not let the commanded pitch fall faster than
        // maxTurnRate. Flying the nose above the velocity vector costs angle of
        // attack, so the deviation is charged against the q·α budget below.
        const pitchNow = Math.asin(Math.max(-1, Math.min(1, dot(vDir, nP))));
        const pitchMinRad = (90 - p.kickAngle - p.maxTurnRate * Math.max(0, inp.t - this.kickEnd)) * DEG;
        if (pitchNow < pitchMinRad && pitchMinRad > 0) {
          const horiz = normalize(add(vDir, scale(nP, -dot(vDir, nP))));
          vDir = normalize(add(scale(horiz, Math.cos(pitchMinRad)), scale(nP, Math.sin(pitchMinRad))));
        }
        // Blend toward the closed-loop command as the atmosphere thins out.
        const wQ = inp.t > 30 && height > 20e3 ? smoothstep((12000 - inp.q) / 8000) : 0;
        const blendWidth = 20e3;
        // a hand-over fixed in time (`closedLoopStart`) is not blended in early
        const w = fixedHandover ? 0 : Math.max(wQ, smoothstep((height - (p.gravityTurnEnd - blendWidth)) / blendWidth));
        if (w > 0) {
          const cl = closedLoopDir();
          dir = normalize(add(scale(vDir, 1 - w), scale(cl, w)));
        } else {
          const lift = p.design?.noseUp;
          dir = lift && inp.t > 60 && inp.q < lift.belowQ ? slerpLimited(vDir, up, lift.deg * DEG) : vDir;
        }
        pitchDeg = Math.asin(Math.max(-1, Math.min(1, dot(dir, nP)))) / DEG;
        pitchUp = nP;
        break;
      }
      case 'closedLoop':
        // radial, as before (e): its law and its targets are geocentric (guide-NOTES)
        dir = closedLoopDir();
        pitchUp = up;
        break;
    }

    // Angle-of-attack placard: whatever the guidance asks for, the vehicle only
    // flies the part of it that the q·α budget allows.
    if (this.phase !== 'vertical' && inp.q > 150) {
      const vAirMag = norm(inp.vAir);
      if (vAirMag > 30) {
        const vDir = scale(inp.vAir, 1 / vAirMag);
        dir = slerpLimited(vDir, dir, alphaBudget(inp.q));
        pitchDeg = Math.asin(Math.max(-1, Math.min(1, dot(dir, pitchUp)))) / DEG;
      }
    }

    // ------------------------------------------------------------- throttle
    let throttle = 1;
    const flown = p.design?.boostThrottle;
    if (inp.isFirstStage && flown) throttle = throttleAt(flown, inp.t);
    else if (inp.isFirstStage && inp.maxQThrottle && inp.q > inp.maxQThrottle.qStart) throttle = inp.maxQThrottle.throttle;
    throttle = Math.min(throttle, loadReliefThrottle(inp.q, inp.maxQPlacard));
    // The limit holds the commanded thrust and the thrust tailing off together under `maxAccel`; with none tailing off,
    // it is the commanded thrust alone, as it was.
    const tail = inp.thrustAccelTail ?? 0;
    if (inp.thrustAccelFull + tail > inp.maxAccel && inp.maxAccel > 0 && inp.thrustAccelFull > 0) {
      throttle = Math.min(throttle, Math.max(0, inp.maxAccel - tail) / inp.thrustAccelFull);
    }
    this.lastPitch = pitchDeg;
    return { dir, throttle, pitchDeg, phase: this.phase, predictedApoapsis };
  }
}

/** A throttle given at points of time, straight between them and held outside. */
function throttleAt(points: readonly (readonly [number, number])[], t: number): number {
  const next = points.findIndex(([at]) => at > t);
  if (next <= 0) return points[next < 0 ? points.length - 1 : 0][1];
  const [t0, a] = points[next - 1], [t1, b] = points[next];
  return a + (b - a) * (t - t0) / (t1 - t0);
}

function smoothstep(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/**
 * Velocity-to-be-gained steering for orbital burns. Returns the desired
 * inertial velocity at the current position for the given burn objective.
 */
export function desiredVelocity(
  r: Vec3,
  v: Vec3,
  kind: 'raiseApoapsis' | 'shapeAtApoapsis' | 'circularize',
  targetApoapsis: number | undefined,
  targetPeriapsis: number | undefined,
  targetInclination: number | undefined,
  fixedNormal?: Vec3,
): Vec3 {
  const rm = norm(r);
  const rHat = scale(r, 1 / rm);
  const curNormal = normalize(cross(r, v));
  if (kind === 'raiseApoapsis') {
    // Also used to lower an apoapsis that overshot: the desired speed is simply
    // the speed of the transfer ellipse at this radius, above or below the
    // current speed.
    const rA = R_EARTH + (targetApoapsis ?? 0);
    const a = (rm + Math.max(rA, rm * 0.5)) / 2;
    const speed = Math.sqrt(MU_EARTH * (2 / rm - 1 / a));
    const hDir = normalize(cross(curNormal, rHat));
    return scale(hDir, speed);
  }
  // shapeAtApoapsis / circularize: current radius becomes apoapsis (or the circular radius)
  const rP = R_EARTH + (targetPeriapsis ?? rm - R_EARTH);
  const a = (rm + Math.min(rP, rm)) / 2;
  const speed = Math.sqrt(MU_EARTH * (2 / rm - 1 / a));
  const nDes = fixedNormal ?? (targetInclination !== undefined ? planeNormalThrough(rHat, targetInclination, curNormal) : curNormal);
  const hDir = normalize(cross(nDes, rHat));
  return scale(hDir, speed);
}

/** Convenience: current osculating elements. */
export const osculating = elementsFromState;

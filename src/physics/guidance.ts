/**
 * Ascent guidance: vertical rise → pitch-over kick → zero-angle-of-attack
 * gravity turn → closed-loop pitch/yaw steering into the insertion orbit.
 * The kick is made about the plumb line, toward the planned heading in its local-level frame (W-L, Task 3,
 * "Then", item 3, "What Falcon 9's row showed"): faded into the plane, it left the heading up to 8.6° off the plan.
 *
 * The closed loop flies a plan of the whole burn ahead (src/physics/ascent-plan.ts): every stage left, with its own
 * thrust and mass flow and the gaps between them, along one pitch line that meets the insertion orbit's height and
 * climb rate at its speed. The line belongs to no stage, so a staging does not move the nose. The law before it
 * planned on the burning stage alone: near its burnout that stage could no longer reach the height, or had speed to
 * spare, and the nose was pressed down before the separation and swung up after it, by 10° to 38° over the fleet.
 *
 * Two limits stand between the plan and the nose:
 *  - a dynamic-pressure angle-of-attack budget (q·α), so guidance has almost
 *    no authority in dense air and full authority above ~60 km;
 *  - the vehicle's pitch limits, which the plan is flown inside of from the start, so that it counts on no pitch it
 *    will not be given.
 * The apoapsis cut-off in `Simulation.checkAscent` still ends a burn that has passed its orbit.
 */
import { apoapsisOf, LOST, planAscent, plannedPitch, speedAhead, type AscentPlan, type PlanSegment, type PlanTarget } from './ascent-plan';
import { flightMath as Math } from '../astro/base/flight-math';
import { density } from './atmosphere';
import type { GuidanceParams } from '../types';
import { DEG, MU_EARTH, R_EARTH } from './constants';
import { Vec3, v3, add, scale, dot, cross, norm, normalize, slerpLimited, turnLimited } from './vec3';
import { enuFrame, elementsFromState } from './orbital';

/**
 * The highest the closed loop holds the nose, deg, on a designed ascent that burns straight to its orbit or turns aside on the way, as PEG after it
 * may (`MAX_TURN`, src/physics/explicit-guidance.ts). Such a flight climbs steeply between: held to the vehicle's own limit, 35° or so, it was
 * pressed down to it and lifted again by PEG, H-IIA to 420 km by 10°. A coast between two of its burns is not in the plan, which would climb
 * steeper to do without it.
 */
const DESIGN_PITCH_MAX = 60;

/**
 * The pitch limit, deg, of a stage with the share `left` of its engines, whose limit with all of them is `whole`: the pitch at which they lift as
 * much as all of them do at `whole`, and no more than a designed ascent and PEG may take (`DESIGN_PITCH_MAX`).
 */
export function pitchLimitOn(left: number, whole: number): number {
  return Math.max(whole, Math.min(DESIGN_PITCH_MAX, Math.asin(Math.min(1, Math.sin(whole * DEG) / Math.max(1e-6, left))) / DEG));
}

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
  /** set while the closed loop has a share in `dir`: the flight then swings the nose no faster than `ASCENT_COMMAND_RATE` */
  planned?: true;
  /** apoapsis altitude the current plan expects at cut-off, m */
  predictedApoapsis: number;
}

/**
 * Angle-of-attack budget: the product q·α a launcher may fly, Pa·rad.
 * 2100 Pa·rad ≈ 3° at 40 kPa, 12° at 10 kPa, unlimited below ~1 kPa — the
 * usual shape of a structural/aerodynamic q·α placard.
 */
export const Q_ALPHA_BUDGET = 2100;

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

/** How near a flight has to come to the plane it turns into, rad from the Earth's centre, before the place it is at no longer counts (`planeAhead`). */
const PLANE_NEAR = 0.15 * DEG;
/**
 * The normal of the plane an ascent steers into where it turns into one that its pad does not lie in (`AscentDesign.planeDeg`): `plane`, its normal, until the
 * flight has come within `PLANE_NEAR` of it, some minute before the second stage is empty, and from there on that plane leant until it holds the place the flight
 * is at, so that only the speed across it is left to take away. A law that brings both the place and the speed to nothing at the end of the burn
 * counts on the kick stage's eight minutes for it where the second stage falls a little short, and the second stage left it with 90 m/s across the plane.
 */
export function planeAhead(rHat: Vec3, plane: Vec3): Vec3 {
  const off = dot(rHat, plane);
  return Math.abs(off) > PLANE_NEAR ? plane : normalize(add(plane, scale(rHat, -off)));
}

/**
 * How long before the first stage's cut-off a nose held above the airflow (`AscentDesign.noseUp`), or left off it by the closed loop (`noseDown`), starts back to it, s of
 * burn at full thrust (some 10 s of flight at the 60 to 65 % that Electron flies there). No engine steers between the cut-off
 * and the second stage's ignition, and the air there turns a stack over that is let go at an angle to it: Falcon 9 with 5 t swung its nose through 28° in
 * calm air in the 40 s after the cut-off, 7° from a level nose (six-DOF, S20-LV §18).
 */
const NOSE_DOWN_TIME = 6;
/** The dynamic pressure, Pa, under which the air no longer turns a stack that no engine steers. */
const NOSE_FREE_Q = 20;
/** What is left of the burn under way, s. */
const burnLeft = (burn: readonly PlanSegment[]): number => { let s = 0; for (const b of burn) { if (!b.a0) break; s += b.tb; } return s; };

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
  /**
   * The thrust acceleration no throttle commands: engines of the stack shut down and tailing off (strap-ons after their
   * burnout, still attached), at the step's start, m/s^2. The acceleration limit counts it beside the commanded thrust
   * (plan S20-WL, Task 3 after (k)). Absent, none: every command is the one before, bit for bit.
   */
  thrustAccelTail?: number;
  /**
   * With engines of the active stage lost, the share left of what the whole stage would have over its weight: the gravity
   * turn's pitch floor falls at that share of its rate (docs/PHYSICS.md §5). Absent, none lost: the floor's own rate.
   */
  climbShare?: number;
  /**
   * With engines of the active stage lost, the share left of those that should be running: the closed loop may then raise
   * the pitch limit (`pitchLimitOn`, docs/PHYSICS.md §5.1). Absent, none lost: the vehicle's own limit.
   */
  enginesLeft?: number;
  isFirstStage: boolean;
  maxQThrottle?: { qStart: number; throttle: number };
  /** the vehicle's own throttle against mission time (`VehicleSpec.boostThrottle`), for an ascent that is not designed */
  boostThrottle?: readonly (readonly [number, number])[];
  maxAccel: number;
  /** structural dynamic-pressure placard of the vehicle, Pa */
  maxQPlacard: number;
  /** the burn ahead, stage by stage, which the closed loop plans on (`burnAhead`, src/physics/ascent-plan.ts) */
  burnAhead: () => readonly PlanSegment[];
  /** the direction last commanded, from which the closed loop swings the nose, and the fastest it does, rad/s */
  steered?: Vec3;
  swingRate?: number;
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
 * Θ_f, deg: a stored programme's across-plane lean (the plumb line's component across the flight plane) is faded out
 * over this much of its pitch-over, from 90° to 90° − Θ_f (plan S20-WL, group (e); answer 25 (ก)). A modelling
 * constant of W-L's, not a vehicle's figure: 1° is about T+5 to T+10 s of the R-7's programme.
 */
export const PROGRAMME_LEAN_FADE_DEG = 1;

/** How often the closed loop plans the burn ahead anew, s of flight. */
export const PLAN_CYCLE_S = 1;
/** The least horizontal speed the plan still counts on gaining, m/s: past its cut-off speed the stage still has a plan to burn on by. */
const MIN_SPEED_TO_GO = 30;

export class AscentGuidance {
  phase: AscentPhase = 'vertical';
  private kickStart = -1;
  private kickEnd = -1;
  /** The kick flown, deg: less than the angle set when engines are out before it starts, by the share the climb has left. */
  private kick = 0;
  /** How far the gravity turn's pitch floor has been held up by lost engines, deg, and when it was last looked at, s. */
  private floorHeld = 0;
  private floorAt = -1;
  /** The gravity turn's speed over the ground, m/s, and its pitch above the horizon, deg, before the nose is held off it (`AscentDesign.turnPitch`). */
  turn?: readonly [number, number];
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
  /** The plan the closed loop flies, the one before it, the burn they fly, and when the next is made, s. */
  private plan?: AscentPlan;
  private planBefore?: AscentPlan;
  private burn: readonly PlanSegment[] = [];
  private nextPlan = -Infinity;
  /** the pitch limit in the place of the vehicle's own, once engines lost have made that one too low, ° */
  private pitchRaised?: number;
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
    /** Set once the closed loop has a share in the command. */
    let planned: true | undefined;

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
      this.kick = p.kickAngle * (inp.climbShare ?? 1);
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
      // A stored turn begins at the speed at which its nominal flight's kick ended: past it the kick is over, though a head wind has not let the velocity turn that far.
      const begins = p.design?.turnPitch?.[0][0], turnDue = begins !== undefined && norm(turnVelocity) > begins + 1;
      if (inp.t - this.kickStart >= p.kickDuration && (angFromVertical >= this.kick * DEG || turnDue)) {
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

    // A designed ascent that leaves on another heading than its plane's has its nose turned far aside: its pitch and its heading are turned
    // side by side (`turnLimited`). The shortest way between the two lifted the nose by up to 20° halfway.
    const aside = p.design?.azimuthDeg !== undefined, steep = aside || (p.design?.direct === true && p.design.coastS === undefined);
    const highest = steep ? Math.max(p.pitchMax, DESIGN_PITCH_MAX) : p.pitchMax;
    // --------------------------------------------------- closed-loop steering
    const closedLoopDir = (): Vec3 => {
      const rm = norm(inp.r);
      const vz = dot(inp.v, up);
      const vh = norm(add(inp.v, scale(up, -vz)));
      const nDes = this.plane ? p.design?.planeDeg !== undefined ? planeAhead(up, this.plane) : this.plane : planeNormalThrough(up, this.ascentInclination, normalize(cross(inp.r, inp.v)));
      const fixed = nDes === this.plane;
      const hDir = normalize(cross(nDes, up));
      // The plan (src/physics/ascent-plan.ts): the burn of every stage left, flown to the insertion orbit's perigee, or
      // for a suborbital target to its ellipse at the height it is cut off at, still climbing. Made anew every
      // `PLAN_CYCLE_S`, the new one taken up over the cycle.
      if (inp.t >= this.nextPlan) {
        const rIns = R_EARTH + this.insertionAltitude, ellipse = this.suborbital;
        const perigee = Math.sqrt(MU_EARTH * (2 / rIns - 2 / (rIns + R_EARTH + this.insertionApoapsis)));
        // An ellipse is met as well at one height as at another: a Redstone's, at 60 km.
        const target: PlanTarget = ellipse ? { r: rIns, off: this.insertionAltitude, at: (r) => { const e = ellipseVelocityAt(r, ellipse); return { vz: e.radial, vh: Math.max(e.horizontal, vh + MIN_SPEED_TO_GO) }; } }
          : { r: rIns, at: () => ({ vz: 0, vh: Math.max(perigee, vh + MIN_SPEED_TO_GO) }) };
        this.burn = inp.burnAhead();
        this.planBefore = this.plan;
        const before = this.plan, nose = inp.steered && Math.asin(Math.max(-1, Math.min(1, dot(inp.steered, up))));
        const within = (limit: number): AscentPlan =>
          planAscent(inp.t, { r: rm, vz, vh }, this.burn, target, p.pitchMin * DEG, limit * DEG, before, nose, inp.swingRate);
        const limit = this.pitchRaised ?? highest;
        this.plan = within(limit);
        // Engines lost, and the plan falls back into air too thick for it. The plan knows no air: it counts on a nose held at the
        // limit there, which the q·α budget would press down. The limit at which the engines left lift as much is then taken, if
        // a line within it gets there above that air, and kept, so that the nose does not come down again when the stage is dropped.
        const raised = inp.enginesLeft === undefined ? limit : pitchLimitOn(inp.enginesLeft, highest);
        if (raised > limit) {
          const ground = inp.altitude - (inp.height ?? inp.altitude), eastward = norm(inp.v) - norm(inp.vAir);
          const pressedDown = ({ end }: AscentPlan, most: number): boolean => {
            const airspeed = Math.max(0, end.lowSpeed - eastward);
            return alphaBudget(density(end.low - R_EARTH - ground) * airspeed * airspeed / 2) < most * DEG;
          };
          if (pressedDown(this.plan, limit)) {
            const higher = within(raised);
            if (higher.end.short <= 0 && higher.miss < LOST && !pressedDown(higher, raised)) { this.plan = higher; this.pitchRaised = raised; }
          }
        }
        this.nextPlan = inp.t + PLAN_CYCLE_S;
      }
      const plan = this.plan!, fresh = smoothstep((inp.t - plan.t0) / PLAN_CYCLE_S);
      const pitch = this.planBefore ? plannedPitch(this.planBefore, inp.t) * (1 - fresh) + plannedPitch(plan, inp.t) * fresh : plannedPitch(plan, inp.t);
      predictedApoapsis = apoapsisOf(plan.end);
      pitchDeg = pitch / DEG;
      // Yaw feedback: null the out-of-plane velocity component over the time to go, 90 s at most; into a fixed plane, the
      // distance from it too — the lateral acceleration that brings both to zero at the cut-off (held to a minute at the
      // end, where the gains would otherwise run away). Its share of the thrust is taken on the speed the burn ahead
      // gives over that time, not on the thrust of the moment, which is nothing between two stages.
      const vOut = dot(inp.v, nDes);
      const T = Math.max(1, plan.t0 + plan.line.span - inp.t), Ty = fixed ? Math.max(T, 60) : Math.min(T, 90);
      const aLat = fixed ? -(6 * dot(inp.r, nDes) / (Ty * Ty) + 4 * vOut / Ty) : -vOut / Ty;
      const mean = speedAhead(this.burn, inp.t - plan.t0, Math.min(T, Ty)) / Math.min(T, Ty);
      const lat = Math.max(-0.35, Math.min(0.35, aLat / Math.max(1, mean)));
      const inPlane = add(scale(hDir, Math.cos(pitch)), scale(up, Math.sin(pitch)));
      return normalize(add(scale(inPlane, Math.sqrt(1 - lat * lat)), scale(nDes, lat)));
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
        const theta = this.kick * DEG * f;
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
        // An ascent designed to turn into a plane that its pad does not lie in (`planeDeg`) has such a plane too, and is to leave on the heading
        // it was designed for, in both models: left to the wind, which has more than the 2.7° of its kick to say there, 16 m/s turned it by 116°.
        if (p.design?.planeDeg !== undefined || (fixedHandover && !this.plane && inp.requireDownrangeKick)) {
          const climb = Math.max(-1, Math.min(1, dot(vDir, nP)));
          vDir = normalize(add(scale(nP, climb), scale(hP, Math.sqrt(1 - climb * climb))));
        }
        // Pitch-program limit: do not let the commanded pitch fall faster than
        // maxTurnRate. Flying the nose above the velocity vector costs angle of
        // attack, so the deviation is charged against the q·α budget below.
        const pitchNow = Math.asin(Math.max(-1, Math.min(1, dot(vDir, nP))));
        if (inp.climbShare !== undefined) this.floorHeld += p.maxTurnRate * (1 - inp.climbShare) * (inp.t - Math.max(this.floorAt, this.kickEnd));
        this.floorAt = inp.t;
        const pitchMinRad = (90 - this.kick - p.maxTurnRate * Math.max(0, inp.t - this.kickEnd) + this.floorHeld) * DEG;
        if (pitchNow < pitchMinRad && pitchMinRad > 0) {
          const horiz = normalize(add(vDir, scale(nP, -dot(vDir, nP))));
          vDir = normalize(add(scale(horiz, Math.cos(pitchMinRad)), scale(nP, Math.sin(pitchMinRad))));
        }
        // A designed turn is flown by the nominal flight's pitch at this speed: followed freely, a gravity turn grows away from its path.
        const stored = inp.isFirstStage ? p.design?.turnPitch : undefined;
        if (stored) {
          // straight between its points, as the throttle is
          const pitch = throttleAt(stored, turnSpeed) * DEG, horiz = normalize(add(vDir, scale(nP, -dot(vDir, nP))));
          vDir = normalize(add(scale(horiz, Math.cos(pitch)), scale(nP, Math.sin(pitch))));
        }
        this.turn = [turnSpeed, Math.asin(Math.max(-1, Math.min(1, dot(vDir, nP)))) / DEG];
        // Blend toward the closed-loop command as the atmosphere thins out.
        const wQ = inp.t > 30 && height > 20e3 ? smoothstep((12000 - inp.q) / 8000) : 0;
        const blendWidth = 20e3;
        // A hand-over fixed in time (`closedLoopStart`) is not blended in early, nor is a designed ascent whose nose
        // after the thick air is its flights' own (`noseUp`); another designed one is, but never by its height alone.
        const w = p.design && !p.design.noseUp ? wQ : fixedHandover ? 0 : Math.max(wQ, smoothstep((height - (p.gravityTurnEnd - blendWidth)) / blendWidth));
        if (w > 0) {
          const cl = closedLoopDir();
          planned = true;
          dir = aside ? turnLimited(vDir, cl, Infinity, up, w) : normalize(add(scale(vDir, 1 - w), scale(cl, w)));
        } else {
          const lift = p.design?.noseUp, kept = lift && inp.isFirstStage ? Math.min(lift.deg, lift.atStaging ?? 0) : 0;
          dir = lift && inp.t > 60 && inp.q < lift.belowQ ? slerpLimited(vDir, up, (kept + (lift.deg - kept) * (inp.isFirstStage ? Math.min(1, burnLeft(inp.burnAhead()) / NOSE_DOWN_TIME) : 1)) * DEG) : vDir;
        }
        pitchDeg = Math.asin(Math.max(-1, Math.min(1, dot(dir, nP)))) / DEG;
        pitchUp = nP;
        break;
      }
      case 'closedLoop':
        // radial, as before (e): its law and its targets are geocentric (guide-NOTES)
        dir = closedLoopDir();
        planned = true;
        pitchUp = up;
        break;
    }

    // A turn that is blended into the closed loop ends with the nose off the airflow: that goes back to nothing before the engine cuts off, and stays so
    // until one steers again, or the air is too thin to matter. Electron with 50 kg swung through 27° in that gap, 3.5° off the airflow at its start (six-DOF, S20-LV §19).
    const atStaging = p.design?.noseDown ? 0 : p.design?.noseUp?.atStaging;
    if (atStaging !== undefined && (this.phase === 'gravityTurn' || this.phase === 'closedLoop') && inp.t > 60 && inp.q > NOSE_FREE_Q && inp.q < 12000) {
      const share = burnLeft(inp.burnAhead()) / NOSE_DOWN_TIME, speed = norm(inp.vAir);
      if (share < 1 && speed > 30) {
        const flow = scale(inp.vAir, 1 / speed), off = Math.acos(Math.max(-1, Math.min(1, dot(flow, dir)))), kept = Math.min(off, atStaging * DEG);
        dir = slerpLimited(flow, dir, kept + share * (off - kept));
        pitchDeg = Math.asin(Math.max(-1, Math.min(1, dot(dir, pitchUp)))) / DEG;
      }
    }

    // Angle-of-attack placard: whatever the guidance asks for, the vehicle only
    // flies the part of it that the q·α budget allows.
    if (this.phase !== 'vertical' && inp.q > 150) {
      const vAirMag = norm(inp.vAir);
      if (vAirMag > 30) {
        const vDir = scale(inp.vAir, 1 / vAirMag);
        dir = aside && planned ? turnLimited(vDir, dir, alphaBudget(inp.q), up) : slerpLimited(vDir, dir, alphaBudget(inp.q));
        pitchDeg = Math.asin(Math.max(-1, Math.min(1, dot(dir, pitchUp)))) / DEG;
      }
    }

    // ------------------------------------------------------------- throttle
    let throttle = 1;
    const flown = p.design ? p.design.boostThrottle : inp.boostThrottle;
    // the programme is of the whole stage's thrust: with engines of it failed, the others make it up as far as they can
    if (inp.isFirstStage && flown) throttle = Math.min(1, throttleAt(flown, inp.t) / (inp.enginesLeft || 1));
    else if (inp.isFirstStage && inp.maxQThrottle && inp.q > inp.maxQThrottle.qStart) throttle = inp.maxQThrottle.throttle;
    else if (!inp.isFirstStage && p.design?.upperThrottle) throttle = throttleAt(p.design.upperThrottle, inp.t);
    throttle = Math.min(throttle, loadReliefThrottle(inp.q, inp.maxQPlacard));
    // The limit holds the commanded thrust and the thrust tailing off together under `maxAccel`; with none tailing off,
    // it is the commanded thrust alone, as it was.
    const tail = inp.thrustAccelTail ?? 0;
    const own = inp.isFirstStage ? p.design?.boostMaxAccel : undefined, maxAccel = own !== undefined && inp.maxAccel > 0 ? Math.min(own, inp.maxAccel) : own ?? inp.maxAccel;
    if (inp.thrustAccelFull + tail > maxAccel && maxAccel > 0 && inp.thrustAccelFull > 0) {
      throttle = Math.min(throttle, Math.max(0, maxAccel - tail) / inp.thrustAccelFull);
    }
    this.lastPitch = pitchDeg;
    return { dir, throttle, pitchDeg, phase: this.phase, predictedApoapsis, ...(planned && { planned }) };
  }
}

/** A throttle given at points of time, straight between them and held outside. */
export function throttleAt(points: readonly (readonly [number, number])[], t: number): number {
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

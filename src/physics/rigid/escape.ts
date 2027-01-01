/**
 * The Soyuz launch escape system (САС, roadmap G06) as rigid bodies: the head
 * section pulled off the rocket by the escape tower or by the fairing's own
 * motors, the whole spacecraft separated from the rocket after the fairing is
 * gone, and the descent module that comes out of either and lands on its
 * parachutes and soft-landing motors.
 *
 * Three ways out, by the time of the abort (docs/PHYSICS.md §8.3):
 *
 * - `tower`, on the pad and up to the tower's jettison at T+113.5 s: the head
 *   section (tower, upper fairing, orbital and descent modules) leaves the
 *   service module behind on the tower's main motor, pushed sideways by its
 *   control motor; the fairing's grid fins open; the descent module drops out
 *   of the fairing near the top of the climb.
 * - `fairing`, from the tower's jettison to the fairing's (T+153.3 s): the four
 *   solid motors on the fairing (РДГ 860М) do the tower's work, as on Soyuz
 *   MS-10.
 * - `separation`, after the fairing is gone: the spacecraft is released from
 *   the rocket, its modules part, and the descent module flies a ballistic
 *   entry, as on Soyuz 18a.
 *
 * Each configuration is one rigid body integrated by the same RK4 as the
 * rocket (`integrateRigidStep`), with J2 gravity, the motors as forces at
 * their stations, a low-order aerodynamic model and, for the descent module,
 * its parachutes pulling at their riser point. The descent module is flown in
 * its own axes: +x out of its heat shield, so heat shield first is nose first.
 *
 * Masses and the tower's thrust are sourced (research notes in PHYSICS.md
 * §8.3); the control motor, the fairing motors, the grid fins' effect and the
 * aerodynamic coefficients are estimates, chosen where the sources give none.
 */
import { atmosphere } from '../atmosphere';
import { G0, OMEGA_EARTH } from '../constants';
import { LoadMeter, type CrewLoad } from '../crew-limits';
import type { FlightEarth } from '../flight-earth';
import { stagnationHeatFlux } from '../sim/entry-heating';
import { add, addScaled, clamp, cross, dot, norm, normalize, scale, sub, v3, type Vec3 } from '../vec3';
import { integrateRigidStep, type RigidLoads, type RigidState } from './integrator';
import { quatFromAxisAngle, quatInverseRotate, quatMultiply, quatRotate, type Mat3 } from './math';
import type { RigidTelemetry } from './telemetry';

/**
 * `capsule` (roadmap C01) is no escape: a capsule separated on a suborbital
 * flight, flown home as planned — Mercury-Redstone 3's Freedom 7.
 */
export type EscapeMode = 'tower' | 'fairing' | 'separation' | 'capsule';
/**
 * The escape's progress: motors burning; coasting before the descent module
 * is free; the descent module falling; on its drogue; on its main parachute;
 * down.
 */
export type EscapePhase = 'escape' | 'coast' | 'fall' | 'drogue' | 'main' | 'landed';
/** Which body is flying: the head section, the whole spacecraft, or the descent module alone. */
export type EscapeBody = 'head' | 'spacecraft' | 'capsule';

/**
 * The escape tower above the fairing's nose, m: the adapter truss, the motor,
 * the separation motor's cap. 6.0 m altogether, so that a crewed Soyuz's head
 * is 15.5 m with its 9.5 m fairing (Arianespace's drawing, Soyuz CSG User's
 * Manual 2012, Table A5-1, read off; the owner's figure is 15.59 m; the split
 * is an estimate).
 */
const TOWER_TRUSS = 1.6, TOWER_MOTOR = 3.3, TOWER_CAP = 1.1;
/** The head section's base, the interface with the service module, above the fairing's base, m: its 0.8 m flare and the service module's 2.7 m. */
const HEAD_BASE = 0.8 + 2.7;
/** The fairing from the service module's interface to its nose, m: the crewed fairing's 9.5 m (src/data/parts.ts, `soyuz21a-crew`) less `HEAD_BASE`. */
const HEAD_FAIRING = 9.5 - HEAD_BASE;

/** The data the escape is flown on. Estimates are marked; the rest is sourced (PHYSICS.md §8.3). */
export const ESCAPE = {
  /**
   * nominal tower jettison, s after liftoff: Soyuz-2.1a crewed flights as flown,
   * T+113.45–113.70 s (MS-21, -23 to -27; russianspaceweb, quoting Roscosmos).
   * It was 114.5 s from MKB Iskra's T+114 s and the Soyuz-FG flights' 114–115 s.
   */
  towerJettison: 113.5,
  /** head section with the tower, kg: 7 635 kg (Braeunig) */
  tower: { mass: 1740, propellant: 800,
    /** net axial thrust, N. 76 tf is quoted, but the crews of T-10-1 felt 14–17 g, which needs about 1 MN on this mass (estimate) */
    thrust: 1.05e6, rise: 0.08, burn: 1.55, tailOff: 0.4,
    /** station of the main motor's nozzles and of the control motor above the head section's base, m */
    nozzleX: HEAD_FAIRING + TOWER_TRUSS, controlX: HEAD_FAIRING + TOWER_TRUSS + TOWER_MOTOR,
    /** control motor: a sideways push at the tower's top that turns the head section away from the pad (estimate) */
    controlThrust: 4e3, controlBurn: 1.6,
    truss: TOWER_TRUSS, motor: TOWER_MOTOR, cap: TOWER_CAP,
    length: TOWER_TRUSS + TOWER_MOTOR + TOWER_CAP },
  /**
   * The upper fairing, which leaves with the crew, with its grid fins and its
   * four РДГ 860М motors. The motors are KTRV's (the parent of MKB Iskra, which
   * makes them): 56 kg each, about 3 s, 2.4–4.5 tf each; flown at the middle of
   * that, 3.45 tf (33.8 kN), 135 kN for the four, 0.40 MN·s, in pairs, the
   * second pair 0.32 s after the first (SoyCOM). They were 280 kN for 2.6 s,
   * twice the impulse. Estimates: their 4 × 44 kg of propellant (that impulse
   * at 230 s), their station in the orbital module's zone ("попарно в зоне
   * БО"), and the upper fairing's mass, 1 180 kg: its shell above the joint
   * (6.0 of the 9.5 m, 63 %) of the crewed fairing's 1 645 kg, with the four
   * motors' 224 kg and the fins'.
   */
  fairing: { mass: 1180, propellant: 176, thrust: 135e3, rise: 0.1, burn: 2.85, tailOff: 0.3, pairDelay: 0.32, nozzleX: 4.5,
    /** the head section's length from the service module's interface to the fairing's nose, m */
    length: HEAD_FAIRING,
    /** the fairing's diameter: the crewed fairing's (src/data/parts.ts, `soyuz21a-crew`) */
    diameter: 3.0,
    /** seconds after the abort before the grid fins open (T-10-1: at about 650 m, estimate) */
    finsOpen: 2.5 },
  /** the head section's base above the fairing's base, m (`HEAD_BASE`) */
  headBase: HEAD_BASE,
  orbitalModule: { mass: 1300, x0: 2.25, length: 2.6 },
  descentModule: { mass: 2950, x0: 0, length: 2.24, diameter: 2.17,
    /** heat shield dropped under the main parachute (estimate) */
    heatShield: 90 },
  serviceModule: { mass: 2900, length: 2.7 },
  /** separation of the spacecraft from the rocket after the fairing is gone: springs, m/s (estimate) */
  separationSpeed: 1.0,
  /** the descent module dropping out of the bottom of the fairing, m/s (estimate) */
  capsuleDrop: 2.0,
  /** seconds after the abort before the descent module is free, by mode (estimates); `tower` also frees it at the top of the climb */
  capsuleFree: { tower: 14, fairing: 8, separation: 10 },
  /** below this altitude, m, the parachute is opened on a timer, straight to the main (pad and low aborts) */
  lowAltitude: 3000,
  drogue: { area: 24, cd: 0.6, altitude: 10500, maxSpeed: 260, inflation: 1.5, duration: 16 },
  main: { area: 1000, cd: 0.8, altitude: 7500, reefed: 0.08, reefS: 4, inflation: 4, lowDelay: 1.0 },
  /** soft-landing motors: fire at this height above the ground, m; six motors together, N, for s */
  softLanding: { height: 1.0, thrust: 105e3, burn: 0.25 },
  /** heat shield jettison after the main parachute is fully open, s */
  heatShieldDelay: 12,
} as const;

/**
 * A capsule coming home on its parachutes: its size, its parachutes and what
 * it fires on the way (roadmap C01). Soyuz's descent module (G06) is one; the
 * Mercury capsule another.
 */
export interface DescentCapsule {
  id: 'soyuz' | 'mercury' | 'vostok';
  /** mass, kg, as it falls free (with its heat shield and, until jettisoned, its retropack) */
  mass: number;
  diameter: number;
  /** heat shield's face to the top, m */
  length: number;
  /** its CG above the heat shield's face, m */
  cgAbove: number;
  /** heat shield dropped under the main parachute, kg (0: kept) */
  heatShield: number;
  heatShieldDelay: number;
  /** below this altitude, m, the main opens on a timer (a low abort) */
  lowAltitude: number;
  drogue: { area: number; cd: number; altitude: number; maxSpeed: number; inflation: number; duration: number };
  main: { area: number; cd: number; altitude: number; reefed: number; reefS: number; inflation: number; lowDelay: number };
  softLanding?: { height: number; thrust: number; burn: number };
  /**
   * Retro-rockets fired against the flight direction (Mercury's three), s
   * after the flight's start, each `thrust` N for `burn` s, then the pack
   * of `packMass` kg jettisoned at `jettison` s.
   *
   * A liquid engine on a module of its own (C01: Vostok's TDU-1 on the
   * instrument module) adds the rest, all optional: its thrust rises over
   * `rise` s and, the fuel run out, decays over `tailOff` s ending `burn` s
   * after the start; it burns `isp` s, so the flow comes out of the pack's
   * `propellant`, and what is left of it is gone by the timer's `cutoff`.
   * With `pitch` the thrust line is held inertially, as the attitude was set
   * before the burn (`retroDirection`); without, it follows the flight path.
   */
  retro?: {
    starts: readonly number[]; thrust: number; burn: number; packMass: number; jettison: number;
    rise?: number; tailOff?: number; isp?: number; propellant?: number;
    /** the timer's cut-off, s after the flight's start */
    cutoff?: number;
    /** the Δv the burn was set to give, m/s: a burn that runs out short of it says so */
    planned?: number;
    /** held thrust line: degrees above the local horizontal at ignition, in the orbit plane, against the flight */
    pitch?: number;
    /** the spin the propellant venting from the fuel's run-out to the cut-off gives: deg/s about `axis` (body) */
    vent?: { rate: number; axis: Vec3 };
    /** the straps that hold the pack let go, s after the flight's start, before the pack itself goes at `jettison` */
    straps?: number;
    /** the pack's CG beyond the capsule's along +x, m, for the pair's moments of inertia */
    packX?: number;
  };
  /**
   * The pilot leaves on an ejection seat below this altitude, m, on the way
   * down (Vostok's hatch and seat), and `mass` kg go with him: the capsule
   * lands on its own parachute without him. With `hatch` (its mass, kg) the
   * hatch goes at the altitude, blown off at `hatchSpeed` m/s, and the seat
   * `delay` s later, at up to `speed` m/s along rails `rails` degrees off the
   * capsule's axis, out of the hatch (`hatchNormal`).
   */
  ejection?: { altitude: number; mass: number; hatch?: number; hatchSpeed?: number; delay?: number; speed?: number; rails?: number };
  /**
   * Since plan S20-WL's group (b) every altitude a return reads (the air and
   * the Mach number, the barometric commands, the ground) is the height above
   * the WGS-84 ellipsoid, on which the air, the ground and the launch sites
   * lie. 'wgs84' now only marks a return that comes down on land, which the
   * display tells apart (`landReturn`, src/render/datum.ts): group (j) retired
   * the mapping that moved such a return from the ellipsoid onto the drawn
   * sphere, and what is left is the sphere at rest stood on its ground.
   */
  datum?: 'sphere' | 'wgs84';
  /** axial drag coefficient against Mach on π(diameter/2)² (default: `CAPSULE_CD`, a bell's) */
  cd?: readonly (readonly [number, number])[];
  /**
   * A sphere: the air's resultant passes through its geometric centre
   * whatever the attitude, as drag along the flow; only the CG's offset
   * from the centre (`cgAbove` against the radius) turns it.
   */
  sphere?: boolean;
  /** a pilot chute opened at the ejection's hatch, drawing out the drogue below (area m², drag coefficient, inflation s) */
  pilot?: { area: number; cd: number; inflation: number };
}

/** Soyuz's descent module, as the escape flies it (G06). */
export const SOYUZ_DESCENT: DescentCapsule = {
  id: 'soyuz', mass: ESCAPE.descentModule.mass, diameter: ESCAPE.descentModule.diameter, length: ESCAPE.descentModule.length,
  cgAbove: 0.9, heatShield: ESCAPE.descentModule.heatShield, heatShieldDelay: ESCAPE.heatShieldDelay,
  lowAltitude: ESCAPE.lowAltitude, drogue: ESCAPE.drogue, main: ESCAPE.main, softLanding: ESCAPE.softLanding,
};

/**
 * Freedom 7 (MR-3) from its separation (docs/PHYSICS.md §13.7): 1,295.1 kg
 * with the retropack, 1,169.8 kg for the entry (NASA, *Postlaunch Report for
 * Mercury-Redstone No. 3*, 1961); the 1.892 m heat shield; three 1,000 lbf
 * retro-rockets at T+5:14.1, 5:18.8 and 5:23.6, each about 10 s, the pack off
 * at T+6:13.6; the drogue at 21,000 ft (T+9:38), the 63 ft ring-sail main at
 * 10,600 ft (T+10:15), about 30 ft/s at the water. The drag coefficients,
 * the reefing and the burn time of the retros are estimates.
 */
export const MERCURY_CAPSULE: DescentCapsule = {
  id: 'mercury', mass: 1295.1, diameter: 1.892, length: 2.08, cgAbove: 0.6, heatShield: 0, heatShieldDelay: 0,
  lowAltitude: 0,
  // a 6 ft ribbon drogue, stable through the transonic fall
  drogue: { area: 2.6, cd: 0.55, altitude: 6400, maxSpeed: 400, inflation: 1.0, duration: 300 },
  // 63 ft (19.2 m) ring-sail, 290 m², briefly reefed
  main: { area: 290, cd: 0.75, altitude: 3230, reefed: 0.1, reefS: 4, inflation: 3, lowDelay: 1.0 },
  // separation at T+2:32.3: the retros at +161.8, +166.5, +171.3 s, the pack at +221.3 s
  retro: { starts: [161.8, 166.5, 171.3], thrust: 4448, burn: 10, packMass: 125.3, jettison: 221.3 },
};

/**
 * A sphere's drag coefficient against Mach, on its cross-section: 0.45–0.5
 * subsonic, the transonic rise to about 1.0 by Mach 1.2, 0.92–0.96
 * hypersonic (Hoerner, *Fluid-Dynamic Drag*, ch. 16; Bailey and Hiatt, AIAA
 * J. 10, 1972; modified Newtonian flow gives 0.92 in a perfect gas and about
 * 0.96 in equilibrium air at entry speeds, Anderson, *Hypersonic and
 * High-Temperature Gas Dynamics*). No Soviet value was found.
 */
const SPHERE_CD = [[0, 0.45], [0.6, 0.5], [0.8, 0.75], [1.0, 0.95], [1.2, 1.0], [1.5, 1.02], [2, 1.0], [3, 0.96], [5, 0.94], [10, 0.95], [25, 0.96]] as const;

/**
 * Vostok 3KA from the TDU-1's pressurising command (C01: Vostok-1,
 * docs/PHYSICS.md §13.6): 4,725 kg in orbit, the 2.3 m descent sphere
 * 2,460 kg of it with the pilot, his seat, the survival kit and the
 * parachutes, and the instrument module 2,265 kg with the TDU-1's 280 kg of
 * propellant (Feoktistov (ed.), *Космические аппараты*, 1983, table 3.2).
 *
 * The burn as the OKB-1's preliminary report of 3 May 1961 and Lisov and
 * Afanasyev tell it, timed from the pressurising command (the flight's
 * start, 10:25:04.2 Moscow time): the launch command 2.2 s later, full
 * thrust 1.5 s after it, 1,600 kgf = 15.69 kN (Feoktistov; GCTC; Gudilin)
 * at 266 s (astronautix). A check valve that did not close let fuel into
 * its tank's separator bag, and the fuel ran out 42.2 s after the
 * pressurising command, under a second before the integrator's main command:
 * the thrust's fall over that last second (an estimate) leaves the burn at
 * 132 m/s of the 136 set (Chertok, from Fomin, *Novosti Kosmonavtiki*
 * 2002/4). With no main command the lines stayed open; oxidiser and
 * pressurant at about 60 atm vented through the chamber and the steering
 * nozzles and spun the pair at "no less than 30°/s" (Gagarin's report)
 * until the timer's cut-off at 10:25:48.2 (Baturin, *Novaya Gazeta*, 11
 * April 2021). The spin's axis is an estimate. The engine fired along the
 * attitude the orientation system had set and the gyros held: in the orbit
 * plane, against the flight, `pitch` above the local horizontal at
 * ignition. No source gives that angle (the solar orientation's set angle
 * is not published); it is the one RECONSTRUCTED number of the return
 * (§13.6): 4.7°, the angle that brings the sphere down on its place by
 * Smelovka along the track, in either model, at about 56 km of landing a
 * degree, the orbit's plane held from liftoff and the return flown in the
 * morning's measured wind. Kamanin's diary has the in-flight prediction for
 * this orbit 110 km south of Stalingrad, about 400 km short of where the
 * sphere came down; the model, the full 136 m/s on a level line, comes down
 * 363 km short: the 4 m/s shortfall is 117 km of that and the 4.7° the
 * other 246. The angle has the sign and size an attitude set for the
 * planned orbit would give: on the over-burned orbit the ship was 3.6° of
 * its orbit behind its planned place at the pressurising command, and a
 * thrust line set level for that place and held by the gyros points 3.6°
 * above the local horizontal where it was, within 1.1° of the
 * reconstruction.
 *
 * The planned separation needed the main command, so it never came. The
 * thermal sensors' backup (150 °C on the hull) fired the four straps at
 * 10:36 (the report; Gagarin's clock read 10:35), and the cable mast,
 * whose firing circuit ran through the straps' cutters, held the modules
 * together "for a few seconds" (Siddiqi, *The Space Review*, 2015; 4 s
 * here, an estimate) until the cables parted. The older story of ten
 * minutes on the cables is that wait for the backup. The straps go on the
 * report's time, since the heat that set them off is not sourced.
 *
 * The sphere flew no lift: the air's resultant on a sphere passes through
 * its centre (Feoktistov §3.5), and the CG set toward its thickly shielded
 * bottom (0.2 m here, an estimate) turned that side into the flow. At 7 km
 * by the barometric sensors hatch No. 1 went (its mass, 25 kg, is an
 * estimate) and the pilot chute came out; two seconds later Gagarin was
 * fired out on his seat at up to 20 m/s along rails 64° off the sphere's
 * axis, the seat system 336 kg with him (astronautix: 7.1 % of the ship).
 * The empty sphere, about 2,100 kg (GCAT lists 2,125), came down on its
 * 18 m² braking parachute from 4 km and its 574 m² main from 2.5 km at
 * about 10 m/s (Feoktistov §9.6; GCTC; Siddiqi, *Challenge to Apollo*,
 * 2000). The canopies' drag coefficients are estimates.
 *
 * Every altitude of the return is the height above WGS-84, as every
 * flight's is (group (b)): the air the sphere decelerates in over 30–51° N
 * lies 5–13 km below the 6,378.137 km sphere the orbit's heights are counted
 * from. (`datum` marks the ground the display draws under it.)
 */
export const VOSTOK_CAPSULE: DescentCapsule = {
  id: 'vostok', mass: 4725, diameter: 2.3, length: 2.3, cgAbove: 0.95, heatShield: 0, heatShieldDelay: 0,
  lowAltitude: 0, datum: 'wgs84', sphere: true, cd: SPHERE_CD,
  // the pilot chute 1.5 m² (Feoktistov §9.6; GCTC); its drag coefficient and inflation estimated
  pilot: { area: 1.5, cd: 0.6, inflation: 1.0 },
  drogue: { area: 18, cd: 0.6, altitude: 4000, maxSpeed: 300, inflation: 1.5, duration: 300 },
  main: { area: 574, cd: 0.55, altitude: 2500, reefed: 0.1, reefS: 3, inflation: 4, lowDelay: 1.0 },
  retro: {
    // the launch command 2.2 s after the pressurising command; the fuel out 40 s after it (42.2 s), the
    // timer's cut-off at 44.0 s (10:25:48.2); the 1 s fall of thrust at the run-out is an estimate
    starts: [2.2], thrust: 15690, rise: 1.5, burn: 40, tailOff: 1.0, isp: 266, propellant: 280, cutoff: 44.0, planned: 136,
    // RECONSTRUCTED from the landing point, not from a source: the sphere's along-track place, between the
    // two models (point-mass 1.8 km long of it, six-DOF 3.4 km short), the plane held from liftoff, in the
    // measured wind; 56 km of landing a degree (§13.6)
    pitch: 4.7,
    // about a transverse axis (estimate)
    vent: { rate: 30, axis: v3(0, 0, 1) },
    // the instrument module's CG 2.0 m beyond the sphere's (estimate); the straps at 10:36:00, T+5340 (655.8 s);
    // the cables parted 4 s on (estimate)
    packMass: 2265, packX: 2.0, straps: 655.8, jettison: 659.8,
  },
  // the hatch blown off at 10 m/s (an estimate)
  ejection: { altitude: 7000, hatch: 25, hatchSpeed: 10, delay: 2, mass: 336, speed: 20, rails: 64 },
};

/**
 * Vostok's hatch No. 1 as a unit vector in the sphere's axes (+x the heavy
 * bottom that leads through the entry and toward the instrument module): the
 * three 1 m hatches sit above the sphere's equator (GCTC; Siddiqi), and the
 * seat's rails, along which it leaves through this one, are `rails` degrees
 * off the axis (Feoktistov §9.6), so the hatch faces `rails` degrees from
 * the top. Which side of the axis it is on, body +y, is an estimate.
 */
export function hatchNormal(rails: number): Vec3 {
  const a = rails * Math.PI / 180;
  return v3(-Math.cos(a), Math.sin(a), 0);
}

const EARTH_RATE = v3(0, 0, OMEGA_EARTH);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Piecewise-linear table lookup. */
function table(points: readonly (readonly [number, number])[], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) if (x <= points[i][0]) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    return lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  return points[points.length - 1][1];
}

/** A solid motor's thrust at `t` s after ignition: a linear rise, a plateau, a linear tail-off. */
export function motorThrust(peak: number, rise: number, burn: number, tailOff: number, t: number): number {
  if (t < 0 || t > burn + tailOff) return 0;
  if (t < rise) return peak * t / rise;
  if (t <= burn) return peak;
  return peak * (1 - (t - burn) / tailOff);
}
/** Total impulse of `motorThrust`, N s. */
export const motorImpulse = (peak: number, rise: number, burn: number, tailOff: number): number => peak * (burn - rise / 2 + tailOff / 2);

type Retro = NonNullable<DescentCapsule['retro']>;

/**
 * A liquid retro engine's thrust (C01: Vostok's TDU-1), 0–1 of full, at
 * `tau` s after the flight's start: a linear rise from its start, the
 * plateau, and the fuel's run-out, a linear fall ending `burn` s after the
 * start.
 */
export function retroThrust(rp: Retro, tau: number): number {
  const t = tau - rp.starts[0], rise = rp.rise ?? 0, tail = rp.tailOff ?? 0;
  if (t <= 0 || t >= rp.burn) return 0;
  if (t < rise) return t / rise;
  if (t > rp.burn - tail) return (rp.burn - t) / tail;
  return 1;
}

/** Seconds at full thrust the engine has given by `tau`: the integral of `retroThrust`. */
function retroFullSeconds(rp: Retro, tau: number): number {
  const rise = rp.rise ?? 0, tail = rp.tailOff ?? 0, t = clamp(tau - rp.starts[0], 0, rp.burn);
  let s = rise > 0 ? Math.min(t, rise) ** 2 / (2 * rise) : 0;
  if (t > rise) s += Math.min(t, rp.burn - tail) - rise;
  if (t > rp.burn - tail) { const d = t - (rp.burn - tail); s += d - d * d / (2 * tail); }
  return s;
}

/**
 * Propellant gone from the pack by `tau`, kg: burnt at the thrust's own rate,
 * F/(Isp·g0), to the fuel's run-out; the rest vented, at an even rate here
 * (an estimate), by the timer's cut-off.
 */
export function retroPropellantGone(rp: Retro, tau: number): number {
  if (!rp.isp || !rp.propellant) return 0;
  const burnt = Math.min(rp.propellant, retroFullSeconds(rp, tau) * rp.thrust / (rp.isp * G0));
  const out = rp.starts[0] + rp.burn, cut = Math.max(out, rp.cutoff ?? out);
  if (tau <= out) return burnt;
  return burnt + (rp.propellant - burnt) * (cut > out ? clamp((tau - out) / (cut - out), 0, 1) : 1);
}

/** The Δv the engine has given by `tau`, m/s, from `m0` kg at its start: Tsiolkovsky's, the flow tied to the thrust. */
export function retroDeltaV(rp: Retro, tau: number, m0: number): number {
  if (!rp.isp) return 0;
  const burnt = Math.min(rp.propellant ?? Infinity, retroFullSeconds(rp, tau) * rp.thrust / (rp.isp * G0));
  return rp.isp * G0 * Math.log(m0 / (m0 - burnt));
}

/**
 * The retro's thrust line held through the burn (C01: Vostok): in the orbit
 * plane of `r`, `v`, against the flight, `pitch` rad above the local
 * horizontal at `r` (up: a shallower entry, a longer flight).
 */
export function retroDirection(r: Vec3, v: Vec3, pitch: number): Vec3 {
  const up = normalize(r), along = normalize(cross(cross(r, v), up));
  return add(scale(along, -Math.cos(pitch)), scale(up, Math.sin(pitch)));
}

/** The four fairing motors' thrust at `t` s after the abort, N: half of them at once, the other pair `pairDelay` s later. */
export function fairingMotorThrust(t: number, peak: number = ESCAPE.fairing.thrust): number {
  const f = ESCAPE.fairing;
  return 0.5 * (motorThrust(peak, f.rise, f.burn, f.tailOff, t) + motorThrust(peak, f.rise, f.burn, f.tailOff, t - f.pairDelay));
}

/** A part of a body: a uniform cylinder along x. */
interface Part { mass: number; x0: number; length: number; radius: number }

function massProperties(parts: readonly Part[]): { mass: number; cgX: number; inertia: Mat3 } {
  const mass = parts.reduce((s, p) => s + p.mass, 0);
  const cgX = parts.reduce((s, p) => s + p.mass * (p.x0 + p.length / 2), 0) / mass;
  let ixx = 0, iyy = 0;
  for (const p of parts) {
    const c = p.x0 + p.length / 2 - cgX;
    ixx += 0.5 * p.mass * p.radius * p.radius;
    iyy += p.mass * (3 * p.radius * p.radius + p.length * p.length) / 12 + p.mass * c * c;
  }
  return { mass, cgX, inertia: [ixx, 0, 0, 0, iyy, 0, 0, 0, iyy] };
}

/** The aerodynamics of one configuration, low order: drag along the axis, a normal force at a centre of pressure, damping. */
interface Aero {
  area: number;
  length: number;
  /** axial force coefficient against Mach, flying nose first */
  cd: readonly (readonly [number, number])[];
  /** normal force slope, per rad, small angles */
  cnAlpha: number;
  /** crossflow drag on the side at large angles, on `sideArea` */
  crossflowCd: number;
  sideArea: number;
  /** centre of pressure, body x, m (behind the CG is stable) */
  cpX: number;
  /** pitch/yaw damping, nondimensional; roll damping */
  damping: number;
  rollDamping: number;
  /** a sphere: the force is drag along the flow, through `cpX`, its centre, whatever the attitude */
  sphere?: boolean;
}

export interface EscapeConfiguration {
  body: EscapeBody;
  mass: number;
  /** body x of the CG, m, from the configuration's own origin */
  cgX: number;
  inertia: Mat3;
  /** body x of the lowest point, m: what touches the ground */
  bottomX: number;
  /** body x of the top, m */
  topX: number;
  radius: number;
  aero: Aero;
}

/** Axial drag coefficients against Mach (estimates). */
const HEAD_CD = [[0, 0.4], [0.8, 0.45], [1.1, 0.85], [1.5, 0.8], [3, 0.7], [10, 0.65]] as const;
const CAPSULE_CD = [[0, 0.95], [0.6, 1.0], [1, 1.15], [2, 1.3], [5, 1.32], [25, 1.3]] as const;

/**
 * The head section in its stack axes (origin at the interface with the
 * service module, +x to the nose), with or without the tower, and with its
 * grid fins open or not. Closed, its centre of pressure is ahead of its centre
 * of mass; open, the fins put it behind (estimates: the fins exist to make the
 * head section fly nose first on its own).
 */
export function headConfiguration(tower: boolean, towerPropellant: number, fairingPropellant: number, finsOpen: boolean): EscapeConfiguration {
  const f = ESCAPE.fairing, dm = ESCAPE.descentModule, om = ESCAPE.orbitalModule, tw = ESCAPE.tower;
  const R = f.diameter / 2;
  const parts: Part[] = [
    { mass: dm.mass, x0: dm.x0, length: dm.length, radius: dm.diameter / 2 },
    { mass: om.mass, x0: om.x0, length: om.length, radius: 1.1 },
    { mass: f.mass - f.propellant + fairingPropellant, x0: 0, length: f.length, radius: R * 0.9 },
  ];
  if (tower) parts.push({ mass: tw.mass - tw.propellant + towerPropellant, x0: f.length + tw.truss, length: tw.length - tw.truss, radius: 0.42 });
  const m = massProperties(parts);
  const length = f.length + (tower ? tw.length : 0);
  const margin = finsOpen ? 1.0 : -0.4;
  return { body: 'head', ...m, bottomX: 0, topX: length, radius: R,
    aero: { area: Math.PI * R * R, length, cd: HEAD_CD.map(([mach, cd]) => [mach, cd + (finsOpen ? 0.25 : 0)] as const),
      cnAlpha: finsOpen ? 3.5 : 2.2, crossflowCd: 1.1, sideArea: 2 * R * f.length, cpX: m.cgX - margin, damping: finsOpen ? 8 : 3, rollDamping: 0.1 } };
}

/** The spacecraft whole, after the fairing is gone: service module below the interface, descent and orbital modules above. */
export function spacecraftConfiguration(): EscapeConfiguration {
  const dm = ESCAPE.descentModule, om = ESCAPE.orbitalModule, sm = ESCAPE.serviceModule;
  const m = massProperties([
    { mass: sm.mass, x0: -sm.length, length: sm.length, radius: 1.36 },
    { mass: dm.mass, x0: dm.x0, length: dm.length, radius: dm.diameter / 2 },
    { mass: om.mass, x0: om.x0, length: om.length, radius: 1.1 },
  ]);
  return { body: 'spacecraft', ...m, bottomX: -sm.length, topX: om.x0 + om.length, radius: 1.36,
    aero: { area: Math.PI * 1.36 * 1.36, length: sm.length + om.x0 + om.length, cd: CAPSULE_CD, cnAlpha: 1, crossflowCd: 1.2,
      sideArea: 2.7 * 7, cpX: m.cgX, damping: 2, rollDamping: 0.1 } };
}

/**
 * The descent module in its own axes: origin at its CG, +x out of the heat
 * shield. Statically stable heat shield first, the pressure acting through
 * the heat shield's centre of curvature behind the CG, and symmetric, so it
 * flies without lift: a ballistic entry.
 */
export function capsuleConfiguration(heatShield: boolean, capsule: DescentCapsule = SOYUZ_DESCENT, lessMass = 0): EscapeConfiguration {
  const mass = capsule.mass - (heatShield ? 0 : capsule.heatShield) - lessMass;
  const R = capsule.diameter / 2, h = capsule.cgAbove;
  // a bell (Soyuz 2.24 m tall with its CG 0.9 m above the heat shield's face)
  const ixx = 0.5 * mass * (0.75 * R) ** 2, iyy = mass * (3 * (0.75 * R) ** 2 + capsule.length ** 2) / 12;
  // the pressure through the heat shield's centre of curvature, about 1.18 diameters behind its face; on a
  // sphere through its centre (Feoktistov §3.5)
  return { body: 'capsule', mass, cgX: 0, inertia: [ixx, 0, 0, 0, iyy, 0, 0, 0, iyy], bottomX: h, topX: -(capsule.length - h), radius: R,
    aero: { area: Math.PI * R * R, length: capsule.diameter, cd: capsule.cd ?? CAPSULE_CD, cnAlpha: 0.35, crossflowCd: 0.9, sideArea: capsule.diameter * capsule.length,
      cpX: capsule.sphere ? h - R : h - 1.03 * capsule.diameter, damping: 0.6, rollDamping: 0.05, ...(capsule.sphere ? { sphere: true } : {}) } };
}

/**
 * The capsule with its retro pack still on (C01: Vostok's sphere and
 * instrument module, `pack` kg of it now): the sphere's shape and
 * aerodynamics with the pair's mass, and the pair's moments of inertia about
 * its own CG, the pack a cylinder 2.25 m long (GCTC) of 1 m radius, its CG
 * `packX` m beyond the sphere's (estimates). The pair is flown about the sphere's CG:
 * above 130 km its drag moves the landing by a kilometre at most, and the
 * metre between the two CGs, which would give the sphere about half a metre
 * a second in a direction only the spin's phase decides as the cables part,
 * is left out.
 */
export function pairConfiguration(capsule: DescentCapsule, pack: number): EscapeConfiguration {
  const rp = capsule.retro!, sphere = capsuleConfiguration(true, capsule, rp.packMass);
  const mass = sphere.mass + pack, d = rp.packX ?? 0, xc = pack * d / mass, r = 1.0, l = 2.25;
  const ixx = sphere.inertia[0] + 0.5 * pack * r * r;
  const iyy = sphere.inertia[4] + sphere.mass * xc * xc + pack * (3 * r * r + l * l) / 12 + pack * (d - xc) ** 2;
  return { ...sphere, mass, inertia: [ixx, 0, 0, 0, iyy, 0, 0, 0, iyy] };
}

/** The descent module's riser point, capsule axes: its top. */
const RISER_X = -1.1;

/**
 * One parachute: its drag area now, m² (area × drag coefficient). Opened at
 * `openedAt`, it grows as the square of the time over `inflation` s from
 * `reefed` of its full drag area — or, reefed (`reefS` > 0), to `reefed` of
 * it first and the rest after `reefS` s. With `reefed` 1 and no reefing it
 * is fully open at once (the descent module's drogue); 0, it fills from
 * nothing (C01: Gagarin's canopies, src/physics/sim/crew-descent.ts).
 */
export function canopy(area: number, cd: number, openedAt: number | undefined, inflation: number, t: number, reefed = 1, reefS = 0): number {
  if (openedAt === undefined || t < openedAt) return 0;
  const age = t - openedAt;
  if (age < reefS) return area * cd * reefed * clamp(age / Math.max(1e-3, inflation * 0.5), 0, 1) ** 2;
  const open = clamp((age - reefS) / inflation, 0, 1);
  return area * cd * lerp(reefed, 1, open * open);
}

/** What is burning and what is out, for the drawing and the events. */
export interface EscapeStatus {
  mode: EscapeMode;
  /** which capsule comes home (C01: Mercury as well as Soyuz) */
  capsule: DescentCapsule['id'];
  phase: EscapePhase;
  body: EscapeBody;
  /** mission time of the abort command */
  t0: number;
  /** the tower's main motor, its control motor and the fairing's motors, 0–1 of their peak thrust */
  motors: { main: number; control: number; fairing: number; softLanding: number; retro?: number };
  finsOpen: boolean;
  /** 0–1: how far each parachute is open */
  drogue: number;
  main: number;
  heatShield: boolean;
  /** peak specific force on the crew so far, g, and when */
  maxG: number;
  maxGT: number;
  /** touchdown speed, m/s, once down */
  touchdownSpeed?: number;
  /** 0–1: the pilot chute (C01: Vostok's), open from the hatch's going until the drogue it draws out */
  pilot?: number;
  /**
   * C01, Vostok's: the instrument module held on (`joined`), its straps gone
   * and the pair held by the cables alone (`tethered`, flown as one body until
   * they part), or gone (`free`)
   */
  joint?: 'joined' | 'tethered' | 'free';
  /**
   * C01: while `tethered`, the cable bundle's two ends, at the sphere and at the
   * instrument module, as ECI offsets from the sphere's CG (`state.r`), m
   */
  tether?: { sphere: Vec3; module: Vec3 };
  /** C01: hatch No. 1 still on the sphere */
  hatch?: boolean;
  /** C01: the pilot still in the sphere (until his ejection) */
  pilotAboard?: boolean;
  /** C01: the convective heat flux at the sphere's stagnation point, W/m² (`stagnationHeatFlux`) */
  heatFlux?: number;
}

/** An event the escape raises, for the simulation's log. */
export interface EscapeEvent {
  key: string; severity: 'info' | 'major' | 'warn' | 'success'; params?: Record<string, number | string>;
  /** mission time it happened at, when that is finer than the owner's step (C01: Vostok); else the step's end */
  t?: number;
}

/**
 * A body the flight leaves behind: the head section, or the orbital and
 * service modules (G06); Vostok's instrument module as its cables part, its
 * hatch and the pilot on his seat (C01). `state` is the body's own, at its
 * CG, and `mass` its mass, kg, where the flight knows it.
 */
export type EscapeRelease = 'head' | 'modules' | 'instrumentModule' | 'hatch' | 'seat';

/** The environment the escape flies in. */
export interface EscapeEnvironment {
  groundElevation: (r: Vec3) => number;
  wind: (r: Vec3, t: number) => Vec3;
  /**
   * The flight's Earth: the escape flies its field and reads its heights on WGS-84 at the absolute mission time
   * (plan S20-WL, group (c); `Simulation.earth`)
   */
  earth: FlightEarth;
}

/**
 * One escape, from the abort command to the descent module at rest. The
 * owner reads `state`, `config` and `status` after each `step`, and is told
 * through `onRelease` of each body the flight leaves behind (the tower with
 * the fairing and the orbital module; the orbital and service modules;
 * Vostok's instrument module, hatch and seat).
 */
export class EscapeFlight {
  state: RigidState;
  config: EscapeConfiguration;
  readonly status: EscapeStatus;
  private towerPropellant: number;
  private fairingPropellant: number;
  /** body direction the control motor pushes the tower's top, head-section axes */
  private readonly controlDir: Vec3;
  private drogueAt?: number;
  private mainAt?: number;
  private mainFullAt?: number;
  private softAt?: number;
  private readonly events: EscapeEvent[] = [];
  private lastSpecificForce = 0;
  /** its parts along the body's axis, the way the crew's chests point (or against it), and square to that */
  private lastAlong = 0;
  private lastAcross = 0;
  /** how long the crew was held at each load */
  private readonly meter = new LoadMeter();
  private quaternionError = 0;
  private alpha = 0;
  private beta = 0;
  private windNow = v3();

  /**
   * @param state the head section's (or the spacecraft's) CG state at the abort, in its stack axes
   * @param side unit vector, head-section body axes, the control motor pushes the tower's top towards
   */
  constructor(readonly mode: EscapeMode, state: RigidState, readonly t0: number, side: Vec3,
    private readonly env: EscapeEnvironment, readonly onRelease: (what: EscapeRelease, state: RigidState, t: number, mass?: number) => void,
    readonly capsule: DescentCapsule = SOYUZ_DESCENT) {
    this.towerPropellant = mode === 'tower' ? ESCAPE.tower.propellant : 0;
    this.fairingPropellant = mode === 'separation' || mode === 'capsule' ? 0 : ESCAPE.fairing.propellant;
    this.controlDir = normalize(v3(0, side.y, side.z));
    this.tdu = mode === 'capsule' && capsule.retro?.isp !== undefined;
    this.config = mode === 'capsule' ? (this.tdu ? pairConfiguration(capsule, capsule.retro!.packMass) : capsuleConfiguration(true, capsule))
      : mode === 'separation' ? spacecraftConfiguration() : headConfiguration(mode === 'tower', this.towerPropellant, this.fairingPropellant, false);
    this.state = { r: { ...state.r }, v: { ...state.v }, attitudeQ: { ...state.attitudeQ }, omegaBody: { ...state.omegaBody } };
    if (mode === 'separation') {
      // released on springs, away from the stage below
      this.state.v = addScaled(this.state.v, quatRotate(this.state.attitudeQ, v3(1, 0, 0)), ESCAPE.separationSpeed);
    }
    this.status = { mode, capsule: capsule.id, phase: mode === 'separation' ? 'coast' : mode === 'capsule' ? 'fall' : 'escape', body: this.config.body, t0,
      motors: { main: 0, control: 0, fairing: 0, softLanding: 0, ...(capsule.retro ? { retro: 0 } : {}) }, finsOpen: false, drogue: 0, main: 0, heatShield: true, maxG: 0, maxGT: t0,
      ...(capsule.pilot ? { pilot: 0 } : {}) };
    if (mode === 'capsule') { this.freedAt = t0; this.freedAlt = this.altitude(this.state.r, t0); }
    // C01: Vostok's pair, its hatch and its pilot, and the heat on its sphere
    if (this.tdu) { this.status.joint = 'joined'; this.status.heatFlux = 0; }
    if (mode === 'capsule' && capsule.ejection?.hatch !== undefined) { this.status.hatch = true; this.status.pilotAboard = true; }
  }

  /**
   * Height of a point above the WGS-84 ellipsoid at mission time `t`, m, on
   * which the air and the ground lie: the flight's `earth.height` (plan
   * S20-WL, group (c); the base's geodesy with no turn in (b)). `t` is the
   * flight's own clock unless given: its start until it is first stepped.
   */
  altitude(r: Vec3, t: number = this.stepped ? this.lastT : this.t0): number {
    return this.env.earth.height(t, r);
  }
  /** it has been stepped: `lastT` is its clock */
  private stepped = false;

  /** C01: the retro is a liquid engine on a module of its own (Vostok's TDU-1 on the instrument module) */
  private readonly tdu: boolean;
  /** …and that module is still on: its straps let go, then its cables part */
  private packOn = true;
  private strapsGone = false;
  /** the TDU-1's thrust line, ECI, fixed at its launch command */
  private retroDir?: Vec3;
  private fuelOutLogged = false;
  private cutoffLogged = false;
  /** the hatch's going and the pilot chute it lets out (C01: Vostok) */
  private hatchAt?: number;
  private pilotAt?: number;

  /** Mass now, kg: the pair's falls with the TDU-1's flow, at the time of any RK4 stage. */
  private massAt(t: number): number {
    if (!this.tdu || !this.packOn) return this.config.mass;
    return this.capsule.mass - retroPropellantGone(this.capsule.retro!, t - this.t0);
  }

  /** The mass the capsule has lost since its start, kg, past its pack: the hatch and the seat. */
  private get crewMassGone(): number {
    const ej = this.capsule.ejection;
    if (!ej) return 0;
    return (this.hatchAt !== undefined ? ej.hatch ?? 0 : 0) + (this.ejected ? ej.mass : 0);
  }

  /** The configuration flying now (C01: Vostok's pair with what is left of its propellant, then the sphere). */
  private rebuild(t: number): void {
    const rp = this.capsule.retro!;
    this.config = this.packOn ? pairConfiguration(this.capsule, rp.packMass - retroPropellantGone(rp, t - this.t0))
      : capsuleConfiguration(this.status.heatShield, this.capsule, rp.packMass + this.crewMassGone);
  }

  /** The next time, s after the start, the TDU-1's sequence changes, for the step to land on it. */
  private nextBreak(tau: number): number | undefined {
    const rp = this.capsule.retro!, a = rp.starts[0];
    const ej = this.capsule.ejection;
    const marks = [a, a + (rp.rise ?? 0), a + rp.burn - (rp.tailOff ?? 0), a + rp.burn, rp.cutoff ?? 0, rp.straps ?? 0, rp.jettison,
      ...(this.hatchAt !== undefined && !this.ejected ? [this.hatchAt - this.t0 + (ej?.delay ?? 0)] : [])];
    let next: number | undefined;
    for (const m of marks) if (m > tau + 1e-6 && (next === undefined || m < next)) next = m;
    return next;
  }

  /** Whether the capsule's retro-rockets are firing at `t`, and how many. */
  private retrosAt(t: number): number {
    const rp = this.capsule.retro;
    if (!rp) return 0;
    const tau = t - this.t0;
    // C01: the TDU-1's thrust, 0–1 of full
    if (this.tdu) return retroThrust(rp, tau);
    return rp.starts.filter((s0) => tau >= s0 && tau < s0 + rp.burn).length;
  }
  /** The retropack still on (until its jettison). */
  private get retroPackOn(): boolean {
    return !!this.capsule.retro && this.lastT - this.t0 < this.capsule.retro.jettison;
  }

  /** Events raised since the last call. */
  takeEvents(): EscapeEvent[] { return this.events.splice(0); }
  /** C01: Vostok's are timed to the step they happened in, its marks a tenth of a second apart. */
  private log(e: EscapeEvent, t: number): void { this.events.push(this.tdu ? { ...e, t } : e); }

  get landed(): boolean { return this.status.phase === 'landed'; }

  /** The integration step the current phase needs, s. */
  suggestedDt(): number {
    const dt = this.phaseDt();
    if (!this.tdu || this.status.phase === 'landed') return dt;
    // C01: the TDU-1's 40 s finely, and each change of its sequence landed on
    const tau = this.lastT - this.t0, next = this.nextBreak(tau);
    const burning = Math.min(dt, tau < (this.capsule.retro!.cutoff ?? 0) + 1 ? 0.05 : dt);
    return next !== undefined ? Math.min(burning, next - tau) : burning;
  }
  private phaseDt(): number {
    const tau = this.lastT - this.t0, phase = this.status.phase;
    if (phase === 'landed') return 1;
    if (phase === 'escape' || tau < 4) return 0.005;
    const alt = this.altitude(this.state.r);
    if (this.softAt !== undefined || (this.mainAt !== undefined && this.height() < 30)) return 0.005;
    if (phase === 'drogue' || (this.mainAt !== undefined && this.mainFullAt === undefined)) return 0.01;
    if (phase === 'main') return 0.02;
    return alt > 120e3 ? 0.2 : alt > 60e3 ? 0.05 : 0.01;
  }
  private lastT = 0;

  /** Height of the lowest point above the ground, m. */
  height(state: RigidState = this.state): number {
    const c = this.config;
    if (c.aero.sphere) {
      // a sphere's lowest point is its radius below its centre, whichever way it is turned
      const centre = add(state.r, quatRotate(state.attitudeQ, v3(c.aero.cpX - c.cgX, 0, 0)));
      return this.altitude(centre) - c.radius - this.env.groundElevation(centre);
    }
    const bottom = add(state.r, quatRotate(state.attitudeQ, v3(c.bottomX - c.cgX, 0, 0)));
    return this.altitude(bottom) - this.env.groundElevation(bottom);
  }

  /** Advance to `t + dt`. */
  step(t: number, dt: number): void {
    this.lastT = t;
    this.stepped = true;
    let elapsed = 0;
    while (elapsed < dt - 1e-9 && !this.landed) {
      const now = t + elapsed;
      this.sequence(now);
      if (this.landed) break;
      const h = Math.min(this.suggestedDt(), dt - elapsed);
      const result = integrateRigidStep(now, this.state, h, (time, s) => this.loads(time, s));
      this.quaternionError = Math.abs(result.quaternionNormBeforeNormalize - 1);
      this.state = result.state;
      this.burn(now, h);
      elapsed += h;
      this.lastT = t + elapsed;
      this.observe(t + elapsed);
      if (this.height() <= 0) this.touchdown();
    }
    this.lastT = t + dt;
  }

  /** Propellant spent by the motors over [t, t + h]. */
  private burn(t: number, h: number): void {
    const tau = t + h / 2 - this.t0;
    if (this.towerPropellant > 0) {
      const tw = ESCAPE.tower, impulse = motorImpulse(tw.thrust, tw.rise, tw.burn, tw.tailOff);
      this.towerPropellant = Math.max(0, this.towerPropellant - motorThrust(tw.thrust, tw.rise, tw.burn, tw.tailOff, tau) * h * tw.propellant / impulse);
    }
    if (this.mode === 'fairing' && this.fairingPropellant > 0) {
      const f = ESCAPE.fairing, impulse = motorImpulse(f.thrust, f.rise, f.burn, f.tailOff);
      this.fairingPropellant = Math.max(0, this.fairingPropellant - fairingMotorThrust(tau) * h * f.propellant / impulse);
    }
    if (this.config.body === 'head') {
      this.config = headConfiguration(this.mode === 'tower', this.towerPropellant, this.fairingPropellant, this.status.finsOpen);
    }
    // C01: the pair lightens as the TDU-1 burns and vents
    if (this.tdu && this.packOn && tau < (this.capsule.retro!.cutoff ?? 0) + h) this.rebuild(t + h);
  }

  /** The events of the sequence, by time, altitude and speed. */
  private sequence(t: number): void {
    const tau = t - this.t0, s = this.status;
    const rp = this.capsule.retro;
    // (the TDU-1's sequence is stepped onto its marks, so a mark is reached to within rounding)
    const eps = this.tdu ? 1e-6 : 0;
    if (rp && this.retroFired < rp.starts.length && tau >= rp.starts[this.retroFired] - eps) {
      this.retroFired++;
      // C01: Vostok's one TDU-1 braking engine is logged as itself, never as Mercury's numbered retro-rockets
      this.log(this.tdu ? { key: 'evt.tduFire', severity: 'info' } : { key: 'evt.retroFire', severity: 'info', params: { n: this.retroFired } }, t);
      // C01: the thrust line the gyros hold for the burn, set by the attitude at the launch command
      if (rp.pitch !== undefined) this.retroDir = retroDirection(this.state.r, this.state.v, rp.pitch * Math.PI / 180);
    }
    if (this.tdu) this.tduSequence(t);
    const alt = this.altitude(this.state.r, t);
    const up = normalize(this.state.r);
    const vz = dot(this.state.v, up);
    if (s.body === 'head' && !s.finsOpen && tau >= ESCAPE.fairing.finsOpen) {
      s.finsOpen = true;
      this.config = headConfiguration(this.mode === 'tower', this.towerPropellant, this.fairingPropellant, true);
      this.log({ key: 'evt.escapeFins', severity: 'info', params: { alt: Math.round(alt) } }, t);
    }
    if (s.phase === 'escape') {
      const tw = ESCAPE.tower, f = ESCAPE.fairing;
      const done = this.mode === 'tower' ? tau > tw.burn + tw.tailOff : tau > f.burn + f.tailOff + f.pairDelay;
      if (done) {
        s.phase = 'coast';
        this.log({ key: 'evt.escapeBurnout', severity: 'info', params: { alt: Math.round(alt), speed: Math.round(norm(this.airVelocity(this.state, t))) } }, t);
      }
    }
    if ((s.body === 'head' || s.body === 'spacecraft') && s.phase === 'coast') {
      const free = ESCAPE.capsuleFree[this.mode as Exclude<EscapeMode, 'capsule'>];
      if (tau >= free || (this.mode === 'tower' && tau > 4 && vz <= 0)) this.freeCapsule(t);
    }
    if (s.body !== 'capsule') return;
    const airspeed = norm(this.airVelocity(this.state, t));
    if (s.phase === 'fall' && vz < 0) {
      if (this.freedAlt < this.capsule.lowAltitude) {
        if (t - this.freedAt >= this.capsule.main.lowDelay) this.openMain(t, alt, true);
      } else if (alt < this.capsule.drogue.altitude && airspeed < this.capsule.drogue.maxSpeed) {
        this.drogueAt = t; s.phase = 'drogue';
        this.log({ key: 'evt.escapeDrogue', severity: 'info', params: { alt: Math.round(alt), speed: Math.round(airspeed) } }, t);
      }
    }
    const ej = this.capsule.ejection;
    if (ej && ej.hatch === undefined && !this.ejected && vz < 0 && alt < ej.altitude) {
      this.ejected = true;
      this.config = capsuleConfiguration(s.heatShield, this.capsule, (this.retroPackOn ? 0 : this.capsule.retro?.packMass ?? 0) + ej.mass);
      this.log({ key: 'evt.ejection', severity: 'major', params: { alt: Math.round(alt), speed: Math.round(airspeed) } }, t);
    }
    // C01: Vostok's hatch at the barometric command, the pilot chute with it, the seat two seconds on
    if (ej && ej.hatch !== undefined && this.hatchAt === undefined && vz < 0 && alt < ej.altitude) {
      this.hatchAt = t;
      this.onRelease('hatch', this.throughHatch(ej.hatchSpeed ?? 0), t, ej.hatch);
      this.rebuild(t);
      s.hatch = false;
      this.log({ key: 'evt.hatchOff', severity: 'info', params: { alt: Math.round(alt) } }, t);
      if (this.capsule.pilot && s.phase === 'fall') {
        this.pilotAt = t;
        this.log({ key: 'evt.pilotChute', severity: 'info', params: { alt: Math.round(alt), speed: Math.round(airspeed) } }, t);
      }
    }
    if (ej && ej.hatch !== undefined && this.hatchAt !== undefined && !this.ejected && t - this.hatchAt >= (ej.delay ?? 0) - 1e-6) {
      this.ejected = true;
      this.onRelease('seat', this.throughHatch(ej.speed ?? 0), t, ej.mass);
      this.rebuild(t);
      s.pilotAboard = false;
      this.log({ key: 'evt.ejection', severity: 'major', params: { alt: Math.round(alt), speed: Math.round(airspeed) } }, t);
    }
    if (s.phase === 'drogue' && (t - this.drogueAt! >= this.capsule.drogue.duration || alt < this.capsule.main.altitude)) this.openMain(t, alt, false);
    if (s.phase === 'main') {
      if (this.mainFullAt === undefined && t - this.mainAt! >= this.capsule.main.reefS + this.capsule.main.inflation) this.mainFullAt = t;
      if (s.heatShield && this.capsule.heatShield > 0 && this.mainFullAt !== undefined && t - this.mainFullAt >= this.capsule.heatShieldDelay) {
        s.heatShield = false;
        this.config = capsuleConfiguration(false, this.capsule);
        this.log({ key: 'evt.escapeHeatShield', severity: 'info', params: { alt: Math.round(alt) } }, t);
      }
      if (this.capsule.softLanding && this.softAt === undefined && this.height() <= this.capsule.softLanding.height) {
        this.softAt = t;
        this.log({ key: 'evt.escapeSoftLanding', severity: 'info', params: { speed: +(-vz).toFixed(1) } }, t);
      }
    }
  }
  private freedAt = 0;
  private freedAlt = 0;
  private retroFired = 0;
  private ejected = false;

  /**
   * C01: Vostok's TDU-1 after its launch command: the fuel's run-out short of
   * the integrator's setting, the timer's cut-off with the pair spinning,
   * and, with no main command to part the modules, the thermal sensors'
   * straps and the cables parting a few seconds later.
   */
  private tduSequence(t: number): void {
    const rp = this.capsule.retro!, tau = t - this.t0, eps = 1e-6;
    const out = rp.starts[0] + rp.burn;
    if (!this.fuelOutLogged && tau >= out - eps) {
      this.fuelOutLogged = true;
      const dv = retroDeltaV(rp, tau, this.capsule.mass);
      if (rp.planned !== undefined && dv < rp.planned) this.log({ key: 'evt.retroShortfall', severity: 'warn', params: { dv: +dv.toFixed(1), planned: rp.planned } }, t);
    }
    if (!this.cutoffLogged && rp.cutoff !== undefined && tau >= rp.cutoff - eps) {
      this.cutoffLogged = true;
      const w = this.state.omegaBody;
      this.log({ key: 'evt.retroCutoff', severity: 'warn', params: { rate: Math.round(norm(w) * 180 / Math.PI) } }, t);
    }
    if (!this.strapsGone && rp.straps !== undefined && tau >= rp.straps - eps) {
      this.strapsGone = true;
      this.status.joint = 'tethered';
      this.updateTether();
      this.log({ key: 'evt.vostokStraps', severity: 'info', params: { alt: Math.round(this.altitude(this.state.r, t) / 1000) } }, t);
    }
    if (this.packOn && tau >= rp.jettison - eps) {
      // the instrument module goes at its own CG, `packX` beyond the sphere's, with the spin's speed there
      const st = this.state, mass = rp.packMass - retroPropellantGone(rp, tau);
      const arm = quatRotate(st.attitudeQ, v3(rp.packX ?? 0, 0, 0));
      this.onRelease('instrumentModule', { r: add(st.r, arm), v: add(st.v, cross(quatRotate(st.attitudeQ, st.omegaBody), arm)),
        attitudeQ: { ...st.attitudeQ }, omegaBody: { ...st.omegaBody } }, t, mass);
      this.packOn = false;
      this.status.joint = 'free';
      delete this.status.tether;
      this.rebuild(t);
      this.log({ key: 'evt.vostokSeparation', severity: 'major', params: { alt: Math.round(this.altitude(st.r, t) / 1000) } }, t);
    }
  }

  /**
   * C01: the state of a body leaving through Vostok's hatch at `speed` m/s
   * along its normal: at the hatch, on the sphere's surface, with the
   * sphere's velocity there. The seat's push back on the sphere (its 336 kg
   * at 20 m/s would give the 2,100 kg sphere about 3 m/s sideways, which the
   * air takes off again within seconds at 7 km) is left out, as the
   * instrument module's parting kick is.
   */
  private throughHatch(speed: number): RigidState {
    const st = this.state, c = this.config, n = quatRotate(st.attitudeQ, hatchNormal(this.capsule.ejection?.rails ?? 90));
    const centre = quatRotate(st.attitudeQ, v3(c.aero.cpX - c.cgX, 0, 0));
    const arm = addScaled(centre, n, c.radius);
    return { r: add(st.r, arm), v: addScaled(add(st.v, cross(quatRotate(st.attitudeQ, st.omegaBody), arm)), n, speed),
      attitudeQ: { ...st.attitudeQ }, omegaBody: { ...st.omegaBody } };
  }

  /**
   * C01: where the cables run while they alone hold the pair: from the
   * sphere's bottom, on its axis, to the instrument module's end in its
   * cradle, which the pair, flown as one body until they part, keeps where it
   * was (the module's half-length, 1.1 m, is an estimate).
   */
  private updateTether(): void {
    const rp = this.capsule.retro!, c = this.config, q = this.state.attitudeQ;
    this.status.tether = { sphere: quatRotate(q, v3(c.aero.cpX - c.cgX + c.radius, 0, 0)), module: quatRotate(q, v3((rp.packX ?? 0) - 1.1, 0, 0)) };
  }

  private openMain(t: number, alt: number, low: boolean): void {
    this.mainAt = t; this.drogueAt = undefined;
    this.status.phase = 'main'; this.status.drogue = 0;
    this.log({ key: low ? 'evt.escapeMainLow' : 'evt.escapeMain', severity: 'info', params: { alt: Math.round(alt) } }, t);
  }

  /** The descent module leaves the head section (or the spacecraft's other modules). */
  private freeCapsule(t: number): void {
    const s = this.status, c = capsuleConfiguration(true, this.capsule);
    // the descent module's CG, 0.9 m above its heat shield's face, from the configuration's CG
    const offset = quatRotate(this.state.attitudeQ, v3(ESCAPE.descentModule.x0 + c.bottomX - this.config.cgX, 0, 0));
    const r = add(this.state.r, offset);
    const v = add(this.state.v, quatRotate(this.state.attitudeQ, cross(this.state.omegaBody, quatInverseRotate(this.state.attitudeQ, offset))));
    this.onRelease(s.body === 'head' ? 'head' : 'modules', { ...this.state }, t);
    // capsule axes: +x out of the heat shield, which faced the service module
    const flip = quatFromAxisAngle(v3(0, 1, 0), Math.PI);
    // it drops out of the bottom of a head section; after a separation the
    // service module is pushed away behind it (18a), so it moves ahead of the modules
    const drop = s.body === 'head' ? -ESCAPE.capsuleDrop : ESCAPE.capsuleDrop;
    this.state = { r, v: addScaled(v, quatRotate(this.state.attitudeQ, v3(1, 0, 0)), drop), attitudeQ: quatMultiply(this.state.attitudeQ, flip),
      omegaBody: { x: -this.state.omegaBody.x, y: this.state.omegaBody.y, z: -this.state.omegaBody.z } };
    this.config = c;
    s.body = 'capsule'; s.phase = 'fall'; s.finsOpen = false;
    this.freedAt = t; this.freedAlt = this.altitude(r, t);
    this.log({ key: 'evt.escapeCapsule', severity: 'major', params: { alt: Math.round(this.freedAlt) } }, t);
  }

  private touchdown(): void {
    const s = this.status;
    const vz = dot(sub(this.state.v, cross(EARTH_RATE, this.state.r)), normalize(this.state.r));
    s.touchdownSpeed = Math.abs(vz);
    s.phase = 'landed';
    s.motors = { main: 0, control: 0, fairing: 0, softLanding: 0 };
    // the main parachute is released on the ground so it does not drag the module over
    s.drogue = 0; s.main = 0;
    this.drogueAt = undefined; this.mainAt = undefined;
    if (s.heatFlux !== undefined) s.heatFlux = 0;
    // a Mercury capsule comes down in the sea at the end of a planned flight, Vostok on the steppe (C01)
    this.log({ key: this.capsule.id === 'mercury' ? 'evt.capsuleSplashdown' : this.capsule.id === 'vostok' ? 'evt.capsuleLanding' : 'evt.escapeLanded', severity: 'success',
      params: { speed: +s.touchdownSpeed.toFixed(1), g: +s.maxG.toFixed(1) } }, this.lastT);
  }

  airVelocity(state: RigidState, t: number): Vec3 {
    return sub(sub(state.v, cross(EARTH_RATE, state.r)), this.env.wind(state.r, t));
  }

  /** Forces and moments on the flying body. */
  private loads(t: number, st: Readonly<RigidState>): RigidLoads {
    const c = this.config, tau = t - this.t0, mass = this.massAt(t);
    const force = v3(), moment = v3();
    const addForce = (fBody: Vec3, atX: number, lateral = v3()) => {
      force.x += fBody.x; force.y += fBody.y; force.z += fBody.z;
      const arm = add(v3(atX - c.cgX, 0, 0), lateral);
      const m = cross(arm, fBody);
      moment.x += m.x; moment.y += m.y; moment.z += m.z;
    };
    // motors
    if (c.body === 'head') {
      if (this.mode === 'tower') {
        const tw = ESCAPE.tower;
        addForce(v3(motorThrust(tw.thrust, tw.rise, tw.burn, tw.tailOff, tau), 0, 0), tw.nozzleX);
        if (tau >= 0 && tau <= tw.controlBurn) addForce(scale(this.controlDir, tw.controlThrust), tw.controlX);
      } else if (this.mode === 'fairing') {
        addForce(v3(fairingMotorThrust(tau), 0, 0), ESCAPE.fairing.nozzleX);
      }
    }
    const soft = this.capsule.softLanding;
    if (c.body === 'capsule' && soft && this.softAt !== undefined && t - this.softAt <= soft.burn) {
      addForce(v3(-soft.thrust, 0, 0), c.bottomX);
    }
    // aerodynamics
    // the flight's air (plan S20-WL, group (d): `earth.density`), the table's speed of sound at the height
    const alt = this.altitude(st.r, t);
    const atm = atmosphere(Math.max(0, alt)), rho = this.env.earth.density(t, st.r);
    const air = this.airVelocity(st, t);
    const u = quatInverseRotate(st.attitudeQ, air), speed = norm(u);
    if (rho > 0 && speed > 1e-3) {
      const q = 0.5 * rho * speed * speed, a = c.aero, mach = speed / atm.a;
      const cosA = clamp(u.x / speed, -1, 1), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      if (a.sphere) {
        // a sphere: drag along the flow through its centre, the same whatever the attitude
        addForce(scale(u, -q * a.area * table(a.cd, mach) / speed), a.cpX);
      } else {
        // axial drag, whichever end leads
        addForce(v3(-Math.sign(u.x) * q * a.area * table(a.cd, mach) * cosA * cosA, 0, 0), c.cgX);
        // normal force against the crossflow, at the centre of pressure
        const lateral = v3(0, u.y, u.z), lat = norm(lateral);
        if (lat > 1e-6) {
          const cn = a.cnAlpha * sinA * Math.abs(cosA) + a.crossflowCd * (a.sideArea / a.area) * sinA * sinA;
          addForce(scale(lateral, -q * a.area * cn / lat), a.cpX);
        }
      }
      // damping
      const k = q * a.area * a.length * a.length / (2 * speed);
      moment.x -= k * a.rollDamping * st.omegaBody.x;
      moment.y -= k * a.damping * st.omegaBody.y;
      moment.z -= k * a.damping * st.omegaBody.z;
      this.alpha = Math.atan2(u.z, u.x); this.beta = Math.asin(clamp(u.y / speed, -1, 1));
    }
    // parachutes, pulling at the riser point against the air
    if (c.body === 'capsule' && speed > 1e-3) {
      const cp = this.capsule;
      const drogue = canopy(cp.drogue.area, cp.drogue.cd, this.drogueAt, cp.drogue.inflation, t);
      const main = canopy(cp.main.area, cp.main.cd, this.mainAt, cp.main.inflation, t, cp.main.reefed, cp.main.reefS);
      // C01: Vostok's pilot chute, until the drogue it draws out is open (it rides on its apex)
      const pilot = cp.pilot && this.status.phase === 'fall' ? canopy(cp.pilot.area, cp.pilot.cd, this.pilotAt, cp.pilot.inflation, t) : 0;
      if (cp.pilot) this.status.pilot = pilot / (cp.pilot.area * cp.pilot.cd);
      const cdA = drogue + main + pilot;
      if (cdA > 0) {
        const q = 0.5 * rho * speed * speed;
        addForce(scale(u, -q * cdA / speed), RISER_X);
        // the canopy's own damping of the swing, as a drag 3 m from the riser point
        const k = 0.5 * rho * speed * cdA * 9;
        moment.y -= k * st.omegaBody.y; moment.z -= k * st.omegaBody.z; moment.x -= 0.05 * k * st.omegaBody.x;
      }
      this.status.drogue = drogue / (cp.drogue.area * cp.drogue.cd);
      this.status.main = main / (cp.main.area * cp.main.cd);
    }
    // resting on the ground is the owner's business; mass flow is quasi-steady
    this.windNow = this.env.wind(st.r, t);
    let forceECI = quatRotate(st.attitudeQ, force);
    // Mercury's retro-rockets, held against the flight path by the attitude control; Vostok's TDU-1 along
    // the line the gyros hold, and the venting after its fuel ran out turning the pair
    const retros = c.body === 'capsule' ? this.retrosAt(t) : 0;
    if (this.retroDir) {
      if (retros > 0) forceECI = addScaled(forceECI, this.retroDir, retros * this.capsule.retro!.thrust);
      const rp = this.capsule.retro!, out = rp.starts[0] + rp.burn;
      if (rp.vent && rp.cutoff !== undefined && tau >= out && tau < rp.cutoff) {
        const ax = normalize(rp.vent.axis), iAx = ax.x * ax.x * c.inertia[0] + ax.y * ax.y * c.inertia[4] + ax.z * ax.z * c.inertia[8];
        const torque = iAx * rp.vent.rate * Math.PI / 180 / (rp.cutoff - out);
        moment.x += ax.x * torque; moment.y += ax.y * torque; moment.z += ax.z * torque;
      }
      this.lastAlong = this.lastSpecificForce = norm(forceECI) / mass / G0;
    } else {
      if (retros > 0 && speed > 1e-3) forceECI = addScaled(forceECI, normalize(st.v), -retros * this.capsule.retro!.thrust);
      this.lastSpecificForce = norm(force) / c.mass / G0;
      this.lastAlong = Math.abs(force.x) / c.mass / G0;
      this.lastAcross = Math.hypot(force.y, force.z) / c.mass / G0;
    }
    return { mass, inertiaBody: c.inertia, forceECI, momentBody: moment, externalAccelerationECI: this.env.earth.gravity(t, st.r) };
  }

  /** Motors' state and the crew's g, after an accepted step. */
  private observe(t: number): void {
    const tau = t - this.t0, s = this.status, tw = ESCAPE.tower;
    s.motors.main = s.body === 'head' && this.mode === 'tower' ? motorThrust(1, tw.rise, tw.burn, tw.tailOff, tau) : 0;
    s.motors.control = s.body === 'head' && this.mode === 'tower' && tau <= tw.controlBurn ? 1 : 0;
    s.motors.fairing = s.body === 'head' && this.mode === 'fairing' ? fairingMotorThrust(tau, 1) : 0;
    s.motors.softLanding = this.capsule.softLanding && this.softAt !== undefined && t - this.softAt <= this.capsule.softLanding.burn ? 1 : 0;
    if (this.capsule.retro) {
      s.motors.retro = this.retrosAt(t);
      // the retropack falls away once the retros are spent (Vostok's instrument module: `tduSequence`)
      if (!this.tdu && this.config.body === 'capsule' && !this.retroPackOn && this.config.mass > this.capsule.mass - this.capsule.retro.packMass + 1e-6) {
        this.config = capsuleConfiguration(true, this.capsule, this.capsule.retro.packMass + (this.ejected ? this.capsule.ejection!.mass : 0));
        this.log({ key: 'evt.retroPackOff', severity: 'info', params: { alt: Math.round(this.altitude(this.state.r, t) / 1000) } }, t);
      }
    }
    // re-evaluate the loads at the accepted state for the specific force
    this.loads(t, this.state);
    // C01: the heat on Vostok's sphere at its stagnation point, its radius the nose radius; the cables turning with the pair
    if (this.tdu) {
      const alt = this.altitude(this.state.r, t);
      s.heatFlux = alt < 1000e3 ? stagnationHeatFlux(this.env.earth.density(t, this.state.r), norm(this.airVelocity(this.state, t)), this.config.radius) : 0;
      if (s.joint === 'tethered') this.updateTether();
    }
    if (this.lastSpecificForce > s.maxG) { s.maxG = this.lastSpecificForce; s.maxGT = t; }
    this.meter.add(t, this.lastAlong, this.lastAcross);
  }

  /** The specific force on the crew now, g. */
  get gLoad(): number { return this.lastSpecificForce; }

  /** Which published limit the loads on the crew have kept within so far. */
  get crewLoad(): CrewLoad { return this.meter.load; }

  /** The flying body as six-DOF telemetry, so the rest of the app can draw and log it like any rigid body. */
  telemetry(): RigidTelemetry {
    const c = this.config;
    return {
      modelVersion: 'escape-1', bodyId: 'escape', configurationId: `escape.${c.body}${this.status.finsOpen ? '.fins' : ''}`,
      attitudeQ: { ...this.state.attitudeQ }, omegaBody: { ...this.state.omegaBody }, cgBody: v3(c.cgX, 0, 0), inertiaBody: c.inertia,
      renderOffsetBody: v3(c.bottomX - c.cgX, 0, 0), controlMode: 'auto', engineDeflections: {}, rcsPropellantKg: 0, saturated: false,
      angleOfAttack: this.alpha, sideslip: this.beta, aeroWithinEnvelope: true, windECI: this.windNow,
      rawQuaternionNormError: this.quaternionError,
    };
  }

  /** The unit body axis in ECI (+x: the tower's end of the head section; the heat shield of the descent module). */
  get axis(): Vec3 { return quatRotate(this.state.attitudeQ, v3(1, 0, 0)); }
}

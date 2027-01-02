/**
 * Mission planning: resolves the target orbit, computes launch azimuth,
 * parking-orbit altitude, the post-ascent burn sequence and launch windows.
 */
import { flightMath as Math } from '../astro/base/flight-math';
import type { MissionConfig, OrbitSpec, SatelliteSpec, VehicleSpec } from '../types';
import type { SiteExtra } from '../data/sites';
import { missionSatellite } from '../data/satellites';
import { rendezvousAvailable, soyuzShipInsertion } from './rendezvous/profiles';
import { OWN_LOW_INSERTION, parkingCutoff, TURNS_IN } from '../data/insertion-heights';
import { vehicleById, vehicleDataId } from '../data/vehicles';
import { DEG, R_EARTH, MU_EARTH, OMEGA_EARTH, SIDEREAL_DAY } from './constants';
import { VehicleModel, coreLevelBeside } from './vehicle';
import { raanForLtan } from '../astro/base/ltan';
import { sunSyncByDrift } from '../astro/tools/drift';
import { tableEop } from '../orbit/eop-table';
import {
  circularSpeed, visViva, inertialLaunchAzimuth, rotatingLaunchAzimuth, inclinationForRotatingAzimuth,
  planeNormal, raanFromLaunch, julianDate, nodalPrecessionRate, wrap2pi, wrapPi,
} from './orbital';
// The orbit plane passes through the pad and the Earth's centre, so its geometry (the corridor's reach, the launch
// direction, the plan's azimuth and node, the windows) reads the pad's geocentric latitude, `padPlaneLatitude`, the
// pad standing on WGS-84 at its geodetic one (plan S20-WL, group (b), as switch W made it: 0.19° apart at 45°).
import { flightEarth, defaultEarthData, padPlaneLatitude, type EarthData } from './flight-earth';
import type { Vec3 } from './vec3';

export interface ResolvedTarget {
  perigee: number;
  apogee: number;
  a: number;
  e: number;
  /** rad */
  inclination: number;
  /** rad */
  argp: number;
  /** desired RAAN, rad, or null if unconstrained */
  raan: number | null;
  raanMode: OrbitSpec['raanMode'];
  /** a trajectory back to the surface, not an orbit (`OrbitSpec.suborbital`) */
  suborbital?: boolean;
  /** reached from a designed ascent's parking orbit (`AscentDesign.parking`): the first burn out of it is made at a node */
  fromParking?: boolean;
}

import type { AltitudeMeasure } from './rigid/orbit-prediction';
import type { SuborbitalAim } from './guidance';

export type BurnKind = 'raiseApoapsis' | 'shapeAtApoapsis' | 'circularize';

export interface BurnPlan {
  id: string;
  kind: BurnKind;
  /** where to burn for raiseApoapsis: argument of latitude (rad), the nearest node, or as soon as possible */
  atU: number | 'node' | 'asap';
  targetApoapsis?: number;
  targetPeriapsis?: number;
  targetInclination?: number;
  dvEstimate: number;
  done: boolean;
  /** planned maximum duration of the current pass, s (set when scheduled) */
  maxDuration?: number;
  /** apoapsis adjustment burns: true when the apoapsis has to come down (retrograde) */
  lowering?: boolean;
  /** Six-DOF corrective transfer targets a forecast physical apex, not the
   * current osculating conic. Metres above R_EARTH; legacy plans omit this. */
  physicalApoapsis?: number;
  /** Final correction (six-DOF, and the point mass from plan S20-WL's group (c)): aimed by shooting in the
   * flight's field at the lowest, highest or mean altitude of the next revolution (`shootAltitude`), metres above
   * R_EARTH. A shape burn flies it at the highest point, an apoapsis burn at
   * the lowest. */
  physicalObjective?: { measure: AltitudeMeasure; altitudeM: number };
  /** Such a correction: what of the target the orbit it was planned on missed. */
  missed?: OrbitMiss[];
}

export interface MissionPlan {
  target: ResolvedTarget;
  /** inclination flown during ascent, rad */
  ascentInclination: number;
  /** the plane the ascent turns into, its unit normal, where that one does not hold the pad (`AscentDesign.planeDeg`): of its inclination, and closest to the pad on the pad's meridian */
  plane?: Vec3;
  descending: boolean;
  /**
   * Yaw the ascent flies after leaving on the edge of the site's corridor,
   * deg; 0 when the target plane's own heading is inside it (see
   * `launchDirection`).
   */
  doglegDeg: number;
  azimuthInertial: number;
  azimuthRotating: number;
  insertionAltitude: number;
  /** apoapsis of the insertion orbit (== insertionAltitude for a circular parking orbit) */
  insertionApoapsis: number;
  /**
   * A suborbital target's ellipse, for the ascent guidance (`SuborbitalAim`):
   * the ascent is cut off near the insertion altitude, still climbing towards
   * the apogee. Absent for every orbit (flown level to its perigee speed).
   */
  suborbitalAim?: SuborbitalAim;
  /**
   * The orbit the ascent is aimed and cut off on, when it is not the one the
   * flight is judged on (`OrbitSpec.aim`; C01: Vostok-1's planned 230 km
   * apogee). Absent: `target` is both.
   */
  aim?: ResolvedTarget;
  /** the final stage is a low-thrust kick stage: insert into an ellipse and circularise at apogee */
  weakFinalStage: boolean;
  burns: BurnPlan[];
  launchTime: Date;
  jd0: number;
  gmst0: number;
  raanExpected: number;
  /** plane change performed at apogee, deg */
  planeChangeDeg: number;
  /**
   * Whether the target inclination is directly reachable from the site —
   * `inclinationCorridor(site, target.inclination) === 'ok'`, i.e. inside BOTH
   * ends of the site's range-safety corridor, not merely above its declared
   * minimum.
   */
  inclinationReachable: boolean;
  dvEstimateBurns: number;
  /**
   * Ideal delta-v the stages that have to fly the ascent have, minus what the
   * MISSION's own orbit costs them, m/s — see `ascentReaches` in `planMission`
   * for the formula and `ASCENT_LOSS_ALLOWANCE` for the loss term.
   *
   * Positive means the stack has the energy for the target on paper; the
   * planner treats +150 m/s as the threshold at which it is willing to aim at
   * it. It is reported on the plan so that a capability CLAIM — "this
   * combination is beyond the vehicle, not beyond the guidance" — can be
   * checked against the same arithmetic the planner used, instead of against a
   * figure typed into a comment and never re-measured (review follow-up:
   * tests/fleet-defaults.test.ts asserts every `BEYOND_CAPABILITY` row against
   * this number).
   */
  ascentMargin: number;
  /**
   * Ideal Δv the ascent stages are short of the INSERTION orbit — the orbit
   * they are actually aimed at — and therefore what a kick stage above them has
   * to make up, m/s. Zero when they are not short.
   *
   * `ascentMargin` is the same arithmetic against the MISSION's orbit, which is
   * the question a capability claim asks; this is the question the flight asks,
   * and the two differ by the cost of the transfer the kick stage exists to fly
   * (a 200 km parking orbit's perigee speed is 126 m/s ABOVE a 420 km circular
   * orbit's, so a stack aimed at a parking orbit owes more than its
   * `ascentMargin` suggests).
   */
  ascentMakeUp: number;
  /**
   * Thrust acceleration of the kick stage at its ignition, m/s² — 0 when the
   * stack has no kick stage (`weakFinalStage` false).
   */
  kickStageAccel: number;
  /**
   * How far the stack sinks while the kick stage makes up `ascentMakeUp`, m —
   * see `kickStageSink`. 0 when there is nothing to make up or no kick stage.
   *
   * The budget it has to fit inside is `insertionAltitude −
   * ORBIT_INSERTION_FLOOR`: the ascent hands the kick stage the insertion
   * altitude, and below the floor the stack is in air and is no longer going to
   * orbit. A sink larger than that is a stack that cannot be rescued by its own
   * kick stage however much ideal Δv the kick stage has left, which is the one
   * thing the Δv budget alone cannot see.
   */
  insertionSink: number;
}

/** ISS reference plane (approximate): RAAN at epoch and J2 regression. */
const ISS_EPOCH = Date.UTC(2026, 0, 1, 0, 0, 0);
const ISS_RAAN0 = 200 * DEG;
const ISS_A = R_EARTH + 420e3;
const ISS_INC = 51.64 * DEG;

/**
 * The station's measured node at the historical launches flown to it (roadmap
 * C01), interpolated between the two ISS TLEs (NORAD 25544) either side of
 * liftoff: 2020-04-09 from 20100.15584978 (330.0733°) and 20100.35421498
 * (329.0927°); 2020-05-30 extrapolated 4.4 h from 20151.61686127 (75.4313°);
 * 2024-03-23 from 24083.43487593 (20.4792°) and 24083.54107639 (19.9531°).
 * TLE copies: github.com/emit-sds/emit-sds-l1b-geo (end_to_end_testing/
 * iss_spice/iss_tle.txt) and github.com/wparker781/REACT-GC
 * (sat_tracking_and_pred/ref_tles_2024/25544.txt). The linear model above
 * extrapolated six years back is tens of degrees out, so within
 * `ISS_ANCHOR_REACH` of one of these the node regresses from the anchor.
 */
const ISS_ANCHORS: readonly { epoch: number; raan: number }[] = [
  { epoch: Date.UTC(2020, 3, 9, 8, 5, 6), raan: 329.18 * DEG },   // Soyuz MS-16
  { epoch: Date.UTC(2020, 4, 30, 19, 22, 45), raan: 74.49 * DEG }, // Crew Dragon Demo-2
  { epoch: Date.UTC(2024, 2, 23, 12, 36, 10), raan: 20.03 * DEG }, // Soyuz MS-25
];
const ISS_ANCHOR_REACH = 10 * 86400e3;

export function issRaanAt(date: Date): number {
  const rate = nodalPrecessionRate(ISS_A, 0.0005, ISS_INC); // rad/s (negative)
  const t = date.getTime();
  const anchor = ISS_ANCHORS.find((a) => Math.abs(t - a.epoch) <= ISS_ANCHOR_REACH);
  if (anchor) return wrap2pi(anchor.raan + rate * (t - anchor.epoch) / 1000);
  const dt = (t - ISS_EPOCH) / 1000;
  return wrap2pi(ISS_RAAN0 + rate * dt);
}

/**
 * Lowest inclination a site can fly directly, rad — the shared definition
 * `resolveInclination` and `ascentInclinationFor` both use.
 *
 * They used to compute it separately, and differently: the `'site'` preset
 * returned `site.minInclination` while the ascent forced
 * `max(minInclination, |latitude| + 0.05°)`. Wherever a site's declared minimum
 * is below its own latitude — nine of the twelve sites, by construction — the
 * two disagreed permanently, so every `'site'` preset (which is what both the
 * `leo` and `gto` presets use, i.e. the app's most common configurations)
 * planned a spurious plane-change burn and showed a permanent "plane change
 * required" warning (audit item B18). The epsilon is part of the definition:
 * dropping it silences the burns but leaves `inclinationReachable` false,
 * because `reachable` compares with a 1e-6 tolerance.
 */
/**
 * A site that can only launch against the Earth's rotation (roadmap C04:
 * Palmachim, whose window opens west over the Mediterranean because every
 * other direction crosses a neighbour). Its declared minimum is itself
 * retrograde, so the rules that mirror a retrograde plane onto its prograde
 * twin (`inclinationCorridor`, `ascentInclinationFor`) take it as it stands.
 * Every other site declares a prograde floor, and none of this applies to it.
 */
export function retrogradeOnly(site: SiteExtra): boolean {
  return site.minInclination > 90;
}

export function minInclinationFor(site: SiteExtra): number {
  return Math.max(site.minInclination * DEG, Math.abs(site.latitude) * DEG + 0.05 * DEG);
}

/**
 * Circular speed the range-safety window is converted to inclinations at: a
 * 300 km orbit, the reference `SiteExtra.maxInclination` was measured at.
 */
const CORRIDOR_REFERENCE_SPEED = circularSpeed(R_EARTH + 300e3);

const wrapDeg = (deg: number): number => ((deg % 360) + 360) % 360;

/** Degrees a rotating-frame heading lies outside the site's azimuth window (0 inside it), and the nearest edge. */
function windowExcess(site: SiteExtra, azRad: number): { excess: number; edgeDeg: number } {
  const deg = wrapDeg(azRad / DEG);
  const lo = wrapDeg(site.azimuthMin), hi = wrapDeg(site.azimuthMax);
  const inside = lo <= hi ? deg >= lo && deg <= hi : deg >= lo || deg <= hi;
  if (inside) return { excess: 0, edgeDeg: deg };
  const toLo = wrapDeg(lo - deg), toHi = wrapDeg(deg - hi);
  return toLo <= toHi ? { excess: toLo, edgeDeg: lo } : { excess: toHi, edgeDeg: hi };
}

/** Whether a rotating-frame heading (rad) lies inside the site's range-safety azimuth window. */
export function azimuthInWindow(site: SiteExtra, azRad: number): boolean {
  return windowExcess(site, azRad).excess === 0;
}

/**
 * The inclinations a heading inside the site's range-safety window reaches, rad.
 *
 * Every inclination has two launch headings, northbound A and its mirror
 * southbound 180° − A, and the site can fly the plane if EITHER lies in its
 * window. That is how `SiteExtra.maxInclination` / `minInclination` were
 * always measured (`tests/data-consistency.test.ts` sweeps both solutions),
 * and it is how the ranges fly: Wallops, Tanegashima and Jiuquan reach the
 * 42–52° planes on a south-easterly heading, because their north-east is
 * closed. `azimuthAllowedFor` used to test only the northbound heading below
 * 75°, which is why it rejected the ISS plane from five sites whose corridor
 * `inclinationCorridor` said contained it (known bug F01), and Tanegashima's
 * own minimum inclination, whose due-east heading comes out a hair north of
 * the 90° edge.
 *
 * Closed form rather than a sweep: `inclinationForRotatingAzimuth` has its
 * extremes only at due east (|φ|) and due west (180° − |φ|), so over one
 * contiguous window the reach is set by those two points if the window holds
 * them and by the window's own edges otherwise. This is the DIRECT reach; a
 * plane beyond it may still be flown with a dogleg (`launchDirection`).
 */
export function corridorReach(site: SiteExtra): { lo: number; hi: number } {
  const lat = padPlaneLatitude(site);
  const atMin = inclinationForRotatingAzimuth(lat, site.azimuthMin * DEG, CORRIDOR_REFERENCE_SPEED);
  const atMax = inclinationForRotatingAzimuth(lat, site.azimuthMax * DEG, CORRIDOR_REFERENCE_SPEED);
  return {
    lo: azimuthInWindow(site, Math.PI / 2) ? Math.abs(lat) : Math.min(atMin, atMax),
    hi: azimuthInWindow(site, 1.5 * Math.PI) ? Math.PI - Math.abs(lat) : Math.max(atMin, atMax),
  };
}

/**
 * Highest inclination a heading inside the site's range-safety window reaches,
 * rad — computed from the azimuth window itself (`corridorReach`), not read
 * from the declared `SiteExtra.maxInclination`.
 *
 * The declared figure is the same number rounded to 0.1° and held to it by
 * `tests/data-consistency.test.ts`, but "within 0.2°" is not "equal": a verdict
 * bracketed with the declared figure and a heading chosen from the window
 * disagreed in a band up to 0.2° wide at the retrograde end of every site.
 * Computing both from the window is what makes them one rule.
 */
export function maxInclinationFor(site: SiteExtra): number {
  return corridorReach(site).hi;
}

/**
 * Slack on either end of the corridor, rad.
 *
 * A resolved sun-synchronous inclination can land a hair outside a bound that
 * was quoted to one decimal, and the declared minimum is itself quoted to 0.1°.
 * The same slack covers a target that sits exactly on an edge of the azimuth
 * window, where which side its heading falls on is decided by rounding, or by
 * the plan flying its heading for a slightly different orbit than the 300 km
 * the window is converted at. A quarter of a degree is below the 0.3° the
 * mission is graded on.
 */
export const CORRIDOR_SLACK = 0.25 * DEG;

/** Why a target inclination is, or is not, flyable from a site. */
export type CorridorVerdict = 'ok' | 'belowMinimum' | 'aboveCorridor';

/**
 * Furthest a launch may head outside its site's window and still reach the
 * target plane, deg of azimuth: the ascent then leaves the pad on the window's
 * edge and the closed-loop guidance yaws it back into the plane once it is out
 * of the dense air — a dogleg. Real launches fly exactly this where the direct
 * heading crosses land: a sun-synchronous Vega-C from Kourou leaves on the
 * 350° edge instead of 348.8°, an H-IIA from Tanegashima on 190° instead of
 * 192°. Five degrees admits those, and not Baikonur's 8.6° to a
 * sun-synchronous plane, which would cross Russia on a heading the site has
 * never flown, nor the 11° PSLV needs from Sriharikota to swing around Sri
 * Lanka, a dogleg deep enough that this model would not fly it honestly.
 */
export const DOGLEG_LIMIT_DEG = 5;

export interface LaunchDirection {
  /** fly the southbound solution (descending node over the site) */
  descending: boolean;
  /** the heading the ascent leaves the pad on, rotating frame, rad */
  azimuthRotating: number;
  /** yaw the ascent turns through after leaving on the window's edge, deg (0 = direct) */
  doglegDeg: number;
  /** the plane can be flown from this site, directly or with a dogleg */
  allowed: boolean;
}

/**
 * Which of the two launch solutions to fly, and on what heading — the one
 * place the corridor turns into a heading, for `planMission`, `launchWindows`
 * and, through `inclinationCorridor`, every verdict.
 *
 * Every inclination above the site's latitude can be reached two ways — north
 * of east (ascending node over the site) or south of east (descending) — and a
 * range-safety window usually admits only one. The choice used to ignore the
 * window: everything up to 75° flew the northbound solution, so an ISS launch
 * from Wallops, Wenchang, Tanegashima, Jiuquan, Sriharikota or Mahia, and every
 * prograde launch from Vandenberg and Taiyuan, left the pad across the land its
 * window exists to avoid while the verdict said "ready" (48 fleet rows). Now:
 *
 * - the solution the window holds is flown; the site's customary one
 *   (`descendingForPolar` above 75°, northbound below) wherever the window
 *   licenses it, the other when it lies closer to the window;
 * - a plane within the window's direct reach (`corridorReach`, with
 *   `CORRIDOR_SLACK`) flies its own heading, even one a hair past an edge;
 * - beyond it, a solution within `DOGLEG_LIMIT_DEG` of the window leaves on
 *   that edge and doglegs;
 * - anything else is not licensed, and reports the solution closer to the
 *   window.
 */
export function launchDirection(site: SiteExtra, inc: number, vOrbit = CORRIDOR_REFERENCE_SPEED, descending?: boolean): LaunchDirection {
  const lat = padPlaneLatitude(site);
  const customary = descending ?? (inc > 75 * DEG ? site.descendingForPolar : false);
  const solution = (descending: boolean) => {
    const azimuth = rotatingLaunchAzimuth(lat, inc, vOrbit, descending);
    return { descending, azimuth, ...(azimuth === null ? { excess: Infinity, edgeDeg: 0 } : windowExcess(site, azimuth)) };
  };
  const own = solution(customary), mirror = solution(!customary);
  // a solution the orbit names (`OrbitSpec.descending`) is flown, window permitting
  const chosen = descending === undefined && mirror.excess < own.excess ? mirror : own;
  const reach = corridorReach(site);
  if (chosen.azimuth !== null && inc >= reach.lo - CORRIDOR_SLACK && inc <= reach.hi + CORRIDOR_SLACK) {
    return { descending: chosen.descending, azimuthRotating: chosen.azimuth, doglegDeg: 0, allowed: true };
  }
  if (chosen.azimuth !== null && chosen.excess <= DOGLEG_LIMIT_DEG) {
    return { descending: chosen.descending, azimuthRotating: chosen.edgeDeg * DEG, doglegDeg: chosen.excess, allowed: true };
  }
  return { descending: chosen.descending, azimuthRotating: chosen.azimuth ?? Math.PI / 2, doglegDeg: 0, allowed: false };
}

/**
 * Whether a target inclination lies inside the site's range-safety corridor,
 * and if not, which end it falls outside.
 *
 * The single definition of that question for the whole app: `planMission`
 * reports it as `MissionPlan.inclinationReachable`, the setup panel's
 * pre-flight verdict reads the same function, `azimuthAllowedFor` (and through
 * it the fleet's `SITE_GEOMETRY` table) is its boolean form, and
 * `launchDirection` flies the heading it licenses — so none of them can
 * disagree about what a site can fly (review 2, major #2).
 *
 * The rule: a site can fly an inclination when a heading inside its azimuth
 * window reaches it — northbound or southbound, see `corridorReach` — or a
 * heading within `DOGLEG_LIMIT_DEG` of the window does, flown as a dogleg; and
 * it is not below the site's declared minimum. Every edge carries the same
 * `CORRIDOR_SLACK`, applied to the inclination, so a target exactly on an edge
 * (Tanegashima's own 30.4° minimum is a due-east launch) is inside whatever
 * the last bit of floating point says about its heading. Kourou and
 * Tanegashima reach the sun-synchronous planes with a dogleg of 1.2° and 1.9°;
 * Sriharikota's window stops 11° short and stays out
 * (tests/range-safety.test.ts measures both).
 *
 * Both ends are real. A site cannot fly below its own latitude, nor below the
 * inclination its corridor allows — that is `minInclinationFor`. It equally
 * cannot fly ABOVE the corridor: Starbase's 80–110° window reaches 31.8° and
 * Xichang's 94–104° window reaches 31°, so an ISS or sun-synchronous plane
 * from either is a heading range safety does not licence. Until this wave only
 * the lower bound was tested anywhere in `src/`, and the app flew a 51.64°
 * mission out of Starbase and called it nominal.
 *
 * A retrograde target is measured against the lower bound as 180° − i, which
 * is the same geometric constraint seen from the south — a 97.8°
 * sun-synchronous orbit is an 82.2° plane, reachable from every site below
 * that latitude — while the upper bound is stated, like the data, as the
 * inclination itself.
 */
export function inclinationCorridor(site: SiteExtra, inc: number): CorridorVerdict {
  if (inc > maxInclinationFor(site) + CORRIDOR_SLACK && !launchDirection(site, inc).allowed) return 'aboveCorridor';
  // A retrograde-only site's floor is itself retrograde, and is compared as it stands.
  const effective = inc > Math.PI / 2 && !retrogradeOnly(site) ? Math.PI - inc : inc;
  if (effective < lowestInclinationFor(site) - CORRIDOR_SLACK || (effective < minInclinationFor(site) - CORRIDOR_SLACK && !launchDirection(site, inc).allowed)) return 'belowMinimum';
  return 'ok';
}

/**
 * Whether the site's range safety licenses a launch into `inc` — the boolean
 * form of `inclinationCorridor`, which is where the rule lives.
 *
 * It is the gate `tests/fleet-harness.ts` generates `SITE_GEOMETRY` from, and
 * it used to be a second implementation of the same question with its own
 * answer: it tested only the northbound heading below 75° and took the window's
 * edges with no tolerance, so it rejected missions `inclinationCorridor` called
 * 'ok' — the 51.64° plane from Wallops, Wenchang, Tanegashima, Jiuquan and
 * Sriharikota (known bug F01), and Tanegashima's own `leo` and `gto` presets.
 */
export function azimuthAllowedFor(site: SiteExtra, inc: number): boolean {
  return inclinationCorridor(site, inc) === 'ok';
}

/** Which launch solution a mission into `inc` flies: southbound (true) or northbound (false) — `launchDirection`'s choice. */
export function launchDescendingFor(site: SiteExtra, inc: number): boolean {
  return launchDirection(site, inc).descending;
}

/** Lowest inclination a mission from the site may be sent to, rad: with a dogleg where the site flies one, else `minInclinationFor`. */
export function lowestInclinationFor(site: SiteExtra): number {
  return site.minInclinationDogleg === undefined ? minInclinationFor(site) : site.minInclinationDogleg * DEG;
}

export function resolveInclination(orbit: OrbitSpec, site: SiteExtra): number {
  const a = R_EARTH + (orbit.perigee + orbit.apogee) / 2;
  if (orbit.inclination === 'sso') {
    const e = Math.abs(orbit.apogee - orbit.perigee) / (2 * a);
    // 180° where no inclination turns the node as fast as the Sun: the nearest there is. No height is no answer.
    return sunSyncByDrift(a, e) ?? (Number.isFinite(e) ? Math.PI : NaN);
  }
  if (orbit.inclination === 'site') return minInclinationFor(site);
  return orbit.inclination * DEG;
}

export function resolveTarget(orbit: OrbitSpec, site: SiteExtra, launchTime: Date): ResolvedTarget {
  const perigee = Math.min(orbit.perigee, orbit.apogee);
  const apogee = Math.max(orbit.perigee, orbit.apogee);
  const rp = R_EARTH + perigee;
  const ra = R_EARTH + apogee;
  const a = (rp + ra) / 2;
  const e = (ra - rp) / (ra + rp);
  const inclination = resolveInclination(orbit, site);
  let raan: number | null = null;
  switch (orbit.raanMode) {
    case 'fixed': raan = (orbit.raan ?? 0) * DEG; break;
    case 'iss': raan = issRaanAt(launchTime); break;
    case 'ltan': {
      const u = { a: julianDate(launchTime), b: 0 };
      raan = raanForLtan(orbit.ltan ?? 10.5, u, tableEop(u));
      break;
    }
    default: raan = null;
  }
  return { perigee, apogee, a, e, inclination, argp: orbit.argPerigee * DEG, raan, raanMode: orbit.raanMode,
    ...(orbit.suborbital ? { suborbital: true } : {}) };
}

/** The inclination the ascent flies to, rad: the target's, or the nearest the site can fly. */
export function ascentInclinationFor(target: ResolvedTarget, site: SiteExtra): { inc: number; reachable: boolean } {
  const lat = Math.abs(site.latitude) * DEG;
  const it = target.inclination;
  if (retrogradeOnly(site)) {
    // Palmachim: nothing below the site's own retrograde floor, prograde or not
    const minInc = minInclinationFor(site), maxInc = Math.PI - lat - 0.05 * DEG;
    return { inc: Math.min(Math.max(it, minInc), maxInc), reachable: it >= minInc - 1e-6 && it <= maxInc + 1e-6 };
  }
  if (it <= Math.PI / 2) {
    const minInc = lowestInclinationFor(site);
    return { inc: Math.max(it, minInc), reachable: it >= minInc - 1e-6 };
  }
  const maxInc = Math.PI - lat - 0.05 * DEG;
  return { inc: Math.min(it, maxInc), reachable: it <= maxInc + 1e-6 };
}

/**
 * Altitude the ascent aims its periapsis at, m.
 *
 * Audit item B17 asked for this to insert directly at `target.perigee` "when
 * `target.perigee` ≲ 800 km AND a real delta-v / reachability check passes",
 * taking the `VehicleSpec` so the check could be made, and for the `soyuz21a`
 * exclusions to be deleted afterwards. That is **not** what is implemented and
 * B17 is only partially closed (review follow-up): the ceiling is 300 km, the
 * vehicle is not asked whether it can get there (`own` only names one whose
 * flights go low), and the 300–800 km band is not flown.
 * A single continuous burn stops arriving on a circular orbit above some height,
 * which is a property of the trajectory rather than of the delta-v: measured,
 * 200 km on Long March 2D, while Soyuz-2.1a still arrives at 300 km. The
 * reachability half of B17 *is* implemented, in `planMission`, where a
 * single-shot stack is aimed at the mission's own orbit if `dvStrong` says it
 * can get there. See `DIRECT_INSERTION_CEILING` for the measurement.
 *
 * `own`: the vehicle's data id and its payload, kg, on a flight that may use the low orbit the vehicle's flights show (`ownLow` in `planMission`).
 */
export function insertionAltitudeFor(target: ResolvedTarget, own?: { vehicle: string; payload: number }): number {
  const rule = own && OWN_LOW_INSERTION[own.vehicle];
  if (rule && target.perigee > DIRECT_INSERTION_CEILING && target.apogee > DIRECT_APOAPSIS_CAP) return parkingCutoff(own.vehicle, target.perigee);
  if (rule && target.apogee <= DIRECT_INSERTION_CEILING && target.perigee > rule.straightBelow && own.payload >= rule.lowTargetFrom) return rule.lowTarget.altitude;
  return target.perigee <= DIRECT_INSERTION_CEILING ? target.perigee : 200e3;
}

/** Whether a vehicle of `OWN_LOW_INSERTION` flies the stages the rule was measured on: a copy does, a remix with other stages does not. */
function fliesOwnStages(v: VehicleSpec): boolean {
  const id = vehicleDataId(v);
  if (!(id in OWN_LOW_INSERTION)) return false;
  const own = vehicleById(id).stages;
  // the order in which a file writes its keys says nothing
  const sorted = (_: string, x: unknown): unknown => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x;
  const flown = (s: VehicleSpec['stages'][number]): string => JSON.stringify([s.dryMass, s.propellantMass, s.engine, s.boosters ?? []], sorted);
  return v.stages.length === own.length && v.stages.every((s, i) => flown(s) === flown(own[i]));
}

/**
 * Ascent losses (gravity + drag + steering) a launcher spends getting to the
 * perigee speed of its insertion orbit, m/s.
 *
 * Measured across the nineteen 50 %-payload LEO rows that reach orbit
 * (`state.losses` at insertion, point mass, December 2026): 1 337 to
 * 2 198 m/s, median 1 590 — gravity 765–1 098, steering 449–1 067, drag 13–157.
 *
 * The constant is 1 750. It was chosen at the low end of a spread of 1 684 to
 * 2 633 m/s (median 1 970), which the ascent plan (`ascent-plan.ts`) brought
 * down by some 450 m/s: it is above the middle now, so the planner is cautious
 * by a few hundred m/s where it used to lean the other way. It stays because
 * the pre-flight verdict, the computed ratings and the sizing of a vehicle
 * (roadmap D03, D05) are built on the same number, and moving it moves them all.
 *
 * It used to be 1 450, which was below the measured spread entirely — i.e.
 * exactly the figure the doc comment around it called the bug. That was
 * defensible only while moving it cost accepted cases; re-measured after this
 * wave's guidance fixes, 1 450, 1 750 and 1 850 all give the same 149 of 201
 * fleet rows, so the number that matches the measurement is free and is the one
 * that ships. The fleet gate quotes the same constant so the two cannot drift.
 */
export const ASCENT_LOSS_ALLOWANCE = 1750;

/**
 * Margin on top of `ASCENT_LOSS_ALLOWANCE` the planner wants before it aims an
 * ascent at an orbit, m/s.
 *
 * It is also the line the fleet gate draws between "beyond this vehicle" and
 * "the guidance lost it": a stack whose `MissionPlan.ascentMargin` is below
 * this had no business reaching the orbit in the first place, and one whose
 * margin is above it and which still ends up destroyed or short is a defect.
 * Exported so that the gate cannot quote a different number from the planner.
 */
export const ASCENT_MARGIN_REQUIRED = 150;

/**
 * Lowest perigee the sequencer will treat as an orbit, m.
 *
 * It is the one number behind three separate rules, and they are the same rule:
 *
 *  - the ascent may cut off on a transfer ellipse at this perigee, because a
 *    perigee this high coasts a revolution without decaying and the burn at
 *    apogee sets the real one (`Simulation.checkAscent`);
 *  - a stack that is still meant to reach orbit is never flown BELOW it — no
 *    burn is commanded and no coast accepted whose perigee is under it while
 *    the vehicle is sinking back into measurable air. A stack in that state has
 *    failed to insert, and the mission ends saying so
 *    (`Simulation.abandonInsertion`);
 *  - nothing under it is reported as a parking orbit. A "parking orbit
 *    94 × 94 km" is not a parking orbit, and reporting one is how an insertion
 *    that failed came to look like an insertion that worked.
 *
 * The defect that put it here: Proton-M/Briz-M with the 7.15 t crew ship cut
 * its third stage off at 199 × −1 649 km, 664 m/s short of orbital, and the
 * `nearApo` clause in `onCoreBurnout` accepted that as "at the insertion
 * apoapsis, coast and circularise". The Briz-M then thrust for 666 s against a
 * target that sank with the vehicle, from 199 km down to 45 km, where the
 * structural placard broke the stack up at 46 kPa — 668 s after a reported
 * SECO. With 1.4 t less payload the same path "succeeded" by declaring a
 * 94 × 94 km parking orbit, which is the same defect with a quieter symptom.
 */
export const ORBIT_INSERTION_FLOOR = 140e3;

/**
 * The perigee above which a path counts as staying up, m, where a flight's end is judged and none was planned there: with its last
 * ascent engine lost or dry the ascent ends in that orbit, and a capsule that left the rocket would not come down.
 */
export const STAYS_UP = 100e3;

/** The lowest cut-off flown on purpose, m: Falcon 9's with a heavy payload for a low circle (`LOW_TARGET`), half a revolution before the burn that raises it. */
export const LOWEST_FLOWN_INSERTION = 135e3;

/** The insertion floor of one flight, m: a plan that means to cut off lower, down to `LOWEST_FLOWN_INSERTION`, is judged on its own height. */
export const insertionFloor = (plan: { insertionAltitude: number }): number =>
  Math.max(LOWEST_FLOWN_INSERTION, Math.min(ORBIT_INSERTION_FLOOR, plan.insertionAltitude));

/**
 * The longest a flight is followed to its end, s, where nothing else ends it.
 * The slowest are the satellites that finish the job on an engine of their own:
 * with the catalogue's communications satellite of 5.5 t Angara-A5 from Plesetsk
 * is on its geostationary orbit 74 h after launch, and Proton-M with one of 6.85 t
 * after 104 h. An inert payload takes up to 40.
 */
export const LONGEST_MISSION = 110 * 3600;

/**
 * The orbit Soyuz-2.1a puts a Soyuz MS into for the station: perigee and apogee above the equatorial radius, m, as every
 * orbit here is measured. Published, 200 ± 2 × 242 ± 5 km (RussianSpaceWeb, Soyuz MS-17) are heights above the Earth's
 * surface ("minimal distance from the Earth's surface"), which at 51.6° latitude, where the orbit's perigee and apogee both
 * lie, is 13 km nearer the centre. The published period says which: 88.63–88.65 min on Soyuz MS-14 to MS-21, where these
 * give 88.66 and 200 × 242 km above the equatorial radius 88.92 (docs/PHYSICS.md §9.2).
 */
export const RENDEZVOUS_INSERTION = { perigee: 187e3, apogee: 229e3 } as const;
/**
 * The orbit it puts a Progress MS into, measured the same way: 193 ± 2 × 240 ± 7 km above the surface (Roscosmos via
 * RussianSpaceWeb, Progress MS-14 to MS-34), with a period of 88.54 min, where this gives 88.57.
 */
export const CARGO_INSERTION = { perigee: 180e3, apogee: 227e3 } as const;

/**
 * Height a suborbital target's ascent is cut off at, m (or its apogee, if
 * lower). Starship's ship shuts down at about 150 km on its test flights and
 * climbs on to an apogee some 60° of arc downrange; cutting off at the apogee
 * instead would put the whole coast a quarter of a revolution short, and
 * Flight 5's splashdown in the Atlantic rather than the Indian Ocean.
 */
export const SUBORBITAL_CUTOFF_ALTITUDE = 150e3;

/**
 * How far a stack sinks while a low-thrust kick stage makes up an ascent
 * shortfall, m.
 *
 * This is the question a Δv budget cannot answer, and it is the question that
 * decides every Proton-M, Angara-A5 and Soyuz-2.1b/Fregat mission in this
 * model: those stacks always carry their kick stage, so their ascent stages
 * hand it a trajectory that is short of orbital, and whether the mission
 * happens depends on whether the kick stage can close that gap before the
 * trajectory does. Under the 7.15 t crew ship a Briz-M has 3.7 km/s of ideal
 * Δv aboard and 0.67 m/s² to spend it with.
 *
 * While the stack is short of the local circular speed by Δv the centrifugal
 * term no longer balances gravity, so it falls at
 *
 *     g_eff = g − v_h²/r = g[1 − (1 − Δv/v_c)²] ≈ 2 g Δv / v_c      (Δv ≪ v_c)
 *
 * The kick stage closes the shortfall at a constant acceleration a, so
 * Δv(t) = Δv₀ − a t over T = Δv₀/a, and the drop over the whole burn is
 *
 *     ∫₀ᵀ (T − t) g_eff(t) dt = (2g/v_c)(Δv₀T²/2 − aT³/6) = 2 g Δv₀³ / (3 v_c a²)
 *
 * The shape is the useful part: the sink is CUBIC in the shortfall and inverse
 * square in the thrust, so a stack twice as short sinks eight times as far and
 * a kick stage with half the thrust four times as far. That is why the boundary
 * between a Proton mission that flies and one that is destroyed is a few
 * hundred kilograms of payload rather than a broad band, and why "the upper
 * stage has to make up the difference" is only true up to a difference.
 *
 * It gives the plan's `insertionSink`, on the plan's estimate of the shortfall
 * (`ascentMakeUp`), and no flight reads it: the guidance plans the kick stage's
 * burn itself (`ascent-plan.ts`). It is a rough figure there. The estimate is
 * built on a fleet-wide loss allowance whose spread is ±500 m/s, and the sink
 * is cubic in the shortfall, so it can be out by an order of magnitude either
 * way. This is why the pre-flight verdict does not use it and flies the
 * insertion instead.
 *
 * The closed form above is OPEN LOOP: it assumes the kick stage thrusts
 * horizontally throughout and never re-plans. A flown insertion pitches the
 * thrust up as the stack sinks — the velocity-to-be-gained command reaches 68°
 * by the end of a Briz-M insertion — and that vertical component cancels a
 * large part of g_eff, so the real sink is about half of it. Measured on the
 * flight this was calibrated against (Proton-M/Briz-M, 5 750 kg, the
 * hand-over state the guidance actually sees): 236 km open loop against 104 km
 * flown, a factor of 0.44. `SINK_FLOWN_FRACTION` is that measurement, and the
 * value returned here is the FLOWN estimate.
 */
export const SINK_FLOWN_FRACTION = 0.5;

export function kickStageSink(makeUp: number, vCirc: number, aKick: number, g: number): number {
  if (!(makeUp > 0) || !(aKick > 0) || !(vCirc > 0)) return 0;
  return (SINK_FLOWN_FRACTION * 2 * g * makeUp * makeUp * makeUp) / (3 * vCirc * aKick * aKick);
}

/**
 * Apsis error the burn planner will fly a correction for, m.
 *
 * Bounded on BOTH sides against the acceptance band (audit items B5/B6): it has
 * to be tighter than `apsisTolerance`, or a residual the mission is judged on
 * would never be corrected, and it must not be so tight that a trim which
 * cannot deliver that accuracy is re-planned forever — the old
 * max(8 km, 1.8 % of the target apogee) was 9 km at a 500 km target, tighter
 * than an apsis trim can hold, and 644 km at GTO, looser than the mission is
 * judged on. 80 % of the acceptance band, capped at 150 km.
 */
export const apsisPlanTolerance = (h: number): number => Math.min(0.8 * Math.max(10e3, 0.02 * h), 150e3);

// ---------------------------------------------------------------------------
// Acceptance: is the orbit that was achieved the orbit that was asked for?
// ---------------------------------------------------------------------------

/**
 * Two-sided acceptance band on an apsis, m: 10 km or 2 % of the target
 * altitude, whichever is larger.
 *
 * Deliberately a *single* band for both apsides and for both circular and
 * transfer targets. An earlier revision gave an elliptical target's perigee its
 * own max(40 km, 15 %) band, which is 40 km at a 250 km GTO perigee against the
 * few kilometres a real geostationary transfer injection holds (Arianespace and
 * ULA both publish perigee dispersions of a handful of kilometres), and it was
 * sized to the model's error rather than to the mission's requirement. A band
 * that is widened until the measurement fits inside it has stopped being a test.
 */
export const apsisTolerance = (h: number): number => Math.max(10e3, 0.02 * h);

/**
 * Two-sided acceptance band on the PERIGEE of a transfer orbit, m.
 *
 * A geostationary transfer is the one case where the apsis the mission is
 * judged on is not the one the ascent controls. The apogee is flown to by a
 * burn at perigee and lands within a few tens of kilometres of 35 786 km; the
 * perigee is simply wherever the vehicle was when its apogee reached the
 * target, and nothing after that touches it — a trim at apogee moves it by a
 * kilometre per 0.1 m/s, so correcting 12 km costs a whole 10½-hour revolution
 * for an error the mission does not care about.
 *
 * Measured spread over the fleet this wave, every GTO row: −13 km to +11 km
 * about the 250 km reference, which is the model's own insertion accuracy. The
 * band is max(15 km, 5 %) — TWO-SIDED, so over-performing into a high perigee
 * is as much a miss as under-performing, and 2.7× tighter than the max(40 km,
 * 15 %) it replaces, which had been widened until the measurement fitted inside
 * it. It is still looser than a real injection: Arianespace and ULA both quote
 * GTO perigee dispersions of a few kilometres, so this is a recorded limitation
 * of the model, not a target.
 */
export const transferPerigeeTolerance = (h: number): number => Math.max(15e3, 0.05 * h);

/** The band an achieved apsis is judged against, m. */
export function perigeeTolerance(target: ResolvedTarget): number {
  const elliptical = target.apogee - target.perigee > 50e3;
  return elliptical ? transferPerigeeTolerance(target.perigee) : apsisTolerance(target.perigee);
}

/** Acceptance band on inclination, rad. */
export const INCLINATION_TOLERANCE = 0.3 * DEG;

/**
 * Acceptance band on RAAN, rad — only meaningful when the target constrains it.
 * A 420 km circular orbit in the wrong plane is a failed ISS mission, but the
 * plane the launcher can reach is set by the launch time, so the band is the
 * ~1.5° a real rendezvous plane-matching allows for.
 */
export const RAAN_TOLERANCE = 1.5 * DEG;

/**
 * How long after liftoff the orbital plane is actually established, s.
 *
 * The plane of the orbit is fixed by the position and velocity vectors, and for
 * the first minutes of an ascent the velocity is mostly vertical — the plane is
 * only really set once the horizontal speed dominates, by which time the site
 * has rotated east underneath it. Measured on this model: the RAAN reached from
 * Baikonur, the Cape, Vostochny and Mahia is 0.63-0.94° east of the RAAN
 * computed from the liftoff longitude, against 0.84° for 200 s of Earth
 * rotation. Both the expected RAAN and the launch-window search use the offset,
 * so a window opened here puts the flown plane on the target plane rather than
 * a degree behind it.
 */
export const T_PLANE = 200;

/**
 * Plane error the burn planner will fly a correction for, rad.
 *
 * Derived from the acceptance band exactly the way `apsisPlanTolerance` is
 * derived from `apsisTolerance`, and for the same reason: a plane error the
 * mission is GRADED on must be inside the band a correction is PLANNED for, or
 * a flight can end up to the acceptance limit off plane with no burn in the
 * plan to fix it. Expressed as a fraction of `INCLINATION_TOLERANCE` rather
 * than as its own number so the two cannot drift apart — this was a bare
 * `0.2 * DEG` literal sitting just under a 0.3° acceptance band, with nothing
 * tying the two together (review follow-up).
 *
 * Two thirds of the acceptance band — 0.2° against 0.3° — is the same trade the
 * 0.8 above makes: tight enough that the planner reacts well before the mission
 * would be judged to have missed, loose enough that a plane change no node burn
 * can deliver is not planned and re-planned forever. It was a sixth of the band
 * (0.05°) before this wave, which planned a plane change for errors an ascent
 * cannot steer out and a node burn cannot close.
 */
export const PLANE_PLAN_TOLERANCE = (2 / 3) * INCLINATION_TOLERANCE;

/**
 * The inclination, deg, of the plane into which an ascent searched for a mission turns on its way up, where the target's lies nearer the equator than the pad
 * (`TURNS_IN`): the target's, or as far toward it as the vehicle's flights have gone. Undefined where it does not turn.
 */
export function turnedPlane(vehicle: VehicleSpec, site: SiteExtra, orbit: OrbitSpec, { ascentInclination, target }: Pick<MissionPlan, 'ascentInclination' | 'target'>): number | undefined {
  const turn = TURNS_IN[vehicleDataId(vehicle)];
  return turn && orbit.flightAzimuth === undefined && ascentInclination - target.inclination > PLANE_PLAN_TOLERANCE && azimuthInWindow(site, Math.PI / 2)
    ? Math.max(target.inclination / DEG, Math.abs(padPlaneLatitude(site)) / DEG - turn.upTo) : undefined;
}

/**
 * As `PLANE_PLAN_TOLERANCE`, for `replanBurns`: five sixths of the acceptance
 * band. The re-planner runs on the orbit the ascent actually achieved, so it
 * only has to decide whether the residual is worth another revolution.
 */
export const PLANE_REPLAN_TOLERANCE = (5 / 6) * INCLINATION_TOLERANCE;

/** The orbital parameters `orbitResiduals` grades. */
export type OrbitMissParam = 'apogee' | 'perigee' | 'inclination' | 'raan';

/**
 * One parameter that is outside its acceptance band, as NUMBERS.
 *
 * This used to be a pre-joined English sentence (`apogee 480 vs 420 km`,
 * `inclination 0.42° off`) built inside the physics module and shipped through
 * the event stream as an `evt.offTargetOrbit` parameter (review follow-up).
 * That broke the architecture contract twice over: physics is not allowed to
 * produce user-visible strings, and the string was English in an application
 * that renders its events in en, ru and th — no dictionary declared the
 * placeholder, so the clause was dead payload that would have shown up as an
 * English fragment inside a Russian or Thai sentence the moment one did.
 *
 * The presentation layer already has everything it needs to write that
 * sentence: `evt.offTargetOrbit` carries the achieved `ap` / `pe` / `inc` /
 * `raan`, and `sim.plan.target` carries what they were aimed at.
 *
 * `achieved` and `target` are metres for the two apsides and degrees for the
 * two angles.
 */
export interface OrbitMiss {
  param: OrbitMissParam;
  achieved: number;
  target: number;
}

export interface OrbitResiduals {
  /** signed errors: achieved − target */
  apogee: number;
  perigee: number;
  /** deg */
  inclination: number;
  /** deg, or null when the target does not constrain RAAN */
  raan: number | null;
  onTarget: boolean;
  /** the parameters that are outside their band, as numbers — never as prose */
  misses: OrbitMiss[];
}

/**
 * Compare an achieved orbit with the mission's target.
 *
 * This is the acceptance test the simulation itself applies before it declares
 * `evt.targetOrbit`. Before it existed the event was emitted unconditionally
 * from four call sites (audit item B5) and the de-facto criterion was whatever
 * `planBurns` happened to consider worth a correction burn — a one-sided,
 * uncapped band that let a 345 × 35 737 km orbit and a 0.25° plane error be
 * reported to the user as "target orbit achieved".
 *
 * `bandScale` narrows the apsis bands for a caller that has to decide something
 * stricter than acceptance. The only one is `Simulation.singleShotCutoff`,
 * which asks "is the orbit already the mission's?" of a stage it can never
 * relight: answering that at the EDGE of the acceptance band stops the burn the
 * first instant the orbit is barely legal, which is how Soyuz-2.1a's flagship
 * direct insertion came out 9.6 km inside a 10 km band (review follow-up). It
 * does not widen: `bandScale > 1` would loosen acceptance and no caller passes
 * it.
 */
export function orbitResiduals(
  target: ResolvedTarget,
  el: { periapsisAlt: number; apoapsisAlt: number; i: number; raan: number; e: number },
  checkRaan = false,
  bandScale = 1,
): OrbitResiduals {
  const misses: OrbitMiss[] = [];
  const dAp = (isFinite(el.apoapsisAlt) ? el.apoapsisAlt : Infinity) - target.apogee;
  const dPe = el.periapsisAlt - target.perigee;
  const dInc = (el.i - target.inclination) / DEG;
  const apTol = bandScale * apsisTolerance(target.apogee);
  const peTol = bandScale * perigeeTolerance(target);
  if (!(Math.abs(dAp) <= apTol)) misses.push({ param: 'apogee', achieved: el.apoapsisAlt, target: target.apogee });
  if (!(Math.abs(dPe) <= peTol)) misses.push({ param: 'perigee', achieved: el.periapsisAlt, target: target.perigee });
  if (!(Math.abs(dInc) <= INCLINATION_TOLERANCE / DEG)) {
    misses.push({ param: 'inclination', achieved: el.i / DEG, target: target.inclination / DEG });
  }
  // RAAN is a LAUNCH WINDOW property, not a guidance one: the plane an ascent
  // reaches is fixed by the moment of liftoff, and nothing in the burn plan
  // rotates it (a RAAN change at these altitudes costs kilometres per second).
  // Final mission acceptance passes checkRaan=true even off-window: a stable
  // orbit in another plane has not met the requested target. Intermediate
  // steering/insertion checks may omit it because a burn cannot fix the
  // launch-time error; that omission must never grant final mission success.
  let dRaan: number | null = null;
  if (target.raan !== null) {
    dRaan = wrapPi(el.raan - target.raan) / DEG;
    if (checkRaan && !(Math.abs(dRaan) <= RAAN_TOLERANCE / DEG)) {
      misses.push({ param: 'raan', achieved: el.raan / DEG, target: target.raan / DEG });
    }
  }
  return { apogee: dAp, perigee: dPe, inclination: dInc, raan: dRaan, onTarget: misses.length === 0, misses };
}

/**
 * Highest apoapsis a launcher will fly straight out of the ascent instead of
 * reaching it with a separate transfer burn.
 */
export const DIRECT_APOAPSIS_CAP = 2000e3;

/**
 * Highest orbit the ascent is aimed straight at when nothing can burn after
 * cut-off, m.
 *
 * Every launcher without a restart does exactly this in reality — one burn,
 * cut-off on the mission orbit — but only up to the altitude a continuous burn
 * can actually ARRIVE at. That is not a delta-v question and the delta-v test
 * below cannot answer it: the stage has to reach the target altitude with its
 * horizontal speed still short of orbital, and once it reaches orbital speed
 * lower down, every further second of thrust raises the apoapsis instead of the
 * vehicle.
 *
 * The grid behind the 300 km figure is measured, and it is measured in exactly
 * ONE place: the `single-shot direct insertion` section of
 * tests/fleet-defaults.test.ts. It used to be quoted here as well, and the two
 * copies disagreed by 31 000 km of apoapsis on the 300 km row because this one
 * was never re-measured after the guidance changed under it (review follow-up).
 * A constant whose justification is a measurement should point at the
 * measurement, not carry a snapshot of it, so that is what this does.
 *
 * In the Soyuz-2.1a grid all three payloads close at 200, 250 and 300 km since
 * the ascent plan flies its core; Long March 2D closes at 200 km alone. Above the
 * ceiling the launcher is aimed at the transfer orbit it CAN fly accurately
 * (200 × target), reaches it with propellant to spare and ends `off target`
 * with the perigee low — which is what such a stack does in reality, and why
 * the real vehicles fly a Fregat, a Briz-M or a vernier phase this model does
 * not have.
 */
export const DIRECT_INSERTION_CEILING = 300e3;

/** Apoapsis of the insertion ellipse a kick stage is handed (capped). */
export function insertionApoapsisFor(target: ResolvedTarget, hIns: number): number {
  return Math.max(hIns, Math.min(target.apogee, DIRECT_APOAPSIS_CAP));
}

/**
 * Direction-independent estimate of the post-ascent burn sequence to go from an
 * insertion orbit hIns × haIns at inclination `ascentInc` to the target orbit.
 *
 * `haIns` may be above or below the target apoapsis: an overshoot (the ascent
 * cut off late, or the apoapsis guard fired) is corrected by the same burn with
 * a retrograde impulse, which is why the burn kind is `raiseApoapsis` in both
 * cases.
 */
export function planBurns(target: ResolvedTarget, ascentInc: number, hIns: number, haIns = hIns, incTol = PLANE_PLAN_TOLERANCE): BurnPlan[] {
  const burns: BurnPlan[] = [];
  const rIns = R_EARTH + hIns;
  const rA = R_EARTH + target.apogee;
  const rP = R_EARTH + target.perigee;
  const needPlane = Math.abs(target.inclination - ascentInc) > incTol;
  const circularTarget = Math.abs(target.apogee - target.perigee) < 1e3;
  const aIns = (rIns + R_EARTH + haIns) / 2;
  let vAtApo = visViva(R_EARTH + haIns, aIns);
  let rApo = R_EARTH + haIns;
  // Apoapsis adjustment at periapsis. Needed when the target apoapsis is above
  // the insertion apoapsis, and also when the insertion apoapsis overshot the
  // target by more than the tolerance (then the burn is retrograde).
  // The threshold matches the accuracy the mission is judged on (about 2 % or
  // 10 km): chasing a smaller error costs more than it buys and, on a nearly
  // circular orbit, there is no well-defined periapsis to burn at.
  const apoMismatch = target.apogee - haIns;
  if (Math.abs(apoMismatch) > apsisPlanTolerance(target.apogee)) {
    const aT = (rIns + rA) / 2;
    const dv = Math.abs(visViva(rIns, aT) - visViva(rIns, aIns));
    burns.push({
      id: 'raise', kind: 'raiseApoapsis',
      atU: needPlane || target.fromParking ? 'node' : circularTarget ? 'asap' : target.argp,
      targetApoapsis: target.apogee, dvEstimate: dv, done: false,
    });
    vAtApo = visViva(rA, aT);
    rApo = rA;
  }
  // The periapsis is judged on the same accuracy the mission is judged on as
  // the apoapsis above. Chasing a 5 km shortfall costs a whole revolution —
  // the burn is flown at the apoapsis — for a correction the target tolerance
  // does not ask for, which is how a mission that inserted on target ended up
  // deploying its payload 45 minutes later than it had to.
  // TWO-SIDED (audit item B5): an insertion whose perigee overshot is as much a
  // miss as one that fell short, and `desiredVelocity` has always been able to
  // fly the correction — it is the same burn at the apoapsis with a retrograde
  // impulse. The one-sided test was why every GTO mission in the fleet could
  // come out with a perigee up to 95 km high and still be reported on target.
  // The planner's band is 80 % of the band the mission is judged on, so a
  // residual that matters is always corrected and one that does not is never
  // chased round another revolution.
  const peTol = 0.8 * perigeeTolerance(target);
  if (Math.abs(target.perigee - hIns) > peTol || needPlane) {
    const aF = (rApo + rP) / 2;
    const v2 = visViva(rApo, aF);
    const di = target.inclination - ascentInc;
    const dv = Math.sqrt(Math.max(0, vAtApo * vAtApo + v2 * v2 - 2 * vAtApo * v2 * Math.cos(di)));
    burns.push({
      id: 'shape', kind: 'shapeAtApoapsis', atU: 0,
      targetPeriapsis: target.perigee, targetInclination: target.inclination, dvEstimate: dv, done: false,
    });
  }
  // A trim that has to bring the apoapsis *down* is flown at the periapsis. If
  // the periapsis still has to be raised as well, raising it first is half a
  // revolution closer than waiting for the current, low periapsis to come round
  // again — so the shape burn goes first in that case.
  if (burns.length === 2 && apoMismatch < 0) burns.reverse();
  return burns;
}

/**
 * Re-plan the remaining burns from an orbit that was actually achieved. Called
 * after every cut-off so that a short, long or lofted ascent is corrected by
 * the following burns instead of flying a plan that was made before liftoff.
 */
export function replanBurns(target: ResolvedTarget, el: { periapsisAlt: number; apoapsisAlt: number; i: number }): BurnPlan[] {
  if (!isFinite(el.apoapsisAlt)) return [];
  // A plane error smaller than the accuracy the mission is judged on is not
  // worth a burn — and near the equator the closest reachable plane through the
  // current position may not even be the target inclination, so such a burn
  // would be a no-op that the re-planner then schedules again forever.
  return planBurns(target, el.i, el.periapsisAlt, Math.max(el.periapsisAlt, el.apoapsisAlt), PLANE_REPLAN_TOLERANCE);
}

/**
 * Whether anything at all can light an engine after the ascent cuts off: the
 * stage that flies the ascent restarts, a kick stage sits above it, or the
 * spacecraft carries its own propulsion.
 *
 * This is the plan-time counterpart of `Simulation.canReigniteAfterCutoff`, and
 * it decides the shape of the insertion orbit: a stack that cannot burn again
 * has to be aimed at the orbit the mission actually wants, because the orbit it
 * is in at cut-off is final. Soyuz-2.1a with an inert payload is exactly that
 * case — aiming it at a 200 km parking orbit leaves it sitting there with
 * kilometres per second of Blok I propellant and no way to spend it.
 */
export function canBurnAfterAscent(vehicle: VehicleSpec, satellite: SatelliteSpec, weakFinalStage: boolean): boolean {
  if (weakFinalStage) return true;
  const last = vehicle.stages[vehicle.stages.length - 1];
  if (last.restartable) return true;
  const p = satellite.propulsion;
  return !!p && p.propellantFraction > 0 && p.thrust > 0;
}

/**
 * The Earth's rotation credit to an ascent from latitude `lat` (rad) on the
 * inertial azimuth `azimuthInertial` (rad), m/s: the surface speed's component
 * along the launch direction. `planMission`'s own expression, exported for
 * the parametric sizing of roadmap D05 (src/design/sizing.ts).
 */
export function earthRotationCredit(lat: number, azimuthInertial: number): number {
  return OMEGA_EARTH * R_EARTH * Math.cos(lat) * Math.sin(azimuthInertial);
}

/**
 * Ideal delta-v an ascent straight into the orbit h × ha costs the stages
 * that fly it, m/s: the perigee speed of that orbit + typical ascent losses −
 * the Earth-rotation credit `vRot` (`earthRotationCredit`).
 *
 * The loss allowance is `ASCENT_LOSS_ALLOWANCE` (see its own doc comment for the
 * measurement, for the value, and for why the flat 1 450 m/s it replaces was
 * wrong — the number is deliberately not repeated here, because a figure
 * typed next to the constant it copies is a figure that will be left behind
 * when the constant moves).
 *
 * This is `planMission`'s own cost, the closure it has always used, exported
 * operation for operation and in the same order so that no plan moves by a
 * bit: roadmap D05 sizes a vehicle to it (src/design/sizing.ts), and the
 * planner's `ascentMargin` then measures the sized vehicle against the very
 * number it was sized to.
 */
export function ascentCost(h: number, ha: number, vRot: number): number {
  const rIns = R_EARTH + h;
  return visViva(rIns, (rIns + R_EARTH + ha) / 2) + ASCENT_LOSS_ALLOWANCE - vRot;
}

/**
 * `data`: the Earth data the plan's angle is read from (the table's UT1 and polar motion); `plan.gmst0` is the flight's
 * `earth.angle(0)`. On the page it is `TABLE_DATA` (`defaultEarthData()` there), in a flight the flight's own.
 */
export function planMission(cfg: MissionConfig, site: SiteExtra, _vehicle: VehicleSpec, data: EarthData = defaultEarthData()): MissionPlan {
  const judged = resolveTarget(cfg.orbit, site, cfg.launchTime);
  // C01: a flight whose guidance was set for another orbit than the one it was
  // left in (Vostok-1) is planned, aimed and cut off on that one; `judged` is
  // what it is held to (`ascentMargin` and the plan's `target`).
  const aim = cfg.orbit.aim ? resolveTarget({ ...cfg.orbit, ...cfg.orbit.aim }, site, cfg.launchTime) : undefined;
  const target: ResolvedTarget = { ...(aim ?? judged), ...(cfg.guidance.design?.parking ? { fromParking: true } : {}) };
  const { inc: reached } = ascentInclinationFor(target, site), planeDeg = cfg.guidance.design?.planeDeg;
  const ascentInclination = planeDeg !== undefined ? planeDeg * DEG : reached;
  const direction = launchDirection(site, reached, undefined, cfg.orbit.descending);
  const descending = direction.descending;
  const lat = padPlaneLatitude(site);
  const parkingOverride = cfg.guidance.parkingAltitude > 0 ? cfg.guidance.parkingAltitude : 0;
  const flightAzimuth = cfg.orbit.flightAzimuth ?? cfg.guidance.design?.azimuthDeg;
  const azimuthInertial = flightAzimuth !== undefined ? flightAzimuth * DEG
    : inertialLaunchAzimuth(lat, reached, descending) ?? Math.PI / 2;
  const jd0 = julianDate(cfg.launchTime);
  const earth = flightEarth(jd0, data);
  const gmst0 = earth.angle(0);
  const padLongitude = site.longitude * DEG + earth.angle(T_PLANE);
  const raanExpected = wrap2pi(raanFromLaunch(lat, padLongitude, reached, descending) + (cfg.guidance.design?.nodeShiftDeg ?? 0) * DEG);
  const plane = planeDeg !== undefined ? planeNormal(ascentInclination, raanFromLaunch(lat, padLongitude, ascentInclination, descending)) : undefined;
  // A final stage that cannot even hold altitude near orbital speed (Fregat, Briz-M,
  // Curie...) is treated as an orbital-manoeuvring stage: the strong stages insert
  // into an ellipse whose apogee is the target (capped) and the kick stage finishes.
  const last = _vehicle.stages[_vehicle.stages.length - 1];
  const satellite = missionSatellite(cfg);
  // No override means "fly the spacecraft that was selected", exactly as
  // `Simulation` and the auto-tuner already read it. Defaulting to zero here
  // made the plan — the weak-final-stage test, the ideal Δv of the strong
  // stages, and therefore the shape of the insertion orbit — describe a
  // launcher carrying nothing, for any caller that does not fill the field in
  // (the WebMCP tools and every direct `planMission` call; the setup panel
  // always sets it, which is why this never showed up in the app).
  const payload = cfg.payloadMassOverride ?? satellite.mass;
  const lastMass = last.dryMass + last.propellantMass + payload + 1500;
  const aLast = (last.engine.count * last.engine.thrustVac) / lastMass;
  const weakFinalStage = _vehicle.stages.length > 1 && aLast < 1.6;
  const restartable = canBurnAfterAscent(_vehicle, satellite, weakFinalStage);
  // Ideal delta-v of the stages that have to deliver the perigee speed of the
  // insertion orbit: everything except a final stage too weak to fly the ascent
  // (Fregat, Briz-M, Curie...), which is an orbital-manoeuvring stage instead.
  const strongSpec = weakFinalStage ? { ..._vehicle, stages: _vehicle.stages.slice(0, -1) } : _vehicle;
  const carried = weakFinalStage ? last.dryMass + last.propellantMass : 0;
  const dvStrong = new VehicleModel(strongSpec, payload + carried, cfg.boosterRecovery, undefined, cfg.recoveryPlan).deltaVRemaining();
  const vRot = earthRotationCredit(lat, azimuthInertial);
  // What an ascent straight into h × ha costs these stages (`ascentCost`, below).
  const ascentCostHere = (h: number, ha: number): number => ascentCost(h, ha, vRot);
  /**
   * Whether those stages can fly that ascent, with `ASCENT_MARGIN_REQUIRED` of
   * margin on top.
   *
   * Under-estimating the cost is not symmetric: aiming a stack at an ellipse it
   * cannot reach ends the flight suborbital, where the circular parking orbit
   * it could have reached would have been a mission.
   */
  const ascentReaches = (h: number, ha: number): boolean =>
    dvStrong - ascentCostHere(h, ha) >= ASCENT_MARGIN_REQUIRED;

  const parkingDesign = cfg.guidance.design?.parking === true && parkingOverride > 0;
  // The low orbit of `OWN_LOW_INSERTION` is for the vehicle's own stages, a last stage that can light again and no crew; a design has its height in it. Not for a first stage that flies
  // back to its pad: it lets go on a steeper path, from which the plan down to a low orbit asks for a nose further below the airflow, and a light second stage, coasting
  // in the last of the air before it lights, swung by 31° in six-DOF (3 t to 140 km, 3.6° straight at 285 km).
  const ownLow = fliesOwnStages(_vehicle) && restartable && !weakFinalStage && !satellite.crewed && !cfg.guidance.design && !(cfg.boosterRecovery && cfg.recoveryPlan?.core?.kind === 'landingZone');
  let insertionAltitude = target.suborbital ? Math.min(target.apogee, SUBORBITAL_CUTOFF_ALTITUDE) : cfg.guidance.design && parkingOverride > 0 ? parkingOverride : Math.max(parkingOverride, insertionAltitudeFor(target, ownLow ? { vehicle: vehicleDataId(_vehicle), payload } : undefined));
  // The ascent flies straight into the transfer ellipse whose apogee is the
  // target (capped): that is what most launchers do, it saves a restart, and —
  // more importantly for the guidance — it gives the closed loop and the
  // apoapsis guard a target apoapsis that is the one the mission actually
  // needs, instead of a 200 km ceiling that a weak upper stage cannot respect.
  //
  // It is only flown when the stages that have to reach the perigee speed of
  // that ellipse can actually do so. Aiming a stack at an ellipse it cannot
  // reach is strictly worse than aiming it at the circular parking orbit it
  // can: the ascent burns to depletion short of both and ends suborbital,
  // where the parking orbit would have been reached and the remaining burns
  // (or the spacecraft's own engine) would have raised it. Soyuz-2.1a with a
  // crew ship to the ISS is exactly that case.
  //
  // A CREWED launch is the exception: it is flown into a low circular parking
  // orbit, not a transfer ellipse, because the crew's abort options depend on
  // the orbit being one they can stay in. Soyuz MS inserts at 200 × 242 km above the surface and
  // the spacecraft raises itself to the station over the following orbits; the
  // launcher's own margin is not spent shaping a transfer. Without this the
  // corrected delta-v accounting (audit item B13, which lifts every
  // booster-equipped launcher by 5–19 %) flips the R-7 onto a 200 × 417 km
  // ellipse — more efficient on paper, and not a crewed profile.
  const crewed = satellite.crewed === true;
  // A light Angara-A5 / Briz-M that has to turn its plane by more than 5° parks round and turns at the node, as it did
  // while its Δv ran the throttled core dry (docs/VALIDATION.md, F20). From an ellipse whose apogee is away from the
  // node the Briz-M spends 700 m/s more on the way from Plesetsk to the station's plane, and ends a kilometre outside
  // the band. The other kick stages choose as they did: Proton-M would gain by this too, Electron to the equator would not.
  const parksRound = weakFinalStage && coreLevelBeside(_vehicle.stages[0]) < 1 && target.apogee <= DIRECT_APOAPSIS_CAP
    && Math.abs(target.inclination - ascentInclination) > 5 * DEG;
  const haCandidate = insertionApoapsisFor(target, insertionAltitude);
  let insertionApoapsis = insertionAltitude;
  if (!target.suborbital && !crewed && !parksRound && !cfg.guidance.design?.parking && haCandidate > insertionAltitude + 1e3 && ascentReaches(insertionAltitude, haCandidate)) {
    insertionApoapsis = haCandidate;
  }
  // a designed ascent's parking orbit rises from its cut-off to the target's perigee, where the next burn is made
  if (parkingDesign) insertionApoapsis = Math.min(target.perigee, DIRECT_APOAPSIS_CAP);
  // a designed ascent's single burn into the whole of a high ellipse
  if (!target.suborbital && cfg.guidance.design?.cutoffAnomalyDeg !== undefined) {
    insertionAltitude = target.perigee;
    insertionApoapsis = target.apogee;
  }
  // A suborbital target is cut off on its way up, at the height the ascent
  // flies to, climbing at the rate of the target ellipse there.
  const suborbitalAim: SuborbitalAim | undefined = target.suborbital ? { a: target.a, p: target.a * (1 - target.e * target.e) } : undefined;
  if (target.suborbital) insertionApoapsis = target.apogee;
  // Single-shot stack: nothing can light an engine after the ascent cuts off,
  // so a parking orbit is not a parking orbit — it is the final orbit. Aim the
  // ascent at the mission's own orbit instead, exactly as a real launcher
  // without a restartable upper stage does (direct insertion). The same
  // delta-v test as above decides: if the stack cannot reach the target
  // directly it is aimed at the parking orbit it can reach, which at least
  // leaves the payload in a stable orbit rather than in the sea.
  // Single-shot stack: nothing can light an engine after the ascent cuts off,
  // so a "parking orbit" is not a parking orbit — it is the final orbit. Both
  // the 200 km insertion altitude and the 2000 km apoapsis cap exist to hand a
  // restartable stage a sensible transfer; applied to a stack with no restart
  // they strand the payload. So the ascent is aimed at the mission's own orbit,
  // perigee AND apogee, exactly as a real single-burn direct insertion is
  // (Soyuz-2.1a, Long March 2D). The same ideal-delta-v test as above decides:
  // a stack that cannot reach the target directly is aimed at the parking orbit
  // it can reach, which at least leaves the payload in a stable orbit.
  if (!target.suborbital && !restartable && parkingOverride <= 0 && target.perigee <= DIRECT_INSERTION_CEILING) {
    const hFinal = target.perigee;
    const haFinal = Math.max(hFinal, target.apogee);
    if (ascentReaches(hFinal, haFinal)) {
      insertionAltitude = hFinal;
      insertionApoapsis = haFinal;
    }
  }
  // A Soyuz MS or Progress MS on Soyuz-2.1a is inserted at its own low orbit with the
  // cut-off near perigee, whatever it then does: the spacecraft's own burns
  // raise it from there, to the station (roadmap G07, whose rendezvous
  // profiles are timed from that orbit, docs/PHYSICS.md §9.2) or anywhere
  // higher. Every crewed flight since MS-16 was targeted at 200 ± 2 × 242 ± 5 km
  // above the surface (Roscosmos via russianspaceweb; `RENDEZVOUS_INSERTION`). It
  // used to be applied only with a rendezvous planned, and every other crewed
  // flight went to 200 km circular. A Progress MS, which has no crew, is put lower.
  const ship = satellite.crewed ? RENDEZVOUS_INSERTION : CARGO_INSERTION;
  const shipInsertion = cfg.rendezvous ? rendezvousAvailable(vehicleDataId(_vehicle), satellite, cfg.orbit)
    : soyuzShipInsertion(vehicleDataId(_vehicle), satellite, cfg.orbit) && target.perigee > ship.apogee;
  if (shipInsertion && parkingOverride <= 0 && ascentReaches(ship.perigee, ship.apogee)) {
    insertionAltitude = ship.perigee;
    insertionApoapsis = ship.apogee;
  }
  const vOrb = circularSpeed(R_EARTH + insertionAltitude);
  // A dogleg leaves on the corridor edge; the closed loop turns into the plane.
  // A flight azimuth the mission names (C01: the Saturn V's, 72.058°) is flown as it
  // was, over the ground as the site's speed turns it; the closed loop yaws into the plane.
  const flown = flightAzimuth !== undefined ? azimuthInertial : null;
  const vEq = OMEGA_EARTH * R_EARTH * Math.cos(lat);
  const azimuthRotating = flown !== null ? Math.atan2(vOrb * Math.sin(flown) - vEq, vOrb * Math.cos(flown))
    : direction.doglegDeg > 0 ? direction.azimuthRotating
    : rotatingLaunchAzimuth(lat, reached, vOrb, descending) ?? azimuthInertial;
  // A suborbital target is flown to its apogee and cut off there, when the
  // periapsis has risen to the target's (`AscentMonitor.checkAscent`): there
  // is no orbit to shape afterwards, so no burns, and what the ascent owes is
  // the target ellipse's own speed at that apogee.
  const burns = target.suborbital ? [] : planBurns(target, ascentInclination, insertionAltitude, insertionApoapsis);
  // a designed ascent's aim where the field moves the apogee: the orbit it ends on is the target's, so the burns are planned without it
  if (cfg.guidance.design?.apogeeAim !== undefined && insertionApoapsis === target.apogee) insertionApoapsis = cfg.guidance.design.apogeeAim;
  const insertionCost = target.suborbital
    ? visViva(R_EARTH + insertionAltitude, target.a) + ASCENT_LOSS_ALLOWANCE - vRot
    : ascentCostHere(insertionAltitude, insertionApoapsis);
  // What the kick stage is left holding, and whether it can hold it. The ascent
  // stages' shortfall against the orbit they are AIMED at is what a kick stage
  // has to make up; `kickStageSink` turns that into the altitude the stack
  // loses making it up, which is the term the Δv budget cannot see.
  const ascentMakeUp = Math.max(0, insertionCost - dvStrong);
  const kickStageAccel = weakFinalStage ? aLast : 0;
  const rIns = R_EARTH + insertionAltitude;
  const insertionSink = kickStageSink(
    ascentMakeUp,
    visViva(rIns, (rIns + R_EARTH + insertionApoapsis) / 2),
    kickStageAccel,
    MU_EARTH / (rIns * rIns),
  );
  return {
    target: judged, ...(aim ? { aim } : {}), ...(plane ? { plane } : {}),
    ascentInclination, descending, doglegDeg: direction.doglegDeg, azimuthInertial, azimuthRotating, insertionAltitude, insertionApoapsis, weakFinalStage, burns,
    launchTime: cfg.launchTime, jd0, gmst0, raanExpected,
    planeChangeDeg: Math.abs(target.inclination - ascentInclination) / DEG,
    // Both ends of the corridor, not just the declared minimum: the ascent
    // itself is unchanged (an inclination above the corridor is still flyable
    // geometrically, and the guidance flies it), but the plan now REPORTS that
    // the site may not launch on that heading, which is what the pre-flight
    // verdict reads.
    inclinationReachable: inclinationCorridor(site, target.inclination) === 'ok',
    dvEstimateBurns: burns.reduce((s, b) => s + b.dvEstimate, 0),
    // The same arithmetic as `ascentReaches`, evaluated against the MISSION's
    // own orbit rather than against whatever the planner ended up aiming at:
    // that is the question a capability claim asks.
    ascentMargin: dvStrong - (judged.suborbital ? insertionCost : ascentCostHere(judged.perigee, judged.apogee)),
    ascentMakeUp, kickStageAccel, insertionSink,
    ...(suborbitalAim ? { suborbitalAim } : {}),
  };
}

export interface LaunchWindow {
  time: Date;
  descending: boolean;
  raanTarget: number;
}

/**
 * Next launch windows (up to `count`) after `from` for which the ascent plane
 * matches the target RAAN. Returns an empty list when RAAN is unconstrained.
 * `nodeShiftDeg` is a designed ascent's own (`AscentDesign.nodeShiftDeg`).
 */
export function launchWindows(orbit: OrbitSpec, site: SiteExtra, from: Date, count = 4, data: EarthData = defaultEarthData(), nodeShiftDeg = 0): LaunchWindow[] {
  const lat = padPlaneLatitude(site);
  const lon = site.longitude * DEG;
  const t0 = resolveTarget(orbit, site, from);
  if (t0.raan === null) return [];
  const { inc } = ascentInclinationFor(t0, site);
  const descending = launchDirection(site, inc).descending;
  const out: LaunchWindow[] = [];
  // Δλ between ascending node and site along the orbit is fixed for given lat/inc.
  // Δλ is the offset between the site's inertial longitude and the node of the
  // orbit it reaches from there, so it is built from the unshifted longitude;
  // `T_PLANE` then enters exactly once, as the head start the liftoff needs.
  // The angle is the flight's (`earth.angle`, UT1 from the table), counted from `from`.
  const earth = flightEarth(julianDate(from), data);
  const angle0 = earth.angle(0);
  const dlam = wrapPi(lon + angle0 - raanFromLaunch(lat, lon + angle0, inc, descending) - nodeShiftDeg * DEG);
  let t = new Date(from.getTime());
  for (let k = 0; k < count; k++) {
    // iterate twice because the target RAAN itself drifts slowly with time
    let cand = t;
    for (let it = 0; it < 3; it++) {
      const tgt = resolveTarget(orbit, site, cand);
      const raanT = tgt.raan ?? 0;
      const lonINeeded = raanT + dlam;
      const g = earth.angle((t.getTime() - from.getTime()) / 1000) + lon;
      const dtheta = wrap2pi(lonINeeded - g);
      // liftoff is T_PLANE before the moment the site has to be under the plane
      let dt = dtheta / OMEGA_EARTH - T_PLANE;
      if (dt < 60) dt += SIDEREAL_DAY;
      cand = new Date(t.getTime() + dt * 1000);
    }
    out.push({ time: cand, descending, raanTarget: resolveTarget(orbit, site, cand).raan ?? 0 });
    t = new Date(cand.getTime() + 120 * 1000);
  }
  return out;
}

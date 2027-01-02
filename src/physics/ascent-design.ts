/**
 * An ascent designed for its mission (plan S20-LV, LV-3a): the search a planner's tools make, for a flight nobody has flown.
 *
 * A vehicle's own guidance gives every payload and every orbit one pitch-over. Here the flight itself is flown headlessly
 * over a set of pitch-overs, each followed by a gravity turn into thin air and then by the app's explicit guidance (PEG,
 * src/physics/explicit-guidance.ts), and the one that leaves the most mass in the target's orbit is kept. The physics is
 * the flight's own; what a designed flight does differently is in `AscentDesign`.
 *
 * The search flies the point mass, without the mission's faults, dispersions or navigation errors: it is the nominal
 * flight that is designed, and guidance steers from whatever happens to it. The best few are flown to the mission's end,
 * and a six-DOF mission's choice must also reach orbit in six-DOF. Nothing calls the search unless asked.
 */
import type { AscentDesign, DynamicsConfig, GuidanceParams, MissionConfig } from '../types';
import { BOOST_MAX_ACCEL, RECOVERY_LEFT, BOOST_PATH, boostPathBySpare, boostThrottleFor, CORE_LEFT, ELLIPSE_IN_ONE_BURN, LOW_INSERTION, NOSE_UP, ONE_BURN_FIRST, ONE_BURN_HEAVIEST, ONE_BURN_INCLINATION, ONE_BURN_NOT_WITH, ONE_BURN_RESERVE, parkingCutoff, PAYLOAD_PRACTICE, payloadPractice, STORED_TURN, TRANSFER_PARKING, TURNS_IN, TWO_BURN_INSERTION, upperThrottleFor } from '../data/insertion-practice';
import { publishedAzimuth } from '../data/launch-azimuths';
import { missionSatellite } from '../data/satellites';
import { siteById } from '../data/sites';
import { missionVehicle, vehicleDataId } from '../data/vehicles';
import { DEG, G0, MU_EARTH, R_EARTH, SIDEREAL_DAY } from './constants';
import { flyToTarget } from './autotune';
import { DEFAULT_GUIDANCE, guidanceForVehicle } from './defaults';
import { throttleAt } from './guidance';
import type { OrbitalElements } from './orbital';
import { ascentCost, LONGEST_MISSION, turnedPlane, type MissionPlan } from './mission';
import { padPlaneLatitude } from './flight-earth';
import { Simulation } from './simulation';
import { dot } from './vec3';

/** The dynamic pressure at which a designed gravity turn ends, Pa: thin enough for the nose to leave the airflow. */
export const DESIGN_HANDOVER_Q = 500;
/** Pitch-overs tried first, deg from the vertical. */
export const DESIGN_KICKS = [1.5, 2.5, 4, 6.5, 9, 11, 14, 18, 24] as const;
/** Tried only where none of those can be kept: a small rocket near its rated payload. Wider ones gain others nothing and last into the thick of the air. */
const DESIGN_WIDE_KICKS = [32, 42] as const;
/** The widest a mission may ask for, deg: the setup's own limit. */
const DESIGN_MAX_KICK = 45;
/** Coasts tried before a weak last stage that follows a solid one, s. */
export const DESIGN_COASTS = [3, 60, 110] as const;
/** Coasts tried before a single burn into the whole of a high ellipse, s, the shortest that reaches it taken; and where past its perigee the burn ends, deg. */
const ELLIPSE_COASTS = [60, 110, 160, 210] as const;
const ELLIPSE_ANOMALIES = [5, 10, 15, 20, 25] as const;
/** How near the published height the pitch-over found takes the vehicle, m, and the flights at most to find it. */
const BOOST_PATH_TOLERANCE = 100;
const BOOST_PATH_TRIES = 12;
/** The fastest the nose turns, deg/s: a wider pitch-over takes longer, and the gravity turn after it is not held back. */
const DESIGN_TURN_RATE = 1;
/** The same where published flights show it: PSLV-C39 and C57 have 626 m/s (inertial) at T+25 s and 2.7 km, which 1 deg/s does not reach. */
const VEHICLE_TURN_RATE: Readonly<Record<string, number>> = { pslvxl: 2 };
/** PEG's guidance cycle in the search and in the flight it finds, s: a long one flies four times as fast. */
const DESIGN_CYCLE_S = 4;
/** The cycle a finalist is flown again with when its insertion was a little too coarse for the mission, s. */
const FINE_CYCLE_S = 1;
/** A burn may go straight to a target no higher than this, m; past it the flight goes into a transfer. */
const DIRECT_CEILING = 2000e3;
/** The farthest an apsis of a direct insertion may end from the orbit it was aimed at, m. */
const DIRECT_TOLERANCE = 60e3;
/** The same for the six-DOF flight of a pitch-over the point mass has found: its nose follows late, and the burns after pay for it. */
const DIRECT_TOLERANCE_RIGID = 150e3;
/** The same for the apogee of a high ellipse, a share of its height. */
const HIGH_APOGEE_TOLERANCE = 0.02;
/** Candidates flown to the mission's end, the most mass first. */
const FINALISTS = 4;
/** A flight keeps to a load it passes by no more than this: the load relief holds the dynamic pressure at the placard, a little over it. */
const Q_MARGIN = 1.02;
/** How near, as a share of the height, the six-DOF flight must be to the designed path where the gravity turn ends. */
const PATH_TOLERANCE = 0.02;
/**
 * What a flight must still have when its orbit is paid for, m/s, for a published remainder (`CORE_LEFT`) to stay in its first stage: three of the standard
 * deviations it has over dispersed flights (about 35 m/s on Electron, on whose masses of 2026-12-28 a flight with 37 m/s to spare ran dry on three of seven tries).
 * What the stage that cut off has left counts too: it pays for that stage's own shortfall, and is dropped before the burns after it.
 */
const REMAINDER_RESERVE = 100;
/** The same for an ascent that turns into its plane (`TURNS_IN`): with the 53 to 68 m/s that three of four such missions of Electron spread by, 109 m/s to spare lost one flight in twelve. */
const TURNED_RESERVE = 150;
/** Whether a flight with a published remainder has enough left for it, m/s, and, on a vehicle with a kick stage, came to its orbit without that stage's engine (`CORE_LEFT`). */
const affords = (c: Pick<DesignCandidate, 'spare' | 'reserve' | 'turned'>, kickStage?: boolean): boolean => (c.spare ?? 0) >= (c.turned ? TURNED_RESERVE : REMAINDER_RESERVE) && (!kickStage || c.reserve === 1);
/**
 * The low insertions tried where a vehicle's kick stage (`CORE_LEFT`) cannot pay for the burns from the plan's own, the lowest first: `altitude`, m, and the height, m, its
 * first stage then passes at `BOOST_PATH`'s time: the lowest from which the second stage climbs there without lifting the nose by more than a degree or so at the staging
 * (by 5 to 13 deg from the path to the plan's own, on Electron with 120 to 210 kg to 1200 to 2000 km). Each km higher takes some 15 m/s from what it has to spare.
 */
const KICK_STAGE_LOW = [{ altitude: 300e3, path: 64e3 }, { altitude: 350e3, path: 68e3 }, { altitude: 400e3, path: 70.5e3 }] as const;
/** An upper stage that cannot hold its height at this acceleration, m/s², gains from coasting up first. */
const WEAK_STAGE = 4.8;

/** The low orbit `ascentSpare` is counted from, m. */
const SPARE_LOW = 200e3;
/**
 * What the stages that fly the ascent have to spare, m/s, where they end on an ellipse from `SPARE_LOW`, or the target's perigee where that is lower, up to the target's apogee, as
 * the plan counts it. Its own `ascentMargin` is against the target orbit itself, whose speed falls with its height: 120 kg to 2 000 km on Electron would have 2 200 m/s to spare so, and has 890.
 */
export const ascentSpare = ({ ascentMargin, target }: Pick<MissionPlan, 'ascentMargin' | 'target'>): number =>
  ascentMargin + ascentCost(target.perigee, target.apogee, 0) - ascentCost(Math.min(target.perigee, SPARE_LOW), target.apogee, 0);

/** What a mission that names no dynamics flies. */
const POINT_MASS = { model: 'pointMass', wind: 'calm', seed: 0 } as const;

export interface DesignCandidate {
  kickAngle: number;
  direct: boolean;
  coastS?: number;
  /** a single burn into the whole of a high ellipse: how far past its perigee it ends, deg */
  cutoffAnomalyDeg?: number;
  /** the height of the low insertion, m, when not the plan's own */
  lowAltitude?: number;
  /** the last stage's throttle, a share of its full thrust */
  throttle?: number;
  /** the mission time that throttle is held from, s, at full thrust before it */
  throttleFrom?: number;
  /** its pitch-over is the one that takes it along the vehicle's published path (`BOOST_PATH`) */
  published?: boolean;
  /** what a flight has to spare, m/s, whose throttle programme its first stage flies, when not its own (`LOW_INSERTION`'s `higher`) */
  boostAs?: number;
  /** the apogee its burn is aimed at, m, when not the target's (`AscentDesign.apogeeAim`) */
  apogeeAim?: number;
  /** PEG's cycle, s, when not the search's own */
  cycleS?: number;
  /** the orbit its ascent ended on, m */
  perigee: number;
  apogee: number;
  maxQ: number;
  /** the mass left once the burns still owed to the target are paid, kg; for a transfer, the mass on it */
  mass: number;
  /** the propellant its last stage had left at the cut-off, a share of its load */
  reserve: number;
  /** the Δv its stages had left at the cut-off beyond the burns still owed, m/s: with what stays in the stage that cut off, and with nothing owed to a target above `DIRECT_CEILING` */
  spare?: number;
  /** it turned on the way up toward a plane below its pad's (`TURNS_IN`) */
  turned?: true;
  /** 'ok', or why it cannot be kept */
  reason: 'ok' | 'failed' | 'noOrbit' | 'maxQ' | 'offTarget';
  /** set on a finalist: whether the mission it starts ends on its target */
  onTarget?: boolean;
  /** set with `onTarget` where the apogee alone misses: by how much the mission's orbit rises above it, m */
  apogeeOff?: number;
  /** set on a finalist that ends there only by a correction after its cut-off, or, on a vehicle with a kick stage (`CORE_LEFT`), with the engine that flew last run dry: any other ascent goes before it */
  lastResort?: boolean;
  /** set with `onTarget` where a published azimuth moves it: how far the mission's node ends from the one its launch time was to give, deg */
  nodeShiftDeg?: number;
}
type DesignChoice = Pick<DesignCandidate, 'kickAngle' | 'direct' | 'coastS' | 'cutoffAnomalyDeg' | 'lowAltitude' | 'throttle' | 'throttleFrom' | 'published' | 'boostAs' | 'apogeeAim' | 'cycleS'>;
const choiceOf = ({ kickAngle, direct, coastS, cutoffAnomalyDeg, lowAltitude, throttle, throttleFrom, published, boostAs, apogeeAim, cycleS }: DesignChoice): DesignChoice => ({ kickAngle, direct,
  ...(coastS !== undefined ? { coastS } : {}), ...(cutoffAnomalyDeg !== undefined ? { cutoffAnomalyDeg } : {}), ...(lowAltitude !== undefined ? { lowAltitude } : {}),
  ...(throttle !== undefined ? { throttle } : {}), ...(throttleFrom !== undefined ? { throttleFrom } : {}), ...(published ? { published } : {}), ...(boostAs !== undefined ? { boostAs } : {}), ...(apogeeAim !== undefined ? { apogeeAim } : {}), ...(cycleS !== undefined ? { cycleS } : {}) });
/** Why a mission has no design: it comes back down, it flies a profile its documents give, nothing was found, or what was found misses a target the vehicle's own guidance reaches. */
export type NotDesigned = 'suborbital' | 'published' | 'noCandidate' | 'ownReaches';
export interface DesignOutcome {
  /** the mission to fly, `guidance.design` set; null with `reason` when none was found */
  config: MissionConfig | null;
  best: DesignCandidate | null;
  reason?: NotDesigned;
  candidates: DesignCandidate[];
}

/** A pitch-over by `kickAngle` within `DESIGN_TURN_RATE`: a wide one takes longer than `base`'s. */
export function designedPitchOver(base: GuidanceParams, kickAngle: number, vehicleId?: string): Pick<GuidanceParams, 'kickAngle' | 'kickDuration' | 'maxTurnRate'> {
  const rate = VEHICLE_TURN_RATE[vehicleId ?? ''] ?? DESIGN_TURN_RATE;
  return { kickAngle, kickDuration: Math.max(base.kickDuration, kickAngle / rate), maxTurnRate: rate };
}

type Apsides = Pick<OrbitalElements, 'periapsisAlt' | 'apoapsisAlt'>;

/** The Δv from one orbit to another in its plane, by the cheapest of its two-burn transfers from apsis to apsis, m/s. */
export function owedTo(from: Apsides, to: Apsides): number {
  const speed = (r: number, opposite: number) => Math.sqrt(MU_EARTH * (2 / r - 2 / (r + opposite)));
  const now = [R_EARTH + from.periapsisAlt, R_EARTH + from.apoapsisAlt], then = [R_EARTH + to.periapsisAlt, R_EARTH + to.apoapsisAlt];
  let least = Infinity;
  // the first burn, at one of the present apsides, puts the opposite one where one of the target's is; the second, there, sets the other
  for (const i of [0, 1]) for (const j of [0, 1]) {
    const first = Math.abs(speed(now[i], then[j]) - speed(now[i], now[1 - i]));
    const second = Math.abs(speed(then[j], then[1 - j]) - speed(then[j], now[i]));
    least = Math.min(least, first + second);
  }
  return least;
}

/** Whether an ascent ended close to the insertion it was aimed at, each apsis within the tolerance. */
export function nearInsertion(ended: Apsides, aimed: Apsides, rigid: boolean): boolean {
  const tolerance = rigid ? DIRECT_TOLERANCE_RIGID : DIRECT_TOLERANCE;
  // a parking orbit may be aimed at from its apogee
  if (aimed.apoapsisAlt < aimed.periapsisAlt) aimed = { periapsisAlt: aimed.apoapsisAlt, apoapsisAlt: aimed.periapsisAlt };
  return Math.abs(ended.periapsisAlt - aimed.periapsisAlt) <= tolerance
    && Math.abs(ended.apoapsisAlt - aimed.apoapsisAlt) <= Math.max(tolerance, HIGH_APOGEE_TOLERANCE * aimed.apoapsisAlt);
}

/** The speed between two points of `AscentDesign.turnPitch`, m/s. */
const TURN_POINTS_EVERY = 80;

/** The gravity turn a mission's first stage flies: its pitch against its speed (`AscentDesign.turnPitch`). */
function turnOf(cfg: MissionConfig): [number, number][] {
  const sim = new Simulation(cfg, { headless: true, equations: false, stackOnly: true }), points: [number, number][] = [];
  const add = ([speed, pitch]: readonly [number, number]): void => { points.push([Math.round(speed), Math.round(pitch * 100) / 100]); };
  let last: readonly [number, number] | undefined;
  for (let n = stepBudget(cfg, 600); n > 0 && !sim.done && sim.state.status !== 'failed' && !sim.events.some((e) => e.key === 'evt.meco'); n--) {
    sim.step(sim.suggestedDt());
    const now = sim.guidance.turn;
    if (!now || now === last) continue;
    if (!points.length || now[0] >= points[points.length - 1][0] + TURN_POINTS_EVERY) add(now);
    last = now;
  }
  if (last && last[0] > points[points.length - 1][0] + 1) add(last);
  return points;
}

/** Steps of a flight of `maxTime` seconds at most. */
const stepBudget = (cfg: MissionConfig, maxTime: number): number => cfg.dynamics?.model === 'sixDof' ? Math.ceil((maxTime + 10) / 0.01) + 1000 : 200000;

/** The height at `time`, or, without one, the time and the height at which the gravity turn ends; null when the flight does not come that far. */
function onPath(cfg: MissionConfig, time?: number): { t: number; altitude: number } | null {
  const sim = new Simulation(cfg, { headless: true, equations: false, stackOnly: true });
  const ends = (): boolean => time !== undefined ? sim.state.t >= time : sim.state.t > 60 && sim.state.altitude > 25e3 && sim.state.q < DESIGN_HANDOVER_Q;
  for (let n = stepBudget(cfg, time ?? 600); n > 0 && !sim.done && sim.state.status !== 'failed'; n--) {
    const { t, altitude } = sim.state;
    if (ends()) return { t, altitude };
    if (time === undefined) sim.step(sim.suggestedDt());
    else sim.step(Math.min(sim.suggestedDt(), Math.max(1e-6, time - t)));
  }
  return null;
}

/** One ascent, flown; `near` when it ended close to the insertion it was aimed at. Its dynamic pressure is judged by the caller. */
function flyCandidate(cfg: MissionConfig, target: Apsides | undefined, maxTime: number): { result: Omit<DesignCandidate, keyof DesignChoice>; near: boolean } {
  const sim = new Simulation(cfg, { headless: true, equations: false, stackOnly: true });
  const budget = stepBudget(cfg, maxTime), rigid = cfg.dynamics?.model === 'sixDof';
  let over = false;
  const inserted = () => sim.events.some((e) => e.key === 'evt.parkingOrbit');
  // the stack's mass, the satellite still on it: some leave it at the cut-off
  const last = sim.vehicle.stages[sim.vehicle.lastLauncherIndex];
  let mass = sim.vehicle.totalMass();
  const step = () => {
    sim.step(sim.suggestedDt());
    if (sim.vehicle.payloadAttached) mass = sim.vehicle.totalMass();
  };
  for (let n = 0; n < budget && sim.state.t < maxTime && !sim.done && sim.state.status !== 'failed' && !inserted(); n++) {
    // on its way back into the air: no orbit will come of it
    if (sim.state.t > 70 && sim.state.altitude < 8e3) break;
    // turned over by the air after a cut-off (six-DOF): an ascent of Electron's that is held back (#377), searched in a wind from behind, reached its orbit all the same; no mission of this version is known to need this (VALIDATION §10)
    if (rigid && sim.state.t > 70 && dot(sim.state.dir, sim.state.v) < 0) { over = true; break; }
    step();
  }
  // the cut-off was timed on the orbit the tail-off leaves
  for (let n = 0; n < 1000 && sim.state.status !== 'failed' && sim.vehicle.inTransient(sim.state.t); n++) step();
  const el = sim.state.elements, orbit = el.e < 1 && el.periapsisAlt > 100e3;
  const isp = sim.vehicle.active?.spec.engine.ispVac ?? 330;
  // an ascent that turns toward a plane below its pad's (`TURNS_IN`) leaves the rest of that turn as well
  const turned = cfg.guidance.design?.planeDeg !== undefined;
  const turn = target && turned ? 2 * Math.sin(Math.abs(el.i - sim.plan.target.inclination) / 2) * Math.sqrt(MU_EARTH / (R_EARTH + (target.periapsisAlt + target.apoapsisAlt) / 2)) : 0;
  const owed = target && orbit ? owedTo(el, target) + turn : 0;
  const base = { perigee: el.periapsisAlt, apogee: el.apoapsisAlt, maxQ: sim.state.maxQ.value, ...(orbit ? { spare: sim.vehicle.deltaVRemaining() - owed } : {}), reserve: last.propellant / last.spec.propellantMass, mass: mass * Math.exp(-owed / (G0 * isp)), ...(turned ? { turned } : {}) };
  const near = (target === undefined && !cfg.guidance.design?.parking && cfg.guidance.design?.cutoffAnomalyDeg === undefined)
    || nearInsertion(el, { periapsisAlt: sim.plan.insertionAltitude, apoapsisAlt: sim.plan.insertionApoapsis }, rigid && cfg.guidance.design?.throttle === undefined);
  const reason = over || sim.state.status === 'failed' ? 'failed' : !inserted() || !orbit ? 'noOrbit' : cfg.guidance.design?.direct && !near ? 'offTarget' : 'ok';
  return { result: { ...base, reason }, near };
}

/**
 * Design `cfg`'s ascent. The insertion is the target's own perigee, or the plan's low one for the vehicles in
 * `TWO_BURN_INSERTION`, when some pitch-over reaches it and the mission then ends on its target, else the other of the
 * two; among those, the most mass left wins. Where no finalist ends on the
 * target, the best is kept with `onTarget` false, unless the vehicle's own guidance does (`ownReaches`). `cfg.guidance` is not read: a
 * design starts from the vehicle's own.
 */
export function designAscent(cfg: MissionConfig, onProgress?: (done: number) => void, maxTime = 2400): DesignOutcome {
  const left = CORE_LEFT[vehicleDataId(missionVehicle(cfg))], shares = left ? [left.share, ...(left.less ?? [])] : [undefined];
  const passed: (number | undefined)[] = [];
  let flown = 0, outcome: DesignOutcome, kept: DesignOutcome | undefined;
  const count = onProgress && ((): void => onProgress(++flown));
  // an ascent of last resort comes after every other
  const better = (o: DesignOutcome, than: DesignOutcome): boolean => !o.best?.lastResort === !than.best?.lastResort
    ? (o.best?.spare ?? -Infinity) > (than.best?.spare ?? -Infinity) : !o.best?.lastResort;
  // a six-DOF's choice is not marked itself: the point mass's is
  const arrives = (o: DesignOutcome): boolean => o.best?.onTarget ?? o.candidates.some((c) => c.onTarget);
  // the first of the published remainders with which the mission ends on its target with something to spare
  do {
    const share = shares.shift();
    outcome = designWith(cfg, count, maxTime, share, shares.length > 0);
    if (!arrives(outcome)) continue;
    if (!outcome.config && shares.length) passed.push(share);
    if (outcome.config && (!kept || better(outcome, kept))) kept = outcome;
  } while (shares.length && !(kept && !kept.best!.lastResort && affords(kept.best!, left?.kickStage)) && outcome.reason !== 'suborbital' && outcome.reason !== 'published');
  // a remainder passed over, for too little to spare or for a turn that would not be stored, is better than no ascent, or one that misses: the smallest such first
  while (!kept && passed.length) {
    const again = designWith(cfg, count, maxTime, passed.pop(), false);
    if (again.config && arrives(again)) kept = again;
  }
  return kept ?? outcome;
}

/**
 * The same with `coreLeft` of the first stage's load left at its cut-off; `more` when a smaller remainder can still be tried. A vehicle in `STORED_TURN` is
 * designed in still air, and its turn is then flown in the mission's wind (which only the six-DOF feels): `inWind` searches in that wind itself, as every other
 * vehicle does, where that fails. No mission is known that needs it.
 */
function designWith(cfg: MissionConfig, onFlight: (() => void) | undefined, maxTime: number, coreLeft: number | undefined, more: boolean, inWind = false): DesignOutcome {
  const vehicle = missionVehicle(cfg), satellite = missionSatellite(cfg), stores = STORED_TURN.includes(vehicleDataId(vehicle));
  const kickStage = CORE_LEFT[vehicleDataId(vehicle)]?.kickStage;
  const { navigation, controlFaults, dispersion, ...asked } = cfg.dynamics ?? POINT_MASS as DynamicsConfig;
  const flown: DynamicsConfig = stores && !inWind && asked.model === 'sixDof' ? { ...asked, wind: 'calm' } : asked;
  const own = guidanceForVehicle(vehicle, undefined, flown.model, cfg.payloadMassOverride ?? satellite.mass);
  const nominal: MissionConfig = { ...cfg, failure: { ...cfg.failure, mode: 'none' }, dynamics: { model: 'pointMass', wind: flown.wind, seed: flown.seed } };
  const probe = new Simulation({ ...nominal, guidance: own, guidanceResolved: true }, { headless: true, equations: false });
  const { target, weakFinalStage } = probe.plan;
  if (target.suborbital) return { config: null, best: null, reason: 'suborbital', candidates: [] };
  // A stored programme is the vehicle's documents'; a station's ship is put into the orbit its operator publishes.
  if (probe.cfg.guidance.pitchProgram || cfg.rendezvous || (satellite.crewed && !PAYLOAD_PRACTICE[vehicleDataId(vehicle)]?.[satellite.kind]) || cfg.orbit.backupCutoff || cfg.orbit.aim) {
    return { config: null, best: null, reason: 'published', candidates: [] };
  }
  const reachable: Apsides | undefined = target.apogee <= DIRECT_CEILING ? { periapsisAlt: target.perigee, apoapsisAlt: target.apogee } : undefined;
  const parking = !reachable && vehicleDataId(vehicle) in TRANSFER_PARKING;
  // A target's plane nearer the equator than the pad: the ascent turns into it, or as far toward it as the vehicle's flights have gone.
  const site = siteById(cfg.siteId), pad = Math.abs(padPlaneLatitude(site)) / DEG, below = TURNS_IN[vehicleDataId(vehicle)];
  const planeDeg = turnedPlane(vehicle, site, cfg.orbit, probe.plan);
  const azimuthDeg = cfg.orbit.flightAzimuth !== undefined ? undefined : planeDeg !== undefined ? 90 + Math.sign(site.latitude) * Math.round(below.headingPerDeg * Math.max(0, pad - planeDeg) * 10) / 10
    : publishedAzimuth(cfg.siteId, vehicleDataId(vehicle), target.inclination / DEG);
  const stages = vehicle.stages, last = stages[stages.length - 1], before = stages[stages.length - 2];
  const lastAccel = last.engine.count * last.engine.thrustVac / (last.dryMass + last.propellantMass + probe.payloadMass);
  const coasts: (number | undefined)[] = before?.engine.solid && !last.engine.solid && lastAccel < WEAK_STAGE && !weakFinalStage ? [...DESIGN_COASTS] : [undefined];

  const core = cfg.boosterRecovery ? cfg.recoveryPlan?.core?.kind : undefined, returns = core === 'landingZone';
  const id = vehicleDataId(vehicle), practice = payloadPractice(id, satellite.kind, returns), boostMaxAccel = practice?.maxAccel ?? BOOST_MAX_ACCEL[id]?.accel, rise = NOSE_UP[id];
  // what the ascent has to spare once its turn is paid for
  const spare = ascentSpare(probe.plan) - (planeDeg !== undefined ? below.cost * Math.max(0, pad - planeDeg) ** 2 : 0);
  const upperThrottle = practice?.upper ?? upperThrottleFor(id, probe.payloadMass);
  const recoveryLeft = core === 'droneShip' ? practice?.shipLeft ?? RECOVERY_LEFT[id]?.ship : returns ? practice?.returnLeft : undefined;
  const guidanceFor = ({ kickAngle, direct, coastS, cutoffAnomalyDeg, lowAltitude, throttle, throttleFrom, boostAs, apogeeAim }: DesignChoice): GuidanceParams => {
    const boostThrottle = practice?.throttle ?? boostThrottleFor(id, { kg: probe.payloadMass, returns, spare: boostAs ?? spare, inclination: target.inclination / DEG });
    const design: AscentDesign = { handoverQ: DESIGN_HANDOVER_Q, ...(direct ? { direct } : {}), ...(parking ? { parking } : {}), ...(throttle !== undefined ? { throttle } : {}), ...(throttleFrom !== undefined ? { throttleFrom } : {}),
      ...(coastS !== undefined ? { coastS } : {}), ...(cutoffAnomalyDeg !== undefined ? { cutoffAnomalyDeg } : {}), ...(coreLeft !== undefined ? { coreLeft } : {}),
      ...(boostThrottle ? { boostThrottle } : {}), ...(upperThrottle ? { upperThrottle } : {}), ...(boostMaxAccel !== undefined ? { boostMaxAccel } : {}), ...(recoveryLeft !== undefined ? { recoveryLeft } : {}), ...(rise ? { noseUp: { ...rise } } : stores ? { noseDown: true } : {}),
      ...(apogeeAim !== undefined ? { apogeeAim } : {}), ...(azimuthDeg !== undefined ? { azimuthDeg } : {}), ...(planeDeg !== undefined ? { planeDeg } : {}) };
    const insertion = !direct ? lowAltitude : parking ? lowAltitude ?? parkingCutoff(id, target.perigee) : target.perigee;
    // the vehicle's own duration is its own kick's
    return { ...own, ...designedPitchOver(DEFAULT_GUIDANCE, kickAngle, id),
      ...(insertion !== undefined ? { parkingAltitude: insertion } : {}), design };
  };
  const steered = (base: MissionConfig, dynamics: DynamicsConfig, c: DesignChoice): MissionConfig => ({
    ...base, guidance: guidanceFor(c), guidanceResolved: true,
    dynamics: { ...dynamics, explicitGuidance: { law: 'peg', cycleS: c.cycleS ?? DESIGN_CYCLE_S } } });
  const candidates: DesignCandidate[] = [];
  // Most placards are estimates. One that even the gentlest way to this insertion passes cannot be the vehicle's own: that way's is taken.
  const gentlest = { direct: Infinity, low: Infinity };
  const judge = (c: DesignCandidate): void => {
    // the published path is the vehicle's own, whatever an estimated placard says of it
    if (c.published || (c.reason !== 'ok' && c.reason !== 'maxQ')) return;
    c.reason = c.maxQ <= Math.max(vehicle.maxQ, gentlest[c.direct ? 'direct' : 'low']) * Q_MARGIN ? 'ok' : 'maxQ';
  };
  const fly = (tried: DesignChoice, base = nominal, dynamics = nominal.dynamics!): { c: DesignCandidate; near: boolean } => {
    const { result, near } = flyCandidate(steered(base, dynamics, tried), reachable, maxTime);
    const c: DesignCandidate = { ...tried, ...result };
    judge(c);
    candidates.push(c);
    const kind = c.direct ? 'direct' : 'low';
    // a gentler flight sets the measure anew for those before it too; one that missed its insertion sets none
    if (base === nominal && near && (c.reason === 'ok' || c.reason === 'maxQ') && c.maxQ < gentlest[kind]) {
      gentlest[kind] = c.maxQ;
      for (const other of candidates) if (other.direct === c.direct) judge(other);
    }
    onFlight?.();
    return { c, near };
  };
  // Where the vehicle's published flights leave the atmosphere on one path (on Electron a higher one with more on board), the pitch-over is the one that takes this payload along it.
  const boost = BOOST_PATH[id], bySpare = boostPathBySpare(id, target.inclination / DEG);
  const leaves = (returns ? practice?.returnAltitude ?? boost?.returnAltitude : practice?.altitude) ?? (reachable ? undefined : boost?.transferAltitude) ?? (bySpare ? throttleAt(bySpare, spare) : boost?.altitude);
  const alongBoostPath = (choice: Omit<DesignChoice, 'kickAngle'>, path = leaves): number | undefined => {
    if (!boost || path === undefined) return undefined;
    const over = (kickAngle: number): number => (onPath(steered(nominal, nominal.dynamics!, { ...choice, kickAngle }), boost.t)?.altitude ?? 0) - path;
    let low = 0.5, high = DESIGN_MAX_KICK, above = over(low), below = over(high);
    if (above < 0 || below > 0) return undefined;
    let kick = low;
    // the height falls as the pitch-over widens: false position, kept off the ends
    for (let n = 0; n < BOOST_PATH_TRIES && high - low > 0.02; n++) {
      kick = low + (high - low) * Math.min(0.9, Math.max(0.1, above / (above - below)));
      const height = over(kick);
      if (Math.abs(height) < BOOST_PATH_TOLERANCE) break;
      if (height > 0) { low = kick; above = height; } else { high = kick; below = height; }
    }
    return Math.round(kick * 100) / 100;
  };
  type More = Pick<DesignChoice, 'coastS' | 'cutoffAnomalyDeg' | 'lowAltitude' | 'throttle' | 'throttleFrom' | 'boostAs' | 'apogeeAim'>;
  /** One ascent along that path; true when it can be kept. */
  const flyBoostPath = (direct: boolean, more: More = {}, path?: number): boolean => {
    const kickAngle = alongBoostPath({ direct, ...more }, path);
    if (kickAngle === undefined) return false;
    const { c, near } = fly({ kickAngle, direct, ...more, published: true });
    // a height asked for has to be met; the plan's own low orbit is only a stop on the way
    if (!near && more.lowAltitude !== undefined && c.reason === 'ok') c.reason = 'offTarget';
    return c.reason === 'ok';
  };
  const search = (direct: boolean, more: More = {}): void => {
    const seen = new Map<number, DesignCandidate>();
    const best = (): DesignCandidate | undefined => [...seen.values()].filter((c) => c.reason === 'ok').sort((a, b) => b.mass - a.mass)[0];
    const at = (kick: number): DesignCandidate => {
      const kickAngle = Math.min(DESIGN_MAX_KICK, Math.round(kick * 100) / 100), known = seen.get(kickAngle);
      if (known) return known;
      const { c } = fly({ kickAngle, direct, ...more });
      seen.set(kickAngle, c);
      return c;
    };
    let missed = 0;
    for (const k of DESIGN_KICKS) {
      if (at(k).reason === 'ok') missed = 0;
      else if (best() && ++missed >= 2) break;
    }
    if (!best()) DESIGN_WIDE_KICKS.forEach(at);
    // narrowed twice around the best so far
    for (const [low, high] of [[0.8, 1.25], [0.9, 1.1]]) {
      const around = best()?.kickAngle;
      if (around === undefined) break;
      at(around * low);
      at(around * high);
    }
  };
  /** A mission flown to its end, at the launch time that allows for `shift`, the degrees its azimuth moves the node. */
  const flownOut = (mission: MissionConfig, shift?: number): ReturnType<typeof flyToTarget> => shift
    ? flyToTarget({ ...mission, launchTime: new Date(mission.launchTime.getTime() - shift / 360 * SIDEREAL_DAY * 1000) }, { ...mission.guidance, design: { ...mission.guidance.design!, nodeShiftDeg: shift } })
    : flyToTarget(mission, mission.guidance);
  // on its target, but by a correction, or with nothing left behind a kick stage: in other wind and thrust half of those flights miss
  const barely = (end: ReturnType<typeof flyToTarget>): boolean => end.onOrbit && (end.corrected || (!!kickStage && end.dry));
  // The best of one kind of insertion: the first of its finalists whose mission ends on the target by its own cut-off, else the first
  // that a correction takes there, else the first of them. The correction can be the payload's own, hours of its propellant later:
  // H-IIA with 11 t to 300 km ran dry short of the circle on the first ascent kept, and the next ones reach it with 81 m/s to spare.
  // A transfer's end is hours and several burns away and says nothing of the ascent: its best is the most mass on it.
  const choose = (direct: boolean, among: readonly DesignCandidate[] = candidates): DesignCandidate | null => {
    const ranked = among.filter((c) => c.direct === direct && c.reason === 'ok').sort((a, b) => b.mass - a.mass).slice(0, FINALISTS);
    if (!reachable) return ranked[0] ?? null;
    const ends = (c: DesignCandidate): boolean => {
      const mission = steered(nominal, nominal.dynamics!, c);
      // the launch's hour decides the node, and no ascent changes that
      let end = flownOut(mission);
      // A published azimuth that is not the plane's own moves the node: the flight is made at the launch time that allows for it.
      const shift = azimuthDeg !== undefined && target.raan !== null ? Math.round(end.nodeShiftDeg * 100) / 100 : 0;
      if (shift) {
        c.nodeShiftDeg = shift;
        end = flownOut(mission, shift);
      }
      if (end.apogeeOff !== undefined) c.apogeeOff = end.apogeeOff;
      if (barely(end)) c.lastResort = true;
      return c.onTarget = end.onOrbit && !c.lastResort;
    };
    for (const c of ranked) if (ends(c)) return c;
    let second = ranked.find((c) => c.lastResort);
    for (const c0 of ranked) {
      const { c } = fly({ ...choiceOf(c0), cycleS: FINE_CYCLE_S });
      if (c.reason === 'ok' && ends(c)) return c;
      if (c.reason === 'ok' && c.lastResort) second ??= c;
    }
    return second ?? ranked[0] ?? null;
  };
  // First the way its operator goes, then the other where that one does not end on the target. An ellipse takes one burn, but where a kick stage follows (`CORE_LEFT`): that one raises
  // its perigee, and the stage before it need not lift its nose to climb there.
  const straight = target.perigee <= DIRECT_CEILING, circle = target.apogee - target.perigee <= DIRECT_TOLERANCE;
  const twice = straight && (circle || (kickStage && !!reachable)) && id in TWO_BURN_INSERTION;
  // A target no higher than the low insertion itself takes one burn whatever the payload.
  const lowest = target.perigee <= (LOW_INSERTION[id]?.straightBelow ?? probe.plan.insertionAltitude + 1e3);
  const once = twice && !lowest && id in ONE_BURN_FIRST && probe.payloadMass <= ONE_BURN_HEAVIEST && !ONE_BURN_NOT_WITH.includes(satellite.kind) && target.inclination / DEG >= ONE_BURN_INCLINATION;
  const low = LOW_INSERTION[id], turned = circle && Math.abs(target.inclination - probe.plan.ascentInclination) > (low?.straightWhereTurned?.deg ?? Infinity) * DEG;
  const ways = !straight ? [false] : twice && !once && !lowest && !turned ? [false, true] : [true, false];
  const higher = circle ? low?.higher?.find((r) => target.perigee >= r.from && (!r.inclination || (target.inclination >= r.inclination[0] * DEG && target.inclination <= r.inclination[1] * DEG))) : undefined;
  const lowInsertions = practice?.lowInsertion !== undefined ? [practice.lowInsertion] : low?.lowTarget && target.perigee < low.lowTarget.below ? [low.lowTarget.altitude] : (low?.altitudes ?? []).filter((_, i) => probe.payloadMass <= (low?.heaviest?.[i] ?? Infinity));
  // One burn is the way of a payload light enough to leave a reserve after it; with less, the two burns are looked at too, and win where they reach the target.
  const enough = (c: DesignCandidate): boolean => !once || !c.direct || c.reserve >= ONE_BURN_RESERVE;
  const bestOf = (direct: boolean): DesignCandidate | null => {
    let asPublished: DesignCandidate | null = null;
    // a light payload's one long burn climbs on a steeper path of its own
    if (boost && !(direct && once)) {
      let flown = false, from = candidates.length, tight: DesignCandidate | undefined, resort: DesignCandidate | undefined;
      // of the insertions higher up that end on the target with little to spare, or only just (`lastResort`), the one with the most
      const keep = (c: DesignCandidate | null): void => {
        if (c?.onTarget && (!tight || (c.spare ?? 0) > (tight.spare ?? 0))) tight = c;
        if (c?.lastResort && (!resort || (c.spare ?? 0) > (resort.spare ?? 0))) resort = c;
      };
      // the flights to some orbits end that burn higher up, where the payload leaves what it takes
      if (!direct && reachable && higher && flyBoostPath(direct, { lowAltitude: higher.altitude, ...(higher.boostAs !== undefined ? { boostAs: higher.boostAs } : {}) }, Math.max(higher.path, leaves ?? 0))) {
        const found = choose(direct, candidates.slice(from));
        if (found?.onTarget && affords(found, kickStage)) return found;
        keep(found);
      }
      from = candidates.length;
      // PSLV's way into a high ellipse, by the shortest coast that reaches it
      if (direct && !reachable && id in ELLIPSE_IN_ONE_BURN) {
        for (const coastS of ELLIPSE_COASTS) if (!flown) for (const cutoffAnomalyDeg of ELLIPSE_ANOMALIES) if (flyBoostPath(direct, { coastS, cutoffAnomalyDeg })) flown = true;
      }
      // the highest of the published low insertions that this payload reaches
      if (!direct && reachable) for (const lowAltitude of lowInsertions) flown ||= lowAltitude <= target.perigee && flyBoostPath(direct, { lowAltitude });
      if (!flown) for (const coastS of direct ? coasts : [undefined]) flyBoostPath(direct, coastS !== undefined ? { coastS } : {}, direct && turned ? low?.straightWhereTurned?.path : undefined);
      const found = choose(direct, candidates.slice(from));
      if (found && (!reachable || found.onTarget)) return found;
      keep(found);
      // the field moves the apogee of a low ellipse over the poles by more than its band: the burn is aimed as far to the other side
      if (kickStage && direct && reachable && !circle && found?.apogeeOff) {
        const before = candidates.length;
        flyBoostPath(direct, { apogeeAim: Math.round(target.apogee - found.apogeeOff) });
        const again = choose(direct, candidates.slice(before));
        if (again?.onTarget) return again;
        keep(again);
      }
      // too much is owed for a small kick stage's own burns: the stage before it goes higher up first
      if (kickStage && !direct && reachable) {
        for (const { altitude: lowAltitude, path } of KICK_STAGE_LOW) {
          const before = candidates.length;
          if (lowAltitude > target.perigee || !flyBoostPath(direct, { lowAltitude }, Math.max(path, leaves ?? 0))) continue;
          // the flights before this one have missed already, and are the heavier for what they still owe
          const higher = choose(direct, candidates.slice(before));
          if (higher?.onTarget && affords(higher, kickStage)) return higher;
          keep(higher);
        }
      }
      if (tight) return tight;
      // the search below is for the last remainder: a smaller one is worth more than another pitch-over
      if (kickStage && more) return resort ?? found;
      if (kickStage) asPublished = resort ?? found;
    }
    if (direct && once) search(direct, { throttle: ONE_BURN_FIRST[id].share, throttleFrom: ONE_BURN_FIRST[id].from });
    else {
      const lowAltitude = !direct && reachable ? lowInsertions.find((h) => h <= target.perigee) : undefined;
      for (const coastS of direct ? coasts : [undefined]) search(direct, { ...(coastS !== undefined ? { coastS } : {}), ...(lowAltitude !== undefined ? { lowAltitude } : {}) });
    }
    // Where the published path leaves enough and the kick stage still cannot pay for its burns, another pitch-over ends as far from the target, and swings the nose at the staging.
    const searched = choose(direct);
    if (!asPublished || searched?.onTarget) return searched;
    const pays = affords(asPublished, kickStage), alone = !searched?.lastResort;
    return (asPublished.lastResort ? pays || alone : pays && alone) ? asPublished : searched;
  };
  let best: DesignCandidate | null = null;
  const left = [...ways];
  while (left.length && !(best && (!reachable || best.onTarget) && enough(best))) {
    const found = bestOf(left.shift()!);
    if (!best || found?.onTarget || (found?.lastResort && !best.lastResort)) best = found;
  }
  // A design that does not end on its target gives way to the vehicle's own guidance where that does. A transfer's end, hours and several burns away, is looked at here only.
  if (best) {
    const ends = (guidance: GuidanceParams, mission = nominal) => flyToTarget(mission, guidance, LONGEST_MISSION);
    const arrives = (c: DesignCandidate): boolean => { const mission = steered(nominal, nominal.dynamics!, c); return c.onTarget = ends(mission.guidance, mission).onOrbit; };
    if (!reachable) arrives(best);
    // On the way to the Moon's distance no burn at the apogee raises the perigee that a low parking orbit leaves: where that misses, the parking orbit is at the perigee itself.
    if (!reachable && !best.onTarget && parking) {
      const { c } = fly({ ...choiceOf(best), lowAltitude: target.perigee });
      if (c.reason === 'ok' && arrives(c)) best = c;
    }
    // a small kick stage cannot raise an apogee far: the stage before it goes into the whole of the ellipse
    if (!reachable && !best.onTarget && kickStage && straight) for (const cutoffAnomalyDeg of [0, ...ELLIPSE_ANOMALIES]) {
      if (!flyBoostPath(true, { cutoffAnomalyDeg })) continue;
      const c = candidates[candidates.length - 1];
      if (arrives(c)) { best = c; break; }
    }
    if (!best.onTarget) {
      const end = ends(own);
      if (end.onOrbit && !(barely(end) && best.lastResort)) return { config: null, best: null, reason: 'ownReaches', candidates };
      if (best.lastResort) best.onTarget = true;
    }
  }
  // The six-DOF vehicle turns with its own inertia, so the same pitch-over takes it along another path. It gets the one that
  // takes it along the path found: at the end of the gravity turn its height is that of the point mass, by one step and one line.
  const asRigid = (found: DesignCandidate): DesignCandidate | null => {
    // the last stage may have to finish the climb and have too little to spare after the burns it owes: a smaller remainder comes first
    if (more && !found.onTarget && !found.lastResort) return null;
    const { kickAngle } = found, choice = choiceOf(found);
    const rigid: MissionConfig = { ...cfg, failure: nominal.failure };
    const aim = onPath(steered(nominal, nominal.dynamics!, found));
    const heightWith = (f: number): number | undefined => aim ? onPath(steered(rigid, flown, { ...found, kickAngle: kickAngle * f }), aim.t)?.altitude : undefined;
    const factors = [1, 1.25, 0.8], first = heightWith(1);
    if (aim && first !== undefined && Math.abs(first - aim.altitude) > PATH_TOLERANCE * aim.altitude) {
      // too high asks for a wider pitch-over
      const other = first > aim.altitude ? 1.25 : 0.8, second = heightWith(other);
      if (second !== undefined && (second - first) * (other - 1) < 0) {
        factors.unshift(Math.min(1.5, Math.max(0.65, 1 + (other - 1) * (aim.altitude - first) / (second - first))));
      }
    }
    for (const f of factors) {
      const { c } = fly({ ...choice, kickAngle: Math.min(DESIGN_MAX_KICK, Math.round(kickAngle * f * 100) / 100) }, rigid, flown);
      if (more && !affords(c, kickStage)) continue;
      if (c.reason === 'ok') return { ...c, ...(found.nodeShiftDeg ? { nodeShiftDeg: found.nodeShiftDeg } : {}), ...(found.lastResort ? { lastResort: true } : {}) };
    }
    return null;
  };
  if (best && flown.model === 'sixDof') {
    const short = more && !affords(best, kickStage);
    best = short ? null : asRigid(best);
    // where it does not hold on that path, the way not looked at yet
    while (!best && !short && left.length) {
      const found = bestOf(left.shift()!);
      best = found && asRigid(found);
    }
  }
  const config = best && steered(cfg, { ...asked, ...(navigation ? { navigation } : {}), ...(controlFaults ? { controlFaults } : {}), ...(dispersion ? { dispersion } : {}) }, best);
  // a launch time in the plane of the direct heading is not in that of a flight that leaves on another one
  if (config && best?.nodeShiftDeg) config.guidance.design!.nodeShiftDeg = best.nodeShiftDeg;
  // A vehicle in the table is given the pitch of this flight's gravity turn, kept where the nominal flight ends as well on it, in still air and in the mission's wind.
  if (config && best && stores) {
    const sound: MissionConfig = { ...cfg, failure: nominal.failure }, found = best, turnPitch = turnOf(steered(sound, flown, found));
    const stored = (mission: MissionConfig): MissionConfig => ({ ...mission, guidance: { ...mission.guidance, design: { ...mission.guidance.design!, turnPitch } } });
    const onTurn = (dynamics: DynamicsConfig): DesignCandidate | null => {
      const { result } = flyCandidate(stored(steered(sound, dynamics, found)), reachable, maxTime);
      const same = nearInsertion({ periapsisAlt: result.perigee, apoapsisAlt: result.apogee }, { periapsisAlt: found.perigee, apoapsisAlt: found.apogee }, false);
      return same && result.reason === 'ok' ? { ...found, ...result } : null;
    };
    const still = turnPitch.length > 1 ? onTurn(flown) : null, blown = still && flown.wind !== asked.wind ? onTurn(asked) : still;
    // the burns after it may take the last a kick stage has: the point mass, whose flight is short, is flown to its target again
    const flies = blown && flown.model !== 'sixDof' && reachable && found.onTarget ? flownOut(stored(steered(nominal, nominal.dynamics!, found)), found.nodeShiftDeg) : undefined;
    const misses = flies && (!flies.onOrbit || (more && !found.lastResort && barely(flies)));
    // a smaller remainder comes before a turn that is not stored
    if (misses && more) return { config: null, best: null, reason: 'noCandidate', candidates };
    if (blown && !misses) {
      config.guidance.design!.turnPitch = turnPitch;
      best = blown;
    } else if (flown.wind !== asked.wind) return designWith(cfg, onFlight, maxTime, coreLeft, more, true);
  }
  if (!config && !more && flown.wind !== asked.wind) return designWith(cfg, onFlight, maxTime, coreLeft, more, true);
  return config && best ? { config, best, candidates }
    : { config: null, best: null, reason: 'noCandidate', candidates };
}

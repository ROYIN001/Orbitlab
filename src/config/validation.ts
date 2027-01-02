/** Shared validation of configuration data, separate from mission feasibility.
 * A valid but overweight or unreachable mission is still an experiment the
 * operator may launch. Only malformed or unsupported input is rejected here. */
import type { FailureConfig, FailureMode, GuidanceParams, OrbitSpec, RecoveryMode, RecoveryPlan, SatelliteSpec, VehicleSpec } from '../types';
import { ALL_VEHICLES, vehicleDataId } from '../data/vehicles';
import { pitchProgramValid, vehicleSpecProblems, vehicleSpecText } from './vehicle-spec';
import { LANDING_ZONES } from '../data/landing-zones';
import { SATELLITES } from '../data/satellites';
import { satelliteSpecProblems, satelliteSpecText } from './satellite-spec';
import { SITES } from '../data/sites';
import { guidanceForVehicle } from '../physics/defaults';
import { supportsRigid } from '../physics/rigid/config';
import type { DynamicsConfig } from '../types';
import { FLEX_LIMITS } from '../physics/rigid/flex';
import { PROFILE_IDS, rendezvousAvailable } from '../physics/rendezvous/profiles';
import { PORT_IDS } from '../physics/rendezvous/ports';
import type { MissionConfig } from '../types';
import { CONTROL_CHANNEL_KEYS, CONTROL_CHANNELS, CONTROL_LIMITS, controlFieldKey, controlProblems } from '../physics/rigid/control-config';
import { AIDING_KEYS, AIDING_LIMITS, IMU_KEYS, NAV_FIELD_KEYS, navigationProblems } from '../physics/nav/config';
import { controlFaultsProblems } from '../physics/rigid/fault-config';
import { explicitGuidanceProblems } from '../physics/explicit-guidance';
import { IMU_LIMITS } from '../physics/nav/sensors';

export interface NumberLimits { min?: number; max?: number; integer?: boolean }
export type ValidationCode = 'required' | 'number' | 'minimum' | 'maximum' | 'integer' | 'date' | 'orbitOrder' | 'selection' | 'suborbital'
  /** a failure the vehicle cannot have: an abort without an escape system, a strap-on collision without strap-ons */
  | 'failureUnavailable'
  /** a rendezvous needs the station's orbit and a spacecraft with its own engine */
  | 'rendezvousUnavailable'
  /** S02: the mission's custom vehicle is malformed (`detail` says where and how) */
  | 'vehicleSpec'
  /** D06: the mission's custom satellite is malformed (`detail` says where and how) */
  | 'satelliteSpec';
export interface ValidationIssue { field: string; code: ValidationCode; limit?: number; detail?: string }

/** Bounds are in the stored SI/degree units; UI and WebMCP convert at the edge. */
/**
 * Guidance a vehicle carries as its own figures, not settings: no field offers
 * them, but a mission file that saved the guidance as flown (a lesson's
 * results, `flownMission`) carries them, and they are checked for shape here.
 */
const VEHICLE_GUIDANCE_FIGURES: Record<string, (value: unknown) => boolean> = {
  closedLoopStart: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 2e4,
  pitchProgram: pitchProgramValid,
  design: ascentDesignValid,
};

/** An `AscentDesign`: a hand-over pressure of 1 to 4000 Pa, a throttle of 0.1 to 1, a coast of 0 to 600 s, a cut-off 0 to 90 deg past the perigee, at most half of the first stage's load left, an azimuth of 0 to 360 deg, a node at most 30 deg off, a throttle against time for each stage, a pitch against speed, an acceleration of the first stage held to 15 to 100 m/s², at most half of its load left for the way back, a nose at most 20 deg up, an apogee aimed at of 100 to 3000 km. */
function ascentDesignValid(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const d = value as Record<string, unknown>;
  const within = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max;
  return Object.keys(d).every((k) => k === 'handoverQ' || k === 'direct' || k === 'parking' || k === 'throttle' || k === 'throttleFrom' || k === 'coastS' || k === 'cutoffAnomalyDeg' || k === 'coreLeft' || k === 'azimuthDeg' || k === 'planeDeg' || k === 'nodeShiftDeg' || k === 'boostThrottle' || k === 'upperThrottle' || k === 'turnPitch' || k === 'boostMaxAccel' || k === 'recoveryLeft' || k === 'noseUp' || k === 'noseDown' || k === 'apogeeAim')
    && within(d.handoverQ, 1, 4000)
    && (d.direct === undefined || typeof d.direct === 'boolean')
    && (d.parking === undefined || typeof d.parking === 'boolean')
    && (d.throttle === undefined || within(d.throttle, 0.1, 1))
    && (d.throttleFrom === undefined || (d.throttle !== undefined && within(d.throttleFrom, 0, 2000)))
    && (d.coastS === undefined || within(d.coastS, 0, 600))
    && (d.cutoffAnomalyDeg === undefined || within(d.cutoffAnomalyDeg, 0, 90))
    && (d.coreLeft === undefined || within(d.coreLeft, 0, 0.5))
    && (d.azimuthDeg === undefined || within(d.azimuthDeg, 0, 360))
    && (d.planeDeg === undefined || within(d.planeDeg, 0, 90))
    && (d.nodeShiftDeg === undefined || within(d.nodeShiftDeg, -30, 30))
    && (d.boostThrottle === undefined || throttlePointsValid(d.boostThrottle))
    && (d.upperThrottle === undefined || throttlePointsValid(d.upperThrottle))
    && (d.turnPitch === undefined || pointsValid(d.turnPitch, 60, 6000, -10, 90))
    && (d.boostMaxAccel === undefined || within(d.boostMaxAccel, 15, 100))
    && (d.recoveryLeft === undefined || within(d.recoveryLeft, 0, 0.5))
    && (d.noseUp === undefined || noseUpValid(d.noseUp))
    && (d.noseDown === undefined || typeof d.noseDown === 'boolean')
    && (d.apogeeAim === undefined || within(d.apogeeAim, 100e3, 3000e3));
}

/** 1 to 20 points [s of mission time, share of full thrust], the times rising, the shares 0.3 to 1. */
const throttlePointsValid = (value: unknown): boolean => pointsValid(value, 20, 600, 0.3, 1);

/** 1 to `most` points [x, y], x rising from 0 to `end`, y from `low` to `high`. */
function pointsValid(value: unknown, most: number, end: number, low: number, high: number): boolean {
  const finite = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max;
  return Array.isArray(value) && value.length > 0 && value.length <= most
    && value.every((p, i) => Array.isArray(p) && p.length === 2 && finite(p[0], 0, end) && finite(p[1], low, high) && (i === 0 || p[0] > (value[i - 1] as number[])[0]));
}

function noseUpValid(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { deg, belowQ, atStaging, ...rest } = value as Record<string, unknown>, angle = (v: unknown): boolean => typeof v === 'number' && v >= 0 && v <= 20;
  return Object.keys(rest).length === 0 && angle(deg) && (atStaging === undefined || angle(atStaging)) && typeof belowQ === 'number' && belowQ >= 0 && belowQ <= 40e3;
}

/** Whether a vehicle's own guidance figure in a mission file (`closedLoopStart`, `pitchProgram`, `design`) is well formed; false for any other key. */
export function vehicleGuidanceFigureValid(key: string, value: unknown): boolean {
  return VEHICLE_GUIDANCE_FIGURES[key]?.(value) ?? false;
}

/** Settings nothing flies since the ascent plan (docs/PHYSICS.md §5.1): a saved mission may still hold them, and its reader drops them. */
export const RETIRED_GUIDANCE = ['loftAltitude', 'maxTimeToGo'] as const satisfies readonly (keyof GuidanceParams)[];
type RetiredGuidance = (typeof RETIRED_GUIDANCE)[number];
const retired = (key: string): boolean => (RETIRED_GUIDANCE as readonly string[]).includes(key);

// `closedLoopStart` (C01) and `pitchProgram` are a vehicle's own figures, not settings: they are not offered here
export const GUIDANCE_FIELDS: Record<string, { key: Exclude<keyof GuidanceParams, 'closedLoopStart' | 'pitchProgram' | 'design' | RetiredGuidance>; scale: number; range: [number, number] }> = {
  pitchOverAltitudeM: { key: 'pitchOverAltitude', scale: 1, range: [20, 5000] },
  kickAngleDeg: { key: 'kickAngle', scale: 1, range: [0, 45] },
  kickDurationS: { key: 'kickDuration', scale: 1, range: [1, 60] },
  maxTurnRateDegS: { key: 'maxTurnRate', scale: 1, range: [0.1, 3] },
  gravityTurnEndKm: { key: 'gravityTurnEnd', scale: 1000, range: [30000, 150000] },
  parkingAltitudeKm: { key: 'parkingAltitude', scale: 1000, range: [0, 2000000] },
  pitchMaxDeg: { key: 'pitchMax', scale: 1, range: [0, 80] },
  // to 10°: Ariane 64's own until the ascent plan (docs/PHYSICS.md §5.1), which the flights saved before it carry
  pitchMinDeg: { key: 'pitchMin', scale: 1, range: [-60, 10] },
  slewRateDegS: { key: 'slewRate', scale: 1, range: [0.5, 20] },
  maxAccelMs2: { key: 'maxAccel', scale: 1, range: [0, 100] },
};

export const NUMBER_FIELDS: Record<string, NumberLimits> = {
  'setup.dynamics.seed': { min: 0, max: 0xffffffff, integer: true },
  'setup.payloadMass': { min: 1 },
  'setup.perigee': { min: 100 },
  'setup.apogee': { min: 100 },
  'setup.inclination': { min: 0, max: 180 },
  'setup.argPerigee': { min: 0, max: 360 },
  'setup.raan': { min: 0, max: 360 },
  'setup.ltan': { min: 0, max: 24 },
  // from the countdown's first seconds (a fire on the pad) on
  'setup.failureTime': { min: -10, max: 2000 },
  // --- P05: the flexible body's tunable parameters, in the units the panel shows
  'setup.flex.imuStation': { min: FLEX_LIMITS.imuStation[0] * 100, max: FLEX_LIMITS.imuStation[1] * 100 },
  'setup.flex.notchZetaZero': { min: FLEX_LIMITS.notchZetaZero[0], max: FLEX_LIMITS.notchZetaZero[1] },
  'setup.flex.notchZetaPole': { min: FLEX_LIMITS.notchZetaPole[0], max: FLEX_LIMITS.notchZetaPole[1] },
  'setup.flex.notchFrequencyScale': { min: FLEX_LIMITS.notchFrequencyScale[0], max: FLEX_LIMITS.notchFrequencyScale[1] },
  'setup.flex.bandwidthRatio': { min: FLEX_LIMITS.bandwidthRatio[0], max: FLEX_LIMITS.bandwidthRatio[1] },
  'setup.flex.sloshDamping': { min: FLEX_LIMITS.sloshDamping[0] * 100, max: FLEX_LIMITS.sloshDamping[1] * 100 },
  'setup.flex.bendingDamping': { min: FLEX_LIMITS.bendingDamping[0] * 100, max: FLEX_LIMITS.bendingDamping[1] * 100 },
  // --- E04: the attitude autopilot's tuning, in the units the panel shows
  ...Object.fromEntries(CONTROL_CHANNELS.flatMap((channel) => CONTROL_CHANNEL_KEYS.map((key) =>
    [controlFieldKey(channel, key), { min: CONTROL_LIMITS[key][0], max: CONTROL_LIMITS[key][1] }]))),
  [controlFieldKey('feedForward')]: { min: CONTROL_LIMITS.feedForward[0] * 100, max: CONTROL_LIMITS.feedForward[1] * 100 },
  // --- G02: the navigation's figures, in the units the panel shows
  ...Object.fromEntries(IMU_KEYS.map((key) => [NAV_FIELD_KEYS[key], { min: IMU_LIMITS[key][0], max: IMU_LIMITS[key][1] }])),
  ...Object.fromEntries(AIDING_KEYS.map((key) => [NAV_FIELD_KEYS[key], { min: AIDING_LIMITS[key][0], max: AIDING_LIMITS[key][1] }])),
  [NAV_FIELD_KEYS.gnssOutageStart]: { min: 0, max: 1e6 },
  [NAV_FIELD_KEYS.gnssOutageEnd]: { min: 0, max: 1e6 },
  // --- G01: the explicit guidance's cycle
  'setup.explicit.cycle': { min: 0.1, max: 4 },
  // --- P08: a dispersed flight names a run of a Monte Carlo set (shown 1-based)
  'setup.dispersion.seed': { min: 0, max: 0xffffffff, integer: true },
  'setup.dispersion.run': { min: 1, max: 2000, integer: true },
};

/** Vehicle programmes are trusted data, not fresh user overrides. Extending a
 * field to include its shipped default preserves programmes outside a generic
 * UI band and lets the user put the displayed default back after an edit. A
 * vehicle that turns by its payload has a range of defaults, and all of it counts. */
export function guidanceLimits(key: (typeof GUIDANCE_FIELDS)[string]['key'], spec?: VehicleSpec): NumberLimits {
  const def = Object.values(GUIDANCE_FIELDS).find((f) => f.key === key)!;
  const baseline = spec ? guidanceForVehicle(spec)[key] : undefined;
  const own = [...(baseline === undefined ? [] : [baseline]), ...(key === 'maxTurnRate' ? spec?.turnRateByPayload ?? [] : []).map(([, rate]) => rate)];
  return { min: Math.min(def.range[0], ...own), max: Math.max(def.range[1], ...own) };
}

export function numericIssue(value: unknown, field: string, limits: NumberLimits = {}): ValidationIssue | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return { field, code: 'number' };
  if (limits.min !== undefined && value < limits.min) return { field, code: 'minimum', limit: limits.min };
  if (limits.max !== undefined && value > limits.max) return { field, code: 'maximum', limit: limits.max };
  if (limits.integer && !Number.isInteger(value)) return { field, code: 'integer' };
  return null;
}

export function parseNumberField(raw: string, field: string, limits: NumberLimits = {}): { value: number; issue: ValidationIssue | null } {
  if (!raw.trim()) return { value: NaN, issue: { field, code: 'required' } };
  // Accept ordinary decimal/scientific notation, never Number('0x10') or junk.
  const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim());
  const value = decimal ? Number(raw) : NaN;
  return { value, issue: numericIssue(value, field, limits) };
}

/** datetime-local fields represent UTC in this app. Check the calendar before
 * constructing a Date: Date.UTC normalizes February 30 instead of rejecting it. */
export function parseUtcDateTime(raw: string, requireZone = false): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?$/.exec(raw);
  if (!m || (requireZone && !m[8])) return null;
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map((v) => Number(v ?? 0));
  if (month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return null;
  const calendar = new Date(0);
  calendar.setUTCFullYear(year, month, 0);
  if (day > calendar.getUTCDate()) return null;
  if (m[8] && m[8] !== 'Z') {
    const [zh, zm] = m[8].slice(1).split(':').map(Number);
    if (zh > 23 || zm > 59) return null;
  }
  const date = new Date(`${raw}${m[8] ? '' : 'Z'}`);
  return Number.isFinite(date.getTime()) ? date : null;
}

export interface ConfigInput {
  dynamics?: DynamicsConfig;
  vehicleId: string; satelliteId: string; siteId: string;
  /** S02: a custom vehicle, inline; its id is `vehicleId` (`MissionConfig.vehicleSpec`) */
  vehicleSpec?: VehicleSpec;
  /** D06: a custom satellite, inline; its id is `satelliteId` (`MissionConfig.satelliteSpec`) */
  satelliteSpec?: SatelliteSpec;
  orbit: OrbitSpec; launchTime: Date; payloadMass: number;
  guidanceOverrides: Partial<GuidanceParams>; failure: FailureConfig; boosterRecovery: boolean;
  /** where each recovered stage is flown back to (`boosterRecovery` has to be on for it to fly) */
  recoveryPlan?: RecoveryPlan;
  /** the site's launch pad, when the mission names one (`SiteExtra.pads`) */
  padId?: string;
  /** fly on to the station and dock (roadmap G07) */
  rendezvous?: MissionConfig['rendezvous'];
}

/**
 * Lowest perigee a suborbital target may name, km: the trajectory has to come
 * back down, a kilometre or so below the surface for a ship flying itself home
 * (Flight 5 flew 213 × −15 km), and far deeper for a ballistic flight — Mercury-
 * Redstone 3's 187 × −6,214 km ellipse fell 487 km downrange (C01). No lower
 * than a focus-side perigee, 6,300 km below the surface.
 */
const SUBORBITAL_PERIGEE_MIN = -6300;

/**
 * The limits a numeric field has for this orbit: a suborbital target's
 * perigee is below the ground (and no higher), and its flight may carry no
 * payload at all; everything else is `NUMBER_FIELDS`.
 */
/** Every failure scenario, in the order the mission panel offers them. */
export const FAILURE_MODES: readonly FailureMode[] = ['none', 'engineOut', 'thrustLoss', 'prematureSep', 'fairingStuck', 'rangeSafety',
  'launchAbort', 'padFire', 'boosterCollision', 'stagingFailure', 'random'];

/**
 * Whether a vehicle can have this failure: a launch abort needs an escape
 * system and a crew for it (roadmap G06), a strap-on collision strap-ons, a
 * stage separation failure a second stage. `satellite` is the mission's, a
 * custom one included (`missionSatellite`, D06), or undefined when it names
 * none.
 */
export function failureAvailable(mode: FailureMode, spec: VehicleSpec, satellite: Pick<SatelliteSpec, 'crewed'> | undefined): boolean {
  if (mode === 'launchAbort') return !!spec.escapeSystem && !!satellite?.crewed;
  if (mode === 'boosterCollision') return !!spec.stages[0]?.boosters?.length;
  if (mode === 'stagingFailure') return spec.stages.filter((st) => !st.isSpacecraft).length > 1;
  return true;
}

export function fieldLimits(field: string, orbit?: Pick<OrbitSpec, 'suborbital'>): NumberLimits | undefined {
  if (orbit?.suborbital) {
    if (field === 'setup.perigee') return { min: SUBORBITAL_PERIGEE_MIN, max: 0 };
    if (field === 'setup.payloadMass') return { min: 0 };
  }
  return NUMBER_FIELDS[field];
}

/**
 * A suborbital target is a flight whose upper stage flies itself home from
 * the cut-off (src/physics/sim/ship-descent.ts), which only a stage with flaps
 * does.
 */
export function flightHomeCapable(spec: VehicleSpec | undefined): boolean {
  return !!spec?.stages.some((st) => st.flaps);
}

/**
 * A capsule built to come home from a suborbital lob on its own parachutes
 * (C01: Mercury, `SatelliteSpec.descent`), which lets a vehicle with no ship
 * to fly home take a suborbital target. Vostok's sphere comes home from orbit
 * on its TDU-1's programme (`VOSTOK_CAPSULE`), timed for an orbit: from a lob
 * it fired 2 s after the separation and came down in the Pacific.
 */
export function suborbitalCapsule(satelliteId: string | undefined): boolean {
  return SATELLITES.find((s) => s.id === satelliteId)?.descent === 'mercury';
}

/**
 * C01: whether an orbit still carries the record of one historical flight as
 * it was flown (Vostok-1, src/ui/watch-missions.ts): the orbit its guidance
 * was set for (`aim`), the cut-off command that did not pass (`backupCutoff`),
 * the measure its figures are given in (`extremes`), and its return at its own
 * time in that day's measured wind (`deorbit`).
 */
export function flownRecord(orbit: OrbitSpec): boolean {
  return orbit.aim !== undefined || orbit.backupCutoff !== undefined || orbit.extremes !== undefined || orbit.deorbit !== undefined;
}

/**
 * The orbit of a flight edited away from the historical one: another vehicle,
 * another payload, or any field of the orbit makes it a different flight, and
 * what the record says of the one flown (`flownRecord`) would steer it
 * somewhere else — a Soyuz-2.1a aimed at Vostok-K's planned 230 km and flying
 * its 25.43 m/s over-burn, a TDU-1 fired at T+4,684.2 s from an orbit it was
 * not timed for, in Saratov's wind of 12 April 1961. The record goes; what the
 * setup shows and edits stays, the node with it (Vostok-1's is the plane
 * through its pad at the launch time the edit keeps). An orbit without a
 * record is returned as it is. The setup panel's controls (`SetupPanel`) and
 * WebMCP's `configure_mission` (src/mcp.ts) both edit through this.
 */
export function ownFlight(orbit: OrbitSpec): OrbitSpec {
  if (!flownRecord(orbit)) return orbit;
  const { aim: _aim, backupCutoff: _backup, extremes: _extremes, deorbit: _deorbit, ...own } = orbit;
  return own;
}

/**
 * The recovery plan: every stage it names flown to a place the flight can
 * reach from its site, on the hardware that place needs — legs for a pad or a
 * drone ship's deck; a tower's arms take a stage without them.
 */
function recoveryPlanInvalid(plan: RecoveryPlan, spec: VehicleSpec, siteId: string): boolean {
  if (typeof plan !== 'object' || plan === null || Array.isArray(plan)) return true;
  if (!spec.recoverable) return true;
  const core = spec.stages[0];
  const strapOns = core.boosters?.reduce((n, b) => n + b.count, 0) ?? 0;
  const bad = (mode: RecoveryMode | undefined, legs: boolean): boolean => {
    if (mode === undefined) return false;
    if (typeof mode !== 'object' || mode === null) return true;
    if (mode.kind === 'downrange' || mode.kind === 'expended') return false;
    if (mode.kind === 'droneShip') return !legs;
    if (mode.kind !== 'landingZone') return true;
    const zone = LANDING_ZONES.find((z) => z.id === mode.zoneId);
    if (!zone || !zone.siteIds.includes(siteId)) return true;
    return zone.kind === 'tower' ? legs : !legs;
  };
  if (plan.boosters !== undefined && (!Array.isArray(plan.boosters) || plan.boosters.length > strapOns)) return true;
  // Strap-ons carry no leg flag of their own: Falcon Heavy's are Falcon 9 cores.
  return bad(plan.core, !!core.legs) || (plan.boosters ?? []).some((m) => bad(m, true));
}

export function validateConfigInput(state: ConfigInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const check = (value: unknown, field: string, limits: NumberLimits = {}): void => {
    const issue = numericIssue(value, field, limits);
    if (issue) issues.push(issue);
  };
  // S02: a custom vehicle is checked in full before anything below reads it
  let spec: VehicleSpec | undefined;
  if (state.vehicleSpec !== undefined) {
    const problems = vehicleSpecProblems(state.vehicleSpec);
    const custom = state.vehicleSpec as Partial<VehicleSpec> | null;
    if (!problems.length && custom?.id !== state.vehicleId) problems.push({ path: 'id', message: `is "${String(custom?.id)}", but the mission names vehicle "${state.vehicleId}"` });
    if (problems.length) issues.push({ field: 'setup.vehicle', code: 'vehicleSpec', detail: vehicleSpecText(problems) });
    else spec = state.vehicleSpec;
  } else spec = ALL_VEHICLES.find((v) => v.id === state.vehicleId);
  // D06: so is a custom satellite
  let satellite: SatelliteSpec | undefined;
  if (state.satelliteSpec !== undefined) {
    const problems = satelliteSpecProblems(state.satelliteSpec);
    const custom = state.satelliteSpec as Partial<SatelliteSpec> | null;
    if (!problems.length && custom?.id !== state.satelliteId) problems.push({ path: 'id', message: `is "${String(custom?.id)}", but the mission names satellite "${state.satelliteId}"` });
    if (problems.length) issues.push({ field: 'setup.satellite', code: 'satelliteSpec', detail: satelliteSpecText(problems) });
    else satellite = state.satelliteSpec;
  } else satellite = SATELLITES.find((s) => s.id === state.satelliteId);
  if (state.padId !== undefined && !SITES.find((x) => x.id === state.siteId)?.pads?.some((p) => p.id === state.padId)) {
    issues.push({ field: 'setup.site', code: 'selection' });
  }
  if (state.rendezvous !== undefined) {
    const rv = state.rendezvous;
    if (!rv || !PROFILE_IDS.includes(rv.profile) || (rv.port !== undefined && !PORT_IDS.includes(rv.port))) issues.push({ field: 'setup.rendezvous', code: 'selection' });
    else if (!spec || !rendezvousAvailable(vehicleDataId(spec), satellite, state.orbit)) issues.push({ field: 'setup.rendezvous', code: 'rendezvousUnavailable' });
  }
  if (state.dynamics !== undefined) {
    const d = state.dynamics;
    if (!d || typeof d !== 'object' || Array.isArray(d)) issues.push({ field: 'setup.dynamics.model', code: 'selection' });
    else {
      // a custom vehicle has six-DOF data whatever else is wrong with it; that is reported once, above
      if (d.model !== 'pointMass' && !(d.model === 'sixDof' && (spec ? supportsRigid(spec) : state.vehicleSpec !== undefined))) {
        issues.push({ field: 'setup.dynamics.model', code: 'selection' });
      }
      if (!['calm', 'crosswind', 'shear'].includes(d.wind)) issues.push({ field: 'setup.dynamics.wind', code: 'selection' });
      check(d.seed, 'setup.dynamics.seed', NUMBER_FIELDS['setup.dynamics.seed']);
      if (d.flex !== undefined) issues.push(...flexIssues(d.flex));
      if (d.control !== undefined) issues.push(...controlIssues(d.control));
      if (d.navigation !== undefined) issues.push(...navigationProblems(d.navigation).map(({ field, value, limits }): ValidationIssue =>
        (limits ? numericIssue(value, field, { min: limits[0], max: limits[1] }) : null) ?? { field, code: 'selection' }));
      if (d.controlFaults !== undefined) issues.push(...controlFaultsProblems(d.controlFaults, { navigation: d.navigation !== undefined })
        .map(({ field, value, limits }): ValidationIssue => (limits ? numericIssue(value, field, { min: limits[0], max: limits[1] }) : null) ?? { field, code: 'selection' }));
      if (d.explicitGuidance !== undefined) issues.push(...explicitGuidanceProblems(d.explicitGuidance)
        .map(({ field, value, limits }): ValidationIssue => (limits ? numericIssue(value, field, { min: limits[0], max: limits[1] }) : null) ?? { field, code: 'selection' }));
    }
  }
  if (!spec && state.vehicleSpec === undefined) issues.push({ field: 'setup.vehicle', code: 'selection' });
  // a payload only some vehicles carry (Crew Dragon: Falcon 9, or a vehicle made from it)
  const carrier = spec ? vehicleDataId(spec) : state.vehicleId;
  if (!satellite && state.satelliteSpec === undefined) issues.push({ field: 'setup.satellite', code: 'selection' });
  else if (satellite?.carriers && !satellite.carriers.includes(carrier)) issues.push({ field: 'setup.satellite', code: 'selection' });
  if (!SITES.some((s) => s.id === state.siteId) || (spec && !spec.sites.includes(state.siteId))) issues.push({ field: 'setup.site', code: 'selection' });
  const orbit = state.orbit;
  // A suborbital test flight may carry nothing at all (Flight 5 did not).
  check(state.payloadMass, 'setup.payloadMass', fieldLimits('setup.payloadMass', orbit));
  // a suborbital target: a ship that flies itself home, or a capsule built for a lob (`suborbitalCapsule`); and never
  // with a return from orbit (`deorbit`, C01: Vostok-1's), which a lob has no orbit for
  if (orbit.suborbital && ((spec && !flightHomeCapable(spec) && !suborbitalCapsule(state.satelliteId)) || orbit.deorbit !== undefined)) {
    issues.push({ field: 'setup.perigee', code: 'suborbital' });
  }
  check(orbit.perigee / 1000, 'setup.perigee', fieldLimits('setup.perigee', orbit));
  check(orbit.apogee / 1000, 'setup.apogee', NUMBER_FIELDS['setup.apogee']);
  if (Number.isFinite(orbit.perigee) && Number.isFinite(orbit.apogee) && orbit.perigee > orbit.apogee) {
    issues.push({ field: 'setup.perigee', code: 'orbitOrder' });
    issues.push({ field: 'setup.apogee', code: 'orbitOrder' });
  }
  if (orbit.inclination !== 'site' && orbit.inclination !== 'sso') check(orbit.inclination, 'setup.inclination', NUMBER_FIELDS['setup.inclination']);
  check(orbit.argPerigee, 'setup.argPerigee', NUMBER_FIELDS['setup.argPerigee']);
  if (!['free', 'fixed', 'iss', 'ltan'].includes(orbit.raanMode)) issues.push({ field: 'setup.raanMode', code: 'selection' });
  if (orbit.raanMode === 'fixed') check(orbit.raan ?? 0, 'setup.raan', NUMBER_FIELDS['setup.raan']);
  if (orbit.raanMode === 'ltan') check(orbit.ltan ?? 10.5, 'setup.ltan', NUMBER_FIELDS['setup.ltan']);
  if (!(state.launchTime instanceof Date) || !Number.isFinite(state.launchTime.getTime())) issues.push({ field: 'setup.launchTime', code: 'date' });
  for (const [key, value] of Object.entries(state.guidanceOverrides)) {
    if (retired(key)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) issues.push({ field: 'setup.guidance', code: 'selection' });
    } else if (key in VEHICLE_GUIDANCE_FIGURES) {
      if (!vehicleGuidanceFigureValid(key, value)) issues.push({ field: 'setup.guidance', code: 'selection' });
    } else if (!Object.values(GUIDANCE_FIELDS).some((f) => f.key === key)) issues.push({ field: 'setup.guidance', code: 'selection' });
    else {
      const def = Object.values(GUIDANCE_FIELDS).find((f) => f.key === key)!;
      const limits = guidanceLimits(def.key, spec);
      const issue = numericIssue(value, `setup.${key}`, limits);
      if (issue) issues.push({ ...issue, limit: issue.limit === undefined ? undefined : issue.limit / def.scale });
    }
  }
  if (!(FAILURE_MODES as readonly string[]).includes(state.failure.mode)) issues.push({ field: 'setup.failureMode', code: 'selection' });
  else if (spec && !failureAvailable(state.failure.mode, spec, satellite)) issues.push({ field: 'setup.failureMode', code: 'failureUnavailable' });
  check(state.failure.time, 'setup.failureTime', NUMBER_FIELDS['setup.failureTime']);
  check(state.failure.stage, 'setup.failureStage', { min: 0, max: spec ? spec.stages.length - 1 : 0, integer: true });
  if (typeof state.boosterRecovery !== 'boolean' || (state.boosterRecovery && spec && !spec.recoverable)) issues.push({ field: 'setup.boosterRecovery', code: 'selection' });
  else if (state.recoveryPlan !== undefined && spec && recoveryPlanInvalid(state.recoveryPlan, spec, state.siteId)) {
    issues.push({ field: 'setup.boosterRecovery', code: 'selection' });
  }
  return issues;
}

/** The flexible body (roadmap P05): booleans, and each tunable within its range. */
function flexIssues(flex: unknown): ValidationIssue[] {
  if (!flex || typeof flex !== 'object' || Array.isArray(flex)) return [{ field: 'setup.flex.title', code: 'selection' }];
  const f = flex as Record<string, unknown>, issues: ValidationIssue[] = [];
  for (const key of ['slosh', 'bending', 'notch']) {
    if (f[key] !== undefined && typeof f[key] !== 'boolean') issues.push({ field: `setup.flex.${key}`, code: 'selection' });
  }
  for (const [key, [min, max]] of Object.entries(FLEX_LIMITS)) {
    if (f[key] === undefined) continue;
    const issue = numericIssue(f[key], `setup.flex.${key}`, { min, max });
    if (issue) issues.push(issue);
  }
  return issues;
}

/** The attitude autopilot's tuning (roadmap E04): each setting within its range. */
function controlIssues(control: unknown): ValidationIssue[] {
  return controlProblems(control).map(({ field, value, limits }): ValidationIssue => {
    if (!limits) return { field, code: 'selection' };
    const scale = field === controlFieldKey('feedForward') ? 100 : 1;
    return numericIssue(typeof value === 'number' ? value * scale : value, field, { min: limits[0] * scale, max: limits[1] * scale })
      ?? { field, code: 'selection' };
  });
}

export function issueText(issue: ValidationIssue): string {
  switch (issue.code) {
    case 'required': return `${issue.field} is required`;
    case 'number': return `${issue.field} must be a finite number`;
    case 'minimum': return `${issue.field} must be at least ${issue.limit}`;
    case 'maximum': return `${issue.field} must be at most ${issue.limit}`;
    case 'integer': return `${issue.field} must be an integer`;
    case 'date': return `${issue.field} must be a valid ISO 8601 date-time`;
    case 'orbitOrder': return 'Custom orbit perigee must not exceed apogee';
    case 'selection': return `${issue.field} is not a valid selection`;
    case 'suborbital': return 'A suborbital target needs a vehicle whose upper stage flies itself home (Starship), or a capsule built to come home from one on its parachutes (Mercury); a return from orbit (deorbit) needs an orbit';
    case 'failureUnavailable': return 'This vehicle cannot have that failure: a launch abort needs a crewed Soyuz, a strap-on collision strap-ons, a stage separation failure a second stage';
    case 'rendezvousUnavailable': return 'A flight to the station needs the crewed spacecraft on a Soyuz-2.1a and the ISS orbit';
    case 'vehicleSpec': return `The custom vehicle is not valid: ${issue.detail ?? 'malformed'}`;
    case 'satelliteSpec': return `The custom satellite is not valid: ${issue.detail ?? 'malformed'}`;
  }
}

export function assertConfigInput(state: ConfigInput): void {
  const issues = validateConfigInput(state);
  if (issues.length) throw new Error(issues.map(issueText).join('; '));
}

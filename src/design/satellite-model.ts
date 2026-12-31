/**
 * The satellite builder's model (roadmap D06, docs/ROADMAP-PART2-3.md; Phase 4
 * map §2.3, §2.5, §2.7, track B): a designed satellite's every figure, what
 * is wrong with it in words, where each of its numbers comes from, and the
 * draft a browser keeps between visits. DOM-free; the Explore level's
 * satellite designer (src/ui/build/satellite-level.ts) and the Engineer
 * level's satellite bench (src/ui/build/satellite-bench.ts) only draw it.
 *
 * ONE NUMBER, ONE WAY. `designFigures` works out every D06 number by calling
 * the cores in src/orbit — eclipse.ts (A1), power.ts (A1), disposal.ts (A4),
 * attitude.ts (A2), link.ts and imaging.ts (A3) — and the drag area
 * (src/design/satellite-area.ts, A4), on the orbit `designOrbit` places
 * (src/design/satellite-handoff.ts, C1): the same orbit the Build → Orbit
 * hand-off flies. D07, the design lessons (T01) and their checker (T02) read
 * these figures and never work one out again. Each comes with its unit, SI
 * (s, m, rad, W, J, kg, m/s, N·m, …; decibels where a link budget is written
 * in them; a share 0–1 as a `fraction`); the screen converts for showing.
 *
 * WHAT THE FIGURES ASSUME, said on screen with them:
 * - the array is sized on the day of the year from `jd` that asks the most
 *   of it, with that day's shadow, that day's Sun (its distance too) and what
 *   the mount gets of it, a body-fixed or spinning array at the season's
 *   worst 23.5° (TU Delft p. 133); the battery for the LONGEST eclipse of the
 *   year (`worstEclipse`), or under cells on the top face for the day that
 *   draws the most; the payload works through the shadow or rests in it, as
 *   the design says; all at the end of the design's life
 *   (`sizePowerOverYear`, docs/PHYSICS.md §9.4);
 * - the Δv budget holds a low orbit against drag (`dragMakeupPerYear`) and a
 *   geostationary one in its box (north–south at 0.85° a year, which
 *   reproduces TU Delft Fig. 11's 45.5 m/s a year, and east–west at its
 *   1.33 m/s a year), and at the end brings a low one down on a controlled
 *   re-entry (Hull's 50 km perigee) or raises a geostationary one by IADC's
 *   rule; a satellite without an engine holds nothing, and the lifetime
 *   (P07) says when the air brings it down;
 * - the torques are worst-case magnitudes for sizing (src/orbit/attitude.ts):
 *   the tilt at 45°, where the gravity gradient peaks; the Sun square on the
 *   sunlit face with Starin & Eterno's reflectance 0.6; the air at the
 *   perigee at an ECSS level (src/orbit/satellite-air.ts); the field at the
 *   pole of a centred dipole;
 * - the downlink is read at the slant range to the lowest elevation from the
 *   apogee, the worst of the orbit; the longest pass straight overhead;
 * - the camera looks from the perigee, straight down and 30° off; its data
 *   rate is a push-broom's before compression.
 *
 * FIXED LEVELS. The air is read at one of ECSS's fixed levels of solar
 * activity, moderate unless asked (src/orbit/satellite-air.ts), never the
 * measured series: a design's figures come out the same tomorrow (map R6).
 *
 * DOM-free and free of the propagator (tests/propagator.test.ts): the air
 * comes through src/orbit/satellite-air.ts, the spacecraft P07 flies is typed
 * as the S03 hand-off carries it. The worst eclipse walks a year of
 * revolutions (a quarter of a second in low orbit), so it is kept per orbit
 * and date (`worstEclipseOf`): a change to the array does not walk it again.
 * tests/d06-satellite-model.test.ts.
 */
import type { SatelliteKind } from '../types';
import { DEG, R_EARTH, GEO_ALTITUDE } from '../physics/constants';
import { ORBIT_PRESETS } from '../data/orbits';
import { SATELLITE_TEMPLATES, satelliteTemplateById } from '../data/satellite-templates';
import { SATELLITE_LIMITS, satelliteDesignProblems, type SatelliteDesignIssue } from '../config/satellite-design';
import { CRAFT_LIMITS } from '../orbit/budget';
import { SITE_INCLINATION_DEG } from '../orbit/presets';
import { orbitFacts, sunSynchronousInclination, apsidesToAE, type Orbit } from '../orbit/kepler';
import { betaAngle, eclipseDuration, eclipseYear, sampledEclipse, worstEclipse } from '../orbit/eclipse';
import { MIN_SUN, MOUNT_FACTOR, PATH_EFFICIENCY, SOLAR_FLUX_1AU, cyclesPerYear, sizePowerOverYear, solarFlux, sunOnMount, type ArrayDay, type ArrayMount } from '../orbit/power';
import type { WorstEclipse } from '../orbit/satellite-cores';
import { CONTROLLED_REENTRY_PERIGEE, dragMakeupPerYear, dvAllocation, graveyardRaise, nsskPerYear, perigeeLowerDv, propellantFor } from '../orbit/disposal';
import {
  aeroTorque, biasMomentum, dipoleField, gravityGradientTorque, magneticTorque, solarTorque, torquerDipole, wheelMomentumCyclic,
} from '../orbit/attitude';
import { LINK_MARGIN_THRESHOLD, designControlTable, maxDataRate, maxPassDuration, slantRange } from '../orbit/link';
import { diffractionGsd, imagingDataRate, offNadirGsd } from '../orbit/imaging';
import { footprintAngle, swathWidth } from '../orbit/applications';
import { STATIONS } from '../orbit/applications-setup';
import { DEFAULT_ACTIVITY_LEVEL, levelActivity, perigeeDensity, type EcssLevel } from '../orbit/satellite-air';
import type { OrbitHandoff } from '../orbit/handoff';
import { ballisticCoefficient, ballisticProblem, dragArea, lifetimeSpacecraft, satelliteAreaCore, wetMass } from './satellite-area';
import { designOrbit, handoffFromDesign } from './satellite-handoff';
import { followLoss, hasWings, loadsOf, lossIsRules, restPayload } from './satellite-array';
import { DIFFRACTION_WAVELENGTH, cameraWavelength, designDownlink } from './satellite-link';
import type { EstimateKind, SatelliteDesign, SatelliteTemplate } from './satellite-spec';

// ─── the assumptions, by name ───────────────────────────────────────────────

/** The tilt off the local vertical the gravity gradient is sized at: 45°, where sin 2θ and the torque peak (a worst case). */
export const GG_SIZING_ANGLE = 45 * DEG;
/** The sunlit face's reflectance q for the sunlight torque: Starin & Eterno's FireSat, 0.6 (NTRS 20110007070, Table 19-4). */
export const SUNLIT_REFLECTANCE = 0.6;
/** The camera's tilt for the off-nadir figures, rad: 30°. */
export const OFF_NADIR_ANGLE = 30 * DEG;
/**
 * The downlink's and the camera's assumptions — the wavelength a design
 * without its own is read at (550 nm, an estimate), the dishes' efficiencies,
 * the NEN station a design without a receiver of its own is read with, the
 * beamwidth rule — live in src/design/satellite-link.ts, which D07 reads too
 * (the integration of D06 and D07: one downlink, one way).
 */
export { DIFFRACTION_WAVELENGTH, RX_DEFAULTS, RX_DISH_EFFICIENCY, TX_DISH_EFFICIENCY, beamwidthOf } from './satellite-link';
/**
 * The inclination a geostationary satellite drifts by each year under the
 * Sun and the Moon, rad a year: 0.85°, which reproduces TU Delft Fig. 11's
 * ten-year mean north–south station keeping of 45.5 m/s a year (V-V4). An
 * estimate: the drift goes from about 0.75 to 0.95° a year over the Moon's
 * 18.6-year cycle (src/orbit/disposal.ts `nsskPerYear`).
 */
export const GEO_INCLINATION_DRIFT = 0.85 * DEG;
/** East–west station keeping in GEO, m/s a year: TU Delft Fig. 11's ten-year mean, 1.33. */
export const GEO_EWSK_PER_YEAR = 1.33;
/** IADC's protected geostationary ring (IADC-02-01 Rev. 4 §3.3.2): 35 786 km ± 200 km, latitudes within ±15°. */
export const GEO_RING = { halfHeight: 200e3, maxInclination: 15 * DEG } as const;
/** IADC's protected low region: altitudes to 2000 km. */
export const LEO_TOP = 2000e3;

// ─── a figure and its unit ──────────────────────────────────────────────────

/** Every unit a figure comes in: SI, decibels where a link budget is written in them. */
export type FigUnit =
  | 's' | 'm' | 'rad' | 'h' | 'fraction' | 'count' | 'ratio' | 'per-year' | 'per-day'
  | 'W' | 'J' | 'W/m2' | 'm2' | 'kg' | 'm2/kg' | 'kg/m3'
  | 'm/s' | 'm/s/yr' | 'N·m' | 'N·m·s' | 'A·m2' | 'T'
  | 'dB' | 'dBi' | 'dBW' | 'dBW/Hz' | 'dB-Hz' | 'bit/s' | 'bit';

export interface Fig {
  value: number;
  unit: FigUnit;
}
const f = (value: number, unit: FigUnit): Fig => ({ value, unit });

/** Where the orbit is, as the rules divide space (IADC's protected regions). */
export type OrbitRegion = 'leo' | 'geo' | 'other';
/** What the Δv budget does at the end of life. */
export type DisposalPlan = 'reentry' | 'graveyard' | 'decay' | 'none';

export interface SatelliteFigures {
  /** the Julian date (UTC) the figures are read on, and the ECSS level of the air */
  jd: number;
  level: EcssLevel;
  orbit: {
    perigee: Fig; apogee: Fig; inclination: Fig; semiMajorAxis: Fig; eccentricity: Fig;
    period: Fig; nodalPeriod: Fig; revsPerDay: Fig;
    region: OrbitRegion;
    /** a sun-synchronous design asked for where no inclination turns the node with the Sun (it flies the stored one) */
    noSso: boolean;
  };
  eclipse: {
    /** β on `jd`, and the shadow over the revolution that starts then */
    beta: Fig; now: Fig; nowFraction: Fig;
    /** the longest of the year from `jd`, its β, and the Julian date its revolution starts */
    worst: Fig; worstFraction: Fig; worstBeta: Fig; worstJd: number;
    /** SMAD's closed form at β = 0 at the mean altitude (a nearly circular orbit only, e < 0.005), the longest any season can give */
    atBetaZero: Fig | null;
    /** charge cycles a year: one a revolution, an upper bound; 0 with no eclipse all year */
    cyclesPerYear: Fig;
  };
  power: {
    /** the loads in sunlight and in the shadow */
    load: Fig; eclipseLoad: Fig; Xd: Fig; Xe: Fig;
    /** the day of the year that asks the most of the array: its Julian date, β, daylight and shadow, the Sun's flux and the part of it the mount gets */
    arrayJd: number; beta: Fig; daylight: Fig; eclipse: Fig; flux: Fig; sun: Fig;
    /** on some day of the year the mount hardly sees the Sun: it does not suit this orbit, and `areaNeeded` is only the least it would take. `darkestJd` is the day it sees it least */
    unfit: boolean; darkestJd: number;
    /** what the array must give in sunlight at the end of life (the mean over that day's daylight) */
    required: Fig;
    /** a square metre on that day, new and at the end of life */
    pBol: Fig; pEol: Fig; lifeFactor: Fig;
    /** the array needed, and the design's */
    areaNeeded: Fig; area: Fig;
    /** what the design's array gives in sunlight at the end of life, and its margin over the need (null with no load) */
    eolPower: Fig; margin: Fig | null;
    /** the battery the longest eclipse of the year needs at the design's depth of discharge, the design's, and how deep it is drained */
    batteryNeeded: Fig; battery: Fig; depth: Fig;
    /** cells on the top face: the battery carries the loads near dawn and dusk too, so the three above are of the day that draws the most, not of the longest eclipse */
    topFace: boolean;
  };
  mass: { dry: Fig; propellant: Fig; wet: Fig };
  drag: { area: Fig; ballistic: Fig; problem: 'low' | 'high' | null };
  dv: {
    plan: DisposalPlan; engine: boolean;
    insertion: Fig; dragMakeupPerYear: Fig; nsskPerYear: Fig; ewskPerYear: Fig; stationKeepingPerYear: Fig;
    stationKeeping: Fig; disposal: Fig; required: Fig; available: Fig; margin: Fig;
    /** the propellant the budget burns (null with no engine); IADC's rise above GEO (graveyard only) */
    propellantNeeded: Fig | null; graveyardRise: Fig | null;
  };
  attitude: {
    radius: Fig; density: Fig; field: Fig;
    gravityGradient: Fig; solar: Fig; aero: Fig; magnetic: Fig;
    /** the disturbances together, all aligned (the gravity gradient left out when it is what holds the attitude) */
    total: Fig;
    wheelNeeded: Fig | null; biasNeeded: Fig | null; torquerDipole: Fig;
    /** the design's wheel over what is needed, null where no wheel is sized */
    wheelMargin: Fig | null;
  };
  link: {
    txGain: Fig; beamwidth: Fig | null; pointingLoss: Fig; eirp: Fig;
    range: Fig; pathLoss: Fig; rxGain: Fig; received: Fig; n0: Fig; ptOverN0: Fig; requiredPtOverN0: Fig; margin: Fig;
    /** the highest rate at `LINK_MARGIN_THRESHOLD` */
    maxRate: Fig;
    /** the longest pass, straight overhead, and the data it brings down at the design's rate; null in the geostationary ring (always in view) */
    passMax: Fig | null; dataPerPass: Fig | null;
  };
  camera: null | {
    altitude: Fig; gsd: Fig; offNadir: Fig; offNadirAlong: Fig; offNadirCross: Fig;
    diffraction: Fig; limitedBy: 'aperture' | 'pixels';
    fov: Fig; swath: Fig | null;
    /** a push-broom's rate before compression; null in the geostationary ring, where the ground does not slide by */
    dataRate: Fig | null;
  };
}

// ─── the templates ──────────────────────────────────────────────────────────

/** Each template's name and description keys (literals, for tests/i18n.test.ts); the catalogue's classes keep their `sat.<id>.name`. */
export const TEMPLATE_TEXT: Readonly<Record<string, { name: string; about: string }>> = {
  'rtaf-napa2': { name: 'build.sat.tpl.rtafNapa2', about: 'build.sat.tpl.rtafNapa2.about' },
  'gistda-theos2': { name: 'build.sat.tpl.gistdaTheos2', about: 'build.sat.tpl.gistdaTheos2.about' },
  thaicom8: { name: 'build.sat.tpl.thaicom8', about: 'build.sat.tpl.thaicom8.about' },
  sentinel2: { name: 'build.sat.tpl.sentinel2', about: 'build.sat.tpl.sentinel2.about' },
  goes16: { name: 'build.sat.tpl.goes16', about: 'build.sat.tpl.goes16.about' },
  galileo: { name: 'build.sat.tpl.galileo', about: 'build.sat.tpl.galileo.about' },
  smap: { name: 'build.sat.tpl.smap', about: 'build.sat.tpl.smap.about' },
  // the teaching designs from before S20 Phase 5
  napa2: { name: 'build.sat.tpl.napa2', about: 'build.sat.tpl.napa2.about' },
  theos2: { name: 'build.sat.tpl.theos2', about: 'build.sat.tpl.theos2.about' },
  earthObs: { name: 'sat.earthObs.name', about: 'build.sat.tpl.earthObs.about' },
  comsat: { name: 'sat.comsat.name', about: 'build.sat.tpl.comsat.about' },
  weather: { name: 'sat.weather.name', about: 'build.sat.tpl.weather.about' },
  navigation: { name: 'sat.navigation.name', about: 'build.sat.tpl.navigation.about' },
  science: { name: 'sat.science.name', about: 'build.sat.tpl.science.about' },
};

/** The headings the picker lists the templates under. */
export const TEMPLATE_GROUP: Readonly<Record<SatelliteTemplate['group'], string>> = {
  thai: 'build.sat.tpl.group.thai', world: 'build.sat.tpl.group.world', earlier: 'build.sat.tpl.group.earlier',
};

/**
 * An orbit preset (src/data/orbits.ts) as a design's orbit, placed as
 * `presetOrbit` places it (src/orbit/presets.ts): a sun-synchronous preset
 * keeps the flag and its local time (the inclination stored is J2's for the
 * size, which `designOrbit` works out again), a launch site's is due east
 * from Cape Canaveral, a fixed node keeps its right ascension.
 */
export function presetDesignOrbit(id: string): SatelliteDesign['orbit'] {
  const spec = ORBIT_PRESETS.find((o) => o.id === id);
  if (!spec) throw new Error(`Unknown orbit preset ${id}`);
  const sso = spec.inclination === 'sso';
  const orbit: SatelliteDesign['orbit'] = {
    perigee: spec.perigee, apogee: spec.apogee, sso,
    inclination: sso ? ssoInclinationDeg(spec.perigee, spec.apogee) ?? 90 : spec.inclination === 'site' ? SITE_INCLINATION_DEG : spec.inclination as number,
  };
  if (sso && spec.raanMode === 'ltan' && spec.ltan !== undefined) orbit.ltan = spec.ltan;
  if (!sso && spec.raanMode === 'fixed' && spec.raan !== undefined) orbit.raan = spec.raan;
  return orbit;
}

/** J2's sun-synchronous inclination for these apsides, deg, rounded to 0.001°; null where none exists. */
export function ssoInclinationDeg(perigee: number, apogee: number): number | null {
  const i = sunSynchronousInclination(apsidesToAE(perigee, apogee));
  return i === null ? null : Math.round((i / DEG) * 1000) / 1000;
}

/** A copy that keeps an emptied box's NaN, which JSON would turn into null: the yearly loss (`followLoss`) has to know it again. */
const clone = <T>(v: T): T => structuredClone(v);

/** A new design from template `templateId`, with its own id and the name given. */
export function designFromTemplate(templateId: string, id: string, name: string): SatelliteDesign {
  const tpl = satelliteTemplateById(templateId);
  if (!tpl) throw new Error(`Unknown satellite template ${templateId}`);
  // a sun-synchronous orbit starts with J2's inclination for its size, worked out here: within 0.06° of the published one, which its source quotes
  return syncOrbit({
    id, name, template: tpl.id, kind: tpl.kind,
    orbit: clone(tpl.orbit ?? presetDesignOrbit(tpl.typicalOrbit)),
    ...clone(tpl.design),
  });
}

/** A new design's id: unique enough in one browser, and not a template's. */
export const newSatelliteId = (): string => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// ─── the fields a student edits ─────────────────────────────────────────────

/** How a field's number is shown, and its unit on screen. */
export type FieldUnit =
  | 'km' | 'deg' | 'h' | 'years' | 'kg' | 'm' | 'm2' | 'W' | 'Wh' | 'percent' | 'N' | 's' | 'ms'
  | 'kgm2' | 'Nms' | 'Am2' | 'GHz' | 'dB' | 'Mbps' | 'K' | 'um' | 'count' | 'bits' | 'plain';

/** Stored (SI, or the design's degrees, hours and Wh) × `SHOWN` is what the box shows. */
export const SHOWN: Readonly<Record<FieldUnit, number>> = {
  km: 1e-3, deg: 1, h: 1, years: 1, kg: 1, m: 1, m2: 1, W: 1, Wh: 1, percent: 100, N: 1, s: 1, ms: 1,
  kgm2: 1, Nms: 1, Am2: 1, GHz: 1e-9, dB: 1, Mbps: 1e-6, K: 1, um: 1e6, count: 1, bits: 1, plain: 1,
};

export type FieldGroup = 'orbit' | 'bus' | 'power' | 'propulsion' | 'adcs' | 'comms' | 'payload';

export interface SatelliteField {
  /** its path in the design, `power.arrayArea` */
  path: string;
  /** the label's dictionary key */
  key: string;
  group: FieldGroup;
  unit: FieldUnit;
  /** the checker's bounds, stored units (config/satellite-design.ts `SATELLITE_LIMITS`) */
  min: number;
  max: number;
  /** a step of the box's arrows and the decimals it shows, in the units shown */
  step: number;
  digits: number;
  /** shown at the Explore level too (the rest at the Engineer level's bench only) */
  explore?: true;
  integer?: true;
}

const L = SATELLITE_LIMITS;
const fld = (path: string, key: string, group: FieldGroup, unit: FieldUnit, [min, max]: readonly [number, number], step: number, digits: number,
  more: { explore?: true; integer?: true } = {}): SatelliteField => ({ path, key, group, unit, min, max, step, digits, ...more });

/**
 * Every number a design has, in the order the screen lists them, with the
 * checker's bounds. The keys are literals (tests/i18n.test.ts finds each one).
 */
export const SATELLITE_FIELDS: readonly SatelliteField[] = [
  fld('orbit.perigee', 'build.sat.f.perigee', 'orbit', 'km', L.perigee, 10, 0, { explore: true }),
  fld('orbit.apogee', 'build.sat.f.apogee', 'orbit', 'km', L.apogee, 10, 0, { explore: true }),
  fld('orbit.inclination', 'build.sat.f.inclination', 'orbit', 'deg', [0, 180], 0.1, 2, { explore: true }),
  fld('orbit.ltan', 'build.sat.f.ltan', 'orbit', 'h', [0, 24], 0.25, 2, { explore: true }),
  fld('orbit.raan', 'build.sat.f.raan', 'orbit', 'deg', [0, 360], 1, 1),
  fld('lifeYears', 'build.sat.f.life', 'orbit', 'years', L.lifeYears, 1, 1, { explore: true }),
  fld('bus.dryMass', 'build.sat.f.dryMass', 'bus', 'kg', L.dryMass, 1, 1, { explore: true }),
  fld('bus.size.width', 'build.sat.f.width', 'bus', 'm', L.edge, 0.1, 3),
  fld('bus.size.height', 'build.sat.f.height', 'bus', 'm', L.edge, 0.1, 3),
  fld('bus.size.depth', 'build.sat.f.depth', 'bus', 'm', L.edge, 0.1, 3),
  fld('bus.cd', 'build.sat.f.cd', 'bus', 'plain', L.cd, 0.1, 2),
  fld('bus.cr', 'build.sat.f.cr', 'bus', 'plain', L.cr, 0.1, 2),
  fld('power.payloadW', 'build.sat.f.payloadW', 'power', 'W', L.load, 1, 1, { explore: true }),
  fld('power.busW', 'build.sat.f.busW', 'power', 'W', L.load, 1, 1, { explore: true }),
  fld('power.arrayArea', 'build.sat.f.arrayArea', 'power', 'm2', L.arrayArea, 0.01, 3, { explore: true }),
  fld('power.cellEff', 'build.sat.f.cellEff', 'power', 'percent', L.cellEff, 0.5, 1),
  fld('power.Id', 'build.sat.f.Id', 'power', 'percent', L.Id, 1, 0),
  fld('power.degPerYear', 'build.sat.f.degPerYear', 'power', 'percent', L.degPerYear, 0.1, 2),
  fld('power.batteryWh', 'build.sat.f.batteryWh', 'power', 'Wh', L.batteryWh, 1, 0, { explore: true }),
  fld('power.dod', 'build.sat.f.dod', 'power', 'percent', L.dod, 1, 0),
  fld('power.batteryEff', 'build.sat.f.batteryEff', 'power', 'percent', L.batteryEff, 1, 0),
  fld('propulsion.thrust', 'build.sat.f.thrust', 'propulsion', 'N', L.thrust, 1, 2),
  fld('propulsion.isp', 'build.sat.f.isp', 'propulsion', 's', L.isp, 1, 0),
  fld('propulsion.propellant', 'build.sat.f.propellant', 'propulsion', 'kg', L.propellant, 1, 1, { explore: true }),
  fld('propulsion.insertionDv', 'build.sat.f.insertionDv', 'propulsion', 'ms', L.insertionDv, 10, 1),
  fld('adcs.pointingDeg', 'build.sat.f.pointing', 'adcs', 'deg', L.pointingDeg, 0.01, 3),
  fld('adcs.inertia.0', 'build.sat.f.inertiaX', 'adcs', 'kgm2', L.inertia, 1, 4),
  fld('adcs.inertia.1', 'build.sat.f.inertiaY', 'adcs', 'kgm2', L.inertia, 1, 4),
  fld('adcs.inertia.2', 'build.sat.f.inertiaZ', 'adcs', 'kgm2', L.inertia, 1, 4),
  fld('adcs.wheelH', 'build.sat.f.wheelH', 'adcs', 'Nms', L.wheelH, 0.01, 3),
  fld('adcs.residualDipole', 'build.sat.f.dipole', 'adcs', 'Am2', L.residualDipole, 0.01, 3),
  fld('adcs.cpOffset', 'build.sat.f.cpOffset', 'adcs', 'm', L.cpOffset, 0.01, 3),
  fld('comms.txPowerW', 'build.sat.f.txPower', 'comms', 'W', L.txPowerW, 0.5, 2, { explore: true }),
  fld('comms.frequency', 'build.sat.f.frequency', 'comms', 'GHz', L.frequency, 0.1, 3),
  fld('comms.txAntennaD', 'build.sat.f.txAntenna', 'comms', 'm', L.txAntennaD, 0.05, 2),
  fld('comms.lineLoss', 'build.sat.f.lineLoss', 'comms', 'dB', L.lineLoss, 0.1, 2),
  fld('comms.dataRate', 'build.sat.f.dataRate', 'comms', 'Mbps', L.dataRate, 1, 4, { explore: true }),
  fld('comms.requiredEbN0', 'build.sat.f.ebN0', 'comms', 'dB', L.requiredEbN0, 0.1, 2),
  fld('comms.minElDeg', 'build.sat.f.minEl', 'comms', 'deg', L.minElDeg, 1, 0),
  fld('comms.rxAntennaD', 'build.sat.f.rxAntenna', 'comms', 'm', L.rxAntennaD, 0.5, 2),
  fld('comms.rxNoiseK', 'build.sat.f.rxNoise', 'comms', 'K', L.rxNoiseK, 10, 1),
  fld('comms.losses', 'build.sat.f.losses', 'comms', 'dB', L.losses, 0.1, 2),
  fld('payload.focalLength', 'build.sat.f.focal', 'payload', 'm', L.focalLength, 0.01, 3, { explore: true }),
  fld('payload.pixelPitch', 'build.sat.f.pitch', 'payload', 'um', L.pixelPitch, 0.1, 2),
  fld('payload.pixels', 'build.sat.f.pixels', 'payload', 'count', L.pixels, 100, 0, { explore: true, integer: true }),
  fld('payload.aperture', 'build.sat.f.aperture', 'payload', 'm', L.aperture, 0.01, 3),
  fld('payload.bits', 'build.sat.f.bits', 'payload', 'bits', L.bits, 1, 0, { integer: true }),
  // the wavelength the aperture must resolve (optional in a design: absent, 550 nm, an estimate; the integration of D06 and D07)
  fld('payload.wavelength', 'build.sat.f.wavelength', 'payload', 'um', L.wavelength, 0.01, 3),
];

export const fieldByPath = (path: string): SatelliteField | undefined => SATELLITE_FIELDS.find((x) => x.path === path);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The value at `path` in a design (`adcs.inertia.1`), or undefined where there is none (no engine, no camera). */
export function valueAt(design: SatelliteDesign, path: string): unknown {
  let at: unknown = design;
  for (const part of path.split('.')) {
    if (at === null || typeof at !== 'object') return undefined;
    at = (at as Obj)[part];
  }
  return at;
}

/**
 * Set the number at `path` (stored units) in a copy of the design; an empty
 * box is NaN, which the checker refuses by name. An orbit that is
 * sun-synchronous keeps its stored inclination J2's for its size, as
 * `designOrbit` flies it.
 */
export function withValue(design: SatelliteDesign, path: string, value: number): SatelliteDesign {
  const next = clone(design);
  const parts = path.split('.');
  let at: Obj = next as unknown as Obj;
  for (const part of parts.slice(0, -1)) {
    const inner = at[part];
    if (!isObj(inner) && !Array.isArray(inner)) return design;
    at = inner as Obj;
  }
  at[parts[parts.length - 1]] = value;
  return followLoss(design, syncOrbit(next));
}

/** A sun-synchronous design's stored inclination brought to J2's for its size (where one exists and the apsides are numbers). */
export function syncOrbit(design: SatelliteDesign): SatelliteDesign {
  const o = design.orbit;
  if (o.sso && Number.isFinite(o.perigee) && Number.isFinite(o.apogee) && o.apogee >= o.perigee && o.perigee > -R_EARTH) {
    const i = ssoInclinationDeg(o.perigee, o.apogee);
    if (i !== null) o.inclination = i;
  }
  return design;
}

/**
 * A copy with the orbit sun-synchronous or not: on, the local time kept or
 * 10:30 a.m. at the descending node; off, the local time dropped, so the node
 * is at the right ascension the design is given (0 until one is typed on the
 * bench's Power tab), not where the local time put it.
 */
export function withSso(design: SatelliteDesign, sso: boolean): SatelliteDesign {
  const next = clone(design);
  next.orbit.sso = sso;
  if (sso && next.orbit.ltan === undefined) next.orbit.ltan = 22.5;
  if (sso) delete next.orbit.raan;
  else delete next.orbit.ltan;
  return followLoss(design, syncOrbit(next));
}

/** A copy with an engine (the template's, else a small hydrazine one: estimates) or none. */
export function withEngine(design: SatelliteDesign, on: boolean): SatelliteDesign {
  const next = clone(design);
  if (!on) next.propulsion = null;
  else if (!next.propulsion) {
    const tpl = satelliteTemplateById(design.template)?.design.propulsion;
    next.propulsion = tpl ? clone(tpl) : { thrust: 1, isp: 223, propellant: Math.max(0.1, Math.round(design.bus.dryMass * 0.05 * 10) / 10) };
  }
  return next;
}

/** A copy with a camera (the template's, else O04's example: estimates) or none. */
export function withCamera(design: SatelliteDesign, on: boolean): SatelliteDesign {
  if (!on) return { ...restPayload(clone(design), false), payload: null };
  const next = clone(design);
  if (!next.payload) {
    const from = satelliteTemplateById(design.template)?.design, tpl = from?.payload;
    // the template's camera comes back with its own rule for the shadow; any other works by day only, and its load rests there
    if (!tpl || from!.power.payloadInEclipse === false) next.power.payloadInEclipse = false;
    next.payload = tpl ? clone(tpl) : { focalLength: 16.1, pixelPitch: 13e-6, pixels: 20_600, aperture: 0.9, bits: 12, wavelength: DIFFRACTION_WAVELENGTH };
  }
  return next;
}

/** A copy with one of the design's choices (a menu, not a number) set. */
export function withChoice(design: SatelliteDesign, which: 'mount' | 'regulation' | 'payloadInEclipse' | 'mode' | 'station', value: string): SatelliteDesign {
  const next = clone(design);
  if (which === 'mount' && Object.hasOwn(MOUNT_FACTOR, value)) next.power.mount = value as ArrayMount;
  else if (which === 'payloadInEclipse' && (value === 'on' || value === 'off')) return restPayload(next, value === 'off');
  else if (which === 'regulation' && (value === 'DET' || value === 'PPT')) next.power.regulation = value;
  else if (which === 'mode' && (value === 'gravityGradient' || value === 'spin' || value === 'threeAxis')) next.adcs.mode = value;
  else if (which === 'station' && STATIONS.some((s) => s.id === value)) next.comms.station = value;
  return next;
}

/**
 * Where a design's number comes from (Principle 4): the template's source,
 * unchanged (`sourced`, with the source's text); the template's figure with
 * no source, or one its sources give only for a class (`estimate`, with why
 * it has that value and the source where there is one); what the requirements
 * page set in the design it opened (`required`); a sun-synchronous orbit's
 * inclination, which the page works out again when the height changes
 * (`follows`); or the student's own (`yours`).
 */
export type FieldOrigin =
  | { kind: 'sourced'; source: string } | { kind: 'estimate'; why: EstimateKind; source?: string } | { kind: 'required' } | { kind: 'follows' } | { kind: 'yours' };

/** The value at `path` as the design is read: a payload no one rests in the shadow (an absent field) works there. */
export const readAt = (design: SatelliteDesign, path: string): unknown =>
  (path === 'power.payloadInEclipse' ? design.power.payloadInEclipse !== false : valueAt(design, path));

/** Whether the inclination is the one the page works out for the height (`syncOrbit`), to the 0.001° it is rounded to. */
function inclinationWorkedOut({ orbit: o }: SatelliteDesign): boolean {
  const i = o.sso ? ssoInclinationDeg(o.perigee, o.apogee) : null;
  return i !== null && sameValue(o.inclination, i, 1e-3);
}

/** Why a box the design leaves empty is empty: an orbit along the equator has no node, and no burn into place is counted; any other is read at a value of this page's. */
const emptyWhy = (design: SatelliteDesign, path: string): EstimateKind =>
  (path === 'propulsion.insertionDv' || (path === 'orbit.raan' && design.orbit.inclination === 0) ? 'leftEmpty' : 'chosen');

/** Two values of a design the same: numbers to 1e-9, or to `within`. */
const sameValue = (a: unknown, b: unknown, within = 0): boolean =>
  (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= Math.max(within, 1e-9 * Math.max(1, Math.abs(b))) : a === b);

export function fieldOrigin(design: SatelliteDesign, path: string): FieldOrigin {
  const now = readAt(design, path);
  // a sun-synchronous inclination is rounded to 0.001° when the design is next changed (`syncOrbit`)
  if (design.required && Object.hasOwn(design.required, path) && sameValue(now, design.required[path], path === 'orbit.inclination' && design.orbit.sso ? 1e-3 : 0)) return { kind: 'required' };
  const changed: FieldOrigin = { kind: path === 'orbit.inclination' && inclinationWorkedOut(design) ? 'follows' : 'yours' };
  const tpl = satelliteTemplateById(design.template);
  if (!tpl) return changed;
  const start = designFromTemplate(tpl.id, design.id, design.name);
  const same = sameValue(now, readAt(start, path));
  // the yearly loss follows the life and the orbit: while it is the rule's it is the rule's estimate, not a number the student gave
  const follows = path === 'power.degPerYear' && lossIsRules(design) && lossIsRules(start);
  if (!same && !follows) return changed;
  const source = tpl.sources[path];
  if (source !== undefined && !tpl.estimates?.includes(path)) return { kind: 'sourced', source };
  const why = tpl.why?.[path] ?? (now === undefined ? emptyWhy(design, path) : 'typical');
  // a node left empty over the equator, and the orbit since turned away from it: it is read at 0°, and the template's words are not on that
  if (why === 'leftEmpty' && emptyWhy(design, path) !== why) return { kind: 'estimate', why: emptyWhy(design, path) };
  return { kind: 'estimate', why, ...(source === undefined ? {} : { source }) };
}

// ─── the figures ────────────────────────────────────────────────────────────

/** How many revolutions `worstEclipseOf` keeps; a design changing its array does not walk the year again. */
const WORST_KEPT = 16;
const worstKept = new Map<string, WorstEclipse & { year: ArrayDay[] }>();

/**
 * The longest eclipse of the year from `jd` on the design's orbit
 * (`worstEclipse` over 365 days) and that year day by day (`eclipseYear`),
 * kept per orbit and date: they walk a revolution a day for a year, the one
 * figure here that takes time.
 */
export function worstEclipseOf(o: Orbit, jd: number): WorstEclipse & { year: ArrayDay[] } {
  const key = JSON.stringify([o.a, o.e, o.i, o.raan, o.argp, o.m0, o.jd0, jd]);
  const hit = worstKept.get(key);
  if (hit) return hit;
  const year = eclipseYear(o, jd, 365);
  const w = { ...worstEclipse(o, jd, 365, year), year };
  if (worstKept.size >= WORST_KEPT) worstKept.delete(worstKept.keys().next().value!);
  worstKept.set(key, w);
  return w;
}

/** Where the orbit lies, as IADC's protected regions divide it. */
export function orbitRegion(perigeeAlt: number, apogeeAlt: number, inclination: number): OrbitRegion {
  if (perigeeAlt >= GEO_ALTITUDE - GEO_RING.halfHeight && apogeeAlt <= GEO_ALTITUDE + GEO_RING.halfHeight && inclination <= GEO_RING.maxInclination) return 'geo';
  if (perigeeAlt < LEO_TOP) return 'leo';
  return 'other';
}

export interface FigureOptions {
  /** the ECSS level the air is read at (default moderate) */
  level?: EcssLevel;
}

/**
 * Every D06 figure of a design on Julian date `jd` (UTC), each with its unit.
 * The design must be sound (`satelliteDesignProblems` empty): this throws a
 * `RangeError` otherwise, as the cores do on figures they cannot take.
 */
export function designFigures(design: SatelliteDesign, jd: number, opts: FigureOptions = {}): SatelliteFigures {
  const issues = satelliteDesignProblems(design);
  if (issues.length) throw new RangeError(`not a sound design: ${issues[0].path} ${issues[0].message}`);
  const level = opts.level ?? DEFAULT_ACTIVITY_LEVEL;
  const o = designOrbit(design.orbit, jd);
  const facts = orbitFacts(o, true);
  const hP = facts.perigeeAlt, hA = facts.apogeeAlt, P = facts.nodalPeriod;
  const region = orbitRegion(hP, hA, o.i);
  const noSso = design.orbit.sso && ssoInclinationDeg(design.orbit.perigee, design.orbit.apogee) === null;

  // ── eclipse (A1): now, the year's worst, and SMAD's closed form at β = 0
  const beta = betaAngle(o, jd, true);
  const now = sampledEclipse(o, jd, P / 360);
  const worst = worstEclipseOf(o, jd);
  // SMAD's closed form is for a circle: read at the mean altitude where the orbit is nearly one (e < 0.005, NAPA-2's 520 × 540 km is 0.0015)
  const circular = o.e < 5e-3;
  const atBetaZero = circular ? eclipseDuration(o.a - R_EARTH, 0) : null;
  const cycles = worst.duration > 0 ? cyclesPerYear(P) : 0;

  // ── power (A1): the array on the day of the year that asks the most of it, the battery for the longest eclipse, at the end of life
  const pw = design.power;
  const { dayLoad, eclipseLoad } = loadsOf(pw);
  const { Xd, Xe } = PATH_EFFICIENCY[pw.regulation];
  const sized = sizePowerOverYear({
    ...pw, days: worst.year, worst: { jd: worst.jd, beta: worst.beta, eclipse: worst.duration, period: P, flux: solarFlux(worst.jd) },
    dayLoad, eclipseLoad, years: design.lifeYears, area: pw.arrayArea,
  });
  const { day } = sized;
  // what the mount really gets of the Sun that day: under `MIN_SUN` the area above is only the least it would take
  const share = sunOnMount(pw.mount, day.beta, (day.period - day.eclipse) / day.period, sized.side);
  const floored = share < MIN_SUN ? share / sized.k : 1;
  // the array carried over the one needed, so an array of just the area asked for has 0 and not a rounding below it
  const margin = sized.power <= 0 ? null : share < MIN_SUN ? sized.gives / sized.power - 1 : pw.arrayArea / sized.array.area - 1;
  const battery = pw.batteryWh * 3600;
  const depth = sized.drawn === 0 ? 0 : battery > 0 ? sized.drawn / battery : Infinity;

  // ── mass and drag area (A4)
  const wet = wetMass(design);
  const propellant = design.propulsion?.propellant ?? 0;
  const area = dragArea(design);
  const ballistic = ballisticCoefficient(design);

  // ── Δv (A4): held against drag or in the geostationary box, and left at the end
  const p = design.propulsion;
  const sc = lifetimeSpacecraft(design);
  const craft = p ? { mass: wet, propellant: p.propellant, isp: p.isp, thrust: p.thrust } : null;
  const makeup = p && region !== 'geo' ? dragMakeupPerYear(o, sc, levelActivity(level)) : 0;
  const nssk = p && region === 'geo' ? nsskPerYear(GEO_INCLINATION_DRIFT) : 0;
  const ewsk = p && region === 'geo' ? GEO_EWSK_PER_YEAR : 0;
  let plan: DisposalPlan, disposal = 0, rise: number | null = null;
  if (region === 'geo') {
    const g = graveyardRaise(design.bus.cr, area / design.bus.dryMass);
    rise = g.dh;
    plan = 'graveyard';
    disposal = p ? g.dv : 0;
  } else if (region === 'leo') {
    plan = p ? 'reentry' : 'decay';
    // at the apogee, the perigee from where it is down to Hull's 50 km: the difference of two lowerings from the circle there
    disposal = p ? perigeeLowerDv(hA, CONTROLLED_REENTRY_PERIGEE) - perigeeLowerDv(hA, hP) : 0;
  } else plan = 'none';
  const alloc = dvAllocation({ insertion: p?.insertionDv ?? 0, disposal, stationKeepingPerYear: makeup + nssk + ewsk, years: design.lifeYears }, craft);
  const propellantNeeded = p ? propellantFor(wet, alloc.required, p.isp) : null;

  // ── attitude (A2): worst-case disturbances, the hardware they size
  const ad = design.adcs;
  const rP = R_EARTH + hP;
  const iMax = Math.max(...ad.inertia), iMin = Math.min(...ad.inertia);
  const gg = gravityGradientTorque(rP, iMax, iMin, GG_SIZING_ANGLE);
  const { width, height, depth: dep } = design.bus.size;
  const sunlit = Math.max(width * height, width * dep, height * dep) + (hasWings(pw.mount) ? pw.arrayArea : 0);
  const solar = solarTorque(SOLAR_FLUX_1AU, sunlit, SUNLIT_REFLECTANCE, 0, ad.cpOffset);
  const rho = perigeeDensity(o, level);
  const aero = aeroTorque(rho, design.bus.cd, area, facts.vPerigee, ad.cpOffset);
  const field = dipoleField(rP);
  const magnetic = magneticTorque(ad.residualDipole, field);
  const total = (ad.mode === 'gravityGradient' ? 0 : gg) + solar + aero + magnetic;
  const wheelNeeded = ad.mode === 'threeAxis' ? wheelMomentumCyclic(total, P) : null;
  const biasNeeded = ad.mode === 'spin' ? biasMomentum(total, P, ad.pointingDeg * DEG) : null;
  const sized2 = wheelNeeded ?? biasNeeded;
  const wheelMargin = sized2 !== null && sized2 > 0 ? ad.wheelH / sized2 : null;

  // ── link (A3): the downlink at the worst range, the longest pass
  // the satellite's antenna, the station's and the path's figures, as D07 reads them too (src/design/satellite-link.ts)
  const c = design.comms;
  const dl = designDownlink(design);
  const { txGain, beamwidth, pointingLoss: pLoss, eirp: e, rxGain } = dl;
  const range = slantRange(R_EARTH + hA, c.minElDeg * DEG);
  const table = designControlTable({
    eirp: e, frequency: dl.frequency, range, rxGain, systemTemperature: dl.systemTemperature,
    losses: dl.losses, dataRate: c.dataRate, requiredEbN0: dl.requiredEbN0, implementationLoss: dl.implementationLoss,
  });
  const maxRate = maxDataRate(table.ptOverN0, c.requiredEbN0, LINK_MARGIN_THRESHOLD);
  const passMax = region === 'geo' ? null : maxPassDuration(P, footprintAngle(o.a, c.minElDeg * DEG));

  // ── camera (A3)
  let camera: SatelliteFigures['camera'] = null;
  const cam = design.payload;
  if (cam) {
    const gsd = offNadirGsd(hP, cam.pixelPitch, cam.focalLength, 0).along;
    const off = offNadirGsd(hP, cam.pixelPitch, cam.focalLength, OFF_NADIR_ANGLE);
    const diffraction = diffractionGsd(hP, cam.aperture, cameraWavelength(cam));
    const fov = 2 * Math.atan((cam.pixels * cam.pixelPitch) / (2 * cam.focalLength));
    const swath = swathWidth(hP, fov);
    camera = {
      altitude: f(hP, 'm'), gsd: f(gsd, 'm'), offNadir: f(OFF_NADIR_ANGLE, 'rad'), offNadirAlong: f(off.along, 'm'), offNadirCross: f(off.cross, 'm'),
      diffraction: f(diffraction, 'm'), limitedBy: printsOver('m', diffraction, gsd) ? 'aperture' : 'pixels',
      fov: f(fov, 'rad'), swath: swath === null ? null : f(swath, 'm'),
      dataRate: region === 'geo' ? null : f(imagingDataRate(cam.pixels, cam.bits, gsd, hP), 'bit/s'),
    };
  }

  return {
    jd, level,
    orbit: {
      perigee: f(hP, 'm'), apogee: f(hA, 'm'), inclination: f(o.i, 'rad'), semiMajorAxis: f(o.a, 'm'), eccentricity: f(o.e, 'count'),
      period: f(facts.period, 's'), nodalPeriod: f(P, 's'), revsPerDay: f(facts.revsPerDay, 'per-day'), region, noSso,
    },
    eclipse: {
      beta: f(beta, 'rad'), now: f(now.duration, 's'), nowFraction: f(now.fraction, 'fraction'),
      worst: f(worst.duration, 's'), worstFraction: f(worst.fraction, 'fraction'), worstBeta: f(worst.beta, 'rad'), worstJd: worst.jd,
      atBetaZero: atBetaZero === null ? null : f(atBetaZero, 's'), cyclesPerYear: f(cycles, 'per-year'),
    },
    power: {
      load: f(dayLoad, 'W'), eclipseLoad: f(eclipseLoad, 'W'), Xd: f(Xd, 'fraction'), Xe: f(Xe, 'fraction'),
      arrayJd: day.jd, beta: f(day.beta, 'rad'), daylight: f(day.period - day.eclipse, 's'), eclipse: f(day.eclipse, 's'), flux: f(day.flux, 'W/m2'), sun: f(share, 'fraction'),
      unfit: sized.unfit, darkestJd: sized.darkest.jd,
      required: f(sized.power, 'W'), pBol: f(sized.array.pBol * floored, 'W/m2'), pEol: f(sized.array.pEol * floored, 'W/m2'), lifeFactor: f(sized.array.lifeFactor, 'fraction'),
      areaNeeded: f(sized.array.area, 'm2'), area: f(pw.arrayArea, 'm2'), eolPower: f(sized.gives, 'W'), margin: margin === null ? null : f(margin, 'fraction'),
      batteryNeeded: f(sized.battery, 'J'), battery: f(battery, 'J'), depth: f(depth, 'fraction'), topFace: pw.mount === 'zenith',
    },
    mass: { dry: f(design.bus.dryMass, 'kg'), propellant: f(propellant, 'kg'), wet: f(wet, 'kg') },
    drag: { area: f(area, 'm2'), ballistic: f(ballistic, 'm2/kg'), problem: ballisticProblem(ballistic) },
    dv: {
      plan, engine: !!p,
      insertion: f(alloc.insertion, 'm/s'), dragMakeupPerYear: f(makeup, 'm/s/yr'), nsskPerYear: f(nssk, 'm/s/yr'), ewskPerYear: f(ewsk, 'm/s/yr'),
      stationKeepingPerYear: f(alloc.stationKeepingPerYear, 'm/s/yr'), stationKeeping: f(alloc.stationKeeping, 'm/s'),
      disposal: f(alloc.disposal, 'm/s'), required: f(alloc.required, 'm/s'), available: f(alloc.available, 'm/s'), margin: f(alloc.margin, 'm/s'),
      propellantNeeded: propellantNeeded === null ? null : f(propellantNeeded, 'kg'), graveyardRise: rise === null ? null : f(rise, 'm'),
    },
    attitude: {
      radius: f(rP, 'm'), density: f(rho, 'kg/m3'), field: f(field, 'T'),
      gravityGradient: f(gg, 'N·m'), solar: f(solar, 'N·m'), aero: f(aero, 'N·m'), magnetic: f(magnetic, 'N·m'), total: f(total, 'N·m'),
      wheelNeeded: wheelNeeded === null ? null : f(wheelNeeded, 'N·m·s'), biasNeeded: biasNeeded === null ? null : f(biasNeeded, 'N·m·s'),
      torquerDipole: f(torquerDipole(total, field), 'A·m2'), wheelMargin: wheelMargin === null ? null : f(wheelMargin, 'ratio'),
    },
    link: {
      txGain: f(txGain, 'dBi'), beamwidth: beamwidth === null ? null : f(beamwidth, 'rad'), pointingLoss: f(pLoss, 'dB'), eirp: f(e, 'dBW'),
      range: f(range, 'm'), pathLoss: f(table.pathLoss, 'dB'), rxGain: f(rxGain, 'dBi'), received: f(table.received, 'dBW'), n0: f(table.n0, 'dBW/Hz'),
      ptOverN0: f(table.ptOverN0, 'dB-Hz'), requiredPtOverN0: f(table.requiredPtOverN0, 'dB-Hz'), margin: f(table.margin, 'dB'),
      maxRate: f(maxRate, 'bit/s'), passMax: passMax === null ? null : f(passMax, 's'), dataPerPass: passMax === null ? null : f(passMax * c.dataRate, 'bit'),
    },
    camera,
  };
}

// ─── what the builder says ──────────────────────────────────────────────────

/** A sentence's number, a word to translate, what a box takes (its field's path), or a word that is data. */
export type SatValue = Fig | { key: string } | { range: string } | string;

export type SatLevel = 'fail' | 'warn' | 'note';

/** A sentence as a key and its numbers (src/design/warning-text.ts's pattern): the screen says it (src/ui/build/satellite-text.ts). */
export interface SatText {
  key: string;
  level: SatLevel;
  values: Record<string, SatValue>;
  /** a technical detail shown as it is, not translated: the checker's path and message */
  detail?: string;
}

/** An issue's field as `SATELLITE_FIELDS` names it (`adcs.inertia[1]` is `adcs.inertia.1`). */
export const issuePath = (i: SatelliteDesignIssue): string => i.path.replace(/\[(\d+)\]/g, '.$1');

/** Whether an issue is of one box alone, whose own range answers it. */
export const outOfRange = (i: SatelliteDesignIssue): boolean => /^must be (a finite number|at least|at most|above|a whole number)/.test(i.message);

/** The issues to say: a dry mass past its own range takes the propellant with it, and that one goes when the mass is put right. */
export const toldIssues = (issues: readonly SatelliteDesignIssue[]): SatelliteDesignIssue[] =>
  issues.filter((i) => i.path !== 'propulsion.propellant' || outOfRange(i) || !issues.some((x) => x.path === 'bus.dryMass'));

/**
 * What is wrong with a design that the checker refuses, as sentences: the
 * field's name and the range it takes, or what it does not agree with, and
 * the checker's own words as detail where those do not say it.
 */
export function problemTexts(issues: readonly SatelliteDesignIssue[]): SatText[] {
  return toldIssues(issues).slice(0, 6).map((i): SatText => {
    const path = issuePath(i), field = fieldByPath(path);
    if (path === 'name') return { key: 'build.sat.warn.name', level: 'fail', values: {} };
    if (!field) return { key: 'build.sat.warn.invalid', level: 'fail', values: {}, detail: i.path ? `${i.path} ${i.message}` : i.message };
    if (outOfRange(i)) return { key: 'build.sat.warn.range', level: 'fail', values: { field: { key: field.key }, range: { range: path } } };
    if (path === 'orbit.apogee') return { key: 'build.sat.warn.apsides', level: 'fail', values: {} };
    if (path === 'propulsion.propellant') {
      return { key: 'build.sat.warn.tanks', level: 'fail', values: { share: { value: SATELLITE_LIMITS.propellantFraction, unit: 'fraction' }, max: { value: CRAFT_LIMITS.mass.max, unit: 'kg' } } };
    }
    return { key: 'build.sat.warn.field', level: 'fail', values: { field: { key: field.key } }, detail: `${i.path} ${i.message}` };
  });
}

/** The units whose figures a check sets against each other. */
export type CheckedUnit = 'fraction' | 'dB' | 'J' | 'W' | 'm/s' | 'N·m·s' | 'm';

/**
 * A figure that a check compares, as the page prints it: to `digits` decimals,
 * in percent, Wh or its own unit, and as a number × 10 to the `exponent` where
 * it would need many zeros, or in km (`sayFig`, src/ui/build/satellite-text.ts,
 * takes both from here, and halves are rounded as it rounds them). The checks
 * on the array, the battery, the Δv, the link, the wheel and the camera's
 * aperture compare these. The requirements page sizes a transmitter to 3 dB by
 * turning the link round, and the bench then finds 3 dB less 1.4e-14; an array
 * sized for 440 km gives 0.3 W too little at 439. Neither is a fault that a
 * sentence could show, as it would say that 3.0 dB is under 3.0 dB. The design
 * lessons hold the unrounded figure to their bounds (`withinDesignBound`,
 * src/lessons/design-lesson.ts) and show as many decimals as tell the two apart.
 */
export function printed({ value, unit }: { value: number; unit: CheckedUnit }): { shown: number; digits: number; exponent: number } {
  const v = unit === 'fraction' ? value * 100 : unit === 'J' ? value / 3600 : value, size = Math.abs(v);
  const exponent = unit === 'm' ? (size >= 1000 ? 3 : 0) : unit === 'N·m·s' && v !== 0 && (size < 0.01 || size >= 1e6) ? Math.floor(Math.log10(size)) : 0;
  let digits = 1;
  if (!Number.isFinite(v)) return { shown: v, digits, exponent };
  if (unit === 'W') digits = size < 10 ? 2 : size < 100 ? 1 : 0;
  else if (unit === 'J') digits = v >= 10 ? 0 : 1;
  else if (unit === 'N·m·s') digits = exponent === 0 && size < 1 ? 3 : 2;
  else if (unit === 'm') { const n = size / 10 ** exponent; digits = n >= 100 ? 0 : n >= 10 ? 1 : 2; }
  const text = (v / 10 ** exponent).toLocaleString('en', { maximumFractionDigits: digits, useGrouping: false });
  return { shown: Number(`${text}e${exponent}`), digits, exponent };
}
/** Whether `a` is more than `b` as they are printed. */
export const printsOver = (unit: CheckedUnit, a: number, b: number): boolean => printed({ value: a, unit }).shown > printed({ value: b, unit }).shown;

/**
 * What the figures say is wrong or thin, as sentences: will not work
 * (`fail`), may work but something is short (`warn`). The notes on what is
 * an estimate are `estimateTexts`.
 */
export function satelliteChecks(design: SatelliteDesign, fig: SatelliteFigures): SatText[] {
  const out: SatText[] = [];
  const fl = (value: number, unit: FigUnit): Fig => ({ value, unit });
  if (fig.orbit.perigee.value < 200e3) out.push({ key: 'build.sat.warn.lowPerigee', level: 'warn', values: { h: fig.orbit.perigee } });
  if (fig.orbit.noSso) out.push({ key: 'build.sat.warn.noSso', level: 'warn', values: { i: fl(design.orbit.inclination * DEG, 'rad') } });
  const pw = fig.power;
  if (pw.unfit) out.push({ key: 'build.sat.warn.mount', level: 'fail', values: { date: jdDate(pw.darkestJd), sun: fl(MIN_SUN, 'fraction') } });
  else if (printsOver('W', pw.required.value, pw.eolPower.value)) {
    out.push({ key: 'build.sat.warn.power', level: 'fail', values: { have: pw.eolPower, need: pw.required, area: pw.areaNeeded } });
  }
  // cells on the top face leave their battery the loads near dawn and dusk too, on the day that draws the most
  const up = pw.topFace;
  if (pw.depth.value > 1 && printsOver('J', pw.batteryNeeded.value, pw.battery.value)) out.push({ key: up ? 'build.sat.warn.batteryUp' : 'build.sat.warn.battery', level: 'fail', values: { need: pw.batteryNeeded, have: pw.battery } });
  else if (printsOver('fraction', pw.depth.value, design.power.dod)) {
    out.push({ key: up ? 'build.sat.warn.batteryDeepUp' : 'build.sat.warn.batteryDeep', level: 'warn', values: { depth: pw.depth, dod: fl(design.power.dod, 'fraction'), need: pw.batteryNeeded } });
  }
  // the top face's share of the Sun is a circle's (`sunOnMount`), good to an eccentricity of about 0.02
  if (up && fig.orbit.eccentricity.value > 0.02) out.push({ key: 'build.sat.warn.eccentricUp', level: 'warn', values: {} });
  const dv = fig.dv;
  if (dv.engine && printsOver('m/s', dv.required.value, dv.available.value)) {
    // the two print at least 0.1 m/s apart, so what is missing is never "0.0"
    out.push({ key: 'build.sat.warn.dv', level: 'warn', values: { available: dv.available, required: dv.required, short: fl(Math.max(-dv.margin.value, 0.1), 'm/s') } });
  }
  if (!dv.engine && fig.orbit.region === 'geo') out.push({ key: 'build.sat.warn.geoNoEngine', level: 'warn', values: { dh: dv.graveyardRise! } });
  const ln = fig.link;
  if (printsOver('dB', LINK_MARGIN_THRESHOLD, ln.margin.value)) {
    out.push({
      key: ln.margin.value < 0 ? 'build.sat.warn.linkNone' : 'build.sat.warn.linkThin', level: ln.margin.value < 0 ? 'fail' : 'warn',
      values: { margin: ln.margin, rate: fl(design.comms.dataRate, 'bit/s'), floor: fl(LINK_MARGIN_THRESHOLD, 'dB'), max: ln.maxRate },
    });
  }
  const momentum = fig.attitude.wheelNeeded ?? fig.attitude.biasNeeded;
  if (momentum && printsOver('N·m·s', momentum.value, design.adcs.wheelH)) {
    out.push({ key: 'build.sat.warn.wheel', level: 'warn', values: { have: fl(design.adcs.wheelH, 'N·m·s'), need: momentum } });
  }
  if (fig.drag.problem) {
    out.push({ key: fig.drag.problem === 'low' ? 'build.sat.warn.ballisticLow' : 'build.sat.warn.ballisticHigh', level: 'warn', values: { b: fig.drag.ballistic } });
  }
  const cam = fig.camera;
  if (cam && design.payload) {
    if (cam.limitedBy === 'aperture') {
      out.push({ key: 'build.sat.warn.aperture', level: 'warn', values: { d: fl(design.payload.aperture, 'm'), diff: cam.diffraction, gsd: cam.gsd } });
    }
    if (cam.swath === null) out.push({ key: 'build.sat.warn.swathHorizon', level: 'warn', values: {} });
    if (cam.dataRate && cam.dataRate.value > design.comms.dataRate) {
      // what imaging satellites do: pictures wait on board for a pass (a note, not a fault)
      out.push({ key: 'build.sat.warn.cameraRate', level: 'note', values: { camera: cam.dataRate, link: fl(design.comms.dataRate, 'bit/s') } });
    }
  }
  return out;
}

/**
 * What in the figures is an estimate or a simplification, said so they are
 * not taken for data (Principle 4). The drag area's line says the same area
 * drives sunlight pressure (map risk R8).
 */
export function estimateTexts(design: SatelliteDesign, fig: SatelliteFigures): SatText[] {
  const out: SatText[] = [
    { key: 'build.sat.est.dragArea', level: 'note', values: { area: fig.drag.area, b: fig.drag.ballistic } },
    { key: fig.power.topFace ? 'build.sat.est.powerUp' : 'build.sat.est.power', level: 'note', values: { date: jdDate(fig.power.arrayJd) } },
    { key: 'build.sat.est.arrayError', level: 'note', values: {} },
    { key: 'build.sat.est.torques', level: 'note', values: { level: { key: LEVEL_KEY[fig.level] } } },
    { key: 'build.sat.est.link', level: 'note', values: {} },
  ];
  if (fig.eclipse.cyclesPerYear.value > 0) out.push({ key: 'build.sat.est.cycles', level: 'note', values: { n: fig.eclipse.cyclesPerYear } });
  if (!fig.dv.engine && fig.orbit.region === 'leo') out.push({ key: 'build.sat.est.noEngine', level: 'note', values: {} });
  if (fig.dv.plan === 'reentry') out.push({ key: 'build.sat.est.reentry', level: 'note', values: {} });
  if (fig.orbit.region === 'geo' && fig.dv.engine) out.push({ key: 'build.sat.est.geoKeeping', level: 'note', values: {} });
  if (design.payload) out.push({ key: 'build.sat.est.camera', level: 'note', values: {} });
  if (fig.orbit.eccentricity.value >= 5e-3) out.push({ key: 'build.sat.est.eccentric', level: 'note', values: {} });
  return out;
}

/** The ECSS levels' names (literals). */
export const LEVEL_KEY: Readonly<Record<EcssLevel, string>> = { low: 'life.activity.low', moderate: 'life.activity.moderate', high: 'life.activity.high' };

// ─── the hand-off to the Orbit section ──────────────────────────────────────

/**
 * The design, in its orbit on `jd`, as the S03 hand-off the Orbit section
 * takes (C1's `handoffFromDesign`), with the drag area this builder shows
 * (`satelliteAreaCore.dragArea`): the lifetime analysis there flies the
 * design's mass, area, C_D and C_R. Null for a design the checker refuses or
 * the hand-off would not read back.
 */
export function designHandoff(design: SatelliteDesign, jd: number, label: string): OrbitHandoff | null {
  if (satelliteDesignProblems(design).length) return null;
  return handoffFromDesign(design, { jd, dragArea: satelliteAreaCore.dragArea, label });
}

// ─── the draft a browser keeps ──────────────────────────────────────────────

/** Where the Explore level's satellite designer keeps its draft (src/ui/build/satellite-level.ts). */
export const SATELLITE_DRAFT_KEY = 'orbitlab.build.satellite.v1';
const DRAFT_VERSION = 1;

/** The design on screen, the saved record it belongs to, and the default name it was given (so a language switch can give it again). */
export interface SatelliteDraft {
  design: SatelliteDesign;
  recordId: string | null;
  defaultName: string;
  /** the design date the figures were read on (`DesignDate`), kept with the draft; absent in a draft kept before it, which starts on today */
  date?: DesignDate;
}

// ─── the design date ────────────────────────────────────────────────────────

/**
 * The day a design's figures are read on, `YYYY-MM-DD` (UTC): its own epoch
 * (the integration of D06, Phase 4 stage 3; track B's open problem 3). The
 * figures depend on the date — the Sun's angle to the orbit sets the
 * eclipse and so the power, the air's density follows nothing here (an ECSS
 * level) — and they used to follow the Launch section's launch time, which
 * moves with the clock and with every mission loaded, so a design's figures
 * changed between visits. The builder holds its own date instead: shown,
 * editable, today unless set, and kept with the draft, so the same design
 * gives the same figures tomorrow. D07, the design lessons (T01) and their
 * checker (T02) pass their own date to `designFigures`.
 */
export type DesignDate = string;

const DESIGN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The Julian date (UTC) a design date starts on, or null when the text is not a real day of 1957–2200 (the ephemerides' span, and a typo's bound). */
export function designDateJd(date: string): number | null {
  const m = DESIGN_DATE.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (y < 1957 || y > 2200 || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return ms / 86400e3 + 2440587.5;
}

/** A moment's day as a design date (UTC). */
export const designDateOf = (at: Date): DesignDate => at.toISOString().slice(0, 10);

/** A Julian date's day (UTC) as a design date. */
export const jdDate = (jd: number): DesignDate => designDateOf(new Date((jd - 2440587.5) * 86400e3));

/**
 * Today as the student's calendar has it, as a design date: the local day,
 * not the UTC one, which before 07:00 in Bangkok or 10:00 in Vladivostok is
 * still yesterday. The figures are then read from that day's 0 h UTC, as for
 * any design date.
 */
export function todayDesignDate(now: Date = new Date()): DesignDate {
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** The first draft: NAPA-2, a Thai design small enough to change by hand. */
export const FIRST_TEMPLATE = 'rtaf-napa2';

export function keptSatelliteText(d: SatelliteDraft): string {
  return JSON.stringify({ v: DRAFT_VERSION, ...d });
}

/** Numbers JSON keeps as null (an empty box, NaN), put back as NaN so the checker names them. */
function nullsToNaN(v: unknown): unknown {
  if (v === null) return Number.NaN;
  if (Array.isArray(v)) return v.map(nullsToNaN);
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'propulsion' || k === 'payload' ? (x === null ? null : nullsToNaN(x)) : nullsToNaN(x)]));
  return v;
}

/**
 * The draft a browser kept (`keptSatelliteText`), or null when there is none
 * or it cannot be taken: another version's, a shape this version does not
 * know, a template it no longer has. A draft with a box left empty or a
 * number out of bounds is taken as it is — that is where the student left
 * it, and the checker says what is wrong.
 */
export function restoreKeptSatellite(text: string | null): SatelliteDraft | null {
  if (!text) return null;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isObj(raw) || raw.v !== DRAFT_VERSION || !isObj(raw.design) || typeof raw.defaultName !== 'string') return null;
  if (raw.recordId !== null && typeof raw.recordId !== 'string') return null;
  const design = nullsToNaN(raw.design) as SatelliteDesign;
  if (!satelliteTemplateById(String(design.template))) return null;
  const structural = satelliteDesignProblems(design).filter((i) => !/^must be (a finite number|at least|at most|above|a whole number)|^must not be below|^with the dry mass/.test(i.message));
  if (structural.length) return null;
  // the design date, where the draft kept one that is a day (a draft kept before it had none: today, the caller's)
  const date = typeof raw.date === 'string' && designDateJd(raw.date) !== null ? raw.date : undefined;
  return { design, recordId: raw.recordId, defaultName: raw.defaultName, ...(date ? { date } : {}) };
}

/** The templates, for a picker: id, kind and the name key. */
export function templateEntries(): { id: string; kind: SatelliteKind; nameKey: string; aboutKey: string }[] {
  return SATELLITE_TEMPLATES.map((t: SatelliteTemplate) => ({ id: t.id, kind: t.kind, nameKey: TEMPLATE_TEXT[t.id].name, aboutKey: TEMPLATE_TEXT[t.id].about }));
}

/**
 * The long-term propagator on the astro base (docs/development/plan/S20-WO.md, section 7, "The interface"):
 * the Cowell core (core.ts) in the base's types, the front the app calls (front.ts) in the old propagator's,
 * the density, the activity and NRLMSISE-00. The two layers each have a vector type: `V3` here is the front's
 * tuple, and `Vec3` the base's object type.
 */
export {
  DEFAULT_CONSTANTS, gcrfToTemeState, propagateCowell, secularRates, temeToGcrfState,
  type Body, type Constants, type CowellOptions, type CowellResult, type Drag, type EopAt, type Field, type Forces,
  type ShadowEventKind,
} from './core';
export {
  ALL_FORCES, REENTRY_ALTITUDE, dragRates, elementsOf, propagate, stateAt,
  type Elements, type ForceModel, type OrbitSample, type PropagationOptions, type PropagationResult, type Spacecraft,
  type V3,
} from './front';
export { meanFromOsc, oscFromMean } from './short-period';
export { TOP_OF_ATMOSPHERE, airDensity, heightKm, msisInput } from './density';
export {
  ECSS_LEVELS, indicesAt, indicesOver,
  type Activity, type DailyActivity, type EcssLevel, type Indices,
} from './activity';
export { MSIS_DEFAULT_SWITCHES, gtd7, gtd7d, msisDensity, type MsisInput, type MsisOutput } from './msis';
export type { State } from '../base/frames';
export type { Jd2 } from '../base/time';
export type { V3 as Vec3 } from '../base/geodesy';

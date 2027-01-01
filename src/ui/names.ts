/**
 * Localized display names for the data files.
 *
 * `src/data/*` is the single source of truth for the fleet, it is written in
 * English, and it is not owned by the design wave — but the i18n contract
 * applies to everything the user reads, and a Russian panel that says
 * "Notes: The crew/cargo launcher for Soyuz MS and Progress…" fails it.
 *
 * So every data string that reaches the screen is passed through
 * `localized()`: it looks up a dictionary key derived from the record's own
 * id and falls back to the English literal in the data file when there is no
 * entry. Nothing in `src/data` changes, a missing key degrades to the English
 * figure rather than to a raw key, and `tests/data-consistency.test.ts` keeps
 * the ids that form the keys stable.
 *
 * What is deliberately NOT translated, in any language: vehicle names
 * (`Soyuz-2.1a`, `Falcon 9 Block 5`), engine names (`RD-0110`, `Merlin 1D`),
 * country codes and orbit designations. Those are proper names; the Russian
 * and Thai press write them the same way.
 */
import { t } from '../i18n';
import type { SatelliteSpec, VehicleSpec } from '../types';
import type { SiteExtra } from '../data/sites';
import { SATELLITES } from '../data/satellites';
import { VEHICLES, vehicleDataId } from '../data/vehicles';
import type { LandingZoneSpec } from '../data/landing-zones';
import { RAD } from '../physics/constants';
import { aeroAngles, getNotation } from './notation';
import { faultKindName, faultTargetText, isFaultKind } from './fault-names';

/** A dictionary entry, or the English literal from the data file when there is none. */
export function localized(key: string, fallback: string): string {
  const s = t(key);
  return s === key ? fallback : s;
}

export const vehicleNotes = (v: VehicleSpec): string => localized(`vehicle.${v.id}.notes`, v.notes ?? '');
export const vehicleManufacturer = (v: VehicleSpec): string => localized(`vehicle.${v.id}.manufacturer`, v.manufacturer);
export const satelliteName = (s: SatelliteSpec): string => localized(`sat.${s.id}.name`, s.name);
export const siteName = (s: SiteExtra): string => localized(`site.${s.id}.name`, s.name);
export const zoneName = (z: LandingZoneSpec): string => localized(`zone.${z.id}.name`, z.name);

/** A stage or booster group of `vehicle`, by its id. */
/**
 * A stage's or strap-on group's name in the interface language. A custom
 * vehicle (roadmap S02) made from a catalogue one borrows that vehicle's
 * translation only for a part it has not renamed; any other custom part keeps
 * the name its designer gave it.
 *
 * A design of one's own (D02, D03) also carries catalogue parts under their
 * catalogue id and English name — a body the parts builder took as it is, a
 * strap-on a remix added — which its origin, if it has one, does not list.
 * Such a part borrows the translation of the catalogue vehicle whose part it
 * is (same id, same name), so a Russian or Thai stage table does not read
 * "First stage (9× Merlin 1D)" among translated words; a part renamed, or
 * with another engine (the builder names it after its engines), matches none
 * and keeps its own name.
 */
export function stageName(vehicle: VehicleSpec, stageId: string, fallback: string): string {
  const dataId = vehicleDataId(vehicle);
  const partOf = (v: VehicleSpec | undefined) => v?.stages.flatMap((st) => [st, ...(st.boosters ?? [])]).find((x) => x.id === stageId);
  const catalogue = VEHICLES.find((v) => v.id === dataId);
  if (dataId === vehicle.id && catalogue) return localized(`stage.${dataId}.${stageId}.name`, fallback);
  const source = partOf(catalogue)?.name === fallback ? catalogue : VEHICLES.find((v) => partOf(v)?.name === fallback);
  return source ? localized(`stage.${source.id}.${stageId}.name`, fallback) : fallback;
}

/**
 * A stage or booster group of `vehicle`, by the English name the physics
 * carries on its debris records (`Debris.name` is `spec.name`, and the
 * simulation is not allowed to know about dictionaries). Falls back to the
 * name itself when nothing matches, which is what happens for the fairing.
 */
/**
 * Event parameters with the stage, booster and spacecraft names translated.
 *
 * The simulation writes `{stage}` and `{name}` as the English literal from the
 * data file, because physics is not allowed to know about dictionaries. The
 * templates around them are translated, so without this an event log in
 * Russian reads "Отделение 1-й ступени" next to "First stage (9× Merlin 1D)".
 * Returns the same object when there is nothing to change, so the common case
 * allocates nothing.
 *
 * Hardware reaches these params two ways, because there are two kinds of it:
 *
 * - a stage or booster, matched by its English name against the vehicle's own
 *   stage list (`stageNameByLabel`);
 * - the SPACECRAFT, which that list can never contain — `VehicleModel`
 *   synthesises its stage from the satellite record — so every event about it
 *   carries `satId` (`evt.payloadSep`, and the ignition, burn-start, cut-off
 *   and propellant-out events of the spacecraft's own engine) and the name is
 *   looked up from the id. That is release review 2's major #1: the Russian and
 *   Thai event log, HUD ticker, narration and timeline tooltip all printed
 *   "CubeSat rideshare dispenser" and "Crewed spacecraft" inside a translated
 *   sentence.
 *
 * `satId` fills whichever of `{name}` and `{stage}` the event used for it, and
 * needs no `vehicle`, so it resolves even when the caller has no vehicle spec
 * to hand.
 *
 * `{kind}` is the third English literal the event stream carries — a `BurnKind`
 * enum id — and is translated here through the same `tel.burn.*` labels the
 * flight-plan list uses.
 */
/**
 * A rendezvous burn's name ('dv2' → "Burn 2", 'brake' → "Braking"); Apollo's
 * LOI, DOI and TEI (`evt.burnSkipped`) by their timeline labels.
 */
export function rendezvousBurnName(id: string): string {
  const n = /^dv(\d)$/.exec(id);
  if (id === 'LOI' || id === 'DOI' || id === 'TEI') return t(`tl.evt.${id.toLowerCase()}`);
  return n ? t('rv.burn.n', { n: n[1] }) : localized(`rv.burn.${id}`, id);
}

/** M-LEARNING-012: params the open lesson asks the student to work out (`answerEventParams`), printed "?". */
let withheld: readonly string[] = [];
export function withholdEventParams(keys: readonly string[]): void { withheld = keys; }

export function localizeEventParams(
  vehicle: VehicleSpec | null,
  params?: Record<string, string | number>,
): Record<string, string | number> | undefined {
  if (!params) return params;
  const hide = withheld.filter((k) => k in params);
  const sat = typeof params.satId === 'string' ? satelliteNameById(params.satId) : null;
  const hardware = (v: string | number | undefined): string | null =>
    typeof v !== 'string' ? null : sat ?? (vehicle ? stageNameByLabel(vehicle, v) : null);
  const stage = hardware(params.stage);
  const name = hardware(params.name);
  // `{kind}` is a `BurnKind` — an enum id, not a data name — and the dictionary
  // has carried a label for each one since wave 2 (`tel.burn.*`, used by the
  // flight-plan list). Without this the event log reads "Burn planned:
  // raiseApoapsis" in every language, English included.
  // A burn that brings the apogee down has the kind of one that lifts it, and a name of its own.
  const kind = typeof params.kind !== 'string' ? null : params.lowering ? t('tel.burn.lowerApoapsis') : localized(`tel.burn.${params.kind}`, params.kind);
  const commandMode = params.mode === 'auto' || params.mode === 'manual' ? localized(`control.mode.${params.mode}`, params.mode) : null;
  // G06: which way out a launch abort took
  const abortMode = params.mode === 'tower' || params.mode === 'fairing' || params.mode === 'separation' ? localized(`abort.mode.${params.mode}`, params.mode) : null;
  // G06: which limit for a crew an abort's loads kept within
  const crewLoad = typeof params.crewLoad === 'string' ? localized(`abort.load.${params.crewLoad}`, params.crewLoad) : null;
  // G07: a rendezvous's burn, profile and port are ids
  const burn = typeof params.burn === 'string' ? rendezvousBurnName(params.burn) : null;
  const profile = typeof params.profile === 'string' ? localized(`rv.profile.${params.profile}`, params.profile) : null;
  const port = typeof params.port === 'string' ? localized(`rv.port.${params.port}`, params.port) : null;
  const envelopeScope = params.scope === 'vehicle' ? t('aero.scope.vehicle') : params.scope === 'debris' ? t('aero.scope.debris') : null;
  // E04: an attitude test's axis, and its amplitude in the standard's sense (ISO in the event).
  const testAxis = params.testAxis === 'roll' || params.testAxis === 'pitch' || params.testAxis === 'yaw' ? t(TEST_AXIS[params.testAxis]) : null;
  // G08: a control-system failure — its kind, and where it struck — and the FDIR's reason.
  const faultKind = isFaultKind(params.faultKind) ? faultKindName(params.faultKind) : null;
  const fdirReason = params.fdirReason === 'flag' || params.fdirReason === 'vote' ? t(`fault.reason.${params.fdirReason}`) : null;
  if ((stage === null || stage === params.stage)
    && (name === null || name === params.name)
    && (kind === null || kind === params.kind) && commandMode === null && abortMode === null && crewLoad === null && envelopeScope === null && testAxis === null
    && faultKind === null && fdirReason === null && params.engine === undefined && params.jet === undefined && params.units === undefined
    && burn === null && profile === null && port === null && !hide.length) return params;
  const out = { ...params };
  if (stage !== null) out.stage = stage;
  if (name !== null) out.name = name;
  if (kind !== null) out.kind = kind;
  if (abortMode !== null) out.mode = abortMode;
  if (crewLoad !== null) out.crewLoad = crewLoad;
  if (burn !== null) out.burn = burn;
  if (profile !== null) out.profile = profile;
  if (port !== null) out.port = port;
  if (envelopeScope !== null) {
    out.scope = envelopeScope;
    // U07: α and β in the standard's body axes, from the simulator's own pair.
    if (typeof params.angleOfAttackRad === 'number' && typeof params.sideslipRad === 'number') {
      const angles = aeroAngles(params.angleOfAttackRad, params.sideslipRad);
      out.alphaDeg = (angles.alpha * RAD).toFixed(1);
      out.betaDeg = (angles.beta * RAD).toFixed(1);
    }
  }
  if (commandMode !== null) {
    out.mode = commandMode;
    for (const key of ['rollRateRadS', 'pitchRateRadS', 'yawRateRadS']) {
      if (typeof params[key] === 'number') out[key] = Number(params[key]).toFixed(3);
    }
    // U07: the event carries ISO rates; ГОСТ's yaw axis is ISO's reversed (ωy = −r).
    if (getNotation() === 'gost' && typeof params.yawRateRadS === 'number') out.yawRateRadS = (params.yawRateRadS === 0 ? 0 : -params.yawRateRadS).toFixed(3);
    if (typeof params.throttle === 'number') out.throttle = (params.throttle * 100).toFixed(1);
  }
  if (testAxis !== null) {
    out.testAxis = testAxis;
    if (getNotation() === 'gost' && params.testAxis === 'yaw' && typeof params.amplitudeDeg === 'number') out.amplitudeDeg = -params.amplitudeDeg;
  }
  if (faultKind !== null) {
    out.faultKind = faultKind;
    const target = faultTargetText({ engine: params.engine, jet: params.jet, units: params.units, axis: params.faultAxis });
    out.faultTarget = target ? ` (${target})` : '';
  }
  if (fdirReason !== null) out.fdirReason = fdirReason;
  // G08: engines, jets and units as lists ("1,2" → "1, 2"; "all" in words).
  if (params.engine !== undefined) out.engine = params.engine === 'all' ? t('fault.all') : String(params.engine).split(',').join(', ');
  if (params.jet !== undefined) out.jet = params.jet === 'all' ? t('fault.all') : String(params.jet).split(',').join(', ');
  if (params.units !== undefined) out.units = params.units === 'all' ? t('fault.all') : String(params.units).split(',').join(', ');
  for (const k of hide) out[k] = '?';
  return out;
}
const TEST_AXIS = { roll: 'loop.axis.roll', pitch: 'loop.axis.pitch', yaw: 'loop.axis.yaw' } as const;

/**
 * The localized name of a spacecraft by its `src/data/satellites.ts` id, or
 * null when no such record exists — an event stream is data, and an id that
 * has been renamed since a recording was made must not throw in a renderer.
 * A custom satellite's id (roadmap D06, `MissionConfig.satelliteSpec`) is no
 * catalogue id by its checker's rule, so it gives null too, and its event
 * keeps the designer's own name untranslated, as a custom vehicle's does.
 */
export function satelliteNameById(id: string): string | null {
  const sat = SATELLITES.find((s) => s.id === id);
  return sat ? satelliteName(sat) : null;
}

/**
 * C01: what Vostok-1 left on the way down, by its debris name: the instrument
 * module and the kinds of piece it broke into (src/physics/sim/module-entry.ts),
 * the hatch, the seat and Gagarin himself.
 */
const RETURN_PARTS: Record<string, string> = {
  instrumentModule: 'abort.part.instrumentModule',
  'im.tdu': 'abort.part.imTdu',
  'im.tanks': 'abort.part.imTanks',
  'im.frame': 'abort.part.imFrame',
  'im.bottle': 'abort.part.imBottles',
  'im.battery': 'abort.part.imBatteries',
  'im.equipment': 'abort.part.imEquipment',
  'im.shell': 'abort.part.imShell',
  hatch: 'abort.part.hatch',
  seat: 'abort.part.seat',
  pilot: 'abort.part.pilot',
};

export function stageNameByLabel(vehicle: VehicleSpec | null, name: string): string {
  // G06: what a launch abort leaves behind is named by the escape, not the vehicle
  if (name === 'escapeHead') return t('abort.part.head');
  if (name === 'modules') return t('abort.part.modules');
  if (name in RETURN_PARTS) return t(RETURN_PARTS[name]);
  if (!vehicle) return name;
  for (const st of vehicle.stages) {
    if (st.name === name) return stageName(vehicle, st.id, name);
    if (!st.boosters) continue;
    for (const b of st.boosters) if (b.name === name) return stageName(vehicle, b.id, name);
  }
  return name;
}

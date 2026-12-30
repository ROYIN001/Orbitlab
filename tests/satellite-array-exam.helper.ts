/**
 * The grader of the closed set of real solar arrays (S20 Phase 5, topic 5;
 * docs/development/plan/S20-P5-satellite.md, sections 4.3 to 4.5), written
 * from the brief (its third issue) before the closed file was opened, by a seat
 * that did not write the rule. scripts/satellite-array-exam.ts runs it on the settled table
 * and prints `examReport`; tests/satellite-array-exam.test.ts holds the
 * verdict's logic to made-up rows and the arithmetic to the open set.
 *
 * What is the app's and is only called here: the parts of the rule
 * (src/orbit/power.ts), the days of the year (`eclipseYear`,
 * src/orbit/eclipse.ts) and the orbit (`designOrbit`,
 * src/design/satellite-handoff.ts). What the brief fixes for the examination
 * alone stands here: the older cells' yearly loss and temperature, and the
 * voltage left to an array that feeds its bus directly.
 *
 * THE TABLES. A reader's table, the settled one and the open set's are one
 * JSON shape (`ArrayTable`), the columns of section 4.3:
 *
 *   { "reader": "first",
 *     "inputs":    [ one InputRow a satellite ],
 *     "powers":    [ one PowerRow with graded: true a satellite, and one with
 *                    graded: false for each other published figure ],
 *     "batteries": [ one BatteryRow a satellite ] }
 *
 * A reader writes a file with `inputs` first and one with `powers` after; the
 * scripts take several files and put their lists together (`joinTables`). An
 * empty cell is null. A satellite is known by its `name`, as the closed file
 * spells it, and by its `variant` where the file has the name twice.
 * `evidence` holds the quote and the place of every published cell, by the
 * column's name. Units are in the columns' names; efficiency, packing and
 * depth are 0 to 1.
 *
 * Pure: no file is read here.
 */
import { DEG } from '../src/physics/constants';
import { gmst1982 } from '../src/astro/base/frames';
import { designOrbit } from '../src/design/satellite-handoff';
import { eclipseFraction, eclipseYear } from '../src/orbit/eclipse';
import type { Orbit } from '../src/orbit/kepler';
import {
  BATTERY_TO_LOAD_EFFICIENCY, CELL_DEGRADATION_PER_YEAR, CELL_TEMPERATURE, CELL_TEMPERATURE_COEFFICIENT, FLUENCE_PER_YEAR,
  INHERENT_DEGRADATION, LAID_PACKING, MIN_SUN, SOLAR_FLUX_1AU, WORST_SUN_ANGLE, arrayLife, inherentDegradation, sunOnMount,
  type ArrayDay, type ArrayOrbit,
} from '../src/orbit/power';

/** The closed file's SHA-256 (the brief, section 4.2). */
export const CLOSED_SET_SHA256 = '87ef683fc73bad13f897b86de4f24f815436d812d08b7c1aff08e0161d85cff3';
/** The second closed file's (section 4.6): the same rule and bounds, on satellites whose cells are published. */
export const SECOND_SET_SHA256 = '403ccc69600840c77f24b3f87b80f7c613c1527e325630a1a2904892eb56c565';

// ─── the readers' tables (section 4.3) ──────────────────────────────────────

export type CellKind = 'Si' | 'GaAs' | 'dual' | 'triple';
export type ExamMount = 'tracking' | 'oneAxis' | 'sunSide' | 'spinner';
export type Season = 'march' | 'june' | 'september' | 'december' | 'none';
/**
 * No labelled array power; no area; no mount of the list; an eccentricity above 0.1. In the second set (4.6) also no published
 * cell type, and E0: its sources say it has not been launched, and 4.6 admits launched satellites.
 */
export type LeftOut = 'E0' | 'E1' | 'E2' | 'E3' | 'E4' | 'E5';

export interface Evidence {
  quote: string;
  place: string;
}

interface Row {
  name: string;
  variant?: string;
  evidence?: Record<string, Evidence>;
  note?: string;
}

/** What the rule is given: every column of section 4.3 before the power. */
export interface InputRow extends Row {
  /** YYYY-MM-DD, or YYYY-MM or YYYY where the source gives no more (the first day is then taken) */
  launch: string | null;
  altitudeKm: number | null;
  inclinationDeg: number | null;
  /** the ascending node's local time, h: a number for a Sun-synchronous orbit, null for any other */
  ltanH: number | null;
  /** 'default' is the 22:30 of a missing local time */
  ltanBy: 'published' | 'default' | null;
  orbit: ArrayOrbit | null;
  areaM2: number | null;
  /** `laid`: the part of a panel laid with cells, their gaps included */
  areaKind: 'panel' | 'laid' | 'cell' | 'unstated' | null;
  /** the satellite's own packing, null where the source gives none */
  packing: number | null;
  cell: CellKind | null;
  cellBy: 'published' | 'year' | null;
  efficiency: number | null;
  efficiencyBy: 'published' | 'default' | null;
  temperatureC: number | null;
  temperatureBy: 'own' | 'class' | null;
  years: number | null;
  yearsBy: 'published' | 'default' | null;
  mount: ExamMount | null;
  /** a published tilt toward the Sun's side, always 0 or more; used for a one-axis wing */
  cantDeg: number | null;
  /** the line of section 4.3's list, 1 to 6 */
  mountLine: number | null;
  regulation: 'DET' | 'PPT' | 'not published' | null;
}

/** One published power, or the reason why the satellite has none to grade. A figure without a label has a null stage and is not graded. */
export interface PowerRow extends Row {
  graded: boolean;
  stage: 'EOL' | 'BOL' | null;
  season: Season | null;
  light: 'sunlight' | 'mean' | null;
  watts: number | null;
  /** only on the graded row; its other cells may then be null */
  leftOut: LeftOut | null;
}

/** The batteries' table. A missing figure is null; a row that cannot be graded is kept and printed. */
export interface BatteryRow extends Row {
  loadW: number | null;
  /** 'not said': the source does not tie the load to the shadow */
  loadBy: 'shadow' | 'not said' | null;
  /** the longest eclipse */
  eclipseMin: number | null;
  /** all the batteries together, new */
  energyWh: number | null;
  /** watt hours printed; ampere hours × the battery's mean voltage; ampere hours × its cells in series */
  energyBy: 'published' | 'voltage' | 'cells' | null;
  /** 0 to 1 */
  depth: number | null;
  depthKind: 'reached' | 'expected' | 'limit' | "season's average" | null;
}

export interface ArrayTable {
  reader?: string;
  note?: string;
  inputs: InputRow[];
  powers: PowerRow[];
  batteries: BatteryRow[];
  /** names of satellites computed and shown without a grade: for the open set, and refused with the closed one */
  shown?: string[];
}

/** tests/fixtures/satellites/array-exam-seen.json: what section 4.2's overlap check found. */
export interface SeenList {
  note?: string;
  array: string[];
  battery: string[];
}

/** One satellite's key: its name, and its variant where the closed file has the name twice. */
export const rowKey = (r: { name: string; variant?: string }): string => (r.variant ? `${r.name} (${r.variant})` : r.name);

/** Several files of one table (inputs, powers, batteries) as one. */
export function joinTables(parts: readonly Partial<ArrayTable>[]): ArrayTable {
  return {
    reader: parts.map((p) => p.reader).find((r) => r !== undefined),
    note: parts.map((p) => p.note).filter((n) => n !== undefined).join(' ') || undefined,
    inputs: parts.flatMap((p) => p.inputs ?? []),
    powers: parts.flatMap((p) => p.powers ?? []),
    batteries: parts.flatMap((p) => p.batteries ?? []),
    shown: parts.flatMap((p) => p.shown ?? []),
  };
}

// ─── the figures of section 4.3 and 4.4 ─────────────────────────────────────

/** An efficiency no source gives (4.3). */
export const DEFAULT_EFFICIENCY: Readonly<Record<CellKind, number>> = { Si: 0.145, GaAs: 0.18, dual: 0.22, triple: 0.28 };
/** A life no source gives, years (4.3). */
export const DEFAULT_YEARS: Readonly<Record<ArrayOrbit, number>> = { leo: 5, meo: 10, geo: 15 };
/** The local time a Sun-synchronous orbit has when no source gives one, h (4.3). */
export const DEFAULT_LTAN = 22.5;
/** What an older cell's array loses a year, all causes (4.4). */
export const OLDER_CELL_LOSS: Readonly<Record<ArrayOrbit, Readonly<Record<'Si' | 'GaAs' | 'dual', number>>>> = {
  leo: { Si: 0.0375, GaAs: 0.0275, dual: 0.0275 },
  meo: { Si: 0.04, GaAs: 0.0275, dual: 0.0275 },
  geo: { Si: 0.04, GaAs: 0.0125, dual: 0.0125 },
};
/** Per kelvin above 28 °C (4.4). */
export const TEMPERATURE_COEFFICIENT: Readonly<Record<CellKind, number>> = {
  Si: -0.0046, GaAs: -0.0022, dual: CELL_TEMPERATURE_COEFFICIENT, triple: CELL_TEMPERATURE_COEFFICIENT,
};
/** The voltage left by ZTJ's sheet, against the fluence (3.2, for the examination alone). */
const VOLTAGE_LEFT: readonly (readonly [number, number])[] = [[3e13, 0.98], [1e14, 0.97], [5e14, 0.93], [1e15, 0.91]];

/** The voltage left after `fluence` 1-MeV electrons per cm², read as the remaining factor is: from 1 linear to the first point, then linear in the logarithm, past the last point the last. */
export function voltageLeft(fluence: number): number {
  const [first, left] = VOLTAGE_LEFT[0];
  if (fluence <= first) return 1 - ((1 - left) * fluence) / first;
  for (let k = 1; k < VOLTAGE_LEFT.length; k++) {
    const [a, ya] = VOLTAGE_LEFT[k - 1], [b, yb] = VOLTAGE_LEFT[k];
    if (fluence <= b) return ya + ((yb - ya) * Math.log(fluence / a)) / Math.log(b / a);
  }
  return VOLTAGE_LEFT[VOLTAGE_LEFT.length - 1][1];
}

// ─── the table checked before anything is computed ──────────────────────────

const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9;

/**
 * What is wrong with a settled table by section 4.3, in words; empty when it
 * can be graded. The script stops on any of these before a power is computed,
 * so a slip of the pen is mended by a reader who has seen no error. `second`:
 * by section 4.6 too, where a cell type is only ever a published one.
 */
export function tableProblems(t: ArrayTable, second = false): string[] {
  const out: string[] = [];
  const inputs = new Map<string, InputRow>();
  for (const i of t.inputs) {
    if (inputs.has(rowKey(i))) out.push(`${rowKey(i)}: two input rows`);
    inputs.set(rowKey(i), i);
  }
  const graded = new Map<string, PowerRow>();
  const gradedNames = new Map<string, string>();
  for (const p of t.powers) {
    const key = rowKey(p);
    if (!inputs.has(key)) out.push(`${key}: a power without an input row`);
    if (!p.graded) {
      if (p.leftOut) out.push(`${key}: a reason left out on a row that is not graded`);
      continue;
    }
    if (graded.has(key)) out.push(`${key}: two graded rows`);
    graded.set(key, p);
    if (p.leftOut) continue;
    // one weight a satellite, also when the closed file has two arrays of it
    if (gradedNames.has(p.name)) out.push(`${p.name}: two variants graded, and a satellite has one weight: mark one row "graded": false`);
    gradedNames.set(p.name, key);
  }
  for (const [key, i] of inputs) {
    const p = graded.get(key), mine = t.powers.filter((q) => rowKey(q) === key);
    if (!mine.length) out.push(`${key}: no power row`);
    if (p?.leftOut === 'E5' && (!second || i.cellBy === 'published')) out.push(`${key}: left out for no published cell type (E5), ${second ? 'but one is written' : 'which only the second set does'}`);
    if (p?.leftOut === 'E0' && (!second || i.launch !== null)) out.push(`${key}: left out as never launched (E0), ${second ? 'but a launch is written' : 'which only the second set does'}`);
    if (p?.leftOut) {
      if (p.leftOut === 'E1' && p.watts !== null) out.push(`${key}: left out for no power (E1), but a power is written`);
      if (p.leftOut === 'E2' && i.areaM2 !== null) out.push(`${key}: left out for no area (E2), but an area is written`);
      if (p.leftOut === 'E3' && i.mount !== null) out.push(`${key}: left out for no mount (E3), but a mount is written`);
      continue;
    }
    // a second array of a satellite, none of its rows graded; every other satellite has one graded row
    if (!p && mine.length && !t.powers.some((q) => q.name === i.name && q.graded) && !t.shown?.includes(i.name)) out.push(`${key}: no graded row, and no reason left out`);
    out.push(...inputProblems(key, i));
    if (second && i.cellBy !== 'published') out.push(`${key}: a cell type that is not published is left out of the second set (E5)`);
    for (const q of mine) {
      if (!(q.watts !== null && q.watts > 0)) out.push(`${key}: no power on a row, and no reason left out`);
      // a figure the source does not label is noted, and compared with nothing
      if (q.graded && !q.stage) out.push(`${key}: a power without a label is never graded`);
      if (!q.season || !q.light) out.push(`${key}: a power needs its season ("none" is one) and its light`);
    }
    if (p?.stage === 'BOL' && mine.some((q) => q.stage === 'EOL')) out.push(`${key}: the end of life is published and the beginning is graded`);
  }
  const batteries = new Set<string>();
  for (const b of t.batteries) {
    const key = rowKey(b);
    if (batteries.has(key)) out.push(`${key}: two battery rows`);
    batteries.add(key);
    for (const [what, x, by] of [['load', b.loadW, b.loadBy], ['energy', b.energyWh, b.energyBy], ['depth', b.depth, b.depthKind], ['eclipse', b.eclipseMin, 'min']] as const) {
      if (x !== null && !(x > 0)) out.push(`${key}: the battery's ${what} is not more than 0`);
      if (x !== null && by === null) out.push(`${key}: the battery's ${what} does not say of which kind it is`);
    }
    if (b.depth !== null && b.depth > 1) out.push(`${key}: the battery's depth is a share of 1`);
  }
  return out;
}

/** What the table lacks of the closed file's satellites: every one has its input row and its battery row, and no row has a name the file does not. */
export function coverageProblems(t: ArrayTable, names: readonly string[]): string[] {
  const count = (list: readonly string[], n: string): number => list.filter((x) => x === n).length;
  const out = ([['input', t.inputs], ['battery', t.batteries]] as const).flatMap(([what, rows]) => {
    const read = rows.map((r) => r.name);
    return [...new Set([...names, ...read])].filter((n) => count(names, n) !== count(read, n))
      .map((n) => `${n}: ${count(read, n)} ${what} rows, and the closed file has the satellite ${count(names, n)} times`);
  });
  if (t.shown?.length) out.push(`shown without a grade, which only the open set has: ${t.shown.join(', ')}`);
  return out;
}

function inputProblems(key: string, i: InputRow): string[] {
  const out: string[] = [];
  const say = (bad: boolean, what: string): void => { if (bad) out.push(`${key}: ${what}`); };
  say(!/^\d{4}(-\d\d(-\d\d)?)?$/.test(i.launch ?? '') || !Number.isFinite(Date.parse(i.launch ?? '')), 'the launch date is not YYYY-MM-DD, YYYY-MM or YYYY');
  say(!(i.areaM2 !== null && i.areaM2 > 0) || !i.areaKind, 'no area, or not said of what');
  say(i.packing !== null && !(i.packing > 0 && i.packing <= 1), 'the packing is not in (0, 1]');
  say(!i.regulation, 'no regulation ("not published" is a value)');
  if (i.orbit === 'geo' && i.altitudeKm === null) { /* the orbit class gives it */ } else if (i.orbit && i.altitudeKm !== null) {
    const byAltitude = i.altitudeKm < 2000 ? 'leo' : Math.abs(i.altitudeKm - GEO_ALTITUDE_KM) < 500 ? 'geo' : 'meo';
    say(!(i.altitudeKm > 0), 'the altitude is not more than 0 km');
    say(byAltitude !== i.orbit, `${i.altitudeKm} km is not the orbit class ${i.orbit}`);
  } else say(true, 'no orbit class or altitude');
  say(i.mount === 'spinner' && i.orbit !== 'geo' && i.inclinationDeg === null, 'a drum on this orbit needs its inclination');
  if (i.cell && i.efficiency !== null) {
    say(!(i.efficiency > 0 && i.efficiency < 0.5), 'the efficiency is a share of 1');
    say(i.efficiencyBy === 'default' && !near(i.efficiency, DEFAULT_EFFICIENCY[i.cell]), `the default efficiency of ${i.cell} is ${DEFAULT_EFFICIENCY[i.cell]}`);
  } else say(true, 'no cell type or efficiency');
  if (i.orbit) {
    say(i.temperatureC === null || (i.temperatureBy === 'class' && i.temperatureC !== CELL_TEMPERATURE[i.orbit]), `the temperature by class is ${CELL_TEMPERATURE[i.orbit]} °C`);
    say(!(i.years !== null && i.years > 0) || (i.yearsBy === 'default' && i.years !== DEFAULT_YEARS[i.orbit]), `the years are missing, or a default that is not ${DEFAULT_YEARS[i.orbit]}`);
  }
  say(i.ltanBy === 'default' && i.ltanH !== DEFAULT_LTAN, `the default local time is ${DEFAULT_LTAN} h`);
  say(i.ltanH !== null && !(i.ltanH >= 0 && i.ltanH < 24 && i.orbit === 'leo'), 'a local time is 0 to 24 h, on a low orbit');
  say(i.cantDeg !== null && !(i.cantDeg >= 0 && i.cantDeg < 90), 'a cant is a positive number under 90 degrees');
  // the list of mounts, by its lines; how far the node lies from 06:00 or 18:00, h
  const line = i.mountLine, node = i.ltanH === null ? Infinity : Math.min(Math.abs(i.ltanH - 6), Math.abs(i.ltanH - 18));
  const fits = i.mount === 'tracking' ? line === 1 || (line === 2 && (i.orbit === 'meo' || (i.orbit === 'leo' && i.ltanH === null))) || (line === 3 && node <= 2)
    : i.mount === 'oneAxis' ? line === 4 && (i.orbit === 'geo' || (i.ltanH !== null && node > 2))
      : i.mount === 'sunSide' ? line === 3 && node <= 1
        : i.mount === 'spinner' && line === 5;
  say(!fits, `the mount ${i.mount} does not fit line ${line} of the list on this orbit`);
  return out;
}

// ─── one row (section 4.4) ──────────────────────────────────────────────────

const JD_1970 = 2440587.5;
const jdOf = (ms: number): number => ms / 86400e3 + JD_1970;
/** Month and day of a season (4.3), noon UTC. */
const SEASON_DAY = { march: [2, 20], june: [5, 21], september: [8, 22], december: [11, 21] } as const;

/** The Julian date of a season within the 365 days from a launch at `jd0`. */
export function seasonDate(season: Exclude<Season, 'none'>, jd0: number): number {
  const [month, day] = SEASON_DAY[season];
  const year = new Date((jd0 - JD_1970) * 86400e3).getUTCFullYear();
  const jd = jdOf(Date.UTC(year, month, day, 12));
  return jd >= jd0 ? jd : jdOf(Date.UTC(year + 1, month, day, 12));
}

export interface RowResult {
  key: string;
  name: string;
  graded: boolean;
  stage: 'EOL' | 'BOL';
  season: Season;
  light: 'sunlight' | 'mean';
  /** the day compared on: a Julian date, or null at 1 AU and the best angle */
  jd: number | null;
  /** rad, on that day */
  beta: number | null;
  flux: number;
  /** what the mount gets of the Sun, no less than `MIN_SUN` */
  k: number;
  /** it would have been less than `MIN_SUN` */
  floored: boolean;
  Id: number;
  /** the packing in I_d, and where it comes from */
  packing: 'own' | 'default' | 'laid with cells' | 'cell area';
  /** the output left: L at the end of life, the voltage factor or 1 at the beginning */
  left: number;
  /** 1 − f_e for a mean figure, 1 for one in sunlight */
  daylight: number;
  published: number;
  rule: number;
  main: number;
  /** (rule − published) / published */
  e: number;
  eMain: number;
}

/** The input rows of a satellite that is not left out, its cells checked by `tableProblems`. */
type Full = { [K in keyof InputRow]: NonNullable<InputRow[K]> } & Pick<InputRow, 'altitudeKm' | 'packing' | 'ltanH' | 'cantDeg'>;

const GEO_ALTITUDE_KM = 35786;
/** The mean altitude, m; a geostationary satellite's by its class where none is printed. */
const altitudeOf = (i: Pick<InputRow, 'altitudeKm' | 'orbit'>): number => (i.altitudeKm ?? (i.orbit === 'geo' ? GEO_ALTITUDE_KM : NaN)) * 1000;

/**
 * The node whose MEAN local time is `ltanH` at Julian date `jd`, rad. Sources
 * print the mean local time ("Mean Local Solar Time at the descending node"),
 * and an orbit that turns with the mean Sun keeps it. The app counts a local
 * time from the true Sun, up to 16 minutes off, so its own helper would hold a
 * satellite launched in February 3.5° from its plane all the year.
 */
export function meanTimeNode(ltanH: number, jd: number): number {
  // the mean Sun's right ascension: sidereal time less the hours since noon
  const meanSun = gmst1982({ a: jd, b: 0 }) - 2 * Math.PI * (((jd + 0.5) % 1) - 0.5);
  return meanSun + ((ltanH - 12) * Math.PI) / 12;
}

/**
 * The satellite's own orbit at its launch, circular at its mean altitude, made
 * by the app's `designOrbit`: a Sun-synchronous one (it has a local time) with
 * the inclination that keeps that local time and the node above, a
 * geostationary one in the equator, so that β is the Sun's declination, any
 * other with its node at 0: its node is not in the tables, and a tracking wing
 * does not feel β.
 */
export function examOrbit(i: Pick<InputRow, 'altitudeKm' | 'inclinationDeg' | 'ltanH' | 'orbit'>, jd0: number): Orbit {
  const h = altitudeOf(i);
  const o = designOrbit({ perigee: h, apogee: h, inclination: i.orbit === 'geo' ? 0 : i.inclinationDeg ?? 0, sso: i.ltanH !== null }, jd0);
  return i.ltanH === null ? o : { ...o, raan: meanTimeNode(i.ltanH, jd0) };
}

/** The part of the output left at the end of life: §3.2's for triple-junction cells, 4.4's yearly loss for the older ones. */
export function outputLeft(cell: CellKind, orbit: ArrayOrbit, years: number): number {
  return cell === 'triple' ? arrayLife(orbit, years) : (1 - OLDER_CELL_LOSS[orbit][cell]) ** years;
}

/** Every labelled power of one satellite beside the rule's and main's. */
export function satelliteResults(input: InputRow, powers: readonly PowerRow[]): RowResult[] {
  const i = input as Full;
  const jd0 = jdOf(Date.parse(i.launch));
  const orbit = examOrbit(i, jd0);
  let walked: ArrayDay[] | null = null;
  const year = (): ArrayDay[] => (walked ??= eclipseYear(orbit, jd0, 365));
  /** the side of the plane the Sun is on for most of the year: a sun-side wing faces it and a canted one leans to it */
  const side = (): 1 | -1 => (year().reduce((s, d) => s + Math.sign(d.beta), 0) < 0 ? -1 : 1);
  const lit = (d: ArrayDay): number => 1 - d.eclipse / d.period;
  const sun = (d: ArrayDay): number => {
    if (i.mount === 'tracking') return sunOnMount('tracking', d.beta, lit(d));
    // round a drum, on the date: the app's own `spinner` takes 23.5° for its worst case
    if (i.mount === 'spinner') return sunOnMount('oneAxis', d.beta, lit(d)) / Math.PI;
    if (i.mount === 'sunSide') return sunOnMount('sunSide', d.beta, lit(d), side());
    return sunOnMount('oneAxis', i.cantDeg ? side() * d.beta - i.cantDeg * DEG : d.beta, lit(d));
  };
  /** what a mean figure is less than one in sunlight: that day's shadow, or that of β = 0 where the date does not give the orbit's β */
  const longest = 1 - eclipseFraction(altitudeOf(i), 0), dated = i.orbit === 'geo' || i.ltanH !== null;
  const average = (d: ArrayDay): number => (dated ? lit(d) : longest);
  const packing = i.areaKind === 'cell' ? 1 : i.areaKind === 'laid' ? LAID_PACKING : i.packing ?? undefined;
  const Id = inherentDegradation({ orbit: i.orbit, packing, temperature: i.temperatureC, coefficient: TEMPERATURE_COEFFICIENT[i.cell] });

  return powers.filter((p) => p.stage).map((p) => {
    const mean = p.light === 'mean', end = p.stage === 'EOL';
    let day: ArrayDay | null = null, flux = SOLAR_FLUX_1AU, raw = i.mount === 'spinner' ? 1 / Math.PI : 1, daylight = 1;
    if (p.season !== 'none') day = eclipseYear(orbit, seasonDate(p.season!, jd0), 0)[0];
    else if (end) {
      const asks = (d: ArrayDay): number => d.flux * sun(d) * (mean ? average(d) : 1);
      day = year().reduce((best, d) => (asks(d) < asks(best) ? d : best));
    }
    if (day) {
      flux = day.flux;
      raw = sun(day);
      if (mean) daylight = average(day);
    } else if (mean) daylight = longest;
    const k = Math.max(MIN_SUN, raw);
    const left = end ? outputLeft(i.cell, i.orbit, i.years)
      : i.regulation === 'DET' && i.cell === 'triple' ? voltageLeft(FLUENCE_PER_YEAR[i.orbit] * i.years) : 1;
    const facing = i.efficiency * i.areaM2;
    const rule = flux * facing * Id * left * k * daylight;
    const main = SOLAR_FLUX_1AU * facing * INHERENT_DEGRADATION * (end ? (1 - CELL_DEGRADATION_PER_YEAR.multijunction) ** i.years : 1)
      * (i.mount === 'spinner' ? Math.cos(WORST_SUN_ANGLE) / Math.PI : 1) * daylight;
    const published = p.watts!;
    return {
      key: rowKey(p), name: p.name, graded: p.graded, stage: p.stage!, season: p.season!, light: p.light!,
      jd: day?.jd ?? null, beta: day?.beta ?? null, flux, k, floored: raw < MIN_SUN,
      Id, packing: i.areaKind === 'cell' ? 'cell area' : i.areaKind === 'laid' ? 'laid with cells' : i.packing !== null ? 'own' : 'default', left, daylight,
      published, rule, main, e: (rule - published) / published, eMain: (main - published) / published,
    };
  });
}

export interface BatteryResult {
  key: string;
  name: string;
  /** load × eclipse / (0.9 × energy); null where a figure is missing */
  depth: number | null;
  published: number | null;
  /** (depth − published) / published; null unless `graded` */
  e: number | null;
  /** it has a load in the shadow, a length, an energy and a depth that is reached or expected; else why not */
  graded: boolean;
  why: string;
}

/** B5 on one battery. */
export function batteryResult(b: BatteryRow): BatteryResult {
  const missing = [b.loadW === null && 'load', b.eclipseMin === null && 'eclipse', b.energyWh === null && 'energy', b.depth === null && 'depth'].filter((x) => x);
  const depth = missing.some((m) => m !== 'depth') ? null : (b.loadW! * b.eclipseMin!) / 60 / (BATTERY_TO_LOAD_EFFICIENCY * b.energyWh!);
  const why = missing.length ? `no ${missing.join(', no ')}` : b.loadBy !== 'shadow' ? 'the load is not said to be in the shadow'
    : b.depthKind === 'limit' ? 'the depth is a limit' : b.depthKind === "season's average" ? 'the depth is a season’s average' : '';
  return { key: rowKey(b), name: b.name, depth, published: b.depth, e: why ? null : (depth! - b.depth!) / b.depth!, graded: why === '', why };
}

// ─── the verdict (section 4.5) ──────────────────────────────────────────────

export type BoundId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5';
export type BoundStatus = 'passed' | 'failed' | 'not tested';

export interface Spread {
  n: number;
  /** null when n is 0 */
  mean: number | null;
  rms: number | null;
  /** the largest |e| */
  worst: number | null;
  /** how many have |e| ≤ 20 % */
  within20: number;
}

export interface Bound {
  id: BoundId;
  status: BoundStatus;
  n: number;
  /** what was measured, in words */
  measured: string;
}

export type ArrayClass = 'C' | 'C for triple-junction cells only' | 'outside C';

export interface Verdict {
  bounds: Record<BoundId, Bound>;
  /** the triple-junction satellites counted, and all of them */
  triple: Spread;
  all: Spread;
  arrayClass: ArrayClass;
  /** what the page says of the array and of the battery */
  says: string[];
}

export interface VerdictInput {
  /** one graded error a satellite: what remains after E0 to E5 and "seen" */
  rows: readonly { name: string; cell: CellKind; e: number }[];
  /** satellites taken out of `rows` because they are marked "seen" */
  seen: number;
  /** the packings that a source states or that two printed areas give */
  packings: readonly number[];
  /** B5's errors, one a battery */
  batteries: readonly number[];
}

/** The ends of a bound are included, also when a sum has rounded past one in the last digit. */
const ROUNDING = 1e-12;
const atMost = (x: number, limit: number): boolean => x <= limit + ROUNDING;

/** The arithmetic mean, the root mean square and the ends of a list of errors, one weight each. */
export function spread(e: readonly number[]): Spread {
  const n = e.length;
  if (n === 0) return { n, mean: null, rms: null, worst: null, within20: 0 };
  return {
    n,
    mean: e.reduce((s, x) => s + x, 0) / n,
    rms: Math.sqrt(e.reduce((s, x) => s + x * x, 0) / n),
    worst: Math.max(...e.map(Math.abs)),
    within20: e.filter((x) => atMost(Math.abs(x), 0.2)).length,
  };
}

/** A share of 1 as a signed percentage. */
export const pct = (x: number | null, digits = 1): string => (x === null || !Number.isFinite(x) ? '-' : `${x < 0 ? '−' : '+'}${Math.abs(x * 100).toFixed(digits)} %`);

const meanPasses = (s: Spread): boolean => atMost(Math.abs(s.mean!), 0.1);
const eachPasses = (s: Spread): boolean => s.within20 * 5 >= s.n * 4 && atMost(s.worst!, 0.35) && atMost(s.rms!, 0.2);
const meanWords = (s: Spread): string => `mean ${pct(s.mean)}`;
const eachWords = (s: Spread): string => `${s.within20} of ${s.n} within ±20 %, the largest ${s.worst === null ? '-' : `${(s.worst * 100).toFixed(1)} %`}, root mean square ${s.rms === null ? '-' : `${(s.rms * 100).toFixed(1)} %`}`;

/** B1 to B5 and what the grade means, by section 4.5 as written. (B6 to B10 are of the templates, not of the closed set.) */
export function examVerdict(v: VerdictInput): Verdict {
  const triple = spread(v.rows.filter((r) => r.cell === 'triple').map((r) => r.e)), all = spread(v.rows.map((r) => r.e));
  const status = (tested: boolean, passed: () => boolean): BoundStatus => (!tested ? 'not tested' : passed() ? 'passed' : 'failed');
  const few = (n: number, least: number, what: string): string => (n < least ? ` (${n} ${what}, ${least} are needed)` : '');
  const leastAll = 16 - v.seen;
  const packing = v.packings.length ? v.packings.reduce((s, x) => s + x, 0) / v.packings.length : null;
  const batteries = spread(v.batteries);

  const bounds: Record<BoundId, Bound> = {
    B1: { id: 'B1', status: status(triple.n >= 8, () => meanPasses(triple)), n: triple.n, measured: meanWords(triple) + few(triple.n, 8, 'satellites') },
    B2: { id: 'B2', status: status(triple.n >= 8, () => eachPasses(triple)), n: triple.n, measured: eachWords(triple) + few(triple.n, 8, 'satellites') },
    B3: {
      id: 'B3', status: status(all.n >= leastAll && all.n > 0, () => meanPasses(all) && eachPasses(all)), n: all.n,
      measured: `${meanWords(all)}; ${eachWords(all)}${few(all.n, leastAll, 'satellites')}`,
    },
    B4: {
      id: 'B4', status: status(v.packings.length >= 3, () => atMost(0.67, packing!) && atMost(packing!, 0.81)), n: v.packings.length,
      measured: `mean packing ${packing === null ? '-' : packing.toFixed(3)}${few(v.packings.length, 3, 'packings')}`,
    },
    B5: {
      id: 'B5', status: status(batteries.n >= 4, () => batteries.within20 * 4 >= batteries.n * 3), n: batteries.n,
      measured: `${batteries.within20} of ${batteries.n} within ±20 % of the published depth${few(batteries.n, 4, 'batteries')}`,
    },
  };

  const passed = (id: BoundId): boolean => bounds[id].status === 'passed';
  const arrayClass: ArrayClass = !passed('B1') || !passed('B2') || bounds.B4.status === 'failed' ? 'outside C'
    : passed('B3') ? 'C' : 'C for triple-junction cells only';
  const says: string[] = [];
  if (arrayClass === 'C') says.push('The array is class C.');
  else if (arrayClass === 'outside C') says.push(`The array is outside class C. The page states what was measured: all cells, ${meanWords(all)}, ${eachWords(all)}; triple-junction cells, ${meanWords(triple)}, ${eachWords(triple)}.`);
  else says.push(`The array is class C for triple-junction cells only: B3 is ${bounds.B3.status}.`);
  for (const id of ['B1', 'B2', 'B3', 'B4', 'B5'] as const) if (bounds[id].status === 'not tested') says.push(`${id} is not tested: ${bounds[id].measured}.`);
  says.push(passed('B5') ? 'B5 passed.' : `The battery's class stays as it is, and the page says so: B5 ${bounds.B5.status === 'failed' ? 'failed' : 'is not tested'}.`);
  return { bounds, triple, all, arrayClass, says };
}

// ─── the whole examination ──────────────────────────────────────────────────

export interface ExamResult {
  /** every row of every satellite that is not left out */
  rows: RowResult[];
  batteries: BatteryResult[];
  leftOut: { key: string; why: LeftOut }[];
  /** keys of satellites that were computed and not counted, for the array and for the battery */
  seenArray: string[];
  seenBattery: string[];
  /** names in the overlap's list that no row has */
  seenNowhere: string[];
  packings: { key: string; packing: number }[];
  verdict: Verdict;
}

/** The settled table computed and graded. Throws, before anything is computed, on a table section 4.3 does not allow. */
export function gradeExam(t: ArrayTable, seen: SeenList, second = false): ExamResult {
  const problems = tableProblems(t, second);
  if (problems.length) throw new Error(`the table cannot be graded:\n${problems.map((p) => `- ${p}`).join('\n')}`);
  const listed = (list: readonly string[], r: { name: string; variant?: string }): boolean => list.includes(r.name) || list.includes(rowKey(r));
  const leftOut: ExamResult['leftOut'] = [], rows: RowResult[] = [];
  for (const i of t.inputs) {
    const powers = t.powers.filter((p) => rowKey(p) === rowKey(i));
    const why = powers.find((p) => p.leftOut)?.leftOut;
    if (why) leftOut.push({ key: rowKey(i), why });
    else rows.push(...satelliteResults(i, powers));
  }
  const inputOf = new Map(t.inputs.map((i) => [rowKey(i), i]));
  const graded = rows.filter((r) => r.graded);
  const batteries = t.batteries.map(batteryResult);
  const isSeenArray = (r: { key: string }): boolean => listed(seen.array, inputOf.get(r.key)!);
  const batteryOf = new Map(t.batteries.map((b) => [rowKey(b), b]));
  const isSeenBattery = (r: { key: string }): boolean => listed(seen.battery, batteryOf.get(r.key)!);
  const packings = t.inputs.filter((i) => i.packing !== null && !listed(seen.array, i)).map((i) => ({ key: rowKey(i), packing: i.packing! }));
  const names = new Set([...t.inputs, ...t.batteries].flatMap((r) => [r.name, rowKey(r)]));
  return {
    rows, batteries, leftOut, packings,
    seenArray: graded.filter(isSeenArray).map((r) => r.key),
    seenBattery: batteries.filter((r) => r.graded && isSeenBattery(r)).map((r) => r.key),
    seenNowhere: [...new Set([...seen.array, ...seen.battery])].filter((n) => !names.has(n)),
    verdict: examVerdict({
      rows: graded.filter((r) => !isSeenArray(r)).map((r) => ({ name: r.name, cell: inputOf.get(r.key)!.cell!, e: r.e })),
      seen: graded.filter(isSeenArray).length,
      packings: packings.map((p) => p.packing),
      batteries: batteries.filter((r) => r.graded && !isSeenBattery(r)).map((r) => r.e!),
    }),
  };
}

/** A settled cell read another way: the columns it changes, by the satellite's name; of the powers, those of its graded row. */
export interface OtherReading {
  reading: string;
  inputs?: Record<string, Partial<InputRow>>;
  powers?: Record<string, Partial<PowerRow>>;
}

/** The verdict of the settled table with one doubt at a time decided the other way. Printed and bound to nothing (4.6). */
export function otherReadings(t: ArrayTable, seen: SeenList, list: readonly OtherReading[], second = false): { reading: string; verdict: Verdict }[] {
  return list.map((o) => {
    for (const n of [...Object.keys(o.inputs ?? {}), ...Object.keys(o.powers ?? {})]) if (!t.inputs.some((i) => i.name === n)) throw new Error(`${o.reading}: the table has no ${n}`);
    const read = {
      ...t, inputs: t.inputs.map((i) => ({ ...i, ...o.inputs?.[i.name] })), powers: t.powers.map((p) => (p.graded ? { ...p, ...o.powers?.[p.name] } : p)),
    };
    return { reading: o.reading, verdict: gradeExam(read, seen, second).verdict };
  });
}

// ─── the report ─────────────────────────────────────────────────────────────

const table = (head: string[], body: string[][]): string => [head, head.map(() => '---'), ...body].map((r) => `| ${r.join(' | ')} |`).join('\n');
const num = (x: number | null, digits: number): string => (x === null ? '-' : x.toFixed(digits));
const dateOf = (jd: number | null): string => (jd === null ? '1 AU, best angle' : new Date((jd - JD_1970) * 86400e3).toISOString().slice(0, 10));

/** `otherReadings` as Markdown, the settled reading first. */
export function otherReport(settled: Verdict, others: readonly { reading: string; verdict: Verdict }[]): string {
  const of = (s: Spread): string[] => [String(s.n), pct(s.mean), num(s.rms === null ? null : s.rms * 100, 1), `${s.within20} of ${s.n}`, num(s.worst === null ? null : s.worst * 100, 1)];
  return ['# The settled table with one doubt at a time read the other way', '',
    'The list was written before the grader was run (docs/development/plan/S20-P5-satellite.md, 4.6). It changes no verdict: it shows how much of the result hangs on a reading.', '',
    table(['Read the other way', 'Class', 'n', 'Mean', 'Root mean square, %', 'Within ±20 %', 'Largest, %', 'Triple-junction: n', 'Mean', 'Root mean square, %', 'Within ±20 %', 'Largest, %', 'Mean packing'],
      [{ reading: 'as settled', verdict: settled }, ...others].map(({ reading, verdict: v }) => [reading, v.arrayClass, ...of(v.all), ...of(v.triple), v.bounds.B4.measured.replace('mean packing ', '')])), ''].join('\n');
}

/** The examination as Markdown: the verdict, every row with main's rule beside it, and what section 4.5 prints without a bound. */
export function examReport(t: ArrayTable, x: ExamResult, o: { title: string; heading: string[]; graded: boolean }): string {
  const v = x.verdict, inputOf = new Map(t.inputs.map((i) => [rowKey(i), i]));
  const counted = x.rows.filter((r) => r.graded && !x.seenArray.includes(r.key));
  const out: string[] = [`# ${o.title}`, '', ...o.heading.map((h) => `- ${h}`), ''];
  if (o.graded) {
    out.push('## Verdict', '', ...v.says.map((s) => `- ${s}`), '', table(
      ['Bound', 'Result', 'n', 'Measured'],
      Object.values(v.bounds).map((b) => [b.id, b.status, String(b.n), b.measured]),
    ), '');
  }
  out.push('## Every row', '', 'The error is (rule − published) / published. Main is the rule before this topic: I_d 0.77, 0.5 % a year, the full Sun at 1 AU, no packing.', '', table(
    ['Satellite', 'Cells', 'Area, m²', 'Mount', 'Compared on', 'β, °', 'k', 'I_d', 'Left', 'Published, W', 'Rule, W', 'Error', 'Main, W', 'Main’s error', 'Counted'],
    x.rows.map((r) => {
      const i = inputOf.get(r.key)!;
      return [
        r.key, `${i.cell}${i.cellBy === 'year' ? ' (by year)' : ''}, ${(i.efficiency! * 100).toFixed(1)} %${i.efficiencyBy === 'default' ? ' (default)' : ''}`,
        `${i.areaM2} ${i.areaKind}`, `${i.mount}${i.cantDeg ? `, cant ${i.cantDeg}°` : ''}`,
        `${dateOf(r.jd)}${r.season === 'none' ? '' : `, ${r.season}`}`, r.beta === null ? '-' : (r.beta / DEG).toFixed(1), `${r.k.toFixed(3)}${r.floored ? ' (floor)' : ''}`,
        r.Id.toFixed(3), r.left.toFixed(3), `${r.published} ${r.stage}${r.light === 'mean' ? ' mean' : ''}`,
        r.rule.toFixed(0), pct(r.e), r.main.toFixed(0), pct(r.eMain),
        !r.graded ? 'not graded' : x.seenArray.includes(r.key) ? 'seen, no' : 'yes',
      ];
    }),
  ), '');
  if (x.leftOut.length) out.push(`Left out before anything was computed: ${x.leftOut.map((l) => `${l.key} (${l.why})`).join('; ')}.`, '');
  if (x.seenNowhere.length) out.push(`Names in the overlap's list that no row has: ${x.seenNowhere.join('; ')}.`, '');

  const group = (name: string, rows: RowResult[]): string[] => {
    const s = spread(rows.map((r) => r.e)), m = spread(rows.map((r) => r.eMain));
    return [name, String(s.n), pct(s.mean), num(s.rms === null ? null : s.rms * 100, 1), pct(m.mean), num(m.rms === null ? null : m.rms * 100, 1)];
  };
  const cellOf = (r: RowResult): CellKind => inputOf.get(r.key)!.cell!, orbitOf = (r: RowResult): ArrayOrbit => inputOf.get(r.key)!.orbit!;
  out.push('## The counted satellites by group', '', table(['Group', 'n', 'Mean error', 'Root mean square, %', 'Main’s mean', 'Main’s root mean square, %'], [
    group('all', counted),
    group('triple-junction cells', counted.filter((r) => cellOf(r) === 'triple')),
    group('triple-junction cells, the type published', counted.filter((r) => cellOf(r) === 'triple' && inputOf.get(r.key)!.cellBy === 'published')),
    group('older cells', counted.filter((r) => cellOf(r) !== 'triple')),
    group('the default packing', counted.filter((r) => r.packing === 'default')),
    group('their own packing', counted.filter((r) => r.packing === 'own')),
    group('an area laid with cells', counted.filter((r) => r.packing === 'laid with cells')),
    group('a cell area', counted.filter((r) => r.packing === 'cell area')),
    ...(['leo', 'meo', 'geo'] as const).map((k) => group({ leo: 'low orbit', meo: 'medium orbit', geo: 'geostationary orbit' }[k], counted.filter((r) => orbitOf(r) === k))),
  ].filter((r) => r[1] !== '0')), '');

  const ratios = t.inputs.flatMap((i) => {
    const mine = x.rows.filter((r) => r.key === rowKey(i));
    return mine.filter((r) => r.stage === 'EOL').flatMap((old) => mine.filter((r) => r.stage === 'BOL' && r.season === old.season && r.light === old.light).map((young) => [
      rowKey(i), old.season, (old.published / young.published).toFixed(3), (old.rule / young.rule).toFixed(3), old.left.toFixed(3), young.left.toFixed(3),
    ]));
  });
  if (ratios.length) {
    out.push('## The end of life over the beginning', '', 'Of the figures compared, so with no season the rule’s ratio also holds the day and the angle; then the peak power left and the voltage factor when new.', '',
      table(['Satellite', 'Season', 'Published', 'Rule', 'Peak power left', 'Voltage when new'], ratios), '');
  }
  if (x.packings.length) out.push('## Packings', '', table(['Satellite', 'Own packing'], x.packings.map((p) => [p.key, p.packing.toFixed(3)])), '');
  if (x.batteries.length) {
    out.push('## Batteries', '', table(['Satellite', 'Depth by the rule', 'Depth published', 'Error', 'Counted'], x.batteries.map((b) => [
      b.key, num(b.depth, 3), num(b.published, 3), pct(b.e), !b.graded ? `no: ${b.why}` : x.seenBattery.includes(b.key) ? 'seen, no' : 'yes',
    ])), '');
  }
  return out.join('\n');
}

// ─── two readers side by side (section 4.2, step 1) ─────────────────────────

export interface CellDifference {
  key: string;
  part: 'inputs' | 'powers' | 'batteries';
  /** 'graded', or the place among the rows that are not; empty for the other parts */
  row: string;
  /** the column, or 'the whole row' where only one reader has it */
  column: string;
  a: unknown;
  b: unknown;
  quoteA: string;
  quoteB: string;
}

/** Columns that are read from another column's quote; the power's own columns from that of the power. */
const QUOTED_WITH: Readonly<Record<string, string>> = {
  ltanBy: 'ltanH', orbit: 'altitudeKm', areaKind: 'areaM2', cellBy: 'cell', efficiencyBy: 'efficiency', temperatureBy: 'temperatureC', yearsBy: 'years',
  cantDeg: 'mount', mountLine: 'mount', loadBy: 'loadW', energyBy: 'energyWh', depthKind: 'depth',
};

/** Two readers' tables cell by cell: how many cells both could have filled, and those that differ. Quotes, places and notes are shown and not compared. */
export function compareReadings(a: ArrayTable, b: ArrayTable): { cells: number; differ: CellDifference[] } {
  const skip = new Set(['name', 'variant', 'evidence', 'note', 'graded']);
  const out: CellDifference[] = [];
  let cells = 0;
  const keyed = (rows: readonly Row[], part: CellDifference['part']): Map<string, { key: string; row: string; cells: Row }> => {
    const map = new Map<string, { key: string; row: string; cells: Row }>(), others = new Map<string, number>();
    for (const r of rows) {
      const key = rowKey(r);
      let row = '';
      if (part === 'powers') {
        const k = (others.get(key) ?? 0) + 1;
        if ((r as PowerRow).graded) row = 'graded';
        else { row = `not graded ${k}`; others.set(key, k); }
      }
      map.set(`${key}\n${row}`, { key, row, cells: r });
    }
    return map;
  };
  // a cell that says how another was come by is settled from that one's quote
  const quote = (r: Row, column: string): string => {
    const e = r.evidence?.[column] ?? r.evidence?.[QUOTED_WITH[column] ?? 'watts'];
    return e ? `"${e.quote}" (${e.place})` : '';
  };
  for (const part of ['inputs', 'powers', 'batteries'] as const) {
    const ma = keyed(a[part], part), mb = keyed(b[part], part);
    for (const id of new Set([...ma.keys(), ...mb.keys()])) {
      const ra = ma.get(id), rb = mb.get(id), { key, row } = (ra ?? rb)!;
      if (!ra || !rb) {
        cells++;
        out.push({ key, part, row, column: 'the whole row', a: ra ? 'read' : 'no row', b: rb ? 'read' : 'no row', quoteA: '', quoteB: '' });
        continue;
      }
      const ca = ra.cells as unknown as Record<string, unknown>, cb = rb.cells as unknown as Record<string, unknown>;
      for (const column of new Set([...Object.keys(ca), ...Object.keys(cb)])) {
        if (skip.has(column)) continue;
        cells++;
        if ((ca[column] ?? null) !== (cb[column] ?? null)) out.push({ key, part, row, column, a: ca[column] ?? null, b: cb[column] ?? null, quoteA: quote(ra.cells, column), quoteB: quote(rb.cells, column) });
      }
    }
  }
  return { cells, differ: out };
}

/** The comparison as Markdown, for the seat that settles the cells. */
export function comparisonReport(c: { cells: number; differ: readonly CellDifference[] }, heading: readonly string[]): string {
  const show = (x: unknown): string => (x === null ? 'null' : String(x));
  const bar = (s: string): string => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ');
  return [
    '# Two readings of the closed set, cell by cell', '', ...heading.map((h) => `- ${h}`), '',
    `${c.differ.length} of ${c.cells} cells differ.`, '',
    ...(c.differ.length ? [table(
      ['Satellite', 'Part', 'Column', 'First reader', 'Second reader', 'First quote', 'Second quote'],
      c.differ.map((d) => [d.key, d.row ? `${d.part}, ${d.row}` : d.part, d.column, show(d.a), show(d.b), d.quoteA, d.quoteB].map(bar)),
    ), ''] : []),
  ].join('\n');
}

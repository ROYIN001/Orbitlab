/**
 * Power (roadmap D06, docs/ROADMAP-PART2-3.md; Phase 4 map §2.2 B): the
 * solar array and the battery a satellite needs, as SMAD sizes them — the
 * method TU Delft's reader (Zandbergen, *Spacecraft bus design and
 * sizing*, 2020, ch. 6) and MIT OCW 16.851 teach.
 *
 * 1. What the array must make in daylight, `arrayPowerRequired`: the loads
 *    by day through the regulator (efficiency X_d), plus the energy the
 *    loads draw through the eclipse, stored and given back through the
 *    battery (X_e), all delivered in the daylight part of the orbit.
 * 2. How big that array is, `arrayArea`: the flux, the cells' efficiency,
 *    the inherent losses of an assembled panel (I_d), the worst angle the
 *    Sun makes with it, and the output lost each year (L_d = (1 − d)^years),
 *    so it still makes enough at the end of life; a spinner's cells, round
 *    a cylinder, need π times the area of a panel facing the Sun.
 * 3. The battery, `batteryCapacity`: the eclipse's energy over the depth
 *    of discharge allowed and the battery-to-load efficiency (TU Delft
 *    Eq. [81]). How deep a battery may be discharged depends on how many
 *    times it will be (`cyclesPerYear`): flown values are in
 *    `FLOWN_BATTERIES`.
 *
 * The eclipse and the daylight per orbit come from src/orbit/eclipse.ts.
 * tests/power.test.ts holds each function to the published worked examples
 * (V-P1–V-P4) and the constants to their sources.
 *
 * TEMPLATE DEFAULTS. The efficiencies, degradations and depths of
 * discharge below are typical textbook figures, each with its source; a
 * design that uses one is using a textbook default, not its own hardware's
 * figure, and the satellite builder says so.
 *
 * DOM-free, SI units inside: W, W/m², m², s, J (1 Wh = 3600 J), rad.
 */
import { DEG } from '../physics/constants';
import { AU, sunState } from '../astro/base/sun-moon';
import { jd2, utcToTt } from '../astro/base/time';
import type {
  ArrayArea, ArrayAreaInput, ArrayMount, ArrayPowerInput, BatteryInput, FlownDepthOfDischarge, PowerCore, PowerRegulation,
} from './satellite-cores';

export type {
  ArrayArea, ArrayAreaInput, ArrayMount, ArrayPowerInput, BatteryInput, FlownDepthOfDischarge, PowerRegulation,
} from './satellite-cores';

// ─── sunlight ───────────────────────────────────────────────────────────────

/**
 * The solar flux at 1 AU, W/m²: 1361, the IAU's nominal total solar
 * irradiance (IAU 2015 Resolution B3; Prša et al., AJ 152:41, 2016,
 * arXiv:1510.07674, p. 3 — the solar-cycle-23 mean TSI, 1361 ± 1 W/m²),
 * as NASA's Earth fact sheet gives it (1361.0 W/m²).
 *
 * Textbooks of the 1990s and 2000s use 1367 or 1368 W/m² (SMAD 3rd ed.;
 * TU Delft; MIT 16.851; Valispace's tutorial), the value before the
 * TIM/SORCE measurements, 0.4 % higher; worked examples are checked with
 * their own figure. The long-term propagator's sunlight pressure
 * (`DEFAULT_CONSTANTS.radiationPressure`, src/astro/propagate/core.ts) is
 * this 1361 W/m² over c, as it has been since the propagator moved onto the
 * astro base (the old propagator held 1367 W/m² over c, 4.56e-6 N/m²).
 */
export const SOLAR_FLUX_1AU = 1361;

/**
 * The solar flux at the Earth on Julian date `jd`, W/m²: `SOLAR_FLUX_1AU`
 * × (1 AU / r)², r the Sun's distance from the base's `sunState` (src/astro/base/sun-moon.ts, at the date taken as TT; the
 * inverse square is TU Delft's
 * Eq. [80], p. 124, in W/m²; its [79] is the same for W/kg). The Earth's
 * eccentric orbit swings it
 * by ±3.4 % over a year: about 1408 W/m² at perihelion in early January,
 * 1317 W/m² at aphelion in early July.
 */
export function solarFlux(jd: number): number {
  const s = sunState(utcToTt(jd2(jd))).r;
  const r = Math.hypot(s.x, s.y, s.z);
  return SOLAR_FLUX_1AU * (AU / r) ** 2;
}

// ─── template defaults (sourced) ────────────────────────────────────────────

/**
 * SMAD's path efficiencies from the array to the loads, by day (X_d) and
 * through the battery in eclipse (X_e), for the two ways of regulating an
 * array: direct energy transfer (DET) and peak-power tracking (PPT). As
 * tabulated in MIT OCW 16.851 Satellite Engineering (2003), Problem Set 4
 * solution, Table 1:
 * https://ocw.mit.edu/courses/16-851-satellite-engineering-fall-2003/81f80cdc5f01208a496a412a52b00a71_ps4_cg_solution.pdf
 * TU Delft's reader (p. 120) takes 80 % and 60 % "for first design
 * purposes". Template defaults.
 */
export const PATH_EFFICIENCY: Readonly<Record<PowerRegulation, { readonly Xd: number; readonly Xe: number }>> = {
  DET: { Xd: 0.85, Xe: 0.65 },
  PPT: { Xd: 0.8, Xe: 0.6 },
};

/**
 * The inherent degradation I_d of an assembled array (design, shadowing,
 * temperature): 0.77, SMAD's worst case (MIT 16.851 PS4, Table 1). The
 * default of the designs made before S20 Phase 5; a new template's comes from
 * its parts (`inherentDegradation`, below).
 */
export const INHERENT_DEGRADATION = 0.77;

/**
 * The worst angle between the Sun and a body-fixed array's normal over a
 * year, rad: 23.5°, the Sun's declination at the solstices (MIT 16.851 PS4,
 * Table 1; TU Delft p. 133). A template default for body-mounted panels
 * and spinners.
 */
export const WORST_SUN_ANGLE = 23.5 * DEG;

/** Solar cell technologies with a sourced degradation. */
export type CellType = 'Si' | 'GaAs' | 'multijunction';

/**
 * The output a cell type loses each year, 0–1: silicon 3.75 %, gallium
 * arsenide 2.75 %, multijunction 0.5 %, worst case (MIT 16.851 PS4, Table
 * 1). TU Delft (p. 124) gives, for GEO, silicon 4 % and gallium arsenide
 * 1–1.5 % a year. Template defaults.
 */
export const CELL_DEGRADATION_PER_YEAR: Readonly<Record<CellType, number>> = {
  Si: 0.0375,
  GaAs: 0.0275,
  multijunction: 0.005,
};

/** The battery-to-load efficiency η_BAT: 0.9 (MIT 16.851 PS4, Table 1; TU Delft p. 125, "usually … in the range 90%"). A template default. */
export const BATTERY_TO_LOAD_EFFICIENCY = 0.9;

/**
 * Depth-of-discharge limits, 0–1, as sourced guidance: in low orbit SMAD's
 * worst case, nickel–hydrogen 40 % and nickel–cadmium 10 % (MIT 16.851
 * PS4, Table 1); in GEO, with only about 90 eclipses a year, "much higher
 * values (80%)" (TU Delft p. 125). Flown values: `FLOWN_BATTERIES`.
 */
export const DOD_GUIDANCE = {
  leo: { NiH2: 0.4, NiCd: 0.1 },
  geo: 0.8,
} as const;

/** How much more cell area a mount needs than a panel facing the Sun, on top of cos θ (TU Delft p. 133): a spinner's cells go round a cylinder, and only its projection, 1/π of them, faces the Sun. */
export const MOUNT_FACTOR: Readonly<Record<ArrayMount, number>> = {
  tracking: 1,
  oneAxis: 1,
  sunSide: 1,
  body: 1,
  zenith: 1,
  spinner: Math.PI,
};

/** A Julian year, s: what `cyclesPerYear` counts over. */
export const JULIAN_YEAR = 365.25 * 86400;

// ─── the array ──────────────────────────────────────────────────────────────

const inUnit = (x: number): boolean => x > 0 && x <= 1;
const nonNegative = (x: number): boolean => x >= 0 && Number.isFinite(x);

/**
 * The power the array must give in daylight, W (TU Delft p. 120; SMAD):
 *
 *   P_sa = (P_e·T_e/X_e + P_d·T_d/X_d) / T_d
 *
 * The eclipse's loads reach the loads through the battery (X_e), the day's
 * directly (X_d), and both are made while the Sun shines, T_d a
 * revolution. Throws a `RangeError` for a daylight of no length, a
 * negative load or time, or an efficiency outside (0, 1].
 */
export function arrayPowerRequired(i: ArrayPowerInput): number {
  if (!(i.Td > 0) || !Number.isFinite(i.Td)) throw new RangeError(`Td must be more than 0 s (got ${i.Td})`);
  if (!nonNegative(i.Te)) throw new RangeError(`Te must be 0 s or more (got ${i.Te})`);
  if (!nonNegative(i.dayLoad) || !nonNegative(i.eclipseLoad)) throw new RangeError(`the loads must be 0 W or more (got ${i.dayLoad}, ${i.eclipseLoad})`);
  if (!inUnit(i.Xd) || !inUnit(i.Xe)) throw new RangeError(`Xd and Xe must be in (0, 1] (got ${i.Xd}, ${i.Xe})`);
  return ((i.eclipseLoad * i.Te) / i.Xe + (i.dayLoad * i.Td) / i.Xd) / i.Td;
}

/**
 * The array that gives `Psa` at the end of life (TU Delft pp. 123–124,
 * Eqs. [74], [77], [78], and p. 133; MIT 16.851 PS4):
 *
 *   P_BOL = S·η·I_d·cos θ       W/m² facing the Sun at the worst angle θ
 *   L_d   = (1 − d)^years       the output left after the years
 *   P_EOL = P_BOL·L_d
 *   A     = (P_sa / P_EOL) × the mount's factor (π for a spinner)
 *
 * `pBol` and `pEol` are per square metre of array facing the Sun; `area`
 * is the cells to fit. A tracking wing that turns to the Sun has θ = 0 (a
 * wing turning about one axis still sees β or the season's angle: the
 * caller gives θ). Throws a `RangeError` for a flux or power below zero, an
 * efficiency or I_d outside (0, 1], θ outside [0°, 90°), a degradation
 * outside [0, 1) or negative years.
 */
export function arrayArea(i: ArrayAreaInput): ArrayArea {
  if (!nonNegative(i.Psa)) throw new RangeError(`Psa must be 0 W or more (got ${i.Psa})`);
  if (!(i.flux > 0) || !Number.isFinite(i.flux)) throw new RangeError(`the flux must be more than 0 W/m² (got ${i.flux})`);
  if (!inUnit(i.cellEff) || !inUnit(i.Id)) throw new RangeError(`cellEff and Id must be in (0, 1] (got ${i.cellEff}, ${i.Id})`);
  if (!(i.sunAngle >= 0 && i.sunAngle < Math.PI / 2)) throw new RangeError(`sunAngle must be in [0, π/2) rad (got ${i.sunAngle})`);
  if (!(i.degPerYear >= 0 && i.degPerYear < 1)) throw new RangeError(`degPerYear must be in [0, 1) (got ${i.degPerYear})`);
  if (!nonNegative(i.years)) throw new RangeError(`years must be 0 or more (got ${i.years})`);
  // own keys only: a design read from a file could name 'toString'
  if (!Object.hasOwn(MOUNT_FACTOR, i.mount)) throw new RangeError(`not a mount: ${String(i.mount)}`);
  const factor = MOUNT_FACTOR[i.mount];
  const pBol = i.flux * i.cellEff * i.Id * Math.cos(i.sunAngle);
  const lifeFactor = (1 - i.degPerYear) ** i.years;
  const pEol = pBol * lifeFactor;
  return { pBol, pEol, lifeFactor, area: (i.Psa / pEol) * factor };
}

// ─── the array of a real satellite (S20 Phase 5) ────────────────────────────

/**
 * What a published PANEL area gives, from the parts of the loss
 * (docs/development/plan/S20-P5-satellite.md §3). On main before it the
 * designer took SMAD's 0.77 and 0.5 % a year with the full Sun, and gave 16 to
 * 57 % more than six of seven flown arrays make. Each part below has its own
 * source and none was fitted to a satellite's power;
 * tests/satellite-array.test.ts holds them to the sources. The rule was then
 * examined twice on satellites kept closed until it was written, and is
 * outside class C both times (docs/VALIDATION.md, section 9): where the kind
 * of cell is published the mean is right, and one satellite may be a third off
 * with triple-junction cells and more with older ones (the largest +94.9 %).
 * Nothing here was changed for either result, and there is no third set, so a
 * change of the parts of the loss, the life or a mount's share of the Sun is a
 * rule that nobody has examined (tests/satellite-array-exam-result.test.ts
 * then fails). The choice of the day and the top face's battery are held by
 * tests/satellite-array.test.ts.
 */
export type ArrayOrbit = 'leo' | 'meo' | 'geo';

/** The part of a panel its cells cover, by the cells' data-sheet area: 0.74, the mean of four spacecraft (Galileo 0.717, SMAP 0.80, GOES-R 0.67, Sentinel-2 0.75; the brief's §3.1 has how far each is published). A satellite's own is better. */
export const ARRAY_PACKING = 0.74;

/** The packing of an area published as laid with cells ("photovoltaic assembly"), which leaves only the gaps between them: 0.90 (NASA CR-195029, NTRS 19950018008, p. 2-38). */
export const LAID_PACKING = 0.9;

/** Glass 0.985, mismatch 0.980, measurement 0.980, harness and diodes 0.960, as far as the regulator (NASA CR-195029, NTRS 19950018008, p. 2-38). */
export const ARRAY_ASSEMBLY = 0.985 * 0.98 * 0.98 * 0.96;

/** A panel's temperature in sunlight, °C: 70 in low orbit (CR-195029 p. 2-40), 54 in medium and 53 in geostationary orbit (JPL, Solar Cell Array Design Handbook, NTRS 19770007250, p. 8.5-4). */
export const CELL_TEMPERATURE: Readonly<Record<ArrayOrbit, number>> = { leo: 70, meo: 54, geo: 53 };

/** What a triple-junction cell's output loses per kelvin above the 28 °C its efficiency is given at: 0.23 % (the data sheets of AZUR 3G30, ZTJ, UTJ and XTJ Prime have 0.21 to 0.27 %, new). */
export const CELL_TEMPERATURE_COEFFICIENT = -0.0023;

/** I_d from its parts: packing × assembly × temperature, 0–1. */
export function inherentDegradation(i: { orbit: ArrayOrbit; packing?: number; temperature?: number; coefficient?: number }): number {
  const { packing = ARRAY_PACKING, temperature = CELL_TEMPERATURE[i.orbit], coefficient = CELL_TEMPERATURE_COEFFICIENT } = i;
  if (!inUnit(packing)) throw new RangeError(`the packing must be in (0, 1] (got ${packing})`);
  const id = packing * ARRAY_ASSEMBLY * (1 + coefficient * (temperature - 28));
  if (!inUnit(id)) throw new RangeError(`no inherent degradation at ${temperature} °C`);
  return id;
}

/** 1-MeV electrons per cm² a year: 1e14 is ten years in low orbit and 1e15 fifteen in geostationary (Spectrolab's XTJ Prime sheet); 4.7e14 is ten years in medium orbit (Aerospace 2025, 12, 633). */
export const FLUENCE_PER_YEAR: Readonly<Record<ArrayOrbit, number>> = { leo: 1e13, meo: 4.7e13, geo: 1e15 / 15 };

/** What is left of a triple-junction cell's peak power: 3e13 from ZTJ's sheet, the others the mean of AZUR 3G30 (8 × 8 cm), ZTJ and XTJ Prime (its AIAA column). */
const CELLS_LEFT: readonly (readonly [number, number])[] = [[3e13, 0.99], [1e14, 0.952], [5e14, 0.903], [1e15, 0.863], [1e16, 0.633]];

/** The part of a triple-junction cell's output left after `fluence` 1-MeV electrons per cm²: linear from 1 to the first point, then linear in the logarithm; past 1e16 the last. */
export function cellsRemaining(fluence: number): number {
  if (!nonNegative(fluence)) throw new RangeError(`the fluence must be 0 or more (got ${fluence})`);
  const [first, left] = CELLS_LEFT[0];
  if (fluence <= first) return 1 - ((1 - left) * fluence) / first;
  for (let k = 1; k < CELLS_LEFT.length; k++) {
    const [a, ya] = CELLS_LEFT[k - 1], [b, yb] = CELLS_LEFT[k];
    if (fluence <= b) return ya + ((yb - ya) * Math.log(fluence / a)) / Math.log(b / a);
  }
  return CELLS_LEFT[CELLS_LEFT.length - 1][1];
}

/**
 * The part of an array's output left after `years` in `orbit`: the cells'
 * after the fluence, × ultraviolet 0.983, contamination 0.99, micrometeorites
 * 0.99 and thermal cycling 0.9975 a year (Landis and Bailey, AIAA-2002-0718,
 * NTRS 20030006444, p. 2).
 */
export function arrayLife(orbit: ArrayOrbit, years: number): number {
  if (!nonNegative(years)) throw new RangeError(`years must be 0 or more (got ${years})`);
  return cellsRemaining(FLUENCE_PER_YEAR[orbit] * years) * 0.983 * 0.99 * 0.99 * (1 - 0.0025) ** years;
}

/** `arrayLife` as the loss a year a design stores: (1 − d)^years is what is left. A life under half a year has half a year's. */
export function arrayLossPerYear(orbit: ArrayOrbit, years: number): number {
  if (!nonNegative(years)) throw new RangeError(`years must be 0 or more (got ${years})`);
  const y = Math.max(0.5, years);
  return 1 - arrayLife(orbit, y) ** (1 / y);
}

/**
 * What a mount gets of the Sun: the mean over the sunlit part of a revolution
 * of the cosine between the Sun and the array's normal, never negative.
 * `beta` is the Sun's elevation above the orbit plane, rad; `daylight` the
 * sunlit part of the revolution, 0–1; `side` the side of the plane a
 * `sunSide` wing faces (+1: the way the angular momentum points). `zenith` is
 * a circular orbit's, good to an eccentricity of about 0.02.
 */
export function sunOnMount(mount: ArrayMount, beta: number, daylight: number, side: 1 | -1 = 1): number {
  switch (mount) {
    case 'tracking': return 1;
    case 'oneAxis': return Math.cos(beta);
    case 'sunSide': return Math.max(0, side * Math.sin(beta));
    case 'body': return Math.cos(WORST_SUN_ANGLE);
    case 'zenith': return Math.cos(beta) / (Math.PI * daylight);
    case 'spinner': return Math.cos(WORST_SUN_ANGLE) / Math.PI;
    default: throw new RangeError(`not a mount: ${String(mount)}`);
  }
}

/** The least `sunOnMount` an array is sized with. On a day with less the mount does not suit the orbit, and the answer says so. */
export const MIN_SUN = 0.1;

/**
 * The mean power a `zenith` array's battery gives over a revolution, W: the
 * loads in the shadow, and what the array is short of near dawn and dusk.
 * `noon` is the power the regulator passes on with the Sun at the top of its
 * arc, `dark` the shadow's part of the revolution.
 */
export function zenithBattery(i: { noon: number; dayLoad: number; eclipseLoad: number; dark: number }): number {
  const { noon, dayLoad, eclipseLoad, dark } = i;
  if (!nonNegative(noon) || !nonNegative(dayLoad) || !nonNegative(eclipseLoad)) throw new RangeError('the powers must be 0 W or more');
  // the array covers the day's load within φ₀ of the top
  const phi0 = noon > dayLoad ? Math.acos(dayLoad / noon) : 0;
  return eclipseLoad * dark + dayLoad * (1 - dark - phi0 / Math.PI) - (noon * (1 - Math.sin(phi0))) / Math.PI;
}

/** One day of the year an array is sized over (`eclipseYear`, src/orbit/eclipse.ts, or the closed form's). */
export interface ArrayDay {
  /** Julian date; β then, rad */
  jd: number;
  beta: number;
  /** the shadow in that day's revolution and the revolution, s; the Sun's flux, W/m² */
  eclipse: number;
  period: number;
  flux: number;
}

export interface YearArrayInput {
  dayLoad: number;
  eclipseLoad: number;
  Xd: number;
  Xe: number;
  cellEff: number;
  Id: number;
  degPerYear: number;
  years: number;
  mount: ArrayMount;
}

export interface YearArray {
  /** the day that asks the most of the array, and what the mount gets of the Sun on it (no less than `MIN_SUN`) */
  day: ArrayDay;
  k: number;
  /** on some day of the year the mount gets less than `MIN_SUN`: it does not suit this orbit, and the area is only the least it would take */
  unfit: boolean;
  /** the day the mount gets the least of the Sun on, the one to name where it does not suit the orbit */
  darkest: ArrayDay;
  /** the side of the orbit plane a `sunSide` wing faces: the one the Sun is on for most of the year */
  side: 1 | -1;
  /** the mean the array gives over the daylight, W, and the array that gives it */
  power: number;
  array: ArrayArea;
}

/** P_sa of a `zenith` array: its own output and the energy its battery carries, solved together (the brief's §3.5). */
function zenithPower(i: YearArrayInput, day: ArrayDay): number {
  const dark = day.eclipse / day.period;
  const all = i.eclipseLoad * dark + i.dayLoad * (1 - dark);
  // the array's mean over a revolution that `noon` asks for: falls as `noon` rises, so one answer
  const asked = (noon: number): number => all / i.Xd + zenithBattery({ noon, dayLoad: i.dayLoad, eclipseLoad: i.eclipseLoad, dark }) * (1 / i.Xe - 1 / i.Xd);
  let lo = 0, hi = Math.PI * i.Xd * asked(0);
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    if (mid / (Math.PI * i.Xd) < asked(mid)) lo = mid; else hi = mid;
  }
  return asked((lo + hi) / 2) / (1 - dark);
}

/**
 * The array a year asks for: each day has its β, its shadow and its distance
 * from the Sun, and the array is sized (`arrayArea`) on the day with the
 * largest P_sa over what the mount gets of that day's Sun. For a one-axis wing
 * in geostationary orbit under a constant load that is the June solstice, with
 * no eclipse. Both the bench and the requirements page size with this.
 */
export function sizeArrayOverYear(days: readonly ArrayDay[], i: YearArrayInput): YearArray {
  if (!days.length) throw new RangeError('no days to size the array over');
  let north = 0;
  for (const d of days) north += Math.sign(d.beta);
  const side = north < 0 ? -1 : 1;
  let best: { day: ArrayDay; raw: number; power: number; asks: number } | null = null, darkest = days[0], least = Infinity;
  for (const day of days) {
    const Td = day.period - day.eclipse;
    const raw = sunOnMount(i.mount, day.beta, Td / day.period, side);
    const power = i.mount === 'zenith' ? zenithPower(i, day)
      : arrayPowerRequired({ dayLoad: i.dayLoad, eclipseLoad: i.eclipseLoad, Td, Te: day.eclipse, Xd: i.Xd, Xe: i.Xe });
    const asks = power / (day.flux * Math.max(MIN_SUN, raw));
    if (raw < least) [darkest, least] = [day, raw];
    // between days that ask the same (no load, or two under the floor) the one with the least Sun
    if (!best || asks > best.asks || (asks === best.asks && day.flux * raw < best.day.flux * best.raw)) best = { day, raw, power, asks };
  }
  const { day, raw, power } = best!;
  const k = Math.max(MIN_SUN, raw);
  const factor = MOUNT_FACTOR[i.mount];
  const array = arrayArea({
    Psa: power, flux: day.flux, cellEff: i.cellEff, Id: i.Id, sunAngle: Math.acos(Math.min(1, k * factor)), degPerYear: i.degPerYear, years: i.years, mount: i.mount,
  });
  return { day, k, unfit: least < MIN_SUN, darkest, side, power, array };
}

// ─── the battery ────────────────────────────────────────────────────────────

/**
 * The battery's capacity, J (TU Delft Eq. [81], p. 125):
 *
 *   E_BAT = P·t / (DoD·η_BAT)
 *
 * the eclipse's load over the eclipse, over the share of the battery that
 * may be used each cycle and the battery-to-load efficiency. In joules, SI;
 * batteries are rated in Wh (÷ 3600), as the design stores them. Throws a
 * `RangeError` for a negative load or time, or a DoD or efficiency outside
 * (0, 1] — an efficiency above 1 would make energy (Valispace's tutorial
 * divides by 1.045, a defect tests/power.test.ts records).
 */
export function batteryCapacity(i: BatteryInput): number {
  if (!nonNegative(i.eclipseLoad) || !nonNegative(i.Te)) throw new RangeError(`the load and the eclipse must be 0 or more (got ${i.eclipseLoad} W, ${i.Te} s)`);
  if (!inUnit(i.dod)) throw new RangeError(`dod must be in (0, 1] (got ${i.dod})`);
  if (!inUnit(i.eff)) throw new RangeError(`eff must be in (0, 1] (got ${i.eff})`);
  return (i.eclipseLoad * i.Te) / (i.dod * i.eff);
}

/** What a satellite's power is sized from: the year's days, the day of the longest eclipse, and the design's own figures. */
export interface PowerOverYearInput extends Omit<YearArrayInput, 'Xd' | 'Xe'> {
  days: readonly ArrayDay[];
  /** the longest eclipse of the year, which sizes the battery of every mount but `zenith` */
  worst: ArrayDay;
  regulation: PowerRegulation;
  dod: number;
  batteryEff: number;
  /** the array the satellite carries, m²; without one, the array it needs */
  area?: number;
}

export interface PowerOverYear extends YearArray {
  /** what the array carried gives over the daylight of that day at the end of life, W */
  gives: number;
  /** the battery it needs, and what a revolution draws from it at most, J */
  battery: number;
  drawn: number;
}

/**
 * The array and the battery of a satellite over a year, for the bench and
 * the requirements page alike (M-ORBIT-046): `sizeArrayOverYear`, then the
 * battery for the longest eclipse. A `zenith` array leaves its battery the
 * loads near dawn and dusk too, by how large it is, so its battery follows
 * the array carried, on the day that draws the most: as β grows the shadow
 * shortens, and that shortage grows faster.
 */
export function sizePowerOverYear(i: PowerOverYearInput): PowerOverYear {
  if (!Object.hasOwn(PATH_EFFICIENCY, i.regulation)) throw new RangeError(`not a regulation: ${String(i.regulation)}`);
  const { Xd, Xe } = PATH_EFFICIENCY[i.regulation];
  const year = sizeArrayOverYear(i.days, { ...i, Xd, Xe });
  const area = i.area ?? year.array.area;
  // a square metre facing the Sun at the end of life, W per W/m² of sunlight
  const old = i.cellEff * i.Id * year.array.lifeFactor;
  const sun = sunOnMount(i.mount, year.day.beta, 1 - year.day.eclipse / year.day.period, year.side);
  let eclipseLoad = i.eclipseLoad, Te = i.worst.eclipse;
  if (i.mount === 'zenith') {
    Te = i.worst.period;
    eclipseLoad = Math.max(...i.days.map((d) => zenithBattery({
      noon: Xd * area * d.flux * old * Math.cos(d.beta), dayLoad: i.dayLoad, eclipseLoad: i.eclipseLoad, dark: d.eclipse / d.period,
    })));
  }
  return {
    ...year, gives: area * year.day.flux * old * sun,
    battery: batteryCapacity({ eclipseLoad, Te, dod: i.dod, eff: i.batteryEff }), drawn: batteryCapacity({ eclipseLoad, Te, dod: 1, eff: i.batteryEff }),
  };
}

/**
 * Charge–discharge cycles a year for an orbit of `period` s, one eclipse a
 * revolution: a Julian year over the period — 5 844 at 90 minutes, "more
 * than 5,000 cycles per year" in low orbit (NASA/TM—2007-215044, p. 2).
 * An upper bound: a dawn–dusk sun-synchronous orbit has eclipse-free
 * months, and GEO has eclipses only in two seasons of about 45 days, some
 * 90 a year, not 365 (`worstEclipse` and `sampledEclipse` show which).
 */
export function cyclesPerYear(period: number): number {
  if (!(period > 0) || !Number.isFinite(period)) throw new RangeError(`the period must be more than 0 s (got ${period})`);
  return JULIAN_YEAR / period;
}

// ─── flown batteries (sourced guidance) ─────────────────────────────────────

/** A flown battery's depth of discharge, with the life and cycles it was sized for. */
export interface FlownBattery extends FlownDepthOfDischarge {
  /** as the table gives it */
  launched: string;
  /** years the battery was sized for */
  lifeYears: number;
  /** the table's "less than" cycles over that life, where it gives one */
  maxCycles?: number;
  /** °C, the range the table gives */
  temperatureC: readonly [number, number];
  /** the DoD is an upper bound ("< 10 %") */
  dodAtMost?: true;
  note?: string;
}

const BRITTON =
  'D.L. Britton and T.B. Miller, Battery Fundamentals and Operations, NASA Glenn Research Center, April 2000; '
  + 'as Table 42 in B.T.C. Zandbergen, Spacecraft bus design and sizing, TU Delft 2020, p. 125';

/**
 * Depths of discharge that flew, as sourced guidance for choosing one
 * (map §2.2 B): Britton & Miller's sample battery configurations, as
 * reproduced in TU Delft's reader, Table 42. All nickel batteries of
 * 1999–2003; low orbits kept 10–30 %, a GEO battery with 90 cycles a year
 * 73 %. Launch dates are the table's (written in 2000, so Aqua's and
 * HST's are plans).
 */
export const FLOWN_BATTERIES: readonly FlownBattery[] = [
  { spacecraft: 'Landsat-7', launched: 'April 1999', battery: '2 × 50 Ah NiH₂, 17 cells each', orbit: 'LEO', lifeYears: 5, maxCycles: 30000, dod: 0.17, temperatureC: [0, 10], source: BRITTON },
  { spacecraft: 'EOS Terra', launched: 'December 1999', battery: '2 × 50 Ah NiH₂, 54 cells each', orbit: 'LEO', lifeYears: 5, maxCycles: 30000, dod: 0.3, temperatureC: [-5, 10], source: BRITTON },
  {
    spacecraft: 'TDRS-H', launched: 'June 2000', battery: '1 × 110 Ah NiH₂, three 8-cell packs and one 5-cell pack', orbit: 'GEO', lifeYears: 15, dod: 0.73,
    temperatureC: [5, 5], note: 'assuming 3 failed cells', source: BRITTON,
  },
  { spacecraft: 'EOS PM-1 Aqua', launched: 'May 2002', battery: '1 × 160 Ah NiH₂, 24 cells', orbit: 'LEO', lifeYears: 6, maxCycles: 35000, dod: 0.3, temperatureC: [0, 10], source: BRITTON },
  {
    spacecraft: 'POES L, M', launched: 'September 2000, June 2002', battery: '3 × 40 Ah NiCd, 17 cells each', orbit: 'LEO', lifeYears: 2, dod: 0.21,
    temperatureC: [5, 5], note: 'LEO/polar; 2 years design, 3 years goal; the table prints "DOD 0 21%"', source: BRITTON,
  },
  {
    spacecraft: 'HST', launched: '2003 battery change-out, Servicing Mission 4', battery: '6 × 80 Ah NiH₂, 22 cells each', orbit: 'LEO', lifeYears: 5, maxCycles: 32000,
    dod: 0.1, dodAtMost: true, temperatureC: [-5, 5], source: BRITTON,
  },
];

/** The module against its contract (src/orbit/satellite-cores.ts). */
export const powerCore = {
  SOLAR_FLUX_1AU, solarFlux, arrayPowerRequired, arrayArea, batteryCapacity, cyclesPerYear,
} satisfies PowerCore;

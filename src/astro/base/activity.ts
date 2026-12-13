/**
 * The Sun's activity and the geomagnetic field as the density reads them
 * (roadmap R05, P2.5): for each UT day, what NRLMSISE-00 asks for — the
 * previous day's 10.7 cm solar radio flux F10.7, its 81-day mean centred on
 * the day, and the day's planetary Ap — either held at one of ECSS's standard
 * levels, or a daily series built by the caller.
 *
 * The types, ECSS's levels and the two readers `indicesAt` and `indicesOver`
 * were copied unchanged from src/physics/propagator/activity.ts (since removed)
 * (docs/development/plan/S20-WO.md, section 7): they are data and arithmetic
 * on it, and the propagator's core needs them. The loaders that read files
 * and build the measured series stay outside src/astro.
 *
 * A series is plain arrays, so it crosses to the lifetime worker as it is.
 * DOM-free.
 */

/** What NRLMSISE-00 reads of the Sun and the field for a day (solar flux units, 10⁻²² W m⁻² Hz⁻¹). */
export interface Indices {
  /** the previous day's observed F10.7 */
  f107: number;
  /** the 81-day mean of the observed F10.7, centred on the day */
  f107a: number;
  /** the day's planetary Ap */
  ap: number;
}

/** Indices day by day: day k (from 0 h UT of Julian date `from` + k) reads f107[k], f107a[k], ap[k]; held at the ends. */
export interface DailyActivity { from: number; f107: number[]; f107a: number[]; ap: number[] }

/** What the density reads: fixed indices or a series through time. */
export type Activity = Indices | DailyActivity;

/**
 * ECSS's levels of long-term solar and geomagnetic activity
 * (ECSS-E-ST-10-04C, 15 November 2008, Annex G): low F10.7 = F10.7avg = 65,
 * Ap = 0; moderate 140, 15; high (long-term) 250, 45 — the three its tables
 * of NRLMSISE-00 are given for.
 */
export const ECSS_LEVELS = {
  low: { f107: 65, f107a: 65, ap: 0 },
  moderate: { f107: 140, f107a: 140, ap: 15 },
  high: { f107: 250, f107a: 250, ap: 45 },
} as const satisfies Record<string, Indices>;
export type EcssLevel = keyof typeof ECSS_LEVELS;

/** The indices at `jd`. */
export function indicesAt(a: Activity, jd: number): Indices {
  if (!('from' in a)) return a;
  const n = a.f107.length;
  const k = Math.max(0, Math.min(n - 1, Math.floor(jd - a.from)));
  return { f107: a.f107[k], f107a: a.f107a[k], ap: a.ap[k] };
}

/** The indices' mean over the days from `jd0` to `jd1` (at least the first day's). */
export function indicesOver(a: Activity, jd0: number, jd1: number): Indices {
  if (!('from' in a)) return a;
  const n = a.f107.length;
  const k0 = Math.max(0, Math.min(n - 1, Math.floor(jd0 - a.from)));
  const k1 = Math.max(k0 + 1, Math.min(n, Math.floor(jd1 - a.from)));
  let f107 = 0, f107a = 0, ap = 0;
  for (let k = k0; k < k1; k++) { f107 += a.f107[k]; f107a += a.f107a[k]; ap += a.ap[k]; }
  const m = k1 - k0;
  return { f107: f107 / m, f107a: f107a / m, ap: ap / m };
}

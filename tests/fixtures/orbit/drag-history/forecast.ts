/**
 * The two stand-in forecasts of the Sun of S20-3B-OE9 section 11 (its recipe, which is H8's), coded by the reference
 * author for tests/heavy/drag-history.test.ts: the Sun as it could have been forecast on the day of the latest set,
 * from GFZ's daily history (src/data/solar-daily.json) before that day alone.
 *
 * t is the day of the latest set; D the days from 1954-01-01 to it, whole, down. A minimum of `CYCLE_MINIMA` (its
 * month's 15th) counts once 365 days have passed since it; the last that counts begins the present cycle. For a day d
 * at phase φ = (d − m₀) mod 4,018 from the present cycle's minimum m₀: from each counted cycle's minimum m, the
 * 90-day means of the observed F10.7 and of the Ap centred on m + φ, where those 90 days lie inside the history
 * before D, the present cycle's only from its second round on; f and A the means over those cycles, σ the standard
 * deviation of their fluxes (divisor n − 1). Computed every 15 days from D and held between.
 *
 * - Mean cycle: F = f on the expected side, f + σ on the high, f − σ on the low.
 * - With fading: F = f + g w ± σ √(1 − w²), w = exp(−(d − D)/700), g the mean flux of the 180 days before D less f
 *   of day D − 90.
 *
 * F is at least 65 on every side; the Ap is A on every side; before D both are as measured. The series is formed as
 * `measuredActivity` forms it: the day before's flux, the 81-day centred mean of the flux, the day's Ap.
 *
 * Readings coded where the recipe leaves a choice: "90 days centred on m + φ" are the days m + φ − 45 to m + φ + 44;
 * "before D" is up to day D − 1; f, A and σ are held on the 15-day grid from D while w runs day by day; f of day
 * D − 90 is the recipe's f for that day (so the present cycle, in its first round there, is left out), not held;
 * the series runs 41 days past what a run reads, so that no 81-day mean it reads is cut short.
 */
import { CYCLE_MINIMA, type SolarDaily } from '../../../../src/orbit/solar-series';
import type { DailyActivity } from '../../../../src/astro/base/activity';
import type { SunSides } from '../../../../src/orbit/drag-history';

export type ForecastKind = 'mean' | 'fading';

const jdOf = (y: number, m: number, d: number): number => Date.UTC(y, m - 1, d) / 86400000 + 2440587.5;
const jdOfDate = (s: string): number => jdOf(Number(s.slice(0, 4)), Number(s.slice(5, 7)), Number(s.slice(8, 10)));
const CYCLE = 4018;
const mod = (x: number, n: number): number => ((x % n) + n) % n;

/** The Sun's three sides as forecast on the day of `latestJd`, as far as `days` days past it. */
export function forecastSides(h: SolarDaily, latestJd: number, kind: ForecastKind, days: number): SunSides {
  const from = jdOfDate(h.from);
  const D = Math.floor(latestJd - from);
  if (!(D > 180 && D <= h.f107.length)) throw new RangeError('the history does not reach the day');
  const pf = [0], pa = [0];
  for (let k = 0; k < D; k++) { pf.push(pf[k] + h.f107[k]); pa.push(pa[k] + h.ap[k]); }
  const meanOver = (p: number[], lo: number, hi: number): number => (p[hi + 1] - p[lo]) / (hi - lo + 1);
  const minima = CYCLE_MINIMA.map((ym) => Math.round(jdOfDate(`${ym}-15`) - from)).filter((m) => D - m >= 365);
  const present = minima[minima.length - 1];
  /** f, A and σ for day d */
  const stats = (d: number): { f: number; A: number; sd: number } => {
    const phi = mod(d - present, CYCLE);
    const fs: number[] = [], as: number[] = [];
    for (const m of minima) {
      if (m === present && d - present < CYCLE) continue;
      const c = m + phi, lo = c - 45, hi = c + 44;
      if (lo < 0 || hi > D - 1) continue;
      fs.push(meanOver(pf, lo, hi));
      as.push(meanOver(pa, lo, hi));
    }
    const n = fs.length;
    const f = fs.reduce((s, x) => s + x, 0) / n;
    return { f, A: as.reduce((s, x) => s + x, 0) / n, sd: Math.sqrt(fs.reduce((s, x) => s + (x - f) ** 2, 0) / (n - 1)) };
  };
  const g = meanOver(pf, D - 180, D - 1) - stats(D - 90).f;
  const end = D + Math.ceil(days) + 41;
  const obs = { expected: [] as number[], high: [] as number[], low: [] as number[] };
  const ap: number[] = [];
  let held = stats(D), heldAt = D;
  for (let k = 0; k <= end; k++) {
    if (k < D) {
      obs.expected.push(h.f107[k]); obs.high.push(h.f107[k]); obs.low.push(h.f107[k]); ap.push(h.ap[k]);
      continue;
    }
    const grid = D + 15 * Math.floor((k - D) / 15);
    if (grid !== heldAt) { held = stats(grid); heldAt = grid; }
    const { f, A, sd } = held;
    let mid = f, spread = sd;
    if (kind === 'fading') {
      const w = Math.exp(-(k - D) / 700);
      mid = f + g * w;
      spread = sd * Math.sqrt(1 - w * w);
    }
    obs.expected.push(Math.max(65, mid));
    obs.high.push(Math.max(65, mid + spread));
    obs.low.push(Math.max(65, mid - spread));
    ap.push(A);
  }
  const series = (x: number[]): DailyActivity => {
    const n = x.length, prefix = [0];
    for (let k = 0; k < n; k++) prefix.push(prefix[k] + x[k]);
    const s: DailyActivity = { from, f107: [], f107a: [], ap: [] };
    for (let k = 0; k < n; k++) {
      s.f107.push(x[Math.max(0, k - 1)]);
      const lo = Math.max(0, k - 40), hi = Math.min(n - 1, k + 40);
      s.f107a.push((prefix[hi + 1] - prefix[lo]) / (hi - lo + 1));
      s.ap.push(ap[k]);
    }
    return s;
  };
  return { expected: series(obs.expected), high: series(obs.high), low: series(obs.low) };
}

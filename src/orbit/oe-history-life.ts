/**
 * OE-9's lifetime from a history (docs/development/plan/S20-3B-OE9.md, §12): the drag fitted to one object's own
 * element sets and the life that follows from it (src/orbit/drag-history.ts), with what the screen draws of both.
 */
import { R_EARTH } from '../physics/constants';
import { propagate } from '../astro/propagate';
import { jd2 } from '../astro/base/time';
import { craftOfB } from './ballistic';
import { dragOfHistory, latestOf, lifeOfHistory, sumOfHistory, type DragOfHistory, type LifeOfHistory, type SunSides } from './drag-history';
import { tableEop } from './eop-table';
import { reentryRun } from './reentry';
import type { ElementSet } from './tle';

export interface HistoryLifeRequest { kind: 'history-life'; sets: ElementSet[]; sun: SunSides; horizonDays: number }
export interface HistoryLife {
  drag: DragOfHistory;
  /** the latest set's epoch, Julian date (UTC) */
  from: number;
  /** null when the history is refused */
  life: LifeOfHistory | null;
  /** each set used: Julian date, mean height and the fitted line's (null when refused), m over the equatorial radius */
  points: { t: number; h: number; fit: number | null }[];
  /** the fall from the latest set under the expected Sun: Julian date, mean height; one sample for an orbit already at its end, none when refused */
  curve: { t: number; h: number }[];
}

/** How far past the expected end the drawn fall is carried, so that its last sample is the end. */
const PAST_THE_END = 1.01;

export function lifeFromHistory({ sets, sun, horizonDays }: HistoryLifeRequest, progress?: (fraction: number) => void): HistoryLife {
  const { points: ps, m } = sumOfHistory(sets, sun.expected);
  const drag = dragOfHistory(sets, sun.expected);
  progress?.(0.05);
  const from = ps[ps.length - 1].t;
  if (!drag.ok) return { drag, from, life: null, points: ps.map(p => ({ t: p.t, h: p.a - R_EARTH, fit: null })), curve: [] };

  // the line as drawn: the slope B, at the height that leaves as many sets above it as below
  const at0 = ps.map((p, k) => p.a + drag.b * m[k]).sort((p, q) => p - q);
  const level = (at0[(at0.length - 1) >> 1] + at0[at0.length >> 1]) / 2;
  const points = ps.map((p, k) => ({ t: p.t, h: p.a - R_EARTH, fit: level - drag.b * m[k] - R_EARTH }));

  const latest = latestOf(sets);
  const life = lifeOfHistory(latest, drag, sun, horizonDays, f => { progress?.(0.05 + 0.7 * f); })!;
  const run = reentryRun(latest, craftOfB(drag.b), sun.expected, Math.min(horizonDays, (life.expected ?? horizonDays) * PAST_THE_END));
  const flown = propagate(run.r0, run.v0, jd2(run.jd0), { ...run.options, eop: tableEop });
  return { drag, from, life, points, curve: flown.samples.map(s => ({ t: from + s.t / 86400, h: s.a - R_EARTH })) };
}

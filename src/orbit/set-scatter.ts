/**
 * How much an object's own element sets scattered (S20 Phase 5, topic 7):
 * each earlier set carried by SGP4 to the epoch of a later one, less that
 * later one, in the earlier's radial, along-track and cross-track axes — the
 * comparison Osweiler (AFIT 2006) and Kelso (AAS 07-127) make, but with the
 * radial part as a difference of heights (`apart`) — against the
 * growth that src/orbit/uncertainty.ts expects of an object of that orbit
 * and drag. The answer is a factor on that growth for each direction, near 1
 * for an ordinary object.
 *
 * Two sets of one object share part of their error, so this says how the
 * error grows, not how large it is at the epoch. Differences of 0.5 to 7.5
 * days over the last 30 days count, the short ones more (there are as many
 * independent of them as the days allow); one large difference (a manoeuvre)
 * counts as five standard deviations at most; a short history is drawn
 * towards 1.
 *
 * The rule was fixed before it was judged, once, on satellites with precise
 * orbits; the report lists what differs here from the program that was judged
 * (docs/development/reports/S20-P5-uncertainty.md §4). DOM-free;
 * tests/set-scatter.test.ts.
 */
import { skyObjects, type SkyObject } from './real-sky';
import { sgp4 } from './sgp4';
import type { ElementSet } from './tle';
import { growthAt, measured } from './uncertainty';

/** Days of history looked at, and the ages of the differences taken from it. */
export const HISTORY_DAYS = 30;
const FROM = 0.5, TO = 7.5;
/** The fewest sets in those days before the last one. */
const MIN_SETS = 8;
/** Points of the revolution round the later epoch at which the two are compared. */
const POINTS = 8;
/** A squared difference counts at most this many times the expected. */
const CAP = 25;

const epochOf = (e: ElementSet): number => e.jdEpoch - 2400000.5 + e.jdEpochFrac;

/** One object's sets in order of epoch, each epoch once. */
export function inOrder(sets: readonly ElementSet[]): ElementSet[] {
  const s = [...sets].sort((a, b) => epochOf(a) - epochOf(b));
  return s.filter((e, i) => i + 1 === s.length || epochOf(s[i + 1]) - epochOf(e) > 1e-6);
}

/**
 * The mean squares over a revolution of `early` less `late` at `late`'s epoch,
 * m²: radial, along, cross; null where SGP4 refuses either. The radial part is
 * the difference of the two distances from the Earth's centre: along a straight
 * axis two objects 100 km apart on one orbit would differ by 700 m in height.
 */
function apart(early: SkyObject, late: SkyObject, days: number): [number, number, number] | null {
  const period = 2 * Math.PI / late.sat.no_unkozai, sum: [number, number, number] = [0, 0, 0];
  const ra = [0, 0, 0], va = [0, 0, 0], rb = [0, 0, 0], vb = [0, 0, 0];
  for (let m = 0; m < POINTS; m++) {
    const t = (m / POINTS - 0.5) * period;
    if (sgp4(late.sat, t, rb, vb) !== 0 || sgp4(early.sat, days * 1440 + t, ra, va) !== 0) return null;
    const d = [ra[0] - rb[0], ra[1] - rb[1], ra[2] - rb[2]];
    const h = [ra[1] * va[2] - ra[2] * va[1], ra[2] * va[0] - ra[0] * va[2], ra[0] * va[1] - ra[1] * va[0]];
    const r = Math.hypot(...ra), n = Math.hypot(...h), up = r - Math.hypot(...rb);
    const u = ra.map((x) => x / r), w = h.map((x) => x / n);
    const s = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    [up, ...[s, w].map((axis) => d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2])].forEach((x, k) => { sum[k] += (1e3 * x) ** 2 / POINTS; });
  }
  return sum;
}

/**
 * The factors on the growth of the error from an object's own sets up to its
 * last one; null where the history is too short to say (less than
 * `HISTORY_DAYS` from the first set to the last, or fewer than eight sets in
 * the `HISTORY_DAYS` before the last), and for an orbit whose growth was not
 * judged. After a gap in the sets the factors may rest on a week or two.
 */
export function ownScatter(sets: readonly ElementSet[]): [number, number, number] | null {
  const all = inOrder(sets), last = all.at(-1);
  if (!last || epochOf(last) - epochOf(all[0]) < HISTORY_DAYS) return null;
  const used = all.filter((e) => epochOf(e) >= epochOf(last) - HISTORY_DAYS - 1e-9);
  if (used.length <= MIN_SETS) return null;
  const o = used.map((e) => skyObjects([e], 'imported')[0]), t = used.map(epochOf);
  if (!o.every(measured)) return null;
  const sum = [0, 0, 0], days = new Set<number>();
  let weight = 0, pairs = 0;
  for (let j = 1; j < o.length; j++) for (let i = 0; i < j; i++) {
    const dt = t[j] - t[i];
    if (dt < FROM || dt > TO) continue;
    const d = apart(o[i], o[j], dt);
    if (!d) continue;
    const g = growthAt(o[i], dt)!;
    [g.radial, g.along, g.cross].forEach((s, k) => { sum[k] += Math.min(d[k] / s ** 2, CAP) / dt; });
    weight += 1 / dt; pairs++; days.add(Math.floor(t[i]));
  }
  if (pairs < 3) return [1, 1, 1];
  const n = days.size / 2;
  return sum.map((s) => Math.sqrt(Math.max(0.04, (s / weight * n + 1) / (n + 1)))) as [number, number, number];
}

/** The same for a catalogue of histories, by catalogue number; objects SGP4 cannot carry, or with too little history, are left out. */
export function scatterTable(histories: ReadonlyMap<number, readonly ElementSet[]>): Record<string, [number, number, number]> {
  const out: Record<string, [number, number, number]> = {};
  for (const [num, sets] of histories) {
    const f = ownScatter(sets);
    if (f && f.every(Number.isFinite)) out[num] = f.map((x) => Math.round(x * 100) / 100) as [number, number, number];
  }
  return out;
}

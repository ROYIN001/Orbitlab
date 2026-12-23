/**
 * An object's drag from a year of its own element sets, and the life that
 * follows from it as a window (OE-9, the lifetime half;
 * docs/development/plan/S20-3B-OE9.md, §11, where the method, its numbers and
 * the acceptance set are fixed).
 *
 * The sets say where the orbit was, so nothing is propagated to fit
 * B = C_D A / m (src/orbit/ballistic.ts does that, with the first set and the
 * last). Between two sets the size lost to drag for B = 1 is an integral along
 * the orbit the sets themselves give, and the size at each set is a straight
 * line in the running sum M of those integrals:
 *
 *   a_0 − a_k = c + B M_k.
 *
 * The slope is fitted by least squares with Huber's weights, so that every set
 * counts and a few that are wrong do little harm. What the line cannot stand
 * for is refused with its reason: an orbit held or raised by an engine, a burn
 * in the middle of the year, a fall too small to be told from the scatter, a
 * latest set that the others do not lead to.
 *
 * With B fitted, what is left unknown is mostly the Sun ahead. So the life is
 * carried three times by the mean elements, with the Sun expected, high and
 * low, and the window joins the Sun's side with the error of B itself.
 *
 * DOM-free; tests/drag-history.test.ts and tests/heavy/drag-history.test.ts
 * hold it to §11's acceptance set, tests/drag-history-unit.test.ts to its parts.
 */
import { jd2 } from '../astro/base/time';
import { dragRates, propagate, secularRates, type Activity } from '../astro/propagate';
import { B_RANGE, ballisticFromDecayRate, craftOfB, forces } from './ballistic';
import { tableEop } from './eop-table';
import { meanStart } from './mean-state';
import { ECCENTRIC, reentryRun } from './reentry';
import type { ElementSet } from './tle';
import { R_EARTH } from '../physics/constants';

/** How far back from the latest set the history is read, days: it does no worse than less, and covers a year's seasons. */
export const HISTORY_DAYS = 365;
/**
 * The longest step of the integral, days. Steps of a whole day would meet the
 * density's terms in universal time at one hour only, which moves M by up to 2.5 %.
 */
const STEP_DAYS = 0.7;
/** How often the line is fitted again with Huber's weights. */
const REWEIGHTS = 30;
/**
 * The refusals look at the history in equal parts with one set standing for each: between two sets of one day the
 * scatter is larger than the fall, and would pass for an engine. There are as many parts as let each fall four times
 * the scatter, but at least 8 and at most 38, 9.6 days each in a year.
 */
const FEWEST_PARTS = 8, MOST_PARTS = 38, FALL_TO_SCATTER = 4;
/** The least scatter a history is taken to have, m, or two or three sets of neighbouring days would pass for exact. */
const LEAST_SCATTER = 30;
/** `raised`: one rise of the size has to exceed this, m. */
const LEAST_RISE = 100;
/** `raised`: the largest part of the fall that rises between neighbouring sets may have made up for: a fifth moves B by as much as `LARGEST_CHANGE`. */
const LARGEST_LIFT = 0.2;
/** Sets nearer to each other than this on average, days, are close together. */
const CLOSE_SETS = 3;
/**
 * `raised`: how far, in the logarithm, the sets' own decay rates may lie above the fall, and the fall they have to
 * speak of, m. A rate is fitted to a few days of tracking, between two burns, so it tells of the drag that small and
 * frequent rises make up for; on a slower fall it is too rough to be heard.
 */
const LARGEST_EXCESS = 0.35, HEARD_FALL = 5e3;
/** `noise`: the largest relative standard deviation of B. */
const LARGEST_SIGMA = 0.1;
/** `changed`: how far, in the logarithm, B may lie from the median of the neighbours' own ratios. */
const LARGEST_CHANGE = 0.25;
/**
 * `latest`: how far off the line the latest set may lie, where the life starts: this many m, times the scatter of
 * single sets, and parts of the fitted fall, whichever is the most. A year's error of the density grows with the fall.
 */
const LATEST_OFF = 1.5e3, LATEST_TO_SCATTER = 10, LATEST_TO_FALL = 0.1;
/**
 * The drag's share of the window, in the logarithm: twice the 12 % by which a year's B misses the B of the years after
 * it, together with twice the 14 % by which a few days' B misses the year's; the second shrinks to nothing at a year.
 */
const YEAR_MISS = 0.12, SHORT_MISS = 0.14;
/** How far past the horizon a life is carried with a year's B: e^0.24, so that an early end inside the horizon is never lost. */
const BEYOND = 1.28;
/** The shortest life a run gives, days: a minute, for the logarithms. */
const LEAST_LIFE = 1 / 1440;

/** B with its uncertainty, or why there is none. */
export type DragOfHistory =
  | {
    ok: true;
    /** C_D A / m, m²/kg, and its relative standard deviation from the scatter alone */
    b: number; sigma: number;
    /** how many sets were used, and the Julian dates of the first and the last (UTC) */
    used: number; from: number; to: number;
    /** the size lost from the first to the last, m */
    fall: number;
  }
  | { ok: false; reason: 'few' | 'eccentric' | 'raised' | 'noise' | 'changed' | 'latest' | 'range' };

/** Days from the latest set to the re-entry: expected, and the two ends of the window; an end is null when it lies past the horizon. */
export interface LifeOfHistory { expected: number | null; early: number | null; late: number | null }

/** The Sun ahead: as expected, and on its high and its low side. */
export interface SunSides { expected: Activity; high: Activity; low: Activity }

/** The mean orbit one set gives: `t` a Julian date (UTC), `a` in metres, the angles in radians. */
export interface HistoryPoint { t: number; a: number; e: number; i: number; raan: number; argp: number }

// ─── the points and the integral ────────────────────────────────────────────

/** The sets that are used, in the order of their epochs, and the point of each: one to an epoch, none more than `HISTORY_DAYS` before the latest. */
function kept(sets: readonly ElementSet[]): { el: ElementSet; point: HistoryPoint }[] {
  const all = sets.map((el) => {
    const { jd: t, a } = meanStart(el);
    return { el, point: { t, a, e: el.ecco, i: el.inclo, raan: el.nodeo, argp: el.argpo } };
  });
  // of one epoch's sets the last stays: the larger set number, then the larger mean motion (the smaller orbit),
  // so that the order the sets came in never matters
  all.sort((p, q) => p.point.t - q.point.t || p.el.elnum - q.el.elnum || q.point.a - p.point.a);
  const latest = all[all.length - 1];
  return all.filter((x, k) => all[k + 1]?.point.t !== x.point.t && x.point.t >= latest.point.t - HISTORY_DAYS);
}

/** The set a life starts from: the latest, and of one epoch's sets the one the fit keeps. */
export function latestOf(sets: readonly ElementSet[]): ElementSet {
  const taken = kept(sets);
  return taken[taken.length - 1].el;
}

/** An angle in ±π. */
const wrapPi = (x: number): number => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));

/** The size lost to drag from `p` to `q` for B = 1, m per m²/kg, along the orbit the two of them give. */
function lossBetween(p: HistoryPoint, q: HistoryPoint, activity: Activity): number {
  const days = q.t - p.t, steps = Math.ceil(days / STEP_DAYS), step = (days / steps) * 86400;
  // the node and the perigee turn at the mean of the two sets' J2 rates; what is left at `q` is shared out in time
  const rp = secularRates(p.a, p.e, p.i), rq = secularRates(q.a, q.e, q.i);
  const node = ((rp.node + rq.node) / 2) * days * 86400, perigee = ((rp.perigee + rq.perigee) / 2) * days * 86400;
  const turnNode = node + wrapPi(q.raan - p.raan - node), turnPerigee = perigee + wrapPi(q.argp - p.argp - perigee);
  const f = forces(activity), craft = { ...craftOfB(1), cr: 1 };
  let loss = 0;
  for (let k = 0; k < steps; k++) {
    const x = (k + 0.5) / steps;
    const el = {
      a: p.a + (q.a - p.a) * x, e: p.e + (q.e - p.e) * x, i: p.i + (q.i - p.i) * x,
      raan: p.raan + turnNode * x, argp: p.argp + turnPerigee * x, M: 0,
    };
    loss -= dragRates(el, jd2(p.t + days * x), f, craft, undefined, tableEop).da * step;
  }
  return loss;
}

/** The running sum M_k of the losses for B = 1, from 0 at the first point. */
function sumOf(points: readonly HistoryPoint[], activity: Activity): number[] {
  let sum = 0;
  return points.map((p, k) => (k === 0 ? 0 : (sum += lossBetween(points[k - 1], p, activity))));
}

/** The points a history is fitted on, and the size each had lost to drag for B = 1, m per m²/kg. */
export function sumOfHistory(sets: readonly ElementSet[], activity: Activity): { points: HistoryPoint[]; m: number[] } {
  const points = kept(sets).map((x) => x.point);
  return { points, m: sumOf(points, activity) };
}

// ─── the fit ────────────────────────────────────────────────────────────────

const total = (x: readonly number[]): number => x.reduce((s, v) => s + v, 0);

/** The median; of an even number, the mean of the middle two. */
function median(x: readonly number[]): number {
  const s = [...x].sort((p, q) => p - q), half = s.length >> 1;
  return s.length % 2 ? s[half] : (s[half - 1] + s[half]) / 2;
}

/** The line y = c + b x by weighted least squares. */
function line(x: readonly number[], y: readonly number[], w: readonly number[]): { b: number; c: number } {
  const W = total(w), mx = total(x.map((v, k) => w[k] * v)) / W, my = total(y.map((v, k) => w[k] * v)) / W;
  const b = total(x.map((v, k) => w[k] * (v - mx) * (y[k] - my))) / total(x.map((v, k) => w[k] * (v - mx) ** 2));
  return { b, c: my - b * mx };
}

/** The line of y on x with Huber's weights, and the scatter `s` about it that the last weights were made with. */
function huber(x: readonly number[], y: readonly number[]): { b: number; c: number; s: number } {
  let { b, c } = line(x, y, x.map(() => 1)), s = 0;
  if (x.length === 2) return { b, c, s };
  for (let pass = 0; pass < REWEIGHTS; pass++) {
    const r = x.map((v, k) => Math.abs(y[k] - c - b * v));
    s = 1.4826 * median(r);
    ({ b, c } = line(x, y, r.map((v) => (v <= 1.5 * s ? 1 : (1.5 * s) / v))));
  }
  return { b, c, s };
}

/**
 * The scatter of single sets, from how far each lies off the straight line between its two neighbours' distances `r`
 * from the fit: an engine that raises the orbit every few weeks widens the scatter about the line, but not this.
 */
function ownScatter(points: readonly HistoryPoint[], r: readonly number[]): number {
  const off = points.slice(1, -1).map((p, j) => {
    const before = points[j], after = points[j + 2], x = (p.t - before.t) / (after.t - before.t);
    return Math.abs(r[j + 1] - (1 - x) * r[j] - x * r[j + 2]) / Math.sqrt(1 + x * x + (1 - x) * (1 - x));
  });
  return off.length ? 1.4826 * median(off) : 0;
}

/**
 * How much the orbit was raised between neighbouring sets, m: a rise counts where the two sets after it all lie above
 * the two before it by more than `least`, so that one wrong set never does; three and three where the sets are close
 * together, for wrong neighbours are then no rarity.
 */
function raisedBetween(points: readonly HistoryPoint[], least: number): number {
  const beside = (points[points.length - 1].t - points[0].t) / (points.length - 1) < CLOSE_SETS ? 3 : 2;
  const a = points.map((p) => p.a);
  let sum = 0;
  for (let k = beside; k + beside <= a.length; k++) {
    const rise = Math.min(...a.slice(k, k + beside)) - Math.max(...a.slice(k - beside, k));
    if (rise > least) sum += rise;
  }
  return sum;
}

/** Which set stands for each of `count` parts of the history: the one whose distance `r` from the line is the part's median (the lower of two). */
function standing(points: readonly HistoryPoint[], r: readonly number[], count: number): number[] {
  const length = (points[points.length - 1].t - points[0].t) / count;
  const parts: number[][] = [];
  points.forEach((p, k) => {
    const part = parts[parts.length - 1];
    if (part && p.t - points[part[0]].t < length) part.push(k); else parts.push([k]);
  });
  return parts.map((part) => [...part].sort((p, q) => r[p] - r[q])[(part.length - 1) >> 1]);
}

/** The median of the neighbours' own ratios of the size lost to M's growth, each counted by that growth. */
function medianRatio(m: readonly number[], a: readonly number[]): number {
  const ratios = m.slice(1).map((v, k) => ({ growth: v - m[k], ratio: (a[k] - a[k + 1]) / (v - m[k]) }));
  ratios.sort((p, q) => p.ratio - q.ratio);
  const half = total(ratios.map((r) => r.growth)) / 2;
  let sum = 0;
  return ratios.find((r) => (sum += r.growth) >= half)?.ratio ?? NaN;
}

/** B fitted to the sets of one object in the year up to the latest, in any order, with the Sun's activity over that year. */
export function dragOfHistory(sets: readonly ElementSet[], activity: Activity): DragOfHistory {
  const taken = kept(sets), points = taken.map((x) => x.point), used = points.length;
  const first = points[0], last = points[used - 1];
  if (used < 2 || last.t - first.t < 1) return { ok: false, reason: 'few' };
  if (last.e >= ECCENTRIC) return { ok: false, reason: 'eccentric' };

  const m = sumOf(points, activity), lost = points.map((p) => first.a - p.a);
  const { b, c, s } = huber(m, lost);
  // one set for each part of the history, so that the scatter of sets close together, or a few wrong ones among
  // them, is not taken for an engine
  const scatter = Math.max(s, LEAST_SCATTER);
  const off = lost.map((v, k) => v - c - b * m[k]);
  const own = Math.max(Math.min(s, ownScatter(points, off)), LEAST_SCATTER);
  const count = Math.min(MOST_PARTS, Math.max(FEWEST_PARTS, Math.abs(first.a - last.a) / (FALL_TO_SCATTER * own)));
  const parts = standing(points, off, count);
  const a = parts.map((k) => points[k].a);
  const changes = a.slice(1).map((v, k) => v - a[k]);
  const rises = changes.filter((d) => d > 0), falls = changes.filter((d) => d < 0);
  if (total(rises) > -total(falls) / 2 && rises.some((d) => d > LEAST_RISE)) return { ok: false, reason: 'raised' };

  const lifted = raisedBetween(points, Math.max(LEAST_RISE, 3 * own));
  if (lifted > 0 && lifted > LARGEST_LIFT * (first.a - last.a + lifted)) return { ok: false, reason: 'raised' };

  const rates = taken.map((x) => ballisticFromDecayRate(x.el, activity)).filter((r) => r !== null);
  if (rates.length > used / 2) {
    const rate = median(rates);
    if (rate * m[used - 1] >= HEARD_FALL && Math.log(rate / b) > LARGEST_EXCESS) return { ok: false, reason: 'raised' };
  }

  const mean = total(m) / used, spread = Math.sqrt(total(m.map((v) => (v - mean) ** 2)) / used);
  // sets close together were fitted to much the same tracking, and are not counted as independent
  const sigma = scatter / (b * Math.sqrt(Math.min(used, MOST_PARTS)) * spread);
  // written as "not within", here and below, so that a NaN (no air at all) is refused too
  if (!(b > 0) || !(sigma <= LARGEST_SIGMA)) return { ok: false, reason: 'noise' };
  // one burn moves the slope of the whole and hardly the median of the parts
  if (!(Math.abs(Math.log(b / medianRatio(parts.map((k) => m[k]), a))) <= LARGEST_CHANGE)) return { ok: false, reason: 'changed' };
  // a wrong latest set, or a burn since the one before it: to the fit it is one bad set among many, to the life all
  if (Math.abs(off[used - 1]) > Math.max(LATEST_OFF, LATEST_TO_SCATTER * own, LATEST_TO_FALL * b * m[used - 1])) return { ok: false, reason: 'latest' };
  if (b < B_RANGE[0] || b > B_RANGE[1]) return { ok: false, reason: 'range' };
  return { ok: true, b, sigma, used, from: first.t, to: last.t, fall: first.a - last.a };
}

// ─── the life ───────────────────────────────────────────────────────────────

/**
 * How long the object of the latest set stays up with the B of its history, in
 * days, and the window: the Sun's side and the drag's share taken as
 * independent. `from` and `to` are the days B was fitted over, as
 * `dragOfHistory` gives them; without them it is taken for a year's. Null when
 * `onProgress` returned false. Throws a RangeError for what `dragOfHistory`
 * would have refused: an eccentric orbit, one that is none, a B that is none.
 */
export function lifeOfHistory(
  latest: ElementSet, drag: { b: number; from?: number; to?: number }, sun: SunSides, horizonDays: number,
  onProgress?: (fraction: number) => boolean | void,
): LifeOfHistory | null {
  if (!(latest.ecco < ECCENTRIC)) throw new RangeError(`an orbit of eccentricity ${latest.ecco} is not carried by the mean elements`);
  if (!(meanStart(latest).a > R_EARTH)) throw new RangeError('the latest set gives no orbit about the Earth');
  if (!(drag.b > 0 && drag.b < Infinity)) throw new RangeError(`no drag to carry an orbit with: B = ${drag.b}`);
  const days = drag.from === undefined || drag.to === undefined ? HISTORY_DAYS : Math.min(HISTORY_DAYS, drag.to - drag.from);
  const spread = 2 * Math.hypot(YEAR_MISS, SHORT_MISS * (1 - days / HISTORY_DAYS));
  const carried = BEYOND * Math.exp(spread - 2 * YEAR_MISS) * horizonDays;
  const lives: (number | null)[] = [];
  for (const side of [sun.expected, sun.high, sun.low]) {
    let going = true;
    const progress = (fraction: number): boolean => (going = onProgress?.((lives.length + Math.min(1, fraction)) / 3) !== false);
    const run = reentryRun(latest, craftOfB(drag.b), side, carried);
    const { lifetime } = propagate(run.r0, run.v0, jd2(run.jd0), { ...run.options, eop: tableEop, onProgress: progress });
    // a run that came down early has not told of its end
    if (!going || !progress(1)) return null;
    lives.push(lifetime === null ? null : Math.max(LEAST_LIFE, lifetime / 86400));
  }
  const [expected, high, low] = lives;
  /** `t` moved by the Sun's side and the drag's share together, earlier (−1) or later (+1) */
  const end = (t: number, side: number, sign: 1 | -1): number => t * Math.exp(sign * Math.hypot(Math.log(side / t), spread));
  const within = (t: number | null): number | null => (t !== null && t <= horizonDays ? t : null);
  return {
    expected: within(expected),
    // an expected life past the run is at least the run: the early end is then at its earliest
    early: within(high === null ? null : end(expected ?? carried, high, -1)),
    late: within(expected === null || low === null ? null : end(expected, low, 1)),
  };
}

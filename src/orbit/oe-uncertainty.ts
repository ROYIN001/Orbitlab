/**
 * OE-7: one object's uncertainty carried along a flown arc, in the shared Orbit tools worker
 * (docs/development/plan/S20-3B-OE7.md, section 9, "The job"). The first covariance and every figure returned are in
 * the object's radial, along-track and cross-track axes, axes held (src/astro/tools/covariance.ts says what that
 * means).
 *
 * It can also start from an orbit OE-8 fitted, with the drag where that was fitted, or from a conjunction message
 * (S20-3B-followup.md, sections 2 and 3); both give a covariance of their own.
 *
 * The job adds no arithmetic of its own beyond the orbit's period. The first covariance is `typedFirst` of typed
 * figures at the app's SGP4 state, or `historyOf`'s scatter of the object's earlier element sets at the newest set's
 * epoch; the arc and its transition matrices are `transitionMatrices`; each row is `carryCovariance` and `curveOf`.
 * `typedFirst` is given the field's J2 when the arc is flown with degree 2 or more and 0 when it is flown in the
 * central field alone: each on the other's arc makes a cloud that grows by itself.
 */
import { ECSS_LEVELS } from '../astro/base/activity';
import { EGM2008_20 } from '../astro/base/egm2008-20';
import { type State, framesAt } from '../astro/base/frames';
import { type EopTable, type Jd2, eopAt, jd2, utcToTai } from '../astro/base/time';
import { type CowellOptions, propagateCowell, temeToGcrfState } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { isoOf } from '../astro/tools/calendar';
import { carryCovariance, curveOf } from '../astro/tools/covariance';
import { carryWithDrag, dragSensitivity } from '../astro/tools/drag';
import { transitionMatrices } from '../astro/tools/transition';
import { typedFirst } from '../astro/tools/typed';
import { type FrameName, toGcrf } from '../astro/tools/views';
import { type LeftOut, historyOf } from './oe-history';
import { HOURS, intervalOf } from './oe-uncertainty-data';
import { minutesSinceEpoch, satrecFrom, sgp4 } from './sgp4';
import type { ElementSet } from './tle';

export interface UncertaintyRequest {
  kind: 'uncertainty';
  /** The object's element set and the instant of the Sky reading, a Julian date (UTC). */
  el: ElementSet;
  jd: number;
  /** The Earth-orientation table the page holds, or null. */
  table: EopTable | null;
  /** The span: one of HOURS (6, 24, 72, 168). */
  hours: number;
  /** Gravity: 0 (central), 2, 4 (zonals to that degree) or 20 (20 × 20). */
  degree: number;
  sun: boolean; moon: boolean; drag: boolean; radiation: boolean;
  /** Assumed area per unit mass, m²/kg: 0.005, 0.01, 0.02 or 0.05. */
  ratio: number;
  /**
   * The first covariance. Typed: three position sigmas (m) and the growth (m a day), each finite and above 0,
   * at `jd`. A history: the object's element sets, whose scatter about its mean is the first covariance at the
   * newest set's epoch, where the arc then starts (`jd` and `el` are not read); `windowDays` 7, 14, 30, or null
   * for every set. A fit: OE-8's instant, state and covariance (GCRF), and its drag where that was fitted, which is
   * then the drag flown in place of `ratio`'s. A message: the state in its frame and the covariance in the object's
   * own axes at the time of closest approach (a Julian date, UTC).
   */
  first: { sigmas: number[]; growth: number } | { sets: ElementSet[]; windowDays: number | null } | { fit: FittedStart } | { message: MessageGiven };
}

export interface FittedStart {
  start: Jd2; r: number[]; v: number[]; covariance: number[];
  drag?: { b: number; sigma: number; cross: number[] };
}
export interface MessageGiven { tca: number; frame: string; r: number[]; v: number[]; covariance: number[] }

export interface HistoryUsed {
  /** How many earlier sets were used. */
  used: number;
  /** How many were left out, by `historyOf`'s reason. */
  left: Record<LeftOut, number>;
  /** The age of the oldest set used, days. */
  days: number;
  /** One standard deviation of the scatter about its mean, m: radial, along-track, cross-track. */
  sigmas: number[];
  /** How far the mean of the earlier sets sits from the newest set, m, in the same order. */
  mean: number[];
  /** `scatterOf`'s `size`. */
  size: number;
}

export interface CarriedRow {
  /** Seconds from the start, and that instant as an ISO date and time, UTC, to the millisecond, no zone letter. */
  t: number; utc: string;
  /** `carryCovariance`'s position sigmas and velocity sigmas at this instant: m, m/s. */
  linear: number[]; rates: number[];
  /** `curveOf`'s sigmas, `inward` and `size` of the carried covariance at this instant. */
  curved: number[]; inward: number; size: number;
}

/** A message's state at its instant, turned from its frame to GCRF. */
export function messageState(m: MessageGiven, at: Jd2, eop: CowellOptions['eop']): State {
  return toGcrf(m.frame.toLowerCase() as FrameName, stateOf(m.r, m.v), framesAt(at, eop(at)));
}

/** The areas per unit mass the tool offers, m²/kg. */
const RATIOS = [0.005, 0.01, 0.02, 0.05];
/** A typed figure the job takes: finite and above 0. */
const typed = (x: number): boolean => Number.isFinite(x) && x > 0;
const numbers = (a: number[], count: number): boolean => Array.isArray(a) && a.length === count && a.every(Number.isFinite);
const stateOf = (r: number[], v: number[]): State => ({ r: { x: r[0], y: r[1], z: r[2] }, v: { x: v[0], y: v[1], z: v[2] } });
const MESSAGE_FRAMES = ['EME2000', 'GCRF', 'ITRF'];

export function carryUncertainty(p: UncertaintyRequest, progress: (fraction: number) => void): {
  rows: CarriedRow[]; interval: number; quality: 'data' | 'held' | 'none'; period: number; history: HistoryUsed | null;
  /**
   * Only where the object comes down before the span ends: when, seconds from the start. There are no rows then. With a
   * fitted drag it is when it may come down at the earliest, with two sigma more of it.
   */
  down?: number;
} {
  // 1. What is refused. A request is typed figures when `first` has `sigmas`, and a fit or a message by its name; a history otherwise.
  const given = p.first;
  const taken = 'sigmas' in given
    ? given.sigmas.length === 3 && given.sigmas.every(typed) && typed(given.growth) && Number.isFinite(p.jd)
    : 'fit' in given ? numbers([given.fit.start.a, given.fit.start.b], 2) && numbers(given.fit.r, 3) && numbers(given.fit.v, 3) && numbers(given.fit.covariance, 36)
      && (!given.fit.drag || (typed(given.fit.drag.b) && typed(given.fit.drag.sigma) && numbers(given.fit.drag.cross, 6)))
    : 'message' in given ? Number.isFinite(given.message.tca) && MESSAGE_FRAMES.includes(given.message.frame)
      && numbers(given.message.r, 3) && numbers(given.message.v, 3) && numbers(given.message.covariance, 36)
    : given.windowDays === null || [7, 14, 30].includes(given.windowDays);
  if (!(HOURS as readonly number[]).includes(p.hours) || ![0, 2, 4, 20].includes(p.degree) || !RATIOS.includes(p.ratio) || !taken) {
    throw Error('Invalid settings');
  }
  const { gm, radius } = EGM2008_20;
  const interval = intervalOf(p.hours);

  let held = false;
  const orientation = (utc: Jd2) => {
    const eop = eopAt(p.table, utc);
    if (eop.quality === 'held') held = true;
    return eop;
  };
  // `start` is GCRF; `first` is in its axes, except a fit's, which is in GCRF itself.
  let epoch: Jd2, start: State, first: number[], history: HistoryUsed | null = null;
  if ('sigmas' in given) {
    // 2. The start, typed: the app's SGP4 state at the Sky reading, TEME, whose z axis is the pole.
    const sat = satrecFrom(p.el);
    const r: number[] = [], v: number[] = [];
    if (sgp4(sat, minutesSinceEpoch(sat, p.jd), r, v)) throw Error('SGP4');
    epoch = jd2(p.jd);
    const state = { r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } };
    first = typedFirst(given.sigmas, given.growth, state, { gm, radius, j2: p.degree > 0 ? -Math.sqrt(5) * EGM2008_20.c[3] : 0 });
    start = temeToGcrfState(state, epoch, orientation);
  } else if ('fit' in given) {
    epoch = given.fit.start;
    start = stateOf(given.fit.r, given.fit.v);
    first = given.fit.covariance;
  } else if ('message' in given) {
    const m = given.message;
    epoch = jd2(m.tca);
    start = messageState(m, epoch, orientation);
    first = m.covariance;
  } else {
    // 3. The start, a history: the scatter of the earlier sets about their mean, at the newest set's epoch.
    const { sets, windowDays } = given;
    const h = historyOf(sets, windowDays === null ? {} : { windowDays });
    const left: Record<LeftOut, number> = { object: 0, epoch: 0, window: 0, sgp4: 0 };
    for (const { why } of h.left) left[why]++;
    history = {
      used: h.used.length, left, days: h.ages.length ? h.ages[0] : 0,
      sigmas: h.scatter.sigmas.slice(0, 3), mean: h.scatter.mean.slice(0, 3), size: h.scatter.size,
    };
    // Two earlier sets scatter along one line about their mean: the tool asks for three at least.
    if (!h.state || h.used.length < 3 || !h.scatter.covariance.every(Number.isFinite)) {
      return { rows: [], interval, quality: 'none', period: 0, history };
    }
    const newest = sets[h.newest];
    epoch = { a: newest.jdEpoch, b: newest.jdEpochFrac };
    start = temeToGcrfState(h.state, epoch, orientation);
    first = h.scatter.covariance;
  }

  // 4. The flight: the arc and its transition matrices, GCRF.
  const fitted = 'fit' in given ? given.fit : undefined, spread = p.drag ? fitted?.drag : undefined;
  const times = Array.from({ length: 1 + p.hours * 3600 / interval }, (_, i) => interval * i);
  const flight: CowellOptions = {
    times,
    forces: {
      field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 },
      sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: spread ? spread.b / 2.2 : p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance: p.hours <= 24 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  };
  // An arc that drag brings down within the span has no cloud at its end, and the 25 flights through the thick air
  // take minutes: the arc is flown once first, to the re-entry line.
  // Where the drag has a spread, the arc has to stay up with two sigma of it more, and a fiftieth at least: nearer than
  // that to coming down, an orbit no longer answers a change of its drag in proportion, and has no cloud to carry.
  if (p.drag) {
    const { body } = flight, more = spread ? Math.max(2 * spread.sigma, spread.b / 50) / spread.b : 0;
    const { lifetime } = propagateCowell(start.r, start.v, epoch, { ...flight, body: { ...body, cd: body.cd * (1 + more) }, times: [p.hours * 3600], stop: 'reentry' });
    if (lifetime !== null) return { rows: [], interval, quality: 'none', period: 0, history, down: lifetime };
  }
  const run = transitionMatrices(start.r, start.v, epoch, flight, { onProgress: (fraction) => { progress(spread ? fraction * 25 / 29 : fraction); } });
  // The step is the spread itself, so that what is carried is what one sigma does; it stays inside the margin above.
  const along = spread && dragSensitivity(start.r, start.v, epoch, flight, Math.min(spread.b / 10, Math.max(spread.sigma, spread.b / 200)));
  if (spread) progress(1);
  if (!run || run.states.length !== times.length || along === null) throw Error('Incomplete propagation');

  // 5. The rows: the first covariance carried to each instant, and what the straight axes leave out there.
  const tai = utcToTai(epoch);
  const rows = times.map((t, i): CarriedRow => {
    const carried = spread && along ? carryWithDrag(first, spread, run.matrices[i], along[i], run.states[i])
      : carryCovariance(first, run.matrices[i], run.states[i], fitted ? undefined : start);
    const curve = curveOf(carried.covariance, run.states[i], gm);
    if (![...carried.covariance, ...carried.sigmas, ...curve.sigmas, curve.inward, curve.size].every(Number.isFinite)) throw Error('Invalid covariance');
    return {
      t, utc: isoOf(i === 0 ? epoch : utcAfter(tai, t), 3),
      linear: carried.sigmas.slice(0, 3), rates: carried.sigmas.slice(3), curved: curve.sigmas, inward: curve.inward, size: curve.size,
    };
  });

  // 6. The period of the start's two-body orbit, and how the Earth's orientation was known over the arc.
  const R = Math.hypot(start.r.x, start.r.y, start.r.z), V = Math.hypot(start.v.x, start.v.y, start.v.z);
  const a = 1 / (2 / R - V * V / gm);
  const period = 2 * Math.PI * Math.sqrt(a ** 3 / gm);
  return { rows, interval, quality: !p.table ? 'none' : held ? 'held' : 'data', period, history };
}

/** The job's reply. */
export type Carried = ReturnType<typeof carryUncertainty>;

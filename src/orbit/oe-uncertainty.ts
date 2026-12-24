/**
 * OE-7: one object's uncertainty carried along a flown arc, in the shared Orbit tools worker
 * (docs/development/plan/S20-3B-OE7.md, section 9, "The job"). The first covariance and every figure returned are in
 * the object's radial, along-track and cross-track axes, axes held (src/astro/tools/covariance.ts says what that
 * means).
 *
 * The job adds no arithmetic of its own beyond the orbit's period. The first covariance is `typedFirst` of typed
 * figures at the app's SGP4 state, or `historyOf`'s scatter of the object's earlier element sets at the newest set's
 * epoch; the arc and its transition matrices are `transitionMatrices`; each row is `carryCovariance` and `curveOf`.
 * `typedFirst` is given the field's J2 when the arc is flown with degree 2 or more and 0 when it is flown in the
 * central field alone: each on the other's arc makes a cloud that grows by itself.
 */
import { ECSS_LEVELS } from '../astro/base/activity';
import { EGM2008_20 } from '../astro/base/egm2008-20';
import type { State } from '../astro/base/frames';
import { type EopTable, type Jd2, eopAt, jd2, utcToTai } from '../astro/base/time';
import { type CowellOptions, propagateCowell, temeToGcrfState } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { isoOf } from '../astro/tools/calendar';
import { carryCovariance, curveOf } from '../astro/tools/covariance';
import { transitionMatrices } from '../astro/tools/transition';
import { typedFirst } from '../astro/tools/typed';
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
   * for every set.
   */
  first: { sigmas: number[]; growth: number } | { sets: ElementSet[]; windowDays: number | null };
}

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

/** The areas per unit mass the tool offers, m²/kg. */
const RATIOS = [0.005, 0.01, 0.02, 0.05];
/** A typed figure the job takes: finite and above 0. */
const typed = (x: number): boolean => Number.isFinite(x) && x > 0;

export function carryUncertainty(p: UncertaintyRequest, progress: (fraction: number) => void): {
  rows: CarriedRow[]; interval: number; quality: 'data' | 'held' | 'none'; period: number; history: HistoryUsed | null;
  /** Only where the object comes down before the span ends: when, seconds from the start. There are no rows then. */
  down?: number;
} {
  // 1. What is refused. A request is typed figures when `first` has `sigmas`, and a history otherwise.
  const given = p.first;
  const taken = 'sigmas' in given
    ? given.sigmas.length === 3 && given.sigmas.every(typed) && typed(given.growth) && Number.isFinite(p.jd)
    : given.windowDays === null || [7, 14, 30].includes(given.windowDays);
  if (!(HOURS as readonly number[]).includes(p.hours) || ![0, 2, 4, 20].includes(p.degree) || !RATIOS.includes(p.ratio) || !taken) {
    throw Error('Invalid settings');
  }
  const { gm, radius } = EGM2008_20;
  const interval = intervalOf(p.hours);

  let epoch: Jd2, state: State, first: number[], history: HistoryUsed | null = null;
  if ('sigmas' in given) {
    // 2. The start, typed: the app's SGP4 state at the Sky reading, TEME, whose z axis is the pole.
    const sat = satrecFrom(p.el);
    const r: number[] = [], v: number[] = [];
    if (sgp4(sat, minutesSinceEpoch(sat, p.jd), r, v)) throw Error('SGP4');
    epoch = jd2(p.jd);
    state = { r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } };
    first = typedFirst(given.sigmas, given.growth, state, { gm, radius, j2: p.degree > 0 ? -Math.sqrt(5) * EGM2008_20.c[3] : 0 });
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
    state = h.state;
    first = h.scatter.covariance;
  }

  // 4. The flight: the arc and its transition matrices, GCRF.
  let held = false;
  const orientation = (utc: Jd2) => {
    const eop = eopAt(p.table, utc);
    if (eop.quality === 'held') held = true;
    return eop;
  };
  const start = temeToGcrfState(state, epoch, orientation);
  const times = Array.from({ length: 1 + p.hours * 3600 / interval }, (_, i) => interval * i);
  const flight: CowellOptions = {
    times,
    forces: {
      field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 },
      sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance: p.hours <= 24 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  };
  // An arc that drag brings down within the span has no cloud at its end, and the 25 flights through the thick air
  // take minutes: the arc is flown once first, to the re-entry line.
  if (p.drag) {
    const { lifetime } = propagateCowell(start.r, start.v, epoch, { ...flight, times: [p.hours * 3600], stop: 'reentry' });
    if (lifetime !== null) return { rows: [], interval, quality: 'none', period: 0, history, down: lifetime };
  }
  const run = transitionMatrices(start.r, start.v, epoch, flight, { onProgress: (fraction) => { progress(fraction); } });
  if (!run || run.states.length !== times.length) throw Error('Incomplete propagation');

  // 5. The rows: the first covariance carried to each instant, and what the straight axes leave out there.
  const tai = utcToTai(epoch);
  const rows = times.map((t, i): CarriedRow => {
    const carried = carryCovariance(first, run.matrices[i], run.states[i], start);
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

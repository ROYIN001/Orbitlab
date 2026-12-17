/** OE-7. One object's uncertainty carried along a flown arc, in the shared Orbit worker.
 * The first covariance and every figure returned are in the object's radial, along-track and
 * cross-track axes, the axes held (src/astro/tools/covariance.ts says what that means). */
import { temeToGcrfState } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { ECSS_LEVELS } from '../astro/base/activity';
import { eopAt, jd2, utcToTai, type Jd2, type EopTable } from '../astro/base/time';
import { isoOf } from '../astro/tools/calendar';
import { transitionMatrices } from '../astro/tools/transition';
import { carryCovariance, curveOf } from '../astro/tools/covariance';
import { sgp4, satrecFrom, minutesSinceEpoch } from './sgp4';
import type { ElementSet } from './tle';
import { historyOf, type LeftOut } from './oe-history';
import { GM, HOURS, intervalOf } from './oe-uncertainty-data';

export interface UncertaintyRequest {
  kind: 'uncertainty';
  el: ElementSet;
  jd: number;
  table: EopTable | null;
  hours: number;
  degree: number;
  sun: boolean;
  moon: boolean;
  drag: boolean;
  radiation: boolean;
  /** Assumed area per unit mass in m²/kg, shared by drag and radiation. */
  ratio: number;
  /**
   * The first covariance. Typed: 36 numbers at `jd`, row-major, position r, s, w in m then velocity in m/s.
   * A history: the object's element sets, whose scatter about the newest set is the first covariance at that
   * set's epoch, where the arc then starts (`jd` and `el` are not read); `windowDays` null takes every set.
   */
  first: number[] | { sets: ElementSet[]; windowDays: number | null };
}

/** What a history gave: shown beside the result so that a reader can judge it. */
export interface HistoryUsed {
  used: number;
  left: Record<LeftOut, number>;
  /** The age of the oldest set used, days. */
  days: number;
  /** One standard deviation of the scatter about its mean, m: radial, along-track, cross-track. */
  sigmas: number[];
  /** How far the mean of the earlier sets sits from the newest set, m, in the same order. */
  mean: number[];
  size: number;
}

export function carryUncertainty(p: UncertaintyRequest, progress: (fraction: number) => void) {
  if (!(HOURS as readonly number[]).includes(p.hours) || ![0, 2, 4, 20].includes(p.degree)
      || ![.005, .01, .02, .05].includes(p.ratio) || !Number.isFinite(p.jd)
      || (Array.isArray(p.first) && (p.first.length !== 36 || !p.first.every(Number.isFinite)))) throw Error('Invalid settings');
  const si = ([x, y, z]: number[]) => ({ x: x * 1000, y: y * 1000, z: z * 1000 });
  let epoch: Jd2, teme: { r: ReturnType<typeof si>; v: ReturnType<typeof si> }, first: number[], history: HistoryUsed | null = null;
  if (Array.isArray(p.first)) {
    const sat = satrecFrom(p.el);
    const r: number[] = [], v: number[] = [];
    if (sgp4(sat, minutesSinceEpoch(sat, p.jd), r, v)) throw Error('SGP4');
    epoch = jd2(p.jd);
    teme = { r: si(r), v: si(v) };
    first = p.first;
  } else {
    const { sets, windowDays } = p.first;
    const h = historyOf(sets, windowDays === null ? {} : { windowDays });
    const left = { object: 0, epoch: 0, window: 0, sgp4: 0 };
    for (const { why } of h.left) left[why]++;
    history = {
      used: h.used.length, left, days: h.ages[0] ?? 0, sigmas: h.scatter.sigmas.slice(0, 3), mean: h.scatter.mean.slice(0, 3), size: h.scatter.size,
    };
    // Two sets have one difference and no scatter about its mean: the tool asks for three earlier sets at least.
    if (!h.state || h.used.length < 3 || !h.scatter.covariance.every(Number.isFinite)) return { rows: [], interval: intervalOf(p.hours), quality: 'none', period: 0, history } as const;
    const newest = sets[h.newest];
    epoch = { a: newest.jdEpoch, b: newest.jdEpochFrac };
    teme = h.state;
    first = h.scatter.covariance;
  }
  const tai = utcToTai(epoch);
  let held = false;
  function orientation(utc: Jd2) {
    const eop = eopAt(p.table, utc);
    if (eop.quality === 'held') held = true;
    return eop;
  }
  const start = temeToGcrfState(teme, epoch, orientation);
  const interval = intervalOf(p.hours);
  const times = Array.from({ length: 1 + p.hours * 3600 / interval }, (_, i) => interval * i);
  const run = transitionMatrices(start.r, start.v, epoch, {
    times, forces: {
      field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 },
      sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance: p.hours <= 24 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  }, { onProgress: (fraction) => { progress(fraction); } });
  if (!run || run.states.length !== times.length) throw Error('Incomplete propagation');
  const gm = GM;
  const R = Math.hypot(start.r.x, start.r.y, start.r.z), V = Math.hypot(start.v.x, start.v.y, start.v.z);
  const period = 2 * Math.PI * Math.sqrt((1 / (2 / R - V * V / gm)) ** 3 / gm);
  const rows = run.states.map((state, i) => {
    const carried = carryCovariance(first, run.matrices[i], state, start);
    const curve = curveOf(carried.covariance, state, gm);
    const figures = [...carried.sigmas, ...curve.sigmas, curve.inward, curve.size];
    if (!figures.every(Number.isFinite)) throw Error('Invalid covariance');
    return {
      t: times[i], utc: isoOf(i === 0 ? epoch : utcAfter(tai, times[i]), 3),
      linear: carried.sigmas.slice(0, 3), rates: carried.sigmas.slice(3), curved: curve.sigmas, inward: curve.inward, size: curve.size,
    };
  });
  const quality = !p.table ? 'none' : held ? 'held' : 'data';
  return { rows, interval, quality, period, history } as const;
}

export type Carried = ReturnType<typeof carryUncertainty>;

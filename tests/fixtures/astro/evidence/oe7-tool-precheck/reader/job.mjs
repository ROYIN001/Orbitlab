// carryUncertainty, coded from "The job" / "What it does, in order" of section 9, on main's engines. Guesses: Gn.
import { typedFirst } from './typed.mjs';
import {
  transitionMatrices, carryCovariance, curveOf, historyOf, satrecFrom, minutesSinceEpoch, sgp4, jd2, eopAt, utcToTai,
  temeToGcrfState, utcAfter, EGM2008_20, isoOf, ECSS_LEVELS,
} from './engines.mjs';

// oe-uncertainty-data.ts (not on main; from the text)
export const HOURS = [6, 24, 72, 168];
export const intervalOf = (hours) => (hours <= 6 ? 300 : hours <= 24 ? 600 : hours <= 72 ? 1800 : 3600);

const fin = Number.isFinite;
export const J2 = -Math.sqrt(5) * EGM2008_20.c[3];

export function carryUncertainty(p, progress, variant = {}) {
  // 1. refusals
  const typed = 'sigmas' in p.first; // G: how the two kinds of `first` are told apart is not said
  if (!HOURS.includes(p.hours) || ![0, 2, 4, 20].includes(p.degree) || ![0.005, 0.01, 0.02, 0.05].includes(p.ratio)) throw Error('Invalid settings');
  if (typed) {
    const { sigmas, growth } = p.first;
    if (!Array.isArray(sigmas) || sigmas.length !== 3 || ![...sigmas, growth].every((x) => fin(x) && x > 0)) throw Error('Invalid settings');
    if (!fin(p.jd)) throw Error('Invalid settings');
  } else if (![null, 7, 14, 30].includes(p.first.windowDays)) throw Error('Invalid settings');

  const gm = EGM2008_20.gm, interval = intervalOf(p.hours);
  let epoch, state, first, history = null;
  if (typed) {
    // 2. the start, typed
    const sat = satrecFrom(p.el), r = [0, 0, 0], v = [0, 0, 0];
    if (sgp4(sat, minutesSinceEpoch(sat, p.jd), r, v)) throw Error('SGP4');
    state = { r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } };
    epoch = jd2(p.jd);
    const j2 = variant.j2 !== undefined ? variant.j2 : p.degree > 0 ? J2 : 0;
    first = typedFirst(p.first.sigmas, p.first.growth, state, { gm, radius: EGM2008_20.radius, j2 });
  } else {
    // 3. the start, a history
    const { sets, windowDays } = p.first;
    const h = historyOf(sets, windowDays === null ? {} : { windowDays });
    const left = { object: 0, epoch: 0, window: 0, sgp4: 0 }; // G: all four keys, zeros included
    for (const l of h.left) left[l.why]++;
    history = {
      used: h.used.length, left, days: h.used.length ? h.ages[0] : 0, sigmas: h.scatter.sigmas.slice(0, 3),
      mean: h.scatter.mean.slice(0, 3), size: h.scatter.size,
    };
    if (h.state === null || h.used.length < 3 || !h.scatter.covariance.every(fin)) {
      return { rows: [], interval, quality: 'none', period: 0, history };
    }
    const newest = sets[h.newest];
    epoch = { a: newest.jdEpoch, b: newest.jdEpochFrac };
    state = h.state;
    first = h.scatter.covariance;
  }
  // 4. the flight
  let held = false;
  const orientation = (utc) => { const e = eopAt(p.table, utc); if (e.quality === 'held') held = true; return e; };
  const start = temeToGcrfState(state, epoch, orientation);
  const times = Array.from({ length: 1 + p.hours * 3600 / interval }, (_, i) => i * interval);
  const o = {
    times,
    forces: { field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 }, sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance: p.hours <= 24 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  };
  const run = transitionMatrices(start.r, start.v, epoch, o, { onProgress: (f) => { progress(f); } });
  if (run === null || run.states.length !== times.length) throw Error('Incomplete propagation');
  // 5. the rows
  const tai = utcToTai(epoch);
  const rows = times.map((t, i) => {
    const carried = carryCovariance(first, run.matrices[i], run.states[i], start);
    const curved = curveOf(carried.covariance, run.states[i], gm);
    if (![...carried.covariance, ...carried.sigmas, ...curved.sigmas, curved.inward, curved.size].every(fin)) throw Error('Invalid covariance');
    return { t, utc: i === 0 ? isoOf(epoch, 3) : isoOf(utcAfter(tai, t), 3), linear: carried.sigmas.slice(0, 3), rates: carried.sigmas.slice(3),
      curved: curved.sigmas, inward: curved.inward, size: curved.size };
  });
  // 6. G: "of the start state": which state (TEME or GCRF) and which arithmetic is not said
  const s = variant.periodOf === 'teme' ? state : start;
  const R = Math.hypot(s.r.x, s.r.y, s.r.z), V = Math.hypot(s.v.x, s.v.y, s.v.z), a = 1 / (2 / R - V * V / gm);
  const period = 2 * Math.PI * Math.sqrt(a ** 3 / gm);
  return { rows, interval, quality: !p.table ? 'none' : held ? 'held' : 'data', period, history };
}

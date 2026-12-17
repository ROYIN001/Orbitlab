// OE-7 Task 4's gate: this session's own coding of the job, made before the module. Main's engines in the order of
// the brief's "What it does", with this session's coding of the six columns in doubles (../oe7-tool-precheck/typed-columns.mjs).
import { typedColumns } from '../oe7-tool-precheck/typed-columns.mjs';
export const intervalOf = (hours) => (hours <= 6 ? 300 : hours <= 24 ? 600 : hours <= 72 ? 1800 : 3600);
export function expected(m, p) {
  const gm = m.EGM2008_20.gm, interval = intervalOf(p.hours);
  let state, epoch, first, history = null;
  if ('sigmas' in p.first) {
    const sat = m.satrecFrom(p.el), r = [], v = [];
    if (m.sgp4(sat, m.minutesSinceEpoch(sat, p.jd), r, v)) throw Error('SGP4');
    state = { r: { x: r[0] * 1e3, y: r[1] * 1e3, z: r[2] * 1e3 }, v: { x: v[0] * 1e3, y: v[1] * 1e3, z: v[2] * 1e3 } };
    epoch = m.jd2(p.jd);
    first = typedColumns(p.first.sigmas[0], p.first.sigmas[1], p.first.sigmas[2], p.first.growth, state, p.degree > 0);
  } else {
    const h = m.historyOf(p.first.sets, p.first.windowDays === null ? {} : { windowDays: p.first.windowDays });
    const left = { object: 0, epoch: 0, window: 0, sgp4: 0 }; for (const l of h.left) left[l.why] += 1;
    history = { used: h.used.length, left, days: h.used.length ? h.ages[0] : 0, sigmas: h.scatter.sigmas.slice(0, 3), mean: h.scatter.mean.slice(0, 3), size: h.scatter.size };
    if (h.state === null || h.used.length < 3 || !h.scatter.covariance.every(Number.isFinite)) return { rows: [], interval, quality: 'none', period: 0, history };
    const newest = p.first.sets[h.newest]; epoch = { a: newest.jdEpoch, b: newest.jdEpochFrac }; state = h.state; first = h.scatter.covariance;
  }
  const orientation = (utc) => m.eopAt(p.table, utc);
  const start = m.temeToGcrfState(state, epoch, orientation);
  const times = Array.from({ length: 1 + p.hours * 3600 / interval }, (_, i) => interval * i);
  const run = m.transitionMatrices(start.r, start.v, epoch, {
    times, forces: { field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 }, sun: p.sun, moon: p.moon, radiation: p.radiation, drag: p.drag ? { model: 'msis', activity: m.ECSS_LEVELS.moderate } : null },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 }, tolerance: p.hours <= 24 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  });
  if (!run || run.states.length !== times.length) throw Error('Incomplete propagation');
  const tai = m.utcToTai(epoch);
  const rows = times.map((t, i) => {
    const c = m.carryCovariance(first, run.matrices[i], run.states[i], start), k = m.curveOf(c.covariance, run.states[i], gm);
    return { t, utc: m.isoOf(i ? m.utcAfter(tai, t) : epoch, 3), linear: c.sigmas.slice(0, 3), rates: c.sigmas.slice(3), curved: k.sigmas, inward: k.inward, size: k.size };
  });
  const R = Math.hypot(start.r.x, start.r.y, start.r.z), V2 = start.v.x ** 2 + start.v.y ** 2 + start.v.z ** 2;
  return { rows, interval, quality: 'none', period: 2 * Math.PI * Math.sqrt((1 / (2 / R - V2 / gm)) ** 3 / gm), history };
}

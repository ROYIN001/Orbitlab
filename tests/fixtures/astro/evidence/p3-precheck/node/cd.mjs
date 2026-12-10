// The state transition matrix by central differences of propagateCowell (twelve runs), against the reference's
// (trial/stm.json), at the end of each span and every 6 h, for several sizes of the displacement.
// node cd.mjs [tolerance]
import { ORBITS, REF, scaled, run, statesOf } from './lib.mjs';
const tolerance = process.argv[2] ? Number(process.argv[2]) : undefined;
const GM = 398600441500000;
const SIZES = [1, 10, 100];
function central(o, level, y0, times, dr, dv) {
  const M = times.map(() => Array.from({ length: 6 }, () => new Array(6).fill(0)));
  let evaluations = 0;
  for (let j = 0; j < 6; j++) {
    const d = j < 3 ? dr : dv;
    const yp = [...y0], ym = [...y0]; yp[j] += d; ym[j] -= d;
    const a = run(o, level, yp, times, tolerance), b = run(o, level, ym, times, tolerance);
    evaluations += a.cost.evaluations + b.cost.evaluations;
    for (let k = 0; k < times.length; k++) for (let i = 0; i < 6; i++) M[k][i][j] = (a.states[k][i] - b.states[k][i]) / (2 * d);
  }
  return { M, evaluations };
}
console.log(`tolerance ${tolerance ?? 'default (1e-13)'}; sizes of the displacement in position (m): ${SIZES.join(', ')}; in velocity, that times the mean motion`);
console.log('orbit level | worst over the samples, per size | Richardson of (10 m, 1 m) and of (100 m, 10 m) | at the end, 10 m | one run ms | twelve runs ms');
for (const o of ORBITS) {
  const ref = REF[o.name];
  for (const level of Object.keys(ref.levels)) {
    const L = ref.levels[level];
    const y0 = statesOf(o, level)[0];
    const r0 = Math.hypot(y0[0], y0[1], y0[2]), v2 = y0[3] ** 2 + y0[4] ** 2 + y0[5] ** 2;
    const sma = 1 / (2 / r0 - v2 / GM), n = Math.sqrt(GM / sma ** 3);
    const times = [...L.samples.map((s) => s.t), o.spanDays * 86400];
    const refs = [...L.samples.map((s) => s.stm), L.stm];
    const t0 = performance.now(); const one = run(o, level, y0, times, tolerance); const tOne = performance.now() - t0;
    const worst = [], mats = {};
    let t12 = 0;
    for (const dr of SIZES) {
      const w = performance.now();
      const c = central(o, level, y0, times, dr, dr * n);
      if (dr === 10) t12 = performance.now() - w;
      mats[dr] = c.M;
      worst.push(Math.max(...c.M.map((m, k) => scaled(m, refs[k]))));
    }
    const richOf = (big, small) => mats[big].map((m1, k) => m1.map((row, i) => row.map((x, j) => (100 * mats[small][k][i][j] - x) / 99)));
    const wr = [richOf(10, 1), richOf(100, 10)].map((R) => Math.max(...R.map((m, k) => scaled(m, refs[k])).values()).toExponential(1)).join(' ');
    const endErr = scaled(mats[10][times.length - 1], L.stm);
    // the propagator's own end state against the reference's, for the record
    const e = one.states[times.length - 1], q = L.end;
    const dpos = Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]);
    console.log(`${o.name.padEnd(16)} ${level} | ${worst.map((x) => x.toExponential(1)).join(' ')} | ${wr} | ${endErr.toExponential(1)} | ${tOne.toFixed(0)} | ${t12.toFixed(0)} | end state off ${dpos.toExponential(1)} m, ${one.cost.evaluations} evaluations`);
  }
}

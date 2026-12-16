// OE-7, E-3: the state transition matrix by central differences of propagateCowell, with the displacement chosen by a
// written rule, against the reference's matrix (stm.json of p3-precheck's stm.py), at the end of each span and every 6 h.
// node node/e3_rule.mjs     (after p3-precheck's node/build.mjs and stm.py; P3_OUT set)
//
// The rules tried. dr is the displacement of each position component, dv of each velocity component.
//   fixed:  dr given in metres, dv = dr * n                                  (p3-precheck's cd.mjs, for the record)
//   size:   dr = eps * r0, dv = eps * v0
//   phase:  the displacement that moves the mean anomaly by theta radians at the end of the arc,
//           dr = theta * r0^2 / (3 n T a),  dv = theta * GM / (3 n T a v0)
//           (a radial dr changes the axis by 2 a^2 dr / r0^2, an along-track dv by 2 a^2 v0 dv / GM, and an axis
//           changed by da moves the mean anomaly by 1.5 n T da / a after T), no larger than 1e-4 of r0 and v0.
// "pair" is the same rule at d and d/2, extrapolated: (4 M(d/2) - M(d)) / 3, twenty-four runs.
import { ORBITS, REF, scaled, run, statesOf } from '../../p3-precheck/node/lib.mjs';
const GM = 398600441500000;
const LEVELS = ['A', 'B', 'C', 'D', 'G'];
function central(o, level, y0, times, dr, dv) {
  const M = times.map(() => Array.from({ length: 6 }, () => new Array(6).fill(0)));
  for (let j = 0; j < 6; j++) {
    const d = j < 3 ? dr : dv;
    const yp = [...y0], ym = [...y0]; yp[j] += d; ym[j] -= d;
    const a = run(o, level, yp, times), b = run(o, level, ym, times);
    for (let k = 0; k < times.length; k++) for (let i = 0; i < 6; i++) M[k][i][j] = (a.states[k][i] - b.states[k][i]) / (2 * d);
  }
  return M;
}
const rich = (M1, M2) => M1.map((m, k) => m.map((row, i) => row.map((x, j) => (4 * M2[k][i][j] - x) / 3)));
const RULES = [
  ['fixed 10 m', (g) => [10, 10 * g.n]],
  ['fixed 100 m', (g) => [100, 100 * g.n]],
  ['size 1.5e-7', (g) => [1.5e-7 * g.r0, 1.5e-7 * g.v0]],
  ['size 1.5e-6', (g) => [1.5e-6 * g.r0, 1.5e-6 * g.v0]],
  ...[1e-5, 3e-5, 1e-4, 3e-4, 1e-3].map((th) => [`phase ${th.toExponential(0)}`, (g) => {
    const dr = Math.min(th * g.r0 ** 2 / (3 * g.n * g.T * g.a), 1e-4 * g.r0), dv = Math.min(th * GM / (3 * g.n * g.T * g.a * g.v0), 1e-4 * g.v0);
    return [dr, dv];
  }]),
];
console.log('tolerance default (1e-13). Each figure: the largest difference from the reference\'s matrix in a 3 x 3 block over that block\'s largest entry, the worst block, the worst of the end and every 6 h.');
console.log('orbit level | ' + RULES.map((r) => `${r[0]}: single, pair (dr m)`).join(' | '));
const worstOf = {};
for (const o of ORBITS) {
  const ref = REF[o.name];
  for (const level of LEVELS) {
    const L = ref.levels[level]; if (!L) continue;
    const y0 = statesOf(o, level)[0];
    const r0 = Math.hypot(y0[0], y0[1], y0[2]), v0 = Math.hypot(y0[3], y0[4], y0[5]);
    const a = 1 / (2 / r0 - v0 * v0 / GM), n = Math.sqrt(GM / a ** 3), T = o.spanDays * 86400;
    const times = [...L.samples.map((s) => s.t), T], refs = [...L.samples.map((s) => s.stm), L.stm];
    const err = (M) => Math.max(...M.map((m, k) => scaled(m, refs[k])));
    const cells = [];
    for (const [name, rule] of RULES) {
      const [dr, dv] = rule({ r0, v0, a, n, T });
      const M1 = central(o, level, y0, times, dr, dv), M2 = central(o, level, y0, times, dr / 2, dv / 2);
      const e1 = err(M1), e2 = err(rich(M1, M2));
      cells.push(`${e1.toExponential(1)}, ${e2.toExponential(1)} (${dr.toPrecision(3)})`);
      const group = level === 'G' ? 'G' : 'A to D';
      for (const [kind, e] of [['single', e1], ['pair', e2]]) {
        const key = `${name} | ${kind} | ${group}`;
        if (!worstOf[key] || e > worstOf[key].e) worstOf[key] = { e, where: `${o.name} ${level}` };
      }
    }
    console.log(`${o.name.padEnd(16)} ${level} | ${cells.join(' | ')}`);
  }
}
console.log('\nthe worst of each rule over the six orbits:');
for (const [key, w] of Object.entries(worstOf)) console.log(`${key}: ${w.e.toExponential(1)} (${w.where})`);

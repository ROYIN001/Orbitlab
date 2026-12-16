// OE-7, E-3, two follow-ups to e3_rule.mjs, same measure and same reference matrices (stm.json of p3-precheck's stm.py).
//  1. One displacement by the phase rule at theta = 1e-3, instant by instant (every 6 h and the end): where the worst sits.
//  2. The pair by the phase rule at theta = 3e-3 and 1e-2, levels A to D and G, beside 1e-3.
// node node/e3_theta.mjs     (after p3-precheck's node/build.mjs and stm.py; P3_OUT set)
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
const phase = (th, g) => [Math.min(th * g.r0 ** 2 / (3 * g.n * g.T * g.a), 1e-4 * g.r0), Math.min(th * GM / (3 * g.n * g.T * g.a * g.v0), 1e-4 * g.v0)];
const THETAS = [1e-3, 3e-3, 1e-2];
const part2 = [];
console.log('1. One displacement, phase rule, theta = 1e-3, level A: the measure at each instant (h: figure), and the radius there over the semi-major axis.');
for (const o of ORBITS) {
  const ref = REF[o.name];
  for (const level of LEVELS) {
    const L = ref.levels[level]; if (!L) continue;
    const y0 = statesOf(o, level)[0];
    const r0 = Math.hypot(y0[0], y0[1], y0[2]), v0 = Math.hypot(y0[3], y0[4], y0[5]);
    const a = 1 / (2 / r0 - v0 * v0 / GM), n = Math.sqrt(GM / a ** 3), T = o.spanDays * 86400;
    const times = [...L.samples.map((s) => s.t), T], refs = [...L.samples.map((s) => s.stm), L.stm];
    const g = { r0, v0, a, n, T };
    const cells = [];
    for (const th of THETAS) {
      const [dr, dv] = phase(th, g);
      const M1 = central(o, level, y0, times, dr, dv), M2 = central(o, level, y0, times, dr / 2, dv / 2);
      const R = rich(M1, M2);
      const e1 = M1.map((m, k) => scaled(m, refs[k])), e2 = R.map((m, k) => scaled(m, refs[k]));
      cells.push(`${Math.max(...e1).toExponential(1)}, ${Math.max(...e2).toExponential(1)} (${dr.toPrecision(3)})`);
      if (th === 1e-3 && level === 'A') {
        const arc = run(o, level, y0, times);
        console.log(`${o.name.padEnd(16)} period ${(2 * Math.PI / n / 3600).toFixed(2)} h, r0/a ${(r0 / a).toFixed(3)} | ` + times.map((t, k) => `${(t / 3600).toFixed(0)}: ${e1[k].toExponential(1)} [${(Math.hypot(arc.states[k][0], arc.states[k][1], arc.states[k][2]) / a).toFixed(2)}]`).join(' | '));
      }
    }
    part2.push(`${o.name.padEnd(16)} ${level} | ${cells.join(' | ')}`);
  }
}
console.log('\n2. The phase rule at three theta, the worst of the end and every 6 h: single, pair (dr m).');
console.log('orbit level | ' + THETAS.map((t) => `theta ${t.toExponential(0)}`).join(' | '));
for (const l of part2) console.log(l);

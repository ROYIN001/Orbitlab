import { ORBITS, REF, scaled, run, statesOf } from './lib.mjs';
import { variational } from './var-lib.mjs';

const J = (i, j) => (j === i + 3 ? 1 : i === j + 3 ? -1 : 0);
function symplectic(P) {
  // max |P^T J P - J| over a scale of products, as trial/stm.py
  let worst = 0;
  const big = (a, b) => { let m = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m = Math.max(m, Math.abs(P[a + i][b + j])); return m; };
  const s = big(0, 0) * big(3, 3) + big(0, 3) * big(3, 0);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    let x = 0; for (let k = 0; k < 6; k++) for (let l = 0; l < 6; l++) x += P[k][i] * J(k, l) * P[l][j];
    worst = Math.max(worst, Math.abs(x - J(i, j)));
  }
  return worst / s;
}

console.log('orbit level | against the reference | symplectic residual | with Phi in the step control: against the reference, steps | state against propagateCowell (m) | ms: one plain run, this, with Phi controlled | evaluations plain, this');
for (const o of ORBITS) {
  for (const level of Object.keys(REF[o.name].levels)) {
    if (level === 'E' || level === 'F') continue;
    const L = REF[o.name].levels[level], y0 = statesOf(o, level)[0], span = o.spanDays * 86400;
    let w = performance.now(); const plain = run(o, level, y0, [span]); const tPlain = performance.now() - w;
    w = performance.now(); const a = variational(o, level, y0, span); const tA = performance.now() - w;
    w = performance.now(); const c = variational(o, level, y0, span, 1e-13, 'all'); const tC = performance.now() - w;
    const e = plain.states[0], dpos = Math.hypot(a.state[0] - e[0], a.state[1] - e[1], a.state[2] - e[2]);
    console.log(`${o.name.padEnd(16)} ${level} | ${scaled(a.Phi, L.stm).toExponential(1)} | ${level === 'G' ? 'n/a (drag)' : symplectic(a.Phi).toExponential(1)} | ${scaled(c.Phi, L.stm).toExponential(1)}, ${c.steps} against ${a.steps} | ${dpos.toExponential(1)} | ${tPlain.toFixed(0)} ${tA.toFixed(0)} ${tC.toFixed(0)} | ${plain.cost.evaluations} ${a.evaluations}`);
  }
}

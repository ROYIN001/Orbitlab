// E-3 by the phase rule as a pair: measures that need no reference. The symplectic residual of the pair and of one
// displacement alone, the pair at two sizes of displacement, and the time of the pair's twenty-four runs.
// node free.mjs     (after p3-precheck's node/build.mjs; P3_OUT set)
import path from 'node:path';
const B = await import(path.resolve(process.env.P3_OUT, 'base.mjs'));
const { propagateCowellWithCost, ORBITS, REFERENCE_CONSTANTS, referenceEop, levelForces, bodyOf, statesOf } = B;
const GM = 398600441500000;
const run = (o, level, y, times) => propagateCowellWithCost({ x: y[0], y: y[1], z: y[2] }, { x: y[3], y: y[4], z: y[5] }, o.epoch.utcJd,
  { forces: levelForces(o, level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times, recordShadow: false }).states.map((s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z]);
function central(o, level, y0, times, dr, dv) {
  const M = times.map(() => Array.from({ length: 6 }, () => new Array(6).fill(0)));
  for (let j = 0; j < 6; j++) { const d = j < 3 ? dr : dv, yp = [...y0], ym = [...y0]; yp[j] += d; ym[j] -= d; const a = run(o, level, yp, times), b = run(o, level, ym, times);
    for (let k = 0; k < times.length; k++) for (let i = 0; i < 6; i++) M[k][i][j] = (a[k][i] - b[k][i]) / (2 * d); }
  return M;
}
const pair = (o, level, y0, times, th) => { const r0 = Math.hypot(y0[0], y0[1], y0[2]), v0 = Math.hypot(y0[3], y0[4], y0[5]), a = 1 / (2 / r0 - v0 * v0 / GM), n = Math.sqrt(GM / a ** 3), T = times[times.length - 1];
  const dr = Math.min(th * r0 ** 2 / (3 * n * T * a), 1e-4 * r0), dv = Math.min(th * GM / (3 * n * T * a * v0), 1e-4 * v0);
  const M1 = central(o, level, y0, times, dr, dv), M2 = central(o, level, y0, times, dr / 2, dv / 2);
  return { pair: M1.map((m, k) => m.map((row, i) => row.map((x, j) => (4 * M2[k][i][j] - x) / 3))), single: M1 }; };
const BL = [[0, 0], [0, 3], [3, 0], [3, 3]];
const scaled = (P, Q) => { let w = 0; for (const [a, b] of BL) { let d = 0, m = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { d = Math.max(d, Math.abs(P[a + i][b + j] - Q[a + i][b + j])); m = Math.max(m, Math.abs(Q[a + i][b + j])); } w = Math.max(w, d / m); } return w; };
// symplectic: with Phi = [[A, B], [C, D]], A^T D - C^T B = I, A^T C and B^T D symmetric. Residual of the first, largest entry.
const sympl = (P) => { let w = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += P[k][i] * P[3 + k][3 + j] - P[3 + k][i] * P[k][3 + j]; w = Math.max(w, Math.abs(s - (i === j ? 1 : 0))); } return w; };
const det = (P) => { const m = P.map((r) => [...r]); let d = 1; for (let c = 0; c < 6; c++) { let p = c; for (let r = c + 1; r < 6; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r; if (p !== c) { [m[p], m[c]] = [m[c], m[p]]; d = -d; } d *= m[c][c]; for (let r = c + 1; r < 6; r++) { const f = m[r][c] / m[c][c]; for (let k = c; k < 6; k++) m[r][k] -= f * m[c][k]; } } return d; };
for (const o of ORBITS) for (const level of ['A', 'B', 'C', 'D']) {
  let y0; try { y0 = statesOf(o, level)[0]; } catch { continue; } if (!y0) continue;
  const T = o.spanDays * 86400, times = [T / 4, T / 2, T];
  const t0 = Date.now(), R3 = pair(o, level, y0, times, 1e-3), ms = Date.now() - t0, P3 = R3.pair, P4 = pair(o, level, y0, times, 3e-4).pair;
  console.log(`${o.name.padEnd(16)} ${level} | symplectic residual at T/4, T/2, T: pair ${P3.map((P) => sympl(P).toExponential(1)).join(', ')}; one displacement ${R3.single.map((P) => sympl(P).toExponential(1)).join(', ')} | det - 1 at T: ${(det(P3[2]) - 1).toExponential(1)} | pair at theta 1e-3 against 3e-4, scaled: ${Math.max(...P3.map((P, k) => scaled(P, P4[k]))).toExponential(1)}; one displacement against the pair: ${Math.max(...R3.single.map((P, k) => scaled(P, P3[k]))).toExponential(1)} | 24 runs ${ms} ms`);
}

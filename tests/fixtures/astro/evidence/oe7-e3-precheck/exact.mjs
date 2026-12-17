// E-3 by the phase rule on level A (two-body) at short and long arcs, written out for exact.py to hold against the
// exact linearization of the two-body motion. Also the deliberate breaks a reviewer will try, each against the pair.
// [THETA=1e-3] [GRID=quarters] node exact.mjs > $OUT/exact.json     (the whole span is asked every 6 h, or with GRID=quarters at a quarter, a half and the end; after p3-precheck's node/build.mjs; P3_OUT set)
import path from 'node:path';
const B = await import(path.resolve(process.env.P3_OUT, 'base.mjs'));
const { propagateCowellWithCost, ORBITS, REFERENCE_CONSTANTS, referenceEop, levelForces, bodyOf, statesOf } = B;
const GM = 398600441500000;
const run = (o, level, y, times) => propagateCowellWithCost({ x: y[0], y: y[1], z: y[2] }, { x: y[3], y: y[4], z: y[5] }, o.epoch.utcJd,
  { forces: levelForces(o, level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times, recordShadow: false }).states.map((s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z]);
function diff(o, level, y0, times, dr, dv, forward) {
  const M = times.map(() => Array.from({ length: 6 }, () => new Array(6).fill(0)));
  const base = forward ? run(o, level, y0, times) : null;
  for (let j = 0; j < 6; j++) { const d = j < 3 ? dr : dv, yp = [...y0], ym = [...y0]; yp[j] += d; ym[j] -= d; const a = run(o, level, yp, times), b = forward ? base : run(o, level, ym, times);
    for (let k = 0; k < times.length; k++) for (let i = 0; i < 6; i++) M[k][i][j] = (a[k][i] - b[k][i]) / (forward ? d : 2 * d); }
  return M;
}
const sizes = (y0, T, th, cap = 1e-4) => { const r0 = Math.hypot(y0[0], y0[1], y0[2]), v0 = Math.hypot(y0[3], y0[4], y0[5]), a = 1 / (2 / r0 - v0 * v0 / GM), n = Math.sqrt(GM / a ** 3);
  return { dr: Math.min(th * r0 ** 2 / (3 * n * T * a), cap * r0), dv: Math.min(th * GM / (3 * n * T * a * v0), cap * v0) }; };
const mix = (M1, M2, w2 = 4, w1 = -1, den = 3) => M1.map((m, k) => m.map((row, i) => row.map((x, j) => (w2 * M2[k][i][j] + w1 * x) / den)));
const out = [];
for (const o of ORBITS) for (const level of (process.env.LEVELS ?? 'A').split(',')) {
  let y0; try { y0 = statesOf(o, level)[0]; } catch { continue; } if (!y0) continue;
  const span = o.spanDays * 86400;
  for (const T of [60, 600, 5400, 21600, span]) {
    const times = T !== span ? [T] : process.env.GRID === 'quarters' ? [span / 4, span / 2, span] : Array.from({ length: span / 21600 }, (_, i) => (i + 1) * 21600);
    const th = +(process.env.THETA ?? 1e-3), { dr, dv } = sizes(y0, T, th);
    const M1 = diff(o, level, y0, times, dr, dv), M2 = diff(o, level, y0, times, dr / 2, dv / 2);
    const first = sizes(y0, times[0], th), F1 = diff(o, level, y0, times, first.dr, first.dv), F2 = diff(o, level, y0, times, first.dr / 2, first.dv / 2);
    const nocap = sizes(y0, T, th, Infinity), N1 = diff(o, level, y0, times, nocap.dr, nocap.dv), N2 = diff(o, level, y0, times, nocap.dr / 2, nocap.dv / 2);
    const W1 = diff(o, level, y0, times, dr, dv, true), W2 = diff(o, level, y0, times, dr / 2, dv / 2, true);
    const S1 = diff(o, level, y0, times, dr, dr), S2 = diff(o, level, y0, times, dr / 2, dr / 2);
    out.push({ orbit: o.name, level, T, times, y0, gm: GM, dr, dv, capped: [dr < nocap.dr, dv < nocap.dv],
      pair: mix(M1, M2), single: M1, half: M2, weights21: mix(M1, M2, 2, -1, 1), firstTime: mix(F1, F2), noCap: mix(N1, N2), forward: mix(W1, W2), dvAsDr: mix(S1, S2) });
  }
}
console.log(JSON.stringify(out));

// Checks of the integrators' coefficients before any is used: DOP853's order conditions (all rooted trees to
// order 8), its embedded estimates and the consistency of its rows, the dense output's order, and order tests of
// every method on a Kepler orbit against keplerUniversal (the base's, same GM).
//   node verify.mjs [out.json]
import { writeFileSync } from 'node:fs';
import { D8, d8internals, GL, multistepWeights, runGL, runMultistep, makeModel, load, base, GM, dist, fromState, toState } from './lib.mjs';

const out = {};
// ---------------------------------------------------------------- rooted trees to order 8
const canon = (t) => '[' + t.map(canon).sort().join('') + ']';
function treesUpTo(N) {
  const byOrder = [[], [[]]];   // order 1: the single vertex (no children)
  const size = (t) => 1 + t.reduce((s, c) => s + size(c), 0);
  for (let n = 2; n <= N; n++) {
    const seen = new Map();
    const grow = (t) => {           // every tree from t by one new leaf at any vertex
      const res = [[...t.map((c) => c), []]];
      t.forEach((c, i) => grow(c).forEach((g) => { const u = t.slice(); u[i] = g; res.push(u); }));
      return res;
    };
    for (const t of byOrder[n - 1]) for (const g of grow(t)) { const k = canon(g); if (!seen.has(k)) seen.set(k, g); }
    byOrder.push([...seen.values()]);
    if (byOrder[n].some((t) => size(t) !== n)) throw new Error('tree size');
  }
  return byOrder;
}
const byOrder = treesUpTo(8);
out.treeCounts = byOrder.map((l) => l.length).slice(1);   // 1 1 2 4 9 20 48 115
const gamma = (t) => { const sz = (u) => 1 + u.reduce((s, c) => s + sz(c), 0); return sz(t) * t.reduce((p, c) => p * gamma(c), 1); };
function phi(A, s, t) {   // vector over stages
  const res = new Array(s).fill(1);
  for (const c of t) {
    const pc = phi(A, s, c);
    for (let i = 0; i < s; i++) { let acc = 0; for (let j = 0; j < s; j++) acc += A[i][j] * pc[j]; res[i] *= acc; }
  }
  return res;
}
// DOP853 main weights, 12 stages
const s12 = D8.A.slice(0, 12).map((r) => r.slice(0, 12));
const s13 = D8.A.slice(0, 13).map((r) => r.slice(0, 13));
const rowSum = D8.A.map((r, i) => Math.abs(r.reduce((p, q) => p + q, 0) - D8.C[i]));
out.dop853 = { rowSumMaxResidual: Math.max(...rowSum), orders: [] };
for (let n = 1; n <= 9 && n < byOrder.length; n++) {
  let maxRes = 0, maxE5 = 0, maxE3 = 0;
  for (const t of byOrder[n]) {
    const p12 = phi(s12, 12, t);
    const val = D8.B.reduce((acc, b, i) => acc + b * p12[i], 0);
    maxRes = Math.max(maxRes, Math.abs(val - 1 / gamma(t)) * gamma(t));
    const p13 = phi(s13, 13, t);
    maxE5 = Math.max(maxE5, Math.abs(D8.E5.reduce((acc, e, i) => acc + e * p13[i], 0)));
    maxE3 = Math.max(maxE3, Math.abs(D8.E3.reduce((acc, e, i) => acc + e * p13[i], 0)));
  }
  out.dop853.orders.push({ order: n, trees: byOrder[n].length, maxRelResidual: maxRes, maxE5: maxE5, maxE3: maxE3 });
}
// order 9: the method should NOT satisfy all (it is order 8)
{
  const t9 = treesUpTo(9)[9];
  let maxRes = 0;
  for (const t of t9) { const p = phi(s12, 12, t); maxRes = Math.max(maxRes, Math.abs(D8.B.reduce((a, b, i) => a + b * p[i], 0) - 1 / gamma(t)) * gamma(t)); }
  out.dop853.order9MaxRelResidual = maxRes;
}

// ---------------------------------------------------------------- order tests on a Kepler orbit (level A model)
const traj = load('orekit-molniya.json');
const y0 = traj.levels.A.states[0];
const T = 6 * 3600;   // a quarter of a day: through the perigee of this e = 0.72 orbit? check below
const exact = fromState(base.keplerUniversal(toState(y0), T, GM));
const model = makeModel(traj, 'A');
const { d8step, d8dense } = d8internals;
function d8fixed(h) {
  let t = 0, y = y0.slice(), k0 = model.f(0, y);
  const n = Math.round(T / h);
  for (let i = 0; i < n; i++) { const { yn, k } = d8step(model.f, t, y, h, k0); y = yn; k0 = k[12]; t += h; }
  return y;
}
function slopeRows(fn, hs) {
  const rows = hs.map((h) => ({ h, dr: dist(fn(h), exact, 0) }));
  rows.forEach((r, i) => { if (i) r.slope = Math.log(rows[i - 1].dr / r.dr) / Math.log(rows[i - 1].h / r.h); });
  return rows;
}
// where the perigee falls in these 6 hours (the order test should cross it)
let rmin = Infinity; for (let t = 0; t <= T; t += 60) { const s = base.keplerUniversal(toState(y0), t, GM); rmin = Math.min(rmin, Math.hypot(s.r.x, s.r.y, s.r.z)); }
out.orderTestProblem = { orbit: 'molniya', level: 'A', seconds: T, minRadiusKm: rmin / 1e3, against: 'keplerUniversal, GM 3.986004415e14' };
out.orderDop853 = slopeRows(d8fixed, [600, 480, 360, 240, 180]);
// dense output: one step from the perigee region, error at x = 0.37 against Kepler
{
  const rows = [];
  const tA = 0;
  let tp = 0; for (let t = 0, best = Infinity; t <= T; t += 10) { const s = base.keplerUniversal(toState(y0), t, GM); const r = Math.hypot(s.r.x, s.r.y, s.r.z); if (r < best) { best = r; tp = t; } }
  const yp = fromState(base.keplerUniversal(toState(y0), tp - 300, GM));   // start 5 min before the perigee
  out.dop853DenseStart = 'molniya level A, one step from 300 s before the perigee, interpolant at x = 0.37 of the step';
  for (const h of [1200, 900, 600, 450, 300]) {
    const k0 = model.f(tA, yp);
    const { yn, k } = d8step(model.f, tA, yp, h, k0);
    const dense = d8dense(model.f, tA, yp, h, yn, k);
    const x = 0.37;
    const ex = fromState(base.keplerUniversal(toState(yp), x * h, GM));
    rows.push({ h, dr: dist(dense(x * h), ex, 0) });
  }
  rows.forEach((r, i) => { if (i) r.slope = Math.log(rows[i - 1].dr / r.dr) / Math.log(rows[i - 1].h / r.h); });
  out.dop853DenseLocal = rows;   // local error of the interpolant: order 7 method -> slope 8
}
// Gauss-Legendre
out.glTableau = { sumB: GL.b.reduce((p, q) => p + q, 0), c: GL.c };
const glModel = makeModel({ ...traj, spanDays: T / 86400 }, 'A');
out.orderGL = slopeRows((h) => runGL(glModel, h).end, [900, 600, 450, 300]);   // steps dividing the hour
// Adams-Stormer
for (const k of [8, 10, 12]) {
  const P = multistepWeights(Array.from({ length: k }, (_, j) => -j));
  out[`multistepWeights_k${k}`] = { sumAlphaPred: P.reduce((s, w) => s + w.alpha, 0), sumBetaPred: P.reduce((s, w) => s + w.beta, 0) };
  out[`orderMultistep_k${k}`] = slopeRows((h) => runMultistep(glModel, h, k).end, [240, 180, 120, 90, 60, 45, 36]);
}
console.log(JSON.stringify(out));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1) + '\n');

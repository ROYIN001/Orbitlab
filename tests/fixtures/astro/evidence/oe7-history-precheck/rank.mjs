// OE-7 Task 3 pre-check, part 5: a history of fewer than seven earlier sets gives a covariance that is not of full rank
// (rank n - 1). Does Task 2's carryCovariance take it? For n = 2 to 6 and 14, 200 seeded histories each (differences drawn
// in the axes with sigmas 80, 900, 60 m and 0.9, 0.08, 0.07 m/s, the two correlations of flight), the covariance about the
// mean is carried along every arc and instant of Task 2's gate file (181 of them, those given in the axes), and the NaN
// sigmas and negative diagonal entries are counted.   MOD=<Task 2's module, bundled> GATE=<e5-gate.json> node rank.mjs   (both as ../oe7-e5-gate/README.md makes them)
import fs from 'node:fs';
import path from 'node:path';
const { carryCovariance } = await import(path.resolve(process.env.MOD));
const G = JSON.parse(fs.readFileSync(process.env.GATE, 'utf8'));
const st = (p) => ({ r: { x: p[0][0], y: p[0][1], z: p[0][2] }, v: { x: p[1][0], y: p[1][1], z: p[1][2] } });
const arcs = G.arith.filter((e) => e.first === G.arith[0].first && e.given === 'axes'); const seen = new Set(); const A = arcs.filter((e) => { const k = e.arc + e.level + e.time; if (seen.has(k)) return false; seen.add(k); return true; });
let s = 12345; const u = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5) / 4294967296; }; const g = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
const S = [80, 900, 60, 0.9, 0.08, 0.07];
const draw = () => { const z = [g(), g(), g(), g(), g(), g()]; const d = [S[0] * z[0], S[1] * z[1], S[2] * z[2], 0, 0, S[5] * z[5]]; d[3] = S[3] * (-0.887 * z[1] + Math.sqrt(1 - 0.887 ** 2) * z[3]); d[4] = S[4] * (-0.971 * z[0] + Math.sqrt(1 - 0.971 ** 2) * z[4]); return d; };
console.log(`arcs and instants: ${A.length}`);
for (const n of [2, 3, 4, 5, 6, 14]) {
  let nan = 0, neg = 0, tot = 0, worst = 0;
  for (let h = 0; h < 200; h++) {
    const D = Array.from({ length: n }, draw); const m = S.map((_, i) => D.reduce((a, d) => a + d[i], 0) / n); const C = new Array(36).fill(0);
    for (const d of D) for (let i = 0; i < 6; i++) for (let j = i; j < 6; j++) C[6 * i + j] += (d[i] - m[i]) * (d[j] - m[j]) / (n - 1);
    for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) C[6 * i + j] = C[6 * j + i];
    for (const e of A) { const r = carryCovariance(C, e.phi, st(e.to), st(e.frm)); tot += 6; for (let i = 0; i < 6; i++) { if (Number.isNaN(r.sigmas[i])) nan++; if (r.covariance[7 * i] < 0) { neg++; const big = Math.max(...[0, 1, 2].map((k) => r.covariance[7 * (i < 3 ? k : k + 3)])); worst = Math.max(worst, -r.covariance[7 * i] / big); } } }
  }
  console.log(`${n} earlier sets (rank ${Math.min(n - 1, 6)}): ${tot} sigmas, ${nan} NaN, ${neg} negative diagonal entries${neg ? `, the largest ${worst.toExponential(1)} of its half's largest` : ''}`);
}

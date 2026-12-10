// rswComponents of the stand-in (the base's rswBasis and three dot products) against the 50-digit components and
// Orekit's LOFType.QSW written by rsw.py; the wrong variant with the along-track axis along the velocity.
// node rsw.mjs > raw/rsw.txt   (P3_OUT set, after build.mjs and rsw.py)
import fs from 'node:fs';
import path from 'node:path';
import { B, rswComponents, norm } from './views.mjs';

const cases = JSON.parse(fs.readFileSync(path.join(path.resolve(process.env.P3_OUT), 'rsw_cases.json'), 'utf8'));
const e = (x) => x.toExponential(2);
console.log(`node ${process.version}; ${cases.length} cases. Worst over each kind of |component - reference| / |d| (any of the three components).`);
console.log('The step of a double at 1 is 2.2e-16. "along v": the wrong variant (along-track taken along the velocity), least and worst against the 50-digit values.');
console.log(`   ${'kind'.padEnd(40)} ${'n'.padStart(3)} ${'vs 50 digits'.padStart(13)} ${'vs Orekit QSW'.padStart(14)} ${'basis: |b bT - I|'.padStart(18)}   along v: least .. worst`);
for (const kind of [...new Set(cases.map((c) => c.kind))]) {
  const rows = cases.filter((c) => c.kind === kind);
  let wx = 0, wo = 0, wb = 0, lw = Infinity, ww = 0;
  for (const c of rows) {
    const ref = { r: c.r, v: c.v }, n = norm(c.d);
    const g = rswComponents(ref, c.d), got = [g.r, g.s, g.w];
    const w = rswComponents(ref, c.d, ['rsw-along-v']), wrong = [w.r, w.s, w.w];
    wx = Math.max(wx, ...got.map((x, i) => Math.abs(x - c.exact[i]) / n));
    wo = Math.max(wo, ...got.map((x, i) => Math.abs(x - c.qsw[i]) / n));
    const dw = Math.max(...wrong.map((x, i) => Math.abs(x - c.exact[i]) / n));
    lw = Math.min(lw, dw); ww = Math.max(ww, dw);
    const b = B.rswBasis(ref), m = [b.r.x, b.r.y, b.r.z, b.s.x, b.s.y, b.s.z, b.w.x, b.w.y, b.w.z], p = B.matMul(m, B.matT(m));
    for (let i = 0; i < 9; i++) wb = Math.max(wb, Math.abs(p[i] - (i % 4 === 0 ? 1 : 0)));
  }
  console.log(`   ${kind.padEnd(40)} ${String(rows.length).padStart(3)} ${e(wx).padStart(13)} ${e(wo).padStart(14)} ${e(wb).padStart(18)}   ${e(lw)} .. ${e(ww)}`);
}
const c = cases[cases.length - 1], g = rswComponents({ r: c.r, v: c.v }, c.d), w = rswComponents({ r: c.r, v: c.v }, c.d, ['rsw-along-v']);
console.log();
console.log('The worked example (e = 0.7, true anomaly 90 deg, d = 1,000 m along the velocity):');
console.log(`   rswComponents       r ${g.r}, s ${g.s}, w ${g.w}`);
console.log(`   50 digits           r ${c.exact[0]}, s ${c.exact[1]}, w ${c.exact[2]}`);
console.log(`   Orekit QSW          r ${c.qsw[0]}, s ${c.qsw[1]}, w ${c.qsw[2]}`);
console.log(`   along-track along v r ${w.r}, s ${w.s}, w ${w.w}      (Orekit TNW: T ${c.tnw[0]})`);
// bad input
const bad = rswComponents({ r: { x: 7e6, y: 0, z: 0 }, v: { x: 7.5e3, y: 0, z: 0 } }, { x: 1, y: 2, z: 3 });
const bad2 = rswComponents({ r: { x: 7e6, y: 0, z: 0 }, v: { x: 0, y: 7.5e3, z: 0 } }, { x: 1, y: NaN, z: 3 });
console.log(`   r parallel to v: ${JSON.stringify(bad, (k, x) => (typeof x === 'number' && Number.isNaN(x) ? 'NaN' : x))}; a NaN in d: ${JSON.stringify(bad2, (k, x) => (typeof x === 'number' && Number.isNaN(x) ? 'NaN' : x))}`);
{
  const s = cases.filter((x) => x.kind === 'seeded');
  const angles = s.map((x) => Math.min(x.angle, Math.PI - x.angle));
  const worstScaled = Math.max(...cases.map((x) => { const g2 = rswComponents({ r: x.r, v: x.v }, x.d), n = norm(x.d); return Math.max(Math.abs(g2.r - x.exact[0]), Math.abs(g2.s - x.exact[1]), Math.abs(g2.w - x.exact[2])) / n * Math.sin(x.angle); }));
  console.log(`   the angle between position and velocity in the 100 seeded states: at least ${(Math.min(...angles) * 180 / Math.PI).toFixed(2)} deg from parallel; over all ${cases.length} cases the worst error times sin(angle) is ${e(worstScaled)} |d|`);
}

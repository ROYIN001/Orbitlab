// The gravity module against a held-out set (the gate of PF-13).
// Run: node check_gravity.mjs <bundle of src/astro/base/gravity.ts + egm2008-20.ts> <heldout.json> [dump.json]
// The bundle: an entry that re-exports both modules, bundled with rolldown (HANDOVER-S20 section 5, trap 9).
import { readFileSync, writeFileSync } from 'node:fs';
const [bundle, file, dump] = process.argv.slice(2);
const g = await import(bundle);
const d = JSON.parse(readFileSync(file, 'utf8'));
const F = g.EGM2008_20;
const w = { 'acceleration, relative (bound 1e-10)': [1e-10, 0, -1], 'potential, relative (bound 1e-12)': [1e-12, 0, -1] };
const upd = (k, v, i) => { if (!(v <= w[k][1])) { w[k][1] = v; w[k][2] = i; } };
const all = [];
d.points.forEach((p, i) => {
  const r = { x: p.r[0], y: p.r[1], z: p.r[2] };
  const a = g.fieldAcceleration(F, r, p.degree, p.order);
  const na = Math.hypot(...p.a);
  upd('acceleration, relative (bound 1e-10)', Math.hypot(a.x - p.a[0], a.y - p.a[1], a.z - p.a[2]) / na, i);
  all.push(a.x, a.y, a.z);
  if (p.u !== null) { const u = g.fieldPotential(F, r, p.degree, p.order); upd('potential, relative (bound 1e-12)', Math.abs(u / p.u - 1), i); all.push(u); }
});
let ok = true;
for (const [k, [b, v, i]] of Object.entries(w)) { const pass = v <= b; ok &&= pass; console.log(`${pass ? 'ok ' : 'OUT'} ${k}: worst ${v.toExponential(2)} at point ${i} (${i >= 0 ? d.points[i].kind : ''})`); }
if (dump) writeFileSync(dump, JSON.stringify(all));
console.log(`${d.points.length} points, ${all.length} numbers; ${ok ? 'all inside the bounds' : 'OUT OF BOUND'}`);
process.exit(ok ? 0 : 1);

// The gate's run of the module: its own seeded states (e3-gate-states.json), every level asked, theta 1e-3 and 3e-4,
// and short arcs at level A. Writes everything the module returned.  node gate.mjs mod.mjs > out.json
import fs from 'node:fs';
import path from 'node:path';
const B = await import(path.resolve(process.argv[2]));
const { transitionMatrices, REFERENCE_CONSTANTS, referenceEop, levelForces, bodyOf, orbit, ORBITS, statesOf } = B;
const st = orbit('station'), G = JSON.parse(fs.readFileSync('e3-gate-states.json', 'utf8'));
const v3 = (a) => ({ x: a[0], y: a[1], z: a[2] });
const fly = (o, level, r0, v0, epoch, times, theta) => { const t0 = Date.now();
  const r = transitionMatrices(v3(r0), v3(v0), epoch, { forces: levelForces(o, level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times }, { theta });
  return { dr: r.dr, dv: r.dv, matrices: r.matrices, states: r.states.length, ms: Date.now() - t0 }; };
const out = [];
for (const c of G.cases) {
  for (const level of c.levels) for (const theta of [1e-3, 3e-4]) out.push({ name: c.name, kind: c.kind, level, theta, r0: c.r0, v0: c.v0, times: c.times, ...fly(st, level, c.r0, c.v0, st.epoch.utcJd, c.times, theta) });
  for (const T of [45, 900, 3000, 12000]) out.push({ name: c.name, kind: c.kind, level: 'A', theta: 1e-3, r0: c.r0, v0: c.v0, times: [T], ...fly(st, 'A', c.r0, c.v0, st.epoch.utcJd, [T], 1e-3) });
}
// PF-16's own orbits, levels A to D, the two thetas (the pre-check's free.mjs measure, on the 6 h instants)
for (const o of ORBITS) for (const level of ['A', 'B', 'C', 'D']) { const y = statesOf(o, level)[0], times = Array.from({ length: o.spanDays * 4 }, (_, i) => (i + 1) * 21600);
  for (const theta of [1e-3, 3e-4]) out.push({ name: o.name, kind: 'pf16', level, theta, r0: y.slice(0, 3), v0: y.slice(3), times, ...fly(o, level, y.slice(0, 3), y.slice(3), o.epoch.utcJd, times, theta) }); }
console.log(JSON.stringify(out));

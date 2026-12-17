// Task 1's own reference cases (orekit-transition.json) flown by the module, keeping its states: for the row that holds the pair E-3 + E-5.
import fs from 'node:fs'; import path from 'node:path';
const B = await import(path.resolve(process.argv[2]));
const { transitionMatrices, REFERENCE_CONSTANTS, referenceEop, levelForces, bodyOf, orbit } = B;
const F = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')), v3 = (a) => ({ x: a[0], y: a[1], z: a[2] }), out = [];
for (const c of F.cases) { const o = orbit(c.orbit);
  const r = transitionMatrices(v3(c.r0), v3(c.v0), o.epoch.utcJd, { forces: levelForces(o, c.level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times: c.times }, {});
  out.push({ name: c.orbit, kind: c.orbit, level: c.level, r0: c.r0, v0: c.v0, times: c.times, matrices: r.matrices, states: r.states }); }
console.log(JSON.stringify(out));

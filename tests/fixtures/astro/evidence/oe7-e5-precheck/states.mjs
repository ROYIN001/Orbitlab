// The gate's cases again (theta 1e-3, the levels the reference gave matrices for), keeping the states the module returns.
import fs from 'node:fs'; import path from 'node:path';
const B = await import(path.resolve(process.argv[2]));
const { transitionMatrices, REFERENCE_CONSTANTS, referenceEop, levelForces, bodyOf, orbit } = B;
const st = orbit('station'), G = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')), v3 = (a) => ({ x: a[0], y: a[1], z: a[2] });
const out = [];
for (const c of G.cases) for (const level of c.levels) {
  const r = transitionMatrices(v3(c.r0), v3(c.v0), st.epoch.utcJd, { forces: levelForces(st, level), body: bodyOf(st), constants: REFERENCE_CONSTANTS, eop: referenceEop, times: c.times }, {});
  out.push({ name: c.name, kind: c.kind, level, r0: c.r0, v0: c.v0, times: c.times, matrices: r.matrices, states: r.states });
}
console.log(JSON.stringify(out));

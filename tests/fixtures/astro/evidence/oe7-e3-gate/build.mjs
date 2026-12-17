// Bundles the module under the gate (from the work tree given as MODULE_REPO) with PF-16's cases into ./mod.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const repo = path.resolve(process.env.MODULE_REPO), out = path.resolve('.');
const from = (p) => JSON.stringify(path.join(repo, p));
fs.writeFileSync(path.join(out, 'entry.ts'), `
export { transitionMatrices, phaseDisplacement } from ${from('src/astro/tools/transition')};
export { ORBITS, REFERENCE_CONSTANTS, referenceEop, levelForces, bodyOf, statesOf, orbit } from ${from('tests/fixtures/astro/propagate/pf16-cases')};
`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'entry.ts'), '--format', 'esm', '--file', path.join(out, process.env.OUT ?? 'mod.mjs')], { cwd: repo, stdio: 'inherit' });

// Bundles the base, the propagator and PF-16's cases into $P3_OUT/base.mjs, outside the repository.
// node build.mjs     (from anywhere; P3_OUT set)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
const from = (p) => JSON.stringify(path.join(repo, p));
fs.writeFileSync(path.join(out, 'entry.ts'), `
export { propagateCowellWithCost, DEFAULT_CONSTANTS } from ${from('src/astro/propagate/core')};
export { dop853Step, dop853ErrorNorm, stageStore } from ${from('src/astro/propagate/dop853')};
export { interpolatedEnvironment, exactEnvironment } from ${from('src/astro/propagate/environment')};
export { EGM2008_20 } from ${from('src/astro/base/egm2008-20')};
export { fieldAcceleration } from ${from('src/astro/base/gravity')};
export { EARTH_ROTATION_RATE, matVec, matT } from ${from('src/astro/base/frames')};
export { geodeticFromEcef } from ${from('src/astro/base/geodesy')};
export { ORBITS, REFERENCE_CONSTANTS, referenceEop, levelForces, bodyOf, timesOf, statesOf } from ${from('tests/fixtures/astro/propagate/pf16-cases')};
`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'entry.ts'), '--format', 'esm', '--file', path.join(out, 'base.mjs')], { cwd: repo, stdio: 'inherit' });

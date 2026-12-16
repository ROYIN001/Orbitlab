// Bundles the rate modules, the Cowell core and the app's solver into $OE9_OUT/base.mjs, outside the repository.
// node build.mjs     (from anywhere; OE9_OUT set)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const out = path.resolve(process.env.OE9_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('OE9_OUT must be outside the repository');
const from = (p) => JSON.stringify(path.join(repo, p));
fs.writeFileSync(path.join(out, 'entry.ts'), `
export { propagateCowell, secularRates, temeToGcrfState, gcrfToTemeState } from ${from('src/astro/propagate/core')};
export { j2SecondRates } from ${from('src/astro/propagate/j2-second')};
export { zonalRates } from ${from('src/astro/propagate/zonal-rates')};
export { meanFromOsc, oscFromMean, J2_FIELD } from ${from('src/astro/propagate/short-period')};
export { EGM2008_20 } from ${from('src/astro/base/egm2008-20')};
export { sunSyncInclination } from ${from('src/physics/orbital')};
export { repeatOrbit } from ${from('src/orbit/kepler')};
export { referenceEop } from ${from('tests/fixtures/astro/propagate/pf16-cases')};
`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'entry.ts'), '--format', 'esm', '--file', path.join(out, 'base.mjs')], { cwd: repo, stdio: 'inherit' });

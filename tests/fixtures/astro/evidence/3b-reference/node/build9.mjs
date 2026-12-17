// Bundles what the OE-9 cases need into $P3_OUT/base9.mjs, outside the repository: the Cowell core with its two
// TEME turns, the conversion between mean and osculating elements, the three rate models and PF-16's Earth orientation.
// node node/build9.mjs     (from anywhere; P3_OUT set; `npm ci` done)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../..');
const out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
const from = (p) => JSON.stringify(path.join(repo, p));
fs.writeFileSync(path.join(out, 'entry9.ts'), `
export { propagateCowell, secularRates, temeToGcrfState, gcrfToTemeState } from ${from('src/astro/propagate/core')};
export { j2SecondRates } from ${from('src/astro/propagate/j2-second')};
export { zonalRates } from ${from('src/astro/propagate/zonal-rates')};
export { meanFromOsc, oscFromMean, J2_FIELD } from ${from('src/astro/propagate/short-period')};
export { EGM2008_20 } from ${from('src/astro/base/egm2008-20')};
export { referenceEop } from ${from('tests/fixtures/astro/propagate/pf16-cases')};
`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'entry9.ts'), '--format', 'esm', '--file', path.join(out, 'base9.mjs')], { cwd: repo, stdio: 'inherit' });

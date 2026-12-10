// Bundles the two base functions the measuring device calls into $P3_OUT/base.mjs (outside the repository), as the
// repository's own p3-precheck/node/build.mjs does.   P3_REPO, P3_OUT set.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const repo = path.resolve(process.env.P3_REPO), out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
const from = (p) => JSON.stringify(path.join(repo, p));
fs.writeFileSync(path.join(out, 'entry.ts'), `
export { keplerUniversal } from ${from('src/astro/base/kepler')};
export { rswBasis } from ${from('src/astro/base/frames')};
`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'entry.ts'), '--format', 'esm', '--file', path.join(out, 'base.mjs')], { cwd: repo, stdio: 'inherit' });
console.log('bundle written:', fs.statSync(path.join(out, 'base.mjs')).size, 'bytes');

// Bundles the base's time, frames and geodesy modules into $P3_OUT/base.mjs (outside the repository) with the
// repository's rolldown. node build.mjs     (P3_REPO and P3_OUT set)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const repo = path.resolve(process.env.P3_REPO);
const out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
const from = (p) => JSON.stringify(path.join(repo, p));
fs.writeFileSync(path.join(out, 'entry.ts'), `
export * from ${from('src/astro/base/time')};
export * from ${from('src/astro/base/frames')};
export * from ${from('src/astro/base/geodesy')};
`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'entry.ts'), '--format', 'esm', '--file', path.join(out, 'base.mjs')], { cwd: out, stdio: ['ignore', 'ignore', 'inherit'] });
console.log('bundled time, frames, geodesy into base.mjs:', fs.statSync(path.join(out, 'base.mjs')).size, 'bytes');

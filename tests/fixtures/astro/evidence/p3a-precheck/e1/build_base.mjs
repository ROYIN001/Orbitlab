// Bundles the base's keplerUniversal into $P3_OUT/kepler-base.mjs (outside the repository).
// P3_REPO=<repository> P3_OUT=<folder> node build_base.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const repo = path.resolve(process.env.P3_REPO);
const out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
fs.writeFileSync(path.join(out, 'entry-kepler.ts'),
  `export { keplerUniversal } from ${JSON.stringify(path.join(repo, 'src/astro/base/kepler'))};\n`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'),
  [path.join(out, 'entry-kepler.ts'), '--format', 'esm', '--file', path.join(out, 'kepler-base.mjs')], { cwd: out, stdio: 'inherit' });
console.log('wrote kepler-base.mjs', fs.statSync(path.join(out, 'kepler-base.mjs')).size, 'bytes');

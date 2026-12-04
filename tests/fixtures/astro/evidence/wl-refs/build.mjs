// node build.mjs <out-folder> : bundles entry.ts.txt (and forces-wrap.ts.txt) with the repository's rolldown
// into <out-folder>/app.mjs. Evidence of the W-L draft plan (docs/development/plan/S20-WL.md section 4;
// docs/development/reports/W-L-measure-refs.md); no test reads it. The .ts.txt files are written out as .ts,
// with @ROOT@ filled in, into <out-folder> (never into the repository), and bundled from there. One change to
// the app: every import of src/physics/sim/forces.ts is redirected to forces-wrap.ts, a recorder around the
// same function that returns the same accelerations. Nothing built here is committed.
//
// With a second argument, node build.mjs <out-folder> <parked-tree>: also bundles the parked re-baseline
// branch's src/physics/nozzle.ts and src/data/nozzles.ts (commit 5d942b45 of
// claude/charming-archimedes-01p1h5-wip-rebaseline-snapshot) from <parked-tree>, a throwaway folder outside the
// repository that holds, at their repository paths, the files the bundle reaches, written with
// `git show 5d942b45:<path> > <parked-tree>/<path>`: those two and src/physics/constants.ts (P0); the type-only
// imports (src/types.ts, src/physics/rigid/vehicle-data.ts) are erased and need not be there (run_all.sh lists
// what the run of 2026-12-01 held). Output: <out-folder>/parked-nozzle.mjs.
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../../../../..');
const out = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('usage: node build.mjs <out-folder> [<parked-tree>]');
mkdirSync(out, { recursive: true });
const { rolldown } = await import(pathToFileURL(resolve(ROOT, 'node_modules/rolldown/dist/index.mjs')).href);
const fill = (from, to, root = ROOT) => writeFileSync(to, readFileSync(resolve(here, from), 'utf8').replaceAll('@ROOT@', root));
fill('entry.ts.txt', resolve(out, 'entry.ts'));
fill('forces-wrap.ts.txt', resolve(out, 'forces-wrap.ts'));
const FORCES = resolve(ROOT, 'src/physics/sim/forces');
const WRAP = resolve(out, 'forces-wrap.ts');
const redirect = {
  name: 'wl-forces-recorder',
  resolveId(source, importer) {
    if (!importer || importer === WRAP) return null;
    const abs = source.startsWith('.') ? resolve(dirname(importer), source) : source;
    return abs.replace(/\.ts$/, '') === FORCES ? WRAP : null;
  },
};
const b = await rolldown({ input: resolve(out, 'entry.ts'), plugins: [redirect], platform: 'node', logLevel: 'warn' });
await b.write({ file: resolve(out, 'app.mjs'), format: 'esm', codeSplitting: false });
await b.close();
console.log('built', resolve(out, 'app.mjs'));
if (process.argv[3]) {
  const tree = resolve(process.argv[3]);
  writeFileSync(resolve(out, 'parked-entry.ts'),
    `export { engineThrustAt, nozzleModel, separationPressure } from '${tree}/src/physics/nozzle';\n` +
    `export { NOZZLES, NOZZLE_GAMMA } from '${tree}/src/data/nozzles';\n`);
  const p = await rolldown({ input: resolve(out, 'parked-entry.ts'), platform: 'node', logLevel: 'warn' });
  await p.write({ file: resolve(out, 'parked-nozzle.mjs'), format: 'esm', codeSplitting: false });
  await p.close();
  console.log('built', resolve(out, 'parked-nozzle.mjs'));
}

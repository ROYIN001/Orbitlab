// node build_engines.mjs <tree> <parked> <parked-faa> <build-folder>
// Writes engines_B.ts.txt out as <build-folder>/engines_B.ts with the three folders filled in and bundles it with the
// tree's rolldown into <build-folder>/engines_B.mjs. <parked>: src/physics/nozzle.ts, src/data/nozzles.ts and
// src/physics/constants.ts written by `git show 5d942b45:<path>`; <parked-faa>: the same with parked-faa.diff applied.
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = dirname(fileURLToPath(import.meta.url));
const [TREE, PARKED, FAA, OUT] = process.argv.slice(2, 6).map((p) => resolve(p));
mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'engines_B.ts'), readFileSync(resolve(here, 'engines_B.ts.txt'), 'utf8')
  .replaceAll('@TREE@', TREE).replaceAll('@PARKEDFAA@', FAA).replaceAll('@PARKED@', PARKED));
const { rolldown } = await import(pathToFileURL(resolve(TREE, 'node_modules/rolldown/dist/index.mjs')).href);
const b = await rolldown({ input: resolve(OUT, 'engines_B.ts'), platform: 'node', logLevel: 'warn' });
await b.write({ file: resolve(OUT, 'engines_B.mjs'), format: 'esm', codeSplitting: false });
await b.close();
console.log('built', resolve(OUT, 'engines_B.mjs'));

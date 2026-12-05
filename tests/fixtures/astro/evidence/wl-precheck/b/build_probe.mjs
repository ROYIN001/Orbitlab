// node build_probe.mjs <tree> <build-folder>
// Writes probe_B.ts.txt out as <build-folder>/probe_B.ts with @TREE@ = <tree> (a detached worktree of c27b3754) and
// bundles it with the tree's rolldown into <build-folder>/probe_B.mjs. Nothing is written into the tree.
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = dirname(fileURLToPath(import.meta.url));
const TREE = resolve(process.argv[2]);
const OUT = resolve(process.argv[3]);
mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'probe_B.ts'), readFileSync(resolve(here, 'probe_B.ts.txt'), 'utf8').replaceAll('@TREE@', TREE));
const { rolldown } = await import(pathToFileURL(resolve(TREE, 'node_modules/rolldown/dist/index.mjs')).href);
const b = await rolldown({ input: resolve(OUT, 'probe_B.ts'), platform: 'node', logLevel: 'warn' });
await b.write({ file: resolve(OUT, 'probe_B.mjs'), format: 'esm', codeSplitting: false });
await b.close();
console.log('built', resolve(OUT, 'probe_B.mjs'));

// node build.mjs : bundles entry.ts twice with the repository's rolldown. Evidence of W-O's draft plan
// (docs/development/plan/S20-WO.md section 2d; docs/development/reports/W-O-lifetimes.md); no test reads it.
// The entry and the variant copies are kept as entry.ts.txt and variant/*.ts.txt, so that the project's
// typecheck does not read them, with @ROOT@ where the repository's root goes. This script writes them out as
// .ts with the root filled in, then bundles. Delete the written .ts files, the two bundles, parts/ and
// results.json afterwards; they are not committed.
//   bundle-today.mjs   : the repository's files as they are;
//   bundle-variant.mjs : the same, with src/physics/propagator/{propagate,forces,density}.ts replaced by
//                        ./variant/{propagate,forces,density}.ts for every importer (callers included).
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../../../../..');
const { rolldown } = await import(pathToFileURL(resolve(ROOT, 'node_modules/rolldown/dist/index.mjs')).href);
const fill = (from, to) => writeFileSync(to, readFileSync(from, 'utf8').replaceAll('@ROOT@', ROOT));
fill(resolve(here, 'entry.ts.txt'), resolve(here, 'entry.ts'));
for (const f of readdirSync(resolve(here, 'variant')).filter((f) => f.endsWith('.ts.txt'))) fill(resolve(here, 'variant', f), resolve(here, 'variant', f.slice(0, -4)));
const P = resolve(ROOT, 'src/physics/propagator') + '/';
const swap = { [P + 'propagate']: 'propagate', [P + 'forces']: 'forces', [P + 'density']: 'density' };
const redirect = {
  name: 'wo-mean-variant',
  resolveId(source, importer) {
    if (!importer) return null;
    const abs = source.startsWith('.') ? resolve(dirname(importer), source) : source;
    const key = abs.replace(/\.ts$/, '');
    if (key in swap && !importer.startsWith(resolve(here, 'variant'))) return resolve(here, 'variant', swap[key] + '.ts');
    if (key in swap && importer.startsWith(resolve(here, 'variant'))) return null;
    return null;
  },
};
for (const [name, plugins] of [['today', []], ['variant', [redirect]]]) {
  const b = await rolldown({ input: resolve(here, 'entry.ts'), plugins, platform: 'node', logLevel: 'warn' });
  await b.write({ file: resolve(here, `bundle-${name}.mjs`), format: 'esm', codeSplitting: false });
  await b.close();
  console.log('built', name);
}

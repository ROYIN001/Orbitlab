// W-L measurement 4m: instrument the two PF-04 fallbacks in a scratch tree (never the repository's src/).
//   node pf04-instrument.mjs <scratch-tree>
// Each site then calls globalThis.__pf04?.(site, solved) once per solve, where `solved` is false exactly when the
// app flies the first guess: src/physics/sim/rendezvous.ts (the station transfer, `shot ? shot.dv : guess`) and
// src/physics/rendezvous/plan.ts (the planner, `apsisImpulse(…) ?? guess`). Nothing else changes: with no hook
// installed the flight is the same. It also copies pf04-setup.ts.txt and vitest.pf04.config.ts.txt into the tree.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tree = process.argv[2];
if (!tree) throw new Error('usage: node pf04-instrument.mjs <tree>');
const here = dirname(fileURLToPath(import.meta.url));
function edit(rel, from, to) {
  const p = join(tree, rel), s = readFileSync(p, 'utf8');
  const n = s.split(from).length - 1;
  if (n !== 1) throw new Error(`${rel}: expected one match, found ${n}`);
  writeFileSync(p, s.replace(from, to));
  console.log(`edited ${rel}`);
}
const HOOK = '(globalThis as { __pf04?: (site: string, solved: boolean) => void }).__pf04?.';
edit('src/physics/sim/rendezvous.ts', '        dv = shot ? shot.dv : guess;',
  `        ${HOOK}('transfer', !!shot);\n        dv = shot ? shot.dv : guess;`);
edit('src/physics/rendezvous/plan.ts', '      const dv = apsisImpulse(s, tArrive - tb, rAim, guess) ?? guess;',
  `      const solvedDv = apsisImpulse(s, tArrive - tb, rAim, guess);\n      ${HOOK}('plan', solvedDv !== null);\n      const dv = solvedDv ?? guess;`);
copyFileSync(join(here, 'pf04-setup.ts.txt'), join(tree, 'tests/wl-pf04-setup.ts'));
copyFileSync(join(here, 'vitest.pf04.config.ts.txt'), join(tree, 'vitest.pf04.config.ts'));

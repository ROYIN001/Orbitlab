// Runs everything in order, one process at a time, and writes rows/<row>.txt (the printed lines), checks.json,
// rows/*.json, results.json and tables.txt. About two minutes on one machine.
//   (once) copy ../wo-integrator/base-entry.ts.txt to base-entry.ts in this folder, then from the repository root:
//   node_modules/.bin/rolldown <this folder>/base-entry.ts --format esm --file <this folder>/base-bundle.mjs
//   node run_all.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const node = process.execPath;
const sh = (args) => execFileSync(node, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
mkdirSync('rows', { recursive: true });
sh(['checks.mjs']);
for (const [o, l] of [['sun-synchronous', 'E'], ['gps', 'E'], ['geostationary', 'E'], ['molniya', 'E'], ['station', 'E'], ['transfer', 'E'], ['station', 'G'], ['transfer', 'G']]) {
  writeFileSync(`rows/${o}-${l}.txt`, sh(['run.mjs', o, l]));
  console.log('done', o, l);
}
console.log(sh(['tables.mjs']));

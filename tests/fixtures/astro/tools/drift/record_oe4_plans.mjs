// OE-9 step 2's reference, row R10 (docs/development/plan/S20-3B-OE9.md, section 9): one hash a plan for the 99 default
// plans of tests/oe4-defaults.test.ts, recorded on main before the step's change, so that the ten that move can be named.
//
//   node record_oe4_plans.mjs <out.json>     (P3_OUT set, outside the repository; `npm ci` done; run on main's code)
//
// The loop and the hash are tests/oe4-defaults.test.ts's, copied: presets at JD 2461309.5, each engineer kind's default
// settings, the rendezvous moved to its porkchop's minimum (J2 off), makePlan with J2 off, the O03 budget of each plan.
// Each number is hashed as its 64 bits. Recorded besides, for the row's 1e-15: every number of the geostationary
// rendezvous plan, as those bits. The app's modules are bundled afresh on each call into $P3_OUT (rolldown).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
const bundle = path.join(out, 'oe4-plans-app.mjs');
{
  const from = (p) => JSON.stringify(path.join(repo, p));
  fs.writeFileSync(path.join(out, 'oe4-plans-entry.ts'), `
export { presetOrbit, PLAYGROUND_PRESET_IDS } from ${from('src/orbit/presets')};
export { porkchop, isPlan } from ${from('src/orbit/maneuvers')};
export { makePlan, defaultSettings, ENGINEER_KINDS, porkchopAxes, porkchopMinimum, rendezvousTarget } from ${from('src/orbit/maneuver-setup')};
export { budgetFor } from ${from('src/orbit/budget')};
`);
  execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'oe4-plans-entry.ts'), '--format', 'esm', '--file', bundle], { cwd: repo, stdio: 'ignore' });
}
const B = await import(bundle);
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo }).toString().trim();

const view = new DataView(new ArrayBuffer(8));
const bits = (_, x) => {
  if (typeof x !== 'number') return x;
  view.setFloat64(0, x);
  return '#' + view.getBigUint64(0).toString(16).padStart(16, '0');
};
const sha = (value) => createHash('sha256').update(JSON.stringify(value, bits)).digest('hex');

const plans = [], grids = [];
let geo = null;
for (const id of B.PLAYGROUND_PRESET_IDS) {
  const start = B.presetOrbit(id, 2461309.5);
  for (const name of B.ENGINEER_KINDS) {
    let s = B.defaultSettings(name, start);
    if (name === 'rendezvous') {
      const target = B.rendezvousTarget(s, start), { deps, tofs } = B.porkchopAxes(start, target);
      const grid = B.porkchop(start, target, deps, tofs, false), best = B.porkchopMinimum(grid);
      grids.push([id, sha(grid), best]);
      if (best) s = { ...s, dep: deps[best.i], tof: tofs[best.j] };
    }
    const p = B.makePlan(s, start, 0, false);
    const budget = B.isPlan(p) ? sha(B.budgetFor(p, { mass: 1000, isp: 320, propellant: 650, thrust: 500 })) : p.error;
    plans.push([name, id, sha(p), budget]);
    if (name === 'rendezvous' && id === 'geo') geo = JSON.parse(JSON.stringify(p, bits));
  }
}
const fixture = {
  meta: {
    what: 'R10 of S20-3B-OE9 section 9: the 99 default plans of tests/oe4-defaults.test.ts, one hash a plan, recorded on main (record_oe4_plans.mjs)',
    recordedAt: head,
    rows: '[kind, preset, sha256 of the plan, sha256 of its O03 budget or the plan\'s error]; grids [preset, sha256 of the J2-off porkchop, its minimum]',
    plansHash: sha(plans), gridsHash: sha(grids),
  },
  plans, grids, geoRendezvous: geo,
};
fs.writeFileSync(process.argv[2], JSON.stringify(fixture) + '\n');
console.log(`${plans.length} plans, ${grids.length} grids, plans ${fixture.meta.plansHash.slice(0, 8)}, grids ${fixture.meta.gridsHash.slice(0, 8)}`);

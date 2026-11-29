// Item 4: a 30-day `station` run at level D, timed (one warm-up, then five runs; median and extremes), for
// today's app as it is and for given candidates. A year is extrapolated (x 365.25 / 30), not run.
//   node longrun.mjs <out.json> <candidate>...   candidate: app | dop853:<tol>[:interp] | ms<k>:<h>[:interp] | gl10:<h>[:interp]
// The Earth-orientation values of orekit-ties.json cover 72 hours; past them eopAt() of the gate script
// extrapolates linearly from its last two rows. That changes the numbers the run computes, not their cost.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, makeModel, makeInterpolatedEnv, runDop853, runGL, runMultistep } from './lib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const app = await import(pathToFileURL(join(HERE, 'app-bundle.mjs')).href);
const [outPath, ...cands] = process.argv.slice(2);
const DAYS = 30;
const traj0 = load('orekit-station.json');
const traj = { ...traj0, spanDays: DAYS };
const y0 = traj0.levels.D.states[0];
const jd0 = traj0.epoch.utcJd.a + traj0.epoch.utcJd.b;

function timeIt(fn, runs = 5) {
  const first = fn();
  const ms = [];
  for (let i = 0; i < runs; i++) { const t0 = process.hrtime.bigint(); fn(); ms.push(Number(process.hrtime.bigint() - t0) / 1e6); }
  ms.sort((p, q) => p - q);
  return { first, medianMs: ms[Math.floor(ms.length / 2)], minMs: ms[0], maxMs: ms[ms.length - 1], all: ms };
}
const rows = [];
for (const c of cands) {
  const [name, p, envMode] = c.split(':');
  let res;
  if (name === 'app') {
    // today's app: propagate(), Cowell, default tolerance 1e-10, j2 + j3j4 + sun + moon, 600 samples (default)
    const o = { method: 'cowell', duration: DAYS * 86400, forces: { j2: true, j3j4: true, sun: true, moon: true, srp: false, drag: false, activity: null },
      spacecraft: { mass: 1000, area: 10, cd: 2.2, cr: 1.5 } };
    res = timeIt(() => app.propagate(y0.slice(0, 3), y0.slice(3), jd0, o));
    rows.push({ candidate: 'today\'s app propagate(), tolerance 1e-10', steps: res.first.steps, evaluations: null, ...pick(res) });
  } else {
    const mk = () => makeModel(traj, 'D', envMode === 'interp' ? { envAt: makeInterpolatedEnv(traj.epoch.utcJd, DAYS * 86400) } : {});
    let fn;
    if (name === 'dop853') fn = () => runDop853(mk(), Number(p), true);
    else if (name.startsWith('ms')) fn = () => runMultistep(mk(), Number(p), Number(name.slice(2)));
    else if (name === 'gl10') fn = () => runGL(mk(), Number(p));
    res = timeIt(fn);
    rows.push({ candidate: c, cost: res.first.cost, ...pick(res) });
  }
  const r = rows.at(-1);
  console.log(`${r.candidate.padEnd(44)} 30 d: ${(r.medianMs / 1000).toFixed(2)} s (${(r.minMs / 1000).toFixed(2)} to ${(r.maxMs / 1000).toFixed(2)}); 1 year extrapolated ${(r.medianMs / 1000 * 365.25 / DAYS).toFixed(0)} s`);
}
function pick(r) { return { medianMs: r.medianMs, minMs: r.minMs, maxMs: r.maxMs, allMs: r.all, yearExtrapolatedS: (r.medianMs / 1000) * 365.25 / DAYS }; }
writeFileSync(outPath, JSON.stringify({ orbit: 'station', level: 'D', days: DAYS, node: process.version, rows }, null, 1) + '\n');

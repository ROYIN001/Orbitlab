// Item 3: the cost of one right-hand-side evaluation, by part, and of today's app acceleration().
//   node evalcost.mjs [out.json]
// Each figure: batches of N calls over states and times spread through the span (so no call repeats the last),
// one warm-up batch, then 9 batches; the median time per call, with the smallest and largest batch.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { base, load, environment, acceleration, eopAt, makeInterpolatedEnv } from './lib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const app = await import(pathToFileURL(join(HERE, 'app-bundle.mjs')).href);
const { fieldAcceleration, EGM2008_20, framesAt, matT, utcToTt, sunState, moonState } = base;

const traj = load('orekit-station.json');
const states = traj.levels.D.states;   // 25 hourly states
const N = 4000;
const ts = Array.from({ length: N }, (_, i) => (i * 86400) / N + 0.123);
const rs = Array.from({ length: N }, (_, i) => { const s = states[i % states.length]; return { x: s[0] + i, y: s[1] - i, z: s[2] + 0.5 * i }; });
const vs = Array.from({ length: N }, (_, i) => { const s = states[i % states.length]; return { x: s[3], y: s[4], z: s[5] }; });
const ep = traj.epoch.utcJd;
const envs = ts.map((t) => environment(ep, t, 'base', 'base'));
const interp = makeInterpolatedEnv(ep, 86400);
const jd0 = ep.a + ep.b;
const sc = { mass: 1000, area: 10, cd: 2.2, cr: 1.5 };
const appF = (sw) => ({ j2: false, j3j4: false, sun: false, moon: false, srp: false, drag: false, activity: null, ...sw });

let sink = 0;
function bench(name, fn) {
  const per = [];
  for (let b = 0; b < 10; b++) {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < N; i++) { const r = fn(i); sink += r && (r.x ?? r[0] ?? r.M?.[0] ?? 0); }
    const dt = Number(process.hrtime.bigint() - t0) / N / 1000;   // microseconds per call
    if (b > 0) per.push(dt);
  }
  per.sort((p, q) => p - q);
  return { name, medianUs: per[Math.floor(per.length / 2)], minUs: per[0], maxUs: per[per.length - 1] };
}
const utcAt = (t) => ({ a: ep.a, b: ep.b + t / 86400 });
const rows = [
  bench('environment(): frames + time + Sun + Moon (whole)', (i) => environment(ep, ts[i], 'base', 'base')),
  bench('  framesAt (IAU 2000B chain) with eopAt', (i) => framesAt(utcAt(ts[i]), eopAt(ts[i])).gcrfToItrf),
  bench('  utcToTt', (i) => utcToTt(utcAt(ts[i]))),
  bench('  sunState (plan94 + moon98 inside)', (i) => sunState(utcToTt(utcAt(ts[i]))).r),
  bench('  moonState (moon98)', (i) => moonState(utcToTt(utcAt(ts[i]))).r),
  bench('environment interpolated from hourly nodes (item 3 variant)', (i) => interp(ts[i])),
  bench('fieldAcceleration 20 x 20', (i) => fieldAcceleration(EGM2008_20, rs[i], 20, 20)),
  bench('fieldAcceleration 2 x 0 (J2)', (i) => fieldAcceleration(EGM2008_20, rs[i], 2, 0)),
  bench('acceleration() level A (env not read)', (i) => acceleration('A', rs[i], vs[i], null, null)),
  bench('acceleration() level B, env given', (i) => acceleration('B', rs[i], vs[i], envs[i], null)),
  bench('acceleration() level C, env given', (i) => acceleration('C', rs[i], vs[i], envs[i], null)),
  bench('acceleration() level D, env given', (i) => acceleration('D', rs[i], vs[i], envs[i], null)),
  bench('whole evaluation level B (environment + acceleration)', (i) => acceleration('B', rs[i], vs[i], environment(ep, ts[i], 'base', 'base'), null)),
  bench('whole evaluation level C (environment + acceleration)', (i) => acceleration('C', rs[i], vs[i], environment(ep, ts[i], 'base', 'base'), null)),
  bench('whole evaluation level D (environment + acceleration)', (i) => acceleration('D', rs[i], vs[i], environment(ep, ts[i], 'base', 'base'), null)),
  bench('whole evaluation level D, interpolated environment', (i) => acceleration('D', rs[i], vs[i], interp(ts[i]), null)),
  bench("app acceleration(), j2+j3j4+sun+moon", (i) => app.acceleration([rs[i].x, rs[i].y, rs[i].z], [vs[i].x, vs[i].y, vs[i].z], jd0 + ts[i] / 86400, appF({ j2: true, j3j4: true, sun: true, moon: true }), sc)),
  bench("app acceleration(), j2 only", (i) => app.acceleration([rs[i].x, rs[i].y, rs[i].z], [vs[i].x, vs[i].y, vs[i].z], jd0 + ts[i] / 86400, appF({ j2: true }), sc)),
];
for (const r of rows) console.log(`${r.name.padEnd(62)} ${r.medianUs.toFixed(3).padStart(8)} us  (batches ${r.minUs.toFixed(3)} to ${r.maxUs.toFixed(3)})`);
if (sink === 42) console.log('');
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ node: process.version, callsPerBatch: N, batches: 9, rows }, null, 1) + '\n');

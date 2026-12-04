// Writes task8.json beside itself: the reference side of PA-P Task 8's Z11 (docs/development/reports/PA-P-propagator.md,
// "Task 8: the last pins and the held-out lifetimes"), drag's turning of the eccentricity vector and drag's direct node
// rate, by differences [with drag − without drag]. The app's Cowell core alone, and an estimate of the two rates written
// here (Gauss's equations on the core's own track, with the core's density); no mean method, no module under test.
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_task8.mjs
// It bundles the core with the repository's rolldown and runs its jobs in up to four child processes (`--job=<n>`).
// A few minutes. Nothing is random.
//
// Each orbit: from the Kepler state of its elements (TEME of JD 2460389.5 + 0.5; node 0, mean anomaly 0), 100 kg,
// C_D 2.2, NRLMSISE-00 at ECSS moderate activity, the field's zonals alone (20×0, which is what the mean method carries:
// the reviewer's finding 2 on Z9), with drag and without, `stop: 'reentry'`. The osculating elements (TEME of each
// instant) are averaged over 96 instants of one revolution of the track, the window and the eight starts of
// make_window.mjs: the first window from 0, and last windows ending at each of the candidate span ends; one revolution of
// the track is the mean anomalistic period (perigee passages) for e ≥ 0.05, else the mean draconitic period (ascending
// nodes), over the four revolutions after the start or before the span's end.
//
// The estimate (drag runs only): once a day, over 96 instants of one revolution of the core's drag track, the drag
// acceleration from the core's own density (`airDensity`, TEME position) in air turning with the Earth about z, and from
// it, by Gauss's equations, the rate of the inclination, drag's direct rate of the node dΩ/dt = r sin u N / (h sin i),
// and the rate of the eccentricity vector (μ ė = a × h + v × (r × a)) split along the vector's own direction and across
// it in the plane at each instant (`eAlong`, `eTurn`), and the same rate's components along the node line and across it
// in the plane (`eX`, `eY`, the axes of e cos ω and e sin ω), averaged over the revolution; and the averaged elements of
// that revolution. On a near-circle the osculating vector's direction swings within a revolution, so the split is made
// in the analysis from (`eX`, `eY`) against the revolution-averaged vector's direction.
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../../../..');
const SELF = fileURLToPath(import.meta.url);
const jobArg = process.argv.find((a) => a.startsWith('--job='));
const bundleArg = process.argv.find((a) => a.startsWith('--bundle='));
const DEG = Math.PI / 180, R = 6378137;
const EPOCH = { a: 2460389.5, b: 0.5 };
const N = 96, STARTS = 8;

const ORBITS = [
  // (a) the turning: near-circles, and one eccentric orbit
  { id: 'c550-i51.6-A20', hp: 550e3, e: 0, i: 51.6, w: 0, area: 20, ends: [10, 20, 30, 45, 60, 80] },
  { id: 'c400-i98-A1', hp: 400e3, e: 0, i: 98, w: 0, area: 1, ends: [20, 30, 45, 60, 90, 120] },
  { id: 'c450-i63.4-A4', hp: 450e3, e: 0, i: 63.4, w: 0, area: 4, ends: [10, 20, 30, 45, 60, 90] },
  { id: 'e0.05-hp250-i28.5-w0-A1', hp: 250e3, e: 0.05, i: 28.5, w: 0, area: 1, ends: [5, 10, 20, 30, 45, 60] },
  // (b) drag's direct node rate: polar, perigee where sin u cos u is largest
  { id: 'polar-e0.05-hp300-w45-A2', hp: 300e3, e: 0.05, i: 90, w: 45, area: 2, ends: [5, 10, 20, 30, 45, 60] },
  { id: 'polar-e0.1-hp300-w45-A4', hp: 300e3, e: 0.1, i: 90, w: 45, area: 4, ends: [5, 10, 20, 30, 45, 60] },
  { id: 'polar-e0.02-hp250-w45-A1', hp: 250e3, e: 0.02, i: 90, w: 45, area: 1, ends: [5, 10, 20, 30, 45, 60] },
];
const JOBS = ORBITS.flatMap((o) => [true, false].map((drag) => ({ ...o, drag })));

if (!jobArg) {
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src'], { cwd: ROOT, encoding: 'utf8' }).trim();
  if (dirty) throw new Error(`src has uncommitted changes; the fixture must come from a commit:\n${dirty}`);
  const scratch = mkdtempSync(join(tmpdir(), 'make-task8-'));
  const entry = join(scratch, 'entry.ts');
  const at = (p) => JSON.stringify(resolve(ROOT, p));
  writeFileSync(entry, [
    `export { elementsOf, stateAt } from ${at('src/astro/propagate/front.ts')};`,
    `export { propagateCowell, gcrfToTemeState, temeToGcrfState } from ${at('src/astro/propagate/core.ts')};`,
    `export { zeroEop, airDensity } from ${at('src/astro/propagate/density.ts')};`,
    `export { ECSS_LEVELS, indicesAt } from ${at('src/astro/propagate/activity.ts')};`,
    `export { EGM2008_20 } from ${at('src/astro/base/egm2008-20.ts')};`,
  ].join('\n'));
  const { rolldown } = await import(pathToFileURL(resolve(ROOT, 'node_modules/rolldown/dist/index.mjs')).href);
  const bundle = await rolldown({ input: entry, platform: 'node', logLevel: 'warn' });
  const out = join(scratch, 'bundle.mjs');
  await bundle.write({ file: out, format: 'esm', codeSplitting: false });
  await bundle.close();
  const t0 = performance.now();
  const results = new Array(JOBS.length);
  let next = 0;
  const runOne = () => new Promise((done, fail) => {
    const k = next++;
    if (k >= JOBS.length) { done(); return; }
    const child = spawn(process.execPath, [SELF, `--job=${k}`, `--bundle=${out}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.on('close', (code) => {
      if (code !== 0) { fail(new Error(`job ${k} failed`)); return; }
      results[k] = JSON.parse(text.trim().split('\n').pop());
      console.log(`job ${k} ${JOBS[k].id} ${JOBS[k].drag ? 'drag' : 'no drag'}: lifetime ${results[k].lifetime === null ? 'up' : (results[k].lifetime / 86400).toFixed(2) + ' d'} (${results[k].seconds} s)`);
      runOne().then(done, fail);
    });
  });
  await Promise.all([runOne(), runOne(), runOne(), runOne()]);
  rmSync(scratch, { recursive: true, force: true });
  writeFileSync(resolve(here, 'task8.json'), JSON.stringify({
    about: 'The reference side of PA-P Task 8\'s Z11 (docs/development/reports/PA-P-propagator.md, "Task 8: the last pins and the held-out lifetimes"), written by make_task8.mjs beside this file at commit `base` with the Cowell core alone (field 20×0, NRLMSISE-00 at ECSS moderate, 100 kg, C_D 2.2), with drag and without. Per run: `r0`, `v0` (TEME of `epoch`), `W.first` and `W.ends[d]` the windows (s) of one revolution of the track, `averages.first[k]` and `averages.ends[d][k]` the osculating a, e cos ω, e sin ω, i, node (relative to the window\'s first instant) over 96 instants of the first window (from 0) and of the last window ending at d days, both moved forward k W / 8; drag runs: `estimate`, once a day, the revolution-averaged rates by Gauss\'s equations from the core\'s density (s⁻¹: di, nodeDirect, eAlong, eTurn, eX, eY) and elements.',
    base, epoch: EPOCH, jobs: JOBS.map((j, k) => ({ ...j, ...results[k] })),
  }) + '\n');
  console.log(`wrote task8.json, base ${base}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const app = await import(pathToFileURL(bundleArg.slice('--bundle='.length)).href);
  const job = JOBS[Number(jobArg.slice('--job='.length))];
  const GM = app.EGM2008_20.gm, WE = 7.292115e-5;
  const t0 = performance.now();
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const elements = { a: (R + job.hp) / (1 - job.e), e: job.e, i: job.i * DEG, raan: 0, argp: job.w * DEG, M: 0 };
  const { r: r0, v: v0 } = app.stateAt(elements, 0);
  const T0 = 2 * Math.PI * Math.sqrt(elements.a ** 3 / GM);
  const definition = job.e >= 0.05 ? 'anomalistic' : 'draconitic';
  const g = (s) => definition === 'anomalistic' ? s[0] * s[3] + s[1] * s[4] + s[2] * s[5] : s[2];
  const start = app.temeToGcrfState({ r: { x: r0[0], y: r0[1], z: r0[2] }, v: { x: v0[0], y: v0[1], z: v0[2] } }, EPOCH, app.zeroEop);
  const END = Math.max(...job.ends) * 86400;
  const run = (times, onState) => app.propagateCowell(start.r, start.v, EPOCH, {
    forces: { field: { degree: 20, order: 0 }, sun: false, moon: false, radiation: false, drag: job.drag ? { model: 'msis', activity: app.ECSS_LEVELS.moderate } : null },
    body: { mass: 100, srpArea: job.area, cr: 1.3, dragArea: job.area, cd: 2.2 }, eop: app.zeroEop, times, stop: 'reentry', recordShadow: false,
    onState: (k, s) => {
      const d = app.gcrfToTemeState(s, { a: EPOCH.a, b: EPOCH.b + times[k] / 86400 }, app.zeroEop);
      onState(times[k], [d.r.x, d.r.y, d.r.z, d.v.x, d.v.y, d.v.z]);
      return undefined;
    },
  });

  // pass 1: passages near the start and before each span end
  const regions = [[0, 4.2 * T0], ...job.ends.map((d) => [d * 86400 - 4.6 * T0, d * 86400])];
  const times1 = [];
  for (const [p, q] of regions) for (let t = Math.max(0, p); t <= q + 1e-9; t += 5) times1.push(t);
  times1.sort((x, y) => x - y);
  const crossings = [];
  let prev = null;
  const res1 = run(times1, (t, s) => {
    if (prev && t - prev.t < 5.5) { const ga = g(prev.s), gb = g(s); if (ga < 0 && gb >= 0) crossings.push(prev.t + (t - prev.t) * (-ga / (gb - ga))); }
    prev = { t, s };
  });
  const lifetime = res1.lifetime ?? null;
  const meanInterval = (list) => (list[list.length - 1] - list[0]) / (list.length - 1);
  const W = { definition, first: meanInterval(crossings.filter((t) => t <= 4.2 * T0).slice(0, 5)), ends: {} };
  const ends = job.ends.filter((d) => lifetime === null || d * 86400 + T0 < lifetime);
  for (const d of ends) W.ends[d] = meanInterval(crossings.filter((t) => t >= d * 86400 - 4.6 * T0 && t <= d * 86400).slice(-5));

  // pass 2: the window averages, and (drag) the daily estimate
  const plan = [];
  for (let k = 0; k < STARTS; k++) for (let m = 0; m < N; m++) plan.push({ t: (k * W.first) / STARTS + (m * W.first) / N, key: 'first', k });
  for (const d of ends) { const w = W.ends[d]; for (let k = 0; k < STARTS; k++) for (let m = 0; m < N; m++) plan.push({ t: d * 86400 - w + (k * w) / STARTS + (m * w) / N, key: d, k }); }
  const days = [];
  if (job.drag) for (let day = 0; day * 86400 + T0 <= (ends.length ? Math.max(...ends) : 0) * 86400 + T0; day++) days.push(day);
  for (const day of days) for (let m = 0; m < N; m++) plan.push({ t: day * 86400 + (m * T0) / N, key: 'est', k: day });
  plan.sort((p, q) => p.t - q.t);
  const blank = () => ({ a: 0, ex: 0, ey: 0, i: 0, node: 0, n0: null });
  const sums = { first: Array.from({ length: STARTS }, blank) };
  for (const d of ends) sums[d] = Array.from({ length: STARTS }, blank);
  const est = Object.fromEntries(days.map((d) => [d, { di: 0, nodeDirect: 0, eAlong: 0, eTurn: 0, eX: 0, eY: 0, a: 0, ex: 0, ey: 0, i: 0, node: 0, n0: null }]));
  let idx = 0;
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  run(plan.map((p) => p.t), (t, s) => {
    const p = plan[idx++];
    const el = app.elementsOf([s[0], s[1], s[2]], [s[3], s[4], s[5]]);
    const w = p.key === 'est' ? est[p.k] : sums[p.key][p.k];
    if (w.n0 === null) w.n0 = el.raan;
    w.a += el.a / N; w.ex += (el.e * Math.cos(el.argp)) / N; w.ey += (el.e * Math.sin(el.argp)) / N; w.i += el.i / N; w.node += (w.n0 + wrap(el.raan - w.n0)) / N;
    if (p.key !== 'est') return;
    // the drag acceleration, the core's density, air turning with the Earth about z
    const r = [s[0], s[1], s[2]], v = [s[3], s[4], s[5]];
    const rho = app.airDensity(r, { a: EPOCH.a, b: EPOCH.b + t / 86400 }, app.indicesAt(app.ECSS_LEVELS.moderate, EPOCH.a + EPOCH.b + t / 86400), app.zeroEop);
    const vr = [v[0] + WE * r[1], v[1] - WE * r[0], v[2]];
    const c = -0.5 * rho * 2.2 * job.area / 100 * Math.hypot(...vr);
    const acc = vr.map((x) => c * x);
    const h = cross(r, v), hn = Math.hypot(...h), nh = h.map((x) => x / hn), rn = Math.hypot(...r);
    const Nn = dot(acc, nh);
    const node = [Math.cos(el.raan), Math.sin(el.raan), 0];
    const u = Math.atan2(dot(r, cross(nh, node)), dot(r, node));
    w.di += (rn * Math.cos(u) * Nn / hn) / N;
    w.nodeDirect += (rn * Math.sin(u) * Nn / (hn * Math.sin(el.i))) / N;
    // μ ė = a × h + v × (r × a)
    const edot = cross(acc, h).map((x, j) => (x + cross(v, cross(r, acc))[j]) / GM);
    const eVec = cross(v, h).map((x, j) => x / GM - r[j] / rn);
    const en = Math.hypot(...eVec), eh = eVec.map((x) => x / en), perp = cross(nh, eh);
    w.eAlong += dot(edot, eh) / N; w.eTurn += dot(edot, perp) / N;
    w.eX += dot(edot, node) / N; w.eY += dot(edot, cross(nh, node)) / N;
  });
  const avg = (x) => ({ a: x.a, ex: x.ex, ey: x.ey, i: x.i, node: x.node });
  const result = {
    elements, r0, v0, T0, lifetime, W,
    averages: { first: sums.first.map(avg), ends: Object.fromEntries(ends.map((d) => [d, sums[d].map(avg)])) },
    ...(job.drag ? { estimate: days.map((d) => ({ day: d, di: est[d].di, nodeDirect: est[d].nodeDirect, eAlong: est[d].eAlong, eTurn: est[d].eTurn, eX: est[d].eX, eY: est[d].eY, a: est[d].a, ex: est[d].ex, ey: est[d].ey, i: est[d].i })) } : {}),
    seconds: Math.round((performance.now() - t0) / 1000),
  };
  process.stdout.write(JSON.stringify(result) + '\n');
}

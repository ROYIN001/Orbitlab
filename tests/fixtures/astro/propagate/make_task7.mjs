// Writes task7.json beside itself: the reference side of PA-P Task 7 (docs/development/reports/PA-P-propagator.md,
// "Task 7: drag's rates of the plane, the long cases and the missing pins, the checks"), made with the app's Cowell core
// and with a fixed-axis J2 integration written here (no mean method, no module under test).
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_task7.mjs
// It bundles the front's Cowell path and the core with the repository's rolldown, as make_j2second.mjs does, and runs
// its jobs in up to four child processes of itself (`--job=<n>`). About twenty minutes of wall time. Nothing is random.
//
//   Z8: the two long cases near the critical inclination (63.4°, perigee 300 km, ω 225°, 100 kg, C_D 2.2, C_R 1.3, ECSS
//       moderate, node 0, mean anomaly 0, from JD 2460389.5 + 0.5): e 0.2 with 4 m², and e 0.05 with 0.5 m². The core
//       (`propagateCowell`, NRLMSISE-00 drag, `stop: 'reentry'`, default tolerance, no Earth orientation): the whole
//       field (20×20) at the nominal area and at +1 % and −1 % of it, and the zonals alone (20×0) at the nominal area.
//   Z9: five orbits over 60 days from the Kepler state of their elements, the core with the whole field, with drag and
//       without: the osculating inclination averaged over 96 instants of one revolution, in the windows first (from
//       0), last (ending at 60 days), and both moved forward a quarter revolution; read in TEME of each instant and in
//       TEME of the epoch (to show the frame term cancels in [drag − no drag]); also the node and e cos ω, e sin ω.
//   Z10: J2 alone about one fixed axis (the z axis of TEME of the epoch), integrated here by a classical Runge–Kutta
//       step (2.5 s, and 5 s as the convergence evidence), from the Kepler state of each orbit's elements: the averaged
//       a, e cos ω, e sin ω, i, node (unwrapped), the eccentricity vector's angle (unwrapped) in the same four windows,
//       over one first-order perigee period for the secular rates (51.6°, e 0.1; 140°, e 0.1; 10°, e 0.01), and over
//       60 days at the exact critical inclination (e 0.4, ω 0° and 90°) for the forcing's cos 2ω part.
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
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
const elementsAt = (hp, e, iDeg, wDeg) => ({ a: (R + hp) / (1 - e), e, i: iDeg * DEG, raan: 0, argp: wDeg * DEG, M: 0 });
const ICRIT = Math.acos(1 / Math.sqrt(5)) / DEG;

// ---- the jobs
const JOBS = [];
for (const [id, e, area] of [['long-e0.2-A4', 0.2, 4], ['long-e0.05-A0.5', 0.05, 0.5]]) {
  for (const [scale, field] of [[1, '20x20'], [1.01, '20x20'], [0.99, '20x20'], [1, '20x0']]) {
    if (id === 'long-e0.2-A4' && scale === 1 && field === '20x20') continue; // nominal kept in j2second.json (z8)
    JOBS.push({ kind: 'z8', id, e, area: area * scale, scale, field });
  }
}
for (const [id, hp, e, iDeg, wDeg, area] of [
  ['c400-i51.6', 400e3, 0, 51.6, 0, 1], ['c500-i98', 500e3, 0, 98, 0, 4], ['c350-i90', 350e3, 0, 90, 0, 0.5],
  ['long-e0.2-w225', 300e3, 0.2, 63.4, 225, 4], ['c400-i0', 400e3, 0, 0, 0, 1],
]) for (const drag of [true, false]) JOBS.push({ kind: 'z9', id, hp, e, iDeg, wDeg, area, drag });
for (const [id, e, iDeg, wDeg, span] of [
  ['i51.6-e0.1-w45', 0.1, 51.6, 45, 'perigee'], ['i140-e0.1-w45', 0.1, 140, 45, 'perigee'], ['i10-e0.01-w45', 0.01, 10, 45, 'perigee'],
  ['icrit-e0.4-w0', 0.4, ICRIT, 0, 60], ['icrit-e0.4-w90', 0.4, ICRIT, 90, 60],
]) for (const h of [2.5, 5]) JOBS.push({ kind: 'z10', id, e, iDeg, wDeg, span, h });

if (!jobArg) {
  // ---- the parent: bundle once, run the jobs four at a time, write the fixture
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src'], { cwd: ROOT, encoding: 'utf8' }).trim();
  if (dirty) throw new Error(`src has uncommitted changes; the fixture must come from a commit:\n${dirty}`);
  const scratch = mkdtempSync(join(tmpdir(), 'make-task7-'));
  const entry = join(scratch, 'entry.ts');
  const at = (p) => JSON.stringify(resolve(ROOT, p));
  writeFileSync(entry, [
    `export { stateAt, elementsOf } from ${at('src/astro/propagate/front.ts')};`,
    `export { propagateCowell, gcrfToTemeState, temeToGcrfState } from ${at('src/astro/propagate/core.ts')};`,
    `export { zeroEop } from ${at('src/astro/propagate/density.ts')};`,
    `export { ECSS_LEVELS } from ${at('src/astro/propagate/activity.ts')};`,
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
      console.log(`job ${k} ${JOBS[k].kind} ${JOBS[k].id}: ${results[k].summary} (${results[k].seconds} s, at ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
      runOne().then(done, fail);
    });
  });
  await Promise.all([runOne(), runOne(), runOne(), runOne()]);
  rmSync(scratch, { recursive: true, force: true });
  const file = {
    about: 'The reference side of PA-P Task 7 (docs/development/reports/PA-P-propagator.md, "Task 7: drag\'s rates of the plane, the long cases and the missing pins, the checks"), written by make_task7.mjs beside this file at commit `base`: the Cowell core (z8, z9) and a fixed-axis J2 integration by a classical Runge–Kutta step written in the generator (z10); no mean method. `z8`: lifetimes (s) of the two long cases, whole field at the nominal area and at ±1 % of it, and the zonals alone (20×0) at the nominal area. `z9`: five orbits over 60 days with drag and without, the osculating inclination (and node, e cos ω, e sin ω) averaged over 96 instants of one revolution in the windows first, last, first+, last+, read in TEME of each instant (`date`) and of the epoch (`epoch`). `z10`: the fixed-axis tracks\' window averages of a, e cos ω, e sin ω, i, the node and the eccentricity vector\'s angle (both unwrapped from the start), at steps of 2.5 s and 5 s. Elements from the Kepler state `r0`, `v0` of `elements` (TEME of `epoch`; m, m/s, rad).',
    base, epoch: EPOCH, jobs: JOBS.map((j, k) => ({ ...j, ...results[k] })),
  };
  writeFileSync(resolve(here, 'task7.json'), JSON.stringify(file, null, 1) + '\n');
  console.log(`wrote task7.json, base ${base}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else {
  // ---- a child: one job, the result as one JSON line on stdout
  const app = await import(pathToFileURL(bundleArg.slice('--bundle='.length)).href);
  const job = JOBS[Number(jobArg.slice('--job='.length))];
  const GM = app.EGM2008_20.gm, RF = app.EGM2008_20.radius, J2F = -app.EGM2008_20.c[3] * Math.sqrt(5);
  const t0 = performance.now();
  const toGcrf = (r, v, ep) => app.temeToGcrfState({ r: { x: r[0], y: r[1], z: r[2] }, v: { x: v[0], y: v[1], z: v[2] } }, ep, app.zeroEop);
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const N = 96;
  let result;
  if (job.kind === 'z8') {
    const elements = elementsAt(300e3, job.e, 63.4, 225);
    const { r: r0, v: v0 } = app.stateAt(elements, 0);
    const start = toGcrf(r0, v0, EPOCH);
    const run = app.propagateCowell(start.r, start.v, EPOCH, {
      forces: { field: job.field === '20x0' ? { degree: 20, order: 0 } : { degree: 20, order: 20 }, sun: false, moon: false, radiation: false, drag: { model: 'msis', activity: app.ECSS_LEVELS.moderate } },
      body: { mass: 100, srpArea: job.area, cr: 1.3, dragArea: job.area, cd: 2.2 }, eop: app.zeroEop, times: [0, 12 * 365.25 * 86400], stop: 'reentry', recordShadow: false,
    });
    result = { elements, r0, v0, lifetime: run.lifetime, steps: run.steps, summary: `${(run.lifetime / 86400).toFixed(3)} d` };
  } else if (job.kind === 'z9') {
    const elements = elementsAt(job.hp, job.e, job.iDeg, job.wDeg);
    const { r: r0, v: v0 } = app.stateAt(elements, 0);
    const T = 2 * Math.PI * Math.sqrt(elements.a ** 3 / GM), SPAN = 60 * 86400;
    const windows = { first: 0, last: SPAN - T, 'first+': T / 4, 'last+': SPAN - T + T / 4 };
    const marks = [];
    for (const [name, from] of Object.entries(windows)) for (let k = 0; k < N; k++) marks.push({ t: from + (k * T) / N, name });
    marks.sort((p, q) => p.t - q.t);
    const sums = {};
    for (const frame of ['date', 'epoch']) for (const n of Object.keys(windows)) sums[`${frame} ${n}`] = { i: 0, node: 0, ex: 0, ey: 0, n0: null };
    app.propagateCowell(toGcrf(r0, v0, EPOCH).r, toGcrf(r0, v0, EPOCH).v, EPOCH, {
      forces: { field: { degree: 20, order: 20 }, sun: false, moon: false, radiation: false, drag: job.drag ? { model: 'msis', activity: app.ECSS_LEVELS.moderate } : null },
      body: { mass: 100, srpArea: job.area, cr: 1.3, dragArea: job.area, cd: 2.2 }, eop: app.zeroEop, times: marks.map((m) => m.t), recordShadow: false,
      onState: (k, s) => {
        for (const [frame, ep] of [['date', { a: EPOCH.a, b: EPOCH.b + marks[k].t / 86400 }], ['epoch', EPOCH]]) {
          const t = app.gcrfToTemeState(s, ep, app.zeroEop);
          const el = app.elementsOf([t.r.x, t.r.y, t.r.z], [t.v.x, t.v.y, t.v.z]);
          const w = sums[`${frame} ${marks[k].name}`];
          if (w.n0 === null) w.n0 = el.raan;
          w.i += el.i; w.node += w.n0 + wrap(el.raan - w.n0); w.ex += el.e * Math.cos(el.argp); w.ey += el.e * Math.sin(el.argp);
        }
        return undefined;
      },
    });
    const averages = Object.fromEntries(Object.entries(sums).map(([n, w]) => [n, { i: w.i / N, node: w.node / N, ex: w.ex / N, ey: w.ey / N }]));
    const ch = (f) => averages[`${f} last`].i - averages[`${f} first`].i;
    result = { elements, r0, v0, period: T, span: SPAN, averages, summary: `i change ${ch('date').toExponential(4)} (date), ${ch('epoch').toExponential(4)} (epoch)` };
  } else {
    const elements = elementsAt(300e3, job.e, job.iDeg, job.wDeg);
    const { r: r0, v: v0 } = app.stateAt(elements, 0);
    const T = 2 * Math.PI * Math.sqrt(elements.a ** 3 / GM);
    // the span: one first-order perigee period, or 60 days
    const n = Math.sqrt(GM / elements.a ** 3), p = elements.a * (1 - job.e ** 2), c = Math.cos(elements.i), kk = J2F * (RF / p) ** 2;
    const wdot = 0.75 * n * kk * (5 * c * c - 1);
    const SPAN = job.span === 'perigee' ? (2 * Math.PI) / Math.abs(wdot) : job.span * 86400;
    const windows = { first: 0, last: SPAN - T, 'first+': T / 4, 'last+': SPAN - T + T / 4 };
    const marks = [];
    for (const [name, from] of Object.entries(windows)) for (let k = 0; k < N; k++) marks.push({ t: from + (k * T) / N, name });
    marks.sort((p2, q) => p2.t - q.t);
    const sums = Object.fromEntries(Object.keys(windows).map((nm) => [nm, { a: 0, ex: 0, ey: 0, i: 0, node: 0, angle: 0 }]));
    const f = (y) => {
      const [x, yy, z] = y, r2 = x * x + yy * yy + z * z, r = Math.sqrt(r2), r3 = r2 * r;
      const k = (1.5 * J2F * RF * RF) / r2, zz = (5 * z * z) / r2;
      return [y[3], y[4], y[5], (-GM * x / r3) * (1 + k * (1 - zz)), (-GM * yy / r3) * (1 + k * (1 - zz)), (-GM * z / r3) * (1 + k * (3 - zz))];
    };
    const rk4 = (y, dt) => {
      if (dt === 0) return y;
      const k1 = f(y), k2 = f(y.map((v, j) => v + (dt / 2) * k1[j])), k3 = f(y.map((v, j) => v + (dt / 2) * k2[j])), k4 = f(y.map((v, j) => v + dt * k3[j]));
      return y.map((v, j) => v + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    };
    // the node and the eccentricity vector's angle unwrapped along the track (checked every 16 steps and at each mark)
    let lastNode = elements.raan, offNode = 0, lastAng = elements.argp, offAng = 0;
    const unwrapped = (el) => {
      let nd = el.raan + offNode; nd = lastNode + wrap(nd - lastNode); offNode = nd - el.raan; lastNode = nd;
      let an = el.argp + offAng; an = lastAng + wrap(an - lastAng); offAng = an - el.argp; lastAng = an;
      return { node: nd, angle: an };
    };
    let y = [...r0, ...v0], t = 0, m = 0, step = 0;
    const h = job.h;
    while (m < marks.length) {
      while (m < marks.length && marks[m].t <= t + h) {
        const s = rk4(y, marks[m].t - t);
        const el = app.elementsOf([s[0], s[1], s[2]], [s[3], s[4], s[5]]);
        const u = unwrapped(el);
        const w = sums[marks[m].name];
        w.a += el.a; w.ex += el.e * Math.cos(el.argp); w.ey += el.e * Math.sin(el.argp); w.i += el.i; w.node += u.node; w.angle += u.angle;
        m++;
      }
      y = rk4(y, h); t += h; step++;
      if (step % 16 === 0) unwrapped(app.elementsOf([y[0], y[1], y[2]], [y[3], y[4], y[5]]));
    }
    const averages = Object.fromEntries(Object.entries(sums).map(([nm, w]) => [nm, Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v / N]))]));
    result = { elements, r0, v0, period: T, span: SPAN, averages, summary: `span ${(SPAN / 86400).toFixed(2)} d, node change ${(averages.last.node - averages.first.node).toExponential(6)}, angle change ${(averages.last.angle - averages.first.angle).toExponential(6)}` };
  }
  result.seconds = Math.round((performance.now() - t0) / 1000);
  process.stdout.write(JSON.stringify(result) + '\n');
}

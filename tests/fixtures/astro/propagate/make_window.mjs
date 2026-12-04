// Writes window.json beside itself: the measurement behind PA-P Task 7's amendment of the averaging window
// (docs/development/reports/PA-P-propagator.md, "Task 7: the averaging window, and corrections"). It uses the
// reference sides alone (the app's Cowell core, and the fixed-axis J2 integration written here, as in make_task7.mjs);
// no mean method, no module under test. It is the record of how far each family's window departs from one revolution
// of the track and what that does to each judged change and its noise (`--report` prints it), and, by the rule of the
// orchestrating session of 2026-12-04, the reference of every family it moved: tests/astro-propagate-nature.test.ts
// reads the `track` averages for Z2, Z7, Z9 and Z10.
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_window.mjs
// It bundles the core with the repository's rolldown and runs its jobs in up to four child processes (`--job=<n>`).
// A few minutes of wall time. Nothing is random.
//
// One revolution of the track (the definition this measurement and the amendment use):
//   - for an orbit of eccentricity 0.05 or more, the mean anomalistic period of the track: the mean interval between
//     its perigee passages (r · v crossing zero upward, the instant found by linear interpolation between samples 2.5 s
//     (fixed axis) or 5 s (Cowell) apart);
//   - for an orbit of eccentricity below 0.05 (the fixtures have none between 0.02 and 0.05), the mean draconitic period: the mean interval between ascending node
//     passages (z crossing zero upward); for the equatorial orbit, between passages of the half-plane y = 0, x > 0;
//   each taken over the four revolutions after the start (for the first window) and the four before the span's end (for
//   the last window).
// For every run, the elements are averaged over 96 instants equally spaced in time over a window of length W, for the
// first window (from 0) and the last (ending at the span's end), each moved forward by k W / 8, k = 0..7; with W the
// present window (the Kepler period of the epoch's osculating a, `kepler`) and with W one revolution of the track
// (`track`). The present window's k = 0 and k = 2 are the fixtures' `first`/`last` and `first+`/`last+`.
//
// The families (each with its own fixture's start state and span):
//   Z2 (zonals.json): three orbits, the core at 20×0 and at 2×0, drag-free, 30 days; node, i, e cos ω, e sin ω.
//   Z7 (j2second.json): seven orbits, the core at 2×0 and the fixed axis, drag-free, 60 days; e cos ω, e sin ω, i, a(1 − e).
//   Z9 (task7.json): five orbits, the core with the whole field, with drag and without, 60 days; i (TEME of each
//       instant and of the epoch), node.
//   Z10 (task7.json): (a) three orbits, the fixed axis over one first-order perigee period; (b) two orbits at the exact
//       critical inclination, the fixed axis over 60 days; at steps of 2.5 s and (the convergence evidence) 5 s; a, e cos ω, e sin ω, i, node and the eccentricity vector's
//       angle (both unwrapped along the track), a(1 − e).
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
const read = (name) => JSON.parse(readFileSync(resolve(here, name), 'utf8'));
const EPOCH = { a: 2460389.5, b: 0.5 };
const N = 96, STARTS = 8;

// ---- the jobs
const JOBS = [];
const zon = read('zonals.json'), j2s = read('j2second.json'), t7 = read('task7.json');
for (const o of zon.z2) for (const degree of [20, 2]) {
  JOBS.push({ family: 'Z2', side: 'core', id: o.id, variant: `${degree}x0`, e: o.elements.e, i: o.elements.i, r0: o.r0, v0: o.v0, T0: o.period, span: 30 * 86400, field: { degree, order: 0 }, drag: false, area: 0, mass: 1 });
}
for (const o of j2s.z7) {
  JOBS.push({ family: 'Z7', side: 'core', id: o.id, variant: '2x0', e: o.elements.e, i: o.elements.i, r0: o.r0, v0: o.v0, T0: o.period, span: 60 * 86400, field: { degree: 2, order: 0 }, drag: false, area: 0, mass: 1 });
  JOBS.push({ family: 'Z7', side: 'axis', id: o.id, variant: 'axis', e: o.elements.e, i: o.elements.i, r0: o.r0, v0: o.v0, T0: o.period, span: 60 * 86400 });
}
for (const o of t7.jobs.filter((j) => j.kind === 'z9')) {
  JOBS.push({ family: 'Z9', side: 'core', id: o.id, variant: o.drag ? 'drag' : 'nodrag', e: o.elements.e, i: o.elements.i, r0: o.r0, v0: o.v0, T0: o.period, span: o.span, field: { degree: 20, order: 20 }, drag: o.drag, area: o.area, mass: 100 });
}
for (const o of t7.jobs.filter((j) => j.kind === 'z10' && j.h === 2.5)) {
  for (const h of [2.5, 5]) JOBS.push({ family: o.span === 60 * 86400 ? 'Z10b' : 'Z10a', side: 'axis', id: o.id, variant: h === 2.5 ? 'axis' : 'axis5', h, e: o.elements.e, i: o.elements.i, r0: o.r0, v0: o.v0, T0: o.period, span: o.span });
}

if (process.argv.includes('--report')) {
  // the analysis of window.json, printed (the report's tables): per family, orbit and judged quantity, the change and
  // its noise with the present window (the noise as the fixtures take it: one quarter-revolution shift; and as the
  // spread, largest less smallest, over the eight starts) and with one revolution of the track (eight-start spread);
  // the bound max(10 % of the change, 3 × noise); the move of the change in tenths of the present bound; the verdicts.
  const W7 = read('window.json');
  const GM = 3.986004415e14, RF = 6378136.3, J2F = 4.84165143790815e-4 * Math.sqrt(5); // EGM2008_20 (checked in the tests' Z10)
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const find = (family, id, variant) => W7.jobs.find((j) => j.family === family && j.id === id && j.variant === variant);
  const val = (j, kind, which, k, key) => {
    const av = j.averages[kind][which][k];
    return key === 'e' ? Math.hypot(av.ex, av.ey) : av[key];
  };
  const change = (j, kind, k, key) => val(j, kind, 'last', k, key) - val(j, kind, 'first', k, key);
  const fmt = (x) => x.toExponential(3);
  const rows = [];
  const judge = (family, id, key, ch, extra = {}) => {
    // ch(kind, k): the change compared, at start k
    const c0 = ch('kepler', 0), q = Math.abs(c0 - ch('kepler', 2));
    const ks = [...Array(STARTS).keys()];
    const spread = (kind) => { const v = ks.map((k) => ch(kind, k)); return Math.max(...v) - Math.min(...v); };
    const s8 = spread('kepler'), c1 = ch('track', 0), s8t = spread('track');
    const b0 = Math.max(0.1 * Math.abs(c0), 3 * q), b1 = Math.max(0.1 * Math.abs(c1), 3 * s8t);
    const row = { family, id, key, c0, quarter: q, s8, c1, s8t, b0, b1, judged0: Math.abs(c0) >= 3 * q, judged8: Math.abs(c0) >= 3 * s8, judged1: Math.abs(c1) >= 3 * s8t, move: Math.abs(c1 - c0) / b0, ...extra };
    rows.push(row);
    console.log(`${family} ${id} ${key}: present ${fmt(c0)} (quarter ${fmt(q)}, eight starts ${fmt(s8)}) ${row.judged0 ? 'judged' : 'not judged'}${row.judged8 !== row.judged0 ? ` [eight-start: ${row.judged8 ? 'judged' : 'not judged'}]` : ''}; track ${fmt(c1)} (eight starts ${fmt(s8t)}) ${row.judged1 ? 'judged' : 'not judged'}; move ${row.move.toFixed(3)} of the present bound ${fmt(b0)}; new bound ${fmt(b1)}${extra.note ? `; ${extra.note}` : ''}`);
  };
  const windows = (j) => `${(j.T0 / j.W.first).toFixed(6)} / ${(j.T0 / j.W.last).toFixed(6)} revolutions (${j.W.definition}, W ${j.W.first.toFixed(3)} / ${j.W.last.toFixed(3)} s against ${j.T0.toFixed(3)} s)`;
  for (const id of [...new Set(W7.jobs.filter((j) => j.family === 'Z2').map((j) => j.id))]) {
    const p = find('Z2', id, '20x0'), r = find('Z2', id, '2x0');
    console.log(`Z2 ${id}: window ${windows(p)}`);
    for (const key of ['node', 'i', 'ex', 'ey']) judge('Z2', id, key, (kind, k) => {
      const inc = (which) => { const d = val(p, kind, which, k, key) - val(r, kind, which, k, key); return key === 'node' ? wrap(d) : d; };
      return inc('last') - inc('first');
    });
  }
  for (const id of [...new Set(W7.jobs.filter((j) => j.family === 'Z7').map((j) => j.id))].filter((x) => x.startsWith('crit-'))) {
    const core = find('Z7', id, '2x0'), axis = find('Z7', id, 'axis');
    console.log(`Z7 ${id}: window ${windows(core)}`);
    for (const key of ['ex', 'ey', 'i', 'rp', 'e']) judge('Z7', id, key, (kind, k) => change(key === 'i' ? axis : core, kind, k, key), key === 'i' ? { note: 'fixed axis' } : {});
  }
  for (const id of [...new Set(W7.jobs.filter((j) => j.family === 'Z9').map((j) => j.id))]) {
    const d = find('Z9', id, 'drag'), n = find('Z9', id, 'nodrag');
    console.log(`Z9 ${id}: window ${windows(d)} (drag), ${windows(n)} (no drag)`);
    const dd = (key) => (kind, k) => change(d, kind, k, key) - change(n, kind, k, key);
    const ep = dd('iEpoch');
    judge('Z9', id, 'i', dd('i'), { epoch: (kind) => ep(kind, 0) });
    const r = rows[rows.length - 1];
    console.log(`Z9 ${id}: frame term, epoch less date, present ${fmt(ep('kepler', 0) - r.c0)} (${(Math.abs(ep('kepler', 0) - r.c0) / r.b0).toFixed(4)} of the bound), track ${fmt(ep('track', 0) - r.c1)} (${(Math.abs(ep('track', 0) - r.c1) / r.b1).toFixed(4)} of the new bound)`);
  }
  for (const fam of ['Z10a', 'Z10b']) for (const j of W7.jobs.filter((x) => x.family === fam && x.variant === 'axis')) {
    const j5 = find(fam, j.id, 'axis5');
    console.log(`${fam} ${j.id}: window ${windows(j)}; the 5 s step less the 2.5 s step, track window: ` + (fam === 'Z10a' ? ['node', 'angle'] : ['ex', 'ey', 'i', 'e']).map((key) => `${key} ${fmt(change(j5, 'track', 0, key) - change(j, 'track', 0, key))}`).join(', '));
    if (fam === 'Z10a') {
      for (const key of ['node', 'angle']) judge('Z10a', j.id, key, (kind, k) => {
        // the second-order part: the change less the first-order secular rate (at the first window's averages, k = 0)
        // times the span between the windows' centres
        const w0 = kind === 'kepler' ? j.T0 : j.W.first, w1 = kind === 'kepler' ? j.T0 : j.W.last;
        const dt = (j.span - w1 / 2) - w0 / 2;
        const av = j.averages[kind].first[0], a = av.a, e = Math.hypot(av.ex, av.ey), n = Math.sqrt(GM / a ** 3), p = a * (1 - e * e), kk = J2F * (RF / p) ** 2, c = Math.cos(av.i);
        const first = key === 'node' ? -1.5 * n * kk * c * dt : 0.75 * n * kk * (5 * c * c - 1) * dt;
        return change(j, kind, k, key) - first;
      }, { note: 'second-order part' });
    } else {
      for (const key of ['ex', 'ey', 'i', 'e']) judge('Z10b', j.id, key, (kind, k) => change(j, kind, k, key));
    }
  }
  console.log('\nThe rule (the orchestrating session, 2026-12-04): a family is regenerated if any judged change moves by more than a tenth of its bound, or if any verdict would change with the eight-start noise.');
  for (const fam of ['Z2', 'Z7', 'Z9', 'Z10a', 'Z10b']) {
    const rs = rows.filter((r) => r.family === fam);
    const judged = rs.filter((r) => r.judged0);
    const worst = judged.reduce((m, r) => (r.move > m.move ? r : m), { move: 0 });
    const flips = rs.filter((r) => r.judged0 !== r.judged1 || r.judged0 !== r.judged8);
    console.log(`${fam}: largest move of a judged change ${worst.move.toFixed(3)} of its bound (${worst.id ?? '-'} ${worst.key ?? ''}); verdicts that change: ${flips.length ? flips.map((r) => `${r.id} ${r.key} (${r.judged0 ? 'judged' : 'not'} -> eight-start present ${r.judged8 ? 'judged' : 'not'}, track ${r.judged1 ? 'judged' : 'not'})`).join(', ') : 'none'} => ${worst.move > 0.1 || flips.length ? 'REGENERATE' : 'stays'}`);
  }
  process.exit(0);
}

if (!jobArg) {
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src'], { cwd: ROOT, encoding: 'utf8' }).trim();
  if (dirty) throw new Error(`src has uncommitted changes; the fixture must come from a commit:\n${dirty}`);
  const scratch = mkdtempSync(join(tmpdir(), 'make-window-'));
  const entry = join(scratch, 'entry.ts');
  const at = (p) => JSON.stringify(resolve(ROOT, p));
  writeFileSync(entry, [
    `export { elementsOf } from ${at('src/astro/propagate/front.ts')};`,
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
      const W = results[k].W;
      console.log(`job ${k} ${JOBS[k].family} ${JOBS[k].id} ${JOBS[k].variant}: window ${(JOBS[k].T0 / W.first).toFixed(6)} and ${(JOBS[k].T0 / W.last).toFixed(6)} revolutions of the track (${W.definition}) (${results[k].seconds} s)`);
      runOne().then(done, fail);
    });
  });
  await Promise.all([runOne(), runOne(), runOne(), runOne()]);
  rmSync(scratch, { recursive: true, force: true });
  const jobs = JOBS.map((j, k) => ({ family: j.family, side: j.side, id: j.id, variant: j.variant, ...(j.h ? { h: j.h } : {}), e: j.e, T0: j.T0, span: j.span, ...results[k] }));
  writeFileSync(resolve(here, 'window.json'), JSON.stringify({
    about: 'The averaging-window measurement of PA-P Task 7 (docs/development/reports/PA-P-propagator.md, "Task 7: the averaging window, and corrections"), written by make_window.mjs beside this file at commit `base`, from the reference sides alone (the Cowell core and a fixed-axis J2 RK4 of 2.5 s, and for Z10 of 5 s as well, variant `axis5`, the convergence evidence). Per run: `W` the window lengths (s) of one revolution of the track (`first`, `last`) and its `definition`, `passages` the intervals found; `averages.kepler` and `averages.track`, for windows of the Kepler period `T0` and of one revolution of the track, `first[k]` and `last[k]` the averages over 96 instants of the first window (from 0) and the last (ending at `span`), both moved forward k W / 8.',
    base, epoch: EPOCH, jobs,
  }) + '\n');
  console.log(`wrote window.json, base ${base}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const app = await import(pathToFileURL(bundleArg.slice('--bundle='.length)).href);
  const job = JOBS[Number(jobArg.slice('--job='.length))];
  const GM = app.EGM2008_20.gm, RF = app.EGM2008_20.radius, J2F = -app.EGM2008_20.c[3] * Math.sqrt(5);
  const t0 = performance.now();
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const T0 = job.T0, SPAN = job.span;
  const definition = job.e >= 0.05 ? 'anomalistic' : job.i === 0 ? 'longitude' : 'draconitic';
  const g = (s) => definition === 'anomalistic' ? s[0] * s[3] + s[1] * s[4] + s[2] * s[5] : definition === 'draconitic' ? s[2] : (s[0] > 0 ? s[1] : Number.NaN);
  const regions = [[0, 4.2 * T0], [SPAN - 4.2 * T0, SPAN]];

  // the run, as a function of the instants asked for: calls back with (t, state [x, y, z, vx, vy, vz] in the frame of
  // the elements, and for the core the epoch-frame state)
  let runTrack;
  if (job.side === 'axis') {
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
    const h = job.h ?? 2.5;
    runTrack = (times, onState, onStep) => {
      let y = [...job.r0, ...job.v0], t = 0, m = 0;
      const end = Math.max(times.length ? times[times.length - 1] : 0, onStep ? SPAN : 0);
      while (t <= end) {
        while (m < times.length && times[m] <= t + h) { onState(times[m], rk4(y, times[m] - t), null); m++; }
        const y1 = rk4(y, h);
        if (onStep) onStep(t, y, t + h, y1);
        y = y1; t += h;
      }
    };
  } else {
    const start = app.temeToGcrfState({ r: { x: job.r0[0], y: job.r0[1], z: job.r0[2] }, v: { x: job.v0[0], y: job.v0[1], z: job.v0[2] } }, EPOCH, app.zeroEop);
    runTrack = (times, onState) => {
      app.propagateCowell(start.r, start.v, EPOCH, {
        forces: { field: job.field, sun: false, moon: false, radiation: false, drag: job.drag ? { model: 'msis', activity: app.ECSS_LEVELS.moderate } : null },
        body: { mass: job.mass, srpArea: job.area, cr: job.drag ? 1.3 : 0, dragArea: job.area, cd: job.drag ? 2.2 : 0 }, eop: app.zeroEop, times, recordShadow: false,
        onState: (k, s) => {
          const d = app.gcrfToTemeState(s, { a: EPOCH.a, b: EPOCH.b + times[k] / 86400 }, app.zeroEop);
          const ep = job.family === 'Z9' ? app.gcrfToTemeState(s, EPOCH, app.zeroEop) : null;
          onState(times[k], [d.r.x, d.r.y, d.r.z, d.v.x, d.v.y, d.v.z], ep && [ep.r.x, ep.r.y, ep.r.z, ep.v.x, ep.v.y, ep.v.z]);
          return undefined;
        },
      });
    };
  }

  // pass 1: the passages in the two regions
  const crossings = [];
  const cross = (ta, ya, tb, yb) => {
    const ga = g(ya), gb = g(yb);
    if (ga < 0 && gb >= 0 && (definition !== 'longitude' || (ya[0] > 0 && yb[0] > 0))) crossings.push(ta + (tb - ta) * (-ga / (gb - ga)));
  };
  if (job.side === 'axis') {
    runTrack([], () => {}, (ta, ya, tb, yb) => { if (regions.some(([p, q]) => tb >= p && ta <= q)) cross(ta, ya, tb, yb); });
  } else {
    const times = [];
    for (const [p, q] of regions) for (let t = Math.max(0, p); t <= q + 1e-9; t += 5) times.push(t);
    let prev = null;
    runTrack(times, (t, s) => { if (prev && t - prev.t < 5.5) cross(prev.t, prev.s, t, s); prev = { t, s }; });
  }
  const inRegion = (r) => crossings.filter((t) => t >= r[0] && t <= r[1]);
  const meanInterval = (list, fromEnd) => {
    const four = fromEnd ? list.slice(-5) : list.slice(0, 5);
    return (four[four.length - 1] - four[0]) / (four.length - 1);
  };
  const firstList = inRegion([0, 4.2 * T0]), lastList = inRegion([SPAN - 4.2 * T0, SPAN]);
  const W = { definition, first: meanInterval(firstList, false), last: meanInterval(lastList, true) };
  const intervals = (list) => list.slice(1).map((t, k) => t - list[k]);

  // pass 2: the averages
  const plan = [];
  for (const kind of ['kepler', 'track']) for (const which of ['first', 'last']) {
    const w = kind === 'kepler' ? T0 : W[which];
    const from = which === 'first' ? 0 : SPAN - w;
    for (let k = 0; k < STARTS; k++) for (let m = 0; m < N; m++) plan.push({ t: from + (k * w) / STARTS + (m * w) / N, kind, which, k });
  }
  plan.sort((p, q) => p.t - q.t);
  const keys = ['a', 'ex', 'ey', 'i', 'node', 'angle', 'rp', 'iEpoch'];
  const sums = {};
  for (const kind of ['kepler', 'track']) { sums[kind] = {}; for (const which of ['first', 'last']) sums[kind][which] = Array.from({ length: STARTS }, () => ({ ...Object.fromEntries(keys.map((x) => [x, 0])), n0: null })); }
  // the node and the eccentricity vector's angle: unwrapped along the track for the fixed axis; for the core, each
  // window's node relative to its own first instant (as the fixtures do)
  let lastNode = null, lastAng = null, stepCount = 0;
  const unwrapAt = (s) => {
    const el = app.elementsOf([s[0], s[1], s[2]], [s[3], s[4], s[5]]);
    lastNode = lastNode === null ? el.raan : lastNode + wrap(el.raan - lastNode);
    lastAng = lastAng === null ? el.argp : lastAng + wrap(el.argp - lastAng);
  };
  let idx = 0;
  runTrack(plan.map((p) => p.t), (t, s, ep) => {
    const p = plan[idx++];
    const el = app.elementsOf([s[0], s[1], s[2]], [s[3], s[4], s[5]]);
    const w = sums[p.kind][p.which][p.k];
    let node = el.raan, ang = el.argp;
    if (job.side === 'axis') {
      node = lastNode === null ? el.raan : lastNode + wrap(el.raan - lastNode); lastNode = node;
      ang = lastAng === null ? el.argp : lastAng + wrap(el.argp - lastAng); lastAng = ang;
    } else {
      if (w.n0 === null) w.n0 = el.raan;
      node = w.n0 + wrap(el.raan - w.n0);
    }
    w.a += el.a; w.ex += el.e * Math.cos(el.argp); w.ey += el.e * Math.sin(el.argp); w.i += el.i; w.node += node; w.angle += ang; w.rp += el.a * (1 - el.e);
    if (ep) w.iEpoch += app.elementsOf([ep[0], ep[1], ep[2]], [ep[3], ep[4], ep[5]]).i;
  }, job.side === 'axis' ? (ta, ya, tb, yb) => { if (++stepCount % 16 === 0) unwrapAt(yb); } : undefined);
  const averages = {};
  for (const kind of ['kepler', 'track']) { averages[kind] = {}; for (const which of ['first', 'last']) averages[kind][which] = sums[kind][which].map((w) => Object.fromEntries(keys.filter((x) => x !== 'iEpoch' || job.family === 'Z9').map((x) => [x, w[x] / N]))); }
  const result = { W, passages: { first: intervals(firstList), last: intervals(lastList) }, averages, seconds: Math.round((performance.now() - t0) / 1000) };
  process.stdout.write(JSON.stringify(result) + '\n');
}

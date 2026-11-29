// Items 1 and 2: every candidate on one orbit at one level, against the reference, a converged run of the same
// right-hand side, and (level A) keplerUniversal with the same GM.
//   node sweep.mjs <orbit> <level> <out.json> [--env=full|interp|both] [--runs=5]
// Each configuration: one warm-up run (which also gives the counts and the states), then <runs> timed runs;
// the median and the extremes of the timed runs are kept.
import { writeFileSync } from 'node:fs';
import { load, makeModel, makeInterpolatedEnv, runDp54, runDop853, runGL, runMultistep, compare, dist, base, GM, fromState, toState, BOUNDS, STEP } from './lib.mjs';

const [orbit, level, outPath, ...flags] = process.argv.slice(2);
const opt = Object.fromEntries(flags.map((f) => f.replace(/^--/, '').split('=')));
const envModes = opt.env === 'both' ? ['full', 'interp'] : [opt.env ?? 'full'];
const RUNS = Number(opt.runs ?? 5);
const only = opt.only ? opt.only.split(',') : null;
const traj = load(`orekit-${orbit}.json`);
const ref = traj.levels[level].states;
const [bR, bV] = BOUNDS[orbit][level];
const span = traj.spanDays * 86400;

// steps for the fixed-step methods: the largest divisor of 3,600 s not above Tp / N, where Tp = sqrt(rp^3 / GM)
// is the time scale at the perigee (the same rule on every orbit; N is the swept parameter)
const DIV = []; for (let d = 1; d <= 3600; d++) if (3600 % d === 0) DIV.push(d);
const el = traj.elements; const rp = el.a * (1 - el.e);
const Tp = Math.sqrt(rp ** 3 / GM);
const stepFor = (N) => Math.max(...DIV.filter((d) => d <= Tp / N));

function timeIt(fn) {
  const first = fn();
  const ms = [];
  for (let i = 0; i < RUNS; i++) { const t0 = process.hrtime.bigint(); fn(); ms.push(Number(process.hrtime.bigint() - t0) / 1e6); }
  ms.sort((p, q) => p - q);
  return { first, time: { medianMs: ms[Math.floor(ms.length / 2)], minMs: ms[0], maxMs: ms[ms.length - 1], runs: RUNS } };
}

const results = [];
const modelFor = (env) => makeModel(traj, level, env === 'interp' ? { envAt: makeInterpolatedEnv(traj.epoch.utcJd, span) } : {});

// the converged run of the same right-hand side: Gauss-Legendre at Tp/32, checked against Tp/16
const conv = {};
for (const env of envModes) {
  if (level === 'A' && env === 'interp') continue;
  const fine = runGL(modelFor(env), stepFor(32));
  const coarse = runGL(modelFor(env), stepFor(16));
  conv[env] = { states: fine, step: stepFor(32), check: { step: stepFor(16), drEnd: dist(fine.end, coarse.end, 0), dvEnd: dist(fine.end, coarse.end, 3) },
    vsRef: compare(fine, ref) };
}
// Kepler at level A
let kep = null;
if (level === 'A') {
  const y0 = ref[0];
  kep = ref.map((_, k) => fromState(base.keplerUniversal(toState(y0), k * STEP, GM)));
}

function record(method, param, env, run, time, extra = {}) {
  const c = compare(run, ref);
  const cv = conv[env] ? { drEnd: dist(run.end, conv[env].states.end, 0), dvEnd: dist(run.end, conv[env].states.end, 3) } : null;
  let kp = null;
  if (kep) {
    let m = 0; if (run.hourly) run.hourly.forEach((y, k) => { m = Math.max(m, dist(y, kep[k], 0)); });
    kp = { drEnd: dist(run.end, kep[kep.length - 1], 0), dvEnd: dist(run.end, kep[kep.length - 1], 3), maxHourlyDr: run.hourly ? m : null };
  }
  const endIn = c.drEnd <= bR && c.dvEnd <= bV;
  const hourlyIn = c.maxHourlyDr === null ? null : c.maxHourlyDr <= bR;
  const row = { orbit, level, method, param, env, ...c, boundR: bR, boundV: bV,
    factorR: c.drEnd / bR, factorV: c.dvEnd / bV, factorHourlyR: c.maxHourlyDr === null ? null : c.maxHourlyDr / bR,
    endInside: endIn, hourlyInside: hourlyIn, meets: endIn && hourlyIn !== false,
    vsConverged: cv, vsKepler: kp, cost: run.cost, time, end: run.end, ...extra };
  results.push(row);
  const g = (x) => (x === null || x === undefined ? '-' : x.toExponential(2));
  console.log(`${orbit} ${level} ${method.padEnd(10)} ${String(param).padEnd(8)} ${env.padEnd(6)} end ${g(c.drEnd)} ${g(c.dvEnd)} hr ${g(c.maxHourlyDr)} conv ${g(cv?.drEnd)} kep ${g(kp?.drEnd)} ${row.meets ? 'in ' : 'OUT'} acc ${run.cost.acc} env ${run.cost.env} ${time.medianMs.toFixed(1)} ms`);
}

const want = (m) => !only || only.includes(m);
for (const env of envModes) {
  if (level === 'A' && env === 'interp') continue;
  // (a) the app's loop
  if (want('dp54') && env === 'full') for (const tol of [1e-10, 1e-12, 1e-13, 1e-14]) {
    const m = modelFor(env);
    const { first, time } = timeIt(() => runDp54(m, tol, false));
    const full = runDp54(modelFor(env), tol, true);   // the hourly chain (counted separately)
    record('dp54-app', tol, env, { end: first.end, hourly: full.hourly, cost: { ...first.cost, chain: full.chainCost } }, time,
      { chainEndVsSingle: dist(full.chainEnd, first.end, 0) });
  }
  // (b) DOP853
  if (want('dop853')) for (const tol of (opt.tols ? opt.tols.split(',').map(Number) : [1e-9, 1e-10, 1e-11, 1e-12, 1e-13])) {
    const m = modelFor(env);
    const { first, time } = timeIt(() => runDop853(m, tol, true));
    record('dop853', tol, env, first, time);
  }
  // (c) Gauss-Legendre 10, fixed step
  if (want('gl10')) for (const N of [2, 3, 4, 6, 8, 12]) {
    const h = stepFor(N); const m = modelFor(env);
    const { first, time } = timeIt(() => runGL(m, h));
    record('gl10', h, env, first, time, { N });
  }
  // (d) Adams-Stormer PECE, fixed step; k = 10 chosen beforehand, 8 and 12 shown beside it
  if (want('ms')) for (const k of [8, 10, 12]) for (const N of [8, 12, 16, 24, 32, 48]) {
    const h = stepFor(N); const m = modelFor(env);
    const { first, time } = timeIt(() => runMultistep(m, h, k));
    record(`ms-k${k}`, h, env, first, time, { N, k });
  }
}
const convOut = Object.fromEntries(Object.entries(conv).map(([k, v]) => [k, { step: v.step, check: v.check, vsRef: v.vsRef }]));
writeFileSync(outPath, JSON.stringify({ orbit, level, Tp, span, converged: convOut, results }, null, 1) + '\n');

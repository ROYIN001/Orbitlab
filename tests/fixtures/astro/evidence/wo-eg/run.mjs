// One row (orbit, level E or G): DOP853 at four tolerances, the environment interpolated and at every stage, with
// and without location of the shadow edges; at level E also the sphere and the ratio forced to 1, and level D at
// the same settings, for the separation of the parts. Writes rows/<orbit>-<level>.json.
//   node run.mjs <orbit> <E|G>
import { writeFileSync, mkdirSync } from 'node:fs';
import { load, makeModelX, makeInterpolatedEnv, runDop853X, compareX, dist, BOUNDS_EG, shadowTimes, environment } from './lib.mjs';

const [orbit, level] = process.argv.slice(2);
const traj = load(`orekit-${orbit}.json`);
const span = traj.spanDays * 86400;
const [bR, bV] = BOUNDS_EG[orbit][level];
const TOLS = [1e-12, 1e-13, 1e-14, 1e-15];
const CONV_TOL = 1e-15;
// env: 'interp' (hourly nodes), 'full' (every stage), and two diagnostics at every stage: 'okSM' (Orekit's Sun and
// Moon from the ties, as the gate's second run) and 'okSMF' (Orekit's Sun, Moon and Earth-fixed frame)
const envFor = (env) => (env === 'interp' ? { envAt: makeInterpolatedEnv(traj.epoch.utcJd, span) }
  : env === 'okSM' ? { envAt: (t) => environment(traj.epoch.utcJd, t, 'orekit', 'base') }
    : env === 'okSMF' ? { envAt: (t) => environment(traj.epoch.utcJd, t, 'orekit', 'orekit') } : {});
const runs = {};
const key = (lvl, shadow, tol, env, ev) => `${lvl}|${shadow}|${tol}|${env}|${ev ? 'edges' : 'plain'}`;
function go(lvl, shadow, tol, env, ev) {
  const k = key(lvl, shadow, tol, env, ev);
  if (runs[k]) return runs[k];
  const m = makeModelX(traj, lvl, { ...envFor(env), shadow });
  const t0 = process.hrtime.bigint();
  const r = runDop853X(m, tol, { events: ev });
  r.ms = Number(process.hrtime.bigint() - t0) / 1e6;
  r.g0 = m.g ? m.g(0, m.y0) : null;
  runs[k] = r;
  return r;
}
// distances between two runs (or a run and the reference states): end and largest hourly, position and velocity
function diff(a, bHourly) {
  const e = bHourly[bHourly.length - 1];
  let hr = 0, hv = 0, kr = 0, kv = 0;
  a.hourly.forEach((y, k) => { const dr = dist(y, bHourly[k], 0), dv = dist(y, bHourly[k], 3); if (dr > hr) { hr = dr; kr = k; } if (dv > hv) { hv = dv; kv = k; } });
  const rad = (k) => Math.hypot(bHourly[k][0], bHourly[k][1], bHourly[k][2]);
  return { drEnd: dist(a.end, e, 0), dvEnd: dist(a.end, e, 3), maxHourlyDr: hr, maxHourlyDv: hv, hourOfMaxDr: kr, hourOfMaxDv: kv, radiusAtMaxDv: rad(kv) };
}
const factorOf = (c) => ({ fR: c.drEnd / bR, fV: c.dvEnd / bV, fHr: c.maxHourlyDr / bR, fHv: c.maxHourlyDv / bV,
  factor: Math.max(c.drEnd / bR, c.dvEnd / bV, c.maxHourlyDr / bR, c.maxHourlyDv / bV),
  factorWO: Math.max(c.drEnd / bR, c.dvEnd / bV, c.maxHourlyDr / bR) });
const ref = traj.levels[level].states;
// how the step control met the edges: the edges are those located by the converged run of the same right-hand side
function stepStats(r, edges) {
  const acc = r.log.filter((l) => l[2] === 1);
  const free = acc.slice(5).filter((l) => l[3] === 0);     // after the first five steps (the start at 60 s), not cut to land on an edge or the span's end
  const rej = r.log.filter((l) => l[2] === 0 && l[3] !== 2); // rejected by the error test
  const cutToEdge = r.log.filter((l) => l[3] === 2).length;
  const contains = (l) => edges.some(([te]) => te > l[0] - 1e-9 && te < l[0] + l[1] + 1e-9);
  const near = (l, w) => edges.some(([te]) => te > l[0] - w && te < l[0] + l[1] + w);
  const median = (a) => { const s = a.slice().sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const hs = free.map((l) => l[1]);
  return {
    accepted: acc.length, rejected: rej.length, rejectedOverAnEdge: rej.filter(contains).length,
    rejectedWithin600sOfAnEdge: rej.filter((l) => near(l, 600)).length,
    acceptedOverAnEdge: acc.filter(contains).length, cutToEdge,
    smallestStep: hs.length ? Math.min(...hs) : null, medianStep: median(hs),
    smallestStepOverAnEdge: acc.filter(contains).length ? Math.min(...acc.filter(contains).map((l) => l[1])) : null,
    smallestStepAwayFromEdges: free.filter((l) => !near(l, 600)).length ? Math.min(...free.filter((l) => !near(l, 600)).map((l) => l[1])) : null,
  };
}
const rows = [];
const shadows = level === 'E' ? ['ellipsoid', 'sphere', 'none'] : ['none'];
const primaryShadow = level === 'E' ? 'ellipsoid' : 'none';
// converged runs of each right-hand side, both environments
const conv = {};
for (const env of ['interp', 'full']) for (const sh of shadows) {
  const c = go(level, sh, CONV_TOL, env, true);
  const c14 = go(level, sh, 1e-14, env, true);
  conv[`${sh}|${env}`] = { run: c, check14: diff(c14, c.hourly) };
}
// level D, for the separation at level E
let convD = null;
if (level === 'E') {
  for (const env of ['interp', 'full']) { go('D', 'none', CONV_TOL, env, false); go('D', 'none', 1e-14, env, false); }
  convD = { interp: runs[key('D', 'none', CONV_TOL, 'interp', false)], full: runs[key('D', 'none', CONV_TOL, 'full', false)] };
}
const refD = traj.levels.D.states;
for (const sh of shadows) for (const tol of TOLS) for (const env of ['interp', 'full']) for (const ev of level === 'E' && sh !== 'none' ? [false, true] : [false]) {
  if (sh !== primaryShadow && !(tol === 1e-13 && env === 'interp') && !(tol === CONV_TOL)) continue;
  const r = go(level, sh, tol, env, ev);
  const c = compareX(r, ref);
  const cv = conv[`${sh}|${env}`].run;
  const row = { orbit, level, shadow: sh, tol, env, edges: ev ? 'located' : 'plain', ...c, boundR: bR, boundV: bV, ...factorOf(c),
    vsConverged: diff(r, cv.hourly), cost: r.cost, ms: r.ms, steps: stepStats(r, cv.edges), edgesFound: r.edges.length };
  if (level === 'E') {
    const rD = go('D', 'none', tol, env, false);
    // the radiation part: (this run - the same setting at level D) - (reference E - reference D)
    const rad = { end: r.end.map((x, j) => x - rD.end[j]), hourly: r.hourly.map((y, k) => y.map((x, j) => x - rD.hourly[k][j])) };
    const refRad = ref.map((y, k) => y.map((x, j) => x - refD[k][j]));
    row.levelD = { ...compareX(rD, refD) };
    row.radiationPartVsReference = diff(rad, refRad);
  }
  rows.push(row);
}
// the shadow: edges and times of the converged runs against the reference's own eclipse geometry
const shadowInfo = {};
if (level === 'E') for (const sh of ['ellipsoid', 'sphere']) {
  const c = conv[`${sh}|interp`].run;
  shadowInfo[sh] = { ...shadowTimes(c.edges, c.g0, span), edges: c.edges };
}
// the parts, at level E, on the converged runs (interpolated environment) and on the primary setting
let parts = null;
if (level === 'E') {
  const cE = conv['ellipsoid|interp'].run, cS = conv['sphere|interp'].run, cN = conv['none|interp'].run, cD = convD.interp;
  const refRad = ref.map((y, k) => y.map((x, j) => x - refD[k][j]));
  const minus = (a, b) => ({ end: a.end.map((x, j) => x - b.end[j]), hourly: a.hourly.map((y, k) => y.map((x, j) => x - b.hourly[k][j])) });
  parts = {
    convergedEllipsoidVsReference: diff(cE, ref),
    convergedSphereVsReference: diff(cS, ref),
    convergedRatio1VsReference: diff(cN, ref),
    sphereVsEllipsoid: diff(cS, cE.hourly),
    ratio1VsEllipsoid: diff(cN, cE.hourly),
    referenceEminusD: diff({ end: ref[ref.length - 1], hourly: ref }, refD),
    convergedDVsReferenceD: diff(cD, refD),
    radiationPartEllipsoid: diff(minus(cE, cD), refRad),
    radiationPartSphere: diff(minus(cS, cD), refRad),
    radiationPartRatio1: diff(minus(cN, cD), refRad),
    interpVsFullConverged: diff(cE, conv['ellipsoid|full'].run.hourly),
    convergedOrekitSunMoonVsReference: diff(go('E', 'ellipsoid', CONV_TOL, 'okSM', true), ref),
    convergedOrekitSunMoonFrameVsReference: diff(go('E', 'ellipsoid', CONV_TOL, 'okSMF', true), ref),
    convergedDOrekitSunMoonVsReferenceD: diff(go('D', 'none', CONV_TOL, 'okSM', false), refD),
    convergedDOrekitSunMoonFrameVsReferenceD: diff(go('D', 'none', CONV_TOL, 'okSMF', false), refD),
  };
} else {
  const cG = conv['none|interp'].run;
  parts = { convergedVsReference: diff(cG, ref), interpVsFullConverged: diff(cG, conv['none|full'].run.hourly),
    convergedOrekitSunMoonVsReference: diff(go('G', 'none', CONV_TOL, 'okSM', false), ref),
    convergedOrekitSunMoonFrameVsReference: diff(go('G', 'none', CONV_TOL, 'okSMF', false), ref),
    convergedDVsReferenceD: diff(go('D', 'none', CONV_TOL, 'interp', false), refD),
    referenceGminusD: diff({ end: ref[ref.length - 1], hourly: ref }, refD) };
}
const convChecks = Object.fromEntries(Object.entries(conv).map(([k, v]) => [k, v.check14]));
mkdirSync('rows', { recursive: true });
writeFileSync(`rows/${orbit}-${level}.json`, JSON.stringify({ orbit, level, bound: [bR, bV], noise: traj.levels[level].noise, convTol: CONV_TOL, convChecks, shadow: shadowInfo, parts, rows }, null, 1));
const g = (x) => (x == null ? '-' : x.toExponential(2));
for (const r of rows) console.log(`${orbit} ${level} ${r.shadow.padEnd(9)} ${r.tol} ${r.env.padEnd(6)} ${r.edges.padEnd(7)} end ${g(r.drEnd)} ${g(r.dvEnd)} hr ${g(r.maxHourlyDr)} ${g(r.maxHourlyDv)} factor ${g(r.factor)} conv ${g(r.vsConverged.drEnd)} rej ${r.steps.rejected} (${r.steps.rejectedOverAnEdge} over an edge) minh ${g(r.steps.smallestStep)} ${r.ms.toFixed(0)} ms`);
console.log('convergence checks (1e-14 against 1e-15, located):', JSON.stringify(convChecks));
console.log('shadow', JSON.stringify(Object.fromEntries(Object.entries(shadowInfo).map(([k, v]) => [k, { pen: v.penumbraTime, umb: v.umbra.time, n: v.shadow.crossings }]))));

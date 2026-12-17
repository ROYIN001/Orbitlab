// OE-7 Task 4's gate: the module under the gate against e7-gate.json (make_gate.py) and against this session's own
// coding of the job (device.mjs) on the held-out requests of cases-job.mjs. All made before the module.
//   MODULE_REPO=<work tree> node run_gate.mjs            the module of that tree
//   MODULE_REPO=<main> STANDIN=<folder> node run_gate.mjs   a stand-in's typed.mjs and job.mjs in place of the module (the dry run)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { expected, intervalOf } from './device.mjs'; import { requests } from './cases-job.mjs';
const repo = path.resolve(process.env.MODULE_REPO), here = path.resolve('.'), standin = process.env.STANDIN;
// The entry and its bundle go to a folder of the system's own, not beside this file: a .ts file under tests/ is type-checked.
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'oe7-gate-'));
const from = (file) => JSON.stringify(path.join(repo, file));
fs.writeFileSync(path.join(work, 'entry7.ts'), [
  `export { transitionMatrices } from ${from('src/astro/tools/transition')};`, `export { carryCovariance, curveOf } from ${from('src/astro/tools/covariance')};`,
  `export { eopAt, jd2, utcToTai } from ${from('src/astro/base/time')};`, `export { temeToGcrfState } from ${from('src/astro/propagate/core')};`,
  `export { utcAfter } from ${from('src/astro/propagate/environment')};`, `export { isoOf } from ${from('src/astro/tools/calendar')};`,
  `export { ECSS_LEVELS } from ${from('src/astro/base/activity')};`, `export { EGM2008_20 } from ${from('src/astro/base/egm2008-20')};`,
  `export { parseTle } from ${from('src/orbit/tle')};`, `export { sgp4, satrecFrom, minutesSinceEpoch } from ${from('src/orbit/sgp4')};`,
  `export { historyOf } from ${from('src/orbit/oe-history')};`,
  ...(standin ? [] : [`export { typedFirst } from ${from('src/astro/tools/typed')};`, `export { carryUncertainty } from ${from('src/orbit/oe-uncertainty')};`,
    `export { HOURS, intervalOf } from ${from('src/orbit/oe-uncertainty-data')};`]), ''].join('\n'));
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(work, 'entry7.ts'), '--format', 'esm', '--file', path.join(work, 'mod7.mjs')], { cwd: repo, stdio: ['ignore', 'ignore', 'inherit'] });
const m = await import(path.join(work, 'mod7.mjs'));
const mod = standin ? { ...(await import(path.resolve(standin, 'typed.mjs'))), ...(await import(path.resolve(standin, 'job.mjs'))) } : m;
const { typedFirst, carryUncertainty } = mod;
const G = JSON.parse(fs.readFileSync(path.join(here, 'e7-gate.json'), 'utf8'));
let bad = 0; const W = {}; const fail = (text) => { bad++; if (bad < 60) console.log('FAIL', text); };
const note = (k, v, where) => { if (!(k in W) || !(v <= W[k].v)) W[k] = { v, where }; };
const st = (s) => ({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } });
const field = (oblate) => ({ gm: G.field.gm, radius: G.field.radius, j2: oblate ? G.field.j2 : 0 });
if (!Object.is(G.field.j2, -Math.sqrt(5) * m.EGM2008_20.c[3]) || G.field.gm !== m.EGM2008_20.gm || G.field.radius !== m.EGM2008_20.radius) fail('the gate\'s field is not the app\'s');

// A. the engine on held-out states and figures, against 50 digits (row Y1's bounds by kind, row Y2's properties)
const BOUND = { ordinary: 1e-12, thin: 1e-12, long: 1e-6 };
G.cases.forEach((c, index) => {
  const p = typedFirst(c.typed.slice(0, 3), c.typed[3], st(c.state), field(c.oblate)); const where = `${index} ${c.kind}`;
  if (!Array.isArray(p) || p.length !== 36) return fail(`${where}: not 36 numbers`);
  let worst = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const s = Math.sqrt(c.covariance[7 * i] * c.covariance[7 * j]), d = Math.abs(p[6 * i + j] - c.covariance[6 * i + j]);
    worst = Math.max(worst, s > 0 ? d / s : d === 0 ? 0 : Infinity);
    if (!Object.is(p[6 * i + j], p[6 * j + i])) fail(`${where}: not symmetric at ${i},${j}`);
  }
  note(`A entries, ${c.kind}`, worst / BOUND[c.kind], where); if (!(worst <= BOUND[c.kind])) fail(`${where}: entries ${worst} over ${BOUND[c.kind]}`);
  let block = 0;
  for (let i = 0; i < 3; i++) { if (!(p[7 * i] >= 0) || !(p[7 * (i + 3)] >= 0)) fail(`${where}: a negative diagonal`); block = Math.max(block, Math.abs(Math.sqrt(p[7 * i]) / c.typed[i] - 1));
    for (let j = 0; j < i; j++) block = Math.max(block, Math.abs(p[6 * i + j]) / (c.typed[i] * c.typed[j])); }
  note('A position block', block / 1e-14, where); if (!(block <= 1e-14)) fail(`${where}: position block ${block} off the typed figures`);
});
// B. the closed form at whole revolutions with a Kepler flight's matrix of 50 digits (rows Y3 and Y4)
G.flights.forEach((f) => {
  const c = G.cases[f.case], start = st(c.state), p = typedFirst(c.typed.slice(0, 3), c.typed[3], start, field(false));
  const got = m.carryCovariance(p, f.matrix, st(f.end), start).sigmas; const b = f.kind === 'thin' ? 0.1 : 1e-6;
  const off = Math.max(...[0, 1, 2].map((i) => Math.abs(got[i] / f.closed[i] - 1)));
  note(`B closed form, ${f.kind}`, off / b, `case ${f.case}, ${f.revolutions} revolutions`); if (!(off <= b)) fail(`flight of case ${f.case}, ${f.revolutions} revolutions: ${off} over ${b}`);
});
// C. refusals on a held-out state, each after a good call
{ const c = G.cases[17], good = () => typedFirst(c.typed.slice(0, 3), c.typed[3], st(c.state), field(true)), before = good();
  const s = c.state, bads = [
    ['a state not bound', () => typedFirst([50, 60, 70], 10, st([s[0], s[1], s[2], 1.5 * s[3], 1.5 * s[4], 1.5 * s[5]]), field(true))],
    ['velocity along the radius', () => typedFirst([50, 60, 70], 10, st([s[0], s[1], s[2], s[0] / 4096, s[1] / 4096, s[2] / 4096]), field(true))],
    ['a sigma under 0', () => typedFirst([50, -3, 70], 10, st(s), field(true))], ['a growth NaN', () => typedFirst([50, 60, 70], NaN, st(s), field(true))],
    ['four sigmas', () => typedFirst([50, 60, 70, 80], 10, st(s), field(true))], ['gm under 0', () => typedFirst([50, 60, 70], 10, st(s), { ...field(true), gm: -1 })],
    ['a state with NaN', () => typedFirst([50, 60, 70], 10, st([s[0], NaN, s[2], s[3], s[4], s[5]]), field(true))], ['radius infinite', () => typedFirst([50, 60, 70], 10, st(s), { ...field(true), radius: Infinity })]];
  for (const [name, call] of bads) { let out; try { out = call(); } catch (e) { fail(`C ${name}: threw ${e.message}`); continue; }
    if (!Array.isArray(out) || out.length !== 36 || !out.every(Number.isNaN)) fail(`C ${name}: not 36 NaN`);
    if (good().some((v, i) => !Object.is(v, before[i]))) fail(`C ${name}: the good call after it changed`); }
  const zero = typedFirst([0, 0, 0], 0, st(s), field(true)); if (!zero.every((v) => v === 0)) fail('C zeros: not 36 zeros'); }
// D. the job on held-out requests against this session's own coding
const JOB = Number(process.env.JOB_BOUND ?? 1e-8);   // typed figures: two codings of the columns in doubles, carried; fixed by the dry run before the module
const rel = (a, b) => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(b), 1e-300));
for (const request of requests(m, repo)) {
  const { label, ...p } = request; const t0 = Date.now(); const calls = [];
  let got, want; try { want = expected(m, p); got = carryUncertainty(p, (f) => calls.push(f)); } catch (e) { fail(`D ${label}: threw ${e.message}`); continue; }
  const isHistory = !('sigmas' in p.first); const b = isHistory ? 1e-12 : JOB; let worst = 0, same = true;
  if (got.interval !== want.interval || got.interval !== intervalOf(p.hours)) fail(`D ${label}: interval ${got.interval}`);
  if (got.quality !== 'none') fail(`D ${label}: quality ${got.quality}`);
  if (got.rows.length !== want.rows.length) { fail(`D ${label}: ${got.rows.length} rows against ${want.rows.length}`); continue; }
  if (want.rows.length ? !(rel(got.period, want.period) <= 1e-12) : got.period !== 0) fail(`D ${label}: period ${got.period} against ${want.period}`);
  got.rows.forEach((row, i) => { const w = want.rows[i];
    if (row.t !== w.t || row.utc !== w.utc) fail(`D ${label}: row ${i} at ${row.t} ${row.utc}, wanted ${w.t} ${w.utc}`);
    for (const key of ['linear', 'rates', 'curved']) for (let k = 0; k < 3; k++) { const d = rel(row[key][k], w[key][k]); worst = Math.max(worst, d); same &&= Object.is(row[key][k], w[key][k]); }
    const di = Math.abs(row.inward - w.inward) / Math.max(Math.abs(w.inward), 1e-6 * w.linear[1]), ds = rel(row.size, w.size); worst = Math.max(worst, di, ds); same &&= Object.is(row.inward, w.inward) && Object.is(row.size, w.size); });
  note(`D rows, ${isHistory ? 'history' : 'typed'}`, worst / b, label); if (!(worst <= b)) fail(`D ${label}: rows ${worst} over ${b}`);
  if (isHistory) { const h = got.history, w = want.history;
    if (!h || h.used !== w.used || !Object.is(h.days, w.days) || !Object.is(h.size, w.size) || [0, 1, 2].some((k) => !Object.is(h.sigmas[k], w.sigmas[k]) || !Object.is(h.mean[k], w.mean[k])) || Object.keys(w.left).some((k) => h.left[k] !== w.left[k]) || Object.keys(h.left).length !== 4) fail(`D ${label}: history differs`);
  } else if (got.history !== null) fail(`D ${label}: history is not null`);
  if (want.rows.length) { if (!calls.length || calls.at(-1) !== 1 || calls.some((f, i) => !(f > 0 && f <= 1) || (i && f < calls[i - 1]))) fail(`D ${label}: progress ${calls.length} calls, last ${calls.at(-1)}`); }
  else if (calls.length) fail(`D ${label}: progress called on a short reply`);
  console.log(`   ${label}: ${got.rows.length} rows, worst ${worst.toExponential(2)}${same ? ', the same doubles' : ''}, used ${got.history ? got.history.used : '-'}, period ${got.period.toFixed(3)} s, ${((Date.now() - t0) / 1e3).toFixed(1)} s for both`);
  if (got.rows.length) { const a = got.rows[0], z = got.rows.at(-1); console.log(`      first ${a.linear.map((x) => x.toPrecision(6)).join(' / ')} m; last ${z.linear.map((x) => x.toPrecision(6)).join(' / ')} m, curved ${z.curved.map((x) => x.toPrecision(6)).join(' / ')}, inward ${z.inward.toPrecision(4)}, size ${z.size.toPrecision(4)}`); }
}
console.log('failures', bad);
for (const k of Object.keys(W).sort()) console.log(`${k}: ${W[k].v.toPrecision(3)} of its bound (${W[k].where})`);
process.exit(bad ? 1 : 0);

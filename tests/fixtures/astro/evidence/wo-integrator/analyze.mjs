// Gathers sweep/*.json, verify.json, evalcost.json and longrun.json into results.json, and prints the tables
// of report.md (as Markdown) to tables.md.
//   node analyze.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { ORBITS, LEVELS, dist } from './lib.mjs';

const rd = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const sweeps = [];
for (const o of ORBITS) for (const l of LEVELS) { const p = `./sweep/${o}-${l}.json`; if (existsSync(new URL(p, import.meta.url))) sweeps.push(rd(p)); }
const rows = sweeps.flatMap((s) => s.results);
// the upper neighbour of DOP853's grid, run afterwards (sweep-extra/, --only=dop853 --tols=1e-14)
for (const o of ORBITS) for (const l of LEVELS) { const p = `./sweep-extra/${o}-${l}.json`; if (existsSync(new URL(p, import.meta.url))) rows.push(...rd(p).results); }
const key = (r) => `${r.method}|${r.N ?? r.param}`;
const label = (r) => r.N !== undefined ? `${r.method} h = Tp/${r.N}` : `${r.method} tol ${r.param}`;

// the interpolated environment's own error: the same method and setting, interp against full
for (const r of rows) if (r.env === 'interp') {
  const f = rows.find((q) => q.env === 'full' && q.orbit === r.orbit && q.level === r.level && q.method === r.method && q.param === r.param);
  r.interpVsFull = f ? { drEnd: dist(r.end, f.end, 0), dvEnd: dist(r.end, f.end, 3) } : null;
}
const worst = (r) => Math.max(r.factorR, r.factorV, r.factorHourlyR ?? 0);
const evals = (r) => r.cost.acc;   // accelerations; environments are counted apart
const fmt = (x, d = 2) => (x === null || x === undefined ? '-' : Math.abs(x) >= 1e-2 && Math.abs(x) < 1e4 ? Number(x.toPrecision(d + 1)).toString() : x.toExponential(d));

// candidates across all 24 rows
const cands = new Map();
for (const r of rows) {
  for (const env of ['full', 'interp']) {
    if (r.env !== env && !(r.level === 'A' && r.env === 'full' && env === 'interp')) continue;
    if (env === 'interp' && r.method === 'dp54-app') continue;
    const k = `${key(r)}|${env}`;
    if (!cands.has(k)) cands.set(k, { key: k, label: label(r) + (env === 'interp' ? ', env interpolated' : ''), method: r.method, env, rows: [] });
    cands.get(k).rows.push(r);
  }
}
const candList = [...cands.values()].map((c) => {
  const n = c.rows.length;
  const met = c.rows.filter((r) => r.meets).length;
  const w = Math.max(...c.rows.map(worst));
  const timeS = c.rows.reduce((s, r) => s + r.time.medianMs, 0) / 1000;
  const timeD = c.rows.filter((r) => r.level === 'D').reduce((s, r) => s + r.time.medianMs, 0) / 1000;
  const scatter = Math.max(...c.rows.map((r) => (r.time.maxMs - r.time.minMs) / r.time.medianMs));
  const acc = c.rows.reduce((s, r) => s + r.cost.acc, 0), env = c.rows.reduce((s, r) => s + r.cost.env, 0);
  const missed = c.rows.filter((r) => !r.meets).map((r) => `${r.orbit} ${r.level} x${fmt(worst(r), 1)}`);
  return { ...c, rows: undefined, rowKeys: c.rows.map((r) => `${r.orbit}-${r.level}`), n, met, worstFactor: w, timeS, timeDS: timeD, scatter, acc, envCount: env, missed };
});
candList.sort((p, q) => p.timeS - q.timeS);
const meetingAll = candList.filter((c) => c.n === 24 && c.met === 24);

let md = '';
const line = (s = '') => { md += s + '\n'; };
// ---------------------------------------------------------------- table: every candidate over the 24 rows
line('### Every setting over the 24 rows (six orbits, levels A to D)');
line();
line('Worst factor: the largest of |dr| end / bound, |dv| end / bound and the largest hourly |dr| / position bound, over the 24 rows (1 or less is inside). Time: the sum over the 24 rows of the median of five runs. Scatter: the largest (slowest - fastest) / median of any one row.');
line();
line('| Setting | Rows met | Worst factor | Accelerations | Environments | Time, 24 rows (s) | Time, the 6 rows D (s) | Scatter | Rows missed (factor) |');
line('|---|---|---|---|---|---|---|---|---|');
const order = ['dp54-app', 'dop853', 'gl10', 'ms-k8', 'ms-k10', 'ms-k12'];
const sorted = [...candList].sort((p, q) => order.indexOf(p.method) - order.indexOf(q.method) || (p.env > q.env ? 1 : p.env < q.env ? -1 : 0) || p.key.localeCompare(q.key, 'en', { numeric: true }));
for (const c of sorted) {
  line(`| ${c.label} | ${c.met} / ${c.n} | ${fmt(c.worstFactor)} | ${c.acc.toLocaleString('en')} | ${c.envCount.toLocaleString('en')} | ${c.timeS.toFixed(2)} | ${c.timeDS.toFixed(2)} | ${(100 * c.scatter).toFixed(0)} % | ${c.missed.length > 6 ? c.missed.slice(0, 6).join('; ') + `; and ${c.missed.length - 6} more` : c.missed.join('; ')} |`);
}
line();

// ---------------------------------------------------------------- the row-by-row tables for chosen settings
function rowTable(title, pick) {
  line(`### ${title}`);
  line();
  line('| Orbit | Level | |dr| end (m) | |dv| end (m/s) | Largest hourly |dr| (m) | Bound (m, m/s) | Factor | From converged run (m) | Accelerations | Environments | Hourly instants | Time (ms, median; range) |');
  line('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const o of ORBITS) for (const l of LEVELS) {
    const r = rows.find((q) => q.orbit === o && q.level === l && pick(q));
    if (!r) continue;
    let how = '-';
    if (r.method === 'dp54-app') how = `chain of hourly calls: ${r.cost.chain.acc.toLocaleString('en')} more evaluations`;
    else if (r.method === 'dop853') how = `dense output, ${r.cost.denseCalls} x 3 evaluations (included)`;
    else how = `steps land on the hour (h = ${r.param} s)`;
    line(`| ${o} | ${l} | ${fmt(r.drEnd)} | ${fmt(r.dvEnd)} | ${fmt(r.maxHourlyDr)} | ${fmt(r.boundR)}, ${fmt(r.boundV)} | ${fmt(worst(r))}${r.meets ? '' : ' **missed**'} | ${fmt(r.vsConverged?.drEnd)} | ${r.cost.acc.toLocaleString('en')} | ${r.cost.env.toLocaleString('en')} | ${how} | ${r.time.medianMs.toFixed(1)}; ${r.time.minMs.toFixed(1)} to ${r.time.maxMs.toFixed(1)} |`);
  }
  line();
}
rowTable('(b) DOP853, tolerance 1e-13, environment interpolated (the cheapest setting that meets all 24 rows)', (q) => (q.method === 'dop853' && q.param === 1e-13 && (q.env === 'interp' || (q.level === 'A' && q.env === 'full'))));
rowTable('(b) DOP853, tolerance 1e-13, environment at every stage', (q) => q.method === 'dop853' && q.param === 1e-13 && q.env === 'full');
rowTable('(b) DOP853, tolerance 1e-12 (the lower neighbour), environment at every stage', (q) => q.method === 'dop853' && q.param === 1e-12 && q.env === 'full');
rowTable('(d) Adams-Stormer PECE k = 8, h = Tp/48, environment at every stage', (q) => q.method === 'ms-k8' && q.N === 48 && q.env === 'full');
rowTable('(c) Gauss-Legendre 10, h = Tp/6, environment at every stage', (q) => q.method === 'gl10' && q.N === 6 && q.env === 'full');
for (const tol of [1e-10, 1e-12, 1e-13, 1e-14]) rowTable(`(a) Today's Dormand-Prince 5(4) loop, tolerance ${tol}`, (q) => q.method === 'dp54-app' && q.param === tol);

// ---------------------------------------------------------------- level A against Kepler
line('### Level A against keplerUniversal (same GM, 3.986004415e14): the integrator alone');
line();
const kepSettings = [...new Set(rows.filter((r) => r.level === 'A').map(key))];
line('| Setting | ' + ORBITS.join(' | ') + ' |');
line('|---|' + ORBITS.map(() => '---').join('|') + '|');
for (const k of kepSettings.sort((p, q) => order.indexOf(p.split('|')[0]) - order.indexOf(q.split('|')[0]) || p.localeCompare(q, 'en', { numeric: true }))) {
  const rs = ORBITS.map((o) => rows.find((r) => r.orbit === o && r.level === 'A' && key(r) === k));
  line(`| ${label(rs.find(Boolean))} | ` + rs.map((r) => (r ? `${fmt(r.vsKepler.drEnd)} (hr ${fmt(r.vsKepler.maxHourlyDr)})` : '-')).join(' | ') + ' |');
}
line();
line('Each cell: |dr| at the end of the span against Kepler (m), and in brackets the largest hourly |dr| against Kepler. Level A\'s bound is 3e-3 m.');
line();

// ---------------------------------------------------------------- the force-model floor
line('### The converged run of the same right-hand side against the reference (what no integrator can remove)');
line();
line('| Orbit | Level | Step (s) | |dr| end (m) | |dv| end (m/s) | Largest hourly |dr| | Bound | Share of the position bound | Check: step against twice the step (m) |');
line('|---|---|---|---|---|---|---|---|---|');
for (const s of sweeps) {
  const c = s.converged.full; if (!c) continue;
  const [bR, bV] = [s.results[0].boundR, s.results[0].boundV];
  line(`| ${s.orbit} | ${s.level} | ${c.step} | ${fmt(c.vsRef.drEnd)} | ${fmt(c.vsRef.dvEnd)} | ${fmt(c.vsRef.maxHourlyDr)} | ${fmt(bR)}, ${fmt(bV)} | ${(100 * c.vsRef.drEnd / bR).toFixed(0)} % | ${fmt(c.check.drEnd)} |`);
}
line();

// ---------------------------------------------------------------- the interpolated environment's own error
line('### The interpolated environment (item 3 variant): its own effect on the end state');
line();
line('|end with the environment interpolated - end with it evaluated at every stage|, same method and setting, largest over the settings that met their row with the full environment; and the largest change of the factor against the bound.');
line();
line('| Orbit | Level | Largest |dr| change (m) | Largest |dv| change (m/s) | Position bound (m) | Change / bound |');
line('|---|---|---|---|---|---|');
for (const o of ORBITS) for (const l of ['B', 'C', 'D']) {
  const rs = rows.filter((r) => r.orbit === o && r.level === l && r.env === 'interp' && r.interpVsFull);
  const good = rs.filter((r) => rows.find((q) => q.env === 'full' && q.orbit === o && q.level === l && q.method === r.method && q.param === r.param)?.meets);
  if (!good.length) continue;
  const mdr = Math.max(...good.map((r) => r.interpVsFull.drEnd)), mdv = Math.max(...good.map((r) => r.interpVsFull.dvEnd));
  line(`| ${o} | ${l} | ${fmt(mdr)} | ${fmt(mdv)} | ${fmt(good[0].boundR)} | ${fmt(mdr / good[0].boundR)} |`);
}
line();

const out = {
  note: 'Measured on this machine under Node; see report.md. rows: every run; candidates: each setting over the 24 rows.',
  node: process.version,
  verify: existsSync(new URL('./verify.json', import.meta.url)) ? rd('./verify.json') : null,
  evalCost: existsSync(new URL('./evalcost.json', import.meta.url)) ? rd('./evalcost.json') : null,
  longRun: existsSync(new URL('./longrun.json', import.meta.url)) ? rd('./longrun.json') : null,
  converged: sweeps.map((s) => ({ orbit: s.orbit, level: s.level, Tp: s.Tp, ...s.converged })),
  candidates: candList,
  cheapestMeetingAll: meetingAll.slice(0, 5).map((c) => ({ label: c.label, timeS: c.timeS, acc: c.acc, env: c.envCount, worstFactor: c.worstFactor })),
  rows: rows.map((r) => ({ ...r, end: r.end })),
};
writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
writeFileSync(new URL('./tables.md', import.meta.url), md);
console.log(`rows ${rows.length}, sweeps ${sweeps.length}`);
console.log('cheapest meeting all 24 rows:');
for (const c of meetingAll.slice(0, 12)) console.log(`  ${c.label.padEnd(44)} ${c.timeS.toFixed(2)} s (D rows ${c.timeDS.toFixed(2)} s), acc ${c.acc}, env ${c.envCount}, worst ${fmt(c.worstFactor)}`);
export { rowTable };

// Writes j2second.json beside itself: the Cowell side of PA-P Task 6, J2 at second order in the mean method
// (docs/development/reports/PA-P-propagator.md, "Task 6: J2 at second order and the direct pins, the checks"), made with
// the app's Cowell core alone. Read by tests/astro-propagate-nature.test.ts (Z7, Z8).
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_j2second.mjs
// It bundles the front and the core of src/astro/propagate with the repository's rolldown, as make_critical.mjs does,
// and runs only the core and the front's Cowell method from an osculating state. About forty minutes. Nothing is random.
//
//   Z7: seven orbits drag-free under J2 alone (`propagateCowell`, field 2×0) over 60 days from the Kepler state of their
//       elements (TEME of JD 2460389.5 + 0.5): the critical inclination 63.4°, perigee 300 km, e 0.05, 0.1, 0.2 at ω 45°,
//       e 0.2 at ω 135° and at ω 90°; and the controls 51.6°, perigee 300 km, e 0.1, ω 45°, and 98°, perigee 300 km,
//       e 0.02, ω 45°. The osculating e cos ω, e sin ω, i and perigee radius a(1 − e) (TEME of each instant) averaged over
//       96 instants of one revolution: the first (from 0), the last (ending at 60 days), and each moved forward by a
//       quarter revolution (`first+`, `last+`), for the change and its noise.
//   Z8: lifetimes through the front's Cowell method (state 'osculating', `untilDown`, default tolerance, no Earth
//       orientation), 100 kg, C_D 2.2, C_R 1.3, ECSS moderate, the whole field (J2 and the field beyond it to 20×20) and
//       drag, no Sun, Moon or radiation pressure, perigee 300 km, node 0, mean anomaly 0, over at most twelve years:
//       63.4° at e 0.1 (2 m²) and e 0.2 (8 m²) at ω 45°, 135°, 225°, 315°; 63.4°, e 0.2, ω 225° with 4 m² (the long case);
//       62° and 65° at e 0.2 (8 m²), ω 45° and 225°. And, for the pre-check of how much of the miss is J2's own, two
//       cases under J2 alone (j3j4 off): 63.4°, e 0.1, ω 225°, 2 m²; 63.4°, e 0.2, ω 225°, 8 m².
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../../../..');
const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src'], { cwd: ROOT, encoding: 'utf8' }).trim();
if (dirty) throw new Error(`src has uncommitted changes; the fixture must come from a commit:\n${dirty}`);

const scratch = mkdtempSync(join(tmpdir(), 'make-j2second-'));
const entry = join(scratch, 'entry.ts');
const at = (p) => JSON.stringify(resolve(ROOT, p));
writeFileSync(entry, [
  `export { propagate, stateAt, elementsOf } from ${at('src/astro/propagate/front.ts')};`,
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
const app = await import(pathToFileURL(out).href);
rmSync(scratch, { recursive: true, force: true });

const DEG = Math.PI / 180, R = 6378137, GM = app.EGM2008_20.gm;
const EPOCH = { a: 2460389.5, b: 0.5 };
const elementsAt = (hp, e, iDeg, wDeg) => ({ a: (R + hp) / (1 - e), e, i: iDeg * DEG, raan: 0, argp: wDeg * DEG, M: 0 });
const t0all = performance.now();

// ---- Z7
const SPAN = 60 * 86400, N = 96;
const Z7 = [
  ['crit-e0.05-w45', 63.4, 0.05, 45], ['crit-e0.1-w45', 63.4, 0.1, 45], ['crit-e0.2-w45', 63.4, 0.2, 45],
  ['crit-e0.2-w135', 63.4, 0.2, 135], ['crit-e0.2-w90', 63.4, 0.2, 90],
  ['ctrl-i51.6-e0.1-w45', 51.6, 0.1, 45], ['ctrl-i98-e0.02-w45', 98, 0.02, 45],
];
const z7 = [];
for (const [id, iDeg, e, wDeg] of Z7) {
  const elements = elementsAt(300e3, e, iDeg, wDeg);
  const { r: r0, v: v0 } = app.stateAt(elements, 0);
  const T = 2 * Math.PI * Math.sqrt(elements.a ** 3 / GM);
  const windows = { first: 0, last: SPAN - T, 'first+': T / 4, 'last+': SPAN - T + T / 4 };
  const marks = [];
  for (const [name, from] of Object.entries(windows)) for (let k = 0; k < N; k++) marks.push({ t: from + (k * T) / N, name });
  marks.sort((p, q) => p.t - q.t);
  const sums = Object.fromEntries(Object.keys(windows).map((n) => [n, { ex: 0, ey: 0, i: 0, rp: 0 }]));
  const start = app.temeToGcrfState({ r: { x: r0[0], y: r0[1], z: r0[2] }, v: { x: v0[0], y: v0[1], z: v0[2] } }, EPOCH, app.zeroEop);
  const t0 = performance.now();
  app.propagateCowell(start.r, start.v, EPOCH, {
    forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1, srpArea: 0, cr: 0, dragArea: 0, cd: 0 }, eop: app.zeroEop, times: marks.map((m) => m.t), recordShadow: false,
    onState: (k, s) => {
      const t = app.gcrfToTemeState(s, { a: EPOCH.a, b: EPOCH.b + marks[k].t / 86400 }, app.zeroEop);
      const el = app.elementsOf([t.r.x, t.r.y, t.r.z], [t.v.x, t.v.y, t.v.z]);
      const w = sums[marks[k].name];
      w.ex += el.e * Math.cos(el.argp); w.ey += el.e * Math.sin(el.argp); w.i += el.i; w.rp += el.a * (1 - el.e);
      return undefined;
    },
  });
  const averages = Object.fromEntries(Object.entries(sums).map(([n, w]) => [n, { ex: w.ex / N, ey: w.ey / N, i: w.i / N, rp: w.rp / N }]));
  const ch = (last, first) => Object.fromEntries(['ex', 'ey', 'i', 'rp'].map((k) => [k, averages[last][k] - averages[first][k]]));
  const c0 = ch('last', 'first'), c1 = ch('last+', 'first+');
  const mag = (n) => Math.hypot(averages[n].ex, averages[n].ey);
  const dE0 = mag('last') - mag('first'), dE1 = mag('last+') - mag('first+');
  console.log(`Z7 ${id} (${((performance.now() - t0) / 1000).toFixed(1)} s): ` + ['ex', 'ey', 'i', 'rp'].map((k) => `${k} ${c0[k].toExponential(4)} (noise ${Math.abs(c0[k] - c1[k]).toExponential(2)})`).join(', ') + `, |e| ${dE0.toExponential(4)} (noise ${Math.abs(dE0 - dE1).toExponential(2)})`);
  z7.push({ id, elements, r0, v0, period: T, averages });
}

// ---- Z8
const FORCES = { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false };
const Z8 = [];
for (const w of [45, 135, 225, 315]) Z8.push({ iDeg: 63.4, e: 0.1, wDeg: w, area: 2, j3j4: true });
for (const w of [45, 135, 225, 315]) Z8.push({ iDeg: 63.4, e: 0.2, wDeg: w, area: 8, j3j4: true });
Z8.push({ iDeg: 63.4, e: 0.2, wDeg: 225, area: 4, j3j4: true });
for (const iDeg of [62, 65]) for (const w of [45, 225]) Z8.push({ iDeg, e: 0.2, wDeg: w, area: 8, j3j4: true });
Z8.push({ iDeg: 63.4, e: 0.1, wDeg: 225, area: 2, j3j4: false });
Z8.push({ iDeg: 63.4, e: 0.2, wDeg: 225, area: 8, j3j4: false });
const DURATION = 12 * 365.25 * 86400;
const z8 = [];
for (const c of Z8) {
  const elements = elementsAt(300e3, c.e, c.iDeg, c.wDeg);
  const { r: r0, v: v0 } = app.stateAt(elements, 0);
  const spacecraft = { mass: 100, area: c.area, cd: 2.2, cr: 1.3 };
  const id = `e${c.e}-hp300-i${c.iDeg}-w${c.wDeg}-A${c.area}${c.j3j4 ? '' : '-j2only'}`;
  const t0 = performance.now();
  const res = app.propagate(r0, v0, EPOCH, {
    method: 'cowell', state: 'osculating', duration: DURATION, untilDown: true,
    forces: { ...FORCES, j3j4: c.j3j4, activity: app.ECSS_LEVELS.moderate }, spacecraft,
  });
  const seconds = (performance.now() - t0) / 1000;
  console.log(`Z8 ${id}: Cowell ${res.lifetime === null ? 'up' : (res.lifetime / 86400).toFixed(3) + ' d'}, ${res.steps} steps, ${seconds.toFixed(1)} s`);
  z8.push({ id, j3j4: c.j3j4, elements, spacecraft, r0, v0, cowell: { lifetime: res.lifetime, steps: res.steps, seconds: Math.round(seconds) } });
}
console.log(`all runs in ${((performance.now() - t0all) / 1000).toFixed(0)} s`);

const file = {
  about: 'The Cowell side of PA-P Task 6 (docs/development/reports/PA-P-propagator.md, "Task 6: J2 at second order and the direct pins, the checks"), written by make_j2second.mjs beside this file at commit `base` with the Cowell core alone. `z7`: seven drag-free orbits under J2 alone (field 2×0) from the Kepler state `r0`, `v0` of `elements` (TEME of `epoch`; m, m/s, rad), the osculating e cos ω, e sin ω, i and a(1 − e) averaged over 96 instants of one revolution of `period` s: `first` from 0, `last` ending at 60 days, and both moved forward a quarter revolution (`first+`, `last+`). `z8`: lifetimes of the front\'s Cowell method from the osculating state, `untilDown`, the whole field (or J2 alone where `j3j4` is false) and NRLMSISE-00 drag at ECSS moderate activity, over at most twelve years (`lifetime` s, null if it stayed up; `seconds` wall time).',
  base, epoch: EPOCH, span: SPAN, duration: DURATION, z7, z8,
};
writeFileSync(resolve(here, 'j2second.json'), JSON.stringify(file, null, 1) + '\n');
const back = JSON.parse(readFileSync(resolve(here, 'j2second.json'), 'utf8'));
if (JSON.stringify(back) !== JSON.stringify(file)) throw new Error('j2second.json does not read back as written');
console.log(`wrote j2second.json, base ${base}`);

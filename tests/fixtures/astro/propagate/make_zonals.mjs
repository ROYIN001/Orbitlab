// Writes zonals.json beside itself: the Cowell side of PA-P Task 5, the zonals beyond J2 in the mean method
// (docs/development/reports/PA-P-propagator.md, "Task 5: the zonals beyond J2, the checks"), made with the app's
// Cowell core alone. Read by tests/astro-propagate-nature.test.ts (Z2).
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_zonals.mjs
// It bundles the core of src/astro/propagate with the repository's rolldown, as make_nature.mjs does. About
// fifteen minutes, or one with --z2-only, which keeps Z0 (and its commit) from the present zonals.json. Nothing is random.
//
// What it does:
//   Z0 (pre-check, printed and stored): the critical orbit of critical.json (perigee 300 km, e = 0.05, 63.4°, perigee
//      argument 45° and 225°, 100 kg, 1 m², C_D 2.2, ECSS moderate, JD 2460389.5 + 0.5), `propagateCowell` with
//      NRLMSISE-00 drag and `stop: 'reentry'`, the field cut at 2×0, 3×0, 5×0, 7×0, 20×0 and 20×20: the lifetime and
//      the wall time of each run. It stops, writing nothing, if the 20×0 lifetime differs from the 20×20 one by more
//      than 1.5 % at either perigee argument (the orchestrating session's stop rule).
//   Z2 (stored): three orbits, drag-free over 30 days from the Kepler state of their elements (TEME of
//      JD 2460389.5 + 0.5): (a) perigee 350 km, e = 0.02, 51.6°, ω 90°; (b) the critical orbit at ω 45°; (c) a = R + 700 km,
//      e = 0.001, 98.19°, ω 90°. For the field at 20×0 and at 2×0, the osculating node (unwrapped), inclination,
//      e cos ω and e sin ω (TEME of each instant) averaged over 96 instants of one revolution ending at 30 days, and of one
//      ending a quarter revolution earlier (the noise of the increment).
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

const scratch = mkdtempSync(join(tmpdir(), 'make-zonals-'));
const entry = join(scratch, 'entry.ts');
const at = (p) => JSON.stringify(resolve(ROOT, p));
writeFileSync(entry, [
  `export { propagateCowell, gcrfToTemeState, temeToGcrfState } from ${at('src/astro/propagate/core.ts')};`,
  `export { elementsOf, stateAt } from ${at('src/astro/propagate/front.ts')};`,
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
const critical = JSON.parse(readFileSync(resolve(here, 'critical.json'), 'utf8'));
const toGcrf = (r, v, ep) => app.temeToGcrfState({ r: { x: r[0], y: r[1], z: r[2] }, v: { x: v[0], y: v[1], z: v[2] } }, ep, app.zeroEop);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// ---- Z0 (with --z2-only, kept from the present zonals.json with its commit)
const Z2_ONLY = process.argv.includes('--z2-only');
const previous = Z2_ONLY ? JSON.parse(readFileSync(resolve(here, 'zonals.json'), 'utf8')) : null;
const CUTS = [[2, 0], [3, 0], [5, 0], [7, 0], [20, 0], [20, 20]];
const z0 = previous ? previous.z0 : [];
for (const wDeg of previous ? [] : [45, 225]) {
  const o = critical.orbits.find((x) => x.id === `e0.05-hp300-i63.4-w${wDeg}`);
  const sc = critical.spacecraft;
  const start = toGcrf(o.r0, o.v0, critical.epoch);
  for (const [degree, order] of CUTS) {
    const t0 = performance.now();
    const run = app.propagateCowell(start.r, start.v, critical.epoch, {
      forces: { field: { degree, order }, sun: false, moon: false, radiation: false, drag: { model: 'msis', activity: app.ECSS_LEVELS.moderate } },
      body: { mass: sc.mass, srpArea: sc.area, cr: sc.cr, dragArea: sc.area, cd: sc.cd },
      eop: app.zeroEop, times: [0, critical.duration], stop: 'reentry', recordShadow: false,
    });
    const seconds = (performance.now() - t0) / 1000;
    console.log(`Z0 w ${wDeg} field ${degree}x${order}: ${run.lifetime === null ? 'up' : (run.lifetime / 86400).toFixed(3) + ' d'}, ${seconds.toFixed(1)} s`);
    z0.push({ argpDeg: wDeg, degree, order, lifetime: run.lifetime, steps: run.steps, seconds: Math.round(seconds) });
  }
}
for (const wDeg of [45, 225]) {
  const z = z0.filter((x) => x.argpDeg === wDeg);
  const a = z.find((x) => x.degree === 20 && x.order === 0).lifetime, b = z.find((x) => x.degree === 20 && x.order === 20).lifetime;
  const off = a / b - 1;
  console.log(`Z0 w ${wDeg}: 20x0 against 20x20 ${(100 * off).toFixed(2)} %`);
  if (Math.abs(off) > 0.015) { console.log('STOP: the zonals alone differ from the whole field by more than 1.5 %; nothing written'); process.exit(2); }
}

// ---- Z2
const END = 30 * 86400, N = 96;
const Z2 = [
  { id: 'e0.02-hp350-i51.6-w90', elements: { a: (R + 350e3) / 0.98, e: 0.02, i: 51.6 * DEG, raan: 0, argp: 90 * DEG, M: 0 } },
  { id: 'e0.05-hp300-i63.4-w45', elements: critical.orbits.find((x) => x.id === 'e0.05-hp300-i63.4-w45').elements },
  { id: 'e0.001-a700-i98.19-w90', elements: { a: R + 700e3, e: 0.001, i: 98.19 * DEG, raan: 0, argp: 90 * DEG, M: 0 } },
];
const z2 = [];
for (const o of Z2) {
  const { r: r0, v: v0 } = app.stateAt(o.elements, 0);
  const T = 2 * Math.PI * Math.sqrt(o.elements.a ** 3 / GM);
  const averages = {};
  for (const degree of [20, 2]) {
    // windows of one revolution: the last (ending at 30 days) and the first (from the start), and each moved
    // forward by a quarter revolution for the noise ('end+', 'first+'); 'quarter' (the last moved back) as before
    for (const [name, from] of [['end', END - T], ['quarter', END - T - T / 4], ['first', 0], ['end+', END - T + T / 4], ['first+', T / 4]]) {
      const times = Array.from({ length: N }, (_, k) => from + (k * T) / N);
      const start = toGcrf(r0, v0, EPOCH);
      let sn = 0, si = 0, sx = 0, sy = 0, n0 = null;
      const t0 = performance.now();
      app.propagateCowell(start.r, start.v, EPOCH, {
        forces: { field: { degree, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
        body: { mass: 1, srpArea: 0, cr: 0, dragArea: 0, cd: 0 }, eop: app.zeroEop, times, recordShadow: false,
        onState: (k, s) => {
          const t = app.gcrfToTemeState(s, { a: EPOCH.a, b: EPOCH.b + times[k] / 86400 }, app.zeroEop);
          const e = app.elementsOf([t.r.x, t.r.y, t.r.z], [t.v.x, t.v.y, t.v.z]);
          if (n0 === null) n0 = e.raan;
          sn += n0 + wrap(e.raan - n0); si += e.i; sx += e.e * Math.cos(e.argp); sy += e.e * Math.sin(e.argp);
          return undefined;
        },
      });
      averages[`${degree}x0 ${name}`] = { node: sn / N, i: si / N, ex: sx / N, ey: sy / N, seconds: Math.round((performance.now() - t0) / 1000) };
    }
  }
  const inc = (name) => {
    const p = averages[`20x0 ${name}`], q = averages[`2x0 ${name}`];
    return { node: wrap(p.node - q.node), i: p.i - q.i, ex: p.ex - q.ex, ey: p.ey - q.ey };
  };
  const e0 = inc('end'), e1 = inc('quarter'), f0 = inc('first'), e2 = inc('end+'), f2 = inc('first+');
  for (const k of ['node', 'i', 'ex', 'ey']) {
    const change = e0[k] - f0[k], noise = Math.abs(change - (e2[k] - f2[k]));
    console.log(`Z2 ${o.id} ${k}: last-revolution increment ${e0[k].toExponential(4)}, first-revolution ${f0[k].toExponential(4)}; change ${change.toExponential(4)}, noise ${noise.toExponential(2)} (${(Math.abs(change) / noise).toFixed(0)} times)`);
  }
  z2.push({ id: o.id, elements: o.elements, r0, v0, period: T, averages });
}

const file = {
  about: 'The Cowell side of PA-P Task 5 (docs/development/reports/PA-P-propagator.md, "Task 5: the zonals beyond J2, the checks"), written by make_zonals.mjs beside this file with the Cowell core alone at commit `base`. `z0`: the critical orbit\'s lifetime (s) with the field cut at degree × order, NRLMSISE-00 drag, stop at the core\'s re-entry line (`seconds` wall time). `z2`: three drag-free orbits from the Kepler state `r0`, `v0` of `elements` (TEME of `epoch`), the osculating node (unwrapped), i, e cos ω and e sin ω averaged over 96 instants of one revolution of `period` s ending at 30 days (`end`) or a quarter revolution earlier (`quarter`), starting at 0 (`first`), and the last and first moved forward by a quarter revolution (`end+`, `first+`), with the field at 20×0 and at 2×0. Z2 as amended on 2026-12-04 compares the change from `first` to `end`, its noise from `first+` to `end+`.',
  base: previous ? previous.base : base, baseZ2: base, epoch: EPOCH, z0, z2,
};
writeFileSync(resolve(here, 'zonals.json'), JSON.stringify(file, null, 1) + '\n');
console.log(`wrote zonals.json, base of z0 ${file.base}, of z2 ${base}`);

// Writes nature.json beside itself: the Cowell side of checks P4, P5, P7 and P12 of the mean-element fix
// (docs/development/plan/S20-audit-followup.md, section 3.3, as amended at 50a2bb0 on claude/s20-af-plan), made
// with the app's Cowell core at the commit the working copy is on, before the fix exists. Read by
// tests/astro-propagate-nature.test.ts and tests/astro-propagate-short-period.test.ts (P3's orbits).
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_nature.mjs
// It bundles a small entry (written to the system's temporary folder) that imports src/astro/propagate,
// src/orbit/solar-activity.ts and tests/fixtures/astro/propagate/pf16-cases.ts with the repository's rolldown, as
// tests/fixtures/astro/evidence/wo-lifetimes/build.mjs does, imports the bundle and runs it. It takes about ten
// minutes. Nothing is random.
//
// What it stores:
//   1. The orbits. Each is the Kepler state of its elements (node 0, mean anomaly 0) in TEME of its epoch, 100 kg,
//      C_D 2.2, NRLMSISE-00 drag, no Sun, Moon or radiation pressure.
//      P4 (group 'P4'): circles of 400 km at 0.5, 28.5, 51.6 and 98 deg (1 m2), of 300 km (0.2 m2) and 550 km
//      (20 m2) at 51.6 deg, at JD 2460389.5 + 0.5 under ECSS moderate activity (the pre-check's); and a 400 km circle
//      at 51.6 deg (1 m2) from 2024-05-01 0h UTC under the measured activity of src/data/solar-daily.json
//      (`measuredActivity(HISTORY, null).series`, named 'measured'). The field to degree and order 20.
//      P12 (group 'P12'): perigee 350 km, e = 0.02, 51.6 deg, perigee argument 0, 90 and 270 deg, 1 m2, the
//      pre-check's epoch and activity (tests/fixtures/astro/evidence/af-c1/field_probe.out.txt).
//      For each: today's Cowell lifetime through the front (`propagate`, method 'cowell', `untilDown: true`, the
//      core's default tolerance, no Earth orientation), with the field beyond J2 on (`full`) and, for P12, off
//      (`j2`). For P4 also the states at the eight instants k T / 8 (k = 0 to 7, T the Kepler period of the
//      elements' a) of the first revolution of the same Cowell run with drag, each in TEME of its own instant (P5).
//      The core takes the same steps whatever times are asked for (core.ts, `times`), so these are the states of
//      the run that gives the lifetime.
//   2. Today's answers of the Cowell requests of lifetimes.json (C01, C02) with their own options, tolerance 1e-9
//      included, and of PF-16's rows (each level of each orbit of pf16-cases.ts, as tests/astro-propagate-cowell.test.ts
//      runs them), as SHA-256 digests of every number in hex (P7, "bit for bit").
// Doubles are stored as JSON numbers (17 significant digits round-trip exactly) and, for P7, as digests.
import { createHash } from 'node:crypto';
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

// ---- the bundle
const scratch = mkdtempSync(join(tmpdir(), 'make-nature-'));
const entry = join(scratch, 'entry.ts');
const at = (p) => JSON.stringify(resolve(ROOT, p));
writeFileSync(entry, [
  `export * from ${at('src/astro/propagate/index.ts')};`,
  `export { zeroEop } from ${at('src/astro/propagate/density.ts')};`,
  `export { EGM2008_20 } from ${at('src/astro/base/egm2008-20.ts')};`,
  `export { jd2 } from ${at('src/astro/base/time.ts')};`,
  `export { measuredActivity } from ${at('src/orbit/solar-activity.ts')};`,
  `export { default as HISTORY } from ${at('src/data/solar-daily.json')};`,
  `export * as pf16 from ${at('tests/fixtures/astro/propagate/pf16-cases.ts')};`,
].join('\n'));
const { rolldown } = await import(pathToFileURL(resolve(ROOT, 'node_modules/rolldown/dist/index.mjs')).href);
const bundle = await rolldown({ input: entry, platform: 'node', logLevel: 'warn' });
const out = join(scratch, 'bundle.mjs');
await bundle.write({ file: out, format: 'esm', codeSplitting: false });
await bundle.close();
const app = await import(pathToFileURL(out).href);
rmSync(scratch, { recursive: true, force: true });

// ---- helpers
const buf = new DataView(new ArrayBuffer(8));
const hex = (x) => { buf.setFloat64(0, x); let s = ''; for (let k = 0; k < 8; k++) s += buf.getUint8(k).toString(16).padStart(2, '0'); return s; };
const digest = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
const FIELDS = ['t', 'a', 'e', 'i', 'raan', 'argp', 'perigeeAlt', 'apogeeAlt'];
/** The front's answer, every number in hex: the digest P7 compares. */
const frontDigest = (res) => digest({ samples: res.samples.map((s) => FIELDS.map((f) => hex(s[f]))), steps: res.steps, lifetime: res.lifetime === null ? null : hex(res.lifetime) });
const v3 = (p) => [p.x, p.y, p.z];
const DEG = Math.PI / 180;
const R = 6378137;
const GM = app.EGM2008_20.gm;

// ---- 1. the orbits
const PRECHECK_EPOCH = { a: 2460389.5, b: 0.5 };
const MEASURED_EPOCH = { a: 2460431.5, b: 0 }; // 2024-05-01 0h UTC
const DURATION = 3 * 365.25 * 86400;
const ACTIVITIES = { moderate: app.ECSS_LEVELS.moderate, measured: app.measuredActivity(app.HISTORY, null).series };
const BOXES = { j2: true, drag: true, sun: false, moon: false, srp: false };
const ORBITS = [
  { group: 'P4', id: 'c400-i0.5', hp: 400e3, e: 0, iDeg: 0.5, wDeg: 0, area: 1, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P4', id: 'c400-i28.5', hp: 400e3, e: 0, iDeg: 28.5, wDeg: 0, area: 1, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P4', id: 'c400-i51.6', hp: 400e3, e: 0, iDeg: 51.6, wDeg: 0, area: 1, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P4', id: 'c400-i98', hp: 400e3, e: 0, iDeg: 98, wDeg: 0, area: 1, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P4', id: 'c300-i51.6', hp: 300e3, e: 0, iDeg: 51.6, wDeg: 0, area: 0.2, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P4', id: 'c550-i51.6', hp: 550e3, e: 0, iDeg: 51.6, wDeg: 0, area: 20, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P4', id: 'c400-i51.6-measured', hp: 400e3, e: 0, iDeg: 51.6, wDeg: 0, area: 1, activity: 'measured', epoch: MEASURED_EPOCH },
  { group: 'P12', id: 'e0.02-hp350-w0', hp: 350e3, e: 0.02, iDeg: 51.6, wDeg: 0, area: 1, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P12', id: 'e0.02-hp350-w90', hp: 350e3, e: 0.02, iDeg: 51.6, wDeg: 90, area: 1, activity: 'moderate', epoch: PRECHECK_EPOCH },
  { group: 'P12', id: 'e0.02-hp350-w270', hp: 350e3, e: 0.02, iDeg: 51.6, wDeg: 270, area: 1, activity: 'moderate', epoch: PRECHECK_EPOCH },
];
const orbits = [];
for (const o of ORBITS) {
  const elements = { a: (R + o.hp) / (1 - o.e), e: o.e, i: o.iDeg * DEG, raan: 0, argp: o.wDeg * DEG, M: 0 };
  const { r: r0, v: v0 } = app.stateAt(elements, 0);
  const spacecraft = { mass: 100, area: o.area, cd: 2.2, cr: 1.3 };
  const activity = ACTIVITIES[o.activity];
  const cowell = {};
  for (const [name, j3j4] of o.group === 'P12' ? [['full', true], ['j2', false]] : [['full', true]]) {
    const t0 = performance.now();
    const res = app.propagate(r0, v0, o.epoch, { method: 'cowell', duration: DURATION, forces: { ...BOXES, j3j4, activity }, spacecraft, untilDown: true });
    const seconds = (performance.now() - t0) / 1000;
    if (res.lifetime === null) throw new Error(`${o.id} ${name} stays up`);
    console.log(`${o.id} ${name}: Cowell ${(res.lifetime / 86400).toFixed(3)} days, ${res.steps} steps, ${seconds.toFixed(1)} s`);
    cowell[name] = { lifetime: res.lifetime, steps: res.steps, seconds: Math.round(seconds) };
  }
  const days = cowell.full.lifetime / 86400;
  if (o.group === 'P4' && (o.hp !== 400e3) && (days < 60 || days > 200)) throw new Error(`${o.id}: ${days} days, outside 60 to 200`);
  const first = [];
  if (o.group === 'P4') {
    const T = 2 * Math.PI * Math.sqrt(elements.a ** 3 / GM);
    const times = Array.from({ length: 9 }, (_, k) => (k * T) / 8);
    const start = app.temeToGcrfState({ r: { x: r0[0], y: r0[1], z: r0[2] }, v: { x: v0[0], y: v0[1], z: v0[2] } }, o.epoch, app.zeroEop);
    app.propagateCowell(start.r, start.v, o.epoch, {
      forces: { field: { degree: 20, order: 20 }, sun: false, moon: false, radiation: false, drag: { model: 'msis', activity } },
      body: { mass: spacecraft.mass, srpArea: spacecraft.area, cr: spacecraft.cr, dragArea: spacecraft.area, cd: spacecraft.cd },
      eop: app.zeroEop, times, recordShadow: false, stop: 'reentry',
      onState: (k, s) => {
        if (k === 8) return undefined;
        const epoch = { a: o.epoch.a, b: o.epoch.b + times[k] / 86400 };
        const teme = app.gcrfToTemeState(s, epoch, app.zeroEop);
        first.push({ t: times[k], epoch, r: v3(teme.r), v: v3(teme.v) });
        return undefined;
      },
    });
  }
  orbits.push({ group: o.group, id: o.id, epoch: o.epoch, activity: o.activity, elements, spacecraft, r0, v0, cowell, first });
}

// ---- 2. today's Cowell answers for P7
const lifetimes = JSON.parse(readFileSync(resolve(here, 'lifetimes.json'), 'utf8'));
const cowellRequests = {};
for (const c of lifetimes.cases.filter((x) => x.request.options.method === 'cowell')) {
  const { r0, v0, jd0, options } = c.request;
  const o = { ...options, tolerance: 1e-9, forces: { ...options.forces, activity: lifetimes.activities[options.forces.activity] } };
  const t0 = performance.now();
  const res = app.propagate(r0, v0, app.jd2(jd0), o);
  const seconds = (performance.now() - t0) / 1000;
  const same = res.lifetime === c.answer.lifetime && res.steps === c.answer.steps;
  console.log(`${c.id}: ${(res.lifetime / 86400).toFixed(3)} days, ${res.steps} steps, ${seconds.toFixed(1)} s; ${same ? 'equal to' : 'NOT equal to'} lifetimes.json's stored answer (made at its own base)`);
  cowellRequests[c.id] = { lifetime: res.lifetime, steps: res.steps, digest: frontDigest(res), seconds: Math.round(seconds) };
}
const pf16 = {};
{
  const P = app.pf16;
  for (const o of P.ORBITS) {
    for (const level of Object.keys(o.levels)) {
      const s0 = P.stateOf(P.statesOf(o, level)[0]);
      const run = app.propagateCowell(s0.r, s0.v, o.epoch.utcJd, {
        forces: P.levelForces(o, level), body: P.bodyOf(o), constants: P.REFERENCE_CONSTANTS, eop: P.referenceEop, times: P.timesOf(o),
      });
      const d = digest({
        states: run.states.map((s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z].map(hex)),
        lifetime: run.lifetime === null ? null : hex(run.lifetime), steps: run.steps, initialLighting: run.initialLighting,
        shadowEvents: run.shadowEvents.map((e) => [hex(e.t), e.kind]),
      });
      pf16[`${o.name} ${level}`] = { steps: run.steps, digest: d };
    }
  }
  console.log(`PF-16: ${Object.keys(pf16).length} rows`);
}

const file = {
  about: 'The Cowell side of checks P4, P5, P7 and P12 of the mean-element fix (docs/development/plan/S20-audit-followup.md, section 3.3), written by make_nature.mjs beside this file with the app\'s Cowell core at commit `base`, before the fix. `orbits`: each the Kepler state `r0`, `v0` of `elements` (TEME of `epoch`, a two-part UTC date; m, m/s, rad), with its `spacecraft` and `activity` (\'moderate\' is ECSS_LEVELS.moderate, \'measured\' is measuredActivity(src/data/solar-daily.json, null).series); `cowell` is today\'s front (`propagate`, method \'cowell\', untilDown, default tolerance, no Earth orientation, j2, drag, no Sun, Moon or radiation pressure) over `duration` s: `full` with the field beyond J2 (j3j4) on, `j2` with it off: `lifetime` s and `steps` (`seconds` is wall time, information only); `first` (group P4) holds the states at the eight instants k T / 8 of the first revolution of the `full` run, each in TEME of its own instant `epoch`. `today`: P7\'s digests (SHA-256 of every number in hex): `requests` the Cowell requests of lifetimes.json run with their own options and tolerance 1e-9 (the samples\' eight fields, `steps`, `lifetime`), `pf16` each row of pf16-cases.ts run as tests/astro-propagate-cowell.test.ts runs it (the states, `lifetime`, `steps`, the lighting at the epoch and the shadow events).',
  base, duration: DURATION, orbits,
  today: { requests: cowellRequests, pf16 },
};
const text = JSON.stringify(file, null, 1) + '\n';
writeFileSync(resolve(here, 'nature.json'), text);
const back = JSON.parse(readFileSync(resolve(here, 'nature.json'), 'utf8'));
if (JSON.stringify(back) !== JSON.stringify(file)) throw new Error('nature.json does not read back as written');
console.log(`wrote nature.json, ${Buffer.byteLength(text)} B, base ${base}`);

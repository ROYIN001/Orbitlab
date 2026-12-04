// Writes critical.json beside itself: the Cowell side of the known limit pinned after PA-P's first review
// (docs/development/reports/PA-P-propagator.md, "After the first review", item 3): the mean method at the critical
// inclination with e = 0.05. Read by tests/astro-propagate-nature.test.ts.
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_critical.mjs
// It bundles the front and the core of src/astro/propagate with the repository's rolldown, as make_nature.mjs does,
// and runs only the Cowell method from an osculating state (which P7 holds to the base's numbers bit for bit). About
// twenty minutes. Nothing is random.
//
// The orbits: perigee 300 km over 6,378,137 m, e = 0.05, node 0, mean anomaly 0 (at the perigee), the Kepler state of
// those elements in TEME of JD 2460389.5 + 0.5 (UTC), 100 kg, 1 m², C_D 2.2, C_R 1.3, ECSS moderate activity; the
// inclination 60°, 62°, 63.4°, 65°, 67° and the perigee argument 45° and 225°: ten orbits. For each, today's Cowell
// lifetime through the front (`propagate`, method 'cowell', state 'osculating', `untilDown`, the core's default
// tolerance, no Earth orientation) with the whole field (J2 and the field beyond it to degree and order 20) and drag,
// no Sun, Moon or radiation pressure, over at most six years.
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

const scratch = mkdtempSync(join(tmpdir(), 'make-critical-'));
const entry = join(scratch, 'entry.ts');
const at = (p) => JSON.stringify(resolve(ROOT, p));
writeFileSync(entry, [
  `export { propagate, stateAt } from ${at('src/astro/propagate/front.ts')};`,
  `export { ECSS_LEVELS } from ${at('src/astro/propagate/activity.ts')};`,
].join('\n'));
const { rolldown } = await import(pathToFileURL(resolve(ROOT, 'node_modules/rolldown/dist/index.mjs')).href);
const bundle = await rolldown({ input: entry, platform: 'node', logLevel: 'warn' });
const out = join(scratch, 'bundle.mjs');
await bundle.write({ file: out, format: 'esm', codeSplitting: false });
await bundle.close();
const app = await import(pathToFileURL(out).href);
rmSync(scratch, { recursive: true, force: true });

const DEG = Math.PI / 180, R = 6378137;
const EPOCH = { a: 2460389.5, b: 0.5 };
const DURATION = 6 * 365.25 * 86400;
const SPACECRAFT = { mass: 100, area: 1, cd: 2.2, cr: 1.3 };
const FORCES = { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false, activity: 'moderate' };
const orbits = [];
const t0all = performance.now();
for (const iDeg of [60, 62, 63.4, 65, 67]) {
  for (const wDeg of [45, 225]) {
    const e = 0.05;
    const elements = { a: (R + 300e3) / (1 - e), e, i: iDeg * DEG, raan: 0, argp: wDeg * DEG, M: 0 };
    const { r: r0, v: v0 } = app.stateAt(elements, 0);
    const t0 = performance.now();
    const res = app.propagate(r0, v0, EPOCH, {
      method: 'cowell', state: 'osculating', duration: DURATION, untilDown: true,
      forces: { ...FORCES, activity: app.ECSS_LEVELS.moderate }, spacecraft: { ...SPACECRAFT },
    });
    const seconds = (performance.now() - t0) / 1000;
    if (res.lifetime === null) throw new Error(`i ${iDeg} w ${wDeg} stays up`);
    console.log(`i ${iDeg} w ${wDeg}: Cowell ${(res.lifetime / 86400).toFixed(3)} days, ${res.steps} steps, ${seconds.toFixed(1)} s`);
    orbits.push({ id: `e0.05-hp300-i${iDeg}-w${wDeg}`, elements, r0, v0, cowell: { lifetime: res.lifetime, steps: res.steps, seconds: Math.round(seconds) } });
  }
}
console.log(`ten runs in ${((performance.now() - t0all) / 1000).toFixed(0)} s`);
const file = {
  about: 'The Cowell side of the known limit "the mean method at the critical inclination with e = 0.05" (docs/development/reports/PA-P-propagator.md, "After the first review"), written by make_critical.mjs beside this file at commit `base`. Each orbit is the Kepler state `r0`, `v0` of `elements` (TEME of `epoch`, a two-part UTC date; m, m/s, rad) with `spacecraft` and `forces` (activity named as in ECSS_LEVELS); `cowell` is the front\'s Cowell method from that state taken as osculating, `untilDown`, the default tolerance, no Earth orientation, over `duration` s: `lifetime` s and `steps` (`seconds` is wall time, information only).',
  base, epoch: EPOCH, duration: DURATION, spacecraft: SPACECRAFT, forces: FORCES, orbits,
};
writeFileSync(resolve(here, 'critical.json'), JSON.stringify(file, null, 1) + '\n');
const back = JSON.parse(readFileSync(resolve(here, 'critical.json'), 'utf8'));
if (JSON.stringify(back) !== JSON.stringify(file)) throw new Error('critical.json does not read back as written');
console.log(`wrote critical.json, base ${base}`);

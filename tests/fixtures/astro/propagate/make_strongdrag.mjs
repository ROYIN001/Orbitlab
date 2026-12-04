// Writes strongdrag.json beside itself: the Cowell references of PA-P Task 9's known-limit record, the mean method under
// very strong drag (docs/development/reports/PA-P-propagator.md, "Task 9: the method under very strong drag (a known
// limit, pending the owner's decision), and the step's error stated correctly"). The Cowell method only, through the
// front as the app runs it; no mean method.
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_strongdrag.mjs
// It bundles src/astro/propagate with the repository's rolldown and runs the twelve cases in up to four child
// processes. About 35 s of wall time. Nothing is random.
//
// The cases: a 600 km circle (a = 6,378,137 m + 600 km, e 0, node 0, mean anomaly 0; its Kepler state in TEME of
// JD 2460389.5 + 0.5) at 0.5°, 28.5°, 51.6° and 98°, 100 kg, area-to-mass 0.3, 1 and 3 m²/kg (30, 100 and 300 m²),
// C_D 2.2, C_R 1.3. The front's Cowell method (`propagate`, method 'cowell', `untilDown: true`, default tolerance, no
// Earth orientation): j2, j3j4 and drag on, no Sun, Moon or radiation pressure, ECSS moderate activity, over one year.
// Added: the Task 8 re-review's two stalled cases, exactly as its probes made them (perigee-less circles of e 0.0005:
// 600 km, 0.5°, 100 m²; 500 km, 0.5°, 200 m²), with the duration and samples its mean-method probes used (`mean`).
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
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
const DURATION = 365 * 86400;
const CASES = [];
for (const am of [0.3, 1, 3]) for (const iDeg of [0.5, 28.5, 51.6, 98]) CASES.push({ id: `c600-i${iDeg}-am${am}`, hp: 600e3, e: 0, iDeg, areaToMass: am, area: 100 * am });
// The reviewer's two stalled cases of the Task 8 re-review, exactly as its probes made them (e 0.0005, a = (R + hp) /
// (1 − e)), with the mean method's options its probes used (`mean`: duration and number of samples).
CASES.push({ id: 'reviewer-c600-i0.5-A100-e0.0005', hp: 600e3, e: 0.0005, iDeg: 0.5, areaToMass: 1, area: 100, mean: { duration: 30 * 365.25 * 86400, samples: 600 } });
CASES.push({ id: 'reviewer-c500-i0.5-A200-e0.0005', hp: 500e3, e: 0.0005, iDeg: 0.5, areaToMass: 2, area: 200, mean: { duration: 400 * 86400, samples: 50 } });

if (!jobArg) {
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src'], { cwd: ROOT, encoding: 'utf8' }).trim();
  if (dirty) throw new Error(`src has uncommitted changes; the fixture must come from a commit:\n${dirty}`);
  const scratch = mkdtempSync(join(tmpdir(), 'make-strongdrag-'));
  const entry = join(scratch, 'entry.ts');
  writeFileSync(entry, `export * from ${JSON.stringify(resolve(ROOT, 'src/astro/propagate/index.ts'))};`);
  const { rolldown } = await import(pathToFileURL(resolve(ROOT, 'node_modules/rolldown/dist/index.mjs')).href);
  const bundle = await rolldown({ input: entry, platform: 'node', logLevel: 'warn' });
  const out = join(scratch, 'bundle.mjs');
  await bundle.write({ file: out, format: 'esm', codeSplitting: false });
  await bundle.close();
  const t0 = performance.now();
  const results = new Array(CASES.length);
  let next = 0;
  const runOne = () => new Promise((done, fail) => {
    const k = next++;
    if (k >= CASES.length) { done(); return; }
    const child = spawn(process.execPath, [SELF, `--job=${k}`, `--bundle=${out}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.on('close', (code) => {
      if (code !== 0) { fail(new Error(`job ${k} failed`)); return; }
      results[k] = JSON.parse(text.trim().split('\n').pop());
      console.log(`${CASES[k].id}: Cowell ${results[k].lifetime === null ? 'up' : (results[k].lifetime / 86400).toFixed(3) + ' d'}, ${results[k].steps} steps (${results[k].seconds} s)`);
      runOne().then(done, fail);
    });
  });
  await Promise.all([runOne(), runOne(), runOne(), runOne()]);
  rmSync(scratch, { recursive: true, force: true });
  writeFileSync(resolve(here, 'strongdrag.json'), JSON.stringify({
    about: 'The Cowell references of PA-P Task 9\'s known-limit record (docs/development/reports/PA-P-propagator.md, "Task 9"), written by make_strongdrag.mjs beside this file at commit `base`: a 600 km circle at four inclinations and three area-to-mass ratios, 100 kg, C_D 2.2, from the Kepler state `r0`, `v0` (TEME of `epoch`; m, m/s); the front\'s Cowell method (`propagate`, method \'cowell\', untilDown, default tolerance, no Earth orientation; j2, j3j4 and drag on, no Sun, Moon or radiation pressure, ECSS moderate) over `duration` s: `lifetime` s and `steps` (`seconds` wall time, information only).',
    base, epoch: EPOCH, duration: DURATION, cases: CASES.map((c, k) => ({ ...c, ...results[k] })),
  }, null, 1) + '\n');
  console.log(`wrote strongdrag.json, base ${base}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const app = await import(pathToFileURL(bundleArg.slice('--bundle='.length)).href);
  const c = CASES[Number(jobArg.slice('--job='.length))];
  const elements = { a: (R + c.hp) / (1 - c.e), e: c.e, i: c.iDeg * DEG, raan: 0, argp: 0, M: 0 };
  const { r: r0, v: v0 } = app.stateAt(elements, 0);
  const t0 = performance.now();
  const res = app.propagate(r0, v0, EPOCH, {
    method: 'cowell', duration: DURATION, untilDown: true, spacecraft: { mass: 100, area: c.area, cd: 2.2, cr: 1.3 },
    forces: { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false, activity: app.ECSS_LEVELS.moderate },
  });
  process.stdout.write(JSON.stringify({ elements, r0, v0, lifetime: res.lifetime, steps: res.steps, seconds: Math.round((performance.now() - t0) / 1000) }) + '\n');
}

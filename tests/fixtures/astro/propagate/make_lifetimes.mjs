// Writes lifetimes.json beside itself: the lifetime cases of W-O (docs/development/plan/S20-WO.md, section 7, Task 1,
// "The lifetime fixture"), each with its request and today's answer.
//
// How it is run. Make a git worktree of the base commit outside the repository's tree, link node_modules into it,
// and run tests/fixtures/astro/evidence/wo-lifetimes/build.mjs there (it writes bundle-today.mjs beside itself).
// Then, from this folder of the working copy:
//   node make_lifetimes.mjs <the worktree's root>
// It imports that worktree's bundle-today.mjs (today's propagator and the callers' request builders) and its
// cases.mjs, and writes nothing into the worktree. Remove the worktree afterwards (git worktree remove).
//
// What it does, in the plan's order:
//   1. builds the twenty cases of cases.mjs with the callers' own request builders;
//   2. runs today's propagate() on every case but M17 with the case's own options, `tolerance` included where the
//      request carries one (M09 to M11, C01 and C02 carry 1e-9), and stops unless every lifetime equals Table 1 of
//      wo-lifetimes/tables.txt to its printed digits (M08 stays up: its perigee height to the printed metre);
//      M17, the ballistic fit, is checked against Table 1 too, and not stored;
//   3. stores each distinct activity once, under a name: an ECSS level by its name in ECSS_LEVELS, a daily series by
//      the name of its source in cases.mjs (measuredNull, measuredSnap), cut to the days from the earliest epoch of
//      the cases that use it to the latest end, one day kept on each side, with `from` moved to match;
//   4. runs every stored case again with the cut series in place of the whole one and stops unless the answer is
//      the same bit for bit;
//   5. stores the request without `tolerance`, the activity by its name, and the answer: `lifetime`, `steps` and the
//      last sample (every field of OrbitSample);
//   6. stops if the file is 2 MB or more.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const root = process.argv[2];
if (!root) throw new Error('usage: node make_lifetimes.mjs <root of a worktree of the base commit, with build.mjs run>');
const evidence = resolve(root, 'tests/fixtures/astro/evidence/wo-lifetimes');
const app = await import(pathToFileURL(resolve(evidence, 'bundle-today.mjs')).href);
const { buildCases } = await import(pathToFileURL(resolve(evidence, 'cases.mjs')).href);
const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

// Table 1 of wo-lifetimes/tables.txt, as printed: days to three decimals, M08's perigee height in km, M17's B.
const TABLE1 = {
  M01: '9.421', M02: '265.716', M03: '3376.886', M04: '28737.282', M05: '1562.838', M06: '271.221', M07: '86.350',
  M08: 'up; hp 791.958 km', M09: '6593.020', M10: '586.249', M11: '1272.180', M12: '51.546', M13: '25.207',
  M14: '6.126', M15: '1951.196', M16: '238.360', M17: '0.009366074979', M18: '5360.735', C01: '96.257', C02: '33.283',
};

const cases = buildCases(app);
if (cases.length !== 20) throw new Error(`cases.mjs gives ${cases.length} cases, not 20`);
const stored = cases.filter((c) => c.kind === 'run');
if (stored.length !== 19) throw new Error(`${stored.length} run cases, not 19`);

const summary = (res) => ({ lifetime: res.lifetime, steps: res.steps, last: { ...res.samples[res.samples.length - 1] } });
const printed = (c, res) => (res.lifetime === null
  ? `up; hp ${(res.samples[res.samples.length - 1].perigeeAlt / 1e3).toFixed(3)} km`
  : (res.lifetime / 86400).toFixed(3));

// 2. today's answers, with each case's own options
const answers = {};
for (const c of stored) {
  const { r0, v0, jd0, options } = c.req;
  const res = app.propagate(r0, v0, jd0, options);
  const got = printed(c, res);
  console.log(`${c.id} ${options.method.padEnd(6)} tolerance ${String(options.tolerance ?? '-').padEnd(5)} ${got.padStart(18)}  Table 1 ${TABLE1[c.id]}`);
  if (got !== TABLE1[c.id]) throw new Error(`${c.id}: today's answer ${got} is not Table 1's ${TABLE1[c.id]}; stopped`);
  answers[c.id] = summary(res);
}
{
  const c = cases.find((x) => x.id === 'M17');
  const B = app.ballisticFromSets(c.sets, c.activity);
  const got = B.toFixed(12);
  console.log(`M17 ballistic B ${got} m^2/kg  Table 1 ${TABLE1.M17} (not stored: the test builds it from tests/ballistic.test.ts's sets)`);
  if (got !== TABLE1.M17) throw new Error(`M17: ${got} is not Table 1's ${TABLE1.M17}; stopped`);
}

// 3. the activities, each once, by name
const measuredNull = app.measuredActivity(app.DATA.SOLAR, null).series;
const measuredSnap = app.measuredActivity(app.DATA.SOLAR, app.DATA.SW.data, 'expected').series;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function nameOf(activity) {
  if (!('from' in activity)) {
    const k = Object.keys(app.ECSS_LEVELS).find((n) => same(app.ECSS_LEVELS[n], activity));
    if (!k) throw new Error(`an activity that is no ECSS level: ${JSON.stringify(activity)}`);
    return k;
  }
  if (same(activity, measuredNull)) return 'measuredNull';
  if (same(activity, measuredSnap)) return 'measuredSnap';
  throw new Error('a daily series that is neither measuredNull nor measuredSnap');
}
const whole = { measuredNull, measuredSnap };
const users = {};
for (const c of stored) {
  const n = nameOf(c.req.options.forces.activity);
  (users[n] ??= []).push(c);
}
const activities = {};
const cutInfo = {};
for (const [n, list] of Object.entries(users)) {
  if (!(n in whole)) { activities[n] = { ...app.ECSS_LEVELS[n] }; continue; }
  const s = whole[n];
  const first = Math.min(...list.map((c) => c.req.jd0));
  const last = Math.max(...list.map((c) => c.req.jd0 + c.req.options.duration / 86400));
  const len = s.f107.length;
  const k0 = Math.max(0, Math.floor(first - s.from) - 1);
  const k1 = Math.min(len - 1, Math.floor(last - s.from) + 1);
  activities[n] = { from: s.from + k0, f107: s.f107.slice(k0, k1 + 1), f107a: s.f107a.slice(k0, k1 + 1), ap: s.ap.slice(k0, k1 + 1) };
  cutInfo[n] = { cases: list.map((c) => c.id), wholeDays: len, wholeFrom: s.from, keptDays: k1 - k0 + 1, from: s.from + k0 };
  console.log(`${n}: ${len} days from JD ${s.from} cut to ${k1 - k0 + 1} days from JD ${s.from + k0} (cases ${list.map((c) => c.id).join(', ')})`);
}

// 4. the same answers on the cut series
for (const c of stored) {
  const { r0, v0, jd0, options } = c.req;
  const n = nameOf(options.forces.activity);
  const o = { ...options, forces: { ...options.forces, activity: activities[n] } };
  const again = summary(app.propagate(r0, v0, jd0, o));
  if (!same(again, answers[c.id])) throw new Error(`${c.id}: the answer changed on the cut series (${n}); stopped`);
}
console.log('every answer is the same bit for bit on the cut series');

// 5. the file
const out = {
  about: 'W-O lifetime cases (docs/development/plan/S20-WO.md, section 7, Task 1, "The lifetime fixture"), written by make_lifetimes.mjs beside this file from a worktree of the base commit. Each request is the one the callers build (tests/fixtures/astro/evidence/wo-lifetimes/cases.mjs) with today\'s propagate() options, stored without `tolerance`; `forces.activity` names an entry of `activities`. The answer is today\'s propagate() run with the case\'s own options, `tolerance` included (1e-9 on M09, M10, M11, C01 and C02): `lifetime` (s, null if it stayed up), `steps`, and the last sample (OrbitSample: t s, a m, e, i, raan, argp rad, perigeeAlt and apogeeAlt m over 6,378,137 m). Julian dates are UTC in one number. The daily series are cut to the days the cases read, one day kept on each side, with `from` moved to match; the answers are the same bit for bit on the cut series.',
  base,
  activities,
  cut: cutInfo,
  cases: stored.map((c) => {
    const { r0, v0, jd0, options } = c.req;
    const { tolerance, ...rest } = options;
    return {
      id: c.id, from: c.from,
      request: { r0, v0, jd0, options: { ...rest, forces: { ...options.forces, activity: nameOf(options.forces.activity) } } },
      answer: answers[c.id],
    };
  }),
};
// one line per top-level entry, per activity and per case, so that the long series do not take a line a number
// (indented throughout, the file is 1.15 MB, over the 1 MB that tests/repo-hygiene.test.ts allows a tracked file)
const block = (o, lines) => `{\n${Object.entries(o).map(([k, v]) => `${lines ? '  ' : ' '}${JSON.stringify(k)}: ${lines ? JSON.stringify(v) : v}`).join(',\n')}\n${lines ? ' ' : ''}}`;
const text = block({
  about: JSON.stringify(out.about), base: JSON.stringify(out.base),
  activities: block(out.activities, true), cut: block(out.cut, true),
  cases: `[\n${out.cases.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n ]`,
}, false) + '\n';
const bytes = Buffer.byteLength(text);
if (bytes >= 2 * 1024 * 1024) throw new Error(`lifetimes.json would be ${bytes} B, not under 2 MB; stopped`);
writeFileSync(resolve(here, 'lifetimes.json'), text);
console.log(`wrote lifetimes.json: ${stored.length} cases, ${Object.keys(activities).length} activities, ${bytes} B; base ${base}`);
// a stored request must be plain data: no function, no undefined
const back = JSON.parse(readFileSync(resolve(here, 'lifetimes.json'), 'utf8'));
if (!same(back, out)) throw new Error('lifetimes.json does not read back as written');

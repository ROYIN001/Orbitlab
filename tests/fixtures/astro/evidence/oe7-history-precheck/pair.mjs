// OE-7 Task 3 pre-check, part 2: the app's own SGP4 carrying the reference pre-check's three synthetic histories
// (tests/fixtures/astro/evidence/3b-reference/raw/tle-make.txt) to the newest set's epoch, two ways of forming the time:
//   two: minutes = (jdN - jdK) * 1440 + (fracN - fracK) * 1440, from the two parts of each epoch
//   one: propagateTo(satrec, jdN + fracN), one Julian date in a double
// Writes pair-states.json (m, m/s, TEME).   MODULE_REPO=<work tree> node pair.mjs
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const repo = path.resolve(process.env.MODULE_REPO), here = path.resolve('.');
fs.writeFileSync(path.join(here, 'entry6.ts'), `export { parseTle } from ${JSON.stringify(path.join(repo, 'src/orbit/tle'))};\nexport { satrecFrom, sgp4, propagateTo } from ${JSON.stringify(path.join(repo, 'src/orbit/sgp4'))};\n`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(here, 'entry6.ts'), '--format', 'esm', '--file', path.join(here, 'mod6.mjs')], { cwd: repo, stdio: 'inherit' });
const { parseTle, satrecFrom, sgp4, propagateTo } = await import(path.join(here, 'mod6.mjs'));
const text = fs.readFileSync(path.join(repo, 'tests/fixtures/astro/evidence/3b-reference/raw/tle-make.txt'), 'utf8').split('\n');
const out = {};
for (let i = 0; i < text.length; i++) {
  const m = /^(station|sun-synchronous|navigation): the truth/.exec(text[i]); if (!m) continue;
  const lines = text.slice(i + 1, i + 33); const sets = [];
  for (let k = 2; k < 32; k += 2) { const p = parseTle(lines[k], lines[k + 1]); if (!p.elements) throw new Error(m[1] + ' set ' + k + ': ' + JSON.stringify(p)); sets.push({ el: p.elements, l1: lines[k], l2: lines[k + 1] }); }
  const N = sets[sets.length - 1].el; const two = [], one = [], mins = [];
  for (const s of sets) {
    const rec = satrecFrom(s.el); const t = (N.jdEpoch - s.el.jdEpoch) * 1440 + (N.jdEpochFrac - s.el.jdEpochFrac) * 1440; mins.push(t);
    const r = [0, 0, 0], v = [0, 0, 0]; const e = sgp4(rec, t, r, v); if (e) throw new Error('sgp4 error ' + e);
    two.push([...r.map((x) => x * 1e3), ...v.map((x) => x * 1e3)]);
    const p = propagateTo(rec, N.jdEpoch + N.jdEpochFrac); one.push([...p.r, ...p.v]);
  }
  out[m[1]] = { lines: sets.map((s) => [s.l1, s.l2]), minutes: mins, two, one };
}
fs.writeFileSync(path.join(here, 'pair-states.json'), JSON.stringify(out));
console.log(Object.keys(out).map((k) => `${k}: ${out[k].two.length} sets`).join('; '));

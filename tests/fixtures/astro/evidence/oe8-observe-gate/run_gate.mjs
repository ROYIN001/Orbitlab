// OE-8 Task 2's gate: the module of a tree against this session's held-out cases in 50 digits (exact.json).
//   MODULE_REPO=<tree> node run_gate.mjs          STANDIN=<file.mjs> to put a coding of the shape of obs.mjs in its place
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const repo = path.resolve(process.env.MODULE_REPO ?? '.');
let observe;
if (process.env.STANDIN) {
  const m = await import(path.resolve(process.env.STANDIN));
  const v = (a) => [a.x, a.y, a.z];
  observe = (kind, two, sat, site, field) => m.observation(kind === 'azimuth-elevation' ? 'azel' : kind === 'range' ? (two ? 'range2' : 'range') : (two ? 'rate2' : 'rate'),
    { r: v(sat.r), v: v(sat.v) }, { r: v(site.r), v: v(site.v), a: v(site.a), east: v(site.east), north: v(site.north), up: v(site.up) }, field);
} else {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'oe8-obs-gate-'));
  fs.writeFileSync(path.join(work, 'entry.ts'), `export { observe } from ${JSON.stringify(path.join(repo, 'src/astro/tools/observe'))};\n`);
  execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(work, 'entry.ts'), '--format', 'esm', '--file', path.join(work, 'mod.mjs')], { cwd: repo, stdio: ['ignore', 'ignore', 'inherit'] });
  ({ observe } = await import(path.join(work, 'mod.mjs')));
}
const D = JSON.parse(fs.readFileSync('cases.json')), X = JSON.parse(fs.readFileSync('exact.json'));
const V = (a) => ({ x: a[0], y: a[1], z: a[2] });
const KINDS = { azel: ['azimuth-elevation', false], range: ['range', false], rate: ['range-rate', false], range2: ['range', true], rate2: ['range-rate', true] };
const W = {}; let failures = 0;
const note = (k, v, where, bound) => { if (!(k in W) || !(v <= W[k].v)) W[k] = { v, where, bound }; if (!(v <= bound)) { failures++; if (failures < 20) console.log(`FAIL ${k}: ${v} over ${bound} (${where})`); } };
D.cases.forEach((c, i) => {
  const s = c.site_, site = { r: V(s.r), v: V(s.v), a: V(s.a), east: V(s.east), north: V(s.north), up: V(s.up) }, sat = { r: V(c.sat.r), v: V(c.sat.v) };
  const where = `${c.site} ${c.orbit} el ${c.el.toFixed(2)}`;
  for (const [k, [kind, two]] of Object.entries(KINDS)) {
    const got = observe(kind, two, sat, site, D.field), ex = X[i][k];
    const ev = ex.value.map(Number), dt = ex.diff_text.map(Number);
    if (k === 'azel') {
      let da = Math.abs(got.value[0] - ev[0]); da = Math.min(da, 2 * Math.PI - da);
      note('O1 azimuth on the sky', da * Math.cos(ev[1]), where, 1e-14); note('O1 elevation', Math.abs(got.value[1] - ev[1]), where, 1e-14);
      note('O7 azimuth in [0, 2pi)', got.value[0] >= 0 && got.value[0] < 2 * Math.PI ? 0 : 1, where, 0);
    } else if (k.startsWith('range')) note('O1 range over itself', Math.abs(got.value[0] / ev[0] - 1), where, 1e-14);
    else note('O1 range rate, m/s', Math.abs(got.value[0] - ev[0]), where, 1e-10);
    note('O1 delay over itself', Math.abs(got.delay / Number(ex.tau) - 1), where, 1e-14);
    for (let row = 0; row < ev.length; row++) for (let b = 0; b < 2; b++) {
      let n = 0, e = 0;
      for (let j = 0; j < 3; j++) { const q = 6 * row + 3 * b + j; n += dt[q] ** 2; e = Math.max(e, Math.abs(got.partials[q] - dt[q])); }
      const zen = c.el > 89.4 && k === 'azel';
      // beyond the fixture's 89.5 deg the angles' partials lose as 1 / cos(el) in any coding in doubles: the bound grows with it (set before the module)
      note(`O3 partials, ${zen ? 'angles near the zenith' : k}`, e / Math.sqrt(n), where, zen ? 1e-12 * Math.cos(89.5 * Math.PI / 180) / Math.cos(ev[1] ?? 0) : 1e-13);
    }
  }
});
console.log(`failures ${failures}`);
for (const k of Object.keys(W).sort()) console.log(`${k}: ${W[k].v.toExponential(2)} (bound ${W[k].bound}; ${W[k].where})`);

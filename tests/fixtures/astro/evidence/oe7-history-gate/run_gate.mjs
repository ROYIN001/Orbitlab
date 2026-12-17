// OE-7 Task 3's gate: the two modules under the gate against e6-gate.json (made before the modules).
//   MODULE_REPO=<work tree> node run_gate.mjs      (bundles the two modules and the app's reader with rolldown, then judges)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const repo = path.resolve(process.env.MODULE_REPO), here = path.resolve('.');
fs.writeFileSync(path.join(here, 'entry6.ts'), `export { scatterOf } from ${JSON.stringify(path.join(repo, 'src/astro/tools/history'))};\nexport { historyOf } from ${JSON.stringify(path.join(repo, 'src/orbit/oe-history'))};\nexport { parseTle } from ${JSON.stringify(path.join(repo, 'src/orbit/tle'))};\n`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(here, 'entry6.ts'), '--format', 'esm', '--file', path.join(here, 'mod6.mjs')], { cwd: repo, stdio: 'inherit' });
const { scatterOf, historyOf, parseTle } = await import(path.join(here, 'mod6.mjs'));
const G = JSON.parse(fs.readFileSync(path.join(here, 'e6-gate.json'), 'utf8'));
const st = (p) => ({ r: { x: p[0], y: p[1], z: p[2] }, v: { x: p[3], y: p[4], z: p[5] } });
const rel = (a, b) => Math.abs(a / b - 1);
const block = (C, R) => { let w = 0; for (const bi of [0, 3]) for (const bj of [0, 3]) { let n = 0, d = 0; for (let i = bi; i < bi + 3; i++) for (let j = bj; j < bj + 3; j++) { n = Math.max(n, Math.abs(C[6 * i + j] - R[6 * i + j])); d = Math.max(d, Math.abs(R[6 * i + j])); } w = Math.max(w, n / d); } return w; };
const W = {}; const note = (k, v, where) => { if (!(k in W) || !(v <= W[k].v)) W[k] = { v, where }; };
let bad = 0, small = 0; const fail = (m) => { bad++; if (bad < 25) console.log('FAIL', m); };
const sym = (r, where) => { for (const k of ['covariance', 'aboutZero']) for (let i = 0; i < 6; i++) { if (r[k][7 * i] < 0) fail(`negative diagonal in ${k}: ${where}`); for (let j = 0; j < i; j++) if (r[k][6 * i + j] !== r[k][6 * j + i]) fail(`${k} not symmetric: ${where}`); }
  for (let i = 0; i < 6; i++) { if (!Object.is(r.sigmas[i], Math.sqrt(r.covariance[7 * i]))) fail('sigma is not the root of its entry: ' + where); if (!Object.is(r.zeroSigmas[i], Math.sqrt(r.aboutZero[7 * i]))) fail('zero sigma is not the root of its entry: ' + where); } };
const judge = (r, e, tag, where, B) => {
  const half = (a, i) => Math.max(...(i < 3 ? [0, 1, 2] : [3, 4, 5]).map((k) => a[k]));
  for (let i = 0; i < 6; i++) {
    for (const [k, b] of [['sigmas', B.sigma], ['zeroSigmas', B.zero]]) { if (e[k][i] < 1e-3 * half(e[k], i)) { small++; continue; } const v = rel(r[k][i], e[k][i]); note(`${tag} ${k} (${b})`, v, where); if (!(v <= b)) fail(`${tag} ${k}[${i}] ${v.toExponential(1)}: ${where}`); }
    const m = Math.abs(r.mean[i] - e.mean[i]) / e.sigmas[i]; note(`${tag} mean over its sigma (${B.mean})`, m, where); if (!(m <= B.mean)) fail(`${tag} mean[${i}] ${m.toExponential(1)}: ${where}`);
  }
  for (const [k, b] of [['covariance', B.block], ['aboutZero', B.zblock]]) { const v = block(r[k], e[k]); note(`${tag} ${k} block (${b})`, v, where); if (!(v <= b)) fail(`${tag} ${k} block ${v.toExponential(1)}: ${where}`); }
  const s = rel(r.size, e.size); note(`${tag} size (${B.size})`, s, where); if (!(s <= B.size)) fail(`${tag} size ${s.toExponential(1)}: ${where}`);
};
const H1 = { sigma: 1e-11, zero: 1e-12, mean: 5e-11, block: 1e-11, zblock: 1e-13, size: 1e-13 }, H8 = { sigma: 5e-8, zero: 5e-8, mean: 1e-7, block: 1e-7, zblock: 1e-7, size: 1e-7 };
for (const e of G.scatter) {
  const where = `${e.state} ratio ${e.ratio} count ${e.count} seed ${e.seed}`; const r = scatterOf(e.carried.map(st), st(e.newest));
  if (r.count !== e.count || r.differences.length !== e.count) fail('count: ' + where);
  sym(r, where); judge(r, e, e.ratio === 1 ? 'A ratio 1' : 'A ratio 30, 100', where, e.count === 2 ? { ...H1, sigma: 1e-11 } : H1);
  for (let k = 0; k < e.count; k++) for (let i = 0; i < 6; i++) { const len = Math.hypot(...(i < 3 ? [0, 1, 2] : [3, 4, 5]).map((q) => e.differences[k][q])); const v = Math.abs(r.differences[k][i] - e.differences[k][i]) / len; note('A differences (1e-13)', v, where); if (!(v <= 1e-13)) fail(`difference ${v.toExponential(1)}: ${where}`); }
}
for (const h of G.history) {
  const sets = h.lines.map(([a, b]) => parseTle(a, b).elements); const n = sets.length - 1;
  for (const [tag, opt, e, idx] of [['B all', undefined, h.all, [...Array(n).keys()]], ...(h.inWindow ? [['B window', { windowDays: h.window }, h.inWindow, h.inWindow.indices]] : [])]) {
    const r = historyOf(sets, opt), where = `${h.name} ${tag}`;
    if (r.newest !== n) fail('newest: ' + where); if (JSON.stringify(r.used) !== JSON.stringify(idx)) fail(`used ${JSON.stringify(r.used)}: ${where}`);
    const left = r.left.map((x) => `${x.index}:${x.why}`).join(','), want = [...Array(n).keys()].filter((k) => !idx.includes(k)).map((k) => `${k}:window`).join(','); if (left !== want) fail(`left ${left}: ${where}`);
    const N = h.states[n], p = [r.state.r.x, r.state.r.y, r.state.r.z, r.state.v.x, r.state.v.y, r.state.v.z];
    const dist = Math.hypot(p[0] - N[0], p[1] - N[1], p[2] - N[2]), speed = Math.hypot(p[3] - N[3], p[4] - N[4], p[5] - N[5]); note('B state, m (1e-4)', dist, where); note('B state, m/s (1e-7)', speed, where); if (!(dist <= 1e-4 && speed <= 1e-7)) fail(`state ${dist} ${speed}: ${where}`);
    r.ages.forEach((a, k) => { const v = Math.abs(a - h.ages[idx[k]]); note('B ages, d (1e-10)', v, where); if (!(v <= 1e-10)) fail(`age ${v}: ${where}`); });
    if (r.scatter.count !== idx.length) fail('scatter count: ' + where); else if (idx.length >= 2) { sym(r.scatter, where); judge(r.scatter, e, tag, where, H8); }
  }
}
for (const [k, w] of Object.entries(W)) console.log(`${k.padEnd(44)} ${w.v.toExponential(2)}   ${w.where}`);
console.log(`scatter cases ${G.scatter.length}, histories ${G.history.length}; sigmas not held because chance made them under 1e-3 of their half: ${small}; failures: ${bad}`);
process.exit(bad ? 1 : 0);

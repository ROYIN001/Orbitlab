// Task 2's gate: the module under the gate against e5-gate.json (made before the module).
//   MODULE_REPO=<work tree> node run_gate.mjs      (bundles src/astro/tools/covariance with rolldown, then judges)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const repo = path.resolve(process.env.MODULE_REPO), here = path.resolve('.');
fs.writeFileSync(path.join(here, 'entry5.ts'), `export { carryCovariance, curveOf } from ${JSON.stringify(path.join(repo, 'src/astro/tools/covariance'))};\n`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(here, 'entry5.ts'), '--format', 'esm', '--file', path.join(here, 'mod5.mjs')], { cwd: repo, stdio: 'inherit' });
const { carryCovariance, curveOf } = await import(path.join(here, 'mod5.mjs'));
const G = JSON.parse(fs.readFileSync(path.join(here, 'e5-gate.json'), 'utf8'));
const st = (p) => ({ r: { x: p[0][0], y: p[0][1], z: p[0][2] }, v: { x: p[1][0], y: p[1][1], z: p[1][2] } });
const rel = (a, b) => Math.abs(a / b - 1);
const block = (C, R) => { let w = 0; for (const bi of [0, 3]) for (const bj of [0, 3]) { let n = 0, d = 0; for (let i = bi; i < bi + 3; i++) for (let j = bj; j < bj + 3; j++) { n = Math.max(n, Math.abs(C[6 * i + j] - R[6 * i + j])); d = Math.max(d, Math.abs(R[6 * i + j])); } w = Math.max(w, n / d); } return w; };
const W = {}; const note = (k, v, where) => { if (!(k in W) || !(v <= W[k].v)) W[k] = { v, where }; };
let bad = 0; const fail = (m) => { bad++; if (bad < 20) console.log('FAIL', m); };
for (const e of G.arith) {
  const where = `${e.arc} ${e.level} ${e.time} ${e.first}`;
  const r = carryCovariance(e.p0, e.phi, st(e.to), e.given === 'axes' ? st(e.frm) : undefined);
  for (let i = 0; i < 6; i++) { note('U1 sigma (5e-12)', rel(r.sigmas[i], e.sigmas[i]), where); if (!Object.is(r.sigmas[i], Math.sqrt(r.covariance[7 * i]))) fail('sigma is not the root of its entry: ' + where); for (let j = 0; j < 6; j++) if (r.covariance[6 * i + j] !== r.covariance[6 * j + i]) fail('asymmetric: ' + where); }
  note('U1 block (2e-14)', block(r.covariance, e.covariance), where);
  for (const c of e.curve) {
    const k = curveOf(e.covariance.map((x) => x * c.scale), st(e.to), c.gm), w2 = where + ` x${c.scale} gm ${c.gm}`;
    for (let i = 0; i < 3; i++) note('U4 sigma (1e-12)', rel(k.sigmas[i], c.sigmas[i]), w2);
    note('U4 size (1e-12)', rel(k.size, c.size), w2); note('U4 inward over inwardScale (1e-12)', Math.abs(k.inward - c.inward) / c.inwardScale, w2);
  }
}
for (const e of G.deficient) {
  const where = `${e.arc} ${e.level} ${e.time} ${e.first}`;
  const r = carryCovariance(e.p0, e.phi, st(e.to), e.given === 'axes' ? st(e.frm) : undefined);
  if (r.sigmas.some((x) => !(x >= 0))) fail('deficient: a sigma is not a number at or above 0: ' + where + ' ' + r.sigmas);
  for (const h of [0, 3]) { const big = Math.max(...e.sigmas.slice(h, h + 3)); for (let i = h; i < h + 3; i++) note('U12 sigma over the largest of its half (1e-6)', Math.abs(r.sigmas[i] - e.sigmas[i]) / big, where); }
}
for (const e of G.samples) {
  const where = `${e.orbit} ${e.size}`, to = st(e.to);
  const r = carryCovariance(e.p0, e.phi, to, undefined), k = curveOf(r.covariance, to, e.gm);
  note('U8 radial (3 %; 7 % above e 0.5)', rel(k.sigmas[0], e.sigmas[0]), where); note('U8 cross-track (3 %; 7 %)', rel(k.sigmas[2], e.sigmas[2]), where);
  note('U8 inward (6 %)', rel(k.inward, -e.mean[0]), where); note('U8 size (1e-9)', rel(k.size, e.storedSize), where); note('U9 along-track, linear (3 %)', rel(r.sigmas[1], e.sigmas[1]), where);
  console.log(`  samples ${where}: radial ${(k.sigmas[0] / e.sigmas[0] - 1).toExponential(2)}, linear radial over samples ${(r.sigmas[0] / e.sigmas[0]).toFixed(4)}, cross ${(k.sigmas[2] / e.sigmas[2] - 1).toExponential(2)}, inward ${(k.inward / -e.mean[0] - 1).toExponential(2)}, along ${(r.sigmas[1] / e.sigmas[1] - 1).toExponential(2)}`);
}
for (const [k, w] of Object.entries(W)) console.log(`${k}: worst ${w.v.toExponential(2)} at ${w.where}`);
console.log(`results: ${G.arith.length} carried, ${G.arith.length * 3} curve, ${G.deficient.length} deficient, ${G.samples.length} samples; failures of kind: ${bad}`);

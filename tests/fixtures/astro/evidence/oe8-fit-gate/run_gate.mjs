// OE-8 Task 1's gate: the module under the gate against e8-gate.json (made before the module; make_gate.py, dry_gate.py).
//   MODULE_REPO=<work tree> node run_gate.mjs      (bundles src/astro/tools/fit.ts with rolldown, then judges)
// The orbit cases' model is the pre-check's own, in Python (orbit_model.py), one process a call.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const repo = path.resolve(process.env.MODULE_REPO), here = path.resolve('.'), PY = process.env.PYTHON ?? 'python3';
fs.writeFileSync(path.join(here, 'entry8.ts'), `export { fit } from ${JSON.stringify(path.join(repo, 'src/astro/tools/fit'))};\n`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(here, 'entry8.ts'), '--format', 'esm', '--file', path.join(here, 'mod8.mjs')], { cwd: repo, stdio: 'inherit' });
const { fit } = await import(path.join(here, 'mod8.mjs'));
const G = JSON.parse(fs.readFileSync(path.join(here, 'e8-gate.json'), 'utf8'));
let bad = 0; const W = {}; const fail = (m) => { bad++; if (bad < 40) console.log('FAIL', m); };
const note = (k, v, where) => { if (!(k in W) || !(v <= W[k].v)) W[k] = { v, where }; };
const judge = (tag, o, p, B, where) => {
  const n = p.x.length; const got = { x: 0, sigma: 0, covariance: 0 };
  for (let i = 0; i < n; i++) { got.x = Math.max(got.x, Math.abs(o.x[i] - p.x[i]) / p.sigmas[i]); got.sigma = Math.max(got.sigma, Math.abs(o.sigmas[i] / p.sigmas[i] - 1));
    for (let j = 0; j < n; j++) got.covariance = Math.max(got.covariance, Math.abs(o.covariance[n * i + j] - p.covariance[n * i + j]) / (p.sigmas[i] * p.sigmas[j])); }
  got.condition = Math.abs(o.condition / p.condition - 1); got.cost = Math.abs(o.cost - p.cost) / Math.max(p.cost, 1); got.steps = o.steps;
  if (o.why !== 'converged') fail(`${tag} ${where}: ended ${o.why}`);
  for (const [k, b] of Object.entries(B)) { note(`${tag} ${k}`, k === 'steps' ? got[k] : got[k] / b, where); if (!(got[k] <= b)) fail(`${tag} ${where}: ${k} ${got[k]} over ${b}`); }
  // what holds of any result
  if (o.x.length !== n || o.sigmas.length !== n || o.covariance.length !== n * n) fail(`${tag} ${where}: lengths`);
  for (let i = 0; i < n; i++) if (!Object.is(o.sigmas[i], Math.sqrt(o.covariance[n * i + i]))) fail(`${tag} ${where}: sigma ${i} is not the root of its entry`);
  let c = 0; for (const v of o.residuals) c += v * v; if (!(Math.abs(c - o.cost) <= 1e-12 * Math.max(1, o.cost))) fail(`${tag} ${where}: cost is not the sum of the residuals' squares`);
};
G.linear.forEach((p, i) => {
  const { m, n, A, b } = p; const k = p.condition;
  const model = (x, want) => { const r = new Array(m); for (let q = 0; q < m; q++) { let s = 0; for (let j = 0; j < n; j++) s += A[q * n + j] * x[j]; r[q] = b[q] - s; } return want ? { residuals: r, partials: A.slice() } : { residuals: r }; };
  const start = new Array(n).fill(0); const o = fit(model, start);
  judge('linear', o, p, { x: 5e-7, sigma: 1e-13 + 1e-15 * k, covariance: 2e-13 + 2e-15 * k, condition: 1e-13 + 1e-15 * k, cost: 1e-7, steps: 3 }, `${i} n ${n} m ${m} condition ${k.toPrecision(2)}`);
  const at = model(o.x, false).residuals; if (at.some((v, q) => !Object.is(v, o.residuals[q]))) fail(`linear ${i}: residuals are not the model's at x`);
  if (start.some((v) => v !== 0)) fail(`linear ${i}: start changed`);
});
const RE = 6378137, GM = 3.986004418e14, WE = 7.292115e-5;
const circle = (y, sigma) => (x, want) => { const r = [], J = []; const n = Math.sqrt(GM / x[0] ** 3), dn = -1.5 * n / x[0];
  y.forEach((v, k) => { const t = 60 * k, ang = x[1] + (n - WE) * t, rho = Math.sqrt(x[0] * x[0] + RE * RE - 2 * x[0] * RE * Math.cos(ang));
    r.push((v - (rho + x[2])) / sigma); J.push(((x[0] - RE * Math.cos(ang)) + x[0] * RE * Math.sin(ang) * dn * t) / rho / sigma, x[0] * RE * Math.sin(ang) / rho / sigma, 1 / sigma); });
  return r.every(Number.isFinite) ? (want ? { residuals: r, partials: J } : { residuals: r }) : null; };
const bard = (y) => (x, want) => { const r = [], J = []; for (let q = 0; q < 15; q++) { const u = q + 1, v = 15 - q, w = Math.min(u, v), den = v * x[1] + w * x[2]; r.push(y[q] - (x[0] + u / den)); J.push(1, -u * v / den ** 2, -u * w / den ** 2); }
  return want ? { residuals: r, partials: J } : { residuals: r }; };
const F7 = { x: 1e-6, sigma: 1e-4, covariance: 2e-4, condition: 1e-4, cost: 1e-9, steps: 12 };
G.closed.forEach((p, i) => judge(p.kind, fit(p.kind === 'circle' ? circle(p.y, p.sigma) : bard(p.y), p.start.slice()), p, F7, String(i)));
G.orbit.forEach((p, i) => {
  let calls = 0;
  const model = (x, want) => { calls++; const out = JSON.parse(execFileSync(PY, [path.join(here, 'orbit_model.py'), String(i), want ? '1' : '0'], { cwd: here, input: JSON.stringify(x), encoding: 'utf8', maxBuffer: 1 << 26 })); return out === null ? null : (want ? out : { residuals: out.residuals }); };
  const o = fit(model, p.start.slice()); judge('orbit', o, p, { x: 2e-6, covariance: 1e-8 }, p.label);
  if (o.evaluations !== calls) fail(`orbit ${p.label}: evaluations ${o.evaluations} against ${calls} calls`);
  console.log(`   ${p.label}: ${o.why}, steps ${o.steps}, evaluations ${o.evaluations}, partials ${o.partials}`);
});
console.log('failures', bad);
for (const k of Object.keys(W).sort()) console.log(`${k}: ${W[k].v.toPrecision(3)}${k.endsWith('steps') ? '' : ' of its bound'} (${W[k].where})`);
process.exit(bad ? 1 : 0);

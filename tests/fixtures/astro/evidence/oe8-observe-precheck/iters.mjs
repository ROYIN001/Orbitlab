import fs from 'node:fs'; import { gravity, C } from './obs.mjs';
const D = JSON.parse(fs.readFileSync('cases.json'));
const norm = (a) => Math.hypot(...a);
let hist = {}, cyc = 0, spread = 0;
for (const c of D.cases) {
  const r = c.sat.r, v = c.sat.v, g = gravity(r, D.field), R = c.site_.r; let tau = 0, seen = [], n = 0;
  for (let i = 0; i < 20; i++) { const d = r.map((x, k) => x - v[k] * tau + 0.5 * g[k] * tau * tau - R[k]); const t2 = norm(d) / C; n = i + 1; if (t2 === tau) break; seen.push(t2); tau = t2; }
  hist[n] = (hist[n] || 0) + 1; const last = seen.slice(-4); spread = Math.max(spread, (Math.max(...last) - Math.min(...last)) / tau);
  if (n === 20) cyc++;
}
console.log('iterations to an unchanged tau (from 0):', JSON.stringify(hist), 'never unchanged in 20:', cyc, 'spread of the last four over tau:', spread.toExponential(2));

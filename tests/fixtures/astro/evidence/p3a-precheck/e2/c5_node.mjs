// Claim 5, JavaScript on the product's base: relativeKepler (two keplerUniversal steps, then relativeState) and both
// matrices applied to rel, in doubles -> $P3_OUT/c5_node.json
import fs from 'node:fs';
import path from 'node:path';
import { relativeKepler, yaMatrix, cwMatrix, st } from './rel.mjs';
const OUT = path.resolve(process.env.P3_OUT);
const cases = JSON.parse(fs.readFileSync(path.join(OUT, 'c5_cases.json')));
const apply = (M, x) => [0, 1, 2, 3, 4, 5].map((i) => M[6 * i] * x[0] + M[6 * i + 1] * x[1] + M[6 * i + 2] * x[2] + M[6 * i + 3] * x[3] + M[6 * i + 4] * x[4] + M[6 * i + 5] * x[5]);
const one = (c) => {
  const t = st(c.t);
  const r = Math.hypot(c.t[0], c.t[1], c.t[2]), v2 = c.t[3] ** 2 + c.t[4] ** 2 + c.t[5] ** 2;
  const al = 2 / r - v2 / c.mu, n = Math.sqrt(c.mu * al * al * al);
  return { relK: relativeKepler(t, c.rel, c.dt, c.mu), ya: apply(yaMatrix(t, c.dt, c.mu), c.rel), cw: apply(cwMatrix(n, c.dt), c.rel) };
};
fs.writeFileSync(path.join(OUT, 'c5_node.json'), JSON.stringify({ table: cases.table.map(one), noise: cases.noise.map(one) }));
console.log('done:', cases.table.length, cases.noise.length);

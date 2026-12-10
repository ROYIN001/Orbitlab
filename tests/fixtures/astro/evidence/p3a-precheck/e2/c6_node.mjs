// Claim 6, JavaScript on the base: for the near-circular cases of the claim-3 grid, yaMatrix(target, dt, mu) and
// cwMatrix(sqrt(mu / a^3), dt) with a from the same state (1/a = 2/r - v^2/mu) -> $P3_OUT/c6_node.json
import fs from 'node:fs';
import path from 'node:path';
import { yaMatrix, cwMatrix, st } from './rel.mjs';
const OUT = path.resolve(process.env.P3_OUT);
const cases = JSON.parse(fs.readFileSync(path.join(OUT, 'c3_cases.json'))).ya;
const res = cases.map((c, i) => {
  if (!['0', '1e-8', '0.001', '0.01'].includes(c.e)) return null;
  const r = Math.hypot(c.rv[0], c.rv[1], c.rv[2]), v2 = c.rv[3] ** 2 + c.rv[4] ** 2 + c.rv[5] ** 2;
  const a = 1 / (2 / r - v2 / c.mu), n = Math.sqrt(c.mu / (a * a * a));
  return { i, n, ya: yaMatrix(st(c.rv), c.dt, c.mu), cw: cwMatrix(n, c.dt) };
}).filter((x) => x);
fs.writeFileSync(path.join(OUT, 'c6_node.json'), JSON.stringify(res));
console.log('done:', res.length);

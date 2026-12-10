// Claim 3, the JavaScript side: the matrices in doubles on the product's base, for the cases of c3_cases.json -> $P3_OUT/c3_node.json
import fs from 'node:fs';
import path from 'node:path';
import { yaMatrix, cwMatrix, keplerUniversal, st, arr } from './rel.mjs';
const OUT = path.resolve(process.env.P3_OUT);
const cases = JSON.parse(fs.readFileSync(path.join(OUT, 'c3_cases.json')));
const ya = cases.ya.map((c) => ({ M: yaMatrix(st(c.rv), c.dt, c.mu), t1: arr(keplerUniversal(st(c.rv), c.dt, c.mu)) }));
const cw = cases.cw.map((c) => ({ literal: cwMatrix(c.n, c.dt, false), half: cwMatrix(c.n, c.dt, true) }));
fs.writeFileSync(path.join(OUT, 'c3_node.json'), JSON.stringify({ ya, cw }));
console.log('matrices written:', ya.length, cw.length, ' any non-finite:', ya.some((y) => y.M.some((v) => !Number.isFinite(v))));

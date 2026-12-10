// Claim 4, JavaScript on the product's base: relativeState, absoluteState and the two round trips -> $P3_OUT/c4_node.json
import fs from 'node:fs';
import path from 'node:path';
import { relativeState, absoluteState, st, arr } from './rel.mjs';
const OUT = path.resolve(process.env.P3_OUT);
const cases = JSON.parse(fs.readFileSync(path.join(OUT, 'c4_cases.json')));
const res = cases.map((c) => {
  const t = st(c.t), ch = st(c.chaser);
  const rel = relativeState(t, ch), abs = absoluteState(t, c.rel);
  return { rel, abs: arr(abs), relAbsRel: relativeState(t, abs), absRelAbs: arr(absoluteState(t, rel)) };
});
fs.writeFileSync(path.join(OUT, 'c4_node.json'), JSON.stringify(res));
console.log('done:', res.length);

// node merge.mjs : joins parts/*.json into results.json
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const out = { what: 'W-O items 9 and 3: lifetimes of the mean-element method (and the two Cowell paths) under the base switch, measured on main 3c408075', parts: {} };
for (const f of readdirSync('parts').filter((x) => x.endsWith('.json')).sort()) {
  const p = JSON.parse(readFileSync(`parts/${f}`, 'utf8'));
  out.parts[p.part] = { made: p.made, node: p.node };
  for (const [k, v] of Object.entries(p)) if (!['part', 'made', 'node'].includes(k)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'proofs') out[k] = { ...(out[k] ?? {}), ...v }; else out[k] = v;
  }
}
writeFileSync('results.json', JSON.stringify(out, null, 1));
console.log('results.json', Object.keys(out));

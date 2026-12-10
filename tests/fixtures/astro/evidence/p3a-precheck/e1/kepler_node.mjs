// Runs the base's keplerUniversal (doubles) on a batch.
// node kepler_node.mjs in.json out.json ; in = [{r:[x,y,z], v:[x,y,z], dt, mu}, ...] ; out = [{r:[..], v:[..]}, ...]
// Numbers cross as JSON text: JavaScript and Python both print the shortest text that reads back to the same double.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const { keplerUniversal } = await import(pathToFileURL(path.join(path.resolve(process.env.P3_OUT), 'kepler-base.mjs')).href);
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const num = (q) => (Number.isFinite(q) ? q : null);
const res = jobs.map((j) => {
  const s = keplerUniversal({ r: { x: j.r[0], y: j.r[1], z: j.r[2] }, v: { x: j.v[0], y: j.v[1], z: j.v[2] } }, j.dt, j.mu);
  return { r: [s.r.x, s.r.y, s.r.z].map(num), v: [s.v.x, s.v.y, s.v.z].map(num) };
});
fs.writeFileSync(process.argv[3], JSON.stringify(res));

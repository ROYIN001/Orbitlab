// OE-9 step 1's reference (make_orekit_fixture.py beside this file): the first states the reference tool flies,
// formed by the app's own conversion as section 8 of docs/development/plan/S20-3B-OE9.md writes it, since the answer
// is defined as the state oscFromMean({ a, e, i, raan: 0, argp, M: 0 }) of mean elements. Nothing here flies an orbit.
//
//   node first_states.mjs <requests.json> <answers.json>     (P3_OUT set, outside the repository; `npm ci` done)
//
// Each request is { a, i } with `frozen: true` (e and argp from section 8's `frozenEccentricity` text, coded below),
// or { a, i, e, argp }. Each answer adds e, argp and the osculating state on the equator it is set on, [x, y, z, vx, vy,
// vz], m and m/s. The app's modules are bundled afresh on each call into $P3_OUT (rolldown), not into the repository.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
const bundle = path.join(out, 'sunsync-app.mjs');
{
  const from = (p) => JSON.stringify(path.join(repo, p));
  fs.writeFileSync(path.join(out, 'sunsync-entry.ts'), `
export { secularRates } from ${from('src/astro/propagate/core')};
export { j2SecondRates } from ${from('src/astro/propagate/j2-second')};
export { zonalRates } from ${from('src/astro/propagate/zonal-rates')};
export { oscFromMean } from ${from('src/astro/propagate/short-period')};
`);
  execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'sunsync-entry.ts'), '--format', 'esm', '--file', bundle], { cwd: repo, stdio: 'ignore' });
}
const B = await import(bundle);

/** Section 8's `frozenEccentricity(a, i)`, as its text writes it (the secant from 0 and 1e-3, at most 30 iterates). */
function frozenEccentricity(a, i) {
  const g = (ey) => {
    const el = { a, e: ey, i, raan: 0, argp: Math.PI / 2, M: 0 };
    const s = B.j2SecondRates(el), z = B.zonalRates(el);
    return -(B.secularRates(a, ey, i).perigee + s.turn - Math.cos(i) * z.sNode / Math.sin(i)) * ey + s.fx + z.fx;
  };
  let x0 = 0, x1 = 1e-3, g0 = g(x0), g1 = g(x1), ended = false;
  for (let k = 0; k < 30 && !ended; k++) {
    const x2 = x1 - g1 * (x1 - x0) / (g1 - g0);
    x0 = x1; g0 = g1; x1 = x2; g1 = g(x1);
    ended = Math.abs(x1 - x0) < 1e-12;
  }
  if (!ended || !Number.isFinite(x1) || !(Math.abs(x1) < 0.01)) return null;
  return x1 >= 0 ? { e: x1, argp: Math.PI / 2 } : { e: -x1, argp: 3 * Math.PI / 2 };
}

const answers = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).map((q) => {
  let { e, argp } = q;
  if (q.frozen) {
    const f = frozenEccentricity(q.a, q.i);
    if (!f) throw new Error(`no frozen eccentricity at ${q.a} m, ${q.i} rad`);
    ({ e, argp } = f);
  }
  const s = B.oscFromMean({ a: q.a, e, i: q.i, raan: 0, argp, M: 0 });
  return { a: q.a, i: q.i, e, argp, state: [...s.r, ...s.v] };
});
fs.writeFileSync(process.argv[3], JSON.stringify(answers));

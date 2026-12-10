// The TEME view against the repository's existing Skyfield fixture (tests/fixtures/astro/frames/skyfield-teme.json:
// 20 instants, 60 vectors at 7,000 km), as the base's own test uses it; and the wrong sidereal angle on the same vectors.
// node teme_fixture.mjs > raw/teme_fixture.txt   (P3_REPO, P3_OUT set, after build.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { frames, fromGcrf, toGcrf, norm, sub } from './views.mjs';
const fx = JSON.parse(fs.readFileSync(path.join(path.resolve(process.env.P3_REPO), 'tests/fixtures/astro/frames/skyfield-teme.json'), 'utf8'));
const v3 = (a) => ({ x: a[0], y: a[1], z: a[2] });
const MAS = Math.PI / 180 / 3.6e6, zero = { x: 0, y: 0, z: 0 };
console.log(`${fx.generator}; ${fx.instants.length} instants (${fx.instants[0].utc[0]} to ${fx.instants.at(-1).utc[0]}), ${fx.instants.flatMap((s) => s.vectors).length} vectors of ${norm(v3(fx.instants[0].vectors[0].teme)) / 1e3} km`);
for (const wrong of ['correct', 'gmst2000', 'transposed']) {
  let lo = Infinity, hi = 0, lo2 = Infinity, hi2 = 0;
  for (const s of fx.instants) {
    const w = wrong === 'correct' ? [] : [wrong];
    const f = frames({ a: s.utc[0], b: s.utc[1] }, { dut1: s.dut1, xp: 0, yp: 0 }, w);
    for (const p of s.vectors) {
      const a = norm(sub(fromGcrf('teme', { r: v3(p.gcrs), v: zero }, f, w).r, v3(p.teme)));
      const b = norm(sub(toGcrf('teme', { r: v3(p.teme), v: zero }, f, w).r, v3(p.gcrs)));
      lo = Math.min(lo, a); hi = Math.max(hi, a); lo2 = Math.min(lo2, b); hi2 = Math.max(hi2, b);
    }
  }
  console.log(`${wrong.padEnd(10)} fromGcrf("teme") against the fixture's TEME vector: ${lo.toExponential(2)} .. ${hi.toExponential(2)} m (${(lo / 7e6 / MAS).toFixed(3)} .. ${(hi / 7e6 / MAS).toFixed(3)} mas); toGcrf("teme") against its GCRS vector: ${wrong === 'transposed' ? 'not run (the variant is in fromGcrf only)' : lo2.toExponential(2) + ' .. ' + hi2.toExponential(2) + ' m'}`);
}

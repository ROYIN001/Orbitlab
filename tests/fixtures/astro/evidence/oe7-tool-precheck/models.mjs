// OE-7 tool pre-check: a typed first covariance under each force model the panel offers, on three near-circular
// orbits and Molniya. Wanted along the track after t days: hypot(typed sigma, growth × t), which is exact only on a circle.
//   REPO=<work tree of main> node models.mjs columns|prototype
import { engines, carry, temeOf, setOf } from './job.mjs';
import { typedColumns } from './typed-columns.mjs'; import { prototypeFirst } from './prototype-typed.mjs';
const which = process.argv[2] ?? 'columns', m = await engines(process.env.REPO);
const MODELS = { 'central only': [0, false, false, false, false], 'J2': [2, false, false, false, false], 'degree 4': [4, false, false, false, false],
  '20 x 20, Sun, Moon': [20, true, true, false, false], '20 x 20, Sun, Moon, drag, radiation': [20, true, true, true, true] };
for (const name of ['station', 'sun-synchronous', 'navigation', 'molniya']) {
  const el = setOf(m, name), jd = el.jdEpoch + el.jdEpochFrac, teme = temeOf(m, el, jd);
  for (const [radial, along, cross, growth] of [[107, 308, 169, 1500], [107, 308, 169, 1], [30, 2000, 50, 300], [100, 10000, 100, 1]]) {
    for (const [label, [degree, sun, moon, drag, radiation]] of Object.entries(MODELS)) for (const hours of (label === 'J2' ? [24, 72] : [24])) {
      const first = which === 'prototype' ? prototypeFirst(radial, along, cross, growth, teme) : typedColumns(radial, along, cross, growth, teme, degree > 0);
      const t0 = Date.now(), rows = carry(m, { el, jd, hours, degree, sun, moon, drag, radiation, ratio: 0.01, first });
      const last = rows.at(-1), want = Math.hypot(along, growth * last.t / 86400), rad = rows.map((q) => q.linear[0]), crs = rows.map((q) => q.linear[2]);
      const worst = Math.max(...rows.map((q) => Math.abs(q.linear[1] / Math.hypot(along, growth * q.t / 86400) - 1)));
      console.log(`${name} | ${radial}/${along}/${cross} m, ${growth} m a day | ${label} | ${hours} h: along ${rows[0].linear[1].toFixed(1)} -> ${last.linear[1].toFixed(1)} m (wanted ${want.toFixed(1)}, ${((last.linear[1] / want - 1) * 100).toFixed(2)} %; worst over the span ${(worst * 100).toFixed(2)} %), radial ${Math.min(...rad).toFixed(1)} to ${Math.max(...rad).toFixed(1)}, cross ${Math.min(...crs).toFixed(1)} to ${Math.max(...crs).toFixed(1)}, size ${last.size.toExponential(2)}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    }
  }
}

// OE-7 tool pre-check: a typed first covariance against the orbit's eccentricity (perigee 500 km, the station's
// plane, flown with J2 for a day, six places round the orbit). The same measure as models.mjs.
//   REPO=<work tree of main> node eccentricity.mjs columns|prototype
import { engines, carry, temeOf, setOf } from './job.mjs';
import { typedColumns } from './typed-columns.mjs'; import { prototypeFirst } from './prototype-typed.mjs';
const which = process.argv[2] ?? 'columns', m = await engines(process.env.REPO);
const el0 = setOf(m, 'station'), GM = 3.986004418e14, RE = 6378137;
for (const e of [0.0007, 0.005, 0.01, 0.02, 0.03, 0.05, 0.1, 0.2, 0.4]) {
  const a = (RE + 500e3) / (1 - e), n = Math.sqrt(GM / a ** 3) * 60;      // rad a minute
  for (const [radial, along, cross, growth] of [[107, 308, 169, 1500], [30, 2000, 50, 300]]) {
    const w = { start: 0, along: 0, alongEnd: 0, radialLow: 1, radialHigh: 1 };
    for (const mo of [0, 1.2, 2.4, Math.PI, 4.0, 5.3]) {
      const el = { ...el0, ecco: e, noKozai: n, mo, bstar: 0 }, jd = el.jdEpoch + el.jdEpochFrac, teme = temeOf(m, el, jd);
      const first = which === 'prototype' ? prototypeFirst(radial, along, cross, growth, teme) : typedColumns(radial, along, cross, growth, teme, true);
      const rows = carry(m, { el, jd, hours: 24, degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first });
      const f = rows[0].linear, last = rows.at(-1);
      w.start = Math.max(w.start, Math.abs(f[0] / radial - 1), Math.abs(f[1] / along - 1), Math.abs(f[2] / cross - 1));
      w.alongEnd = Math.max(w.alongEnd, Math.abs(last.linear[1] / Math.hypot(along, growth) - 1));
      w.along = Math.max(w.along, ...rows.map((q) => Math.abs(q.linear[1] / Math.hypot(along, growth * q.t / 86400) - 1)));
      w.radialLow = Math.min(w.radialLow, ...rows.map((q) => q.linear[0] / radial)); w.radialHigh = Math.max(w.radialHigh, ...rows.map((q) => q.linear[0] / radial));
    }
    const pc = (x) => (x * 100).toFixed(1) + ' %';
    console.log(`e ${e} | ${radial}/${along}/${cross} m, ${growth} m a day: the three sigmas at the start off by ${pc(w.start)}; along-track after a day off by ${pc(w.alongEnd)}, over the day by ${pc(w.along)}; radial ${w.radialLow.toFixed(2)} to ${w.radialHigh.toFixed(2)} of the typed`);
  }
}

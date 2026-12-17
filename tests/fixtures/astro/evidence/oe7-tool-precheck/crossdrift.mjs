// OE-7 tool pre-check: where the along-track sigma's gain of about 45 m a day on the station's orbit under J2 comes
// from, with a growth of 1 m a day typed: the same run with each typed sigma made small in turn.
//   REPO=<work tree of main> node crossdrift.mjs
import { engines, carry, temeOf, setOf } from './job.mjs';
import { typedColumns } from './typed-columns.mjs';
const m = await engines(process.env.REPO);
for (const name of ['station', 'sun-synchronous']) {
  const el = setOf(m, name), jd = el.jdEpoch + el.jdEpochFrac, teme = temeOf(m, el, jd);
  for (const [radial, along, cross] of [[107, 308, 169], [107, 308, 1], [1, 308, 169], [1, 308, 1], [107, 308, 338]]) {
    const rows = carry(m, { el, jd, hours: 72, degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first: typedColumns(radial, along, cross, 1, teme, true) });
    const gain = (q) => Math.sqrt(Math.max(0, q.linear[1] ** 2 - along ** 2 - (q.t / 86400) ** 2));
    const day = rows.find((q) => q.t === 86400), last = rows.at(-1);
    console.log(`${name} | ${radial}/${along}/${cross} m, 1 m a day, J2, 72 h: along-track ${day.linear[1].toFixed(1)} m after a day and ${last.linear[1].toFixed(1)} m after three; beyond the typed figures that is ${gain(day).toFixed(1)} m and ${gain(last).toFixed(1)} m`);
  }
}

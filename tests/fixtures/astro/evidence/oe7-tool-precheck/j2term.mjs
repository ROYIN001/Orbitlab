// OE-7 tool pre-check: what J2 in the columns is worth, on arcs flown with J2 and without, and how far the two
// covariances are apart at the start (row Y7).
//   REPO=<work tree of main> node j2term.mjs
import { engines, carry, temeOf, setOf } from './job.mjs';
import { typedColumns } from './typed-columns.mjs';
const m = await engines(process.env.REPO);
for (const name of ['station', 'sun-synchronous', 'navigation']) {
  const el = setOf(m, name), jd = el.jdEpoch + el.jdEpochFrac, teme = temeOf(m, el, jd);
  for (const [radial, along, cross, growth] of [[100, 10000, 100, 1], [107, 308, 169, 1], [107, 308, 169, 1500]]) {
    const A = typedColumns(radial, along, cross, growth, teme, true), B = typedColumns(radial, along, cross, growth, teme, false);
    let vel = 0, pos = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const d = Math.abs(A[6 * i + j] - B[6 * i + j]) / Math.sqrt(A[7 * i] * A[7 * j]);
      if (i < 3 && j < 3) pos = Math.max(pos, d); else vel = Math.max(vel, d);
    }
    console.log(`${name} | ${radial}/${along}/${cross} m, ${growth} m a day | at the start, with J2 against without, each entry over its two sigmas: position block ${pos.toExponential(2)}, elsewhere ${vel.toExponential(2)}`);
    for (const degree of [0, 2, 20]) for (const oblate of [true, false]) {
      const rows = carry(m, { el, jd, hours: 24, degree, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first: oblate ? A : B });
      const worst = Math.max(...rows.map((q) => Math.abs(q.linear[1] / Math.hypot(along, growth * q.t / 86400) - 1))), last = rows.at(-1);
      console.log(`${name} | ${radial}/${along}/${cross} m, ${growth} m a day | flown with degree ${degree} | J2 in the columns ${oblate ? 'yes' : 'no'}${oblate === (degree > 0) ? ' (the rule)' : ''}: along-track after a day ${last.linear[1].toFixed(1)} m, off ${(100 * (last.linear[1] / Math.hypot(along, growth) - 1)).toFixed(2)} %, worst over the day ${(100 * worst).toFixed(2)} %`);
    }
  }
}

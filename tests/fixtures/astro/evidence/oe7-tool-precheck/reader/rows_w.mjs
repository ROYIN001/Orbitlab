import { readFileSync } from 'node:fs';
import { carryUncertainty, J2, intervalOf } from './job.mjs';
import { parseTle, EGM2008_20 } from './engines.mjs';
const H = JSON.parse(readFileSync('/home/claude/wt-oe7-reader/tests/fixtures/astro/tools/history/orekit-history.json'));
const setsOf = (name) => H.histories.find((h) => h.name === name).lines.map(([a, b]) => { const p = parseTle(a, b); if (!p.elements) throw Error('parse'); return p.elements; });
const sso = setsOf('sun-synchronous'); const el = sso[sso.length - 1]; const jd = el.jdEpoch + el.jdEpochFrac;
console.log('sso newest: epoch', jd, 'incl deg', el.inclo * 180 / Math.PI, 'ecc', el.ecco, 'rev/day', el.noKozai * 1440 / (2 * Math.PI));
const base = { kind: 'uncertainty', el, jd, table: null, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01 };
// W5
for (const degree of [2, 0]) for (const [label, j2] of [['right side', undefined], ['wrong side', degree ? 0 : J2]]) {
  const t0 = Date.now();
  const out = carryUncertainty({ ...base, hours: 24, degree, first: { sigmas: [107, 308, 169], growth: 1 } }, () => {}, { j2 });
  let worst = 0, at = 0; for (const r of out.rows) { const m = Math.abs(r.linear[1] / 308 - 1); if (m > worst) { worst = m; at = r.t; } }
  const vs308 = Math.max(...out.rows.map((r) => Math.abs(r.linear[1] / Math.sqrt(308**2 + (r.t / 86400)**2) - 1)));
  console.log(`W5 degree ${degree} J2 on the ${label}: worst |linear[1]/308-1| = ${(100 * worst).toFixed(3)} % at t=${at}s; against sqrt(308^2+D^2): ${(100*vs308).toFixed(3)} %; rows ${out.rows.length}; ${Date.now() - t0} ms`);
}
// W6
for (const ratio of [0.02, 0.005, 0.01, 0.05]) {
  const calls = []; const t0 = Date.now();
  const out = carryUncertainty({ ...base, hours: 24, degree: 20, sun: true, moon: true, drag: true, radiation: true, ratio, first: { sigmas: [107, 308, 169], growth: 1500 } }, (f) => calls.push(f));
  const last = out.rows[out.rows.length - 1], want = Math.sqrt(308**2 + 1500**2);
  const rad = out.rows.map((r) => r.linear[0]);
  const rising = calls.every((f, i) => f >= 0 && f <= 1 && (i === 0 || f >= calls[i - 1]));
  console.log(`W6 ratio ${ratio}: last linear[1] ${last.linear[1].toFixed(2)} vs ${want.toFixed(2)}: ${(100 * (last.linear[1] / want - 1)).toFixed(3)} %; radial ${Math.min(...rad).toFixed(2)} to ${Math.max(...rad).toFixed(2)} m (ratio to 107: ${(Math.min(...rad)/107).toFixed(4)} to ${(Math.max(...rad)/107).toFixed(4)}); progress calls ${calls.length}, never falling in [0,1]: ${rising}, first ${calls[0]}, last ${calls[calls.length - 1]}; max size ${Math.max(...out.rows.map((r) => r.size)).toExponential(2)}; period ${out.period}; ${Date.now() - t0} ms`);
}

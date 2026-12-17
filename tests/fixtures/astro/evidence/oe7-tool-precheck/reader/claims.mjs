import { readFileSync } from 'node:fs';
import { typedFirst } from './typed.mjs';
import { carryUncertainty, J2 } from './job.mjs';
import { parseTle, transitionMatrices, carryCovariance, EGM2008_20 } from './engines.mjs';
const H = JSON.parse(readFileSync('/home/claude/wt-oe7-reader/tests/fixtures/astro/tools/history/orekit-history.json'));
const newest = (name) => { const l = H.histories.find((h) => h.name === name).lines.at(-1); return parseTle(l[0], l[1]).elements; };
const fx = JSON.parse(readFileSync(new URL('ref-50.json', import.meta.url)));
const st = (s) => ({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } });
const gm = EGM2008_20.gm;
// "the three sigmas keep their size round the orbit" (central field, degree 0), over two revolutions in 1/48 rev steps
for (const orbit of ['low-0.001', 'navigation', 'stationary', 'low-0.02']) for (const typed of [[107,308,169,0],[107,308,169,1500],[500,200,50,0],[107,214,169,0]]) {
  const f = fx.flights.find((f) => f.orbit === orbit && f.anomaly === 40 && f.revolutions === 1); const start = st(f.start), T = f.seconds;
  const times = Array.from({ length: 97 }, (_, i) => i * T / 48);
  const tr = transitionMatrices(start.r, start.v, { a: 2461000.5, b: 0.25 }, { times, forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: null }, body: { mass: 1, dragArea: 0.01, srpArea: 0.01, cd: 2.2, cr: 1.3 }, tolerance: 1e-13, recordShadow: false, eop: () => ({ dut1: 0, xp: 0, yp: 0 }) });
  const p0 = typedFirst(typed.slice(0,3), typed[3], start, { gm, radius: EGM2008_20.radius, j2: 0 });
  const s = tr.matrices.map((m, i) => carryCovariance(p0, m, tr.states[i], start).sigmas);
  const rng = (k) => `${Math.min(...s.map((x) => x[k])).toFixed(1)}..${Math.max(...s.map((x) => x[k])).toFixed(1)}`;
  console.log(`round the orbit, ${orbit.padEnd(10)} typed ${String(typed).padEnd(18)}: radial ${rng(0)}  along ${rng(1)}  cross ${rng(2)}   (4G/(259200 n) = ${(4 * typed[3] / (259200 * 2 * Math.PI / T)).toFixed(1)} m)`);
}
// "With J2, a cross-track sigma brings an along-track growth of its own": growth 1 m/day typed, degree 2, 24 h
for (const name of ['station', 'sun-synchronous']) for (const sw of [1, 169, 338]) {
  const el = newest(name); const out = carryUncertainty({ kind: 'uncertainty', el, jd: el.jdEpoch + el.jdEpochFrac, table: null, hours: 24, degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first: { sigmas: [107, 308, sw], growth: 1 } }, () => {});
  const last = out.rows.at(-1).linear[1]; const worst = Math.max(...out.rows.map((r) => Math.abs(r.linear[1] / 308 - 1)));
  console.log(`J2 own growth, ${name}, cross ${sw} m: along-track after a day ${last.toFixed(2)} m; root of (last^2 - 308^2 - 1) = ${Math.sqrt(Math.max(0, last*last - 308*308 - 1)).toFixed(1)} m; per metre ${(Math.sqrt(Math.max(0, last*last - 308*308 - 1)) / sw).toFixed(3)}; last - 308 = ${(last - 308).toFixed(2)}; worst row vs 308: ${(100*worst).toFixed(2)} %`);
}

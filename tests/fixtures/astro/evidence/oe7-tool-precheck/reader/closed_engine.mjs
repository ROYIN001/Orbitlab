// The closed form at whole revolutions with the app's own engines (degree 0), my typedFirst.
import { readFileSync } from 'node:fs';
import { typedFirst } from './typed.mjs';
import { transitionMatrices, carryCovariance, EGM2008_20 } from './engines.mjs';
const fx = JSON.parse(readFileSync(new URL('ref-50.json', import.meta.url)));
const st = (s) => ({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } });
const gm = EGM2008_20.gm, tol = Number(process.argv[2] ?? 1e-13);
const typedList = [[107,308,169,1500],[107,308,169,0],[30,2000,50,300],[100,10000,100,1],[500,200,50,100],[154,308,10,5]];
const pick = process.argv.slice(3);
let worstAll = 0;
for (const f of fx.flights.filter((f) => f.revolutions === 1 && f.anomaly === 40 && (pick.length === 0 || pick.includes(f.orbit)))) {
  const start = st(f.start); const { r, v } = start;
  const R = Math.hypot(r.x, r.y, r.z), V = Math.hypot(v.x, v.y, v.z), a = 1 / (2 / R - V*V / gm), n = Math.sqrt(gm / a**3), T = 2 * Math.PI / n;
  const vr = (r.x*v.x + r.y*v.y + r.z*v.z) / R, vs = Math.hypot(r.y*v.z - r.z*v.y, r.z*v.x - r.x*v.z, r.x*v.y - r.y*v.x) / R;
  const kday = Math.max(3, Math.round(86400 / T)), k3 = Math.max(3, Math.round(3 * 86400 / T));
  const ks = [1, kday, k3]; const times = ks.map((k) => k * T);
  const t0 = Date.now();
  const tr = transitionMatrices(start.r, start.v, { a: 2461000.5, b: 0.25 }, { times, forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1, dragArea: 0.01, srpArea: 0.01, cd: 2.2, cr: 1.3 }, tolerance: tol, recordShadow: false, eop: () => ({ dut1: 0, xp: 0, yp: 0 }) });
  const line = [];
  ks.forEach((k, i) => { let worst = 0, where = '';
    for (const typed of typedList) {
      const c = carryCovariance(typedFirst(typed.slice(0,3), typed[3], start, { gm, radius: EGM2008_20.radius, j2: 0 }), tr.matrices[i], tr.states[i], start);
      const D = typed[3] * times[i] / 86400; const closed = [Math.sqrt(typed[0]**2 + (D*vr/(n*a))**2), Math.sqrt(typed[1]**2 + (D*vs/(n*a))**2), typed[2]];
      for (let j = 0; j < 3; j++) { const m = Math.abs(c.sigmas[j] / closed[j] - 1); if (!(m <= worst)) { worst = m; where = `${typed} s${j}`; } } }
    worstAll = Math.max(worstAll, worst); line.push(`k=${k}: ${worst.toExponential(2)} (${where})`); });
  console.log(f.orbit.padEnd(11), `T=${T.toFixed(1)}s`, line.join('  '), `${Date.now() - t0} ms`);
}
console.log('worst', worstAll.toExponential(2), 'tolerance', tol);

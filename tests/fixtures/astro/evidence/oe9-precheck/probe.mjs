// The sun-synchronous inclination by three rate models, and each model's node rate against a 30-day Cowell run.
// node probe.mjs     (after build.mjs; OE9_OUT set)
import path from 'node:path';
const B = await import(path.resolve(process.env.OE9_OUT, 'base.mjs'));
const GM = B.EGM2008_20.gm, RF = B.EGM2008_20.radius, D = 180 / Math.PI;
const SUN_APP = 2 * Math.PI / (365.2422 * 86400);
const el = (a, e, i, argp = Math.PI / 2) => ({ a, e, i, raan: 0, argp, M: 0 });
const models = {
  first: (a, e, i) => B.secularRates(a, e, i).node,
  second: (a, e, i) => B.secularRates(a, e, i).node + B.j2SecondRates(el(a, e, i)).node,
  zonals: (a, e, i) => B.secularRates(a, e, i).node + B.j2SecondRates(el(a, e, i)).node + B.zonalRates(el(a, e, i)).sNode / Math.sin(i),
};
const solveI = (f, a, e) => { let lo = Math.PI / 2, hi = Math.PI * 0.999; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (f(a, e, m) < SUN_APP) lo = m; else hi = m; } return (lo + hi) / 2; };
console.log('constants: field GM', GM, 'R', RF, 'J2', B.J2_FIELD, '| app J2 1.08262668e-3, R 6378137, GM 3.986004418e14');
const cases = [
  ['Landsat 8, 705 km above 6378.137', 6378137 + 705e3],
  ['Landsat 8, 233 revs in 16 days (app solver)', B.repeatOrbit(233, 16, true).a],
  ['Sentinel-2, 786 km above 6378.137', 6378137 + 786e3],
  ['Sentinel-2, 143 revs in 10 days (app solver)', B.repeatOrbit(143, 10, true).a],
];
for (const [name, a] of cases) {
  const app = B.sunSyncInclination(a) * D;
  const row = Object.entries(models).map(([k, f]) => `${k} ${(solveI(f, a, 0) * D).toFixed(4)}`).join('  ');
  const frozen = Object.entries(models).map(([k, f]) => `${k} ${(solveI(f, a, 0.001) * D).toFixed(4)}`).join('  ');
  console.log(`${name}: a ${(a / 1000).toFixed(3)} km (alt ${((a - 6378137) / 1000).toFixed(2)})  app ${app.toFixed(4)}  e=0: ${row}  | e=0.001, argp 90: ${frozen}`);
}
// sensitivity
{ const a = 6378137 + 705e3; console.log('di/da at 705 km, deg per km:', ((solveI(models.first, a + 1000, 0) - solveI(models.first, a, 0)) * D).toFixed(5)); }
// 30-day node rate against Cowell
const eop = B.referenceEop, epoch = { a: 2460676.5, b: 0 };
const body = { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 };
function cowellRate(a, e, i, field) {
  // The elements are of the true equator of the run's middle day (TEME of that instant, held fixed): the field turns
  // about the pole of date, which stands 0.14 deg from GCRF's in 2025, and elements taken in GCRF would carry that tilt.
  const m0 = el(a, e, i); const s0 = B.oscFromMean(m0);
  const vec = (v) => ({ x: v[0], y: v[1], z: v[2] });
  const mid = { a: epoch.a, b: epoch.b + 15 };
  const g0 = B.temeToGcrfState({ r: vec(s0.r), v: vec(s0.v) }, mid, eop);
  const n = 30 * 24, times = Array.from({ length: n + 1 }, (_, k) => k * 3600);
  const t0 = Date.now();
  const res = B.propagateCowell(g0.r, g0.v, epoch, { forces: { field, sun: false, moon: false, radiation: false, drag: null }, body, eop, times });
  let prev = null, acc = 0; const xs = [], ys = [];
  for (let k = 0; k < res.states.length; k++) {
    const s = B.gcrfToTemeState(res.states[k], mid, eop); const m = B.meanFromOsc([s.r.x, s.r.y, s.r.z], [s.v.x, s.v.y, s.v.z]);
    if (prev !== null) { let d = m.raan - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; acc += d; }
    prev = m.raan; xs.push(times[k]); ys.push(acc);
  }
  const N = xs.length, mx = xs.reduce((p, q) => p + q) / N, my = ys.reduce((p, q) => p + q) / N;
  let sxy = 0, sxx = 0; for (let k = 0; k < N; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += (xs[k] - mx) ** 2; }
  return { fit: sxy / sxx, ends: acc / xs[N - 1], ms: Date.now() - t0, states: N };
}
for (const [name, a, e, iDeg] of [['sun-synchronous 705 km', 6378137 + 705e3, 0.001, 98.2], ['sun-synchronous 786 km', 6378137 + 786e3, 0.001, 98.6], ['station-like 420 km', 6378137 + 420e3, 0.001, 51.6], ['1,336 km, 66 deg', 6378137 + 1336e3, 0.001, 66.04]]) {
  const i = iDeg / D;
  for (const [fname, field] of [['J2 to J20 zonals', { degree: 20, order: 0 }], ['20 x 20', { degree: 20, order: 20 }]]) {
    const c = cowellRate(a, e, i, field);
    const rel = (x) => ((x / c.fit - 1) * 100).toFixed(4) + ' %';
    console.log(`${name}, ${fname}: Cowell node rate ${(c.fit * D * 86400).toFixed(6)} deg/day (fit; ends ${(c.ends * D * 86400).toFixed(6)}) | first ${rel(models.first(a, e, i))}  second ${rel(models.second(a, e, i))}  zonals ${rel(models.zonals(a, e, i))}`);
  }
}

// The rate of the mean argument of latitude in a J2-only field: Brouwer's closed rates of the first and second order
// against a 16-day Cowell run started through the app's own first-order conversion.
// node latrate.mjs     (after build.mjs; OE9_OUT set)
import path from 'node:path';
const B = await import(path.resolve(process.env.OE9_OUT, 'base.mjs'));
const D = 180 / Math.PI, TAU = 2 * Math.PI, GM = B.EGM2008_20.gm, RF = B.EGM2008_20.radius, J2 = B.J2_FIELD;
const el = (a, e, i, argp = Math.PI / 2) => ({ a, e, i, raan: 0, argp, M: 0 });
const eop = B.referenceEop, epoch = { a: 2460676.5, b: 0 }, body = { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 };
const wrap = (d) => { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const slope = (xs, ys) => { const N = xs.length, mx = xs.reduce((p, q) => p + q) / N, my = ys.reduce((p, q) => p + q) / N; let sxy = 0, sxx = 0; for (let k = 0; k < N; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += (xs[k] - mx) ** 2; } return sxy / sxx; };
function run(a, e, i, days, field) {
  const s0 = B.oscFromMean(el(a, e, i)), vec = (v) => ({ x: v[0], y: v[1], z: v[2] });
  const mid = { a: epoch.a, b: days / 2 }, g0 = B.temeToGcrfState({ r: vec(s0.r), v: vec(s0.v) }, mid, eop);
  const step = 600, n = Math.round(days * 86400 / step), times = Array.from({ length: n + 1 }, (_, k) => k * step);
  const res = B.propagateCowell(g0.r, g0.v, epoch, { forces: { field, sun: false, moon: false, radiation: false, drag: null }, body, eop, times });
  const guess = Math.sqrt(GM / a ** 3); let pu = null, au = 0, aSum = 0; const us = [];
  for (let k = 0; k < res.states.length; k++) { const s = B.gcrfToTemeState(res.states[k], mid, eop), m = B.meanFromOsc([s.r.x, s.r.y, s.r.z], [s.v.x, s.v.y, s.v.z]); const u = m.argp + m.M - guess * times[k]; if (pu !== null) au += wrap(u - pu); pu = u; us.push(au); aSum += m.a; }
  return { lat: guess + slope(times, us), aMean: aSum / res.states.length };
}
function brouwer(a, e, i) {
  const n = Math.sqrt(GM / a ** 3), eta = Math.sqrt(1 - e * e), th = Math.cos(i), t2 = th * th, t4 = t2 * t2;
  const g = (J2 * RF * RF / 2) / (a * a * eta ** 4);
  const l1 = 1.5 * g * eta * (-1 + 3 * t2), g1 = 1.5 * g * (-1 + 5 * t2);
  const l2 = (3 / 32) * g * g * eta * (-15 + 16 * eta + 25 * eta * eta + (30 - 96 * eta - 90 * eta * eta) * t2 + (105 + 144 * eta + 25 * eta * eta) * t4);
  const g2 = (3 / 32) * g * g * (-35 + 24 * eta + 25 * eta * eta + (90 - 192 * eta - 126 * eta * eta) * t2 + (385 + 360 * eta + 45 * eta * eta) * t4);
  return { first: n * (1 + l1 + g1), second: n * (1 + l1 + g1 + l2 + g2), g2: n * g2, n };
}
for (const [name, a, iDeg] of [['705 km 98.2', 6378137 + 705e3, 98.2], ['420 km 51.6', 6378137 + 420e3, 51.6], ['1336 km 66.04', 6378137 + 1336e3, 66.04]]) {
  const i = iDeg / D, e = 0.001, c = run(a, e, i, 16, { degree: 2, order: 0 }), b = brouwer(a, e, i);
  const turn = B.j2SecondRates(el(a, e, i)).turn;
  const toM = (rel) => (-rel * a / 1.5).toFixed(2); // a change of axis that would give the same change of rate
  console.log(name, 'J2 only: Cowell lat rate', c.lat.toExponential(12), '| first', ((b.first / c.lat - 1)).toExponential(3), '=', toM(b.first / c.lat - 1), 'm | second', ((b.second / c.lat - 1)).toExponential(3), '=', toM(b.second / c.lat - 1), 'm | my g2 against the repository turn', (b.g2 / turn - 1).toExponential(2), '| run mean a - start', (c.aMean - a).toFixed(2), 'm');
}

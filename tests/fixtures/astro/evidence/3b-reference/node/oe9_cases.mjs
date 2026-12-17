// OE-9: the orbits of the pre-check (docs/development/reports/3B-OE9-precheck.md, on its own branch) written out for
// the reference tool: each one's first state in GCRF, and what the app's own Cowell run gives for it by the
// pre-check's method (mean elements by meanFromOsc in TEME of the run's middle, held fixed; a straight line through
// the node and through the mean argument of latitude). Writes $P3_OUT/oe9-cases.json.
// node node/oe9_cases.mjs     (after node/build9.mjs and `oe9_reference.py eop`; P3_OUT set)
//
// The app is flown twice: with PF-16's Earth orientation held at its last value, as the pre-check flew it, and with
// the reference tool's own Earth orientation for these dates ($P3_OUT/oe9-eop.json), so that the two tools can be
// compared state by state.
import fs from 'node:fs';
import path from 'node:path';
const OUT = path.resolve(process.env.P3_OUT);
const B = await import(path.join(OUT, 'base9.mjs'));
const TAU = 2 * Math.PI, D = 180 / Math.PI, GM = B.EGM2008_20.gm;
const epoch = { a: 2460676.5, b: 0 };                       // 2025-01-01 00:00 UTC, the pre-check's
const body = { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 };
const eopTable = JSON.parse(fs.readFileSync(path.join(OUT, 'oe9-eop.json')));   // daily from the epoch: dut1 s, xp, yp rad
const matchedEop = (utc) => {
  const days = (utc.a - epoch.a) + (utc.b - epoch.b), k = Math.min(Math.max(Math.floor(days), 0), eopTable.length - 2), u = Math.min(Math.max(days - k, 0), 1);
  const p = eopTable[k], q = eopTable[k + 1], lin = (x, y) => x + u * (y - x);
  return { dut1: lin(p.dut1, q.dut1), xp: lin(p.xp, q.xp), yp: lin(p.yp, q.yp) };
};
const el = (a, e, i) => ({ a, e, i, raan: 0, argp: Math.PI / 2, M: 0 });
const models = (a, e, i) => {
  const first = B.secularRates(a, e, i).node, second = first + B.j2SecondRates(el(a, e, i)).node;
  return { first, second, zonals: second + B.zonalRates(el(a, e, i)).sNode / Math.sin(i) };
};
const wrap = (d) => { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const slope = (xs, ys) => { const N = xs.length, mx = xs.reduce((p, q) => p + q) / N, my = ys.reduce((p, q) => p + q) / N; let sxy = 0, sxx = 0; for (let k = 0; k < N; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += (xs[k] - mx) ** 2; } return sxy / sxx; };
const vec = (v) => ({ x: v[0], y: v[1], z: v[2] });
const arr = (s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];

function flown(c, g0, mid, eop) {
  const step = 600, n = Math.round(c.days * 86400 / step), times = Array.from({ length: n + 1 }, (_, k) => k * step);
  const res = B.propagateCowell(g0.r, g0.v, epoch, { forces: { field: c.field, sun: false, moon: false, radiation: false, drag: null }, body, eop, times });
  const guess = Math.sqrt(GM / c.a ** 3);
  let pn = null, pu = null, an = 0, au = 0; const ns = [], us = [];
  for (let k = 0; k < res.states.length; k++) {
    const s = B.gcrfToTemeState(res.states[k], mid, eop), m = B.meanFromOsc([s.r.x, s.r.y, s.r.z], [s.v.x, s.v.y, s.v.z]);
    const u = m.argp + m.M - guess * times[k];
    if (pn !== null) { an += wrap(m.raan - pn); au += wrap(u - pu); }
    pn = m.raan; pu = u; ns.push(an); us.push(au);
  }
  const hourly = times.map((t, k) => [t, k]).filter(([t]) => t % 3600 === 0);
  return {
    nodeRate: slope(hourly.map(([t]) => t), hourly.map(([, k]) => ns[k])),          // hourly, as the pre-check's probe.mjs
    nodeRate600: slope(times, ns), nodeRateEnds: an / times[n],
    latRate: guess + slope(times, us),                                               // every ten minutes, as its repeat.mjs
    states: times.map((t, k) => [t, k]).filter(([t]) => t % 21600 === 0).map(([t, k]) => [t, ...arr(res.states[k])]),
  };
}

const ZON = { degree: 20, order: 0 }, FULL = { degree: 20, order: 20 }, R0 = 6378137;
const cases = [];
for (const [name, a, iDeg] of [['705 km, 98.2 deg', R0 + 705e3, 98.2], ['786 km, 98.6 deg', R0 + 786e3, 98.6], ['420 km, 51.6 deg', R0 + 420e3, 51.6], ['1,336 km, 66.04 deg', R0 + 1336e3, 66.04]])
  for (const [fname, field] of [['zonals to J20', ZON], ['20 x 20', FULL]]) cases.push({ kind: 'rate', name, fname, field, a, e: 0.001, i: iDeg / D, days: 30 });
// the two cycles: today's axis with the zonals model's inclination, and the pre-check's answers with both unknowns
// solved on a Cowell run, as its report's section 4 prints them (km to 0.1 m, degrees to 0.0001)
for (const [name, revs, days, rows] of [
  ['233 in 16 days', 233, 16, [['today\'s axis, the zonals model\'s inclination', 7077721.6, 98.2099, ZON, 'zonals to J20'], ['solved on a Cowell run', 7077796.6, 98.2099, ZON, 'zonals to J20'], ['solved on a Cowell run', 7077814.5, 98.2082, FULL, '20 x 20']]],
  ['143 in 10 days', 143, 10, [['today\'s axis, the zonals model\'s inclination', 7164257.7, 98.5682, ZON, 'zonals to J20'], ['solved on a Cowell run', 7164329.8, 98.5682, ZON, 'zonals to J20'], ['solved on a Cowell run', 7164347.0, 98.5667, FULL, '20 x 20']]],
]) for (const [which, a, iDeg, field, fname] of rows) cases.push({ kind: 'repeat', name: `${name}, ${which}`, fname, field, a, e: 0.001, i: iDeg / D, days, revs });

for (const c of cases) {
  const s0 = B.oscFromMean(el(c.a, c.e, c.i));
  const mid = { a: epoch.a, b: epoch.b + c.days / 2 };
  const g0 = B.temeToGcrfState({ r: vec(s0.r), v: vec(s0.v) }, mid, B.referenceEop);
  c.epochJd = epoch.a + epoch.b; c.midDays = c.days / 2;
  c.teme0 = [...s0.r, ...s0.v]; c.gcrf0 = arr(g0);
  c.models = models(c.a, c.e, c.i);
  c.app = { precheck: flown(c, g0, mid, B.referenceEop), matched: flown(c, g0, mid, matchedEop) };
  const p = c.app.precheck;
  console.log(`${c.name}, ${c.fname}: the app's Cowell run, node rate ${(p.nodeRate * D * 86400).toFixed(6)} deg/day, nodal period ${(TAU / p.latRate).toFixed(4)} s` +
    (c.revs ? ` (${(c.days * 86400 / c.revs).toFixed(4)} wanted)` : '') + `; with the reference's Earth orientation ${(c.app.matched.nodeRate * D * 86400).toFixed(6)}, ${(TAU / c.app.matched.latRate).toFixed(4)}`);
}
fs.writeFileSync(path.join(OUT, 'oe9-cases.json'), JSON.stringify(cases));

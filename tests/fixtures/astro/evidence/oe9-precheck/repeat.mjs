// The semi-major axis whose track repeats, measured on a Cowell run, against today's solver.
// node repeat.mjs     (after build.mjs; OE9_OUT set)
import path from 'node:path';
const B = await import(path.resolve(process.env.OE9_OUT, 'base.mjs'));
const D = 180 / Math.PI, TAU = 2 * Math.PI, GM = B.EGM2008_20.gm;
const SUN = TAU / (365.2422 * 86400), EARTH = 7.2921159e-5; // the app's two constants (src/physics)
const el = (a, e, i, argp = Math.PI / 2) => ({ a, e, i, raan: 0, argp, M: 0 });
const nodeModel = (a, e, i) => B.secularRates(a, e, i).node + B.j2SecondRates(el(a, e, i)).node + B.zonalRates(el(a, e, i)).sNode / Math.sin(i);
const ssoI = (a, e) => { let lo = Math.PI / 2, hi = Math.PI * 0.999; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (nodeModel(a, e, m) < SUN) lo = m; else hi = m; } return (lo + hi) / 2; };
const eop = B.referenceEop, epoch = { a: 2460676.5, b: 0 };
const body = { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 };
const wrap = (d) => { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const slope = (xs, ys) => { const N = xs.length, mx = xs.reduce((p, q) => p + q) / N, my = ys.reduce((p, q) => p + q) / N; let sxy = 0, sxx = 0; for (let k = 0; k < N; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += (xs[k] - mx) ** 2; } return sxy / sxx; };
/** The mean rates of the node and of the argument of latitude over `days`, from a Cowell run started at the mean elements. */
function rates(a, e, i, days, field) {
  // elements of the true equator of the run's middle (TEME of that instant, held fixed), as in probe.mjs
  const s0 = B.oscFromMean(el(a, e, i)), vec = (v) => ({ x: v[0], y: v[1], z: v[2] });
  const mid = { a: epoch.a, b: epoch.b + days / 2 }, g0 = B.temeToGcrfState({ r: vec(s0.r), v: vec(s0.v) }, mid, eop);
  const step = 600, n = Math.round(days * 86400 / step), times = Array.from({ length: n + 1 }, (_, k) => k * step);
  const res = B.propagateCowell(g0.r, g0.v, epoch, { forces: { field, sun: false, moon: false, radiation: false, drag: null }, body, eop, times });
  const guess = Math.sqrt(GM / a ** 3);
  let pn = null, pu = null, an = 0, au = 0; const ns = [], us = [];
  for (let k = 0; k < res.states.length; k++) {
    const s = B.gcrfToTemeState(res.states[k], mid, eop), m = B.meanFromOsc([s.r.x, s.r.y, s.r.z], [s.v.x, s.v.y, s.v.z]);
    const u = m.argp + m.M - guess * times[k]; // the fast part taken off, so that ten minutes never wrap
    if (pn !== null) { an += wrap(m.raan - pn); au += wrap(u - pu); }
    pn = m.raan; pu = u; ns.push(an); us.push(au);
  }
  return { node: slope(times, ns), lat: guess + slope(times, us) };
}
/** The repeat condition's miss, s of Earth turn over the cycle, and the inclination used. */
function miss(a, revs, days, field, sso, iFixed) {
  const i = sso ? ssoI(a, 0.001) : iFixed, r = rates(a, 0.001, i, days, field);
  return { f: revs * (TAU / r.lat) * (EARTH - r.node) - days * TAU, i, r };
}
const ZON = { degree: 20, order: 0 }, FULL = { degree: 20, order: 20 };
for (const [name, revs, days] of [['Landsat 8 and 9: 233 revolutions in 16 days', 233, 16], ['Sentinel-2: 143 revolutions in 10 days', 143, 10]]) {
  const app = B.repeatOrbit(revs, days, true);
  let a0 = app.a, f0 = miss(a0, revs, days, ZON, true).f, a1 = a0 + 50, m1 = miss(a1, revs, days, ZON, true);
  for (let k = 0; k < 6 && Math.abs(a1 - a0) > 0.01; k++) { const a2 = a1 - m1.f * (a1 - a0) / (m1.f - f0); a0 = a1; f0 = m1.f; a1 = a2; m1 = miss(a1, revs, days, ZON, true); }
  const atApp = miss(app.a, revs, days, ZON, true), full = miss(a1, revs, days, FULL, true);
  const km = (rad) => (rad * 6378.137).toFixed(2);
  console.log(`${name}`);
  console.log(`  today's solver: a ${(app.a / 1000).toFixed(4)} km, i ${(app.i * D).toFixed(4)} deg`);
  console.log(`  measured on a Cowell run, zonals to J20, i from the zonals model: a ${(a1 / 1000).toFixed(4)} km, i ${(m1.i * D).toFixed(4)} deg; difference in a ${(a1 - app.a).toFixed(1)} m`);
  console.log(`  the track's miss at the equator after one cycle: at today's a (i from the zonals model) ${km(atApp.f)} km; at the measured a ${km(m1.f)} km; the measured a in the 20 x 20 field ${km(full.f)} km`);
  console.log(`  node rate at the measured a, deg/day: Cowell ${(m1.r.node * D * 86400).toFixed(6)}, the Sun's ${(SUN * D * 86400).toFixed(6)}`);
}

// Both unknowns on the Cowell run: the inclination whose node keeps the Sun's rate, inside the axis whose track repeats.
function both(revs, days, field, aStart) {
  const iAt = (a) => {
    let i0 = ssoI(a, 0.001), g0 = rates(a, 0.001, i0, days, field).node - SUN, i1 = i0 + 1e-4, r1 = rates(a, 0.001, i1, days, field);
    for (let k = 0; k < 6 && Math.abs(i1 - i0) > 1e-9; k++) { const g1 = r1.node - SUN, i2 = i1 - g1 * (i1 - i0) / (g1 - g0); i0 = i1; g0 = g1; i1 = i2; r1 = rates(a, 0.001, i1, days, field); }
    return { i: i1, r: r1 };
  };
  const f = (a) => { const s = iAt(a); return { f: revs * (TAU / s.r.lat) * (EARTH - s.r.node) - days * TAU, ...s }; };
  let a0 = aStart, m0 = f(a0), a1 = a0 + 20, m1 = f(a1);
  for (let k = 0; k < 6 && Math.abs(a1 - a0) > 0.01; k++) { const a2 = a1 - m1.f * (a1 - a0) / (m1.f - m0.f); a0 = a1; m0 = m1; a1 = a2; m1 = f(a1); }
  return { a: a1, i: m1.i, nodal: TAU / m1.r.lat };
}
for (const [name, revs, days] of [['233 in 16', 233, 16], ['143 in 10', 143, 10]]) {
  const app = B.repeatOrbit(revs, days, true);
  for (const [fname, field] of [['zonals to J20', ZON], ['20 x 20', FULL]]) {
    const b = both(revs, days, field, app.a + 80);
    console.log(`${name}, both solved on the Cowell run, ${fname}: a ${(b.a / 1000).toFixed(4)} km (${(b.a - app.a).toFixed(1)} m above today's), i ${(b.i * D).toFixed(4)} deg (${((b.i - app.i) * D).toFixed(4)} above today's; the zonals model at this a ${(ssoI(b.a, 0.001) * D).toFixed(4)}), nodal period ${b.nodal.toFixed(4)} s (${(days * 86400 / revs).toFixed(4)} wanted)`);
  }
}

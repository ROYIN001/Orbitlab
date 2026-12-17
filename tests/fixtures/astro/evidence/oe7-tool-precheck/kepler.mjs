// OE-7 tool pre-check: the typed first covariance flown in the central field alone, at whole revolutions.
// Every column but the growth's keeps the energy, so after k revolutions the covariance is the first one plus
// the growth's column moved along the flight: sigma_R = hypot(R, G |vr| / (n a)), sigma_S = hypot(S, G vs / (n a)),
// sigma_W = W, with G the growth typed times the days flown.
//   REPO=<work tree of main> node kepler.mjs
import { engines } from './job.mjs';
import { typedColumns, GM } from './typed-columns.mjs';
const { transitionMatrices, carryCovariance, eopAt, jd2 } = await engines(process.env.REPO);
const RE = 6378136.3, rad = Math.PI / 180;
function stateOf(a, e, inc, raan, argp, nu) {
  const p = a * (1 - e * e), r = p / (1 + e * Math.cos(nu)), h = Math.sqrt(GM * p);
  const rp = [r * Math.cos(nu), r * Math.sin(nu)], vp = [-GM / h * Math.sin(nu), GM / h * (e + Math.cos(nu))];
  const cO = Math.cos(raan), sO = Math.sin(raan), ci = Math.cos(inc), si = Math.sin(inc), cw = Math.cos(argp), sw = Math.sin(argp);
  const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si], Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  const to = (q) => ({ x: P[0] * q[0] + Q[0] * q[1], y: P[1] * q[0] + Q[1] * q[1], z: P[2] * q[0] + Q[2] * q[1] });
  return { r: to(rp), v: to(vp) };
}
const ORBITS = { 'low, e 0.001': [RE + 420e3, 0.001, 51.6], 'low, e 0.02': [(RE + 500e3) / 0.98, 0.02, 97.5], 'low, e 0.1': [(RE + 500e3) / 0.9, 0.1, 30],
  'navigation, e 0.005': [26560e3, 0.005, 55], 'stationary, e 0.0003': [42164e3, 0.0003, 0.05], 'transfer, e 0.73': [(RE + 250e3) / 0.27, 0.73, 6], 'Molniya, e 0.69': [26554e3, 0.69, 63.4] };
const TYPED = [[107, 308, 169, 1500], [107, 308, 169, 0], [30, 2000, 50, 300], [100, 10000, 100, 1], [500, 200, 50, 100]];
const epoch = jd2(2461400.5);
let worst = 0, block = 0;
for (const [name, [a, e, inc]] of Object.entries(ORBITS)) {
  const n = Math.sqrt(GM / a ** 3), T = 2 * Math.PI / n;
  let line = 0, lineOff = 0;
  for (const nu of [0, 40, 110, 180, 250, 320]) {
    const start = stateOf(a, e, inc * rad, 0.7, 1.9, nu * rad);
    const ks = [1, 2, Math.max(3, Math.round(86400 / T)), Math.max(4, Math.round(3 * 86400 / T))];
    const run = transitionMatrices(start.r, start.v, epoch, { times: [0, ...ks.map(k => k * T)], forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
      body: { mass: 1, dragArea: 0.01, srpArea: 0.01, cd: 2.2, cr: 1.3 }, tolerance: 1e-11, recordShadow: false, eop: (utc) => eopAt(null, utc) });
    if (!run || run.states.length !== ks.length + 1) { console.log(name, nu, 'no run'); continue; }
    const R = Math.hypot(start.r.x, start.r.y, start.r.z), vr = (start.r.x * start.v.x + start.r.y * start.v.y + start.r.z * start.v.z) / R;
    const V = Math.hypot(start.v.x, start.v.y, start.v.z), vs = Math.sqrt(V * V - vr * vr);
    for (const [radial, along, cross, growth] of TYPED) {
      const first = typedColumns(radial, along, cross, growth, start, false);
      const s0 = carryCovariance(first, run.matrices[0], run.states[0], start);
      block = Math.max(block, Math.abs(s0.sigmas[0] / radial - 1), Math.abs(s0.sigmas[1] / along - 1), Math.abs(s0.sigmas[2] / cross - 1),
        Math.abs(s0.covariance[1]) / (radial * along), Math.abs(s0.covariance[2]) / (radial * cross), Math.abs(s0.covariance[8]) / (along * cross));
      ks.forEach((k, i) => {
        const c = carryCovariance(first, run.matrices[i + 1], run.states[i + 1], start), G = growth * k * T / 86400;
        const want = [Math.hypot(radial, G * Math.abs(vr) / (n * a)), Math.hypot(along, G * vs / (n * a)), cross];
        const off = Math.max(...want.map((w, j) => Math.abs(c.sigmas[j] / w - 1)));
        line = Math.max(line, off); worst = Math.max(worst, off);
        lineOff = Math.max(lineOff, Math.abs(c.covariance[1] - G * G * vr * vs / (n * a) ** 2) / (want[0] * want[1]));
      });
    }
  }
  console.log(`${name}: period ${(T / 60).toFixed(1)} min; the three sigmas at whole revolutions (1, 2, about a day, about three days) off the closed form by at most ${line.toExponential(2)}; the radial and along-track covariance off by ${lineOff.toExponential(2)} of the two sigmas`);
}
console.log(`the position block at the start: off the typed figures by at most ${block.toExponential(2)}`);
console.log(`worst of all: ${worst.toExponential(2)}`);

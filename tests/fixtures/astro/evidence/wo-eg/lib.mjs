// Rows E and G pre-check for W-O (2026-11-29; S20-WO section 2e, docs/development/reports/W-O-integrator.md, last section): a
// copy of ../wo-integrator/lib.mjs with radiation pressure, the Earth's shadow (sphere and ellipsoid) and the location of
// the shadow's edges added. Evidence only; no test reads it. Make base-bundle.mjs in this folder as ../wo-integrator/lib.mjs
// says (the same entry), run `node run_all.mjs` (a few minutes) or `node run.mjs <orbit> <E|G>`, then `node tables.mjs`,
// and delete the bundle, rows/ and the JSON files afterwards.
//
// Shared pieces of the W-O integrator measurement (2026-11-29; S20-WO section 2c and
// docs/development/reports/W-O-integrator.md): the force model of the PF-16 gate script (copied, not changed),
// and the integrators measured. Evidence only: no test reads it and nothing in the app uses it.
//
// Two bundles are read from this folder; make them from the repository root and delete them afterwards:
//   base-bundle.mjs: an entry that re-exports fieldAcceleration (src/astro/base/gravity.ts), EGM2008_20
//     (egm2008-20.ts), framesAt, matVec, matT, matMul (frames.ts), utcToTt (time.ts), sunState, moonState
//     (sun-moon.ts), geodeticFromEcef (geodesy.ts), keplerUniversal (kepler.ts)
//   app-bundle.mjs (evalcost.mjs and longrun.mjs only): an entry that re-exports propagate, elementsOf,
//     REENTRY_ALTITUDE (src/physics/propagator/propagate.ts), acceleration, MU_SUN, MU_MOON, P_SUN, J3_EARTH,
//     J4_EARTH (forces.ts), MU_EARTH, R_EARTH, J2_EARTH (src/physics/constants.ts), keplerUniversal
//   node_modules/.bin/rolldown <entry.ts> --format esm --file tests/fixtures/astro/evidence/wo-integrator/<name>
//
// The force model is pf16_gate_integration.mjs lines 39 to 138 (helpers, constants, Earth orientation, the
// diagnostic frame correction, the Sun and Moon correction, environment(), thirdBody(), acceleration()),
// copied statement for statement. Only 'base' ephemeris and 'base' frames are used, as in the gate's main run.
// The one change of driver: at level A the environment is not computed, because acceleration() does not read
// it there (the gate's driver computes it at every level).
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const TRAJ = process.env.TRAJ_DIR ?? join(HERE, '..', '..', 'trajectories');
export const base = await import(pathToFileURL(join(HERE, 'base-bundle.mjs')).href);
const { fieldAcceleration, EGM2008_20, framesAt, matVec, matT, matMul, utcToTt, sunState, moonState, geodeticFromEcef } = base;
export const load = (n) => JSON.parse(readFileSync(join(TRAJ, n), 'utf8'));
const ties = load('orekit-ties.json');

// ======================================================= copied from pf16_gate_integration.mjs, lines 39-138
// ---------------------------------------------------------------- small vector helpers
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (k, a) => ({ x: k * a.x, y: k * a.y, z: k * a.z });
const norm = (a) => Math.hypot(a.x, a.y, a.z);
const V = (x, y, z) => ({ x, y, z });

// ---------------------------------------------------------------- constants (from the generator and the ties)
const GM = 3.986004415e14;                       // the field's GM, the propagator's mu
const GM_SUN = ties.constants.sunGm.value;       // Orekit's, item (iv)
const GM_MOON = ties.constants.moonGm.value;
const OMEGA = 7.292115146706979e-5;               // rad/s, the Earth's rotation about the ITRF pole
const RHO0 = 3.0e-12, H0 = 400e3, HSCALE = 60e3;  // SimpleExponentialAtmosphere(earth, 3.0e-12, 400e3, 60e3)
const STEP_TIE = 3600;

// ---------------------------------------------------------------- Earth orientation: Orekit's EOP, linear in time
const eopRows = ties.frames.instants;
function eopAt(t) {
  const k = Math.min(Math.max(Math.floor(t / STEP_TIE), 0), eopRows.length - 2);
  const u = (t - k * STEP_TIE) / STEP_TIE, p = eopRows[k], q = eopRows[k + 1];
  const lin = (a, b) => a + u * (b - a);
  return { dut1: lin(p.dut1, q.dut1), xp: lin(p.xp, q.xp), yp: lin(p.yp, q.yp) };
}

// Diagnostic only: Orekit's own GCRF -> ITRF, as a small rotation C_k = M_orekit,k * M_base,k^T applied to the
// base's matrix, its three small angles interpolated linearly between the hours. Also the angle of C_k.
const frameCorr = eopRows.map((row) => {
  const Mb = framesAt(row.utc, { dut1: row.dut1, xp: row.xp, yp: row.yp }).gcrfToItrf;
  const C = matMul(row.gcrfToItrf, matT(Mb));
  return { x: (C[5] - C[7]) / 2, y: (C[6] - C[2]) / 2, z: (C[1] - C[3]) / 2 };   // C ~ I - [theta]x, rows turn frames
});
function frameCorrAt(t) {
  const k = Math.min(Math.max(Math.floor(t / STEP_TIE), 0), frameCorr.length - 2);
  const u = (t - k * STEP_TIE) / STEP_TIE, p = frameCorr[k], q = frameCorr[k + 1];
  const th = add(p, mul(u, sub(q, p)));
  return [1, th.z, -th.y, -th.z, 1, th.x, th.y, -th.x, 1];
}

// ---------------------------------------------------------------- Sun and Moon
const smRows = ties.sunMoon.instants;
const smCorr = smRows.map((row) => {
  const tt = row.tt;
  return { sun: sub(row.sun, sunState(tt).r), moon: sub(row.moon, moonState(tt).r) };
});
function corrAt(t) {
  const k = Math.min(Math.max(Math.floor(t / STEP_TIE), 0), smCorr.length - 2);
  const u = (t - k * STEP_TIE) / STEP_TIE, p = smCorr[k], q = smCorr[k + 1];
  return { sun: add(p.sun, mul(u, sub(q.sun, p.sun))), moon: add(p.moon, mul(u, sub(q.moon, p.moon))) };
}

// ---------------------------------------------------------------- the environment at one instant
// Everything that depends only on time, computed once per stage time and reused across fixed-point iterations.
function environment(epochUtc, t, ephem, frames = 'base') {
  const utc = { a: epochUtc.a, b: epochUtc.b + t / 86400 };
  const f = framesAt(utc, eopAt(t));
  let M = f.gcrfToItrf;
  if (frames === 'orekit') M = matMul(frameCorrAt(t), M);
  const MT = matT(M);
  const tt = utcToTt(utc);
  let sun = sunState(tt).r, moon = moonState(tt).r;
  if (ephem === 'orekit') { const c = corrAt(t); sun = add(sun, c.sun); moon = add(moon, c.moon); }
  return { M, MT, sun, moon };
}

function thirdBody(gm, s, r) {
  const d = sub(s, r);
  const nd = norm(d), ns = norm(s);
  return add(mul(gm / (nd * nd * nd), d), mul(-gm / (ns * ns * ns), s));
}

// Acceleration in GCRF for a level, a state (r, v in GCRF) and the environment of its instant.
function acceleration(level, r, v, env, sc) {
  if (level === 'A') { const n = norm(r); return mul(-GM / (n * n * n), r); }
  const ri = matVec(env.M, r);
  const ai = level === 'B' ? fieldAcceleration(EGM2008_20, ri, 2, 0) : fieldAcceleration(EGM2008_20, ri, 20, 20);
  let a = matVec(env.MT, ai);
  if (level === 'B' || level === 'C') return a;
  a = add(a, thirdBody(GM_SUN, env.sun, r));
  a = add(a, thirdBody(GM_MOON, env.moon, r));
  if (level === 'D') return a;
  // G: drag. The atmosphere turns with the Earth about the ITRF pole: v_atm = MT (w x r_itrf).
  const vAtm = matVec(env.MT, V(-OMEGA * ri.y, OMEGA * ri.x, 0));
  const vr = sub(v, vAtm);
  const h = geodeticFromEcef(ri).h;
  const rho = RHO0 * Math.exp((H0 - h) / HSCALE);
  return add(a, mul(-0.5 * rho * sc.cd * sc.dragArea / sc.mass * norm(vr), vr));
}
// ======================================================= end of the copy

export { GM, environment, acceleration, eopAt, thirdBody };
export const STEP = STEP_TIE;
export const ORBITS = ['station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya'];
export const LEVELS = ['A', 'B', 'C', 'D'];
// PF-16-trajectories.md, "The bounds", rows A to D: [position m, velocity m/s].
export const BOUNDS = {
  station: { A: [3.00e-3, 3.00e-6], B: [0.0120, 2.10e-5], C: [0.0123, 2.14e-5], D: [0.0724, 8.74e-5] },
  'sun-synchronous': { A: [3.00e-3, 3.00e-6], B: [0.0631, 6.64e-5], C: [0.0636, 6.69e-5], D: [0.104, 1.06e-4] },
  gps: { A: [3.00e-3, 3.00e-6], B: [4.74e-3, 3.24e-6], C: [4.79e-3, 3.24e-6], D: [5.13, 7.95e-4] },
  geostationary: { A: [3.00e-3, 3.00e-6], B: [4.72e-3, 3.13e-6], C: [4.88e-3, 3.14e-6], D: [12.5, 9.51e-4] },
  transfer: { A: [3.00e-3, 3.00e-6], B: [0.0634, 9.93e-6], C: [0.0637, 9.97e-6], D: [3.83, 5.76e-4] },
  molniya: { A: [3.00e-3, 3.00e-6], B: [5.93e-3, 3.22e-6], C: [5.97e-3, 3.22e-6], D: [1.57, 2.04e-4] },
};

// ---------------------------------------------------------------- the environment interpolated (item 3 variant)
// Nodes every 3,600 s at the ties' instants. Sun and Moon: cubic Hermite in each hour from the series' own
// positions and velocities at the two nodes. Frame: GCRF -> ITRF = pole * Rz(gst) * NPB, with NPB and the pole
// matrix interpolated element by element (linear) and the sidereal angle linear (unwrapped) in the hour.
function rzMat(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; }
export function makeInterpolatedEnv(epochUtc, spanSeconds) {
  const n = Math.ceil(spanSeconds / STEP_TIE);
  const nodes = [];
  for (let k = 0; k <= n; k++) {
    const t = k * STEP_TIE;
    const utc = { a: epochUtc.a, b: epochUtc.b + t / 86400 };
    const f = framesAt(utc, eopAt(t));
    const npb = matMul(rzMat(-f.gst), f.gcrfToPef);
    const tt = utcToTt(utc);
    const s = sunState(tt), m = moonState(tt);
    nodes.push({ t, npb, pole: f.pole, gst: f.gst, sun: s, moon: m, M: f.gcrfToItrf });
  }
  for (let k = 1; k < nodes.length; k++) {   // unwrap the sidereal angle
    let g = nodes[k].gst;
    while (g < nodes[k - 1].gst) g += 2 * Math.PI;
    nodes[k].gst = g;
  }
  const herm = (p, q, u, H) => {
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
    return V(h00 * p.r.x + h10 * H * p.v.x + h01 * q.r.x + h11 * H * q.v.x,
      h00 * p.r.y + h10 * H * p.v.y + h01 * q.r.y + h11 * H * q.v.y,
      h00 * p.r.z + h10 * H * p.v.z + h01 * q.r.z + h11 * H * q.v.z);
  };
  const lin9 = (a, b, u) => a.map((x, i) => x + u * (b[i] - x));
  // TT seconds per UTC second are 1 here (no leap second in the span), so the series' velocities (m per TT s)
  // serve as d/dt of the node interval in UTC seconds.
  return function envAt(t) {
    const k = Math.min(Math.max(Math.floor(t / STEP_TIE), 0), nodes.length - 2);
    const u = (t - k * STEP_TIE) / STEP_TIE, p = nodes[k], q = nodes[k + 1];
    const npb = lin9(p.npb, q.npb, u), pole = lin9(p.pole, q.pole, u);
    const gst = p.gst + u * (q.gst - p.gst);
    const M = matMul(pole, matMul(rzMat(gst), npb));
    return { M, MT: matT(M), sun: herm(p.sun, q.sun, u, STEP_TIE), moon: herm(p.moon, q.moon, u, STEP_TIE) };
  };
}

// ---------------------------------------------------------------- one orbit at one level, with counters
export function makeModel(traj, level, opts = {}) {
  const epochUtc = traj.epoch.utcJd, sc = traj.spacecraft;
  const span = traj.spanDays * 86400;
  const cnt = { env: 0, acc: 0 };
  const envFn = opts.envAt ?? ((t) => environment(epochUtc, t, 'base', 'base'));
  const envAt = level === 'A' ? () => null : (t) => { cnt.env++; return envFn(t); };
  const accel = (r, v, env) => { cnt.acc++; return acceleration(level, r, v, env, traj.spacecraft); };
  // first-order form, one environment per call (explicit Runge-Kutta stages are at distinct times)
  const f = (t, y) => {
    const a = accel(V(y[0], y[1], y[2]), V(y[3], y[4], y[5]), envAt(t));
    return [y[3], y[4], y[5], a.x, a.y, a.z];
  };
  return { traj, level, sc, cnt, envAt, accel, f, y0: traj.levels[level].states[0].slice(), span, step: STEP_TIE, epochUtc };
}

// ======================================================= (a) the app's Dormand-Prince 5(4) loop
// src/physics/propagator/propagate.ts cowell(), lines 152-200, statement for statement for everything that moves
// t, h and y: same coefficients, start step 30 s, error |y5 - y4| (position only) / |r5|, the h > 0.5 floor, the
// 3,600 s cap, the 0.2 and 4 limits, 7 evaluations per attempted step (no reuse of the last stage). Left out:
// the samples (elementsOf calls that do not touch t, h or y) and onProgress. The re-entry stops are kept as a
// check that throws (none of these orbits comes near them).
const DP_C = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1];
const DP_A = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
const DP_B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const DP_B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];
const R_EARTH_APP = 6371e3, REENTRY_ALTITUDE = 120e3;   // the app's, used only by the stop check
export function dp54App(model, y0, t0, duration, tol) {
  const deriv = (t, y) => model.f(t0 + t, y);
  let y = y0.slice();
  let t = 0, h = 30, steps = 0, attempts = 0;
  while (t < duration) {
    h = Math.min(h, duration - t);
    attempts++;
    const k = [deriv(t, y)];
    for (let s = 1; s < 7; s++) {
      const ys = y.map((yi, j) => yi + h * DP_A[s].reduce((acc, aij, m) => acc + aij * k[m][j], 0));
      k.push(deriv(t + DP_C[s] * h, ys));
    }
    const y5 = y.map((yi, j) => yi + h * DP_B5.reduce((acc, b, m) => acc + b * k[m][j], 0));
    const y4 = y.map((yi, j) => yi + h * DP_B4.reduce((acc, b, m) => acc + b * k[m][j], 0));
    const rn = Math.hypot(y5[0], y5[1], y5[2]);
    const err = Math.hypot(y5[0] - y4[0], y5[1] - y4[1], y5[2] - y4[2]) / rn;
    if (err > tol && h > 0.5) { h *= Math.max(0.2, 0.9 * (tol / err) ** 0.2); continue; }
    t += h;
    y = y5;
    steps++;
    h *= Math.min(4, 0.9 * (tol / Math.max(err, 1e-300)) ** 0.2);
    h = Math.min(h, 3600);
    if (rn - R_EARTH_APP < REENTRY_ALTITUDE * 0.5) throw new Error('re-entry stop reached');
  }
  return { y, steps, attempts };
}
// The app reaches an hourly instant only by a new call from the previous hour's end (as wo_before_measure.mjs
// does): the single run gives the end state; the chain of hourly calls gives the hourly states.
export function runDp54(model, tol, hourly = true) {
  const c0 = { ...model.cnt };
  const single = dp54App(model, model.y0, 0, model.span, tol);
  const single_cost = { env: model.cnt.env - c0.env, acc: model.cnt.acc - c0.acc, steps: single.steps, attempts: single.attempts };
  if (!hourly) return { end: single.y, cost: single_cost };
  const c1 = { ...model.cnt };
  const hours = [model.y0];
  let y = model.y0, steps = 0;
  const n = Math.round(model.span / model.step);
  for (let k = 0; k < n; k++) {
    const r = dp54App(model, y, k * model.step, model.step, tol);
    y = r.y; steps += r.steps; hours.push(y);
  }
  const chain_cost = { env: model.cnt.env - c1.env, acc: model.cnt.acc - c1.acc, steps };
  return { end: single.y, cost: single_cost, hourly: hours, chainEnd: y, chainCost: chain_cost };
}

// ======================================================= (b) Dormand-Prince 8(5,3), "DOP853"
// Coefficients: E. Hairer, S. P. Norsett, G. Wanner, Solving Ordinary Differential Equations I, 2nd ed.,
// Springer 1993, section II.10, and its Fortran code dop853.f (the same values are carried by the SciPy module
// scipy/integrate/_ivp/dop853_coefficients.py). Typed from memory of those sources; checked by verify_dop853.mjs
// (all 200 order conditions to order 8, the embedded estimates, the dense output's order, and an order test).
export const D8 = (() => {
  const C = [0.0, 0.526001519587677318785587544488e-01, 0.789002279381515978178381316732e-01,
    0.118350341907227396726757197510, 0.281649658092772603273242802490, 0.333333333333333333333333333333,
    0.25, 0.307692307692307692307692307692, 0.651282051282051282051282051282, 0.6,
    0.857142857142857142857142857142, 1.0, 1.0, 0.1, 0.2, 0.777777777777777777777777777778];
  const A = Array.from({ length: 16 }, () => new Array(16).fill(0));
  A[1][0] = 5.26001519587677318785587544488e-2;
  A[2][0] = 1.97250569845378994544595329183e-2; A[2][1] = 5.91751709536136983633785987549e-2;
  A[3][0] = 2.95875854768068491816892993775e-2; A[3][2] = 8.87627564304205475450678981324e-2;
  A[4][0] = 2.41365134159266685502369798665e-1; A[4][2] = -8.84549479328286085344864962717e-1; A[4][3] = 9.24834003261792003115737966543e-1;
  A[5][0] = 3.7037037037037037037037037037e-2; A[5][3] = 1.70828608729473871279604482173e-1; A[5][4] = 1.25467687566822425016691814123e-1;
  A[6][0] = 3.7109375e-2; A[6][3] = 1.70252211019544039314978060272e-1; A[6][4] = 6.02165389804559606850219397283e-2; A[6][5] = -1.7578125e-2;
  A[7][0] = 3.70920001185047927108779319836e-2; A[7][3] = 1.70383925712239993810214054705e-1; A[7][4] = 1.07262030446373284651809199168e-1;
  A[7][5] = -1.53194377486244017527936158236e-2; A[7][6] = 8.27378916381402288758473766002e-3;
  A[8][0] = 6.24110958716075717114429577812e-1; A[8][3] = -3.36089262944694129406857109825; A[8][4] = -8.68219346841726006818189891453e-1;
  A[8][5] = 2.75920996994467083049415600797e1; A[8][6] = 2.01540675504778934086186788979e1; A[8][7] = -4.34898841810699588477366255144e1;
  A[9][0] = 4.77662536438264365890433908527e-1; A[9][3] = -2.48811461997166764192642586468; A[9][4] = -5.90290826836842996371446475743e-1;
  A[9][5] = 2.12300514481811942347288949897e1; A[9][6] = 1.52792336328824235832596922938e1; A[9][7] = -3.32882109689848629194453265587e1;
  A[9][8] = -2.03312017085086261358222928593e-2;
  A[10][0] = -9.3714243008598732571704021658e-1; A[10][3] = 5.18637242884406370830023853209; A[10][4] = 1.09143734899672957818500254654;
  A[10][5] = -8.14978701074692612513997267357; A[10][6] = -1.85200656599969598641566180701e1; A[10][7] = 2.27394870993505042818970056734e1;
  A[10][8] = 2.49360555267965238987089396762; A[10][9] = -3.0467644718982195003823669022;
  A[11][0] = 2.27331014751653820792359768449; A[11][3] = -1.05344954667372501984066689879e1; A[11][4] = -2.00087205822486249909675718444;
  A[11][5] = -1.79589318631187989172765950534e1; A[11][6] = 2.79488845294199600508499808837e1; A[11][7] = -2.85899827713502369474065508674;
  A[11][8] = -8.87285693353062954433549289258; A[11][9] = 1.23605671757943030647266201528e1; A[11][10] = 6.43392746015763530355970484046e-1;
  A[12][0] = 5.42937341165687622380535766363e-2; A[12][5] = 4.45031289275240888144113950566; A[12][6] = 1.89151789931450038304281599044;
  A[12][7] = -5.8012039600105847814672114227; A[12][8] = 3.1116436695781989440891606237e-1; A[12][9] = -1.52160949662516078556178806805e-1;
  A[12][10] = 2.01365400804030348374776537501e-1; A[12][11] = 4.47106157277725905176885569043e-2;
  A[13][0] = 5.61675022830479523392909219681e-2; A[13][6] = 2.53500210216624811088794765333e-1; A[13][7] = -2.46239037470802489917441475441e-1;
  A[13][8] = -1.24191423263816360469010140626e-1; A[13][9] = 1.5329179827876569731206322685e-1; A[13][10] = 8.20105229563468988491666602057e-3;
  A[13][11] = 7.56789766054569976138603589584e-3; A[13][12] = -8.298e-3;
  A[14][0] = 3.18346481635021405060768473261e-2; A[14][5] = 2.83009096723667755288322961402e-2; A[14][6] = 5.35419883074385676223797384372e-2;
  A[14][7] = -5.49237485713909884646569340306e-2; A[14][10] = -1.08347328697249322858509316994e-4; A[14][11] = 3.82571090835658412954920192323e-4;
  A[14][12] = -3.40465008687404560802977114492e-4; A[14][13] = 1.41312443674632500278074618366e-1;
  A[15][0] = -4.28896301583791923408573538692e-1; A[15][5] = -4.69762141536116384314449447206; A[15][6] = 7.68342119606259904184240953878;
  A[15][7] = 4.06898981839711007970213554331; A[15][8] = 3.56727187455281109270669543021e-1; A[15][12] = -1.39902416515901462129418009734e-3;
  A[15][13] = 2.9475147891527723389556272149; A[15][14] = -9.15095847217987001081870187138;
  const B = A[12].slice(0, 12);
  const E3 = [...B, 0];
  E3[0] -= 0.244094488188976377952755905512; E3[8] -= 0.733846688281611857341361741547; E3[11] -= 0.220588235294117647058823529412e-1;
  const E5 = new Array(13).fill(0);
  E5[0] = 0.1312004499419488073250102996e-1; E5[5] = -0.1225156446376204440720569753e+1; E5[6] = -0.4957589496572501915214079952;
  E5[7] = 0.1664377182454986536961530415e+1; E5[8] = -0.3503288487499736816886487290; E5[9] = 0.3341791187130174790297318841;
  E5[10] = 0.8192320648511571246570742613e-1; E5[11] = -0.2235530786388629525884427845e-1;
  const D = Array.from({ length: 4 }, () => new Array(16).fill(0));
  [[0, -0.84289382761090128651353491142e+1], [5, 0.56671495351937776962531783590], [6, -0.30689499459498916912797304727e+1],
    [7, 0.23846676565120698287728149680e+1], [8, 0.21170345824450282767155149946e+1], [9, -0.87139158377797299206789907490],
    [10, 0.22404374302607882758541771650e+1], [11, 0.63157877876946881815570249290], [12, -0.88990336451333310820698117400e-1],
    [13, 0.18148505520854727256656404962e+2], [14, -0.91946323924783554000451984436e+1], [15, -0.44360363875948939664310572000e+1]]
    .forEach(([j, x]) => { D[0][j] = x; });
  [[0, 0.10427508642579134603413151009e+2], [5, 0.24228349177525818288430175319e+3], [6, 0.16520045171727028198505394887e+3],
    [7, -0.37454675472269020279518312152e+3], [8, -0.22113666853125306036270938578e+2], [9, 0.77334326684722638389603898808e+1],
    [10, -0.30674084731089398182061213626e+2], [11, -0.93321305264302278729567221706e+1], [12, 0.15697238121770843886131091075e+2],
    [13, -0.31139403219565177677282850411e+2], [14, -0.93529243588444783865713862664e+1], [15, 0.35816841486394083752465898540e+2]]
    .forEach(([j, x]) => { D[1][j] = x; });
  [[0, 0.19985053242002433820987653617e+2], [5, -0.38703730874935176555105901742e+3], [6, -0.18917813819516756882830838328e+3],
    [7, 0.52780815920542364900561016686e+3], [8, -0.11573902539959630126141871134e+2], [9, 0.68812326946963000169666922661e+1],
    [10, -0.10006050966910838403183860980e+1], [11, 0.77771377980534432092869265740], [12, -0.27782057523535084065932004339e+1],
    [13, -0.60196695231264120758267380846e+2], [14, 0.84320405506677161018159903784e+2], [15, 0.11992291136182789328035130030e+2]]
    .forEach(([j, x]) => { D[2][j] = x; });
  [[0, -0.25693933462703749003312586129e+2], [5, -0.15418974869023643374053993627e+3], [6, -0.23152937917604549567536039109e+3],
    [7, 0.35763911791061412378285349910e+3], [8, 0.93405324183624310003907691704e+2], [9, -0.37458323136451633156875139351e+2],
    [10, 0.10409964950896230045147246184e+3], [11, 0.29840293426660503123344363579e+2], [12, -0.43533456590011143754432175058e+2],
    [13, 0.96324553959188282948394950600e+2], [14, -0.39177261675615439165231486172e+2], [15, -0.14972683625798562581422125276e+3]]
    .forEach(([j, x]) => { D[3][j] = x; });
  return { C, A, B, E3, E5, D };
})();

// One DOP853 step from (t, y) with first stage k0 = f(t, y). Returns y_new, k (13 stages, the last f(t+h, y_new)).
function d8step(f, t, y, h, k0) {
  const { C, A } = D8;
  const k = [k0];
  for (let s = 1; s < 12; s++) {
    const ys = y.slice();
    for (let m = 0; m < s; m++) { const a = A[s][m]; if (a !== 0) { const km = k[m]; for (let j = 0; j < 6; j++) ys[j] += h * a * km[j]; } }
    k.push(f(t + C[s] * h, ys));
  }
  const yn = y.slice();
  for (let m = 0; m < 12; m++) { const b = D8.B[m]; if (b !== 0) for (let j = 0; j < 6; j++) yn[j] += h * b * k[m][j]; }
  k.push(f(t + h, yn));
  return { yn, k };
}
// Dense output of the last step (three more stages, 13, 14, 15), as dop853.f's contd8 / SciPy's Dop853DenseOutput.
function d8dense(f, t, y, h, yn, k) {
  const { C, A, D } = D8;
  const K = k.slice();
  for (let s = 13; s < 16; s++) {
    const ys = y.slice();
    for (let m = 0; m < s; m++) { const a = A[s][m]; if (a !== 0) for (let j = 0; j < 6; j++) ys[j] += h * a * K[m][j]; }
    K.push(f(t + C[s] * h, ys));
  }
  const F = Array.from({ length: 7 }, () => new Array(6).fill(0));
  for (let j = 0; j < 6; j++) {
    const dy = yn[j] - y[j];
    F[0][j] = dy; F[1][j] = h * K[0][j] - dy; F[2][j] = 2 * dy - h * (K[12][j] + K[0][j]);
    for (let r = 0; r < 4; r++) { let s = 0; for (let m = 0; m < 16; m++) s += D[r][m] * K[m][j]; F[3 + r][j] = h * s; }
  }
  return (tau) => {
    const x = (tau - t) / h;
    const out = new Array(6).fill(0);
    for (let j = 0; j < 6; j++) {
      let v = 0;
      for (let i = 0; i < 7; i++) { v += F[6 - i][j]; v *= i % 2 === 0 ? x : 1 - x; }
      out[j] = v + y[j];
    }
    return out;
  };
}
export const d8internals = { d8step, d8dense };

// The error measure: Hairer's combination of the 5th- and 3rd-order estimates (dop853.f), each component
// scaled by tol * |r_new| for the position and tol * |v_new| for the velocity (a relative error of the position
// and velocity vectors, frame-free). Step: h * min(6, max(1/3, 0.9 * err^(-1/8))), no growth after a rejection;
// start step 60 s; no largest step except the end of the span; the last step is cut to land on it.
export function runDop853(model, tol, wantHourly = true) {
  const f = model.f, span = model.span, H = model.step;
  const c0 = { ...model.cnt };
  let t = 0, y = model.y0.slice(), h = 60, k0 = f(0, y);
  let steps = 0, rejected = 0, denseCalls = 0, lastRejected = false;
  const hourly = [y.slice()];
  let nextHour = H;
  while (t < span) {
    if (t + h > span) h = span - t;
    const { yn, k } = d8step(f, t, y, h, k0);
    const rn = Math.hypot(yn[0], yn[1], yn[2]), vn = Math.hypot(yn[3], yn[4], yn[5]);
    let e5 = 0, e3 = 0;
    for (let j = 0; j < 6; j++) {
      const sc = tol * (j < 3 ? rn : vn);
      let s5 = 0, s3 = 0;
      for (let m = 0; m < 13; m++) { s5 += D8.E5[m] * k[m][j]; s3 += D8.E3[m] * k[m][j]; }
      e5 += (s5 / sc) ** 2; e3 += (s3 / sc) ** 2;
    }
    let deno = e5 + 0.01 * e3; if (deno <= 0) deno = 1;
    const err = Math.abs(h) * e5 / Math.sqrt(deno * 6);
    const fac = 0.9 * Math.max(err, 1e-300) ** (-1 / 8);
    if (err > 1) { h *= Math.max(1 / 3, Math.min(1, fac)); rejected++; lastRejected = true; continue; }
    // accepted
    const tn = t + h;
    if (wantHourly) {
      let dense = null;
      while (nextHour <= span && nextHour <= tn + 1e-9) {
        if (Math.abs(nextHour - tn) < 1e-9) hourly.push(yn.slice());
        else { if (!dense) { dense = d8dense(f, t, y, h, yn, k); denseCalls++; } hourly.push(dense(nextHour)); }
        nextHour += H;
      }
    }
    t = tn; y = yn; k0 = k[12]; steps++;
    h *= lastRejected ? Math.min(1, fac) : Math.min(6, Math.max(1 / 3, fac));
    lastRejected = false;
    if (span - t < 1e-9) t = span;
  }
  return { end: y, hourly: wantHourly ? hourly : null, cost: { env: model.cnt.env - c0.env, acc: model.cnt.acc - c0.acc, steps, rejected, denseCalls } };
}

// ======================================================= (c) Gauss-Legendre collocation, 5 stages (order 10)
// pf16_gate_integration.mjs lines 140-205, statement for statement, with the model's counted environment.
function legendre(n, x) { // P_n(x), P_n'(x)
  let p0 = 1, p1 = x;
  for (let k = 2; k <= n; k++) { const p2 = ((2 * k - 1) * x * p1 - (k - 1) * p0) / k; p0 = p1; p1 = p2; }
  return [p1, (n * (x * p1 - p0)) / (x * x - 1)];
}
function gaussTableau(s) {
  const x = [];
  for (let i = 1; i <= s; i++) {
    let r = Math.cos(Math.PI * (i - 0.25) / (s + 0.5));
    for (let it = 0; it < 100; it++) { const [p, dp] = legendre(s, r); const dr = p / dp; r -= dr; if (Math.abs(dr) < 1e-17) break; }
    x.push(r);
  }
  const w = x.map((r) => 2 / ((1 - r * r) * legendre(s, r)[1] ** 2));
  const c = x.map((r) => (1 + r) / 2).sort((p, q) => p - q);
  const lag = (j, tau) => c.reduce((acc, cm, m) => (m === j ? acc : acc * (tau - cm) / (c[j] - cm)), 1);
  const integ = (j, upper) => x.reduce((acc, r, q) => acc + w[q] * (upper / 2) * lag(j, (upper / 2) * (1 + r)), 0);
  const A = c.map((ci) => c.map((_, j) => integ(j, ci)));
  const b = c.map((_, j) => integ(j, 1));
  return { c, A, b };
}
export const GL = gaussTableau(5);
function glStep(f, envs, t, h, r, v) {
  const s = GL.c.length;
  const a0 = f(r, v, envs[0]);
  let kr = Array.from({ length: s }, () => v);   // derivative of r at each stage
  let kv = Array.from({ length: s }, () => a0);  // derivative of v at each stage
  let iters = 0;
  for (; iters < 60; iters++) {
    const nr = [], nv = [];
    let change = 0;
    for (let i = 0; i < s; i++) {
      let Ri = r, Vi = v;
      for (let j = 0; j < s; j++) { Ri = add(Ri, mul(h * GL.A[i][j], kr[j])); Vi = add(Vi, mul(h * GL.A[i][j], kv[j])); }
      nr.push(Vi); nv.push(f(Ri, Vi, envs[i + 1]));
      change = Math.max(change, norm(sub(nv[i], kv[i])) / norm(nv[i]), norm(sub(nr[i], kr[i])) / norm(nr[i]));
    }
    kr = nr; kv = nv;
    if (change < 1e-15) { iters++; break; }
  }
  let R = r, Vv = v;
  for (let j = 0; j < s; j++) { R = add(R, mul(h * GL.b[j], kr[j])); Vv = add(Vv, mul(h * GL.b[j], kv[j])); }
  return { r: R, v: Vv, iters };
}
export function runGL(model, h, y0 = model.y0, nSteps = null) {
  const c0 = { ...model.cnt };
  const span = model.span;
  let r = V(y0[0], y0[1], y0[2]), v = V(y0[3], y0[4], y0[5]);
  const n = nSteps ?? Math.round(span / h), perHour = Math.round(model.step / h);
  if (nSteps === null && (Math.abs(n * h - span) > 1e-9 || Math.abs(perHour * h - model.step) > 1e-9)) throw new Error(`step ${h} does not divide the hour`);
  const hourly = [[r.x, r.y, r.z, v.x, v.y, v.z]];
  const states = [hourly[0]];
  let maxIt = 0, sumIt = 0;
  for (let k = 0; k < n; k++) {
    const t = k * h;
    const envs = [model.envAt(t), ...GL.c.map((ci) => model.envAt(t + ci * h))];
    const st = glStep(model.accel, envs, t, h, r, v);
    r = st.r; v = st.v; maxIt = Math.max(maxIt, st.iters); sumIt += st.iters;
    const y = [r.x, r.y, r.z, v.x, v.y, v.z];
    if (nSteps !== null) states.push(y);
    else if ((k + 1) % perHour === 0) hourly.push(y);
  }
  return { end: [r.x, r.y, r.z, v.x, v.y, v.z], hourly, states, cost: { env: model.cnt.env - c0.env, acc: model.cnt.acc - c0.acc, steps: n, maxIt, meanIt: sumIt / n } };
}

// ======================================================= (d) Adams-Stormer multistep, PECE, fixed step
// For r'' = a(t, r, v):  r_{n+1} = r_n + h v_n + h^2 sum beta_j a_j,  v_{n+1} = v_n + h sum alpha_j a_j, with
// alpha_j = int_0^1 L_j(s) ds and beta_j = int_0^1 (1 - s) L_j(s) ds over the Lagrange basis of the nodes.
// Predictor: the k nodes t_n .. t_{n-k+1}; corrector: the k + 1 nodes t_{n+1} .. t_{n-k+1}; order k + 1.
// Both evaluations of a step are at t_{n+1}, so they share one environment: 1 environment and 2 accelerations
// per step. Start: k - 1 steps of the Gauss-Legendre method above at the same step (counted).
// The weights are computed exactly in rational arithmetic (BigInt) and rounded once.
const gcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
class Q {
  constructor(n, d = 1n) { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; this.n = n / g; this.d = d / g; }
  add(o) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { return new Q(this.n * o.n, this.d * o.d); }
  div(o) { return new Q(this.n * o.d, this.d * o.n); }
  toNumber() { // correctly rounded enough: scale to 2^80
    const s = 80n; return Number((this.n << s) / this.d) / 2 ** 80;
  }
}
export function multistepWeights(nodes) { // nodes: integers (s in units of h from t_n)
  const qs = nodes.map((s) => new Q(BigInt(s)));
  return qs.map((sj, j) => {
    // Lagrange basis polynomial coefficients (ascending powers)
    let poly = [new Q(1n)];
    let den = new Q(1n);
    qs.forEach((sm, m) => {
      if (m === j) return;
      const next = Array.from({ length: poly.length + 1 }, () => new Q(0n));
      poly.forEach((c, p) => { next[p + 1] = next[p + 1].add(c); next[p] = next[p].sub(c.mul(sm)); });
      poly = next; den = den.mul(sj.sub(sm));
    });
    let alpha = new Q(0n), beta = new Q(0n);
    poly.forEach((c, p) => {
      const P = BigInt(p);
      alpha = alpha.add(c.div(new Q(P + 1n)));                                    // int s^p
      beta = beta.add(c.div(new Q(P + 1n)).sub(c.div(new Q(P + 2n))));            // int (1-s) s^p
    });
    return { alpha: alpha.div(den).toNumber(), beta: beta.div(den).toNumber() };
  });
}
export function runMultistep(model, h, k) {
  const c0 = { ...model.cnt };
  const span = model.span;
  const n = Math.round(span / h), perHour = Math.round(model.step / h);
  if (Math.abs(n * h - span) > 1e-9 || Math.abs(perHour * h - model.step) > 1e-9) throw new Error(`step ${h} does not divide the hour`);
  const P = multistepWeights(Array.from({ length: k }, (_, j) => -j));        // 0, -1, ..., -(k-1)
  const Cw = multistepWeights(Array.from({ length: k + 1 }, (_, j) => 1 - j)); // 1, 0, ..., -(k-1)
  // start-up by Gauss-Legendre
  const start = runGL(model, h, model.y0, k - 1);
  const acc = (t, y) => { const e = model.envAt(t); const a = model.accel(V(y[0], y[1], y[2]), V(y[3], y[4], y[5]), e); return [a.x, a.y, a.z]; };
  const hist = start.states.map((y, j) => acc(j * h, y)).reverse();   // hist[0] = a_n (newest)
  let y = start.states[k - 1].slice();
  const hourly = [model.y0.slice()];
  for (let j = 1; j <= k - 1; j++) if (j % perHour === 0) hourly.push(start.states[j]);
  for (let s = k - 1; s < n; s++) {
    const t1 = (s + 1) * h;
    const yp = y.slice();
    for (let c = 0; c < 3; c++) {
      let sa = 0, sb = 0;
      for (let j = 0; j < k; j++) { sa += P[j].alpha * hist[j][c]; sb += P[j].beta * hist[j][c]; }
      yp[c] = y[c] + h * y[3 + c] + h * h * sb;
      yp[3 + c] = y[3 + c] + h * sa;
    }
    const env = model.envAt(t1);
    let a1 = model.accel(V(yp[0], yp[1], yp[2]), V(yp[3], yp[4], yp[5]), env);
    let anew = [a1.x, a1.y, a1.z];
    const yc = y.slice();
    for (let c = 0; c < 3; c++) {
      let sa = Cw[0].alpha * anew[c], sb = Cw[0].beta * anew[c];
      for (let j = 0; j < k; j++) { sa += Cw[j + 1].alpha * hist[j][c]; sb += Cw[j + 1].beta * hist[j][c]; }
      yc[c] = y[c] + h * y[3 + c] + h * h * sb;
      yc[3 + c] = y[3 + c] + h * sa;
    }
    a1 = model.accel(V(yc[0], yc[1], yc[2]), V(yc[3], yc[4], yc[5]), env);
    anew = [a1.x, a1.y, a1.z];
    hist.pop(); hist.unshift(anew);
    y = yc;
    if ((s + 1) % perHour === 0) hourly.push(y.slice());
  }
  return { end: y, hourly, cost: { env: model.cnt.env - c0.env, acc: model.cnt.acc - c0.acc, steps: n, startSteps: k - 1, startEnv: start.cost.env, startAcc: start.cost.acc } };
}

// ---------------------------------------------------------------- comparisons
export const dist = (p, q, off) => Math.hypot(p[off] - q[off], p[off + 1] - q[off + 1], p[off + 2] - q[off + 2]);
export function compare(run, ref) {
  const e = ref[ref.length - 1];
  let maxDr = 0, maxDv = 0;
  if (run.hourly) {
    if (run.hourly.length !== ref.length) throw new Error(`hourly count ${run.hourly.length} vs ${ref.length}`);
    ref.forEach((s, k) => { maxDr = Math.max(maxDr, dist(run.hourly[k], s, 0)); maxDv = Math.max(maxDv, dist(run.hourly[k], s, 3)); });
  }
  return { drEnd: dist(run.end, e, 0), dvEnd: dist(run.end, e, 3), maxHourlyDr: run.hourly ? maxDr : null, maxHourlyDv: run.hourly ? maxDv : null };
}
export const fromState = (s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
export const toState = (y) => ({ r: V(y[0], y[1], y[2]), v: V(y[3], y[4], y[5]) });

// ======================================================= added for the E and G pre-check (nothing above this
// line is changed except the TRAJ path at the top)
// ---------------------------------------------------------------- level E: radiation pressure with the Earth's shadow
// The reference's constants (orekit-ties.json, constants.radiation), passed in, not the app's.
const RADC = ties.constants.radiation;
export const SRP = {
  P_REF: RADC.referencePressure.value, D_REF: RADC.referenceDistance.value, K_REF: RADC.kRef.value,
  R_SUN: RADC.sunRadius.value, AE: RADC.occultingBody.equatorialRadius, FLAT: RADC.occultingBody.flattening,
};
SRP.BE = SRP.AE * (1 - SRP.FLAT);
const ANGULAR_MARGIN = 1e-10;   // the ties' text: the umbra and the full-light tests at 1e-10 rad
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
// the angle between two vectors, as Hipparchus' Vector3D.angle (acos, or the cross product near 0 and pi)
function angle(a, b) {
  const nn = norm(a) * norm(b);
  const c = dot(a, b) / nn;
  if (c < -0.9999 || c > 0.9999) { const s = norm(cross(a, b)) / nn; return c >= 0 ? Math.asin(s) : Math.PI - Math.asin(s); }
  return Math.acos(c);
}
// The point on the limb of the ellipsoid (body frame) seen from o, in the plane through o, the centre and the
// outside point s; of the two tangency points, the one closer to s. Tangency points from o lie on the polar plane
// p . Q o = 1 (Q = diag(1/a^2, 1/a^2, 1/b^2)); cut with the plane p . n = 0, n = o x s, that is a line; the line
// meets the ellipsoid at the two points.
export function pointOnLimb(o, s, a = SRP.AE, b = SRP.BE, far = false) {
  const qa = 1 / (a * a), qb = 1 / (b * b);
  const Qm = (p) => V(p.x * qa, p.y * qa, p.z * qb);
  const n0 = cross(o, s); const nn = norm(n0); const nh = mul(1 / nn, n0);
  const q = Qm(o);
  const m = sub(q, mul(dot(q, nh), nh));
  const p0 = mul(1 / dot(m, q), m);
  const d = cross(nh, q);
  const Qd = Qm(d);
  const A = dot(d, Qd), B = dot(p0, Qd), C = dot(p0, Qm(p0)) - 1;
  const disc = Math.sqrt(Math.max(0, B * B - A * C));
  const p1 = add(p0, mul((-B + disc) / A, d)), p2 = add(p0, mul((-B - disc) / A, d));
  const near1 = norm(sub(p1, s)) <= norm(sub(p2, s));
  return near1 !== far ? p1 : p2;   // far: the other tangency point (a diagnostic only)
}
// The three angles of the occultation engine, from the spacecraft (body-frame positions of the spacecraft and the Sun).
// shape: 'ellipsoid' (limb on the ellipsoid), 'sphere' (a sphere of the equatorial radius), or 'ellipsoid-far'
// (a diagnostic: the tangency point on the far side from the Sun).
export function shadowAngles(psat, psun, shape) {
  const ps = sub(psat, psun);                 // Sun to spacecraft
  const separation = angle(ps, psat);         // between the directions to the Sun and to the centre, from the spacecraft
  let limb;
  if (shape === 'sphere') limb = Math.asin(SRP.AE / norm(psat));
  else { const pl = pointOnLimb(psat, psun, SRP.AE, SRP.BE, shape === 'ellipsoid-far'); limb = angle(psat, sub(psat, pl)); }
  const sunR = Math.asin(SRP.R_SUN / norm(ps));
  return { separation, limb, sunR };
}
// The lighting ratio: 0 in the umbra, 1 outside the penumbra, between them 1 - overlap of the two apparent discs /
// the Sun's disc (the planar formula of the circle-circle overlap, in angles).
export function maskingRatio({ separation: sep, limb: aE, sunR: aS }) {
  if (sep - aE + aS <= ANGULAR_MARGIN) return 0;
  if (sep - aE - aS < -ANGULAR_MARGIN) {
    const sEA2 = sep * sep, oo2sEA = 1 / (2 * sep), aS2 = aS * aS, aE2 = aE * aE, aE2maS2 = aE2 - aS2;
    const alpha1 = (sEA2 - aE2maS2) * oo2sEA, alpha2 = (sEA2 + aE2maS2) * oo2sEA;
    const almost1 = 1 - 2 ** -53;
    const a1oaS = Math.min(almost1, Math.max(-almost1, alpha1 / aS));
    const aS2ma12 = Math.max(0, aS2 - alpha1 * alpha1);
    const a2oaE = Math.min(almost1, Math.max(-almost1, alpha2 / aE));
    const aE2ma22 = Math.max(0, aE2 - alpha2 * alpha2);
    const P1 = aS2 * Math.acos(a1oaS) - alpha1 * Math.sqrt(aS2ma12);
    const P2 = aE2 * Math.acos(a2oaE) - alpha2 * Math.sqrt(aE2ma22);
    return 1 - (P1 + P2) / (Math.PI * aS2);
  }
  return 1;
}
// Shadow functions for edge location: [penumbra edge, umbra edge]; negative inside.
export function shadowG(r, env, shape) {
  const a = shadowAngles(matVec(env.M, r), matVec(env.M, env.sun), shape === 'none' ? 'ellipsoid' : shape);
  return [a.separation - a.limb - a.sunR, a.separation - a.limb + a.sunR];
}
export function lightingRatio(r, env, shape) {
  if (shape === 'none') return 1;
  return maskingRatio(shadowAngles(matVec(env.M, r), matVec(env.M, env.sun), shape));
}
// P_ref (D_ref / d)^2 Cr A / m along the Sun-to-spacecraft direction, times the lighting ratio; d = |r - r_sun|.
export function srpAcceleration(r, env, sc, shape) {
  const ratio = lightingRatio(r, env, shape);
  if (ratio === 0) return V(0, 0, 0);
  const ss = sub(r, env.sun);
  const r2 = dot(ss, ss);
  const p = ratio * SRP.P_REF * SRP.D_REF * SRP.D_REF / r2;
  return mul(p / Math.sqrt(r2) * sc.cr * sc.srpArea / sc.mass, ss);
}

// One orbit at level D, E or G, with counters. opts: envAt, shadow ('ellipsoid' | 'sphere' | 'none').
export function makeModelX(traj, level, opts = {}) {
  const epochUtc = traj.epoch.utcJd, sc = traj.spacecraft;
  const span = traj.spanDays * 86400;
  const shape = opts.shadow ?? 'ellipsoid';
  const cnt = { env: 0, acc: 0, g: 0 };
  const envFn = opts.envAt ?? ((t) => environment(epochUtc, t, 'base', 'base'));
  const envAt = (t) => { cnt.env++; return envFn(t); };
  const accel = (r, v, env) => {
    cnt.acc++;
    if (level === 'E') return add(acceleration('D', r, v, env, sc), srpAcceleration(r, env, sc, shape));
    return acceleration(level, r, v, env, sc);
  };
  const f = (t, y) => {
    const a = accel(V(y[0], y[1], y[2]), V(y[3], y[4], y[5]), envAt(t));
    return [y[3], y[4], y[5], a.x, a.y, a.z];
  };
  const g = level === 'E' && shape !== 'none' ? (t, y) => { cnt.g++; return shadowG(V(y[0], y[1], y[2]), envAt(t), shape); } : null;
  const refLevel = traj.levels[level] ? level : 'D';
  return { traj, level, shape, sc, cnt, envAt, accel, f, g, y0: traj.levels[refLevel].states[0].slice(), span, step: STEP_TIE, epochUtc };
}

// DOP853 as runDop853 above (same error measure, same step control, same start step, same dense output), with
// a log of every attempted step and, when opts.events is set and the model has shadow functions, location of the
// shadow edges: after a step is accepted, the two shadow functions are evaluated at its end; on a change of sign
// the step is not taken, the earliest root is found by bisection on the step's dense output (to 1e-7 s), and the
// integration goes to that instant exactly (the step cut to land on it, with the usual error control) and continues
// from it. With opts.events unset the steps are those of runDop853 (checked in checks.mjs).
export function runDop853X(model, tol, opts = {}) {
  const f = model.f, span = model.span, H = model.step;
  const events = !!opts.events && !!model.g;
  const c0 = { ...model.cnt };
  let t = 0, y = model.y0.slice(), h = 60, k0 = f(0, y);
  let steps = 0, rejected = 0, denseCalls = 0, lastRejected = false;
  const hourly = [y.slice()];
  let nextHour = H;
  const log = [];                 // [t, h, accepted (1/0), cut (1 if cut to an edge or the span end)]
  const edges = [];               // [time, which (0 penumbra, 1 umbra), direction (-1 entering, +1 leaving)]
  let gPrev = events ? model.g(0, y) : null;
  let target = span, pending = null;
  while (t < span) {
    let cut = 0;
    if (t + h >= target) { h = target - t; cut = 1; }
    const { yn, k } = d8step(f, t, y, h, k0);
    const rn = Math.hypot(yn[0], yn[1], yn[2]), vn = Math.hypot(yn[3], yn[4], yn[5]);
    let e5 = 0, e3 = 0;
    for (let j = 0; j < 6; j++) {
      const sc = tol * (j < 3 ? rn : vn);
      let s5 = 0, s3 = 0;
      for (let m = 0; m < 13; m++) { s5 += D8.E5[m] * k[m][j]; s3 += D8.E3[m] * k[m][j]; }
      e5 += (s5 / sc) ** 2; e3 += (s3 / sc) ** 2;
    }
    let deno = e5 + 0.01 * e3; if (deno <= 0) deno = 1;
    const err = Math.abs(h) * e5 / Math.sqrt(deno * 6);
    const fac = 0.9 * Math.max(err, 1e-300) ** (-1 / 8);
    if (err > 1) { log.push([t, h, 0, cut]); h *= Math.max(1 / 3, Math.min(1, fac)); rejected++; lastRejected = true; continue; }
    const tn = t + h;
    let dense = null;
    if (events && !pending) {
      const gN = model.g(tn, yn);
      const changed = [0, 1].filter((i) => Math.sign(gN[i]) !== Math.sign(gPrev[i]) && gN[i] !== 0);
      if (changed.length) {
        dense = d8dense(f, t, y, h, yn, k); denseCalls++;
        let best = null;
        for (const i of changed) {
          let lo = t, hi = tn; const sLo = Math.sign(gPrev[i]);
          while (hi - lo > 1e-7) { const mid = 0.5 * (lo + hi); const gm = model.g(mid, dense(mid))[i]; if (Math.sign(gm) === sLo) lo = mid; else hi = mid; }
          const te = 0.5 * (lo + hi);
          if (!best || te < best.te) best = { te, i, dir: Math.sign(gN[i]) };
        }
        if (best.te - t > 1e-6) {   // go to the edge: the step is not taken
          pending = best; target = best.te; log.push([t, h, 0, 2]);
          h = best.te - t; lastRejected = false;
          continue;
        }
        // the edge is at the step's start (within 1e-6 s): take the step as it is
        edges.push([best.te, best.i, best.dir]);
      }
      gPrev = gN;
    }
    log.push([t, h, 1, cut]);
    if (opts.wantHourly !== false) {
      while (nextHour <= span && nextHour <= tn + 1e-9) {
        if (Math.abs(nextHour - tn) < 1e-9) hourly.push(yn.slice());
        else { if (!dense) { dense = d8dense(f, t, y, h, yn, k); denseCalls++; } hourly.push(dense(nextHour)); }
        nextHour += H;
      }
    }
    t = tn; y = yn; k0 = k[12]; steps++;
    if (pending && Math.abs(t - pending.te) < 1e-9) {
      edges.push([pending.te, pending.i, pending.dir]);
      gPrev = model.g(t, y); gPrev[pending.i] = pending.dir;   // the side it is going to
      pending = null; target = span;
    }
    h *= lastRejected ? Math.min(1, fac) : Math.min(6, Math.max(1 / 3, fac));
    lastRejected = false;
    if (span - t < 1e-9) t = span;
  }
  return { end: y, hourly: opts.wantHourly !== false ? hourly : null, log, edges,
    cost: { env: model.cnt.env - c0.env, acc: model.cnt.acc - c0.acc, g: model.cnt.g - c0.g, steps, rejected, denseCalls } };
}
// Time in the shadow (penumbra or umbra) and in the umbra, and the number of edges crossed, from an
// edge-located run's list of edges and the shadow functions at the epoch.
export function shadowTimes(edges, g0, span) {
  const out = {};
  for (const i of [0, 1]) {
    let inside = g0[i] < 0, since = 0, time = 0, n = 0;
    for (const [te, w, dir] of edges) {
      if (w !== i) continue;
      n++;
      if (dir > 0) { time += te - since; inside = false; } else { since = te; inside = true; }
    }
    if (inside) time += span - since;
    out[i === 0 ? 'shadow' : 'umbra'] = { time, crossings: n, insideAtEpoch: g0[i] < 0 };
  }
  out.penumbraTime = out.shadow.time - out.umbra.time;
  return out;
}
// Hourly velocity is compared too (compare() above compares the hourly positions only).
export function compareX(run, ref) {
  const c = compare(run, ref);
  let maxDv = 0;
  if (run.hourly) ref.forEach((s, k) => { maxDv = Math.max(maxDv, dist(run.hourly[k], s, 3)); });
  return { ...c, maxHourlyDv: run.hourly ? maxDv : null };
}
// PF-16-trajectories.md, "The bounds" (final values, as "The integration allowance of the E, F and G rows").
export const BOUNDS_EG = {
  station: { E: [1.38, 1.57e-3], G: [0.594, 6.75e-4] },
  'sun-synchronous': { E: [0.104, 1.07e-4] },
  gps: { E: [5.16, 7.98e-4] },
  geostationary: { E: [18.8, 1.30e-3] },
  transfer: { E: [4.37, 6.46e-4], G: [4.23, 6.26e-4] },
  molniya: { E: [1.57, 2.05e-4] },
};

// The gate of PF-16: the equations of motion integrated with the base's own modules and compared with the
// reference trajectories from Orekit, level by level. It is the first reproduction of any level beyond the
// two-body one by something other than Orekit itself.
//
//   node pf16_gate_integration.mjs <base-bundle.mjs> <folder of tests/fixtures/astro/trajectories>
//
// <base-bundle.mjs>: src/astro/base bundled to one ES module (rolldown; HANDOVER-S20 section 5, trap 9) that
// exports fieldAcceleration, EGM2008_20, framesAt, matVec, matT, matMul, utcToTt, sunState, moonState and
// geodeticFromEcef. The folder holds orekit-station.json, orekit-gps.json and orekit-ties.json.
//
// Found on 2026-11-29 (about 30 s): station levels A, B, C, D, G and gps levels A, B, C, D, each inside its
// budget row. Main run (the base's frames, field, Sun and Moon; Orekit's initial state, Earth-orientation
// values and GM of the Sun and Moon): station A 9.0e-6 m, B 6.7e-3, C 6.7e-3, D 6.2e-3, G 5.9e-3 (bounds
// 3.0e-3, 0.0120, 0.0123, 0.0724, 0.594); gps A 6.1e-6, B 4.2e-4, C 4.1e-4, D 0.105 (bounds 3.0e-3,
// 4.74e-3, 4.79e-3, 5.13). With Orekit's own frame matrices the station rows fall to 3.1e-5 to 2.3e-4 m:
// the 6.7 mm is the 0.52 mas between the two Earth-fixed frames, about nine times that angle times the size
// of the J2 term, which is how the budget estimates the frame's effect (S20 amendment 19 e). With Orekit's Sun and Moon gps D falls to 4.1e-4 m.
// Step h against h/2: 6e-7 to 2.2e-5 m on every row.
//
// Shared with the reference: the initial states, the Earth-orientation values, the GM of the Sun and the
// Moon, the field's coefficients. Independent of it: the integrator, the frame chain, the evaluation of the
// field, the Sun and Moon series, the drag. Not covered: levels E and F (radiation pressure), four orbits.
//
// Integrator: implicit Gauss-Legendre collocation with five stages (order 10), fixed step, the stage equations
// solved by fixed-point iteration to the last bit. Each trajectory is run at step h and h/2.
// Frames: GCRF -> ITRF by the base's framesAt (IAU 2000B chain) fed Orekit's UT1-UTC and pole, interpolated
// linearly between the hourly values stored in orekit-ties.json.
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [bundlePath, dir] = process.argv.slice(2);
if (!bundlePath || !dir) { console.error('usage: node pf16_gate_integration.mjs <base-bundle.mjs> <trajectories folder>'); process.exit(2); }
const base = await import(pathToFileURL(resolve(bundlePath)).href);
const { fieldAcceleration, EGM2008_20, framesAt, matVec, matT, matMul, utcToTt, sunState, moonState, geodeticFromEcef } = base;
const load = (n) => JSON.parse(readFileSync(join(dir, n), 'utf8'));
const ties = load('orekit-ties.json');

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
const MAS = Math.PI / 180 / 3600e3;
const frameAngles = frameCorr.map((c) => ({ all: norm(c) / MAS, pole: Math.hypot(c.x, c.y) / MAS, spin: Math.abs(c.z) / MAS }));

// ---------------------------------------------------------------- Sun and Moon
// Main run: the base's series. Second run: Orekit's stored hourly positions, as the base's series corrected by
// the Orekit-minus-base difference, that difference interpolated linearly between the hours (it is smooth and a
// few km for the Moon, so linear interpolation of it is far finer than interpolating the positions themselves).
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
// The size of that interpolation's error, |second difference| / 8 of the hourly corrections.
function corrInterpError(key) {
  let m = 0;
  for (let k = 1; k < smCorr.length - 1; k++) {
    m = Math.max(m, norm(add(sub(smCorr[k + 1][key], mul(2, smCorr[k][key])), smCorr[k - 1][key])) / 8);
  }
  return m;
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

// ---------------------------------------------------------------- Gauss-Legendre collocation, s stages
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
  // integral over [0, upper] of l_j, by the same Gauss rule (exact for polynomials of degree <= 2s-1)
  const integ = (j, upper) => x.reduce((acc, r, q) => acc + w[q] * (upper / 2) * lag(j, (upper / 2) * (1 + r)), 0);
  const A = c.map((ci) => c.map((_, j) => integ(j, ci)));
  const b = c.map((_, j) => integ(j, 1));
  return { c, A, b };
}
const GL = gaussTableau(5);

// One step from (r, v) at time t; returns the new state and the number of iterations used.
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

function propagate(traj, level, h, ephem, frames = 'base') {
  const sc = traj.spacecraft, span = traj.spanDays * 86400, epochUtc = traj.epoch.utcJd;
  const s0 = traj.levels[level].states[0];
  let r = V(s0[0], s0[1], s0[2]), v = V(s0[3], s0[4], s0[5]);
  const n = Math.round(span / h), perHour = Math.round(STEP_TIE / h);
  if (Math.abs(n * h - span) > 1e-9 || Math.abs(perHour * h - STEP_TIE) > 1e-9) throw new Error(`step ${h} does not divide the hour`);
  const f = (R, Vv, env) => acceleration(level, R, Vv, env, sc);
  const hourly = [[r, v]];
  let maxIt = 0;
  for (let k = 0; k < n; k++) {
    const t = k * h;
    const envs = [environment(epochUtc, t, ephem, frames), ...GL.c.map((ci) => environment(epochUtc, t + ci * h, ephem, frames))];
    const st = glStep(f, envs, t, h, r, v);
    r = st.r; v = st.v; maxIt = Math.max(maxIt, st.iters);
    if ((k + 1) % perHour === 0) hourly.push([r, v]);
  }
  return { r, v, hourly, maxIt };
}

function compare(traj, level, run) {
  const ref = traj.levels[level].states;
  if (ref.length !== run.hourly.length) throw new Error('hourly count');
  let maxDr = 0;
  ref.forEach((s, k) => { maxDr = Math.max(maxDr, norm(sub(run.hourly[k][0], V(s[0], s[1], s[2])))); });
  const e = ref[ref.length - 1];
  return { dr: norm(sub(run.r, V(e[0], e[1], e[2]))), dv: norm(sub(run.v, V(e[3], e[4], e[5]))), maxDr };
}

// ---------------------------------------------------------------- the rows
const BOUNDS = {
  station: { A: [3.00e-3, 3.00e-6], B: [0.0120, 2.10e-5], C: [0.0123, 2.14e-5], D: [0.0724, 8.74e-5], G: [0.594, 6.75e-4] },
  gps: { A: [3.00e-3, 3.00e-6], B: [4.74e-3, 3.24e-6], C: [4.79e-3, 3.24e-6], D: [5.13, 7.95e-4] },
};
const STEPS = { station: 60, gps: 240 };     // s; each also run at half the step
const RUNS = [
  ['station', ['A', 'B', 'C', 'D', 'G'], 'base'], ['gps', ['A', 'B', 'C', 'D'], 'base'],
  ['station', ['D', 'G'], 'orekit'], ['gps', ['D'], 'orekit'],
  // diagnostic: Orekit's ephemeris and Orekit's Earth-fixed frame, so only the integrator, the field and drag differ
  ['station', ['B', 'C', 'D', 'G'], 'orekit', 'orekit'], ['gps', ['B', 'C', 'D'], 'orekit', 'orekit'],
];
const mx = (k) => Math.max(...frameAngles.map((a) => a[k])).toFixed(3);
console.log(`Base GCRF->ITRF against Orekit's at the 73 hours (mas, max): whole ${mx('all')}, pole (x, y) ${mx('pole')}, about z ${mx('spin')}`);

console.log(`Gauss-Legendre ${GL.c.length} stages (order ${2 * GL.c.length}); sum of b = ${GL.b.reduce((p, q) => p + q, 0)}`);
console.log(`Second run: linear interpolation of Orekit-minus-base, error estimate (|2nd diff|/8): Sun ${corrInterpError('sun').toExponential(2)} m, Moon ${corrInterpError('moon').toExponential(2)} m`);
console.log('orbit    lvl ephem    h(s)  |dr| end (m)  |dv| end (m/s)  max hourly |dr|  bound r   bound v   in?  |r(h)-r(h/2)| (m)  |v(h)-v(h/2)|  iters');
const fmt = (x) => x.toExponential(3).padStart(11);
for (const [name, levels, ephem, frames = 'base'] of RUNS) {
  const traj = load(`orekit-${name}.json`);
  for (const level of levels) {
    const h = STEPS[name];
    const coarse = propagate(traj, level, h, ephem, frames), fine = propagate(traj, level, h / 2, ephem, frames);
    const c = compare(traj, level, fine);
    const conv = norm(sub(coarse.r, fine.r)), convV = norm(sub(coarse.v, fine.v));
    const [br, bv] = BOUNDS[name][level];
    const inside = c.dr <= br && c.dv <= bv ? 'yes' : 'NO';
    const convOk = conv < 1e-4 || conv * 10 < c.dr ? '' : ' (convergence short)';
    console.log(`${name.padEnd(8)} ${level}   ${(frames === 'orekit' ? 'ok+fr' : ephem).padEnd(7)} ${String(h / 2).padStart(4)}  ${fmt(c.dr)}   ${fmt(c.dv)}     ${fmt(c.maxDr)}     ${br.toExponential(2)}  ${bv.toExponential(2)}  ${inside.padEnd(3)}  ${fmt(conv)}        ${fmt(convV)}  ${Math.max(coarse.maxIt, fine.maxIt)}${convOk}`);
  }
}

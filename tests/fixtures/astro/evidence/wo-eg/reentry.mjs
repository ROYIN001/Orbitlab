// The pre-check of W-O's case "cowell: the re-entry stop" (docs/development/plan/S20-WO.md, section 7, Task 1).
// Evidence only; no test reads it. Make base-bundle.mjs in this folder as lib.mjs says (copy
// ../wo-integrator/base-entry.ts.txt to base-entry.ts here, then from the repository root
//   node_modules/.bin/rolldown tests/fixtures/astro/evidence/wo-eg/base-entry.ts --format esm --file tests/fixtures/astro/evidence/wo-eg/base-bundle.mjs
// ), run `node reentry.mjs` from this folder, and delete the bundle and the entry afterwards.
//
// `station` from its epoch state, level G's forces (the field to degree and order 20, the Sun, the Moon, drag; no
// radiation pressure) with the exponential atmosphere of rho0 1e-9 kg/m^3 at h0 400 km and a scale height of 60 km,
// DOP853 at 1e-13 with the step control of runDop853X (lib.mjs), up to 30 days. After each accepted step the
// distance from the centre less 6,378,137 m is compared with 60 km; at the first step that ends below it, the time
// it falls below 60 km is found by bisection on the step's dense output to 1e-7 s. Printed: that time, the height
// and the descent rate there, and, for the plan's ±1 m, the same state from a step cut to end at that time.
//
// The model is a copy of makeModelX at level G (lib.mjs), with its own drag term because the lib's RHO0 is fixed at
// 3e-12 (lib.mjs:49); the drag term is the lib's statement for statement with RHO0 replaced. The environment is the
// lib's `environment` (every stage) and, as a second run, its `makeInterpolatedEnv`; both read the lib's eopAt,
// which carries the ties' 73 hourly values on linearly past their last hour.
import { load, environment, acceleration, makeInterpolatedEnv, base, d8internals, D8 } from './lib.mjs';

const { d8step, d8dense } = d8internals;
const { matVec, geodeticFromEcef } = base;
const V = (x, y, z) => ({ x, y, z });
const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
const mul = (k, a) => V(k * a.x, k * a.y, k * a.z);
const norm = (a) => Math.hypot(a.x, a.y, a.z);

const RHO0 = 1e-9, H0 = 400e3, HSCALE = 60e3;   // the case's atmosphere
const OMEGA = 7.292115146706979e-5;              // as lib.mjs
const R_DATUM = 6378137, STOP = 60e3;            // the re-entry stop: distance less the equatorial radius
const TOL = 1e-13, SPAN = 30 * 86400;

const traj = load('orekit-station.json');
const sc = traj.spacecraft, epochUtc = traj.epoch.utcJd;

function makeModel(envFn) {
  const cnt = { env: 0, acc: 0 };
  const accel = (r, v, env) => {
    cnt.acc++;
    const a = acceleration('D', r, v, env, sc);
    const ri = matVec(env.M, r);
    const vAtm = matVec(env.MT, V(-OMEGA * ri.y, OMEGA * ri.x, 0));
    const vr = sub(v, vAtm);
    const h = geodeticFromEcef(ri).h;
    const rho = RHO0 * Math.exp((H0 - h) / HSCALE);
    return add(a, mul(-0.5 * rho * sc.cd * sc.dragArea / sc.mass * norm(vr), vr));
  };
  const f = (t, y) => {
    cnt.env++;
    const a = accel(V(y[0], y[1], y[2]), V(y[3], y[4], y[5]), envFn(t));
    return [y[3], y[4], y[5], a.x, a.y, a.z];
  };
  return { f, cnt, y0: traj.levels.G.states[0].slice() };
}

const height = (y) => Math.hypot(y[0], y[1], y[2]) - R_DATUM;
const radialRate = (y) => (y[0] * y[3] + y[1] * y[4] + y[2] * y[5]) / Math.hypot(y[0], y[1], y[2]);

function run(label, envFn) {
  const m = makeModel(envFn);
  const f = m.f;
  let t = 0, y = m.y0.slice(), h = 60, k0 = f(0, y);
  let steps = 0, rejected = 0, lastRejected = false;
  const t0 = process.hrtime.bigint();
  while (t < SPAN) {
    if (t + h >= SPAN) h = SPAN - t;
    const { yn, k } = d8step(f, t, y, h, k0);
    const rn = Math.hypot(yn[0], yn[1], yn[2]), vn = Math.hypot(yn[3], yn[4], yn[5]);
    let e5 = 0, e3 = 0;
    for (let j = 0; j < 6; j++) {
      const s = TOL * (j < 3 ? rn : vn);
      let s5 = 0, s3 = 0;
      for (let q = 0; q < 13; q++) { s5 += D8.E5[q] * k[q][j]; s3 += D8.E3[q] * k[q][j]; }
      e5 += (s5 / s) ** 2; e3 += (s3 / s) ** 2;
    }
    let deno = e5 + 0.01 * e3; if (deno <= 0) deno = 1;
    const err = Math.abs(h) * e5 / Math.sqrt(deno * 6);
    const fac = 0.9 * Math.max(err, 1e-300) ** (-1 / 8);
    if (err > 1) { h *= Math.max(1 / 3, Math.min(1, fac)); rejected++; lastRejected = true; continue; }
    const tn = t + h;
    if (height(yn) < STOP) {
      // the first step that ends below 60 km: bisection on its dense output to 1e-7 s
      const dense = d8dense(f, t, y, h, yn, k);
      let lo = t, hi = tn;
      while (hi - lo > 1e-7) { const mid = 0.5 * (lo + hi); if (height(dense(mid)) >= STOP) lo = mid; else hi = mid; }
      const te = 0.5 * (lo + hi);
      const ye = dense(te);
      // the same instant reached by a step cut to end there, from the same start (the core's way)
      const cut = d8step(f, t, y, te - t, k0).yn;
      const ms = Number(process.hrtime.bigint() - t0) / 1e6;
      return {
        label, lifetime: te, days: te / 86400, steps, rejected, evaluations: m.cnt.acc, ms,
        heightAtLifetime: height(ye), descentRate: radialRate(ye), speed: Math.hypot(ye[3], ye[4], ye[5]),
        bracket: hi - lo, lastStep: h, heightStepStart: height(y), heightStepEnd: height(yn),
        cutMinusDense: Math.hypot(cut[0] - ye[0], cut[1] - ye[1], cut[2] - ye[2]), heightOfCut: height(cut),
        geodeticAtLifetime: geodeticFromEcef(matVec(envFn(te).M, V(ye[0], ye[1], ye[2]))).h,
      };
    }
    t = tn; y = yn; k0 = k[12]; steps++;
    h *= lastRejected ? Math.min(1, fac) : Math.min(6, Math.max(1 / 3, fac));
    lastRejected = false;
  }
  return { label, lifetime: null, steps, rejected };
}

const exact = run('environment at every stage', (t) => environment(epochUtc, t, 'base', 'base'));
const interp = run('environment interpolated (hourly nodes)', makeInterpolatedEnv(epochUtc, SPAN));
console.log(`station, level G forces, exponential atmosphere rho0 ${RHO0} kg/m^3 at ${H0 / 1e3} km, scale height ${HSCALE / 1e3} km; DOP853 at ${TOL}; stop at ${STOP / 1e3} km above ${R_DATUM} m`);
for (const r of [exact, interp]) {
  if (r.lifetime === null) { console.log(`${r.label}: did not come down in 30 days (${r.steps} steps)`); continue; }
  console.log(`${r.label}:`);
  console.log(`  lifetime ${r.lifetime.toFixed(7)} s = ${r.days.toFixed(6)} d; ${r.steps} accepted steps before the crossing step, ${r.rejected} rejected, ${r.evaluations} force evaluations, ${(r.ms / 1000).toFixed(2)} s`);
  console.log(`  crossing step: ${r.lastStep.toFixed(3)} s long, height ${r.heightStepStart.toFixed(3)} m at its start, ${r.heightStepEnd.toFixed(3)} m at its end; bisection bracket ${r.bracket.toExponential(2)} s`);
  console.log(`  at the lifetime: height above ${R_DATUM} m ${r.heightAtLifetime.toFixed(6)} m (geodetic ${r.geodeticAtLifetime.toFixed(1)} m), descent rate ${r.descentRate.toFixed(4)} m/s, speed ${r.speed.toFixed(3)} m/s`);
  console.log(`  a step cut to end at the lifetime: ${r.cutMinusDense.toExponential(3)} m from the dense output, height ${r.heightOfCut.toFixed(6)} m`);
  console.log(`  the 1e-7 s of the location times the descent rate: ${(Math.abs(r.descentRate) * 1e-7).toExponential(3)} m`);
}
if (exact.lifetime !== null && interp.lifetime !== null) console.log(`the two environments: lifetimes differ by ${(interp.lifetime - exact.lifetime).toExponential(3)} s`);

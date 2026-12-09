// A prototype of the variational equations beside the core's equations of motion: y = (r, v, Phi) with
// Phi' = [[0, I], [da/dr, da/dv]] Phi, the same DOP853 step and the same step control on (r, v) alone as
// src/astro/propagate/core.ts, so the trajectory takes the same steps as propagateCowell. Forces: the field
// (its gradient from gradient.mjs), the Sun and the Moon, an exponential atmosphere. No radiation pressure: the
// core locates the shadow's edges and this prototype does not. Scratch code for a measurement, not for the app.
import { ORBITS, REF, scaled, run, statesOf, optionsOf, epochOf, EGM2008_20, fieldAcceleration, interpolatedEnvironment, matVec,
  EARTH_ROTATION_RATE, geodeticFromEcef, dop853Step, dop853ErrorNorm, stageStore, DEFAULT_CONSTANTS } from './lib.mjs';
import { fieldGradient } from './gradient.mjs';

export function variational(o, level, y0, span, tol = 1e-13, control = 'state') {
  const opt = optionsOf(o, level, [span]);
  const { field, sun, moon, drag } = opt.forces;
  if (opt.forces.radiation) throw new Error('no radiation pressure in the prototype');
  const k = { ...DEFAULT_CONSTANTS, ...opt.constants }, b = opt.body, gm = EGM2008_20.gm, w = EARTH_ROTATION_RATE;
  const needEnv = field.degree > 0 || sun || moon || drag;
  const env = needEnv ? interpolatedEnvironment(epochOf(o), opt.eop, { sun, moon }) : null;
  const grad = fieldGradient(EGM2008_20, field.degree, field.order);
  let evaluations = 0;
  const G = new Float64Array(9), Kd = new Float64Array(9), T = new Float64Array(9);
  // G += M^T S M for a symmetric S given in the Earth-fixed frame as [xx, xy, xz, yy, yz, zz]
  const addRotated = (M, S) => {
    const s = [S[0], S[1], S[2], S[1], S[3], S[4], S[2], S[4], S[5]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let x = 0; for (let l = 0; l < 3; l++) x += s[3 * i + l] * M[3 * l + j]; T[3 * i + j] = x; }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let x = 0; for (let l = 0; l < 3; l++) x += M[3 * l + i] * T[3 * l + j]; G[3 * i + j] += x; }
  };
  const third = (mu, s, r, a) => {
    const dx = s.x - r.x, dy = s.y - r.y, dz = s.z - r.z;
    const nd = Math.hypot(dx, dy, dz), ns = Math.hypot(s.x, s.y, s.z);
    const kd = mu / nd ** 3, ks = -mu / ns ** 3;
    a[0] += kd * dx + ks * s.x; a[1] += kd * dy + ks * s.y; a[2] += kd * dz + ks * s.z;
    const d = [dx, dy, dz], k5 = 3 * mu / nd ** 5;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) G[3 * i + j] += k5 * d[i] * d[j] - (i === j ? kd : 0);
  };
  const a = [0, 0, 0];
  const rhs = (t, y, out) => {
    evaluations++;
    const r = { x: y[0], y: y[1], z: y[2] }, v = { x: y[3], y: y[4], z: y[5] };
    const e = env ? env(t) : null;
    G.fill(0); Kd.fill(0);
    if (field.degree === 0) {
      const rn = Math.hypot(r.x, r.y, r.z), c = -gm / rn ** 3;
      a[0] = c * r.x; a[1] = c * r.y; a[2] = c * r.z;
      const q = [r.x, r.y, r.z], k5 = 3 * gm / rn ** 5;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) G[3 * i + j] += k5 * q[i] * q[j] + (i === j ? c : 0);
    } else {
      const ri = matVec(e.M, r);
      const g = matVec(e.MT, fieldAcceleration(EGM2008_20, ri, field.degree, field.order));
      a[0] = g.x; a[1] = g.y; a[2] = g.z;
      addRotated(e.M, grad(ri));
    }
    if (sun) third(k.gmSun, e.sun, r, a);
    if (moon) third(k.gmMoon, e.moon, r, a);
    if (drag) {
      const ri = matVec(e.M, r), geo = geodeticFromEcef(ri);
      const rho = drag.rho0 * Math.exp(-(geo.h - drag.h0) / drag.scaleHeight);
      const va = matVec(e.MT, { x: -w * ri.y, y: w * ri.x, z: 0 });
      const u = [v.x - va.x, v.y - va.y, v.z - va.z], un = Math.hypot(...u);
      const B = 0.5 * rho * b.cd * b.dragArea / b.mass;
      for (let i = 0; i < 3; i++) a[i] += -B * un * u[i];
      // da/dv = -B (|u| I + u u^T / |u|)
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Kd[3 * i + j] = -B * (un * (i === j ? 1 : 0) + u[i] * u[j] / un);
      // da/dr = (da/du)(du/dr) + a_drag (d ln rho / dr)^T;  du/dr = -M^T [w z x] M;  d ln rho/dr = -(up)/H, up the ellipsoid's normal
      const M = e.M, W = [0, -w, 0, w, 0, 0, 0, 0, 0], WM = new Float64Array(9), Om = new Float64Array(9);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let x = 0; for (let l = 0; l < 3; l++) x += W[3 * i + l] * M[3 * l + j]; WM[3 * i + j] = x; }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let x = 0; for (let l = 0; l < 3; l++) x += M[3 * l + i] * WM[3 * l + j]; Om[3 * i + j] = x; }
      const upF = { x: Math.cos(geo.lat) * Math.cos(geo.lon), y: Math.cos(geo.lat) * Math.sin(geo.lon), z: Math.sin(geo.lat) };
      const up = matVec(e.MT, upF), upv = [up.x, up.y, up.z];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        let x = 0; for (let l = 0; l < 3; l++) x -= Kd[3 * i + l] * Om[3 * l + j];
        G[3 * i + j] += x + (-B * un * u[i]) * (-upv[j] / drag.scaleHeight);
      }
    }
    out[0] = y[3]; out[1] = y[4]; out[2] = y[5]; out[3] = a[0]; out[4] = a[1]; out[5] = a[2];
    // Phi' : rows 0..2 = rows 3..5 of Phi; rows 3..5 = G * rows 0..2 + Kd * rows 3..5
    for (let j = 0; j < 6; j++) {
      for (let i = 0; i < 3; i++) out[6 + 6 * i + j] = y[6 + 6 * (i + 3) + j];
      for (let i = 0; i < 3; i++) {
        let x = 0;
        for (let l = 0; l < 3; l++) x += G[3 * i + l] * y[6 + 6 * l + j] + Kd[3 * i + l] * y[6 + 6 * (l + 3) + j];
        out[6 + 6 * (i + 3) + j] = x;
      }
    }
  };
  const n = 42;
  let y = new Float64Array(n); for (let i = 0; i < 6; i++) { y[i] = y0[i]; y[6 + 7 * i] = 1; }
  const K = stageStore(n);
  let k0 = new Float64Array(n); rhs(0, y, k0);
  let t = 0, h = 60, lastRejected = false, steps = 0;
  const scale = new Float64Array(control === 'state' ? 6 : n);
  while (t < span) {
    if (t + h >= span) h = span - t;
    K[0].set(k0);
    const yn = dop853Step(rhs, t, y, h, K);
    const rn = Math.hypot(yn[0], yn[1], yn[2]), vn = Math.hypot(yn[3], yn[4], yn[5]);
    for (let j = 0; j < 6; j++) scale[j] = tol * (j < 3 ? rn : vn);
    if (control !== 'state') {
      // each entry of Phi scaled by its block's largest entry
      const big = [0, 0, 0, 0];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const q = (i < 3 ? 0 : 2) + (j < 3 ? 0 : 1); big[q] = Math.max(big[q], Math.abs(yn[6 + 6 * i + j])); }
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) scale[6 + 6 * i + j] = tol * big[(i < 3 ? 0 : 2) + (j < 3 ? 0 : 1)];
    }
    const err = dop853ErrorNorm(K, h, scale);
    const fac = 0.9 * Math.max(err, 1e-300) ** (-1 / 8);
    if (err > 1) { h *= Math.max(1 / 3, Math.min(1, fac)); lastRejected = true; continue; }
    t += h; y = yn; k0 = Float64Array.from(K[12]); steps++;
    h *= lastRejected ? Math.min(1, fac) : Math.min(6, Math.max(1 / 3, fac));
    lastRejected = false;
    if (span - t < 1e-9) t = span;
  }
  const Phi = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => y[6 + 6 * i + j]));
  return { state: Array.from(y.slice(0, 6)), Phi, steps, evaluations };
}


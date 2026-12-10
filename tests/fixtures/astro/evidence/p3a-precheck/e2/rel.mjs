// The same measuring device in JavaScript, on the product's own base (keplerUniversal, rswBasis) from the bundle in $P3_OUT.
// Not the product: reference-side scratch code for the E-2 pre-check.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const base = await import(pathToFileURL(path.join(path.resolve(process.env.P3_OUT), 'base.mjs')).href);
export const { keplerUniversal, rswBasis } = base;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export function relativeState(t, c) {
  const b = rswBasis(t);
  const h = cross(t.r, t.v), r2 = dot(t.r, t.r);
  const om = { x: h.x / r2, y: h.y / r2, z: h.z / r2 };
  const d = { x: c.r.x - t.r.x, y: c.r.y - t.r.y, z: c.r.z - t.r.z };
  const k = cross(om, d);
  const dv = { x: c.v.x - t.v.x - k.x, y: c.v.y - t.v.y - k.y, z: c.v.z - t.v.z - k.z };
  return [dot(d, b.r), dot(d, b.s), dot(d, b.w), dot(dv, b.r), dot(dv, b.s), dot(dv, b.w)];
}
export function absoluteState(t, rel) {
  const b = rswBasis(t);
  const h = cross(t.r, t.v), r2 = dot(t.r, t.r);
  const om = { x: h.x / r2, y: h.y / r2, z: h.z / r2 };
  const lin = (a, bb, c) => ({ x: a * b.r.x + bb * b.s.x + c * b.w.x, y: a * b.r.y + bb * b.s.y + c * b.w.y, z: a * b.r.z + bb * b.s.z + c * b.w.z });
  const d = lin(rel[0], rel[1], rel[2]), dv = lin(rel[3], rel[4], rel[5]), k = cross(om, d);
  return { r: { x: t.r.x + d.x, y: t.r.y + d.y, z: t.r.z + d.z }, v: { x: t.v.x + dv.x + k.x, y: t.v.y + dv.y + k.y, z: t.v.z + dv.z + k.z } };
}
export function relativeKepler(t, rel, dt, mu) {
  return relativeState(keplerUniversal(t, dt, mu), keplerUniversal(absoluteState(t, rel), dt, mu));
}
export function cwMatrix(n, dt, half = false) {
  const x = n * dt, c = Math.cos(x), s = Math.sin(x);
  const hh = Math.sin(x / 2), omc = half ? 2 * hh * hh : 1 - c;
  return [4 - 3 * c, 0, 0, s / n, 2 * omc / n, 0,
    6 * (s - x), 1, 0, -2 * omc / n, (4 * s - 3 * x) / n, 0,
    0, 0, c, 0, 0, s / n,
    3 * n * s, 0, 0, c, 2 * s, 0,
    -6 * n * omc, 0, 0, -2 * s, 4 * c - 3, 0,
    0, 0, -n * s, 0, 0, c];
}
const mm4 = (A, B) => A.map((row) => [0, 1, 2, 3].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j] + row[3] * B[3][j]));
export function yaMatrix(t, dt, mu, variant) {   // variant 'mean-J': a WRONG variant, J = n dt with n the mean motion
  const t1 = keplerUniversal(t, dt, mu);
  const hv = cross(t.r, t.v), h = Math.hypot(hv.x, hv.y, hv.z);
  const R0 = Math.hypot(t.r.x, t.r.y, t.r.z), R1 = Math.hypot(t1.r.x, t1.r.y, t1.r.z);
  const alpha = 2 / R0 - dot(t.v, t.v) / mu;
  if (!(alpha > 0 && h > 0)) return new Array(36).fill(NaN);
  const p = h * h / mu, k2 = mu * mu / (h * h * h), rho0 = p / R0, q1 = rho0 - 1, q2 = dot(t.r, t.v) * h / (mu * R0);
  const eta2 = 1 - q1 * q1 - q2 * q2;
  const b = rswBasis(t);
  const cf = dot(b.r, t1.r) / R1, sf = dot(b.s, t1.r) / R1;
  const kap = q1 * cf - q2 * sf, sig = q1 * sf + q2 * cf, rho = 1 + kap, J = variant === 'mean-J' ? k2 * Math.pow(eta2, 1.5) * dt : k2 * dt;
  const S = rho * sf, C = rho * cf, Sp = rho * cf - sig * sf, Cp = -rho * sf - sig * cf;
  const u0 = 1 / (k2 * rho0), u1 = k2;
  const B0 = [[rho0, 0, 0, 0], [0, rho0, 0, 0], [-q2, 0, u0, 0], [0, -q2, 0, u0]];
  const g2 = [3 * q2 / rho0 / eta2, 0, (rho0 - 2 * q1) / eta2, q2 / eta2];
  const g3 = [-3 * (rho0 + q2 * q2 / rho0) / eta2, 0, -2 * q2 / eta2, -2 * rho0 / eta2];
  const g4 = [(2 * rho0 * rho0 + q2 * q2 - rho0 * q1) / eta2, 0, rho0 * q2 / eta2, rho0 * rho0 / eta2];
  const g1 = [-(rho0 + 1) * g2[0], 1, -(rho0 + 1) * g2[2], -(rho0 + 1) * g2[3]];
  const G = [[0, S, C, 2 - 3 * rho * sig * J],
    [1, C * (1 + 1 / rho), -S * (1 + 1 / rho), -3 * rho * rho * J],
    [0, Sp, Cp, -3 * ((kap + kap * kap - sig * sig) * J + sig / rho)],
    [0, -(2 * S + q2), q1 - 2 * C, -3 * (1 - 2 * rho * sig * J)]];
  const B1 = [[1 / rho, 0, 0, 0], [0, 1 / rho, 0, 0], [u1 * sig, 0, u1 * rho, 0], [0, u1 * sig, 0, u1 * rho]];
  const P = mm4(B1, mm4(G, mm4([g1, g2, g3, g4], B0)));
  const M = new Array(36).fill(0), idx = [0, 1, 3, 4];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) M[6 * idx[i] + idx[j]] = P[i][j];
  const g0 = rho0 * cf - q2 * sf;
  M[14] = g0 / rho;
  M[17] = u0 * sf / rho;
  M[32] = u1 * (sig * g0 - rho * (rho0 * sf + q2 * cf));
  M[35] = u1 * u0 * (sig * sf + rho * cf);
  return M;
}
export const st = (a) => ({ r: { x: a[0], y: a[1], z: a[2] }, v: { x: a[3], y: a[4], z: a[5] } });
export const arr = (s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];

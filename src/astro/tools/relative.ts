/**
 * Relative motion (P3-E2): the motion of a chaser relative to a target, in the target's own turning frame. An exact
 * change of coordinates, the Clohessy–Wiltshire transition matrix for a circular target, the transition matrix for an
 * elliptic target (Yamanaka and Ankersen, J. Guidance, Control, and Dynamics 25(1), 2002, with its two periodic
 * solutions turned by the start anomaly, so that no anomaly is computed and nothing is divided by the eccentricity),
 * and the exact two-body answer to set beside them. Metres, seconds, m/s, rad/s, m^3/s^2.
 *
 * - The frame is the target's radial, along-track and cross-track frame of `rswBasis`: r^ = unit(r_t), w^ =
 *   unit(r_t x v_t), s^ = w^ x r^ (perpendicular to r^ in the orbit plane, not along the velocity on an eccentric
 *   orbit). It turns at omega = (r_t x v_t) / |r_t|^2, about w^.
 * - A relative state is [x, y, z, vx, vy, vz]: the components along r^, s^, w^ of r_c - r_t, and of that vector's rate
 *   as seen in the turning frame, (v_c - v_t) - omega x (r_c - r_t).
 * - A matrix is 36 numbers, row-major; it carries a relative state at t0 to the relative state at t0 + dt. dt may be
 *   negative; dt = 0 gives the identity, after the guards.
 * - A non-finite number in any input gives NaN in every number returned, and nothing throws. A target with r = 0 or
 *   r parallel to v has no frame: NaN in every number. mu <= 0 gives NaN; `yaMatrix` also needs an ellipse.
 */
import { type State, rswBasis } from '../base/frames';
import type { V3 } from '../base/geodesy';
import { keplerUniversal } from '../base/kepler';

export type Rel6 = readonly [number, number, number, number, number, number];

/** True unless every argument is finite (x * 0 is 0 only for a finite x, and cannot overflow). */
const nonFinite = (...a: number[]) => a.reduce((s, v) => s + v * 0, 0) !== 0;
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const stateNums = (s: State) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const NAN_REL = (): Rel6 => [NaN, NaN, NaN, NaN, NaN, NaN];
const NAN_STATE = (): State => ({ r: { x: NaN, y: NaN, z: NaN }, v: { x: NaN, y: NaN, z: NaN } });
const NAN_MATRIX = (): number[] => new Array<number>(36).fill(NaN);
const identity = (): number[] => Array.from({ length: 36 }, (_, i) => (i % 7 === 0 ? 1 : 0));

/** The target's frame and its rate of turning, or null where the target has none (r = 0, or r x v exactly 0). */
function frameOf(t: State): { r: V3; s: V3; w: V3; omega: number } | null {
  const h = cross(t.r, t.v);
  const R2 = dot(t.r, t.r);
  if (!(R2 > 0) || (h.x === 0 && h.y === 0 && h.z === 0)) return null;
  const b = rswBasis(t);
  const omega = Math.hypot(h.x, h.y, h.z) / R2;
  if (nonFinite(b.r.x, b.r.y, b.r.z, b.s.x, b.s.y, b.s.z, b.w.x, b.w.y, b.w.z, omega)) return null;
  return { ...b, omega };
}

/**
 * The chaser's state relative to the target, in the target's turning frame. Exact: no linearization. With
 * omega x d = omega (x s^ - y r^) for d = x r^ + y s^ + z w^, the rate is vx = r^.dv + omega y, vy = s^.dv - omega x,
 * vz = w^.dv.
 */
export function relativeState(target: State, chaser: State): Rel6 {
  if (nonFinite(...stateNums(target), ...stateNums(chaser))) return NAN_REL();
  const f = frameOf(target);
  if (!f) return NAN_REL();
  const dr: V3 = { x: chaser.r.x - target.r.x, y: chaser.r.y - target.r.y, z: chaser.r.z - target.r.z };
  const dv: V3 = { x: chaser.v.x - target.v.x, y: chaser.v.y - target.v.y, z: chaser.v.z - target.v.z };
  const x = dot(f.r, dr), y = dot(f.s, dr), z = dot(f.w, dr);
  return [x, y, z, dot(f.r, dv) + f.omega * y, dot(f.s, dv) - f.omega * x, dot(f.w, dv)];
}

/** The inverse of `relativeState`, exact: the chaser's inertial state from the target and the relative state. */
export function absoluteState(target: State, rel: Rel6): State {
  if (nonFinite(...stateNums(target), ...rel)) return NAN_STATE();
  const f = frameOf(target);
  if (!f) return NAN_STATE();
  const [x, y, z, vx, vy, vz] = rel;
  const ar = vx - f.omega * y, as = vy + f.omega * x; // the inertial difference along r^ and s^
  const comb = (a: number, b: number, c: number, t: V3): V3 => ({
    x: t.x + (a * f.r.x + b * f.s.x + c * f.w.x),
    y: t.y + (a * f.r.y + b * f.s.y + c * f.w.y),
    z: t.z + (a * f.r.z + b * f.s.z + c * f.w.z),
  });
  return { r: comb(x, y, z, target.r), v: comb(ar, as, vz, target.v) };
}

/**
 * Clohessy–Wiltshire: the 6 x 6 transition matrix over dt for a circular target of mean motion n (rad/s); row-major,
 * 36 numbers. n must be finite and above 0; a bad n or dt gives NaN in all 36 (checked before the branch for dt = 0,
 * which returns the identity). 1 - cos(n dt) is taken as 2 sin^2(n dt / 2). A matrix with a non-finite entry in it (an
 * overflow) is returned as NaN in all 36 numbers.
 */
export function cwMatrix(n: number, dt: number): number[] {
  if (nonFinite(n, dt) || !(n > 0)) return NAN_MATRIX();
  if (dt === 0) return identity();
  const nt = n * dt, c = Math.cos(nt), s = Math.sin(nt), h = Math.sin(nt / 2), omc = 2 * h * h;
  const M = [
    4 - 3 * c, 0, 0, s / n, (2 * omc) / n, 0,
    6 * (s - nt), 1, 0, (-2 * omc) / n, (4 * s - 3 * nt) / n, 0,
    0, 0, c, 0, 0, s / n,
    3 * n * s, 0, 0, c, 2 * s, 0,
    -6 * n * omc, 0, 0, -2 * s, 4 * c - 3, 0,
    0, 0, -n * s, 0, 0, c,
  ];
  return M.some((x) => !Number.isFinite(x)) ? NAN_MATRIX() : M;
}

/**
 * The transition matrix for an elliptic target, from the target's state at the start: it carries a relative state in
 * the target's frame at t0 to the relative state in the target's frame at t0 + dt. Row-major, 36 numbers. NaN in all
 * 36 unless every input is finite, mu > 0, the target's orbit is an ellipse and |r0 x v0| > 0. The numbered steps are
 * the task's formulas (1) to (10); the 16 entries outside the in-plane 4 x 4 (indices 0, 1, 3, 4) and the cross-track
 * 2 x 2 (indices 2, 5) are 0.
 */
export function yaMatrix(target: State, dt: number, mu: number): number[] {
  const { r: r0, v: v0 } = target;
  if (nonFinite(...stateNums(target), dt, mu) || !(mu > 0)) return NAN_MATRIX();
  const hv = cross(r0, v0);
  const h = Math.hypot(hv.x, hv.y, hv.z), R0 = Math.hypot(r0.x, r0.y, r0.z);
  if (!(h > 0) || !(R0 > 0) || !(2 / R0 - dot(v0, v0) / mu > 0) || !Number.isFinite(h)) return NAN_MATRIX();
  if (dt === 0) return identity();

  // (1)
  const r1 = keplerUniversal(target, dt, mu).r;
  const R1 = Math.hypot(r1.x, r1.y, r1.z);
  const p = (h * h) / mu, k = (mu * mu) / (h * h * h);
  // (2)
  const rho0 = p / R0, q1 = rho0 - 1, q2 = (dot(r0, v0) * h) / (mu * R0), eta2 = 1 - q1 * q1 - q2 * q2;
  // (3)
  const b = rswBasis(target);
  const c = dot(b.r, r1) / R1, s = dot(b.s, r1) / R1;
  // (4)
  const kap = q1 * c - q2 * s, sig = q1 * s + q2 * c, rho = 1 + kap, J = k * dt;

  /** (5) to (8) for one in-plane start [x, y, vx, vy]: the in-plane part of the state at the end. */
  const inPlane = (x: number, y: number, vx: number, vy: number): number[] => {
    const a = rho0 * x, bb = rho0 * y, a1 = -q2 * x + vx / (k * rho0), b1 = -q2 * y + vy / (k * rho0);
    const c2 = ((3 * q2 / rho0) * a + (1 - q1) * a1 + q2 * b1) / eta2;
    const c3 = -(3 * (rho0 + (q2 * q2) / rho0) * a + 2 * q2 * a1 + 2 * rho0 * b1) / eta2;
    const c4 = ((rho0 * (rho0 + 1) + q2 * q2) * a + rho0 * q2 * a1 + rho0 * rho0 * b1) / eta2;
    const c1 = bb - (rho0 + 1) * c2;
    const A = c2 * rho * s + c3 * rho * c + c4 * (2 - 3 * rho * sig * J);
    const B = c1 + (rho + 1) * (c2 * c - c3 * s) - 3 * c4 * rho * rho * J;
    const A1 = c2 * (rho * c - sig * s) - c3 * (rho * s + sig * c) - 3 * c4 * ((kap + kap * kap - sig * sig) * J + sig / rho);
    const B1 = -c2 * (2 * rho * s + q2) + c3 * (q1 - 2 * rho * c) - 3 * c4 * (1 - 2 * rho * sig * J);
    return [A / rho, B / rho, k * (sig * A + rho * A1), k * (sig * B + rho * B1)];
  };
  /** (9) for one cross-track start [z, vz]. */
  const crossTrack = (z: number, vz: number): number[] => {
    const g = rho0 * z, g1 = -q2 * z + vz / (k * rho0);
    const G = g * c + g1 * s, G1 = -g * s + g1 * c;
    return [G / rho, k * (sig * G + rho * G1)];
  };

  // (10) column j is the answer for the unit state e_j
  const M = new Array<number>(36).fill(0);
  const IP = [0, 1, 3, 4], CT = [2, 5];
  for (let j = 0; j < 4; j++) {
    const e = [0, 0, 0, 0];
    e[j] = 1;
    const col = inPlane(e[0], e[1], e[2], e[3]);
    for (let i = 0; i < 4; i++) M[6 * IP[i] + IP[j]] = col[i];
  }
  for (let j = 0; j < 2; j++) {
    const col = j === 0 ? crossTrack(1, 0) : crossTrack(0, 1);
    for (let i = 0; i < 2; i++) M[6 * CT[i] + CT[j]] = col[i];
  }
  return M.some((x) => !Number.isFinite(x)) ? NAN_MATRIX() : M;
}

/**
 * The exact two-body answer: the chaser formed by `absoluteState`, target and chaser both flown dt by
 * `keplerUniversal`, then `relativeState` at the end. It inherits keplerUniversal's contract (a state with r parallel
 * to v is outside it); mu <= 0 or a target with no frame gives NaN in every number.
 */
export function relativeKepler(target: State, rel: Rel6, dt: number, mu: number): Rel6 {
  if (nonFinite(...stateNums(target), ...rel, dt, mu) || !(mu > 0) || !frameOf(target)) return NAN_REL();
  const chaser = absoluteState(target, rel);
  return relativeState(keplerUniversal(target, dt, mu), keplerUniversal(chaser, dt, mu));
}

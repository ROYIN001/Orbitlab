/**
 * Burn targeting for a rendezvous (roadmap G07), on the dynamics the flight
 * is actually flown on.
 *
 * Every burn the planner asks for is an impulse at a given instant, found by
 * shooting: propagate the spacecraft in the flight's field (EGM2008 to degree
 * and order 20, on the flight's one coast, `propagateCoast`; J2 before plan
 * S20-WL's group (c)) to the arrival instant, compare with where it has to be,
 * and correct the impulse with Newton's method on a finite-difference
 * Jacobian. No Keplerian Lambert solution is trusted to describe a trajectory
 * the integrator will fly differently; a Kepler or Clohessy–Wiltshire estimate
 * only seeds the iteration.
 */
import type { FlightEarth } from '../flight-earth';
import { propagateCoast } from '../rigid/orbit-prediction';
import { add, cross, dot, norm, normalize, scale, sub, v3, type Vec3 } from '../vec3';
import type { PointState } from './station';

/** Integration step of the targeting propagations, s. */
const STEP = 5;

/**
 * A coast in the flight's field from `s` at the flight time `t0` for `duration` seconds, in steps of `step`
 * (`propagateCoast`, no drag, as the J2 coast it replaces flew none). No rendezvous coast reaches the ground: one that
 * does is a RangeError naming the coast, as is a duration `propagateCoast` refuses (negative, or past its cap).
 * `forecast`: the steps lengthened by the forecast rule (`J2CoastOptions.forecast`), as the flight's planner asks.
 */
export function coast(earth: FlightEarth, s: PointState, t0: number, duration: number, step = STEP, forecast = false): PointState {
  const end = propagateCoast(earth, s, t0, duration, { stepS: step, forecast });
  if (!end) throw new RangeError(`Rendezvous coast of ${duration} s from T+${t0} s meets the ground`);
  return end;
}

/** Solve a 3×3 linear system by Cramer's rule; null when singular. */
function solve3(m: number[][], b: number[]): number[] | null {
  const det = (a: number[][]) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
  const d = det(m);
  if (!Number.isFinite(d) || Math.abs(d) < 1e-30) return null;
  return [0, 1, 2].map((k) => det(m.map((row, i) => row.map((x, j) => (j === k ? b[i] : x)))) / d);
}

export interface InterceptResult { dv: Vec3; miss: number; iterations: number }

/**
 * The impulse at `s`, the state at the flight time `t0`, that puts the spacecraft at `target` after `duration`
 * seconds of coast in the flight's field, starting from the guess `dv0`.
 *
 * `forecast`: its coasts stepped by the forecast rule, as `coast`'s.
 *
 * @returns null when Newton's method does not converge to within `tolerance` m, or when an impulse it tries sends
 *   the coast into the ground (no rendezvous transfer meets the ground: it is no solution)
 */
export function interceptImpulse(earth: FlightEarth, t0: number, s: PointState, duration: number, target: Vec3, dv0: Vec3, tolerance = 1,
  maxIterations = 12, forecast = false): InterceptResult | null {
  let dv = { ...dv0 };
  const at = (d: Vec3): Vec3 | null => propagateCoast(earth, { r: s.r, v: add(s.v, d) }, t0, duration, { stepS: STEP, forecast })?.r ?? null;
  for (let k = 0; k < maxIterations; k++) {
    const p = at(dv);
    if (!p) return null;
    const err = sub(p, target);
    const miss = norm(err);
    if (miss < tolerance) return { dv, miss, iterations: k };
    const h = 0.05;
    const cols = [v3(h, 0, 0), v3(0, h, 0), v3(0, 0, h)].map((e) => at(add(dv, e)));
    if (cols.some((q) => !q)) return null;
    const d = cols.map((q) => [(q!.x - p.x) / h, (q!.y - p.y) / h, (q!.z - p.z) / h]);
    const jac = [0, 1, 2].map((i) => [d[0][i], d[1][i], d[2][i]]);
    const step = solve3(jac, [-err.x, -err.y, -err.z]);
    if (!step) return null;
    // damp a step that would more than double the impulse: far from the solution the model is not linear
    const len = Math.hypot(step[0], step[1], step[2]), limit = Math.max(20, norm(dv));
    const k2 = len > limit ? limit / len : 1;
    dv = v3(dv.x + step[0] * k2, dv.y + step[1] * k2, dv.z + step[2] * k2);
  }
  const end = at(dv);
  const miss = end ? norm(sub(end, target)) : Infinity;
  return miss < tolerance ? { dv, miss, iterations: maxIterations } : null;
}

/**
 * The impulse in the orbit's plane at `s`, the state at the flight time `t0`, after which the spacecraft is at
 * an apsis at radius `radius` after `duration` seconds of coast in the flight's field: a
 * transfer that arrives level, whatever the orbit it starts from. Newton's
 * method on the radial and along-track components, from the guess `dv0`.
 *
 * `forecast`: its coasts stepped by the forecast rule, as `coast`'s.
 *
 * @returns null when it does not converge to within a metre and a millimetre per second
 */
export function apsisImpulse(earth: FlightEarth, t0: number, s: PointState, duration: number, radius: number, dv0: Vec3, maxIterations = 12,
  forecast = false): Vec3 | null {
  const rHat = normalize(s.r);
  const tHat = normalize(cross(cross(s.r, s.v), s.r));
  const shot = (a: number, b: number) => {
    const e = coast(earth, { r: s.r, v: add(s.v, add(dv0, add(scale(rHat, a), scale(tHat, b)))) }, t0, duration, STEP, forecast);
    const r = norm(e.r);
    return [r - radius, dot(e.r, e.v) / r];
  };
  let a = 0, b = 0;
  for (let k = 0; k < maxIterations; k++) {
    const f = shot(a, b);
    if (Math.abs(f[0]) < 1 && Math.abs(f[1]) < 1e-3) return add(dv0, add(scale(rHat, a), scale(tHat, b)));
    const h = 0.05;
    const fa = shot(a + h, b), fb = shot(a, b + h);
    const j11 = (fa[0] - f[0]) / h, j12 = (fb[0] - f[0]) / h, j21 = (fa[1] - f[1]) / h, j22 = (fb[1] - f[1]) / h;
    const det = j11 * j22 - j12 * j21;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
    a += (-f[0] * j22 + f[1] * j12) / det;
    b += (-j11 * f[1] + j21 * f[0]) / det;
  }
  return null;
}

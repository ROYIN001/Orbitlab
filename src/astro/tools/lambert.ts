/**
 * Lambert's problem, whole (P3-E1): the two-body orbit from r1 to r2 in a time dt, for every count of complete
 * revolutions, both branches and both ways round, in Izzo's formulation (D. Izzo, "Revisiting Lambert's problem",
 * Celest. Mech. Dyn. Astron. 121, 2015): one variable x for every conic (x < 1 an ellipse, 1 the parabola, > 1 a
 * hyperbola), a non-dimensional time of flight T(x) that falls monotonically for zero revolutions and has one minimum
 * for each count above it. Metres, seconds, m/s, m^3/s^2.
 *
 * - `'short'` sweeps the angle between r1 and r2 going round +(r1 x r2); `'long'` sweeps 360 degrees less that angle,
 *   going round -(r1 x r2). Any pair whose cross product is not exactly zero is solved, in the plane it gives.
 * - For one or more revolutions there are two answers above the least time: `'left'` has the smaller x.
 *   For exactly opposite rays the caller may explicitly specify the normal of the positive half turn.
 * - The statuses are decided in the order 'invalid', 'no-unique-plane', 'below-minimum-time', 'ok'. A non-finite
 *   input gives 'invalid' and NaN in every number. Nothing throws. The solver knows no planet: `arcMinimumRadius`
 *   gives the caller the least radius on the arc flown.
 * - Every root is found by Newton's method kept inside a bracket, with bisection whenever a step would leave it.
 */
import type { V3 } from '../base/geodesy';

export type LambertStatus = 'ok' | 'no-unique-plane' | 'below-minimum-time' | 'invalid';
export interface LambertAnswer {
  status: LambertStatus;
  /** m/s at r1 and at r2; NaN in every number unless the status is 'ok' */
  v1: V3; v2: V3;
  /** s: the least time of flight with this count of revolutions (0 for zero revolutions); NaN when 'invalid' or 'no-unique-plane' */
  minimumTime: number;
}

const EPS = Number.EPSILON;
/** Cap on the passes of each root finder (bisection alone ends well inside it). */
const MAX_PASSES = 300;
/** The time equation is summed as a series where |S1| is below this, near the parabola x = 1. */
const SERIES_LIMIT = 0.5;

/** True unless every argument is finite (x * 0 is 0 only for a finite x, and cannot overflow). */
const nonFinite = (...a: number[]) => a.reduce((s, v) => s + v * 0, 0) !== 0;
const NAN3 = (): V3 => ({ x: NaN, y: NaN, z: NaN });
const empty = (status: LambertStatus, minimumTime = NaN): LambertAnswer => ({ status, v1: NAN3(), v2: NAN3(), minimumTime });
const len = (a: V3) => Math.hypot(a.x, a.y, a.z);
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const isCount = (n: number) => Number.isInteger(n) && n >= 0;

/** The geometry of one problem: Izzo's lambda, 1 - lambda^2, and what turns x into velocities and times into seconds. */
interface Geometry {
  lam: number; omL2: number; R1: number; R2: number; rho: number; sigma: number; gamma: number;
  /** sqrt(2 mu / s^3): seconds times this is Izzo's T */
  tScale: number;
  ir1: V3; ir2: V3; it1: V3; it2: V3;
}

/**
 * The geometry, or null where r1 x r2 is exactly zero. lambda^2 = 1 - c/s is taken as r1 r2 (1 + cos theta) / (2 s^2),
 * and sigma^2 = 1 - rho^2 as 2 r1 r2 (1 - cos theta) / c^2, each product formed so that no two nearly equal numbers are
 * subtracted (|r1 x r2|^2 / (r1 r2 -+ r1.r2) on the side where cos theta would cancel); 1 - lambda^2 is c/s itself.
 */
function geometry(r1: V3, r2: V3, mu: number, way: 'short' | 'long', normal?: V3): Geometry | null {
  const h = cross(r1, r2);
  const R1 = len(r1), R2 = len(r2), X = len(h), d = dot(r1, r2), R = R1 * R2;
  // lambda = 0 for antipodes. Supply an orientation only, leaving X exactly zero
  // in the triangle geometry. Same-ray and unspecified planes remain ambiguous.
  let axis = h, length = X;
  if (X === 0) {
    if (!normal || !(d < 0)) return null;
    length = len(normal);
    if (!(length > 0) || !Number.isFinite(length) || !(Math.abs(dot(normal, r1)) <= 16 * EPS * length * R1)) return null;
    axis = normal;
  }
  const c = Math.hypot(r2.x - r1.x, r2.y - r1.y, r2.z - r1.z);
  const s = (R1 + R2 + c) / 2;
  const plus = d >= 0 ? R + d : (X / (R - d)) * X; // r1 r2 (1 + cos theta)
  const minus = d <= 0 ? R - d : (X / (R + d)) * X; // r1 r2 (1 - cos theta)
  // |r1| - |r2| as (r1 - r2).(r1 + r2) / (|r1| + |r2|): the rounding of each length is not magnified by |r| / c
  const dR = ((r1.x - r2.x) * (r1.x + r2.x) + (r1.y - r2.y) * (r1.y + r2.y) + (r1.z - r2.z) * (r1.z + r2.z)) / (R1 + R2);
  const sign = way === 'short' ? 1 : -1;
  const u =(a: V3, k: number): V3 => ({ x: a.x / k, y: a.y / k, z: a.z / k });
  const ih = u(axis, length), ir1 = u(r1, R1), ir2 = u(r2, R2);
  const t1 = cross(ih, ir1), t2 = cross(ih, ir2);
  return {
    lam: (sign * Math.sqrt(plus / 2)) / s, omL2: c / s, R1, R2,
    rho: dR / c, sigma: Math.sqrt(2 * minus) / c, gamma: Math.sqrt((mu * s) / 2),
    tScale: Math.sqrt((2 * mu) / s) / s,
    ir1, ir2,
    it1: { x: sign * t1.x, y: sign * t1.y, z: sign * t1.z }, it2: { x: sign * t2.x, y: sign * t2.y, z: sign * t2.z },
  };
}

/**
 * At x: y = sqrt(1 - lambda^2 (1 - x^2)); eta = y - lambda x and zeta = y + lambda x, whose product is 1 - lambda^2;
 * d = lambda y - x and e = lambda y + x, whose product is (1 - lambda^2)(lambda^2 - x^2 (1 + lambda^2)). Of each pair
 * the sum of like signs is formed and the other is the product divided by it, so neither loses its digits.
 */
function terms(lam: number, omL2: number, x: number) {
  const y = Math.sqrt(omL2 + lam * lam * x * x);
  let eta: number, zeta: number, d: number, e: number;
  if (lam * x >= 0) { zeta = y + lam * x; eta = omL2 / zeta; } else { eta = y - lam * x; zeta = omL2 / eta; }
  const D = omL2 * (lam * lam - x * x * (1 + lam * lam));
  if (lam * x > 0) { e = lam * y + x; d = D / e; } else if (lam * x < 0) { d = lam * y - x; e = D / d; } else { d = lam * y - x; e = lam * y + x; }
  return { y, eta, zeta, d, e };
}

/**
 * Izzo's T(x) for M complete revolutions. Near the parabola (|S1| < SERIES_LIMIT, S1 = (1 - lambda - x eta) / 2) it is
 * Battin's form T = (eta^3 Q + 4 lambda eta) / 2 with Q = 4/3 2F1(3, 1; 5/2; S1) summed as a series; elsewhere
 * Lancaster's, T = (psi / sqrt|1 - x^2| + lambda y - x) / (1 - x^2), psi from atan2 (ellipse) or asinh (hyperbola).
 * M complete revolutions add M pi / (1 - x^2)^(3/2). S1 is formed as (1 - lambda)(y - x) / (2 zeta).
 */
function timeOf(lam: number, omL2: number, x: number, M: number): number {
  const { y, eta, zeta, d } = terms(lam, omL2, x);
  const omx2 = (1 - x) * (1 + x);
  const yMinusX = x < 0 ? y - x : (omL2 * omx2) / (y + x);
  const omLam = lam > 0 ? omL2 / (1 + lam) : 1 - lam;
  const S1 = (omLam * yMinusX) / (2 * zeta);
  let T: number;
  if (Math.abs(S1) < SERIES_LIMIT) {
    let term = 1, sum = 1;
    for (let n = 0; n < 200 && Math.abs(term) > (EPS / 8) * Math.abs(sum); n++) {
      term *= ((3 + n) / (2.5 + n)) * S1;
      sum += term;
    }
    T = (eta * eta * eta * (4 / 3) * sum + 4 * lam * eta) / 2;
  } else {
    const sq = Math.sqrt(Math.abs(omx2));
    const psi = omx2 > 0 ? Math.atan2(eta * sq, x * y + lam * omx2) : Math.asinh(eta * sq);
    T = (psi / sq + d) / omx2;
  }
  return M === 0 ? T : T + (M * Math.PI) / (omx2 * Math.sqrt(omx2));
}

/** dT/dx and d2T/dx2 at x, from T itself (Izzo's recurrences). */
function slopes(lam: number, omL2: number, x: number, T: number): [number, number] {
  const omx2 = (1 - x) * (1 + x);
  const y = Math.sqrt(omL2 + lam * lam * x * x), l3 = lam * lam * lam;
  const d1 = (3 * T * x - 2 + (2 * l3 * x) / y) / omx2;
  return [d1, (3 * T + 5 * x * d1 + (2 * omL2 * l3) / (y * y * y)) / omx2];
}

/** The midpoint of a bracket of x: geometric in 1 + x where the bracket spans more than a factor of 4 in it. */
function middle(lo: number, hi: number): number {
  if (hi === Infinity) return lo === -1 ? 0 : 2 * lo + 1;
  if (lo > -1 && 1 + hi > 4 * (1 + lo)) return -1 + Math.sqrt((1 + lo) * (1 + hi));
  return lo + (hi - lo) / 2;
}

/**
 * The root of F(x) = 0 in (lo, hi) by Newton's method kept inside the bracket; F rises with x when `rising`. A step that
 * leaves the bracket, or is not a number, is replaced by a bisection. `f` gives F, F' and the size of the quantity F
 * is measured against (T for a time). The search ends when a step is within the last bits of x or would change that
 * quantity only in its last bits (|step| <= 2 eps (|x| + |size / F'|)), or when the bracket can no longer be split.
 */
function root(f: (x: number) => [number, number, number], lo: number, hi: number, rising: boolean, x0: number): number {
  let x = x0 > lo && x0 < hi ? x0 : middle(lo, hi);
  for (let k = 0; k < MAX_PASSES; k++) {
    const [F, dF, size] = f(x);
    if (F === 0) return x;
    if ((F > 0) === rising) hi = x; else lo = x;
    const step = F / dF;
    let next = x - step;
    if (Math.abs(step) <= 2 * EPS * (Math.abs(x) + Math.abs(size / dF))) return next > lo && next < hi ? next : x;
    if (!(next > lo && next < hi)) {
      next = middle(lo, hi);
      if (!(next > lo && next < hi)) return x;
    }
    x = next;
  }
  return x;
}

/** x of the answer with zero revolutions for Izzo's time Ts (T falls from infinity at x = -1 towards 0). */
function solveZero(lam: number, omL2: number, Ts: number): number {
  const T0 = timeOf(lam, omL2, 0, 0), T1 = timeOf(lam, omL2, 1, 0);
  // Izzo's starting guesses, kept only if they land inside (-1, infinity)
  const omL5 = (lam > 0 ? omL2 / (1 + lam) : 1 - lam) * (1 + lam + lam ** 2 + lam ** 3 + lam ** 4);
  const x0 = Ts >= T0 ? (T0 / Ts) ** (2 / 3) - 1
    : Ts < T1 ? (2.5 * T1 * (T1 - Ts)) / (Ts * omL5) + 1
      : (T0 / Ts) ** Math.log2(T1 / T0) - 1;
  return root((x) => {
    const T = timeOf(lam, omL2, x, 0);
    return [T - Ts, slopes(lam, omL2, x, T)[0], T];
  }, -1, Infinity, false, Number.isFinite(x0) ? x0 : 0);
}

/** x where T of M revolutions is least, as the root of dT/dx in (-1, 1), and that least T. */
function minimumOf(lam: number, omL2: number, M: number): [number, number] {
  const x = root((x) => {
    const T = timeOf(lam, omL2, x, M);
    const [d1, d2] = slopes(lam, omL2, x, T);
    return [d1, d2, 1];
  }, -1, 1, true, 0);
  return [x, timeOf(lam, omL2, x, M)];
}

/** The least time of flight, in seconds, of M >= 1 revolutions; with it the x where it is reached. */
function minimumTimeOf(g: Geometry, M: number): [number, number] {
  const [xm, Tm] = minimumOf(g.lam, g.omL2, M);
  return [Tm / g.tScale, xm];
}

/** v1 and v2 of the answer x (Izzo's radial and transverse components). */
function velocities(g: Geometry, x: number): [V3, V3] {
  const { zeta, d, e } = terms(g.lam, g.omL2, x);
  const vr1 = (g.gamma * (d - g.rho * e)) / g.R1, vr2 = (-g.gamma * (d + g.rho * e)) / g.R2;
  const vt = g.gamma * g.sigma * zeta, vt1 = vt / g.R1, vt2 = vt / g.R2;
  const comb = (a: number, p: V3, b: number, q: V3): V3 => ({ x: a * p.x + b * q.x, y: a * p.y + b * q.y, z: a * p.z + b * q.z });
  return [comb(vr1, g.ir1, vt1, g.it1), comb(vr2, g.ir2, vt2, g.it2)];
}

/**
 * True when a problem's numbers break the contract (before any question of a plane), including a problem whose own
 * quantities overflow a double: a squared length, the cross product, or dt sqrt(2 mu / s^3) not finite.
 */
function badProblem(r1: V3, r2: V3, dt: number, mu: number, way: string): boolean {
  if (nonFinite(r1.x, r1.y, r1.z, r2.x, r2.y, r2.z, dt, mu)) return true;
  if (!(mu > 0) || !(dt > 0) || (way !== 'short' && way !== 'long')) return true;
  const R1 = len(r1), R2 = len(r2);
  if (!(R1 > 0) || !(R2 > 0)) return true;
  const h = cross(r1, r2), s = (R1 + R2 + Math.hypot(r2.x - r1.x, r2.y - r1.y, r2.z - r1.z)) / 2;
  return nonFinite(dot(r1, r1), dot(r2, r2), h.x, h.y, h.z, dt * (Math.sqrt((2 * mu) / s) / s));
}

/**
 * The orbit from r1 to r2 in dt seconds about a centre of parameter mu, the given way round, with `revolutions`
 * complete revolutions (default 0) on the given branch (default 'left'; no effect at zero revolutions).
 * At opposite endpoints only, normal orients 'short', its negative orients 'long'.
 */
export function lambert(r1: V3, r2: V3, dt: number, mu: number, way: 'short' | 'long',
  revolutions = 0, branch: 'left' | 'right' = 'left', normal?: V3): LambertAnswer {
  if (badProblem(r1, r2, dt, mu, way) || nonFinite(revolutions) || !isCount(revolutions)) return empty('invalid');
  if (branch !== 'left' && branch !== 'right') return empty('invalid');
  const g = geometry(r1, r2, mu, way, normal);
  if (!g) return empty('no-unique-plane');
  const Ts = dt * g.tScale;
  let x: number, minimumTime = 0;
  if (revolutions === 0) x = solveZero(g.lam, g.omL2, Ts);
  else {
    const [tm, xm] = minimumTimeOf(g, revolutions);
    minimumTime = tm;
    if (dt < tm) return empty('below-minimum-time', tm);
    const M = revolutions, Tf = (x: number) => timeOf(g.lam, g.omL2, x, M);
    if (dt === tm || Tf(xm) >= Ts) x = xm; // dt within the last bits of the least time
    else {
      const f = (x: number): [number, number, number] => {
        const T = Tf(x);
        return [T - Ts, slopes(g.lam, g.omL2, x, T)[0], T];
      };
      // Izzo's starting guesses for the two branches
      const kl = (((M + 1) * Math.PI) / (8 * Ts)) ** (2 / 3), kr = ((8 * Ts) / (M * Math.PI)) ** (2 / 3);
      x = branch === 'left' ? root(f, -1, xm, false, (kl - 1) / (kl + 1)) : root(f, xm, 1, true, (kr - 1) / (kr + 1));
    }
  }
  const [v1, v2] = velocities(g, x);
  // the last line of defence: an answer is never 'ok' with a number that is not finite
  if (nonFinite(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, minimumTime)) return empty('invalid');
  return { status: 'ok', v1, v2, minimumTime };
}

/** The largest count of complete revolutions that has an answer for this dt. */
export function lambertMaxRevolutions(r1: V3, r2: V3, dt: number, mu: number, way: 'short' | 'long', normal?: V3): number {
  if (badProblem(r1, r2, dt, mu, way)) return NaN;
  const g = geometry(r1, r2, mu, way, normal);
  if (!g) return NaN;
  // the least time of N revolutions exceeds N pi in Izzo's units and rises with N: a search between 0 and that bound.
  // lo is always a count found to answer (0 always does). Above 2^53 not every integer is a double: the search ends
  // when no double lies strictly between lo and hi, and returns lo.
  let lo = 0, hi = Math.floor((dt * g.tScale) / Math.PI) + 2;
  while (hi - lo > 1) {
    const mid = Math.floor(lo + (hi - lo) / 2);
    if (!(mid > lo && mid < hi)) break;
    if (dt < minimumTimeOf(g, mid)[0]) hi = mid; else lo = mid;
  }
  return lo;
}

/** The way that goes round +z when `prograde`, round -z when not. */
export function wayFor(r1: V3, r2: V3, prograde: boolean): 'short' | 'long' {
  if (nonFinite(r1.x, r1.y, r1.z, r2.x, r2.y, r2.z)) return 'short';
  const z = r1.x * r2.y - r1.y * r2.x;
  if (z > 0) return prograde ? 'short' : 'long';
  if (z < 0) return prograde ? 'long' : 'short';
  return 'short';
}

/**
 * The least distance from the centre on the arc flown from r1 (velocity v1) to r2 (velocity v2). With one or more
 * revolutions, the periapsis distance p / (1 + e) (e from the eccentricity vector, which keeps its digits on a nearly
 * circular orbit). With zero, that distance if the arc passes periapsis, else the smaller of |r1| and |r2|; a radial
 * velocity of exactly 0 counts as negative at r1 and as positive at r2.
 */
export function arcMinimumRadius(r1: V3, v1: V3, r2: V3, v2: V3, mu: number, revolutions: number): number {
  if (nonFinite(r1.x, r1.y, r1.z, v1.x, v1.y, v1.z, r2.x, r2.y, r2.z, v2.x, v2.y, v2.z, mu, revolutions)) return NaN;
  const R1 = len(r1), R2 = len(r2);
  if (!(mu > 0) || !(R1 > 0) || !(R2 > 0) || !isCount(revolutions)) return NaN;
  const h = cross(r1, v1), w = dot(r1, v1);
  const k = dot(v1, v1) - mu / R1;
  const ev = { x: (k * r1.x - w * v1.x) / mu, y: (k * r1.y - w * v1.y) / mu, z: (k * r1.z - w * v1.z) / mu };
  const periapsis = dot(h, h) / mu / (1 + len(ev));
  if (revolutions >= 1) return periapsis;
  const out1 = w > 0, out2 = dot(r2, v2) >= 0;
  // With the same radial sign, the arc stays in one monotone half of
  // the conic or goes past both apsides. Only the latter sweeps > π.
  // Comparing radii loses this distinction on a nearly closed orbit.
  const passes = (!out1 && out2) || (out1 === out2 && dot(cross(r1, r2), h) < 0);
  return passes ? periapsis : Math.min(R1, R2);
}

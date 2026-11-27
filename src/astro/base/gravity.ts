/**
 * A spherical-harmonic gravity field of the astro base (PF-13): its potential and acceleration in the
 * Earth-fixed frame the position is given in. Metres, seconds. The module knows nothing of time or frames;
 * a caller turns the result to an inertial frame with the matrices of frames.ts.
 *
 * The sum is Cunningham's recursion in Cartesian coordinates (Montenbruck and Gill, Satellite Orbits,
 * section 3.2.4), carried in fully normalized quantities V̄(n,m) = N(n,m)·V(n,m), so that nothing grows
 * with the factorials of degree 20 and the spin axis is an ordinary point.
 */
import type { V3 } from './geodesy';

export interface GravityField {
  readonly gm: number;        // m³/s²
  readonly radius: number;    // m, the model's reference radius
  readonly degree: number;    // the largest degree held
  /** Fully normalized, at index n(n+1)/2 + m for 0 ≤ m ≤ n ≤ degree. c[0] = 1; s is 0 wherever m = 0. */
  readonly c: readonly number[];
  readonly s: readonly number[];
}

const NAN3 = (): V3 => ({ x: NaN, y: NaN, z: NaN });
/** True unless every argument is finite (x * 0 is 0 only for a finite x, and cannot overflow). */
const nonFinite = (...a: number[]) => a.reduce((s, v) => s + v * 0, 0) !== 0;
const at = (n: number, m: number) => (n * (n + 1)) / 2 + m;

/** A field of zonal terms only: j[0] is J2, j[1] is J3, and so on. C̄(n,0) = −Jn / √(2n + 1). */
export function zonalField(gm: number, radius: number, j: readonly number[]): GravityField {
  const degree = j.length + 1;
  const size = at(degree + 1, 0);
  const c = new Array<number>(size).fill(0), s = new Array<number>(size).fill(0);
  c[0] = 1;
  j.forEach((v, k) => { c[at(k + 2, 0)] = -v / Math.sqrt(2 * (k + 2) + 1); });
  return { gm, radius, degree, c, s };
}

/** The degree and order to sum to, or null where the field does not hold them. */
function cut(f: GravityField, degree: number | undefined, order: number | undefined): [number, number] | null {
  const n = degree ?? f.degree;
  const m = order ?? n;
  if (!Number.isInteger(n) || !Number.isInteger(m) || n < 0 || n > f.degree || m < 0 || m > n) return null;
  return [n, m];
}

/**
 * Normalized V̄(n,m) and W̄(n,m) for 0 ≤ m ≤ mMax, m ≤ n ≤ nMax, from V̄(0,0) = R/r:
 * sectoral V̄(m,m) = f_m·(x̃·V̄ − ỹ·W̄)(m−1,m−1), f_1 = √3, f_m = √((2m+1)/2m);
 * then V̄(n,m) = α·z̃·V̄(n−1,m) − β·(R/r)²·V̄(n−2,m), with x̃ = xR/r² and so on.
 */
function cunningham(R: number, r: V3, nMax: number, mMax: number): { v: Float64Array; w: Float64Array } {
  const r2 = r.x * r.x + r.y * r.y + r.z * r.z;
  const rho = R / r2;
  const X = r.x * rho, Y = r.y * rho, Z = r.z * rho, Q = R * rho;
  const v = new Float64Array(at(nMax + 1, 0)), w = new Float64Array(at(nMax + 1, 0));
  v[0] = R / Math.sqrt(r2);
  for (let m = 0; m <= mMax; m++) {
    if (m > 0) {
      const k = at(m, m), p = at(m - 1, m - 1);
      const fm = m === 1 ? Math.sqrt(3) : Math.sqrt((2 * m + 1) / (2 * m));
      v[k] = fm * (X * v[p] - Y * w[p]);
      w[k] = fm * (X * w[p] + Y * v[p]);
    }
    for (let n = m + 1; n <= nMax; n++) {
      const k = at(n, m), p = at(n - 1, m);
      const a = Math.sqrt(((2 * n - 1) * (2 * n + 1)) / ((n - m) * (n + m)));
      v[k] = a * Z * v[p];
      w[k] = a * Z * w[p];
      if (n - 2 >= m) {
        const q = at(n - 2, m);
        const b = Math.sqrt(((2 * n + 1) * (n + m - 1) * (n - m - 1)) / ((2 * n - 3) * (n + m) * (n - m)));
        v[k] -= b * Q * v[q];
        w[k] -= b * Q * w[q];
      }
    }
  }
  return { v, w };
}

/**
 * m/s², in the Earth-fixed frame r is given in. `degree` defaults to the field's and `order` to `degree`;
 * the sum runs over n from 2 to `degree` and m to min(n, `order`), on top of the central term. A degree or
 * order the field does not hold, a non-finite input or r = 0 gives NaN in every number.
 */
export function fieldAcceleration(f: GravityField, r: V3, degree?: number, order?: number): V3 {
  if (nonFinite(r.x, r.y, r.z)) return NAN3();
  const nm = cut(f, degree, order);
  const r2 = r.x * r.x + r.y * r.y + r.z * r.z;
  if (nm === null || r2 === 0) return NAN3();
  const [N, M] = nm;
  const R = f.radius;
  const { v, w } = cunningham(R, r, N + 1, Math.min(M + 1, N + 1));
  let ax = 0, ay = 0, az = 0;
  for (let n = N; n >= 2; n--) {
    const g = (2 * n + 1) / (2 * n + 3);
    for (let m = Math.min(n, M); m >= 0; m--) {
      const c = f.c[at(n, m)], s = f.s[at(n, m)];
      const k3 = Math.sqrt(g * (n + m + 1) * (n - m + 1));
      const v3 = v[at(n + 1, m)], w3 = w[at(n + 1, m)];
      az += k3 * (-c * v3 - s * w3);
      if (m === 0) {
        const k0 = Math.sqrt((g * (n + 1) * (n + 2)) / 2);
        ax -= k0 * c * v[at(n + 1, 1)];
        ay -= k0 * c * w[at(n + 1, 1)];
      } else {
        const k1 = Math.sqrt(g * (n + m + 1) * (n + m + 2));
        const k2 = Math.sqrt((m === 1 ? 2 : 1) * g * (n - m + 2) * (n - m + 1));
        const v1 = v[at(n + 1, m + 1)], w1 = w[at(n + 1, m + 1)];
        const v2 = v[at(n + 1, m - 1)], w2 = w[at(n + 1, m - 1)];
        ax += 0.5 * (k1 * (-c * v1 - s * w1) + k2 * (c * v2 + s * w2));
        ay += 0.5 * (k1 * (-c * w1 + s * v1) + k2 * (-c * w2 + s * v2));
      }
    }
  }
  const d = Math.sqrt(r2);
  const k = -f.gm / (r2 * d), h = f.gm / (R * R);
  return { x: k * r.x + h * ax, y: k * r.y + h * ay, z: k * r.z + h * az };
}

/** m²/s², positive: GM/r·(1 + …). The acceleration is its gradient. Degree, order and NaN as above. */
export function fieldPotential(f: GravityField, r: V3, degree?: number, order?: number): number {
  if (nonFinite(r.x, r.y, r.z)) return NaN;
  const nm = cut(f, degree, order);
  const r2 = r.x * r.x + r.y * r.y + r.z * r.z;
  if (nm === null || r2 === 0) return NaN;
  const [N, M] = nm;
  const { v, w } = cunningham(f.radius, r, N, M);
  let u = 0;
  for (let n = N; n >= 2; n--)
    for (let m = Math.min(n, M); m >= 0; m--) u += f.c[at(n, m)] * v[at(n, m)] + f.s[at(n, m)] * w[at(n, m)];
  return f.gm / Math.sqrt(r2) + (f.gm / f.radius) * u;
}

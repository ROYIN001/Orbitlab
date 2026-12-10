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
 * The recursion's and the sum's square roots and quotients for one field, up to degree + 1: each the expression the
 * sum would form at (n, m), formed once, so the doubles are the same (tests/astro-fast-field.test.ts).
 */
interface Tables {
  /** sectoral f_m, by m */
  readonly f: Float64Array;
  /** α and β of the step in n, at index at(n, m) */
  readonly a: Float64Array;
  readonly b: Float64Array;
  /** the sum's factors at index at(n, m): k3 every m, k1 and k2 for m > 0; k0 by n */
  readonly k0: Float64Array;
  readonly k1: Float64Array;
  readonly k2: Float64Array;
  readonly k3: Float64Array;
}
const TABLES = new WeakMap<GravityField, Tables>();

function tablesOf(fld: GravityField): Tables {
  const hit = TABLES.get(fld);
  if (hit) return hit;
  const top = fld.degree + 1, size = at(top + 1, 0);
  const f = new Float64Array(top + 1), a = new Float64Array(size), b = new Float64Array(size);
  const k0 = new Float64Array(top + 1), k1 = new Float64Array(size), k2 = new Float64Array(size), k3 = new Float64Array(size);
  for (let m = 0; m <= top; m++) {
    if (m > 0) f[m] = m === 1 ? Math.sqrt(3) : Math.sqrt((2 * m + 1) / (2 * m));
    for (let n = m + 1; n <= top; n++) {
      a[at(n, m)] = Math.sqrt(((2 * n - 1) * (2 * n + 1)) / ((n - m) * (n + m)));
      if (n - 2 >= m) b[at(n, m)] = Math.sqrt(((2 * n + 1) * (n + m - 1) * (n - m - 1)) / ((2 * n - 3) * (n + m) * (n - m)));
    }
  }
  for (let n = 2; n <= fld.degree; n++) {
    const g = (2 * n + 1) / (2 * n + 3);
    k0[n] = Math.sqrt((g * (n + 1) * (n + 2)) / 2);
    for (let m = 0; m <= n; m++) {
      k3[at(n, m)] = Math.sqrt(g * (n + m + 1) * (n - m + 1));
      if (m > 0) {
        k1[at(n, m)] = Math.sqrt(g * (n + m + 1) * (n + m + 2));
        k2[at(n, m)] = Math.sqrt((m === 1 ? 2 : 1) * g * (n - m + 2) * (n - m + 1));
      }
    }
  }
  const t = { f, a, b, k0, k1, k2, k3 };
  TABLES.set(fld, t);
  return t;
}

/** The recursion's two work arrays, kept and grown to the largest degree asked; each call writes what it reads. */
let workV = new Float64Array(0), workW = new Float64Array(0);

/**
 * Normalized V̄(n,m) and W̄(n,m) for 0 ≤ m ≤ mMax, m ≤ n ≤ nMax, from V̄(0,0) = R/r:
 * sectoral V̄(m,m) = f_m·(x̃·V̄ − ỹ·W̄)(m−1,m−1), f_1 = √3, f_m = √((2m+1)/2m);
 * then V̄(n,m) = α·z̃·V̄(n−1,m) − β·(R/r)²·V̄(n−2,m), with x̃ = xR/r² and so on.
 * Into the kept work arrays `workV` and `workW`; the next call overwrites them. The indices at(n, m) are stepped as
 * integers along each column (at(n + 1, m) = at(n, m) + n + 1; W-L, Task 3, "Then", item 2): the same elements, the
 * same operations.
 */
function cunningham(T: Tables, R: number, rx: number, ry: number, rz: number, nMax: number, mMax: number): void {
  const size = at(nMax + 1, 0);
  if (workV.length < size) { workV = new Float64Array(size); workW = new Float64Array(size); }
  const v = workV, w = workW, ta = T.a, tb = T.b, tf = T.f;
  const r2 = rx * rx + ry * ry + rz * rz;
  const rho = R / r2;
  const X = rx * rho, Y = ry * rho, Z = rz * rho, Q = R * rho;
  v[0] = R / Math.sqrt(r2);
  w[0] = 0;
  for (let m = 0; m <= mMax; m++) {
    const kmm = at(m, m);
    if (m > 0) {
      const p = kmm - m - 1; // at(m - 1, m - 1)
      const fm = tf[m];
      v[kmm] = fm * (X * v[p] - Y * w[p]);
      w[kmm] = fm * (X * w[p] + Y * v[p]);
    }
    // k = at(n, m), p = at(n - 1, m), q = at(n - 2, m), from n = m + 1
    let q = -1, p = kmm, k = kmm + m + 1;
    for (let n = m + 1; n <= nMax; n++) {
      const a = ta[k];
      v[k] = a * Z * v[p];
      w[k] = a * Z * w[p];
      if (n - 2 >= m) {
        const b = tb[k];
        v[k] -= b * Q * v[q];
        w[k] -= b * Q * w[q];
      }
      q = p; p = k; k += n + 1;
    }
  }
}

/**
 * m/s², in the Earth-fixed frame r is given in. `degree` defaults to the field's and `order` to `degree`;
 * the sum runs over n from 2 to `degree` and m to min(n, `order`), on top of the central term. A degree or
 * order the field does not hold, a non-finite input or r = 0 gives NaN in every number.
 * The square roots and quotients come from the field's tables and the recursion runs in kept arrays (W-L,
 * Task 2, item 2): the same operations on the same doubles as forming them in place, so the same result.
 */
export function fieldAcceleration(f: GravityField, r: V3, degree?: number, order?: number): V3 {
  // the checks of `nonFinite` and `cut`, written out (W-L, Task 3, "Then", item 2: no array per call)
  const rx = r.x, ry = r.y, rz = r.z;
  if (((0 + rx * 0) + ry * 0) + rz * 0 !== 0) return NAN3();
  const N = degree ?? f.degree;
  const M = order ?? N;
  const r2 = rx * rx + ry * ry + rz * rz;
  if (!Number.isInteger(N) || !Number.isInteger(M) || N < 0 || N > f.degree || M < 0 || M > N || r2 === 0) return NAN3();
  const R = f.radius;
  const T = tablesOf(f);
  cunningham(T, R, rx, ry, rz, N + 1, Math.min(M + 1, N + 1));
  const v = workV, w = workW;
  const fc = f.c, fs = f.s, t0 = T.k0, t1 = T.k1, t2 = T.k2, t3 = T.k3;
  let ax = 0, ay = 0, az = 0;
  for (let n = N; n >= 2; n--) {
    // i = at(n, m), j = at(n + 1, m)
    const row = at(n, 0), row1 = row + n + 1;
    for (let m = Math.min(n, M); m >= 0; m--) {
      const i = row + m, j = row1 + m;
      const c = fc[i], s = fs[i];
      const k3 = t3[i];
      const v3 = v[j], w3 = w[j];
      az += k3 * (-c * v3 - s * w3);
      if (m === 0) {
        const k0 = t0[n];
        ax -= k0 * c * v[row1 + 1];
        ay -= k0 * c * w[row1 + 1];
      } else {
        const k1 = t1[i];
        const k2 = t2[i];
        const v1 = v[j + 1], w1 = w[j + 1];
        const v2 = v[j - 1], w2 = w[j - 1];
        ax += 0.5 * (k1 * (-c * v1 - s * w1) + k2 * (c * v2 + s * w2));
        ay += 0.5 * (k1 * (-c * w1 + s * v1) + k2 * (-c * w2 + s * v2));
      }
    }
  }
  const d = Math.sqrt(r2);
  const k = -f.gm / (r2 * d), h = f.gm / (R * R);
  return { x: k * rx + h * ax, y: k * ry + h * ay, z: k * rz + h * az };
}

/** m²/s², positive: GM/r·(1 + …). The acceleration is its gradient. Degree, order and NaN as above. */
export function fieldPotential(f: GravityField, r: V3, degree?: number, order?: number): number {
  if (nonFinite(r.x, r.y, r.z)) return NaN;
  const nm = cut(f, degree, order);
  const r2 = r.x * r.x + r.y * r.y + r.z * r.z;
  if (nm === null || r2 === 0) return NaN;
  const [N, M] = nm;
  cunningham(tablesOf(f), f.radius, r.x, r.y, r.z, N, M);
  const v = workV, w = workW;
  let u = 0;
  for (let n = N; n >= 2; n--)
    for (let m = Math.min(n, M); m >= 0; m--) u += f.c[at(n, m)] * v[at(n, m)] + f.s[at(n, m)] * w[at(n, m)];
  return f.gm / Math.sqrt(r2) + (f.gm / f.radius) * u;
}

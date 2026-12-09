// The second derivatives of a spherical-harmonic field (the gravity-gradient tensor), for the prototype only.
// Unnormalized Cunningham functions V(n,m), W(n,m) (Montenbruck and Gill, Satellite Orbits, 3.2.4-3.2.5); a
// derivative of V(n,m) or W(n,m) is a combination of functions of degree n + 1, so the potential's coefficient
// table is pushed through the derivative operator twice and summed against V, W to degree N + 2.
const key = (n, m) => (n * (n + 1)) / 2 + m;
function fact(n) { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; }
/** tables {cv, cw} of degree N as flat arrays on key(n, m): the potential is (GM/R) Σ cv·V + cw·W */
function unnormalized(field, N, M) {
  const cv = new Float64Array(key(N + 1, 0)), cw = new Float64Array(key(N + 1, 0));
  cv[0] = 1;
  for (let n = 2; n <= N; n++) for (let m = 0; m <= Math.min(n, M); m++) {
    const k = Math.sqrt((m === 0 ? 1 : 2) * (2 * n + 1) * fact(n - m) / fact(n + m));
    cv[key(n, m)] = field.c[key(n, m)] * k; cw[key(n, m)] = field.s[key(n, m)] * k;
  }
  return { cv, cw, N };
}
/** d/dx, d/dy or d/dz of a table of degree N: a table of degree N + 1 (the factor 1/R is applied at the end) */
function derive({ cv, cw, N }, axis) {
  const ov = new Float64Array(key(N + 2, 0)), ow = new Float64Array(key(N + 2, 0));
  for (let n = 0; n <= N; n++) for (let m = 0; m <= n; m++) {
    const a = cv[key(n, m)], b = cw[key(n, m)];
    if (a === 0 && b === 0) continue;
    const up = key(n + 1, m + 1), f = (n - m + 2) * (n - m + 1);
    if (axis === 2) { ov[key(n + 1, m)] -= (n - m + 1) * a; ow[key(n + 1, m)] -= (n - m + 1) * b; continue; }
    if (m === 0) {
      // V(n,0): dV/dx = -V(n+1,1), dV/dy = -W(n+1,1); W(n,0) = 0
      if (axis === 0) ov[up] -= a; else ow[up] -= a;
      continue;
    }
    const dn = key(n + 1, m - 1);
    if (axis === 0) {
      ov[up] -= 0.5 * a; ov[dn] += 0.5 * f * a;      // dV/dx
      ow[up] -= 0.5 * b; ow[dn] += 0.5 * f * b;      // dW/dx
    } else {
      ow[up] -= 0.5 * a; ow[dn] -= 0.5 * f * a;      // dV/dy
      ov[up] += 0.5 * b; ov[dn] += 0.5 * f * b;      // dW/dy
    }
  }
  return { cv: ov, cw: ow, N: N + 1 };
}
function vw(R, r, nMax) {
  const r2 = r.x * r.x + r.y * r.y + r.z * r.z, rho = R / r2;
  const X = r.x * rho, Y = r.y * rho, Z = r.z * rho, Q = R * rho;
  const v = new Float64Array(key(nMax + 1, 0)), w = new Float64Array(key(nMax + 1, 0));
  v[0] = R / Math.sqrt(r2);
  for (let m = 0; m <= nMax; m++) {
    if (m > 0) {
      const k = key(m, m), p = key(m - 1, m - 1);
      v[k] = (2 * m - 1) * (X * v[p] - Y * w[p]); w[k] = (2 * m - 1) * (X * w[p] + Y * v[p]);
    }
    for (let n = m + 1; n <= nMax; n++) {
      const k = key(n, m), p = key(n - 1, m);
      v[k] = ((2 * n - 1) / (n - m)) * Z * v[p]; w[k] = ((2 * n - 1) / (n - m)) * Z * w[p];
      if (n - 2 >= m) { const q = key(n - 2, m); v[k] -= ((n + m - 1) / (n - m)) * Q * v[q]; w[k] -= ((n + m - 1) / (n - m)) * Q * w[q]; }
    }
  }
  return { v, w };
}
/** (r) => [gxx, gxy, gxz, gyy, gyz, gzz] of the field to degree N and order M (central term included), 1/s² */
export function fieldGradient(field, N, M) {
  const base = unnormalized(field, N, M);
  const first = [0, 1, 2].map((a) => derive(base, a));
  const pairs = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]];
  const second = pairs.map(([a, b]) => derive(first[a], b));
  const scale = field.gm / (field.radius ** 3);
  return (r) => {
    const { v, w } = vw(field.radius, r, N + 2);
    return second.map(({ cv, cw }) => { let s = 0; for (let i = 0; i < cv.length; i++) s += cv[i] * v[i] + cw[i] * w[i]; return s * scale; });
  };
}
/** the acceleration from the same tables, to check the operator against the base's own routine */
export function fieldAccelerationFromTables(field, N, M) {
  const base = unnormalized(field, N, M);
  const first = [0, 1, 2].map((a) => derive(base, a));
  const scale = field.gm / (field.radius ** 2);
  return (r) => {
    const { v, w } = vw(field.radius, r, N + 1);
    return first.map(({ cv, cw }) => { let s = 0; for (let i = 0; i < cv.length; i++) s += cv[i] * v[i] + cw[i] * w[i]; return s * scale; });
  };
}

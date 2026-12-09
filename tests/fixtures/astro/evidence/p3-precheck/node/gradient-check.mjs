// The gradient tables against the base's own acceleration: (1) the first derivative from the same tables equals
// fieldAcceleration; (2) the second derivative equals central differences of fieldAcceleration; (3) its trace is 0.
import { EGM2008_20, fieldAcceleration } from './lib.mjs';
import { fieldGradient, fieldAccelerationFromTables } from './gradient.mjs';
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (const [N, M] of [[0, 0], [2, 0], [20, 20], [8, 5]]) {
  const g = fieldGradient(EGM2008_20, N, M), acc = fieldAccelerationFromTables(EGM2008_20, N, M);
  let e1 = 0, e2 = 0, e3 = 0;
  for (let i = 0; i < 300; i++) {
    const lat = Math.asin(2 * rnd() - 1), lon = 2 * Math.PI * rnd(), d = 6378136.3 + 200e3 + 36e6 * rnd() ** 2;
    const r = { x: d * Math.cos(lat) * Math.cos(lon), y: d * Math.cos(lat) * Math.sin(lon), z: d * Math.sin(lat) };
    const a0 = N === 0 ? (() => { const k = -EGM2008_20.gm / d ** 3; return { x: k * r.x, y: k * r.y, z: k * r.z }; })() : fieldAcceleration(EGM2008_20, r, N, M);
    const a1 = acc(r), an = Math.hypot(a0.x, a0.y, a0.z);
    e1 = Math.max(e1, Math.hypot(a1[0] - a0.x, a1[1] - a0.y, a1[2] - a0.z) / an);
    const G = g(r), full = [[G[0], G[1], G[2]], [G[1], G[3], G[4]], [G[2], G[4], G[5]]];
    const gn = Math.max(...G.map(Math.abs));
    e3 = Math.max(e3, Math.abs(G[0] + G[3] + G[5]) / gn);
    if (N > 0) {
      const h = d * 1e-5;
      ['x', 'y', 'z'].forEach((ax, j) => {
        const p = { ...r }, q = { ...r }; p[ax] += h; q[ax] -= h;
        const ap = fieldAcceleration(EGM2008_20, p, N, M), aq = fieldAcceleration(EGM2008_20, q, N, M);
        const col = [(ap.x - aq.x) / (2 * h), (ap.y - aq.y) / (2 * h), (ap.z - aq.z) / (2 * h)];
        for (let k = 0; k < 3; k++) e2 = Math.max(e2, Math.abs(col[k] - full[k][j]) / gn);
      });
    }
  }
  console.log(`degree ${N} order ${M}: acceleration from the tables against the base's ${e1.toExponential(1)}; gradient against differences of the base's acceleration ${e2.toExponential(1)}; trace ${e3.toExponential(1)}`);
}

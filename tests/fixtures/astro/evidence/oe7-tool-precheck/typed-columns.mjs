// The typed first covariance as §9 of the brief defines it: the six columns, in plain doubles (the pre-check's coding).
// oblate: true puts J2 into the acceleration the columns use (for an arc flown with J2 or more); false leaves it out.
export const GM = 3.986004415e14; const J2 = Math.sqrt(5) * 0.484165143790815e-3, RE = 6378136.3;   // the app's EGM2008 table: minus root 5 times its normalized degree-2 zonal
export function typedColumns(radial, along, cross, growthPerDay, at, oblate) {
  const { r, v } = at;
  const R = Math.hypot(r.x, r.y, r.z), V = Math.hypot(v.x, v.y, v.z);
  const a = 1 / (2 / R - V * V / GM), n = Math.sqrt(GM / a ** 3);
  const k = oblate ? 1.5 * J2 * GM * RE * RE / R ** 5 : 0, z2 = 5 * r.z * r.z / (R * R);
  const g = [-GM * r.x / R ** 3 - k * r.x * (1 - z2), -GM * r.y / R ** 3 - k * r.y * (1 - z2), -GM * r.z / R ** 3 - k * r.z * (3 - z2)];
  const er = [r.x / R, r.y / R, r.z / R];
  const h = [r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x], H = Math.hypot(h[0], h[1], h[2]);
  const ew = h.map(x => x / H);
  const es = [ew[1] * er[2] - ew[2] * er[1], ew[2] * er[0] - ew[0] * er[2], ew[0] * er[1] - ew[1] * er[0]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const vel = [v.x, v.y, v.z], vr = dot(vel, er), vs = dot(vel, es);
  const gr = dot(g, er), gs = dot(g, es), gw = dot(g, ew);
  const second = Math.min(radial, along / 2), phase = Math.sqrt(Math.max(0, along * along - 4 * second * second));
  const speed = growthPerDay * n * a / (259200 * V);                  // the change of speed whose drift is the growth typed, at the mean speed n a
  const up = [1, 0, 0, 0, gr / vs, 0];
  const flight = [vr, vs, 0, gr, gs, gw].map(x => x / vs);
  const forward = flight.map((x, i) => x - vr / vs * up[i]);
  const columns = [
    up.map(x => radial * x),
    forward.map((x, i) => 2 * second * x + (i === 3 ? n * second * vs / V : i === 4 ? -n * second * vr / V : 0)),
    forward.map(x => phase * x),
    [0, 0, cross, 0, gw * cross / vs, 0],
    [0, 0, 0, speed * vr / V, speed * vs / V, 0],
    [0, 0, 0, 0, 0, n * cross],
  ];
  const m = [0, 1, 2, 3, 4, 5].map(i => columns.map(column => column[i]));
  const p = new Array(36);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) p[6 * i + j] = m[i].reduce((sum, x, c) => sum + x * m[j][c], 0);
  return p;
}

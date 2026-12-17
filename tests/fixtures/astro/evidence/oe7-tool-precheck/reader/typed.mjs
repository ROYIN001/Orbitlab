// typedFirst, coded from section 9 of S20-3B-OE7.md alone (fresh reader). Plain JavaScript.
// GUESSES are marked G1.. in comments.

const nan36 = () => new Array(36).fill(NaN);
const fin = Number.isFinite;

export function typedFirst(sigmas, growthPerDay, at, field) {
  // refusals
  if (sigmas.length !== 3) return nan36();
  for (let i = 0; i < 3; i++) if (!fin(sigmas[i]) || sigmas[i] < 0) return nan36();
  if (!fin(growthPerDay) || growthPerDay < 0) return nan36();
  const { r, v } = at;
  const st = [r.x, r.y, r.z, v.x, v.y, v.z];
  if (!st.every(fin)) return nan36();
  const { gm, j2, radius } = field;
  if (!fin(gm) || !(gm > 0)) return nan36();
  if (!fin(j2) || !fin(radius)) return nan36();

  // G1: plain sqrt of sum of squares (not Math.hypot); the text does not say.
  const R = Math.sqrt(r.x * r.x + r.y * r.y + r.z * r.z);
  const V = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  const hx = r.y * v.z - r.z * v.y, hy = r.z * v.x - r.x * v.z, hz = r.x * v.y - r.y * v.x;
  const H = Math.sqrt(hx * hx + hy * hy + hz * hz);
  // G2: "r x v = 0" taken as: |r x v| is exactly 0 in doubles (also not finite -> refuse).
  if (!(H > 0) || !fin(H)) return nan36();
  const rh = [r.x / R, r.y / R, r.z / R];
  const wh = [hx / H, hy / H, hz / H];
  const sh = [wh[1] * rh[2] - wh[2] * rh[1], wh[2] * rh[0] - wh[0] * rh[2], wh[0] * rh[1] - wh[1] * rh[0]];
  const vr = v.x * rh[0] + v.y * rh[1] + v.z * rh[2];
  const vs = v.x * sh[0] + v.y * sh[1] + v.z * sh[2];
  const a = 1 / (2 / R - V * V / gm);
  if (!fin(a) || !(a > 0)) return nan36();
  const n = Math.sqrt(gm / (a * a * a));

  // g: central term and J2
  const k = 1.5 * j2 * gm * radius * radius / (R * R * R * R * R);
  const zeta = 5 * r.z * r.z / (R * R);
  const c0 = -gm / (R * R * R);
  const g = [c0 * r.x - k * r.x * (1 - zeta), c0 * r.y - k * r.y * (1 - zeta), c0 * r.z - k * r.z * (3 - zeta)];
  const gr = g[0] * rh[0] + g[1] * rh[1] + g[2] * rh[2];
  const gs = g[0] * sh[0] + g[1] * sh[1] + g[2] * sh[2];
  const gw = g[0] * wh[0] + g[1] * wh[1] + g[2] * wh[2];

  const up = [1, 0, 0, 0, gr / vs, 0];
  const forward = [0, 1, 0, gr / vs, gs / vs - vr * gr / (vs * vs), gw / vs];
  const [sR, sS, sW] = sigmas, G = growthPerDay;
  const e = Math.min(sR, sS / 2);
  const p = Math.sqrt(Math.max(0, sS * sS - 4 * e * e));
  const u = G * n * a / (259200 * V);
  const cols = [
    up.map((x) => sR * x),
    forward.map((x, i) => 2 * e * x + n * e * [0, 0, 0, vs / V, -vr / V, 0][i]),
    forward.map((x) => p * x),
    [0, 0, sW, 0, sW * gw / vs, 0],
    [0, 0, 0, u * vr / V, u * vs / V, 0],
    [0, 0, 0, 0, 0, n * sW],
  ];
  const out = new Array(36);
  for (let i = 0; i < 6; i++) {
    for (let j = i; j < 6; j++) {
      let sum = 0;
      for (let c = 0; c < 6; c++) sum += cols[c][i] * cols[c][j];
      out[6 * i + j] = sum;
      out[6 * j + i] = sum;
    }
  }
  if (!out.every(fin)) return nan36();
  return out;
}

export function uOf(growthPerDay, at, gm) {
  const { r, v } = at;
  const R = Math.sqrt(r.x * r.x + r.y * r.y + r.z * r.z), V = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  const a = 1 / (2 / R - V * V / gm), n = Math.sqrt(gm / (a * a * a));
  return growthPerDay * n * a / (259200 * V);
}

/**
 * The first covariance that typed figures stand for (OE-7 Task 4; docs/development/plan/S20-3B-OE7.md, section 9).
 * Plain arithmetic on one state, [position, velocity] in metres and m/s. It flies nothing. A person types three
 * position sigmas and how fast the along-track one grows; a covariance that is carried needs a velocity block too,
 * and that block decides how the cloud grows. This completes the typed figures to the covariance of a cloud of
 * objects that share the orbit's period, except for one part of it, which is the typed growth. Nothing here knows
 * about a page, an element set or a history.
 *
 * - The axes are those of `at`, held, as src/astro/tools/covariance.ts has them: r^ = r / |r|, w^ = (r x v) / |r x v|,
 *   s^ = w^ x r^. The covariance is 36 numbers, row-major, rows and columns in the order position r, s, w, then
 *   velocity r, s, w; m^2, m^2/s, m^2/s^2. It is what `carryCovariance` takes with `from` given.
 * - It is the sum of c c^T over six columns c. With R = |r|, V = |v|, v_r = v . r^, v_s = v . s^,
 *   a = 1 / (2 / R - V^2 / gm), n = sqrt(gm / a^3), and g the acceleration of the central term and J2 at r,
 *     g = -gm r / R^3 - k (x (1 - zeta), y (1 - zeta), z (3 - zeta)), k = (3/2) j2 gm radius^2 / R^5,
 *     zeta = 5 z^2 / R^2,
 *   with components g_r, g_s, g_w on the axes, two shapes come first:
 *     up      = (1, 0, 0, 0, g_r / v_s, 0): one metre outward, with the change of speed that keeps the energy;
 *     forward = (0, 1, 0, g_r / v_s, g_s / v_s - v_r g_r / v_s^2, g_w / v_s): one metre along s^. It is the same
 *               flight a little later, (v_r, v_s, 0, g_r, g_s, g_w) / v_s, less v_r / v_s times `up`, which takes
 *               out its radial part.
 *   With S_R, S_S, S_W the typed sigmas, G the typed growth, e = min(S_R, S_S / 2) and
 *   p = sqrt(max(0, S_S^2 - 4 e^2)), the columns are
 *     1  S_R up                                             the radial sigma: an error of the eccentricity
 *     2  2 e forward + n e (0, 0, 0, v_s / V, -v_r / V, 0)  its second part, a quarter of a revolution on: twice
 *                                                           its length along the track, as far as S_S has room
 *     3  p forward                                          what is left of S_S: the same flight earlier or later
 *     4  S_W (0, 0, 1, 0, g_w / v_s, 0)                     the cross-track sigma, as a position
 *     5  u (0, 0, 0, v_r / V, v_s / V, 0)                   the growth: an error of the semi-major axis, as a
 *        u = G n a / (259,200 V)                            change of speed along the velocity
 *     6  (0, 0, 0, 0, 0, n S_W)                             the cross-track sigma a quarter of a revolution on
 * - The position block is the typed figures: the three sigmas on its diagonal and zeros off it, on any orbit.
 * - Every column but the fifth keeps the energy (v . dv = g . dr). Flown in the field g belongs to, such a cloud has
 *   one period and does not spread along the track; in the central field alone that is exact for the linear flight,
 *   and columns 1 to 4 and 6 are where they began after whole revolutions.
 * - The fifth column is the growth. A change of speed d along the velocity changes the semi-major axis by
 *   2 a^2 V d / gm and with it the mean motion: after t seconds the member is 3 n a^2 V d t / gm further along the
 *   track, as a length at the mean speed n a, and u is the d for which that length is G after a day. In the central
 *   field, after whole revolutions lasting t seconds and with D = G t / 86,400, the sigmas are
 *   sqrt(S_R^2 + (D v_r / (n a))^2) radial, sqrt(S_S^2 + (D v_s / (n a))^2) along the track and S_W across it, with
 *   the start's v_r and v_s. Between whole revolutions the growth swings, and so does a radial sigma that has less
 *   than half the along-track sigma's room.
 * - `field.j2` is the field's J2 when the arc is flown with degree 2 or more and 0 when it is flown in the central
 *   field alone. The third column of a long cloud is the acceleration times a time, and an acceleration without J2
 *   is off by a thousandth: on an arc flown with J2 that cloud then grows by itself, and the other way about. The
 *   terms above J2, the Sun, the Moon, drag and radiation are not in g. With J2 a cross-track sigma still brings an
 *   along-track growth of its own (an error of the inclination changes the time of a revolution in an oblate
 *   field): that is the cloud's motion and the columns do not take it out.
 * - What doubles hold. The columns are exact to rounding and a covariance is their squares, so sigmas that span a
 *   factor f leave about f^2 x 1e-16 of the largest in the smallest. Nothing here refuses a long thin cloud.
 * - The NaN result, 36 NaN, is what a refused input gives (see `typedFirst`) and what a result that is not finite
 *   gives. Nothing throws, nothing is kept between calls, an input is never changed, and each call returns a fresh
 *   array.
 */
import type { State } from '../base/frames';

export interface TypedField {
  /** GM of the field the arc is flown in, m³/s². */
  gm: number;
  /** J2 of that field (minus √5 times its normalized C̄₂,₀), or 0 when the arc is flown in the central field alone. */
  j2: number;
  /** The field's reference radius, m. */
  radius: number;
}

/** The seconds of three days: the 3 of the drift a changed axis makes, times the seconds of the day G is given for. */
const THREE_DAYS = 259200;

const nans = (): number[] => new Array<number>(36).fill(NaN);
/** A typed figure that is taken: finite and not under 0 (-0 is 0). */
const typed = (x: number): boolean => Number.isFinite(x) && !(x < 0);

/**
 * The covariance that three typed position sigmas and a typed growth stand for, at `at`: 36 numbers, row-major,
 * in the radial, along-track and cross-track axes of `at`, axes held (as `covariance.ts`): position r, s, w in m,
 * then velocity r, s, w in m/s.
 *
 * sigmas: radial, along-track, cross-track, m; each finite and not negative.
 * growthPerDay: how fast the along-track sigma grows once it is long, m a day, at the orbit's mean speed; finite
 * and not negative.
 * at: the state, in a frame whose z axis is the Earth's pole when `field.j2` is not 0.
 *
 * Refused, with 36 NaN: a sigma or the growth that is not finite or is under 0; `sigmas` not of length 3; a state
 * with a number that is not finite; r x v = 0 in doubles, or v_s = 0; an orbit that is not bound (a not finite or not
 * positive); `gm` not finite or not positive; `j2` or `radius` not finite (any finite value of either is taken, of
 * either sign). And after the arithmetic: a result with a number that is not finite. Zeros are taken: three sigmas of
 * 0 and a growth of 0 give 36 zeros.
 *
 * One triangle of the sum is formed and copied to the other, so the array is symmetric bit for bit. The position
 * block has no cancellation: its off-diagonal entries are sums of products with an exact zero.
 */
export function typedFirst(sigmas: readonly number[], growthPerDay: number, at: State, field: TypedField): number[] {
  if (sigmas.length !== 3 || !sigmas.every(typed) || !typed(growthPerDay)) return nans();
  const { gm, j2, radius } = field;
  if (!Number.isFinite(gm) || !(gm > 0) || !Number.isFinite(j2) || !Number.isFinite(radius)) return nans();
  const { r, v } = at;
  if (![r.x, r.y, r.z, v.x, v.y, v.z].every(Number.isFinite)) return nans();

  const R = Math.hypot(r.x, r.y, r.z), V = Math.hypot(v.x, v.y, v.z);
  const h = [r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x];
  if (h[0] === 0 && h[1] === 0 && h[2] === 0) return nans();
  const H = Math.hypot(h[0], h[1], h[2]);
  const er = [r.x / R, r.y / R, r.z / R], ew = [h[0] / H, h[1] / H, h[2] / H];
  const es = [ew[1] * er[2] - ew[2] * er[1], ew[2] * er[0] - ew[0] * er[2], ew[0] * er[1] - ew[1] * er[0]];
  const on = (p: readonly number[], axis: readonly number[]): number => p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2];
  const velocity = [v.x, v.y, v.z];
  const vr = on(velocity, er), vs = on(velocity, es);
  const a = 1 / (2 / R - V * V / gm);
  if (vs === 0 || !Number.isFinite(a) || !(a > 0)) return nans();
  const n = Math.sqrt(gm / a ** 3);

  // The central term and J2 at r. With a j2 of 0 the second term is 0 for any finite radius: the product is formed
  // from j2 on, so nothing overflows before the zero is met.
  const central = -gm / R ** 3, k = 1.5 * j2 * gm * radius * radius / R ** 5, zeta = 5 * r.z * r.z / (R * R);
  const g = [central * r.x - k * r.x * (1 - zeta), central * r.y - k * r.y * (1 - zeta), central * r.z - k * r.z * (3 - zeta)];
  const gr = on(g, er), gs = on(g, es), gw = on(g, ew);

  const up = [1, 0, 0, 0, gr / vs, 0];
  const forward = [0, 1, 0, gr / vs, gs / vs - vr * gr / (vs * vs), gw / vs];
  const [radial, along, cross] = sigmas;
  const e = Math.min(radial, along / 2), p = Math.sqrt(Math.max(0, along * along - 4 * e * e));
  const turn = [0, 0, 0, vs / V, -vr / V, 0];
  const u = growthPerDay * n * a / (THREE_DAYS * V);
  const columns = [
    up.map((x) => radial * x),
    forward.map((x, i) => 2 * e * x + n * e * turn[i]),
    forward.map((x) => p * x),
    [0, 0, cross, 0, cross * (gw / vs), 0],
    [0, 0, 0, u * (vr / V), u * (vs / V), 0],
    [0, 0, 0, 0, 0, n * cross],
  ];

  const covariance = new Array<number>(36);
  for (let i = 0; i < 6; i++) {
    for (let j = i; j < 6; j++) {
      let sum = 0;
      for (const c of columns) sum += c[i] * c[j];
      covariance[6 * i + j] = sum;
      covariance[6 * j + i] = sum;
    }
  }
  return covariance.every(Number.isFinite) ? covariance : nans();
}

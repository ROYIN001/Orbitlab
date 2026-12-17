/**
 * The scatter of states carried to one instant about the state they are compared with, as a first covariance (OE-7
 * Task 3; docs/development/plan/S20-3B-OE7.md, section 8). Plain arithmetic on states, [position, velocity] in metres
 * and m/s, in any one frame. It carries nothing: the caller brings every state to the same instant, by whatever
 * propagator it has. Nothing here knows about an element set, a page or a file, removes a state because it stands
 * apart, fits a growth against age, or weights a state by its age.
 *
 * - The axes are `rswBasis` of `newest`, held, as src/astro/tools/covariance.ts has them: with A the matrix whose
 *   rows are r^, s^, w^, the difference of a carried state [x, v] from `newest` [x0, v0] is [A (x - x0), A (v - v0)].
 *   A covariance in these axes is what `carryCovariance` takes with `from` given. The axes turn with the frame, so
 *   the same states in another inertial frame give the same figures to rounding.
 * - The two matrices answer different questions and both are returned. `covariance`, about the mean, is the carried
 *   states' scatter about each other: an error of `newest` itself moves every difference alike and leaves it
 *   unchanged. `aboutZero` adds that common part, mean mean^T, so it is the scatter about `newest`.
 * - The order of the arithmetic is on purpose. A difference is taken in the frame first, where it is exact in doubles
 *   for states a few kilometres apart in several thousand, and only then turned into the axes. The mean is the mean
 *   of the differences, and the covariance is the sum of (d - mean)(d - mean)^T. Turning the states before
 *   subtracting them, or taking the mean of the states first, loses the digits the subtraction would have kept. The
 *   sum of d d^T less n mean mean^T loses three more digits for each factor of thirty by which `newest` stands
 *   further from the carried states than they stand from each other.
 * - Straight axes and a long history. A state far along a curved track has a radial part the axes did not ask for,
 *   so a long along-track scatter moves the mean inward and adds to the radial sigma (about 10 m at an along-track
 *   sigma of 10 km on a low orbit, 1 km at 100 km). Nothing here corrects it. `size` is returned so that a caller
 *   can tell, and `curveOf` of the covariance gives the same term from the other side.
 * - Fewer than seven states give a covariance that is not of full rank. It is still a covariance and
 *   `carryCovariance` takes it. One state has no scatter about its mean: `covariance` and `sigmas` are NaN in every
 *   number, while `mean` is its difference and `aboutZero` is d d^T.
 * - The NaN result has `count` as given, `count` differences of six NaN, and NaN in every other number. It is what a
 *   refused input gives (see `scatterOf`), what a result that is not finite gives, and, with a `count` of 0, what no
 *   carried state gives. Nothing throws, nothing is kept between calls, an input is never changed, and each call
 *   returns fresh arrays.
 */
import { type State, rswBasis } from '../base/frames';

export interface Scatter {
  /** How many carried states were given. */
  count: number;
  /** Each carried state less the newest, in the newest state's axes, axes held: `count` arrays of six, position r, s, w in m, then velocity r, s, w in m/s; in the order given. */
  differences: number[][];
  /** The mean of the differences: six numbers. */
  mean: number[];
  /** The covariance of the differences about their mean, over `count` − 1: 36 numbers, row-major, symmetric; m², m²/s, m²/s². */
  covariance: number[];
  /** The square roots of its diagonal. */
  sigmas: number[];
  /** The second moment of the differences about zero, over `count`: 36 numbers, row-major, symmetric. */
  aboutZero: number[];
  /** The square roots of its diagonal. */
  zeroSigmas: number[];
  /** The longest position difference over the newest state's radius. */
  size: number;
}

const nans = (count: number): number[] => new Array<number>(count).fill(NaN);
const six = (s: State): number[] => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const roots = (m: readonly number[]): number[] => [0, 1, 2, 3, 4, 5].map((i) => Math.sqrt(m[7 * i]));

function scatterNaN(count: number): Scatter {
  return {
    count, differences: Array.from({ length: count }, () => nans(6)),
    mean: nans(6), covariance: nans(36), sigmas: nans(6), aboutZero: nans(36), zeroSigmas: nans(6), size: NaN,
  };
}

/**
 * The sum of d d^T over the rows, divided by `over`: one triangle summed and copied to the other, so that the matrix
 * is symmetric bit for bit. A diagonal entry is a sum of squares and is never below zero.
 */
function moment(rows: readonly number[][], over: number): number[] {
  const m = new Array<number>(36);
  for (let i = 0; i < 6; i++) {
    for (let j = i; j < 6; j++) {
      let sum = 0;
      for (const d of rows) sum += d[i] * d[j];
      m[6 * i + j] = sum / over;
      m[6 * j + i] = m[6 * i + j];
    }
  }
  return m;
}

/**
 * The scatter of states carried to one instant about the state they are compared with. Any frame, the same for all.
 *
 * With d_k the differences and n their count: `mean` = sum of d_k / n, `covariance` = sum of
 * (d_k - mean)(d_k - mean)^T / (n - 1), `aboutZero` = sum of d_k d_k^T / n, and `size` = the largest |A (x_k - x0)|
 * over |x0|.
 *
 * Refused, with the NaN result: a non-finite number in `newest` or in any carried state; `newest` without axes
 * (r = 0, r x v exactly 0, or magnitudes at which r x v is not finite). And after the arithmetic: any number of the
 * result not finite, which finite inputs can reach by overflow. With one carried state the covariance and its sigmas
 * are NaN by their meaning and are not what that last rule looks at.
 *
 * Only what is not finite is refused. States near either end of the range of a double are outside what this is for
 * and get finite figures that mean nothing: squares that underflow give sigmas of 0, and a radius near 1e308 gives
 * axes of zeros.
 */
export function scatterOf(carried: readonly State[], newest: State): Scatter {
  const count = carried.length;
  const states = carried.map(six), x0 = six(newest);
  // `rswBasis` gives NaN in every number for a non-finite number in `newest`, as it does for a state without axes.
  const { r, s, w } = rswBasis(newest);
  const a = [r.x, r.y, r.z, s.x, s.y, s.z, w.x, w.y, w.z];
  if (count === 0 || !a.every(Number.isFinite) || !states.every((x) => x.every(Number.isFinite))) return scatterNaN(count);

  const differences = states.map((x) => {
    const d = x.map((c, i) => c - x0[i]);
    return [0, 3].flatMap((h) => [0, 3, 6].map((i) => a[i] * d[h] + a[i + 1] * d[h + 1] + a[i + 2] * d[h + 2]));
  });
  const mean = [0, 1, 2, 3, 4, 5].map((i) => differences.reduce((sum, d) => sum + d[i], 0) / count);
  const aboutZero = moment(differences, count);
  const covariance = count > 1 ? moment(differences.map((d) => d.map((x, i) => x - mean[i])), count - 1) : nans(36);
  const longest = differences.reduce((most, d) => Math.max(most, Math.hypot(d[0], d[1], d[2])), 0);
  const size = longest / Math.hypot(x0[0], x0[1], x0[2]);

  // A difference or a mean that is not finite leaves `aboutZero` not finite, so neither is asked by itself. The same
  // holds for a carried number that is not finite: the check before the arithmetic says the text's rule in its words.
  if (![...aboutZero, ...(count > 1 ? covariance : []), size].every(Number.isFinite)) return scatterNaN(count);
  return { count, differences, mean, covariance, sigmas: roots(covariance), aboutZero, zeroSigmas: roots(aboutZero), size };
}

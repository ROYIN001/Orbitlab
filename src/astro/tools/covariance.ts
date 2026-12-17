/**
 * A covariance carried along an arc, and what the straight axes leave out (OE-7 Task 2, E-5;
 * docs/development/plan/S20-3B-OE7.md, section 7). Plain arithmetic on the 6 x 6 covariance of a state,
 * [position, velocity]: metres, m/s, so m^2, m^2/s and m^2/s^2. It flies nothing. The caller gives the transition
 * matrix (`transitionMatrices` gives one, and any other will do) and the states at both ends. Nothing here knows about
 * a page, a conjunction message or a history of element sets.
 *
 * - The axes of a state are `rswBasis` of it: r^ along the radius, w^ along r x v, s^ = w^ x r^. A is the 3 x 3 matrix
 *   whose rows are r^, s^, w^.
 * - The velocity rows are "axes held". A deviation [dx, dv] in the frame of the state has the components
 *   [A dx, A dv] in the axes: position and velocity are turned by the same matrix, as if the axes stood still at
 *   that instant, and nothing of the axes' own turning is taken out of the velocity. J(state) is that 6 x 6 matrix,
 *   two copies of A on the diagonal. This is how the reference tool reads the RTN of a conjunction message (Orekit
 *   13.1: `OrbitRelativeFrame.RTN` is `LOFType.QSW_INERTIAL`; the message standard, CCSDS 508.0-B-1, names the frame
 *   and does not say how the velocity rows are meant). It is not that tool's `LOFType.QSW`, which takes the turning
 *   out and gives other velocity sigmas by orders of magnitude. No second convention is offered here.
 * - A covariance is 36 numbers, row-major, rows and columns in the order position r, s, w, then velocity r, s, w.
 *   One that is taken has 36 finite numbers, is symmetric entry for entry (0 and -0 are equal) and has no diagonal
 *   entry below zero (-0 is not below zero). Neither function tests it for being positive semi-definite: that is the
 *   caller's to do or to say.
 * - `carryCovariance` forms Psi = J(to) Phi J(from)^T first and then Psi P0 Psi^T, in that order on purpose. A small
 *   sigma beside a large one (the cross-track or the radial beside the along-track) is what is left when much larger
 *   terms cancel, and forming Phi P0 Phi^T in the inertial frame first and turning the result loses a hundred to
 *   several thousand times more of it (8.8e-10 of a sigma against 1.4e-13 on a transfer orbit).
 * - `curveOf` gives the second-order figures of a cloud that is long along the track: the radial and cross-track
 *   sigmas with the curvature term added, and how far the mean sits toward the centre. It is two-body curvature
 *   whatever field the arc was flown in, and `gm` is the caller's. Held to samples flown in two-body motion at a
 *   `size` of 0.02, 0.05 and 0.1: there the radial and the cross-track sigma are within 3 % of the samples' (7 %
 *   near the apogee of a very eccentric orbit, a Molniya) and `inward` is within 6 %. Past 0.1 the figures drift and
 *   nothing holds them: at 0.2 the radial sigma was within 5 % on most orbits and 8 to 13 % off on the Molniya.
 * - What `curveOf` may be given. Its figures are for a covariance that flight has drawn out along the track from a
 *   first covariance that was small, with its position and velocity block as `carryCovariance` returns it: the terms
 *   c_i carry the relation flight makes between how far a sample leads and its velocity. Three things follow.
 *   (1) A covariance without that block (typed position sigmas alone, a message's position block with zeros beside
 *   it) gives `inward` with the other sign, -T^2 / 2R on a circle, and loses the cross-track term. (2) The sigmas
 *   hold from a quarter of a revolution on (within 1.4 % on near-circular orbits, 3.6 % at an eccentricity of 0.2),
 *   but `inward` only once the cloud is about a revolution old: it was 1.9 to 2.8 times the samples' at a quarter of
 *   a revolution, 11 to 30 % over at 0.6, and within 3.3 % from 1.3 on. (3) A first covariance that is long already
 *   (an along-track sigma of 0.05 of the radius with small rates) is outside both functions: such a cloud does not
 *   drift at first order, its growth is second order, and after three revolutions the samples' along-track sigma
 *   was 2.2 times `carryCovariance`'s and their radial sigma 14 times `curveOf`'s.
 * - What `curveOf` does not give. The along-track sigma it returns is there for completeness and is the linear one
 *   to a part in a thousand in the sample cases (4 in a thousand on the Molniya with a larger rate covariance);
 *   the samples' along-track sigma falls below it as the cloud grows (on near-circular orbits 0.99 of it at a
 *   `size` of 0.1, 0.98 at 0.2, 0.95 at 0.3). The mean's offset along the track is not given at all: it depends on
 *   the first covariance's own second-order terms, and was up to 6.5 % of the along-track sigma on the Molniya at
 *   a `size` of 0.1 and under 1 % on near-circular orbits.
 * - Each function has a NaN result, every number of it NaN, for an input it refuses (see each function) and for a
 *   result that is not finite. Nothing throws, nothing is kept between calls, an input is never changed, and each
 *   call returns fresh arrays.
 */
import { type State, rswBasis } from '../base/frames';

export interface Carried {
  /**
   * In the radial, along-track and cross-track axes of `to`, axes held: 36 numbers, row-major, rows and columns in
   * the order position r, s, w, then velocity r, s, w; m², m²/s, m²/s². Symmetric.
   */
  covariance: number[];
  /** The square roots of its diagonal: m, m, m, m/s, m/s, m/s. */
  sigmas: number[];
}
export interface Curved {
  /** The position sigmas with the second-order term added: radial, along-track, cross-track, m. */
  sigmas: number[];
  /** How far the mean of the cloud sits from the nominal position along the radius, m; positive toward the centre. */
  inward: number;
  /** The linear sigma along the velocity over the radius: the angle the cloud spans, rad. */
  size: number;
}

/** A negative number that rounding left where 0 is owed is no larger than this fraction of the largest beside it. */
const ROUNDING = 1e-12;

const nans = (count: number): number[] => new Array<number>(count).fill(NaN);
const carriedNaN = (): Carried => ({ covariance: nans(36), sigmas: nans(6) });
const curvedNaN = (): Curved => ({ sigmas: nans(3), inward: NaN, size: NaN });

/** A covariance the functions take: 36 finite numbers, symmetric (0 and -0 are equal), no diagonal entry below zero. */
function taken(c: readonly number[]): boolean {
  if (c.length !== 36) return false;
  for (let i = 0; i < 6; i++) {
    if (c[7 * i] < 0) return false;
    for (let j = 0; j < 6; j++) {
      if (!Number.isFinite(c[6 * i + j]) || c[6 * i + j] !== c[6 * j + i]) return false;
    }
  }
  return true;
}

/**
 * A for a state: the rows r^, s^, w^, nine numbers row-major. null where the state has no axes: `rswBasis` gives NaN
 * for a non-finite number in the state, for r = 0, and for r x v exactly 0 in doubles (which covers v = 0).
 */
function axesOf(state: State): number[] | null {
  const { r, s, w } = rswBasis(state);
  const a = [r.x, r.y, r.z, s.x, s.y, s.z, w.x, w.y, w.z];
  return a.every(Number.isFinite) ? a : null;
}

/** J(a) Phi J(b)^T, or J(a) Phi where `b` is null: each 3 x 3 block of Phi turned by itself, A block B^T. */
function turned(phi: readonly number[], a: readonly number[], b: readonly number[] | null): number[] {
  const rows = new Array<number>(36);
  for (let half = 0; half < 6; half += 3) {
    for (let i = 0; i < 3; i++) {
      for (let c = 0; c < 6; c++) {
        const k = 6 * half + c;
        rows[k + 6 * i] = a[3 * i] * phi[k] + a[3 * i + 1] * phi[k + 6] + a[3 * i + 2] * phi[k + 12];
      }
    }
  }
  if (!b) return rows;
  const psi = new Array<number>(36);
  for (let row = 0; row < 6; row++) {
    for (let half = 0; half < 6; half += 3) {
      const k = 6 * row + half;
      for (let j = 0; j < 3; j++) {
        psi[k + j] = rows[k] * b[3 * j] + rows[k + 1] * b[3 * j + 1] + rows[k + 2] * b[3 * j + 2];
      }
    }
  }
  return psi;
}

/**
 * Phi P0 Phi^T, in the axes of `to`. `p0` is in the frame of `phi` (GCRF for the matrix of `transitionMatrices`) when
 * `from` is undefined, and in the axes of `from`, axes held, when it is given. With Psi = J(to) Phi J(from)^T, or
 * J(to) Phi when `from` is undefined, the covariance is Psi P0 Psi^T: Psi first, then Psi P0, then one triangle of the
 * product with Psi^T, copied to the other, so that the result is symmetric bit for bit.
 *
 * Refused, with the NaN result (36 and 6 NaN): `p0` or `phi` of a length other than 36; a non-finite number in `p0`,
 * `phi`, `to`, or `from` when it is given; `p0` not symmetric, or with a diagonal entry below zero; `to`, or `from`
 * when given, without axes (r = 0, r x v exactly 0, or magnitudes at which r x v underflows to 0 or is not finite; a v
 * parallel to r only to rounding has axes). And after the arithmetic: any of the 36 numbers not finite, which finite
 * inputs can reach by overflow.
 *
 * A first covariance with no spread in some direction can have a carried variance of 0, which doubles may leave as a
 * small number of either sign. A diagonal entry that comes out negative and no larger in magnitude than 1e-12 of the
 * largest diagonal entry of its own half (the three of position, or the three of velocity) is returned as 0. One more
 * negative than that is returned as computed, and its sigma is NaN while the other five and the covariance stand
 * (`sigmas` are `Math.sqrt` of the diagonal as returned). Where all three entries of a half are themselves rounding
 * (a first covariance of rank one whose every sample passes through one point at the instant), the rule has nothing
 * to measure against and a sigma can be NaN.
 */
export function carryCovariance(p0: readonly number[], phi: readonly number[], to: State, from?: State): Carried {
  if (!taken(p0) || phi.length !== 36 || !phi.every(Number.isFinite)) return carriedNaN();
  const a = axesOf(to), b = from === undefined ? null : axesOf(from);
  if (!a || (from !== undefined && !b)) return carriedNaN();

  const psi = turned(phi, a, b);
  /** Psi P0 */
  const half = new Array<number>(36);
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      let sum = 0;
      for (let k = 0; k < 6; k++) sum += psi[6 * i + k] * p0[6 * k + j];
      half[6 * i + j] = sum;
    }
  }
  const covariance = new Array<number>(36);
  for (let i = 0; i < 6; i++) {
    for (let j = i; j < 6; j++) {
      let sum = 0;
      for (let k = 0; k < 6; k++) sum += half[6 * i + k] * psi[6 * j + k];
      covariance[6 * i + j] = sum;
      covariance[6 * j + i] = sum;
    }
  }
  if (!covariance.every(Number.isFinite)) return carriedNaN();

  for (let first = 0; first < 6; first += 3) {
    const largest = Math.max(covariance[7 * first], covariance[7 * (first + 1)], covariance[7 * (first + 2)]);
    for (let i = first; i < first + 3; i++) {
      if (covariance[7 * i] < 0 && -covariance[7 * i] <= ROUNDING * largest) covariance[7 * i] = 0;
    }
  }
  return { covariance, sigmas: [0, 1, 2, 3, 4, 5].map((i) => Math.sqrt(covariance[7 * i])) };
}

/**
 * What a covariance in the axes of `at` (as `carryCovariance` returns it) leaves out because the orbit is curved; `gm`
 * in m^3/s^2.
 *
 * A sample far along the track is, to first order, the nominal orbit at another time. Keeping the next term, its
 * position is the linear one plus dv tau - a tau^2 / 2, with tau the time by which it leads, dv its linear velocity
 * deviation (axes held) and a the two-body acceleration; for Gaussian deviations the mean and the variance of that
 * term follow from the linear covariance alone. With C the covariance, R = |r|, V = |v|,
 * u = ((r . v) / (R V), |r x v| / (R V), 0) the unit velocity in the axes, and g = gm / R^2:
 *   var = u C u over the position block (the variance along the velocity), s = var / V^2,
 *   c_i = (row 3 + i of C, its position part, times u) / V for i = r, s, w,
 *   q_r = C[3][3] s + c_r^2 + 2 g c_r s + g^2 s^2 / 2, q_s = C[4][4] s + c_s^2, q_w = C[5][5] s + c_w^2,
 *   sigmas = sqrt(C[i][i] + q_i), inward = -(c_r + g s / 2), size = sqrt(var) / R.
 * On a circle with a carried cloud along the track, of sigma T: inward = T^2 / 2R, and the radial variance is larger
 * by T^4 / 2R^2. With along-track position variance alone and no velocity block, the same formulas give
 * inward = -T^2 / 2R: see the head of the file for which covariances the figures are for. A covariance of zeros gives
 * zeros for a state of any orbit's magnitude (`inward` may be -0).
 *
 * See the head of the file also for what is not given (the along-track sigma is the linear one, and there is no
 * along-track offset of the mean) and for the `size`, 0.1, up to which samples hold the figures.
 *
 * Refused, with the NaN result (3 NaN, NaN, NaN): a `covariance` of a length other than 36, with a non-finite number,
 * not symmetric, or with a diagonal entry below zero; a non-finite number in `at`; `at` without axes; `gm` not finite
 * or not above 0. And after the arithmetic: any of the five figures not finite. A sum under a root (one of the three
 * C[i][i] + q_i, or var) that rounding left below zero by no more than 1e-12 of the largest of the three sums is taken
 * as 0 under its root; one further below gives the NaN result, by the root.
 */
export function curveOf(covariance: readonly number[], at: State, gm: number): Curved {
  if (!taken(covariance) || !axesOf(at) || !Number.isFinite(gm) || !(gm > 0)) return curvedNaN();
  const C = covariance, { r, v } = at;
  const R = Math.hypot(r.x, r.y, r.z), V = Math.hypot(v.x, v.y, v.z);
  const along = (r.x * v.x + r.y * v.y + r.z * v.z) / (R * V);
  const across = Math.hypot(r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x) / (R * V);
  const g = gm / (R * R);

  // the third component of u is 0, so each sum over the position columns has two terms
  const variance = along * (C[0] * along + C[1] * across) + across * (C[6] * along + C[7] * across);
  const s = variance / (V * V), gs = g * s;
  const c = [0, 1, 2].map((i) => (C[6 * (3 + i)] * along + C[6 * (3 + i) + 1] * across) / V);
  const sums = [
    C[0] + (C[21] * s + c[0] * c[0] + 2 * c[0] * gs + gs * gs / 2),
    C[7] + (C[28] * s + c[1] * c[1]),
    C[14] + (C[35] * s + c[2] * c[2]),
  ];
  const largest = Math.max(sums[0], sums[1], sums[2]);
  const root = (x: number): number => Math.sqrt(x < 0 && -x <= ROUNDING * largest ? 0 : x);

  const sigmas = sums.map(root), inward = -(c[0] + gs / 2), size = root(variance) / R;
  return [...sigmas, inward, size].every(Number.isFinite) ? { sigmas, inward, size } : curvedNaN();
}

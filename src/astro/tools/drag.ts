/**
 * How a flown arc depends on its drag (docs/development/plan/S20-3B-followup.md, section 1): for the arc
 * `propagateCowell` flies, the derivative of the state at each asked instant with respect to b = C_D A / m, the one
 * number its drag is proportional to. GCRF; metres and m/s for each m^2/kg.
 *
 * - The method is that of `transitionMatrices`: central differences of displaced runs at h and at h / 2, extrapolated,
 *   (4 D_h/2 - D_h) / 3. Four runs. b is `body.cd * body.dragArea / body.mass`, and a run differs only in `body.cd`.
 * - The caller chooses h. A tenth of a plausible b is far above the rounding of a run and far under the change of b
 *   at which the arc stops answering in proportion.
 * - null for a flight without drag or without an area, for an h that is not finite and above 0, for a flight that
 *   `transitionMatrices` refuses, and where a run did not reach every instant or gave a number that is not finite.
 * - `onState` and `onProgress` are not passed on. Nothing is kept between calls and no input is changed.
 */
import { type State, rswBasis } from '../base/frames';
import type { V3 } from '../base/geodesy';
import type { Jd2 } from '../base/time';
import { type CowellOptions, propagateCowell } from '../propagate/core';
import { type Carried, carryCovariance } from './covariance';

/** d(x, y, z, vx, vy, vz) / db at each of `o.times`, or null. */
export function dragSensitivity(r0: V3, v0: V3, epoch: Jd2, o: CowellOptions, h: number): number[][] | null {
  const { body } = o, perCd = body.dragArea / body.mass;
  if (!o.forces.drag || !(perCd > 0) || !Number.isFinite(perCd) || !Number.isFinite(h) || !(h > 0)
      || o.thrust !== undefined || o.backwardGravity === true || o.stop === 'reentry') return null;
  const fly = (move: number) => propagateCowell(r0, v0, epoch, {
    ...o, body: { ...body, cd: body.cd + move / perCd }, onState: undefined, onProgress: undefined, recordShadow: false,
  }).states.map(({ r, v }) => [r.x, r.y, r.z, v.x, v.y, v.z]);
  const [plus, minus, plusHalf, minusHalf] = [h, -h, h / 2, -h / 2].map(fly);
  if ([plus, minus, plusHalf, minusHalf].some((run) => run.length < o.times.length)) return null;
  const rows = o.times.map((_, i) => plus[i].map((_x, k) => {
    const whole = (plus[i][k] - minus[i][k]) / (2 * h), half = (plusHalf[i][k] - minusHalf[i][k]) / h;
    return (4 * half - whole) / 3;
  }));
  return rows.every((row) => row.every(Number.isFinite)) ? rows : null;
}

/** What a fit of b leaves to carry: its formal sigma and its covariance with each number of the state, GCRF. */
export interface DragSpread { sigma: number; cross: readonly number[] }

/**
 * `carryCovariance` for a state fitted together with b: P(t) = Phi P Phi^T + Phi c s^T + s c^T Phi^T + sigma^2 s s^T,
 * in the axes of `to`, axes held, with `phi` and `s` the derivatives of the state at that instant with respect to the
 * state at the start and to b. `p0` is the state's own covariance, GCRF. The last three terms are added to the first
 * in the axes, so that a spread of nothing gives `carryCovariance`'s answer bit for bit. A sigma is NaN where the
 * parts are not those of one covariance.
 */
export function carryWithDrag(p0: readonly number[], spread: DragSpread, phi: readonly number[], s: readonly number[], to: State): Carried {
  const carried = carryCovariance(p0, phi, to);
  const { r, s: along, w } = rswBasis(to), axes = [r, along, w];
  const turned = (a: readonly number[]) => [0, 3].flatMap((k) => axes.map((u) => u.x * a[k] + u.y * a[k + 1] + u.z * a[k + 2]));
  const c = turned([0, 1, 2, 3, 4, 5].map((i) => spread.cross.reduce((sum, x, j) => sum + phi[6 * i + j] * x, 0))), d = turned(s);
  const covariance = carried.covariance.map((x, m) => {
    // the same products on both sides of the diagonal, so that the sum is symmetric bit for bit
    const i = Math.floor(m / 6), j = m % 6;
    return x + (c[i] * d[j] + d[i] * c[j]) + spread.sigma * spread.sigma * (d[i] * d[j]);
  });
  return { covariance, sigmas: [0, 7, 14, 21, 28, 35].map((m) => Math.sqrt(covariance[m])) };
}

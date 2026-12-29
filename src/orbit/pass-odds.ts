/**
 * What a predicted close approach is worth (S20 Phase 5, topic 7): how
 * likely the two objects pass nearer than `NEAR_PASS`, and between which
 * bounds the probability of a collision moves when the estimated uncertainty
 * is half or twice as large as the estimate.
 *
 * The first is the figure to read. On 5 November to 21 December 2026 it came
 * out about as often as it said (docs/development/reports/S20-P5-uncertainty.md).
 * A collision is a matter of metres, and the predicted miss itself is off by
 * hundreds of metres to kilometres: worked out 7 and 3 days ahead, the
 * probability for one approach often differs a hundredfold and more. So it
 * is given as a range, which is not a bound either.
 *
 * Both are the integral of src/orbit/conjunction.ts over a circle in the
 * encounter plane. DOM-free; tests/pass-odds.test.ts.
 */
import { collisionProbability, rtnAxes, rtnToFrame, type Approach, type Mat3 } from './conjunction';
import type { Sigma } from './uncertainty';

/** Nearer than this, m, is a near pass: about the size of the errors themselves some days ahead. */
export const NEAR_PASS = 2000;
/** The uncertainty taken this many times as large: the range of the probability of collision is over them. */
const SCALES = [0.5, Math.SQRT1_2, 1, Math.SQRT2, 2];

export interface PassOdds {
  /** the probability of passing nearer than NEAR_PASS, 0 to 1 */
  near: number;
  /** the probability of collision, as base-10 logarithms: the least and the greatest over the range */
  collision: [number, number];
}

const box = (s: Sigma, k: number): Mat3 => [[(k * s.radial) ** 2, 0, 0], [0, (k * s.along) ** 2, 0], [0, 0, (k * s.cross) ** 2]];

/** The odds of one approach, with each object's one-sigma uncertainty and the pair's combined radius, m; null where the model does not apply (the two do not move against each other). */
export function passOdds(a: Approach, sigma: { self: Sigma; other: Sigma }, radius: number): PassOdds | null {
  const at = (k: number, r: number) => collisionProbability(a.a, rtnToFrame(box(sigma.self, k), rtnAxes(a.a)), a.b, rtnToFrame(box(sigma.other, k), rtnAxes(a.b)), r);
  const near = at(1, NEAR_PASS);
  if (!near) return null;
  const logs = SCALES.map((k) => at(k, radius)!.log10);
  return { near: near.pc, collision: [Math.min(...logs), Math.max(...logs)] };
}

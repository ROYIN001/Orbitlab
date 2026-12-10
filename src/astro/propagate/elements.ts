/**
 * The front's vector and element types and the Kepler state of elements, with the field's GM: shared by the front
 * (front.ts, which re-exports them) and the short-period theory (short-period.ts), so that neither imports the
 * other. Moved unchanged from front.ts.
 */
import { EGM2008_20 } from '../base/egm2008-20';

/** A vector, m or m/s, as a tuple. */
export type V3 = [number, number, number];

export interface Elements { a: number; e: number; i: number; raan: number; argp: number; M: number }

/** The field's GM, m³/s². */
const GM = EGM2008_20.gm;

/** Position and velocity on an orbit at eccentric anomaly E. */
export function stateAt(el: Elements, E: number): { r: V3; v: V3 } {
  const { a, e, i, raan, argp } = el;
  const mu = GM;
  const cE = Math.cos(E), sE = Math.sin(E), q = Math.sqrt(1 - e * e);
  const xp = a * (cE - e), yp = a * q * sE;
  const rn = a * (1 - e * cE);
  const k = Math.sqrt(mu * a) / rn;
  const vx = -k * sE, vy = k * q * cE;
  const cO = Math.cos(raan), sO = Math.sin(raan), cw = Math.cos(argp), sw = Math.sin(argp), ci = Math.cos(i), si = Math.sin(i);
  const P: V3 = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
  const Q: V3 = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  return {
    r: [xp * P[0] + yp * Q[0], xp * P[1] + yp * Q[1], xp * P[2] + yp * Q[2]],
    v: [vx * P[0] + vy * Q[0], vx * P[1] + vy * Q[1], vx * P[2] + vy * Q[2]],
  };
}

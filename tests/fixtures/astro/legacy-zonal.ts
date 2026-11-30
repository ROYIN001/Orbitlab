/**
 * The zonal gravity of the old long-term propagator (src/physics/propagator/forces.ts, removed in W-O), kept here
 * unchanged as the outside reference tests/astro-gravity.test.ts compares the base's zonal field with: the
 * central term and J2, J3, J4 of EGM96, unnormalised, in the equatorial inertial frame. The two literals and the
 * function are copied from forces.ts as they were on the base commit; nothing in src/ imports this file.
 */
import { MU_EARTH, R_EARTH, J2_EARTH } from '../../../src/physics/constants';

type V3 = [number, number, number];

export const J3_EARTH = -2.53265649e-6;
export const J4_EARTH = -1.61962159e-6;

/** The central term and the zonal harmonics, m/s². */
export function gravityAcceleration(r: V3, j2: boolean, j3j4: boolean): V3 {
  const [x, y, z] = r;
  const r2 = x * x + y * y + z * z, rr = Math.sqrt(r2);
  const mu = MU_EARTH, R = R_EARTH;
  const k = -mu / (r2 * rr);
  let ax = k * x, ay = k * y, az = k * z;
  const zr2 = (z * z) / r2;
  if (j2) {
    const c = (-1.5 * J2_EARTH * mu * R * R) / (r2 * r2 * rr);
    ax += c * x * (1 - 5 * zr2);
    ay += c * y * (1 - 5 * zr2);
    az += c * z * (3 - 5 * zr2);
  }
  if (j3j4) {
    const r7 = r2 * r2 * r2 * rr;
    const c3 = (-2.5 * J3_EARTH * mu * R * R * R) / r7;
    const f3 = 3 * z - (7 * z * z * z) / r2;
    ax += c3 * x * f3;
    ay += c3 * y * f3;
    az += c3 * (6 * z * z - (7 * z * z * z * z) / r2 - 0.6 * r2);
    const c4 = (1.875 * J4_EARTH * mu * R ** 4) / r7;
    const f4 = 1 - 14 * zr2 + 21 * zr2 * zr2;
    ax += c4 * x * f4;
    ay += c4 * y * f4;
    az += c4 * z * (5 - (70 / 3) * zr2 + 21 * zr2 * zr2);
  }
  return [ax, ay, az];
}

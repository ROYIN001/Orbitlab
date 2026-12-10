import { MU_EARTH, R_EARTH, J2_EARTH } from './constants';
import { Vec3, v3, norm } from './vec3';

/** Point-mass gravity plus the J2 oblateness perturbation. */
export function gravityJ2(r: Vec3, mu = MU_EARTH): Vec3 {
  const rm = norm(r);
  const rm2 = rm * rm;
  const f = -mu / (rm2 * rm);
  const z2 = r.z * r.z;
  const k = (1.5 * J2_EARTH * mu * R_EARTH * R_EARTH) / (rm2 * rm2 * rm);
  const five = (5 * z2) / rm2;
  return v3(
    r.x * f + k * r.x * (five - 1),
    r.y * f + k * r.y * (five - 1),
    r.z * f + k * r.z * (five - 3),
  );
}

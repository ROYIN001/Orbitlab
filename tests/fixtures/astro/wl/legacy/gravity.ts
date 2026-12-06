/**
 * Frozen copy (plan S20-WL §6, "Deletions"): src/physics/gravity.ts as it is at the base commit ef375870, which
 * W-L deletes after its group (c). The tests that use it only as a comparison or a helper import it from here, so
 * that their assertions stay as they are and still pass once the app's file is gone (precedent:
 * tests/fixtures/astro/legacy-zonal.ts). Copied unchanged but for the import paths; nothing in src/ imports it.
 */
import { MU_EARTH, R_EARTH, J2_EARTH } from '../../../../../src/physics/constants';
import { Vec3, v3, norm } from '../../../../../src/physics/vec3';

/** Point-mass gravitational acceleration. */
export function gravity(r: Vec3, mu = MU_EARTH): Vec3 {
  const rm = norm(r);
  const f = -mu / (rm * rm * rm);
  return v3(r.x * f, r.y * f, r.z * f);
}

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

/**
 * Frozen copy (plan S20-WL §6, "Deletions"): `WGS84` and `geodeticToEcef` of src/orbit/applications.ts as they are at
 * the base commit ef375870, which W-L deletes after its group (h). The tests that use them only as a comparison or a
 * helper import them from here, so that their assertions stay as they are and still pass once the app's copies are
 * gone (precedent: tests/fixtures/astro/legacy-zonal.ts). Copied unchanged but for the imports; nothing in src/
 * imports it.
 */
import { v3, type Vec3 } from '../../../../../src/physics/vec3';
import type { GroundStation } from '../../../../../src/orbit/applications';

/** WGS-84: the equatorial radius, m, and the flattening. */
export const WGS84 = { a: 6_378_137, f: 1 / 298.257223563 } as const;
const E2 = WGS84.f * (2 - WGS84.f);

/** A point on the WGS-84 ellipsoid, in the Earth-fixed frame, m. */
export function geodeticToEcef(s: GroundStation): Vec3 {
  const sl = Math.sin(s.lat), cl = Math.cos(s.lat);
  const n = WGS84.a / Math.sqrt(1 - E2 * sl * sl);
  return v3((n + s.h) * cl * Math.cos(s.lon), (n + s.h) * cl * Math.sin(s.lon), (n * (1 - E2) + s.h) * sl);
}

/**
 * The point below a satellite and its height, on the WGS-84 ellipsoid (S20 W-O, Task 3, item 4): the inertial position is
 * turned about z by the sidereal angle the caller already has (`gmst`, `earthAngle`, or the `theta` the state carries; no
 * Earth orientation enters), and the base's `geodeticFromEcef` gives the geodetic latitude and the height above the ellipsoid.
 *
 * `geodeticFromEcef` is stated for heights from -10 km to 40,000 km. Above 40,000 km (a high or hyperbolic orbit) the
 * latitude is the geocentric one and the height is the radius less the equatorial radius, as before W-O; the readouts' label
 * says so. The longitude is not here: it is the same angle either way and each site keeps its own.
 */
import { geodeticFromEcef } from '../astro/base/geodesy';
import { R_EARTH } from '../physics/constants';

/** The height above which the base's geodesy is not stated and the sphere is kept, m. */
export const GEODETIC_LIMIT = 40_000e3;

/** Geodetic latitude (rad) and height (m) of an inertial position, the Earth turned by `theta`; spherical above the limit. */
export function groundPoint(x: number, y: number, z: number, theta: number): { lat: number; alt: number } {
  const c = Math.cos(theta), s = Math.sin(theta);
  const g = geodeticFromEcef({ x: c * x + s * y, y: -s * x + c * y, z });
  if (g.h <= GEODETIC_LIMIT) return { lat: g.lat, alt: g.h };
  const rm = Math.hypot(x, y, z);
  return { lat: Math.asin(z / rm), alt: rm - R_EARTH };
}

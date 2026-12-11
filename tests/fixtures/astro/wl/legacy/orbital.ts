/**
 * Frozen copy (plan S20-WL §6, "Deletions"): the functions of src/physics/orbital.ts that W-L deletes, as they are at
 * the base commit ef375870: `gmst` (after groups (a), (h) and (j)), `groundPositionEci` and `eciToLatLon` (after (b)
 * and (j)), `sunDirectionEci` and `sunRightAscension` (after (f), (h) and (j)). The tests that use them only as a
 * comparison or a helper import them from here, so that their assertions stay as they are and still pass once the
 * app's functions are gone (precedent: tests/fixtures/astro/legacy-zonal.ts). Copied unchanged but for the imports;
 * `wrap2pi` and `wrapPi`, which stay in the app, are copied with them so that the copy does not follow a later change
 * of theirs. Nothing in src/ imports it.
 */
import { R_EARTH, DEG } from '../../../../../src/physics/constants';
import { Vec3, v3, norm } from '../../../../../src/physics/vec3';

const TWO_PI = 2 * Math.PI;
const wrap2pi = (x: number): number => ((x % TWO_PI) + TWO_PI) % TWO_PI;
const wrapPi = (x: number): number => {
  const w = wrap2pi(x);
  return w > Math.PI ? w - TWO_PI : w;
};

/** Greenwich Mean Sidereal Time, rad, from Julian date (IAU 1982 formula). */
export function gmst(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  let s = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000;
  return wrap2pi(s * DEG);
}

/** ECI position of a ground point (geodetic-ish spherical model). */
export function groundPositionEci(latRad: number, lonRad: number, altM: number, theta: number): Vec3 {
  const R = R_EARTH + altM;
  const lam = lonRad + theta;
  return v3(R * Math.cos(latRad) * Math.cos(lam), R * Math.cos(latRad) * Math.sin(lam), R * Math.sin(latRad));
}

/** Geographic latitude/longitude (rad) from an ECI position and sidereal angle. */
export function eciToLatLon(r: Vec3, theta: number): { lat: number; lon: number; alt: number } {
  const rm = norm(r);
  const lat = Math.asin(r.z / rm);
  const lon = wrapPi(Math.atan2(r.y, r.x) - theta);
  return { lat, lon, alt: rm - R_EARTH };
}

/** Unit vector toward the Sun in ECI (low-precision solar ephemeris). */
export function sunDirectionEci(jd: number): Vec3 {
  const n = jd - 2451545.0;
  const L = wrap2pi((280.46 + 0.9856474 * n) * DEG);
  const g = wrap2pi((357.528 + 0.9856003 * n) * DEG);
  const lambda = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  return v3(Math.cos(lambda), Math.cos(eps) * Math.sin(lambda), Math.sin(eps) * Math.sin(lambda));
}

/** Right ascension of the Sun, rad. */
export function sunRightAscension(jd: number): number {
  const s = sunDirectionEci(jd);
  return wrap2pi(Math.atan2(s.y, s.x));
}

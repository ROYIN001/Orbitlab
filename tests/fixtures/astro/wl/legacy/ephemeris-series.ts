/**
 * Frozen copy (plan S20-WL §6, "Deletions"): src/physics/ephemeris-series.ts as it is at the base commit ef375870,
 * which W-L deletes after its groups (h) and (j). The tests that use it only as a comparison or a helper import it
 * from here, so that their assertions stay as they are and still pass once the app's file is gone (precedent:
 * tests/fixtures/astro/legacy-zonal.ts). Copied unchanged (it imports nothing); nothing in src/ imports it. The
 * original's own header follows.
 *
 * Where the Sun and the Moon are, roughly: for the lifetime propagator's
 * third-body pull and sunlight pressure (roadmap P07, re-exported by
 * `propagator/ephemeris.ts`), and for the Moon's drawing outside the week
 * `lunar/ephemeris.ts` has JPL's states for (C01). Kept apart from both so the
 * flight never imports the propagator. The low-precision series of Montenbruck & Gill,
 * *Satellite Orbits* (Springer 2000), §3.3.2: the Sun to about 0.1 % in
 * distance and 1′ in direction, the Moon to a few hundred kilometres and a few
 * arc-minutes — far below what a third-body perturbation needs. Positions are
 * geocentric, equatorial (the ecliptic of J2000 turned by the obliquity), m.
 */

export type V3 = [number, number, number];

const DEG = Math.PI / 180;
const ARCSEC = DEG / 3600;
/** Obliquity of the ecliptic at J2000, rad. */
const EPS = 23.43929111 * DEG;
export const AU = 1.495978707e11;

const frac = (x: number): number => x - Math.floor(x);

function fromEcliptic(lon: number, lat: number, r: number): V3 {
  const x = r * Math.cos(lon) * Math.cos(lat), y = r * Math.sin(lon) * Math.cos(lat), z = r * Math.sin(lat);
  return [x, Math.cos(EPS) * y - Math.sin(EPS) * z, Math.sin(EPS) * y + Math.cos(EPS) * z];
}

/** The Sun's geocentric position, m, at Julian date `jd`. */
export function sunPosition(jd: number): V3 {
  const T = (jd - 2451545.0) / 36525;
  const M = 2 * Math.PI * frac(0.9931267 + 99.9973583 * T);
  const lon = 2 * Math.PI * frac(0.7859444 + M / (2 * Math.PI) + (6892 * Math.sin(M) + 72 * Math.sin(2 * M)) / 1296e3);
  const r = (149.619 - 2.499 * Math.cos(M) - 0.021 * Math.cos(2 * M)) * 1e9;
  return fromEcliptic(lon, 0, r);
}

/** The Moon's geocentric position, m, at Julian date `jd`. */
export function moonPosition(jd: number): V3 {
  const T = (jd - 2451545.0) / 36525;
  const L0 = frac(0.606433 + 1336.851344 * T);
  const l = 2 * Math.PI * frac(0.374897 + 1325.55241 * T);
  const lp = 2 * Math.PI * frac(0.993133 + 99.997361 * T);
  const D = 2 * Math.PI * frac(0.827361 + 1236.853086 * T);
  const F = 2 * Math.PI * frac(0.259086 + 1342.227825 * T);
  const dL = 22640 * Math.sin(l) - 4586 * Math.sin(l - 2 * D) + 2370 * Math.sin(2 * D) + 769 * Math.sin(2 * l)
    - 668 * Math.sin(lp) - 412 * Math.sin(2 * F) - 212 * Math.sin(2 * l - 2 * D) - 206 * Math.sin(l + lp - 2 * D)
    + 192 * Math.sin(l + 2 * D) - 165 * Math.sin(lp - 2 * D) - 125 * Math.sin(D) - 110 * Math.sin(l + lp)
    + 148 * Math.sin(l - lp) - 55 * Math.sin(2 * F - 2 * D);
  const lon = 2 * Math.PI * frac(L0 + dL / 1296e3);
  const S = F + (dL + 412 * Math.sin(2 * F) + 541 * Math.sin(lp)) * ARCSEC;
  const h = F - 2 * D;
  const N = -526 * Math.sin(h) + 44 * Math.sin(l + h) - 31 * Math.sin(-l + h) - 23 * Math.sin(lp + h)
    + 11 * Math.sin(-lp + h) - 25 * Math.sin(-2 * l + F) + 21 * Math.sin(-l + F);
  const lat = (18520 * Math.sin(S) + N) * ARCSEC;
  const r = (385000 - 20905 * Math.cos(l) - 3699 * Math.cos(2 * D - l) - 2956 * Math.cos(2 * D)
    - 570 * Math.cos(2 * l) + 246 * Math.cos(2 * l - 2 * D) - 205 * Math.cos(lp - 2 * D)
    - 171 * Math.cos(l + 2 * D) - 152 * Math.cos(l + lp - 2 * D)) * 1e3;
  return fromEcliptic(lon, lat, r);
}

/**
 * The Earth's turn for the Orbit tools, on the base and the one table (plan S20-WL, Task 3 (h)): TEME of date to the
 * Earth-fixed frame at a Julian date (UTC), with the orientation of `eop-table.ts`'s `tableEop`, so that the passes, the
 * overflights and the real satellites' sky give one answer on every page and in every worker (the Sky panel's own holder,
 * src/orbit/earth-orientation.ts, is not read here).
 *
 * The matrix is formed as `framesAt` forms its `temeToItrf` (GMST-82 on UT1, then the pole), operation for operation, but
 * without the precession-nutation chain `framesAt` also evaluates: these tools never use it, and it is most of the cost.
 * DOM-free; tests/passes.test.ts, overflights.test.ts and real-sky.test.ts hold what it feeds.
 */
import { gmst1982, ir, matMul, matVec, polarMotion, rz, type Mat3 } from '../astro/base/frames';
import { jd2, utcToUt1 } from '../astro/base/time';
import type { Vec3 } from '../physics/vec3';
import { tableEop } from './eop-table';

/** TEME → ITRF at Julian date `jd` (UTC): `polarMotion(xp, yp) · R3(GMST-82 of UT1)`, as `framesAt(utc, tableEop(utc)).temeToItrf`. */
export function temeToItrfMatrix(jd: number): Mat3 {
  const utc = jd2(jd), e = tableEop(utc);
  const teme = ir();
  rz(gmst1982(utcToUt1(utc, e.dut1)), teme);
  return matMul(polarMotion(e.xp, e.yp), teme);
}

/** A position (or a direction) in TEME at Julian date `jd` (UTC) in the Earth-fixed frame, same units. */
export const temeToItrfAt = (r: Vec3, jd: number): Vec3 => matVec(temeToItrfMatrix(jd), r);

/**
 * The Greenwich mean sidereal time at Julian date `jd` taken as UT1, rad (IAU 1982, `gmst1982`): the angle of the designed
 * orbits' own Earth, which the playground, the ground tracks and the coverage walk turn their states by with UT1 = UTC, as
 * they always have (no table is read: a designed orbit has no real clock to correct).
 */
export const siderealAngle = (jd: number): number => gmst1982(jd2(jd));

/** The Greenwich mean sidereal time of UT1 at Julian date `jd` (UTC), rad: the angle that turns TEME into the pseudo-Earth-fixed frame. */
export function earthAngleAt(jd: number): number {
  const utc = jd2(jd);
  return gmst1982(utcToUt1(utc, tableEop(utc).dut1));
}

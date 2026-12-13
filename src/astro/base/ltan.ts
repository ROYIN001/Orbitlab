/**
 * The Sun of date and the local time of the ascending node (plan S20-WL, Task 2, item 4; PF-14, M-PHYSICS-028, answer
 * 3.ข: one LTAN convention, the true Sun). The flight's inertial frame and the Orbit tools' elements are TEME of date, so
 * the node and the Sun are compared in one frame: the Sun of sun-moon.ts (geometric, geocentric, GCRS), turned to TEME
 * by frames.ts's `framesAt(utc, eop).gcrfToTeme`. TEME's x axis is set by GMST-82 on UT1 (S20 section 5.3), so the turn
 * from the true equinox to it is the equation of the equinoxes, up to about 17″ (0.005°); that is why the date and the
 * Earth orientation are arguments.
 *
 * Radians, hours. A non-finite argument gives NaN in every number, and nothing throws.
 * tests/astro-sun-of-date.test.ts and tests/astro-wl-ltan.test.ts hold it to Skyfield's geometric Sun in TEME.
 */
import { framesAt, matVec } from './frames';
import type { V3 } from './geodesy';
import { sunState } from './sun-moon';
import { utcToTt, type Jd2 } from './time';

/** The Earth orientation the Sun of date reads: UT1 − UTC in s, the pole in rad. */
export interface EopValues { dut1: number; xp: number; yp: number }

const D2PI = 2 * Math.PI;
const NAN3 = (): V3 => ({ x: NaN, y: NaN, z: NaN });
/** True unless every argument is finite (x * 0 is 0 only for a finite x, and cannot overflow). */
const nonFinite = (...a: number[]) => a.reduce((s, v) => s + v * 0, 0) !== 0;
const unit = (v: V3): V3 => { const n = Math.hypot(v.x, v.y, v.z); return { x: v.x / n, y: v.y / n, z: v.z / n }; };
/** An angle to [0, 2π). */
const wrap2pi = (a: number): number => { const w = a % D2PI; const u = w < 0 ? w + D2PI : w; return u === D2PI ? 0 : u; };

/** Unit vector to the Sun, TEME of date: framesAt(utc, eop).gcrfToTeme · sunState(utcToTt(utc)).r, normalised. */
export function sunOfDate(utc: Jd2, eop: EopValues): V3 {
  if (nonFinite(utc.a, utc.b, eop.dut1, eop.xp, eop.yp)) return NAN3();
  return unit(matVec(framesAt(utc, eop).gcrfToTeme, sunState(utcToTt(utc)).r));
}

/** The node, rad in [0, 2π), whose local time is `ltanHours`: the Sun's right ascension in TEME + (h − 12)·π/12. */
export function raanForLtan(ltanHours: number, utc: Jd2, eop: EopValues): number {
  if (nonFinite(ltanHours)) return NaN;
  const s = sunOfDate(utc, eop);
  return wrap2pi(Math.atan2(s.y, s.x) + ((ltanHours - 12) * Math.PI) / 12);
}

/** The local time of the node `raan` (rad), hours in [0, 24): the inverse of `raanForLtan`. */
export function ltanOfRaan(raan: number, utc: Jd2, eop: EopValues): number {
  if (nonFinite(raan)) return NaN;
  const s = sunOfDate(utc, eop);
  const h = 12 + (wrap2pi(raan - Math.atan2(s.y, s.x)) * 12) / Math.PI;
  const w = h >= 24 ? h - 24 : h;
  return w;
}

/** Julian date of hour 0 of the cheap route's grid, 1970-01-01T00:00Z. */
const GRID_JD = 2440587.5;

/**
 * The cheap route for bulk callers: `sunOfDate` at whole UTC hours, each with the orientation `eopAt` gives there; between
 * hours k and k + 1 a cubic Hermite in each component whose slopes are central differences of the neighbouring nodes
 * (Catmull-Rom on nodes k − 1 to k + 2), the result normalised. The four nodes of the last interval asked are kept.
 * Hour k is { a: 2440587.5 + floor(k / 24), b: (k mod 24) / 24 }. Within 1e-10 rad of `sunOfDate` away from a leap
 * second; beside one, where the app's UTC steps by a second of the Sun's motion, within 3e-7 rad.
 */
export function sunTrack(eopAt: (utc: Jd2) => EopValues): (utc: Jd2) => V3 {
  let kept = NaN;
  let p0 = NAN3(), p1 = NAN3(), p2 = NAN3(), p3 = NAN3();
  const node = (k: number): V3 => {
    const d = Math.floor(k / 24);
    const u = { a: GRID_JD + d, b: (k - 24 * d) / 24 };
    return sunOfDate(u, eopAt(u));
  };
  return (utc: Jd2): V3 => {
    if (nonFinite(utc.a, utc.b)) return NAN3();
    const x = ((utc.a - GRID_JD) + utc.b) * 24;
    const k = Math.floor(x), f = x - k;
    if (k !== kept) { p0 = node(k - 1); p1 = node(k); p2 = node(k + 1); p3 = node(k + 2); kept = k; }
    const f2 = f * f, f3 = f2 * f;
    const h00 = 2 * f3 - 3 * f2 + 1, h10 = f3 - 2 * f2 + f, h01 = -2 * f3 + 3 * f2, h11 = f3 - f2;
    const c = (a: number, b: number, c1: number, d: number) => h00 * b + h10 * ((c1 - a) / 2) + h01 * c1 + h11 * ((d - b) / 2);
    return unit({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y), z: c(p0.z, p1.z, p2.z, p3.z) });
  };
}

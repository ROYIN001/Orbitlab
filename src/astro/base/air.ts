/**
 * NRLMSISE-00's input at an Earth-fixed place (plan S20-WL, Task 2, item 3): moved here from
 * src/astro/propagate/density.ts without a byte changed, so that the flight (src/physics/flight-earth.ts) forms the
 * model's input as the lifetime model does without importing the propagator (tests/propagator.test.ts). density.ts
 * re-exports it.
 */
import { flightMath as Math } from './flight-math';
import { geodeticFromEcef, type Geodetic, type V3 as Vec3 } from './geodesy';
import type { Jd2 } from './time';
import type { MsisInput } from './msis';
import type { Indices } from './activity';

const DEG = 180 / Math.PI;
const DAY_MS = 86400000;

/**
 * The year of the last instant asked (W-L, Task 3, "Then", item 2: the speed work): its first and its next year's
 * first millisecond, and the day number of its 1 January, so that an instant in that year reads them here instead of
 * forming `new Date(t)` and `Date.UTC` at every call. `new Date(t)` reads the time value `t` truncated toward zero, so
 * the test is made on that value; anything else (a new year, a non-finite or out-of-range `t`) takes the full path.
 */
let yearFrom = NaN, yearTo = NaN, yearJan1 = NaN;
function jan1Day(t: number): number {
  const v = Math.trunc(t);
  if (v >= yearFrom && v < yearTo) return yearJan1;
  const year = new Date(t).getUTCFullYear();
  const jan1 = Math.floor(Date.UTC(year, 0, 1) / DAY_MS);
  yearFrom = Date.UTC(year, 0, 1);
  yearTo = Date.UTC(year + 1, 0, 1);
  yearJan1 = jan1;
  return jan1;
}

/**
 * NRLMSISE-00's input at an Earth-fixed position `p` (m) at the instant `utc`, with the day's indices: the
 * geodetic place, the day of the year and the UT of `utc`, and the local solar time UT + longitude / 15 as the
 * model's authors ask for it.
 */
export function msisInputEarthFixed(p: Vec3, utc: Jd2, i: Indices, out: MsisInput): MsisInput {
  return msisInputAt(p, geodeticFromEcef(p), utc, i, out);
}

/**
 * As `msisInputEarthFixed`, with `g` = `geodeticFromEcef(p)` already formed by the caller (W-L, Task 3, "Then",
 * item 2: the flight's Earth has formed it for the height): the same numbers.
 */
export function msisInputAt(p: Vec3, g: Geodetic, utc: Jd2, i: Indices, out: MsisInput): MsisInput {
  const t = ((utc.a - 2440587.5) + utc.b) * DAY_MS;
  const day = Math.floor(t / DAY_MS);
  const sec = (t - day * DAY_MS) / 1000;
  const lon = Math.atan2(p.y, p.x) * DEG;
  out.doy = day - jan1Day(t) + 1;
  out.sec = sec;
  out.alt = g.h / 1000;
  out.lat = g.lat * DEG;
  out.lon = lon;
  out.lst = (((sec / 3600 + lon / 15) % 24) + 24) % 24;
  out.f107a = i.f107a;
  out.f107 = i.f107;
  out.ap = i.ap;
  return out;
}

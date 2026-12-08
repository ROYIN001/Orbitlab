/**
 * NRLMSISE-00's input at an Earth-fixed place (plan S20-WL, Task 2, item 3): moved here from
 * src/astro/propagate/density.ts without a byte changed, so that the flight (src/physics/flight-earth.ts) forms the
 * model's input as the lifetime model does without importing the propagator (tests/propagator.test.ts). density.ts
 * re-exports it.
 */
import { geodeticFromEcef, type V3 as Vec3 } from './geodesy';
import type { Jd2 } from './time';
import type { MsisInput } from './msis';
import type { Indices } from './activity';

const DEG = 180 / Math.PI;
const DAY_MS = 86400000;

/**
 * NRLMSISE-00's input at an Earth-fixed position `p` (m) at the instant `utc`, with the day's indices: the
 * geodetic place, the day of the year and the UT of `utc`, and the local solar time UT + longitude / 15 as the
 * model's authors ask for it.
 */
export function msisInputEarthFixed(p: Vec3, utc: Jd2, i: Indices, out: MsisInput): MsisInput {
  const g = geodeticFromEcef(p);
  const t = ((utc.a - 2440587.5) + utc.b) * DAY_MS;
  const day = Math.floor(t / DAY_MS);
  const sec = (t - day * DAY_MS) / 1000;
  const lon = Math.atan2(p.y, p.x) * DEG;
  out.doy = day - Math.floor(Date.UTC(new Date(t).getUTCFullYear(), 0, 1) / DAY_MS) + 1;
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

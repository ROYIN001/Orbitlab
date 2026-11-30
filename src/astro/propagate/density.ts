/**
 * The density of the upper atmosphere for orbit decay (roadmap P07, R05, P2.5): NRLMSISE-00 (msis.ts) at the
 * satellite's place and time, for the day's solar and geomagnetic indices (activity.ts) — its effective mass
 * density for drag, the anomalous oxygen included (GTD7D). ECSS-E-ST-10-04C (§8.3.3) names it for orbit-decay
 * work, and puts its uncertainty at about 15 % in mean conditions (Annex G.5).
 *
 * The model reads geodetic height, latitude and longitude, the day of the year, the UT and the local solar
 * time. Rebuilt on the astro base (docs/development/plan/S20-WO.md, section 7): the Earth-fixed position comes
 * from the base's frames (TEME of the date turned by `framesAt(utc, eop(utc)).temeToItrf`), the geodetic place
 * from the base's WGS-84 `geodeticFromEcef`. With no Earth orientation given it is zero (UT1 = UTC, no polar
 * motion). Above 2500 km it returns no air: hydrogen there weighs under 10⁻¹⁶ kg/m³.
 *
 * `airDensity` and `msisInput` take a TEME position, for the mean-element method and the app's callers; the
 * Cowell core forms the model's input from an Earth-fixed position itself (`msisInputEarthFixed`).
 */
import { framesAt, type Mat3 } from '../base/frames';
import { geodeticFromEcef, type V3 as Vec3 } from '../base/geodesy';
import { eopAt, type Jd2 } from '../base/time';
import { msisDensity, type MsisInput } from './msis';
import type { Indices } from './activity';
import type { EopAt } from './core';
import type { V3 } from './front';

/** No air above this height, m. */
export const TOP_OF_ATMOSPHERE = 2_500_000;

/** Height above the WGS-84 ellipsoid, km, of a position, m, in any frame whose z axis is the Earth's axis. */
export function heightKm(r: V3): number {
  return geodeticFromEcef({ x: r[0], y: r[1], z: r[2] }).h / 1000;
}

const DEG = 180 / Math.PI;
const DAY_MS = 86400000;

/** Zero Earth orientation: UT1 = UTC and no polar motion. */
export const zeroEop: EopAt = (utc) => eopAt(null, utc);

/**
 * NRLMSISE-00's input at an Earth-fixed position `p` (m) at the instant `utc`, with the day's indices: the
 * geodetic place, the day of the year and the UT of `utc`, and the local solar time `lst` in hours, or, when
 * none is given, UT + longitude / 15 as the model's authors ask for it.
 */
export function msisInputEarthFixed(p: Vec3, utc: Jd2, i: Indices, out: MsisInput, lst?: number): MsisInput {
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
  out.lst = lst ?? (((sec / 3600 + lon / 15) % 24) + 24) % 24;
  out.f107a = i.f107a;
  out.f107 = i.f107;
  out.ap = i.ap;
  return out;
}

/** TEME → ITRF at an instant; the last instant and orientation asked are kept. */
let lastUtc: Jd2 = { a: NaN, b: NaN }, lastEop = { dut1: NaN, xp: NaN, yp: NaN }, lastM: Mat3 | null = null;
function temeToItrf(utc: Jd2, eop: EopAt): Mat3 {
  const e = eop(utc);
  if (lastM && utc.a === lastUtc.a && utc.b === lastUtc.b && e.dut1 === lastEop.dut1 && e.xp === lastEop.xp && e.yp === lastEop.yp) return lastM;
  lastM = framesAt(utc, e).temeToItrf;
  lastUtc = { a: utc.a, b: utc.b };
  lastEop = { dut1: e.dut1, xp: e.xp, yp: e.yp };
  return lastM;
}

/**
 * NRLMSISE-00's input for a TEME position `r` (m) at the UTC instant `utc` with the day's indices: the position
 * turned to the Earth-fixed frame by the base's frames, then as `msisInputEarthFixed` with UT + longitude / 15.
 */
export function msisInput(r: V3, utc: Jd2, i: Indices, out: MsisInput = { doy: 1, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 }, eop: EopAt = zeroEop): MsisInput {
  const m = temeToItrf(utc, eop);
  const p: Vec3 = {
    x: m[0] * r[0] + m[1] * r[1] + m[2] * r[2],
    y: m[3] * r[0] + m[4] * r[1] + m[5] * r[2],
    z: m[6] * r[0] + m[7] * r[1] + m[8] * r[2],
  };
  return msisInputEarthFixed(p, utc, i, out);
}

const scratch: MsisInput = { doy: 1, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 };

/** The air's density for drag, kg/m³, at a TEME position `r` (m) at the UTC instant `utc`, for the day's indices. */
export function airDensity(r: V3, utc: Jd2, i: Indices, eop: EopAt = zeroEop): number {
  const input = msisInput(r, utc, i, scratch, eop);
  if (input.alt * 1000 > TOP_OF_ATMOSPHERE) return 0;
  return msisDensity(input);
}

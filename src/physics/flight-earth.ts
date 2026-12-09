/**
 * The flight's Earth (plan S20-WL, section 5, "One module is the flight's Earth"; Task 2, item 5): the flight's date,
 * its Earth orientation, the turn from TEME of date to ITRF, the gravity field, the air, the solar indices, the Sun and
 * the vertical, on the astro base. Every flight site reaches the base through it (Task 3); nothing calls it yet.
 *
 * Frames: the flight's inertial frame is TEME of date, the Earth-fixed frame ITRF. `t` is the flight clock, SI seconds,
 * 0 at the launch; the date is { a: jd0, b: t / 86400 }, the one date split of the flight side. The turn is formed as
 * frames.ts's `framesAt` forms `temeToItrf` (GMST-82 on UT1, then the pole), once per distinct t, and the field and the
 * air both use it at the evaluation's own t. Before 2019-01-01 (the table's first day) the orientation is zero (UT1 =
 * UTC, no pole: answer 20.ก); after its last day the last values are held.
 *
 * It imports src/astro/base and never src/astro/propagate (tests/propagator.test.ts). A non-finite input gives NaN in
 * every number and nothing throws; `utc` keeps a = jd0, and `eop` is zero orientation for a non-finite t.
 * tests/astro-wl-earth.test.ts, astro-sun-of-date.test.ts and astro-wl-nonfinite.test.ts hold it.
 */
import { atmosphere } from './atmosphere';
import { DEG } from './constants';
import type { Vec3 } from './vec3';
import { indicesAt, ECSS_LEVELS, type Activity, type Indices } from '../astro/base/activity';
import { msisInputEarthFixed } from '../astro/base/air';
import { EGM2008_20 } from '../astro/base/egm2008-20';
import { gmst1982, ir, matMul, matT, matVec, polarMotion, rz, type Mat3 } from '../astro/base/frames';
import { ecefFromGeodetic, ellipsoidNormal, geodeticFromEcef } from '../astro/base/geodesy';
import { fieldAcceleration } from '../astro/base/gravity';
import { sunOfDate } from '../astro/base/ltan';
import { msisDensity, type MsisInput } from '../astro/base/msis';
import { eopAt, utcToUt1, type Eop, type EopTable, type Jd2 } from '../astro/base/time';
import { EOP_AS_OF, EOP_TABLE } from '../orbit/eop-table';

/** The data a flight flies. */
export interface EarthData {
  /** the imported table (public/data/earth-orientation.json's `data`); null: zero orientation always */
  eop: EopTable | null;
  /** the solar indices (23.ข): a DailyActivity series, or fixed Indices */
  activity: Activity;
  /** what the result records (19.ข) */
  record: DataRecord;
}

/** Which data a flight flew, as its result records it. */
export interface DataRecord {
  /** the table's `asOf`; null without a table */
  eopAsOf: string | null;
  /** its last day, YYYY-MM-DD */
  eopLastDay: string | null;
  /** the last day of measured F10.7: measuredActivity's `measuredTo` */
  activityLastMeasured: string | null;
  /** the space-weather snapshot's `asOf`; null if none was used */
  spaceWeatherAsOf: string | null;
}

/** JD of the table's first day, 2019-01-01T00:00Z: zero orientation before it (20.ก). */
const FIRST_JD = 2458484.5;
/** The air: the table below this height above the ellipsoid, m, NRLMSISE-00 from it. */
const MSIS_FROM = 86e3;
/** No air from this height, m (today's `alt < 1000e3`). */
const TOP = 1e6;

const NAN3 = (): Vec3 => ({ x: NaN, y: NaN, z: NaN });
const NANM: Mat3 = Object.freeze(new Array<number>(9).fill(NaN));
const zeroEop = (): Eop => ({ dut1: 0, xp: 0, yp: 0, quality: 'none' });

/** A table's last day, YYYY-MM-DD: its `from` plus its length less one, in days. */
export function eopLastDay(table: EopTable): string {
  return new Date(Date.parse(`${table.from}T00:00:00Z`) + (table.dut1.length - 1) * 86400000).toISOString().slice(0, 10);
}

/** The Earth of one flight. */
export interface FlightEarth {
  /** julianDate(cfg.launchTime), UTC, one number */
  readonly jd0: number;
  readonly record: DataRecord;
  /** { a: jd0, b: t / 86400 } */
  utc(t: number): Jd2;
  eop(t: number): Eop;
  /** GMST-82 on UT1, rad in [0, 2π) */
  angle(t: number): number;
  /**
   * TEME → ITRF: polarMotion(xp, yp) · R3(angle(t)). The matrix returned is shared and read-only (the one kept for
   * the last distinct t, or a frozen NaN matrix): callers never write into it.
   */
  turn(t: number): Mat3;
  /** the field (EGM2008 to degree and order 20) at r, TEME, m; m/s², TEME */
  gravity(t: number, r: Vec3): Vec3;
  /** m above the WGS-84 ellipsoid */
  height(t: number, r: Vec3): number;
  /** kg/m³: the table below 86 km, NRLMSISE-00 to 1,000 km, 0 from there */
  density(t: number, r: Vec3): number;
  indices(t: number): Indices;
  /** unit vector to the Sun, TEME of date */
  sun(t: number): Vec3;
  /** the ellipsoid normal under r, TEME */
  vertical(t: number, r: Vec3): Vec3;
}

/**
 * The flight's Earth as a class: its methods sit on the prototype and its own fields are plain data, so that a copy
 * of a simulation (`{ ...sim }`) keeps it.
 */
class Earth implements FlightEarth {
  readonly jd0: number;
  readonly record: DataRecord;
  private readonly table: EopTable | null;
  private readonly activity: Activity;
  /** the last distinct t turned, its turn and the turn's transpose */
  private turnT = NaN;
  private turnM: Mat3 = NANM;
  private turnInv: Mat3 = NANM;
  /** NRLMSISE-00's input, written in place */
  private readonly scratch: MsisInput = { doy: 1, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 };

  constructor(jd0: number, data: EarthData) {
    this.jd0 = jd0;
    this.record = data.record;
    this.table = data.eop;
    this.activity = data.activity;
  }

  utc(t: number): Jd2 {
    return { a: this.jd0, b: t / 86400 };
  }

  eop(t: number): Eop {
    if (!Number.isFinite(t)) return zeroEop();
    const u = this.utc(t);
    if (!(u.a + u.b >= FIRST_JD)) return zeroEop();
    return eopAt(this.table, u);
  }

  angle(t: number): number {
    return gmst1982(utcToUt1(this.utc(t), this.eop(t).dut1));
  }

  /** The kept matrix itself, not a copy (the flight turns at every force evaluation): shared and read-only, callers
   * never write into it. */
  turn(t: number): Mat3 {
    if (t === this.turnT) return this.turnM;
    if (!Number.isFinite(t)) return NANM;
    const e = this.eop(t);
    const teme = ir();
    rz(this.angle(t), teme);
    this.turnM = matMul(polarMotion(e.xp, e.yp), teme);
    this.turnInv = matT(this.turnM);
    this.turnT = t;
    return this.turnM;
  }

  /** turnᵀ at t, after `turn(t)`. */
  private back(t: number): Mat3 {
    return t === this.turnT ? this.turnInv : NANM;
  }

  gravity(t: number, r: Vec3): Vec3 {
    const m = this.turn(t);
    const a = fieldAcceleration(EGM2008_20, matVec(m, r), 20, 20);
    return matVec(this.back(t), a);
  }

  height(t: number, r: Vec3): number {
    return geodeticFromEcef(matVec(this.turn(t), r)).h;
  }

  density(t: number, r: Vec3): number {
    // turn · r row by row, as density.ts forms it for the lifetime model
    const p = matVec(this.turn(t), r);
    const h = geodeticFromEcef(p).h;
    if (Number.isNaN(h)) return NaN;
    if (h < MSIS_FROM) return atmosphere(h).rho;
    if (h >= TOP) return 0;
    return msisDensity(msisInputEarthFixed(p, this.utc(t), this.indices(t), this.scratch));
  }

  indices(t: number): Indices {
    if (!Number.isFinite(t)) return { f107: NaN, f107a: NaN, ap: NaN };
    const u = this.utc(t);
    return indicesAt(this.activity, u.a + u.b);
  }

  sun(t: number): Vec3 {
    return sunOfDate(this.utc(t), this.eop(t));
  }

  vertical(t: number, r: Vec3): Vec3 {
    const m = this.turn(t);
    const g = geodeticFromEcef(matVec(m, r));
    return matVec(this.back(t), ellipsoidNormal(g.lat, g.lon));
  }
}

/** The Earth of a flight launched at the UTC Julian date jd0, flying `data`. */
export function flightEarth(jd0: number, data: EarthData): FlightEarth {
  return new Earth(jd0, data);
}

/**
 * A pad or site, ITRF, m: the catalogue latitude taken as geodetic and the altitude as height above the ellipsoid
 * (degrees in, as src/data/sites.ts holds them).
 */
export function padPosition(site: { latitude: number; longitude: number; altitude: number }): Vec3 {
  const p = ecefFromGeodetic(site.latitude * DEG, site.longitude * DEG, site.altitude);
  return Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) ? p : NAN3();
}

/** The pad's plane latitude, rad: the geocentric latitude of `padPosition(site)`, which the planner's azimuth reads. */
export function padPlaneLatitude(site: { latitude: number; longitude: number; altitude: number }): number {
  const p = padPosition(site);
  return Math.atan2(p.z, Math.hypot(p.x, p.y));
}

/**
 * The data a flight flies where no flying context registered its own: the app's one Earth-orientation table
 * (src/orbit/eop-table.ts) and ECSS's moderate indices. The page's verdict probes and plans fly it.
 */
export const TABLE_DATA: EarthData = {
  eop: EOP_TABLE,
  activity: ECSS_LEVELS.moderate,
  record: { eopAsOf: EOP_AS_OF, eopLastDay: eopLastDay(EOP_TABLE), activityLastMeasured: null, spaceWeatherAsOf: null },
};

let registered: EarthData | null = null;

/** What a flying context registered (src/physics/flight-data.ts does on import), else TABLE_DATA. */
export function defaultEarthData(): EarthData {
  return registered ?? TABLE_DATA;
}

export function setDefaultEarthData(d: EarthData): void {
  registered = d;
}

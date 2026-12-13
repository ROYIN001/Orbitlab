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
import { flightMath as Math } from '../astro/base/flight-math';
import { atmosphere } from './atmosphere';
import { DEG } from './constants';
import type { Vec3 } from './vec3';
import { indicesAt, ECSS_LEVELS, type Activity, type Indices } from '../astro/base/activity';
import { msisInputAt } from '../astro/base/air';
import { EGM2008_20 } from '../astro/base/egm2008-20';
import { gmst1982, ir, matMul, matT, matVec, polarMotion, rz, type Mat3 } from '../astro/base/frames';
import { ecefFromGeodetic, ellipsoidNormal, geodeticFromEcef, type Geodetic } from '../astro/base/geodesy';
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
export const MSIS_FROM = 86e3;
/** No air from this height, m (today's `alt < 1000e3`). */
const TOP = 1e6;
export { TOP as AIR_TOP };

const NAN3 = (): Vec3 => ({ x: NaN, y: NaN, z: NaN });
const NANM: Mat3 = Object.freeze(new Array<number>(9).fill(NaN));
const zeroEop = (): Eop => ({ dut1: 0, xp: 0, yp: 0, quality: 'none' });
/**
 * How many distinct instants' turns are kept (W-L, Task 3, "Then", item 2): a debris piece's sub-steps fall at the
 * instants the pieces stepped before it turned at, and the step's own calls come back to the instants its RK4 stages
 * turned at. A kept turn is the one forming it again would give: the same t, the same operations.
 */
const TURNS = 8;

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
  /** the last TURNS distinct finite t turned, each with its turn, the turn's transpose and its angle; `turnNext` is
   * the slot written next, `turnLast` the slot last asked */
  private readonly turnTs: number[] = new Array<number>(TURNS).fill(NaN);
  private readonly turnMs: Mat3[] = new Array<Mat3>(TURNS).fill(NANM);
  private readonly turnInvs: Mat3[] = new Array<Mat3>(TURNS).fill(NANM);
  private readonly turnAngles: number[] = new Array<number>(TURNS).fill(NaN);
  private turnNext = 0;
  private turnLast = 0;
  /**
   * The last place asked (W-L, Task 3, "Then", item 2): t and r, compared with Object.is; r turned to ITRF at t, the
   * turn's transpose, and what has been formed there so far (the geodetic place, the field, the density), each the
   * value forming it again would give. The step's calls ask one place for its height, field and air in turn.
   */
  private placeT = NaN;
  private placeX = NaN;
  private placeY = NaN;
  private placeZ = NaN;
  private placeKept = false;
  private placeP: Vec3 = NAN3();
  private placeInv: Mat3 = NANM;
  private placeG: Geodetic | null = null;
  private placeGravity = false;
  private placeGx = NaN;
  private placeGy = NaN;
  private placeGz = NaN;
  private placeDensity = false;
  private placeRho = NaN;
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
    const k = this.slot(t);
    return k >= 0 ? this.turnAngles[k] : gmst1982(utcToUt1(this.utc(t), this.eop(t).dut1));
  }

  /** The slot whose turn is t's, or −1 (never for a non-finite t, which is not kept). */
  private slot(t: number): number {
    if (t === this.turnTs[this.turnLast]) return this.turnLast;
    for (let k = 0; k < TURNS; k++) if (t === this.turnTs[k]) return (this.turnLast = k);
    return -1;
  }

  /** The kept matrix itself, not a copy (the flight turns at every force evaluation): shared and read-only, callers
   * never write into it. */
  turn(t: number): Mat3 {
    const kept = this.slot(t);
    if (kept >= 0) return this.turnMs[kept];
    if (!Number.isFinite(t)) return NANM;
    // the orientation once: `angle(t)` reads the same `eop(t)`
    const e = this.eop(t);
    const angle = gmst1982(utcToUt1(this.utc(t), e.dut1));
    const teme = ir();
    rz(angle, teme);
    const m = matMul(polarMotion(e.xp, e.yp), teme);
    const k = this.turnNext;
    this.turnNext = (k + 1) % TURNS;
    this.turnTs[k] = t;
    this.turnMs[k] = m;
    this.turnInvs[k] = matT(m);
    this.turnAngles[k] = angle;
    this.turnLast = k;
    return m;
  }

  /** turnᵀ at t, after `turn(t)`. */
  private back(t: number): Mat3 {
    const k = this.slot(t);
    return k >= 0 ? this.turnInvs[k] : NANM;
  }

  /** Make (t, r) the kept place: r turned at t (`matVec(turn(t), r)`) and the transpose `back(t)`. */
  private place(t: number, r: Vec3): void {
    if (this.placeKept && Object.is(t, this.placeT) && Object.is(r.x, this.placeX) && Object.is(r.y, this.placeY)
      && Object.is(r.z, this.placeZ)) return;
    // turn · r row by row, as density.ts forms it for the lifetime model
    this.placeP = matVec(this.turn(t), r);
    this.placeInv = this.back(t);
    this.placeT = t;
    this.placeX = r.x;
    this.placeY = r.y;
    this.placeZ = r.z;
    this.placeG = null;
    this.placeGravity = false;
    this.placeDensity = false;
    this.placeKept = true;
  }

  /** The kept place's geodetic place, `geodeticFromEcef` of the turned position, formed once. */
  private geodetic(): Geodetic {
    return (this.placeG ??= geodeticFromEcef(this.placeP));
  }

  gravity(t: number, r: Vec3): Vec3 {
    this.place(t, r);
    if (!this.placeGravity) {
      const g = matVec(this.placeInv, fieldAcceleration(EGM2008_20, this.placeP, 20, 20));
      this.placeGx = g.x;
      this.placeGy = g.y;
      this.placeGz = g.z;
      this.placeGravity = true;
    }
    return { x: this.placeGx, y: this.placeGy, z: this.placeGz };
  }

  height(t: number, r: Vec3): number {
    this.place(t, r);
    return this.geodetic().h;
  }

  density(t: number, r: Vec3): number {
    this.place(t, r);
    if (!this.placeDensity) {
      this.placeRho = this.air(t);
      this.placeDensity = true;
    }
    return this.placeRho;
  }

  /** The density at the kept place, its instant t. */
  private air(t: number): number {
    const g = this.geodetic();
    const h = g.h;
    if (Number.isNaN(h)) return NaN;
    if (h < MSIS_FROM) return atmosphere(h).rho;
    if (h >= TOP) return 0;
    return msisDensity(msisInputAt(this.placeP, g, this.utc(t), this.indices(t), this.scratch));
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
    this.place(t, r);
    const g = this.geodetic();
    return matVec(this.placeInv, ellipsoidNormal(g.lat, g.lon));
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

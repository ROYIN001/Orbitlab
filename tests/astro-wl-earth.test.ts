/**
 * The flight's Earth (plan S20-WL, Task 1; Task 2, item 5: src/physics/flight-earth.ts and src/physics/flight-data.ts),
 * against its references, as the interface defines it:
 *   - `astro-wl: the Earth-fixed turn`: `earth.turn(t)` is `framesAt(utc(t), eop(t)).temeToItrf` bit for bit, and ERFA's
 *     pom00 (s' = 0) . R3(gmst82) per element within 1e-14 (tests/fixtures/astro/wl/turn.json, make_turn.py);
 *   - `astro-wl: the table`: `earth.eop(t)` is the base's `eopAt` on the committed table bit for bit from 2019-01-01 to
 *     the table's last day, zero orientation (quality 'none') before, and held after (quality 'held');
 *   - `astro-wl: pads`: `padPosition` within 1e-6 m of ERFA gd2gc at the 20 sites and their four named pads, and
 *     `padPlaneLatitude` the geocentric latitude of that point, bit for bit (pads.json, make_pads.py);
 *   - `astro-wl: the vertical` (i): `earth.vertical(t, r)` within 1e-11 rad of the ellipsoid normal ERFA gc2gd gives at
 *     turn . r, turned back to TEME, at the states recorded at the base commit (vertical-states.json, vertical.json);
 *   - `astro-wl: the air`: `earth.density(t, r)` is `airDensity` (src/astro/propagate/density.ts) bit for bit from 86 to
 *     1,000 km, both routes given the same utc(t) and the same indices object and `tableEop`; below 86 km the table at
 *     the ellipsoidal height exactly; above 1,000 km 0 (samples.json); and the two boundaries themselves (added at Task
 *     1's review): h = earth.height(t, r) < 86 km the table, 86 km <= h < 1,000 km msisDensity(msisInputEarthFixed(turn . r,
 *     utc(t), indices(t), scratch)), h >= 1,000 km 0, at states whose height is exactly 86 km and 1,000 km and 1 mm either side;
 *   - `astro-wl: the indices`: FLIGHT_DATA's series is `measuredActivity(...)`'s on the committed files and its record is
 *     as the interface defines it; `earth.indices(t)` is `indicesAt` of that series.
 * Every case fails today: the modules do not exist yet.
 */
import { describe, expect, it } from 'vitest';
import { flightEarth, padPosition, padPlaneLatitude } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { framesAt, matT, matVec } from '../src/astro/base/frames';
import { eopAt, jd2, type EopTable, type Jd2 } from '../src/astro/base/time';
import { ecefFromGeodetic, geodeticFromEcef } from '../src/astro/base/geodesy';
import { airDensity, msisInputEarthFixed } from '../src/astro/propagate/density';
import { msisDensity, type MsisInput } from '../src/astro/propagate/msis';
import { indicesAt } from '../src/astro/propagate/activity';
import { EOP_TABLE, tableEop } from '../src/orbit/eop-table';
import { measuredActivity, type SolarDaily } from '../src/orbit/solar-activity';
import type { SpaceWeather } from '../src/provider/space-weather';
import { atmosphere } from '../src/physics/atmosphere';
import { SITES } from '../src/data/sites';
import type { Vec3 } from '../src/physics/vec3';
import EOP_FILE from '../public/data/earth-orientation.json';
import SW_FILE from '../public/data/space-weather.json';
import SOLAR from '../src/data/solar-daily.json';

// the fixtures' JSON, read as its tables are
const FIXTURES = import.meta.glob('./fixtures/astro/wl/{samples,turn,pads,vertical-states,vertical}.json', { import: 'default', eager: true }) as Record<string, any>;
const fixture = (name: string) => FIXTURES[`./fixtures/astro/wl/${name}`];
const SAMPLES = fixture('samples.json');
const TABLE: EopTable = EOP_FILE.data;
const FIRST_DAY = 2458484.5;   // 2019-01-01 0 h
const ZERO = { dut1: 0, xp: 0, yp: 0, quality: 'none' };
const v = (o: { x: number; y: number; z: number }): Vec3 => ({ x: o.x, y: o.y, z: o.z });
/** The angle between two vectors, rad, by atan2 (exact near 0). */
const angle = (a: Vec3, b: Vec3) => Math.atan2(
  Math.hypot(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x), a.x * b.x + a.y * b.y + a.z * b.z);
function halton(i: number, b: number): number {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}

describe('astro-wl: the Earth-fixed turn', () => {
  const TURN = fixture('turn.json');
  it('is framesAt\'s TEME-to-ITRF matrix bit for bit, and ERFA\'s pom00 . R3(gmst82) within 1e-14 per element', () => {
    expect(TURN.cases.filter((c: { era: string }) => c.era === 'table')).toHaveLength(25);
    expect(TURN.cases.filter((c: { era: string }) => c.era === 'before2019')).toHaveLength(5);
    for (const c of TURN.cases as { era: string; jd0: number; t: number; utc: [number, number]; temeToItrf: number[] }[]) {
      const earth = flightEarth(c.jd0, FLIGHT_DATA);
      const utc: Jd2 = earth.utc(c.t);
      expect(utc).toEqual({ a: c.utc[0], b: c.utc[1] });
      const m: number[] = [...earth.turn(c.t)];
      expect(m).toEqual([...framesAt(utc, earth.eop(c.t)).temeToItrf]);
      const worst = Math.max(...m.map((x, k) => Math.abs(x - c.temeToItrf[k])));
      expect(worst, `${c.era} jd0 ${c.jd0} t ${c.t}`).toBeLessThanOrEqual(1e-14);
    }
  });
});

describe('astro-wl: the table', () => {
  const T = SAMPLES.table as { inside: [number, number][]; firstDay: [number, number]; lastDay: [number, number];
    noonsOfSeptember2026: [number, number][]; before2019: [number, number][]; afterLastDay: [number, number][] };
  /** Two flight clocks for an instant [a, b]: a launch at a with t the rest, and a launch at `from` with t the whole. */
  const clocks = ([a, b]: [number, number], from: number) => [
    { earth: flightEarth(a, FLIGHT_DATA), t: b * 86400 },
    { earth: flightEarth(from, FLIGHT_DATA), t: ((a - from) + b) * 86400 },
  ];

  it('flies the one table of the app, src/orbit/eop-table.ts\'s EOP_TABLE', () => {
    expect(FLIGHT_DATA.eop).toBe(EOP_TABLE);
  });

  it('is the base\'s eopAt on the committed table, bit for bit, from 2019-01-01 to the table\'s last day', () => {
    const instants = [...T.inside, T.firstDay, T.lastDay, ...T.noonsOfSeptember2026];
    expect(T.inside).toHaveLength(400);
    expect(T.noonsOfSeptember2026).toHaveLength(30);
    for (const x of instants) {
      for (const { earth, t } of clocks(x, FIRST_DAY)) {
        const utc: Jd2 = earth.utc(t);
        const e = earth.eop(t);
        expect(e).toEqual(eopAt(TABLE, utc));
        expect(e.quality).toBe('data');
        // the numbers are those of src/orbit/eop-table.ts's tableEop (the interface)
        const te = tableEop(utc);
        expect([e.dut1, e.xp, e.yp]).toEqual([te.dut1, te.xp, te.yp]);
      }
    }
  });

  it('is zero orientation before 2019-01-01', () => {
    expect(T.before2019).toHaveLength(10);
    for (const x of T.before2019) for (const { earth, t } of clocks(x, 2435839.5)) expect(earth.eop(t)).toEqual(ZERO);
  });

  it('holds the last day\'s values after it, as held', () => {
    expect(T.afterLastDay).toHaveLength(10);
    for (const x of T.afterLastDay) {
      for (const { earth, t } of clocks(x, FIRST_DAY)) {
        const e = earth.eop(t);
        expect(e).toEqual(eopAt(TABLE, earth.utc(t)));
        expect(e.quality).toBe('held');
      }
    }
  });
});

describe('astro-wl: pads', () => {
  const PADS = fixture('pads.json');
  it('places the 20 sites and their four named pads on WGS-84 within 1e-6 m of ERFA, the plane\'s latitude geocentric', () => {
    expect(SITES).toHaveLength(20);
    expect(PADS.rows).toHaveLength(24);
    for (const row of PADS.rows as { site: string; pad: string | null; latitude: number; longitude: number; altitude: number; itrf: number[] }[]) {
      const site = SITES.find((s) => s.id === row.site)!;
      const pad = row.pad === null ? site : site.pads!.find((p) => p.id === row.pad)!;
      // the fixture's inputs are the catalogue's
      expect([pad.latitude, pad.longitude, site.altitude]).toEqual([row.latitude, row.longitude, row.altitude]);
      const where = { latitude: pad.latitude, longitude: pad.longitude, altitude: site.altitude };
      const p: Vec3 = padPosition(where);
      expect(Math.hypot(p.x - row.itrf[0], p.y - row.itrf[1], p.z - row.itrf[2]), `${row.site} ${row.pad}`).toBeLessThanOrEqual(1e-6);
      expect(Object.is(padPlaneLatitude(where), Math.atan2(p.z, Math.hypot(p.x, p.y))), `${row.site} ${row.pad}`).toBe(true);
    }
    expect(SITES.reduce((n, s) => n + 1 + (s.pads?.length ?? 0), 0)).toBe(24);
  });
});

describe('astro-wl: the vertical', () => {
  const STATES = fixture('vertical-states.json');
  const NORMALS = fixture('vertical.json');
  it('(i) is the ellipsoid normal at turn . r, turned to TEME, within 1e-11 rad at the recorded ascents', () => {
    expect(STATES.flights.map((f: { case: string }) => f.case)).toEqual(['vegac/sso/50', 'protonm/gto/50', 'pslvxl/sso/50']);
    let n = 0;
    STATES.flights.forEach((fl: { case: string; jd0: number; states: { t: number; r: Vec3 }[] }, k: number) => {
      const ref = NORMALS.flights[k];
      expect([ref.case, ref.jd0, ref.normals.length]).toEqual([fl.case, fl.jd0, fl.states.length]);
      const earth = flightEarth(fl.jd0, FLIGHT_DATA);
      fl.states.forEach((s, j) => {
        const want = ref.normals[j];
        expect(want.t).toBe(s.t);
        const got: Vec3 = earth.vertical(s.t, v(s.r));
        expect(angle(got, { x: want.normal[0], y: want.normal[1], z: want.normal[2] }), `${fl.case} t ${s.t}`).toBeLessThanOrEqual(1e-11);
        n++;
      });
    });
    expect(n).toBe(65);
  });
});

describe('astro-wl: the air', () => {
  const A = SAMPLES.air as { halton: { bases: number[]; start: number; count: number }; height: [number, number]; sinLat: [number, number];
    lon: [number, number]; utc: [number, number]; launchOffset: [number, number] };
  const B = SAMPLES.airBands as { halton: { bases: number[]; start: number; count: number }; below: [number, number]; above: [number, number];
    sinLat: [number, number]; lon: [number, number]; utc: [number, number] };
  /** State i of a sequence: the ITRF point at that height, latitude and longitude, turned to TEME at the instant u. */
  const state = (i: number, h: [number, number], s: [number, number], l: [number, number], u: [number, number]) => {
    const height = h[0] + (h[1] - h[0]) * halton(i, 2);
    const lat = Math.asin(s[0] + (s[1] - s[0]) * halton(i, 3));
    const lon = l[0] + (l[1] - l[0]) * halton(i, 5);
    const jd = u[0] + (u[1] - u[0]) * halton(i, 7);
    const utc = jd2(jd);
    const r = matVec(matT(framesAt(utc, tableEop(utc)).temeToItrf), ecefFromGeodetic(lat, lon, height));
    return { r, jd };
  };

  it('is the lifetime model\'s airDensity, bit for bit, from 86 to 1,000 km, at two flight clocks', { timeout: 120_000 }, () => {
    expect(A.halton.bases).toEqual([2, 3, 5, 7, 11]);
    expect([A.halton.start, A.halton.count]).toEqual([1, 10000]);
    const fromFirstDay = flightEarth(FIRST_DAY, FLIGHT_DATA);
    const misses: string[] = [];
    let compared = 0;
    for (let i = A.halton.start; i < A.halton.start + A.halton.count; i++) {
      const { r, jd } = state(i, A.height, A.sinLat, A.lon, A.utc);
      const offset = A.launchOffset[0] + (A.launchOffset[1] - A.launchOffset[0]) * halton(i, 11);
      for (const [earth, t] of [[fromFirstDay, (jd - FIRST_DAY) * 86400], [flightEarth(jd - offset / 86400, FLIGHT_DATA), offset]] as const) {
        const utc: Jd2 = earth.utc(t);
        const indices = earth.indices(t);
        const got: number = earth.density(t, r), want = airDensity([r.x, r.y, r.z], utc, indices, tableEop);
        compared++;
        if (!Object.is(got, want)) misses.push(`state ${i} t ${t}: ${got} against ${want}`);
      }
    }
    expect(compared).toBe(20000);
    expect({ differing: misses.length, first: misses.slice(0, 10) }).toEqual({ differing: 0, first: [] });
  });

  it('is the table at the ellipsoidal height below 86 km, exactly, and 0 above 1,000 km', () => {
    expect([B.halton.start, B.halton.count]).toEqual([1, 2000]);
    const earth = flightEarth(FIRST_DAY, FLIGHT_DATA);
    const misses: string[] = [];
    for (let i = B.halton.start; i < B.halton.start + B.halton.count; i++) {
      for (const band of [B.below, B.above]) {
        const { r, jd } = state(i, band, B.sinLat, B.lon, B.utc);
        const t = (jd - FIRST_DAY) * 86400;
        const h = geodeticFromEcef(matVec(framesAt(earth.utc(t), earth.eop(t)).temeToItrf, r)).h;
        const want = band === B.below ? atmosphere(h).rho : 0;
        const got: number = earth.density(t, r);
        if (!Object.is(got, want)) misses.push(`${band === B.below ? 'below' : 'above'} ${i}: h ${h}, ${got} against ${want}`);
      }
    }
    expect({ differing: misses.length, first: misses.slice(0, 10) }).toEqual({ differing: 0, first: [] });
  });

  /**
   * The boundaries themselves (added at Task 1's review; the interface's `density`): with h = earth.height(t, r), the table
   * for h < 86 km, NRLMSISE-00 for 86 km <= h < 1,000 km, 0 for h >= 1,000 km. The states are found through earth.height
   * itself: a bisection on the radius along a fixed TEME direction brackets the boundary, then a bisection on the
   * smallest component of the state, stepped one double at a time outward (each step moves h by far less than its
   * quantum, about 9.3e-10 m), gives two states one double apart, the lower with h < H and the upper with h >= H; the
   * upper is mostly at exactly H. The points and the wrong comparison each one catches:
   *   - exactly 86 km (h === 86,000): NRLMSISE-00. Catches `h <= 86 km` for the table (`h > 86 km` for NRLMSISE-00);
   *   - one double under 86 km (h < 86,000, one quantum below): the table. Catches a cut below 86 km by any amount, and a
   *     height or cut rounded before it is compared;
   *   - 86 km - 1 mm the table and 86 km + 1 mm NRLMSISE-00: a cut within a millimetre of 86 km, where the exact state
   *     is not found, and a height other than the ellipsoidal one;
   *   - exactly 1,000 km (h === 1,000,000): 0. Catches `h > 1,000 km` for 0 (`h <= 1,000 km` keeps the air), today's
   *     airDensity's form (`alt * 1000 > TOP_OF_ATMOSPHERE`) at that height;
   *   - one double under 1,000 km: NRLMSISE-00. Catches a cut below 1,000 km by any amount, and a rounded height or cut;
   *   - 1,000 km - 1 mm NRLMSISE-00 and 1,000 km + 1 mm 0: a cut within a millimetre, and airDensity's top at 2,500 km.
   * Where no state gives exactly H (the height is not strictly monotone in the last bits), the two doubles either side
   * stand in for it; the case asks for at least one exact state per boundary, so that `<` against `<=` is decided.
   * NRLMSISE-00 is formed as the interface forms it: msisDensity(msisInputEarthFixed(turn . r, utc(t), indices(t), scratch)),
   * turn . r row by row (frames.ts's matVec, density.ts:73-78's order), not airDensity, which may take the other model
   * at 86 km.
   */
  it('takes the table below 86 km, NRLMSISE-00 from 86 km to below 1,000 km and 0 from 1,000 km, at the boundaries themselves', () => {
    const LOW = 86e3, HIGH = 1e6;
    const bits = new Float64Array(1), word = new BigInt64Array(bits.buffer);
    /** x moved n doubles away from zero (x not 0). */
    const outward = (x: number, n: number) => { bits[0] = x; word[0] += BigInt(n); return bits[0]; };
    const scratch: MsisInput = { doy: 1, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 };
    const jdOf = (iso: string) => Date.parse(iso) / 86400000 + 2440587.5;
    const clocks: [ReturnType<typeof flightEarth>, number][] = [
      [flightEarth(FIRST_DAY, FLIGHT_DATA), 0.25 * 86400],
      [flightEarth(FIRST_DAY, FLIGHT_DATA), 106_649_568],   // 1,234.37 days on
      [flightEarth(jdOf('2026-09-15T00:00:00Z'), FLIGHT_DATA), 4000.5],
    ];
    // TEME directions (not normalised): near the equator, at about 60 deg north and at about 53 deg south
    const directions: Vec3[] = [{ x: 0.86, y: 0.5, z: 0.017 }, { x: 0.012, y: -0.5, z: 0.866 }, { x: -0.6, y: -0.003, z: -0.8 }];
    const misses: string[] = [];
    const exact: Record<number, number> = { [LOW]: 0, [HIGH]: 0 };
    for (const [earth, t] of clocks) {
      const h = (r: Vec3): number => earth.height(t, r);
      const want = (r: Vec3): number => {
        const height = h(r);
        if (height < LOW) return atmosphere(height).rho;
        if (height < HIGH) return msisDensity(msisInputEarthFixed(matVec(earth.turn(t), r), earth.utc(t), earth.indices(t), scratch));
        return 0;
      };
      /** The state's density against the interface's; `placed` says the state is where the search meant it. */
      const check = (what: string, r: Vec3, placed: (height: number) => boolean) => {
        const height = h(r);
        expect(placed(height), `${what}: h ${height}`).toBe(true);
        const model = height < LOW ? 'the table' : height < HIGH ? 'NRLMSISE-00' : '0';
        const got: number = earth.density(t, r), w = want(r);
        if (!Object.is(got, w)) misses.push(`${what} (h ${height}, ${model}): ${got} against ${w}`);
      };
      for (const dir of directions) {
        const along = (rho: number): Vec3 => ({ x: rho * dir.x, y: rho * dir.y, z: rho * dir.z });
        /** The radii one double apart either side of height H along dir: [lo, hi] with h(lo) < H <= h(hi). */
        const bracket = (H: number): [number, number] => {
          let lo = 6.0e6, hi = 1.0e7;
          expect(h(along(lo)) < H && h(along(hi)) >= H).toBe(true);
          for (;;) {
            const mid = (lo + hi) / 2;
            if (mid === lo || mid === hi) return [lo, hi];
            if (h(along(mid)) < H) lo = mid; else hi = mid;
          }
        };
        for (const H of [LOW, HIGH]) {
          const where = `t ${t} jd0 ${earth.jd0} dir ${JSON.stringify(dir)} H ${H}`;
          // the boundary: from the state under it, step its smallest component outward one double at a time
          const r0 = along(bracket(H)[0]);
          const key = (['x', 'y', 'z'] as const).reduce((a, b) => (Math.abs(r0[b]) < Math.abs(r0[a]) ? b : a));
          const stepped = (n: number): Vec3 => ({ ...r0, [key]: outward(r0[key], n) });
          let n = 1;
          while (h(stepped(n)) < H) { n *= 2; expect(n, where).toBeLessThan(2 ** 40); }
          let a = 0, b = n;
          while (b - a > 1) { const c = Math.floor((a + b) / 2); if (h(stepped(c)) < H) a = c; else b = c; }
          const under = stepped(a), upper = stepped(b);
          check(`${where}: one double under`, under, (x) => x < H);
          if (h(upper) === H) { exact[H]++; check(`${where}: exactly`, upper, (x) => x === H); }
          else check(`${where}: one double over`, upper, (x) => x > H);
          // one millimetre either side
          check(`${where}: 1 mm under`, along(bracket(H - 1e-3)[0]), (x) => x < H - 1e-3);
          check(`${where}: 1 mm over`, along(bracket(H + 1e-3)[1]), (x) => x >= H + 1e-3);
        }
      }
    }
    expect(exact[LOW], 'states at exactly 86 km').toBeGreaterThan(0);
    expect(exact[HIGH], 'states at exactly 1,000 km').toBeGreaterThan(0);
    expect({ differing: misses.length, first: misses.slice(0, 10) }).toEqual({ differing: 0, first: [] });
  });
});

describe('astro-wl: the indices', () => {
  const measured = measuredActivity(SOLAR as SolarDaily, SW_FILE.data as unknown as SpaceWeather, 'expected');
  it('(i) FLIGHT_DATA flies the measured and forecast series of the committed files, and records them', () => {
    expect(FLIGHT_DATA.activity).toEqual(measured.series);
    const lastDay = new Date(Date.parse(`${TABLE.from}T00:00:00Z`) + (TABLE.dut1.length - 1) * 86400000).toISOString().slice(0, 10);
    expect(FLIGHT_DATA.record).toEqual({
      eopAsOf: EOP_FILE.asOf, eopLastDay: lastDay, activityLastMeasured: measured.measuredTo, spaceWeatherAsOf: SW_FILE.asOf,
    });
    // the committed files' values, as the interface names them
    expect([lastDay, measured.measuredTo]).toEqual(['2027-10-02', '2026-09-25']);
  });

  it('(ii) earth.indices(t) is indicesAt of that series at the fleet\'s lift-off and at 20 dates of 1957 to 2030', () => {
    const I = SAMPLES.indices as { liftoff: [number, number]; dates: [number, number][] };
    expect(I.dates).toHaveLength(20);
    for (const [a, b] of [I.liftoff, ...I.dates]) {
      for (const [jd0, t] of [[a, b * 86400], [a + b - 0.25, 21600]]) {
        const earth = flightEarth(jd0, FLIGHT_DATA);
        const utc: Jd2 = earth.utc(t);
        expect(earth.indices(t), `${a} ${b}`).toEqual(indicesAt(measured.series, utc.a + utc.b));
      }
    }
  });
});

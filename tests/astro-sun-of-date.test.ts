/**
 * `astro: the Sun of date` (plan S20-WL, Task 1; Task 2, item 4: src/astro/base/ltan.ts).
 *   - `sunOfDate(utc, eop)` within 0.0022° of Skyfield's geometric Sun (DE421; not the apparent Sun, 0.0078° away)
 *     turned to Skyfield's TEME, at the 1,688 instants of refs 4a, 1957 to 2049, with the committed table from 2019 and
 *     zero orientation before (`tableEop`): tests/fixtures/astro/wl/sun.json, make_sun.py. Pre-check A section 3:
 *     0.002133°, set by the base's Sun model.
 *   - The cheap route, `sunTrack(tableEop)`, within 1e-10 rad of `sunOfDate(·, tableEop(·))` at 10,000 instants seeded
 *     uniform in 1990 to 2060 whose four nodes lie between the same two steps of TAI - UTC, and within 3e-7 rad at one
 *     instant in each of the 37 hours around the leap seconds of 1990 to 2017 (samples.json). Pre-check A: 7.6e-12 rad
 *     and 2.06e-7 rad; a linear route gives 2.5e-9 rad.
 *   - `earth.sun(t)` is `sunOfDate(utc(t), eop(t))` bit for bit.
 * It fails today: the module does not exist yet.
 */
import { describe, expect, it } from 'vitest';
import { sunOfDate, sunTrack } from '../src/astro/base/ltan';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { tableEop } from '../src/orbit/eop-table';
import type { Jd2 } from '../src/astro/base/time';
import type { V3 } from '../src/astro/base/geodesy';

// the fixtures' JSON, read as its tables are
const FIXTURES = import.meta.glob('./fixtures/astro/wl/{sun,samples}.json', { import: 'default', eager: true }) as Record<string, any>;
const fixture = (name: string) => FIXTURES[`./fixtures/astro/wl/${name}`];
const SUN = fixture('sun.json');
const TRACK = fixture('samples.json').sunTrack as { quiet: [number, number][]; leapHours: [number, number][] };
const DEG = 180 / Math.PI;
/** The angle between two vectors, rad, by atan2 (exact near 0). */
const angle = (a: V3, b: V3) => Math.atan2(
  Math.hypot(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x), a.x * b.x + a.y * b.y + a.z * b.z);
const jd = ([a, b]: [number, number]): Jd2 => ({ a, b });

describe('astro: the Sun of date', () => {
  it('is within 0.0022° of Skyfield\'s geometric Sun in Skyfield\'s TEME, at the 1,688 instants of 1957 to 2049', () => {
    expect(SUN.rows).toHaveLength(1688);
    let worst = 0, at = '';
    for (const r of SUN.rows as { ms: number; utc: [number, number]; teme: number[] }[]) {
      const utc = jd(r.utc);
      const s: V3 = sunOfDate(utc, tableEop(utc));
      const d = angle(s, { x: r.teme[0], y: r.teme[1], z: r.teme[2] }) * DEG;
      if (!(d <= worst)) { worst = d; at = new Date(r.ms).toISOString(); }
    }
    expect(worst, `at ${at}`).toBeLessThanOrEqual(0.0022);
  });

  it('the cheap route is within 1e-10 rad away from the leap seconds, and 3e-7 rad in the hours around them', () => {
    expect(TRACK.quiet).toHaveLength(10000);
    expect(TRACK.leapHours).toHaveLength(37);
    const cheap: (utc: Jd2) => V3 = sunTrack(tableEop);
    for (const [instants, bound] of [[TRACK.quiet, 1e-10], [TRACK.leapHours, 3e-7]] as const) {
      let worst = 0, at: [number, number] = [NaN, NaN];
      for (const x of instants) {
        const utc = jd(x);
        const d = angle(cheap(utc), sunOfDate(utc, tableEop(utc)));
        if (!(d <= worst)) { worst = d; at = x; }
      }
      expect(worst, `bound ${bound} rad, worst at [${at}]`).toBeLessThanOrEqual(bound);
    }
  });

  it('earth.sun(t) is sunOfDate(utc(t), eop(t)), bit for bit', () => {
    const named = (SUN.rows as { name: string | null; utc: [number, number] }[]).filter((r) => r.name !== null);
    expect(named).toHaveLength(9);
    for (const r of named) {
      const earth = flightEarth(r.utc[0] + r.utc[1], FLIGHT_DATA);
      for (const t of [0, 1234.5, 86400, 259200.25]) {
        const want = sunOfDate(earth.utc(t), earth.eop(t));
        expect(earth.sun(t), `${r.name} t ${t}`).toEqual(want);
      }
    }
  });
});

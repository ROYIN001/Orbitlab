/**
 * `astro-wl: one LTAN` (plan S20-WL, Task 1; Task 2, item 4: src/astro/base/ltan.ts), its parts (i) and (ii); part (iii),
 * Orbit's and Launch's own functions on it, travels with group (f).
 *   (i) `ltanOfRaan(raanForLtan(h, utc, e), utc, e) = h` within 1e-9 h, e = eop-table.ts's `tableEop(utc)`;
 *   (ii) the Sun's right ascension `raanForLtan` uses (its value at h = 12) within 0.0022°/cos δ of Skyfield's TEME right
 *        ascension of the geometric Sun, δ its declination, at the 1,688 instants of refs 4a (sun.json, make_sun.py).
 *        Pre-check A section 4: 0.002065° (6.5 % under); without the cos δ 0.002187°.
 * It fails today: the module does not exist yet.
 */
import { describe, expect, it } from 'vitest';
import { ltanOfRaan, raanForLtan } from '../src/astro/base/ltan';
import { tableEop } from '../src/orbit/eop-table';
import type { Jd2 } from '../src/astro/base/time';

type Row = { ms: number; utc: [number, number]; ra: number; dec: number };
const ROWS = Object.values(import.meta.glob('./fixtures/astro/wl/sun.json', { import: 'default', eager: true }) as Record<string, { rows: Row[] }>)[0].rows;
const DEG = 180 / Math.PI;
const wrapPi = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
/** Local times of the node through the day, hours, away from 0 h and 24 h where the round trip wraps. */
const HOURS = [0.25, 3, 6, 9.5, 10.5, 12, 13.5, 18, 22.5, 23.75];

describe('astro-wl: one LTAN', () => {
  it('(i) a local time\'s node gives that local time back, within 1e-9 h', () => {
    expect(ROWS).toHaveLength(1688);
    let worst = 0, at = '';
    for (const r of ROWS) {
      const utc: Jd2 = { a: r.utc[0], b: r.utc[1] };
      const e = tableEop(utc);
      for (const h of HOURS) {
        const raan: number = raanForLtan(h, utc, e);
        expect(raan >= 0 && raan < 2 * Math.PI, `node ${raan}`).toBe(true);
        const back: number = ltanOfRaan(raan, utc, e);
        const d = Math.abs(back - h);
        if (!(d <= worst)) { worst = d; at = `${new Date(r.ms).toISOString()} at ${h} h`; }
      }
    }
    expect(worst, at).toBeLessThanOrEqual(1e-9);
  });

  it('(ii) the Sun\'s right ascension it uses is within 0.0022°/cos δ of Skyfield\'s geometric Sun in TEME', () => {
    let worst = 0, at = '';
    for (const r of ROWS) {
      const utc: Jd2 = { a: r.utc[0], b: r.utc[1] };
      const ra: number = raanForLtan(12, utc, tableEop(utc));
      const d = Math.abs(wrapPi(ra - r.ra)) * Math.cos(r.dec) * DEG;
      if (!(d <= worst)) { worst = d; at = new Date(r.ms).toISOString(); }
    }
    expect(worst, `at ${at}`).toBeLessThanOrEqual(0.0022);
  });
});

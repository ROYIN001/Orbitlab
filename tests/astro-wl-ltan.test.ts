/**
 * `astro-wl: one LTAN` (plan S20-WL, Task 1; Task 2, item 4: src/astro/base/ltan.ts), its parts (i) and (ii); part (iii),
 * Orbit's and Launch's own functions on it, travels with group (f) (Task 3 (f), "The Sun and LTAN", 3.ข).
 *   (i) `ltanOfRaan(raanForLtan(h, utc, e), utc, e) = h` within 1e-9 h, e = eop-table.ts's `tableEop(utc)`;
 *   (ii) the Sun's right ascension `raanForLtan` uses (its value at h = 12) within 0.0022°/cos δ of Skyfield's TEME right
 *        ascension of the geometric Sun, δ its declination, at the 1,688 instants of refs 4a (sun.json, make_sun.py).
 *        Pre-check A section 4: 0.002065° (6.5 % under); without the cos δ 0.002187°.
 *   (iii) Orbit's `raanForLocalTime(h, jd)` (src/orbit/kepler.ts) equals `raanForLtan(h, u, tableEop(u))` with
 *        u = { a: jd, b: 0 }, and `resolveTarget`'s node for `raanMode 'ltan'` (src/physics/mission.ts) equals
 *        `raanForLtan(h, u, tableEop(u))` with u = { a: julianDate(launchTime), b: 0 }, bit for bit (the interface, "LTAN
 *        takes the table, everywhere": one LTAN has one answer on every page and in every worker), at the same 1,688
 *        instants and local times; and Orbit's `nodeLocalTime(raan, jd)` equals `ltanOfRaan(raan, u, tableEop(u))` with
 *        u = { a: jd, b: 0 }, bit for bit, at those instants for the node resolveTarget gives from each site (§6,
 *        "Deletions": it becomes a call of `ltanOfRaan`).
 * (i) and (ii) fail today because the module does not exist yet; (iii) also because today there are two Suns, the mean
 * Sun of Orbit's functions and the almanac's true Sun of Launch's `raanFromLtan`.
 */
import { describe, expect, it } from 'vitest';
import { ltanOfRaan, raanForLtan } from '../src/astro/base/ltan';
import { tableEop } from '../src/orbit/eop-table';
import { nodeLocalTime, raanForLocalTime } from '../src/orbit/kepler';
import { resolveTarget } from '../src/physics/mission';
import { julianDate } from '../src/physics/orbital';
import { orbitById } from '../src/data/orbits';
import { SITES, siteById } from '../src/data/sites';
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

  it('(iii) Orbit\'s raanForLocalTime and nodeLocalTime and resolveTarget\'s node for raanMode \'ltan\' are raanForLtan and ltanOfRaan on the table, bit for bit', () => {
    // Launch's sun-synchronous preset at each local time, from two sites (the site sets the inclination, not the node):
    // Vandenberg, a southbound SSO site, and the catalogue's first
    const sso = orbitById('sso');
    const sites = [siteById('vandenberg'), SITES[0]];
    let orbitOff = 0, launchOff = 0, localOff = 0, checked = 0, firstOrbit = '', firstLaunch = '', firstLocal = '';
    for (const r of ROWS) {
      const launchTime = new Date(r.ms);
      const jd = julianDate(launchTime);
      const u: Jd2 = { a: jd, b: 0 };
      const e = tableEop(u);
      for (const h of HOURS) {
        const want: number = raanForLtan(h, u, e);
        const orbit = raanForLocalTime(h, jd);
        if (orbit !== want) {
          orbitOff++;
          if (!firstOrbit) firstOrbit = `raanForLocalTime(${h}, ${jd}) = ${orbit}, raanForLtan ${want} (${launchTime.toISOString()})`;
        }
        for (const site of sites) {
          const node = resolveTarget({ ...sso, raanMode: 'ltan', ltan: h }, site, launchTime).raan;
          if (node !== want) {
            launchOff++;
            if (!firstLaunch) firstLaunch = `resolveTarget's node ${node} at ${h} h from ${site.id}, raanForLtan ${want} (${launchTime.toISOString()})`;
          }
          // Orbit's local time of that node
          const local = nodeLocalTime(node!, jd), back: number = ltanOfRaan(node!, u, e);
          if (local !== back) {
            localOff++;
            if (!firstLocal) firstLocal = `nodeLocalTime(${node}, ${jd}) = ${local}, ltanOfRaan ${back} (${site.id}, ${h} h, ${launchTime.toISOString()})`;
          }
          checked++;
        }
      }
    }
    expect(checked).toBe(ROWS.length * HOURS.length * sites.length);
    expect(orbitOff, firstOrbit).toBe(0);
    expect(launchOff, firstLaunch).toBe(0);
    expect(localOff, firstLocal).toBe(0);
    // 3.3 s on an idle machine, 2.9 to 5.5 s on CI; W-L: the flights cost about seven times what they did (the owner's answer of 2026-12-11)
  }, 30_000);
});

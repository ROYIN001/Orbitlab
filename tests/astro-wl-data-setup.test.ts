/**
 * `astro-wl: the suite's setup flies the flight's data` (plan S20-WL, Task 1, group (a)'s check commit; Task 1's review,
 * ruling 1). The default suite's setup (vite.config.ts `test.setupFiles`) imports src/physics/flight-data.ts, which
 * registers FLIGHT_DATA as the default (`defaultEarthData()`), so that a test file that never imports the data flies
 * it all the same, and the re-record pins the committed files' values, not TABLE_DATA's.
 *
 * This file must not import flight-data.ts, directly or through anything but the setup: it imports the simulation,
 * which the page reaches and which therefore does not reach the data (tests/astro-wl-data-reach.test.ts), and it
 * holds its own imports to that. The record is compared with the committed files' values as the interface defines the
 * four fields (tests/astro-wl-data-record.test.ts's COMMITTED, repeated here so as not to import that file), not with
 * FLIGHT_DATA itself.
 *
 * It fails today: no flight has a data record (group (a)), and no setup imports the data.
 */
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { orbitById } from '../src/data/orbits';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE } from '../src/physics/defaults';
import type { MissionConfig } from '../src/types';
import EOP_FILE from '../public/data/earth-orientation.json';
import SW_FILE from '../public/data/space-weather.json';

/** The committed files' record, as tests/astro-wl-data-record.test.ts's COMMITTED. */
const COMMITTED = {
  eopAsOf: EOP_FILE.asOf, eopLastDay: '2027-10-02', activityLastMeasured: '2026-09-25', spaceWeatherAsOf: SW_FILE.asOf,
};
const cfg = (): MissionConfig => ({
  vehicleId: 'falcon9', satelliteId: 'starlink', siteId: 'cape', orbit: orbitById('iss'),
  launchTime: new Date(Date.UTC(2026, 8, 15, 12, 0, 0)),
  guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false,
});
// this file's own text, read with node's fs as tests/astro-wl-data-reach.test.ts loads it (no @types/node here; a glob
// leaves out the file that makes it)
const load = (id: string): Promise<unknown> => import(/* @vite-ignore */ id);
const { readFileSync } = (await load('node:fs')) as { readFileSync(path: URL, encoding: 'utf8'): string };
const SELF = readFileSync(new URL(import.meta.url), 'utf8');

describe('astro-wl: the suite\'s setup flies the flight\'s data', () => {
  it('this file imports nothing of src/physics/flight-data.ts', () => {
    const specifiers = [...SELF.matchAll(/^\s*import\s[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);
    expect(specifiers.length).toBeGreaterThanOrEqual(6);
    expect(specifiers.filter((s) => s.includes('flight-data'))).toEqual([]);
    // and no dynamic import of a module named in the text (the one above loads node's fs)
    expect(/\bimport\(\s*['"`]/.test(SELF)).toBe(false);
  });

  it('a headless Simulation built without data flies the committed files\' record', () => {
    const sim = new Simulation(cfg(), { headless: true });
    expect(sim.dataRecord).toEqual(COMMITTED);
    expect(sim.earth.record).toEqual(COMMITTED);
  });
});

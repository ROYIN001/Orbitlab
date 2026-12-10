/**
 * W-O's propagator, its front (`propagate` of src/astro/propagate, the function the app calls), on the lifetime
 * cases of docs/development/plan/S20-WO.md, section 7, Task 1 ("mean: today's lifetimes" and "The lifetime fixture"),
 * written before the module existed.
 *
 * tests/fixtures/astro/propagate/lifetimes.json holds nineteen requests as the app's callers build them, with
 * today's answers (made by make_lifetimes.mjs beside it from a worktree of the base commit). Each request is handed
 * to the front with the epoch as a two-part UTC date, the state as TEME, no Earth orientation (zero, as the app's
 * callers will run) and no `tolerance`.
 *
 * - The sixteen mean cases that come down: the lifetime within 0.02 % of today's plus the case's noise floor
 *   (tests/fixtures/astro/evidence/wo-lifetimes/tables.txt, Table 2, last column, in per cent, written here as
 *   literals). M08, which stays up: the end semi-major axis within 0.05 m and the node within 0.05° of today's.
 * - M17, the ballistic fit: within 1e-4 relative of today's 0.009185425276 m²/kg (Table 1 gave 0.009366074979). It reads the measured
 *   activity from its home after Task 3 (src/orbit/solar-activity.ts), so it fails until Task 3 has moved the
 *   loaders and switched ballistic.ts.
 * - C01 and C02 (Cowell): run and printed for the re-record table, not asserted.
 *
 * RE-RECORDED 2026-12-04 by PA-P (the mean-element fix of the S20 audit follow-up; the owner's signature of
 * docs/development/reports/PA-P-rerecord-2.md, rows 1 to 18, measured on the frozen source `8fbfc50`): "today's"
 * answers of the seventeen mean cases in lifetimes.json are now PA-P's (the sixteen lifetimes move by −21.65 % to
 * +13.74 % from the base commit's; M08's end state by −12.06 m and 27.19° of node, J2's second-order node rate over
 * 25 years), and M17's B is 0.009185425276 m²/kg (−1.929 % from 0.009366074979). The bounds are unchanged. C01 and
 * C02 are as recorded before.
 */
import { describe, expect, it } from 'vitest';
import { propagate } from '../src/astro/propagate';
import { jd2 } from '../src/astro/base/time';
import { ballisticFromSets } from '../src/orbit/ballistic';
import { elementsFromRecord } from '../src/orbit/omm';
import type { OmmRecord } from '../src/provider/satellites';
import spheres from './fixtures/space-weather/spheres.json';
import HISTORY from '../src/data/solar-daily.json';
import lifetimes from './fixtures/astro/propagate/lifetimes.json';

type V3 = [number, number, number];
interface Indices { f107: number; f107a: number; ap: number }
interface DailyActivity { from: number; f107: number[]; f107a: number[]; ap: number[] }
interface OrbitSample { t: number; a: number; e: number; i: number; raan: number; argp: number; perigeeAlt: number; apogeeAlt: number }
interface StoredCase {
  id: string; from: string;
  request: {
    r0: number[]; v0: number[]; jd0: number;
    options: {
      method: 'mean' | 'cowell'; duration: number; samples?: number; untilDown?: boolean;
      forces: { j2: boolean; j3j4: boolean; drag: boolean; sun: boolean; moon: boolean; srp: boolean; activity: string };
      spacecraft: { mass: number; area: number; cd: number; cr: number };
    };
  };
  answer: { lifetime: number | null; steps: number; last: OrbitSample };
}
interface Fixture { base: string; activities: Record<string, Indices | DailyActivity>; cases: StoredCase[] }
interface Result { samples: OrbitSample[]; lifetime: number | null; steps: number }

const FIXTURE = lifetimes as unknown as Fixture;
const byId = (id: string): StoredCase => {
  const c = FIXTURE.cases.find((x) => x.id === id);
  if (!c) throw new Error(`no case ${id}`);
  return c;
};
const v3 = (a: number[]): V3 => [a[0], a[1], a[2]];

/**
 * What each stored request's state is (S20-audit-followup §3.2, PA-P Task 2): the design, lifetime-search and
 * element-set requests hand a Kepler state of mean elements; M11 (the lifetime dialog's hand-off), M18 (a state
 * after a burn), C01 and C02 (SGP4's output) a physical one.
 */
const NATURE: Record<string, 'osculating' | 'mean'> = {
  M01: 'mean', M02: 'mean', M03: 'mean', M04: 'mean', M05: 'mean', M06: 'mean', M07: 'mean', M08: 'mean', M09: 'mean', M10: 'mean',
  M12: 'mean', M13: 'mean', M14: 'mean', M15: 'mean', M16: 'mean', M11: 'osculating', M18: 'osculating', C01: 'osculating', C02: 'osculating',
};

/** The stored request through the front: epoch as Jd2 (UTC), state as TEME, no `eop`, no `tolerance`. */
function run(c: StoredCase): Result {
  const { r0, v0, jd0, options } = c.request;
  const activity = FIXTURE.activities[options.forces.activity];
  if (!activity) throw new Error(`${c.id}: no activity ${options.forces.activity}`);
  return propagate(v3(r0), v3(v0), jd2(jd0), {
    method: options.method, state: NATURE[c.id], duration: options.duration, samples: options.samples, untilDown: options.untilDown,
    forces: { ...options.forces, activity }, spacecraft: { ...options.spacecraft },
  });
}

/** Table 2 of wo-lifetimes/tables.txt, last column: each case's noise floor, per cent of its lifetime. */
const FLOOR_PERCENT: Record<string, number> = {
  M01: 7.41e-3, M02: 5.19e-2, M03: 7.65e-3, M04: 6.17e-4, M05: 1.14e-2, M06: 4.18e-2, M07: 7.04e-3,
  M09: 2.61e-5, M10: 2.92e-3, M11: 6.44e-2, M12: 2.68e-5, M13: 4.60e-5, M14: 1.91e-4, M15: 3.46e-5, M16: 9.76e-6,
  M18: 3.99e-4,
};
const BOUND_PERCENT = 0.02;
const DEG = Math.PI / 180;

describe('W-O propagator, the front, on the lifetime cases (S20-WO §7, Task 1)', () => {
  it('the fixture holds the nineteen cases', () => {
    expect(FIXTURE.cases.map((c) => c.id)).toEqual([
      'M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12', 'M13', 'M14', 'M15', 'M16', 'M18', 'C01', 'C02',
    ]);
    expect(Object.keys(FLOOR_PERCENT)).toHaveLength(16);
  });

  it("mean: today's lifetimes", { timeout: 600_000 }, () => {
    for (const [id, floor] of Object.entries(FLOOR_PERCENT)) {
      const c = byId(id);
      const today = c.answer.lifetime;
      expect(today, `${id}: today's answer comes down`).not.toBeNull();
      const got = run(c);
      expect(got.lifetime, `${id}: comes down`).not.toBeNull();
      const change = (got.lifetime! - today!) / today! * 100;
      const allowed = BOUND_PERCENT + floor;
      console.log(`${id} ${(today! / 86400).toFixed(3)} d today, ${(got.lifetime! / 86400).toFixed(3)} d now: ${(got.lifetime! - today!).toFixed(1)} s, ${change.toExponential(2)} % (allowed ${allowed.toExponential(3)} %); ${got.steps} steps (today ${c.answer.steps})`);
      expect(Math.abs(change), `${id}: change of the lifetime, per cent`).toBeLessThanOrEqual(allowed);
    }
    // M08 stays up: its end elements
    const c = byId('M08');
    expect(c.answer.lifetime).toBeNull();
    const got = run(c);
    expect(got.lifetime, 'M08 stays up').toBeNull();
    const last = got.samples[got.samples.length - 1], was = c.answer.last;
    const dNode = Math.abs(Math.atan2(Math.sin(last.raan - was.raan), Math.cos(last.raan - was.raan))) / DEG;
    console.log(`M08 end: a ${(last.a - was.a).toFixed(4)} m from today's, node ${dNode.toExponential(3)} deg; t ${last.t} s (today ${was.t} s)`);
    expect(Math.abs(last.a - was.a), 'M08 end semi-major axis').toBeLessThanOrEqual(0.05);
    expect(dNode, 'M08 end node, deg').toBeLessThanOrEqual(0.05);
  });

  it("mean: the ballistic fit (M17) is today's", { timeout: 120_000 }, async () => {
    // the loaders' home after Task 3 (S20-WO §7, Task 3, item 2)
    const { measuredActivity } = await import('../src/orbit/solar-activity');
    const starshine = spheres.spheres[0];
    expect(starshine.name).toBe('Starshine');
    const B = ballisticFromSets(
      [elementsFromRecord(starshine.elements as OmmRecord), elementsFromRecord(starshine.last as OmmRecord)],
      measuredActivity(HISTORY, null).series,
    );
    expect(B).not.toBeNull();
    console.log(`M17 B ${B!.toFixed(12)} m^2/kg against today's 0.009185425276: ${(B! / 0.009185425276 - 1).toExponential(3)} relative`);
    expect(Math.abs(B! / 0.009185425276 - 1)).toBeLessThanOrEqual(1e-4);
  });

  it('C01 and C02, Cowell: printed for the re-record table, not asserted', { timeout: 1_200_000 }, () => {
    for (const id of ['C01', 'C02']) {
      const c = byId(id);
      const t0 = performance.now();
      const got = run(c);
      const s = (performance.now() - t0) / 1000;
      const today = c.answer.lifetime;
      const fmt = (x: number | null) => (x === null ? 'up' : `${(x / 86400).toFixed(3)} d`);
      console.log(`${id} today ${fmt(today)} (tolerance 1e-9, ${c.answer.steps} steps), now ${fmt(got.lifetime)} (the module's default, ${got.steps} steps, ${s.toFixed(1)} s)${today !== null && got.lifetime !== null ? `: ${(got.lifetime - today).toFixed(1)} s, ${((got.lifetime / today - 1) * 100).toExponential(3)} %` : ''}`);
    }
  });
});

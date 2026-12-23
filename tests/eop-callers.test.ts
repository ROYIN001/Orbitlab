/**
 * Every caller of the propagator and of its drag passes the Earth-orientation table (PA-P, Task 3; plan
 * docs/development/plan/S20-audit-followup.md, section 3.2, "Earth orientation (I4)": the owner's "use the table
 * everywhere", DECISIONS "Decided 2026-12-02"), written before any caller did.
 *
 * `tableEop` of src/orbit/eop-table.ts is replaced by a counting stand-in (`vi.mock`), and each caller below is called
 * as it is called today (no new argument: the table is the callers' default) with the smallest input the existing
 * tests of that function use, a short horizon, and must reach the stand-in at least once. Where a caller reaches it
 * only through another that this file also names, it is still its own case: a caller that builds its own options
 * (`reentryRun`'s request, the worksheet) is the one that forgets.
 *
 * What a stand-in that returns zero cannot show is that the VALUE is used, only that the function is asked (HANDOVER-S20
 * section 5, rule 11). The last case runs `lifetimeAt` with a stand-in that returns UT1 - UTC = 600 s and shows the
 * answer is not the zero-orientation answer: "asked and ignored" fails it.
 *
 * Callers named by the plan and reached here: `predictReentry` (near-circular, by the mean method; eccentric, by
 * Cowell), `predictFromRequest`, `ballisticFromSets` and `ballisticFromDecayRate`, `lifetimeAt`, `lifetimeNow`,
 * `dragOfHistory` and `lifeOfHistory` (OE-9), `dragMakeupPerYear`, `runLifetimeJob` on its inline path (Node has no
 * `Worker`, so the job runs `propagate` itself; a mean run and a Cowell run), and the worksheet's `cz5bWorked` through
 * its exported `cz5bNumbers` (the function itself is not exported). Not reached in a unit test: the worker entry points (`lifetime.worker.ts`,
 * `reentry.worker.ts`, `lifetime-altitude.worker.ts`), which need a `Worker` global and a message loop; each calls the
 * same job function this file reaches inline.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const probe = vi.hoisted(() => ({ calls: 0, dut1: 0 }));
vi.mock('../src/orbit/eop-table', () => ({
  EOP_TABLE: { from: '2019-01-01', dut1: [0], xp: [0], yp: [0] },
  tableEop: () => { probe.calls++; return { dut1: probe.dut1, xp: 0, yp: 0 }; },
}));

import spheres from './fixtures/space-weather/spheres.json';
import stages from './fixtures/reentry/stages.json';
import { ECSS_LEVELS } from '../src/astro/propagate';
import { elementsFromRecord } from '../src/orbit/omm';
import { ECCENTRIC, predictReentry } from '../src/orbit/reentry';
import { predictFromRequest } from '../src/orbit/reentry-job';
import { ballisticFromDecayRate, ballisticFromSets } from '../src/orbit/ballistic';
import { dragOfHistory, lifeOfHistory } from '../src/orbit/drag-history';
import { lifetimeAt } from '../src/orbit/lifetime-altitude';
import { lifetimeNow } from '../src/orbit/lifetime-now';
import { dragMakeupPerYear } from '../src/orbit/disposal';
import { runLifetimeJob, type LifetimeRequest } from '../src/physics/lifetime-job';
import { cz5bNumbers } from '../src/worksheets/cases';
import { R_EARTH, MU_EARTH } from '../src/physics/constants';
import type { OmmRecord } from '../src/provider/satellites';
import type { Orbit } from '../src/orbit/kepler';

const MODERATE = ECSS_LEVELS.moderate;
const SPHERE = spheres.spheres[1];
const SPHERE_SET = elementsFromRecord(SPHERE.elements as OmmRecord);
const SPHERE_CRAFT = { mass: SPHERE.mass, area: Math.PI * (SPHERE.diameter / 2) ** 2, cd: 2.2 };
const JD = 2461312.5;

beforeEach(() => { probe.calls = 0; probe.dut1 = 0; });

/** Runs `f` and says how many times the table was asked for. */
const asked = <T>(f: () => T): { value: T; calls: number } => {
  probe.calls = 0;
  const value = f();
  return { value, calls: probe.calls };
};

describe('the re-entry prediction and its fit', () => {
  it('predictReentry on a near-circular set (the mean method) asks for the table', () => {
    const { calls } = asked(() => predictReentry(SPHERE_SET, SPHERE_CRAFT, MODERATE, 3));
    expect(calls).toBeGreaterThan(0);
  });

  it('predictReentry on an eccentric set (SGP4 state, Cowell) asks for the table', { timeout: 120_000 }, () => {
    const s = stages.stages.find((x) => x.elements.ECCENTRICITY >= ECCENTRIC)!;
    expect(s, 'the fixture holds an eccentric stage').toBeDefined();
    const { calls } = asked(() => predictReentry(elementsFromRecord(s.elements as OmmRecord), { mass: s.mass ?? 1000, area: 10, cd: 2.2 }, MODERATE, 1));
    expect(calls).toBeGreaterThan(0);
  });

  it('predictFromRequest (what the worker runs) asks for the table', () => {
    const { calls } = asked(() => predictFromRequest({ sets: [SPHERE_SET], from: 'size', craft: SPHERE_CRAFT, activity: MODERATE, horizonDays: 3 }, () => true));
    expect(calls).toBeGreaterThan(0);
  });

  it('ballisticFromSets asks for the table (two sets a day and a half apart, the later one lower, so the search runs)', { timeout: 120_000 }, () => {
    const later = { ...SPHERE_SET, jdEpoch: SPHERE_SET.jdEpoch + 1, jdEpochFrac: SPHERE_SET.jdEpochFrac + 0.5, noKozai: SPHERE_SET.noKozai * 1.0005 };
    const { calls } = asked(() => ballisticFromSets([SPHERE_SET, later], MODERATE));
    expect(calls).toBeGreaterThan(0);
  });

  it('ballisticFromDecayRate asks for the table (a first set that carries a decay rate)', () => {
    const s = stages.stages.find((x) => x.elements.MEAN_MOTION_DOT > 0 && x.elements.ECCENTRICITY < 0.01)!;
    expect(s, 'the fixture holds a near-circular stage with a decay rate').toBeDefined();
    const { calls } = asked(() => ballisticFromDecayRate(elementsFromRecord(s.elements as OmmRecord), MODERATE));
    expect(calls).toBeGreaterThan(0);
  });

  it('dragOfHistory (two sets) and lifeOfHistory ask for the table', () => {
    const later = { ...SPHERE_SET, jdEpoch: SPHERE_SET.jdEpoch + 2, noKozai: SPHERE_SET.noKozai * 1.0005 };
    expect(asked(() => dragOfHistory([SPHERE_SET, later], MODERATE)).calls).toBeGreaterThan(0);
    expect(asked(() => lifeOfHistory(SPHERE_SET, { b: 0.01 }, { expected: MODERATE, high: MODERATE, low: MODERATE }, 3)).calls).toBeGreaterThan(0);
  });
});

describe('the lifetime callers', () => {
  const NAPA2 = { mass: 10, area: 0.0805, cd: 2.2, cr: 1.2 };
  const search = { spacecraft: NAPA2, level: 'moderate' as const, plane: { sso: false as const, inclination: 51.6 * Math.PI / 180, raan: 0.3 }, jd0: JD };

  it('lifetimeAt asks for the table', () => {
    const { value, calls } = asked(() => lifetimeAt(250e3, search, 30 * 86400));
    expect(value, 'it comes down inside 30 days, so the answer is a number').not.toBeNull();
    expect(calls).toBeGreaterThan(0);
  });

  /** a 300 km circular orbit's mean state, as a design hand-off gives it */
  const request = (method: 'mean' | 'cowell', duration: number): LifetimeRequest => {
    const r = R_EARTH + 300e3;
    return {
      r0: [r, 0, 0], v0: [0, Math.sqrt(MU_EARTH / r), 0], jd0: JD,
      options: {
        method, state: method === 'mean' ? 'mean' : 'osculating', duration, samples: 20,
        forces: { j2: true, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity: MODERATE },
        spacecraft: { mass: 10, area: 0.134, cd: 2.2, cr: 1.2 },
      },
    };
  };

  it('lifetimeNow asks for the table', () => {
    const { calls } = asked(() => lifetimeNow(request('mean', 5 * 86400)));
    expect(calls).toBeGreaterThan(0);
  });

  it('runLifetimeJob\'s inline path asks for the table, for the mean method and for Cowell', async () => {
    expect(typeof Worker, 'a test environment without module workers, so the job runs the propagator itself').toBe('undefined');
    for (const [method, duration] of [['mean', 5 * 86400], ['cowell', 600]] as const) {
      probe.calls = 0;
      await runLifetimeJob(request(method, duration), new AbortController().signal, () => {});
      expect(probe.calls, method).toBeGreaterThan(0);
    }
  });

  it('dragMakeupPerYear asks for the table', () => {
    const o: Orbit = { a: R_EARTH + 500e3, e: 0, i: 0.5, raan: 0, argp: 0, m0: 0, jd0: JD };
    const { calls } = asked(() => dragMakeupPerYear(o, { mass: 100, area: 1, cd: 2.2, cr: 1.3 }, MODERATE));
    expect(calls).toBeGreaterThan(0);
  });
});

describe('the worksheet', () => {
  it('cz5bWorked (through cz5bNumbers, with an activity the memo has not seen) asks for the table', { timeout: 120_000 }, () => {
    const { calls } = asked(() => cz5bNumbers({ ...MODERATE }));
    expect(calls).toBeGreaterThan(0);
  });
});

describe('the value is used, not only asked for (rule 11)', () => {
  const search = { spacecraft: { mass: 10, area: 0.0805, cd: 2.2, cr: 1.2 }, level: 'moderate' as const, plane: { sso: false as const, inclination: 51.6 * Math.PI / 180, raan: 0.3 }, jd0: JD };

  it('lifetimeAt with UT1 - UTC = 600 s gives another answer than with zero orientation', () => {
    probe.dut1 = 0;
    const zero = lifetimeAt(250e3, search, 30 * 86400);
    probe.dut1 = 600;
    const turned = lifetimeAt(250e3, search, 30 * 86400);
    expect(zero).not.toBeNull();
    expect(turned).not.toBeNull();
    // any difference at all: the orientation turns the Earth under the orbit, so the air the drag reads moves
    expect(turned, `zero orientation ${zero} s, 600 s ${turned} s`).not.toBe(zero);
    // and the same input twice is the same answer, so the difference above is the orientation's
    probe.dut1 = 0;
    expect(lifetimeAt(250e3, search, 30 * 86400)).toBe(zero);
  });
});

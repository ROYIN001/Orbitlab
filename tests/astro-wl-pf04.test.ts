/**
 * `astro-wl: PF-04` (plan S20-WL, Task 1; Task 3 (i), by answer 22 (ก)): the two silent fallbacks of PF-04
 * (docs/development/reports/PF-04-silent-answers.md), each forced as tests/rendezvous-transfer-fallback.test.ts forces the
 * transfer's, with a `vi.mock` wrapper of src/physics/rendezvous/targeting.ts, on that file's flight: Soyuz-2.1a from
 * Baikonur to the station, the two-orbit profile, the first of its launch windows, point mass.
 *
 * The interface ("Callers and messages", PF-04): the station transfer with no solution logs
 * `evt.rendezvousTransferUnsolved` at level `warn`, at the transfer burn's time, flies no burn and returns the flight to
 * `orbit`, its rendezvous not done; the planner with no solution logs `evt.rendezvousPlanUnsolved` at level `warn` at
 * the plan's time and plans no rendezvous. Each event is logged before any burn in the same step (rule 15).
 *
 * - The transfer: `interceptImpulse` answers null for the transfer burn's call (tolerance 5 m). "The transfer burn's
 *   time" is read as the burn's own time on the same flight with the solver left alone: from the step at which that
 *   flight starts the burn (and logs `evt.rendezvousBurn`, dv3) to the plan's burn time, the burn's centre.
 * - The planner: `apsisImpulse` (the planner's only call, rendezvous/plan.ts) answers null. "The plan's time" is the time
 *   at which the flight with the solver left alone logs `evt.rendezvousPlan`.
 * - The cross-track case of PF-04's Step 2: the transfer's solver is handed the flown state displaced +300 m and +1 km
 *   across the plane (the solver's weak direction: today, with its 12 passes, it gives up there, and between 100 and
 *   300 m it answers 139 to 334 m/s). As the report's Step 2 asks, it must not end in a null or in an impulse of hundreds
 *   of m/s without a word: where the solver gives up or answers 100 m/s or more, an event at `warn` or `fail` comes
 *   before any burn of that step, and no burn of 100 m/s or more is flown at the transfer without one.
 *
 * The wrapper keys on the argument positions group (c) gives `interceptImpulse` and `apsisImpulse` (`earth` and `t0`
 * first). It fails today: both fallbacks fly the guess and say nothing (the `known defect (PF-04)` case pins it).
 */
import { describe, expect, it, vi } from 'vitest';
import type { PointState } from '../src/physics/rendezvous/station';

/** How the wrapper answers: the transfer's and the planner's calls, and how many of each the flight made. */
const ctl = vi.hoisted(() => ({
  /** 'pass': the solver as it is; 'null': no solution; a number: the state handed to it displaced that many metres across the plane */
  transfer: 'pass' as 'pass' | 'null' | number,
  plan: 'pass' as 'pass' | 'null',
  transferCalls: 0,
  planCalls: 0,
  /** what the solver answered for the displaced state: the impulse's size, m/s, or null */
  displacedAnswer: undefined as number | null | undefined,
  /** `s` moved `d` metres along its orbit's normal, h = r × v normalised; the velocity kept */
  across(s: PointState, d: number): PointState {
    const hx = s.r.y * s.v.z - s.r.z * s.v.y, hy = s.r.z * s.v.x - s.r.x * s.v.z, hz = s.r.x * s.v.y - s.r.y * s.v.x;
    const k = d / Math.hypot(hx, hy, hz);
    return { r: { x: s.r.x + k * hx, y: s.r.y + k * hy, z: s.r.z + k * hz }, v: s.v };
  },
}));

vi.mock('../src/physics/rendezvous/targeting', async (original) => {
  const m = await original<typeof import('../src/physics/rendezvous/targeting')>();
  return {
    ...m,
    interceptImpulse: (...a: Parameters<typeof m.interceptImpulse>) => {
      // tolerance 5 m is what the transfer burn of the station flight passes (after earth and t0, the seventh argument)
      if (a[6] !== 5) return m.interceptImpulse(...a);
      ctl.transferCalls++;
      if (ctl.transfer === 'null') return null;
      if (typeof ctl.transfer === 'number') {
        const [earth, t0, s, ...rest] = a;
        const r = m.interceptImpulse(earth, t0, ctl.across(s, ctl.transfer), ...rest);
        ctl.displacedAnswer = r ? Math.hypot(r.dv.x, r.dv.y, r.dv.z) : null;
        return r;
      }
      return m.interceptImpulse(...a);
    },
    apsisImpulse: (...a: Parameters<typeof m.apsisImpulse>) => {
      ctl.planCalls++;
      return ctl.plan === 'null' ? null : m.apsisImpulse(...a);
    },
  };
});

import { Simulation } from '../src/physics/simulation';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE } from '../src/physics/defaults';
import { launchWindows } from '../src/physics/mission';
import type { MissionConfig } from '../src/types';

const WINDOWS = launchWindows(orbitById('iss'), siteById('baikonur'), new Date('2026-09-20T00:00:00Z'), 12);

/** The mission of tests/rendezvous-transfer-fallback.test.ts: the two-orbit profile, the first window. */
function mission(): MissionConfig {
  return {
    vehicleId: 'soyuz21a', satelliteId: 'crew', siteId: 'baikonur', orbit: orbitById('iss'), launchTime: WINDOWS[0].time,
    guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 7150,
    dynamics: { model: 'pointMass', wind: 'calm', seed: 1 }, rendezvous: { profile: 'twoOrbit', port: 'rassvet' },
  };
}

type Event = Simulation['events'][number];

/**
 * A flight flown until `stop` holds after a step, or it is over, or `limit` s; with the events logged in the step after
 * which `stop` first held, and the flight's state then.
 */
function fly(sim: Simulation, stop: () => boolean, limit: number): { step: Event[]; status: string; t: number } | null {
  let guard = 0;
  while (!sim.done && sim.state.t < limit && guard++ < 3e6) {
    const before = sim.events.length;
    sim.step(sim.suggestedDt());
    if (stop()) return { step: sim.events.slice(before), status: sim.state.status, t: sim.state.t };
  }
  return null;
}

/** The flight with the solver left alone: the times its plan and its transfer burn are logged, and its plan. */
function solved() {
  ctl.transfer = 'pass'; ctl.plan = 'pass'; ctl.transferCalls = 0; ctl.planCalls = 0;
  const sim = new Simulation(mission(), { headless: true });
  fly(sim, () => ctl.transferCalls > 0, 60 * 3600);
  const plan = sim.rendezvous.plan!;
  const planned = sim.events.find((e) => e.key === 'evt.rendezvousPlan')!;
  const burn = sim.events.find((e) => e.key === 'evt.rendezvousBurn' && e.params?.burn === 'dv3')!;
  const transfer = plan.burns.find((b) => b.kind === 'transfer')!;
  return { tPlan: planned.t, tBurnStart: burn.t, tBurn: transfer.t, tArrive: plan.tArrive };
}

const isBurn = (e: Event) => e.key === 'evt.rendezvousBurn';
const warns = (e: Event) => e.severity === 'warn' || e.severity === 'fail';

describe('astro-wl: PF-04', () => {
  it('the transfer with no solution says so at the burn\'s time, before any burn, flies no burn and leaves the flight in orbit', () => {
    const ref = solved();
    expect(ref.tBurnStart).toBeLessThanOrEqual(ref.tBurn);
    ctl.transfer = 'null'; ctl.transferCalls = 0;
    try {
      const sim = new Simulation(mission(), { headless: true });
      const at = fly(sim, () => ctl.transferCalls > 0, 60 * 3600)!;
      expect(at, 'the flight reached the transfer and called the solver').not.toBeNull();
      expect(ctl.transferCalls).toBe(1);
      // the step that called the solver: the event first, at the burn's time, and no burn
      const i = at.step.findIndex((e) => e.key === 'evt.rendezvousTransferUnsolved');
      expect(at.step.map((e) => `${e.key} ${e.severity}`), 'the step that called the solver').toContain('evt.rendezvousTransferUnsolved warn');
      expect(at.step.slice(0, i).filter(isBurn), 'a burn logged before the event').toEqual([]);
      const e = at.step[i];
      expect(e.severity).toBe('warn');
      expect(e.t, 'at the transfer burn\'s time').toBeGreaterThanOrEqual(ref.tBurnStart);
      expect(e.t, 'at the transfer burn\'s time').toBeLessThanOrEqual(ref.tBurn);
      expect(at.step.filter(isBurn), 'no burn flown on the guess').toEqual([]);
      // the flight is returned to orbit, its rendezvous not done; nothing is flown after it to the plan's arrival
      expect(at.status).toBe('orbit');
      const from = sim.events.length;
      fly(sim, () => false, ref.tArrive + 600);
      const after = sim.events.slice(from);
      expect(after.filter(isBurn).map((x) => `${x.key} ${x.params?.burn}`), 'burns after the event').toEqual([]);
      expect(sim.events.filter((x) => x.key === 'evt.docked' || x.key === 'evt.kursApproach').map((x) => x.key)).toEqual([]);
      expect(sim.state.status).toBe('orbit');
      expect(sim.state.note).not.toBe('docked');
    } finally {
      ctl.transfer = 'pass';
    }
  }, 30_000);

  it('the planner with no solution says so at the plan\'s time, before any burn, and plans no rendezvous', () => {
    const ref = solved();
    ctl.plan = 'null'; ctl.planCalls = 0; ctl.transferCalls = 0;
    try {
      const sim = new Simulation(mission(), { headless: true });
      const at = fly(sim, () => ctl.planCalls > 0, 60 * 3600)!;
      expect(at, 'the flight reached the plan and called the solver').not.toBeNull();
      const i = at.step.findIndex((e) => e.key === 'evt.rendezvousPlanUnsolved');
      expect(at.step.map((e) => `${e.key} ${e.severity}`), 'the step that planned').toContain('evt.rendezvousPlanUnsolved warn');
      expect(at.step.slice(0, i).filter(isBurn), 'a burn logged before the event').toEqual([]);
      expect(at.step[i].t, 'at the plan\'s time').toBe(ref.tPlan);
      // no rendezvous planned: no plan, no plan's event, no burn, no transfer solved, to the solved plan's arrival
      expect(sim.rendezvous.plan ?? null).toBeNull();
      fly(sim, () => false, ref.tArrive + 600);
      expect(sim.events.filter((x) => x.key === 'evt.rendezvousPlan' || isBurn(x) || x.key === 'evt.docked').map((x) => x.key)).toEqual([]);
      expect(ctl.transferCalls).toBe(0);
      expect(sim.state.status).toBe('orbit');
    } finally {
      ctl.plan = 'pass';
    }
  }, 30_000);

  it('the cross-track case of Step 2 (+300 m, +1 km) does not end in a silent impulse of hundreds of m/s', () => {
    for (const across of [300, 1000]) {
      ctl.transfer = across; ctl.plan = 'pass'; ctl.transferCalls = 0; ctl.displacedAnswer = undefined;
      try {
        const sim = new Simulation(mission(), { headless: true });
        const at = fly(sim, () => ctl.transferCalls > 0, 60 * 3600)!;
        expect(at, `${across} m: the flight reached the transfer`).not.toBeNull();
        const firstWarn = at.step.findIndex(warns), firstBurn = at.step.findIndex(isBurn);
        const answer = ctl.displacedAnswer;
        expect(answer, `${across} m: the solver was called on the displaced state`).not.toBeUndefined();
        if (answer === null || Number(answer) >= 100) {
          // a null, or an answer of hundreds of m/s: said before any burn of the step
          const said = answer === null ? 'null' : `${Number(answer).toFixed(1)} m/s`;
          expect(firstWarn >= 0 && (firstBurn < 0 || firstWarn < firstBurn),
            `${across} m: the solver answered ${said}; the step logged ${at.step.map((e) => `${e.key} ${e.severity}`).join(', ')}`).toBe(true);
        }
        at.step.forEach((e, k) => {
          if (!isBurn(e) || !(Number(e.params?.dv) >= 100)) return;
          // an impulse of 100 m/s or more at the transfer is flown only after an event at warn or fail in the same step
          expect(firstWarn >= 0 && firstWarn < k, `${across} m: ${e.params?.burn} of ${e.params?.dv} m/s, silent`).toBe(true);
        });
      } finally {
        ctl.transfer = 'pass';
      }
    }
  }, 30_000);
});

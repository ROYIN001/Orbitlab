/**
 * PF-04. Record how often the nominal station transfers solve to 5 m,
 * where the displacement grid first fails and what happens on a forced
 * null. W-L reports the failed transfer and keeps the vehicle in orbit.
 * See docs/development/reports/PF-04-silent-answers.md for the old fallback.
 */
import { describe, expect, it, vi } from 'vitest';
import type { PointState } from '../src/physics/rendezvous/station';
import type { Vec3 } from '../src/physics/vec3';
import type { FlightEarth } from '../src/physics/flight-earth';

/** The arguments after `earth` and `t0` (plan S20-WL, group (c): interceptImpulse gains them first). */
type Shot = [s: PointState, duration: number, target: Vec3, dv0: Vec3, tolerance?: number, maxIterations?: number];

/** The transfer calls (tolerance 5 m) the flight makes, and whether the wrapper is to answer null for them. */
const rec = vi.hoisted(() => ({
  fail: false,
  calls: [] as { earth: FlightEarth; t0: number; args: Shot; solved: boolean; iterations: number; miss: number }[],
}));

vi.mock('../src/physics/rendezvous/targeting', async (original) => {
  const m = await original<typeof import('../src/physics/rendezvous/targeting')>();
  return {
    ...m,
    interceptImpulse: (...a: Parameters<typeof m.interceptImpulse>) => {
      // tolerance 5 m is what the transfer burn of the station flight passes (after earth and t0, the seventh argument)
      if (a[6] !== 5) return m.interceptImpulse(...a);
      const r = rec.fail ? null : m.interceptImpulse(...a);
      const [earth, t0, ...shot] = a;
      rec.calls.push({ earth, t0, args: structuredClone(shot) as Shot, solved: r !== null, iterations: r ? r.iterations : -1, miss: r ? r.miss : NaN });
      return r;
    },
  };
});

import { Simulation } from '../src/physics/simulation';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE } from '../src/physics/defaults';
import { launchWindows } from '../src/physics/mission';
import { PROFILE_IDS, type RendezvousProfileId } from '../src/physics/rendezvous/profiles';
import { interceptImpulse } from '../src/physics/rendezvous/targeting';
import { add, cross, norm, normalize, scale, sub } from '../src/physics/vec3';
import type { MissionConfig } from '../src/types';

const WINDOWS = launchWindows(orbitById('iss'), siteById('baikonur'), new Date('2026-09-20T00:00:00Z'), 12);

/** The mission of tests/rendezvous.test.ts, at a given profile and launch time. */
function mission(profile: RendezvousProfileId, launchTime: Date): MissionConfig {
  return {
    vehicleId: 'soyuz21a', satelliteId: 'crew', siteId: 'baikonur', orbit: orbitById('iss'), launchTime,
    guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 7150,
    dynamics: { model: 'pointMass', wind: 'calm', seed: 1 }, rendezvous: { profile, port: 'rassvet' },
  };
}

/** A pinned number: within 10 % of the value measured. */
const within10 = (x: number, measured: number) => expect(Math.abs(x / measured - 1)).toBeLessThanOrEqual(0.1);

/** Fly until `until` holds or the flight is over. */
function fly(sim: Simulation, until: (sim: Simulation) => boolean = () => false, limit = 60 * 3600): void {
  let guard = 0;
  while (!sim.done && sim.state.t < limit && !until(sim) && guard++ < 3e6) sim.step(sim.suggestedDt());
}

/** The number of events logged before the step that called the solver, for the flight last flown by `toTransfer`. */
let eventsBeforeSolve = -1;

/** A flight flown in point mass to the transfer burn's solution. */
function toTransfer(profile: RendezvousProfileId, launchTime: Date): Simulation {
  rec.calls.length = 0;
  eventsBeforeSolve = -1;
  const sim = new Simulation(mission(profile, launchTime), { headless: true });
  fly(sim, () => {
    if (rec.calls.length > 0) return true;
    eventsBeforeSolve = sim.events.length;
    return false;
  });
  return sim;
}

describe('the station transfer on the nominal flights', () => {
  it('the transfer is solved on every nominal flight', () => {
    const outcomes: { flight: string; calls: number; solved: boolean; iterations: number }[] = [];
    for (const profile of PROFILE_IDS) {
      for (const [k, w] of WINDOWS.entries()) {
        toTransfer(profile, w.time);
        const c = rec.calls[0];
        outcomes.push({ flight: `${profile} window ${k + 1}`, calls: rec.calls.length, solved: !!c?.solved, iterations: c ? c.iterations : -1 });
      }
    }
    expect(outcomes).toHaveLength(36);
    // measured: every flight reached the transfer and called the solver once
    expect(outcomes.filter((o) => o.calls === 1).map((o) => o.flight)).toHaveLength(36);
    // measured: 36 of 36 solved, in 2 passes (two-orbit, two-day) or 3 (four-orbit), to 0.50 m or better
    expect(outcomes.filter((o) => o.solved).map((o) => o.flight)).toHaveLength(36);
    expect(outcomes.filter((o) => o.iterations > 5)).toEqual([]);
    // 61 s on an idle machine, 73 to 100 s on CI; W-L: the flights cost about seven times what they did (the owner's answer of 2026-12-11)
  }, 300_000);
});

describe('how far the solver is from failing', () => {
  it('where the solver gives up', () => {
    toTransfer('twoOrbit', WINDOWS[0].time);
    const { earth, t0, args: [s, duration, target, guess] } = rec.calls[0];
    // the burn's own frame: radial, along-track, cross-track
    const R = normalize(s.r), N = normalize(cross(s.r, s.v)), T = cross(N, R);
    const solve = (st: PointState, dt = duration) => interceptImpulse(earth, t0, st, dt, target, guess, 5);
    const pos = (e: Vec3, m: number) => solve({ r: add(s.r, scale(e, m)), v: s.v });
    const vel = (e: Vec3, ms: number) => solve({ r: s.r, v: add(s.v, scale(e, ms)) });

    // the smallest displacement of the task's grid that returns null, each direction and sign (null: none up to the largest tried)
    const KM = [1, 3, 10, 30, 100, 300].map((x) => x * 1e3), MS = [1, 3, 10, 30, 100], SEC = [10, 30, 100, 300, 1000];
    const smallestNull = (grid: number[], f: (x: number) => unknown) => grid.find((x) => f(x) === null) ?? null;
    const table: Record<string, number | null> = {};
    for (const [name, e] of [['radial', R], ['along-track', T], ['cross-track', N]] as const) {
      for (const sign of [1, -1]) {
        const tag = sign > 0 ? '+' : '-';
        table[`position ${name} ${tag}`] = smallestNull(KM, (x) => pos(e, sign * x));
        table[`velocity ${name} ${tag}`] = smallestNull(MS, (x) => vel(e, sign * x));
      }
    }
    table['duration +'] = smallestNull(SEC, (x) => solve(s, duration + x));
    table['duration -'] = smallestNull(SEC, (x) => solve(s, duration - x));
    // A trial coast that crosses the surface now returns null as well.
    expect(table).toEqual({
      'position radial +': null, 'position radial -': 300e3, 'velocity radial +': null, 'velocity radial -': null,
      'position along-track +': null, 'position along-track -': null, 'velocity along-track +': null, 'velocity along-track -': null,
      'position cross-track +': 1e3, 'position cross-track -': 1e3, 'velocity cross-track +': null, 'velocity cross-track -': null,
      'duration +': 300, 'duration -': 300,
    });

    // the duration: 300 s longer returns null, 100 s longer is solved (measured 10 passes, 576.2 m/s against 44.9 undisplaced)
    expect(solve(s, duration + 300)).toBeNull();
    const longer = solve(s, duration + 100)!;
    expect(longer.iterations).toBeGreaterThanOrEqual(9);
    expect(longer.iterations).toBeLessThanOrEqual(11);
    within10(norm(longer.dv), 576.2);
    // On the shortened grid the nearest solved point is now −100 s.
    expect(solve(s, duration - 1000)).toBeNull();
    expect(solve(s, duration - 300)).toBeNull();
    const shorter = solve(s, duration - 100)!;
    expect(shorter.iterations).toBe(8); // 9 from the ascent plan (2026-12-24) to the insertion 13 km lower (2026-12-25)
    within10(norm(shorter.dv), 421.7);

    // cross-track below the grid, whose 1 km returns null: 100 m is solved (measured 6 passes, at 151.4 m/s: the transfer turns
    // about half an orbit, where an impulse barely moves the arrival out of the plane). 300 m is too since the insertion
    // is 13 km lower (2026-12-25); it returned null before
    expect(pos(N, 300)).not.toBeNull();
    const across = pos(N, 100)!;
    expect(across.iterations).toBe(6);
    within10(norm(across.dv), 151.4);
  }, 30_000);
});

describe('a failed transfer solution, flown', () => {
  /** The two-orbit flight of the first window, flown to its end; the distance to the station measured at the plan's arrival. */
  function flight(fail: boolean) {
    rec.fail = fail;
    try {
      const sim = toTransfer('twoOrbit', WINDOWS[0].time);
      const call = rec.calls[0];
      const plan = sim.rendezvous.plan!;
      const from = sim.events.length - 1;
      // every event the step that called the solver logged
      const solveStep = sim.events.slice(eventsBeforeSolve);
      // the first step that ends at or after the plan's arrival
      fly(sim, (x) => x.state.t >= plan.tArrive);
      const atArrival = norm(sub(sim.state.r, plan.station.at(sim.state.t).r));
      const late = sim.state.t - plan.tArrive;
      fly(sim);
      return { sim, call, solveStep, transfer: sim.events[from], after: sim.events.slice(from + 1), atArrival, late };
    } finally {
      rec.fail = false;
    }
  }

  it('with the solver left alone, the flight docks', () => {
    const f = flight(false);
    expect(f.transfer.key).toBe('evt.rendezvousBurn');
    expect(f.transfer.params).toEqual({ burn: 'dv3', dv: 44.9 }); // measured 44.9 m/s (42.4 from an insertion 13 km higher), solved in 2 passes
    expect(f.late).toBeLessThan(1);
    // measured 2,144 m at the arrival: the aim point, where the braking burn hands over to Kurs
    within10(f.atArrival, 2145);
    expect(f.sim.state.note).toBe('docked');
    expect(f.after.some((e) => e.key === 'evt.docked')).toBe(true);
  }, 30_000);

  it('PF-04: warns and aborts an unsolved transfer without flying the first guess', () => {
    const f = flight(true);
    expect(f.call.solved).toBe(false);
    within10(norm(f.call.args[3]), 30.35);
    expect(f.transfer.params).toBeUndefined();
    expect(f.solveStep.map((e) => `${e.key} ${e.severity}`)).toEqual(['evt.rendezvousTransferUnsolved warn']);
    expect(f.solveStep[0]).toBe(f.transfer);
    expect(f.sim.events.filter((e) => e.severity === 'warn' || e.severity === 'fail')).toEqual([f.transfer]);
    expect(f.after).toEqual([]);
    expect(f.sim.state.note).toBe('orbit');
    expect(f.sim.state.status).toBe('orbit');
    expect(f.sim.state.rendezvous?.phase).toBe('aborted');
  }, 30_000);
});

/**
 * The transition matrix of a flown arc (OE-7 Task 1; docs/development/plan/S20-3B-OE7.md, section 6), row T14: the
 * runs themselves, seen through a spy that wraps the propagator and passes every call on.
 *
 * The spy replaces `propagateCowell` of src/astro/propagate/core for this file only, records each call's start state
 * and options, and returns what the real propagator returns unless a case tells it to throw, to cut a run short or to
 * spoil a state. It also stands between the module's own progress callback and the propagator, so that a case can see
 * the fraction each run reported and what the module's callback answered.
 *
 * `station`'s start state of PF-16, flown for 600 s at levels A and B with the reference's constants and Earth
 * orientation. A matrix is 36 numbers, row-major. The 7th call is the spy's index 6.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Core from '../src/astro/propagate/core';
import type { CowellOptions, CowellResult } from '../src/astro/propagate/core';
import type { State } from '../src/astro/base/frames';
import type { Jd2 } from '../src/astro/base/time';
import type { V3 } from '../src/astro/base/geodesy';

interface Seen { r0: V3; v0: V3; epoch: Jd2; o: CowellOptions; reports: { f: number; answer: unknown }[] }
const spy = vi.hoisted(() => ({
  calls: [] as unknown[],
  /** Called before a call is passed on; may throw. */
  before: null as null | ((index: number) => void),
  /** Changes what a call returns. */
  after: null as null | ((index: number, run: unknown) => unknown),
  /** The index of the call whose progress callback is being answered now, or -1. */
  reporting: -1,
}));

vi.mock('../src/astro/propagate/core', async (importOriginal) => {
  const real = await importOriginal<typeof Core>();
  return {
    ...real,
    propagateCowell: (r0: V3, v0: V3, epoch: Jd2, o: CowellOptions): CowellResult => {
      const index = spy.calls.length;
      const seen: Seen = { r0: { ...r0 }, v0: { ...v0 }, epoch: { ...epoch }, o, reports: [] };
      spy.calls.push(seen);
      if (spy.before) spy.before(index);
      const own = o.onProgress;
      const passed: CowellOptions = own === undefined ? o : {
        ...o,
        onProgress: (f) => {
          spy.reporting = index;
          try {
            const answer = own(f);
            seen.reports.push({ f, answer });
            return answer;
          } finally {
            spy.reporting = -1;
          }
        },
      };
      const run = real.propagateCowell(r0, v0, epoch, passed);
      return spy.after ? spy.after(index, run) as CowellResult : run;
    },
  };
});

import { transitionMatrices, type Transition } from '../src/astro/tools/transition';
import { REFERENCE_CONSTANTS, bodyOf, levelForces, orbit, referenceEop, statesOf, type Level } from './fixtures/astro/propagate/pf16-cases';

const SLOW = 120_000;
const STATION = orbit('station');
const Y0 = statesOf(STATION, 'A')[0];
const R0: V3 = { x: Y0[0], y: Y0[1], z: Y0[2] };
const V0: V3 = { x: Y0[3], y: Y0[4], z: Y0[5] };
const EPOCH: Jd2 = STATION.epoch.utcJd;
const calls = (): Seen[] => spy.calls as Seen[];
const six = (r: V3, v: V3): number[] => [r.x, r.y, r.z, v.x, v.y, v.z];
const optionsOf = (level: Level, times: number[] = [600]): CowellOptions => ({
  forces: levelForces(STATION, level), body: bodyOf(STATION), constants: REFERENCE_CONSTANTS, eop: referenceEop, times,
});
const allNaN = (m: number[]): boolean => m.length === 36 && m.every((x) => Number.isNaN(x));
const allFinite = (m: number[]): boolean => m.length === 36 && m.every((x) => Number.isFinite(x));
function expectNaNResult(t: Transition | null, instants: number): void {
  expect(t).not.toBeNull();
  const r = t as Transition;
  expect(r.states).toEqual([]);
  expect(r.matrices.length).toBe(instants);
  for (const m of r.matrices) expect(allNaN(m)).toBe(true);
  expect(r.dr).toBeNaN();
  expect(r.dv).toBeNaN();
}
/** The index of the one call that starts at the start state itself. */
function arcIndex(): number {
  const at = calls().map((c, k) => (six(c.r0, c.v0).every((x, i) => Object.is(x, Y0[i])) ? k : -1)).filter((k) => k >= 0);
  expect(at.length).toBe(1);
  return at[0];
}

beforeEach(() => {
  spy.calls.length = 0;
  spy.before = null;
  spy.after = null;
  spy.reporting = -1;
});

describe('T14: the runs the module makes', () => {
  for (const level of ['A', 'B'] as Level[]) {
    it(`(a) level ${level}: 25 calls, the 24 displaced ones at the start state with one component moved by +d, -d, +d/2 and -d/2`, () => {
      const t = transitionMatrices(R0, V0, EPOCH, optionsOf(level)) as Transition;
      expect(t).not.toBeNull();
      expect(calls().length).toBe(25);
      const arc = arcIndex();
      const left = new Set(calls().map((_, k) => k).filter((k) => k !== arc));
      for (let j = 0; j < 6; j++) {
        const d = j < 3 ? t.dr : t.dv;
        for (const moved of [Y0[j] + d, Y0[j] - d, Y0[j] + d / 2, Y0[j] - d / 2]) {
          const found = [...left].filter((k) => six(calls()[k].r0, calls()[k].v0).every((x, i) => Object.is(x, i === j ? moved : Y0[i])));
          expect(found.length, `component ${j} moved to ${moved}`).toBe(1);
          left.delete(found[0]);
        }
      }
      expect(left.size).toBe(0);
      for (const c of calls()) expect(c.epoch).toEqual(EPOCH);
    }, SLOW);

    it(`(b) level ${level}: every call gets the caller's options, recordShadow false, no onState and a progress callback that is not the caller's`, () => {
      const onState = vi.fn();
      const onProgress = vi.fn();
      const mine = vi.fn();
      const refinePosition = (_tt: Jd2, _body: 'sun' | 'moon', r: V3): V3 => r;
      const o: CowellOptions = {
        ...optionsOf(level, [300, 600]), tolerance: 1e-12, environment: 'exact', refinePosition, recordShadow: true, onState, onProgress,
      };
      const t = transitionMatrices(R0, V0, EPOCH, o, { onProgress: mine });
      expect(t).not.toBeNull();
      expect(calls().length).toBe(25);
      for (const c of calls()) {
        expect(c.o.forces).toEqual(o.forces);
        expect(c.o.body).toEqual(o.body);
        expect(c.o.constants).toEqual(REFERENCE_CONSTANTS);
        expect(c.o.eop).toBe(referenceEop);
        expect(c.o.times).toEqual([300, 600]);
        expect(c.o.tolerance).toBe(1e-12);
        expect(c.o.environment).toBe('exact');
        expect(c.o.refinePosition).toBe(refinePosition);
        expect(c.o.recordShadow).toBe(false);
        expect(c.o.onState).toBeUndefined();
        expect(typeof c.o.onProgress).toBe('function');
        expect(c.o.onProgress).not.toBe(onProgress);
        expect(c.o.onProgress).not.toBe(mine);
        expect(c.o.thrust).toBeUndefined();
        expect(c.o.backwardGravity === true).toBe(false);
        expect(c.o.stop === 'reentry').toBe(false);
      }
      expect(onState).not.toHaveBeenCalled();
      expect(onProgress).not.toHaveBeenCalled();
      expect(mine).toHaveBeenCalled();
    }, SLOW);
  }

  it('(c) no call at all on a refused input: each refused shape of o.times, each refused option, a NaN in the epoch', () => {
    const quiet = (): { dut1: number; xp: number; yp: number } => ({ dut1: 0, xp: 0, yp: 0 });
    const refused: [string, () => Transition | null, number][] = [
      ['times []', () => transitionMatrices(R0, V0, EPOCH, optionsOf('B', [])), 0],
      ['times [-1, 600]', () => transitionMatrices(R0, V0, EPOCH, optionsOf('B', [-1, 600])), 2],
      ['times [600, 300]', () => transitionMatrices(R0, V0, EPOCH, optionsOf('B', [600, 300])), 2],
      ['thrust', () => transitionMatrices(R0, V0, EPOCH, { ...optionsOf('B'), thrust: { force: { x: 0, y: 0, z: 0 }, flow: 0 } }), 1],
      ['backwardGravity', () => transitionMatrices(R0, V0, EPOCH, { ...optionsOf('B'), backwardGravity: true }), 1],
      ['stop: reentry', () => transitionMatrices(R0, V0, EPOCH, { ...optionsOf('B'), stop: 'reentry' }), 1],
      ['epoch.a NaN', () => transitionMatrices(R0, V0, { a: NaN, b: EPOCH.b }, { ...optionsOf('A'), eop: quiet }), 1],
      ['epoch.b NaN', () => transitionMatrices(R0, V0, { a: EPOCH.a, b: NaN }, { ...optionsOf('A'), eop: quiet }), 1],
    ];
    for (const [label, call, instants] of refused) {
      spy.calls.length = 0;
      let t: Transition | null = null;
      expect(() => { t = call(); }, label).not.toThrow();
      expectNaNResult(t, instants);
      expect(calls().length, label).toBe(0);
    }
  });

  it('(d) the spy throwing in its 7th call: the NaN result, and nothing throws', () => {
    spy.before = (index) => { if (index === 6) throw new Error('the 7th call'); };
    let t: Transition | null = null;
    expect(() => { t = transitionMatrices(R0, V0, EPOCH, optionsOf('B', [300, 600])); }).not.toThrow();
    expectNaNResult(t, 2);
  }, SLOW);

  it('(e) the 7th call cut short by one state: the last instant is 36 NaN, the others equal a whole call\'s, states is the arc\'s', () => {
    const whole = transitionMatrices(R0, V0, EPOCH, optionsOf('B', [200, 400, 600])) as Transition;
    expect(whole.matrices.every(allFinite)).toBe(true);
    spy.calls.length = 0;
    spy.after = (index, run) => {
      const r = run as CowellResult;
      return index === 6 ? { ...r, states: r.states.slice(0, -1) } : r;
    };
    const t = transitionMatrices(R0, V0, EPOCH, optionsOf('B', [200, 400, 600])) as Transition;
    expect(t).not.toBeNull();
    expect(arcIndex()).not.toBe(6);
    expect(t.matrices.length).toBe(3);
    expect(allNaN(t.matrices[2])).toBe(true);
    expect(t.matrices[0]).toEqual(whole.matrices[0]);
    expect(t.matrices[1]).toEqual(whole.matrices[1]);
    expect(t.states).toEqual(whole.states);
    expect(t.states.length).toBe(3);
    expect(t.dr).toBe(whole.dr);
    expect(t.dv).toBe(whole.dv);
  }, SLOW);

  it('(f) one +Infinity in one state of the 7th call: that instant is 36 NaN, the others finite', () => {
    spy.after = (index, run) => {
      const r = run as CowellResult;
      if (index !== 6) return r;
      const states: State[] = r.states.map((s, k) => (k === 1 ? { r: { ...s.r }, v: { ...s.v, y: Infinity } } : s));
      return { ...r, states };
    };
    const t = transitionMatrices(R0, V0, EPOCH, optionsOf('B', [200, 400, 600])) as Transition;
    expect(t).not.toBeNull();
    expect(arcIndex()).not.toBe(6);
    expect(allFinite(t.matrices[0])).toBe(true);
    expect(allNaN(t.matrices[1])).toBe(true);
    expect(allFinite(t.matrices[2])).toBe(true);
    expect(t.states.length).toBe(3);
  }, SLOW);

  it('(g) while run k is going the caller gets (k + f) / 25 for the f the run reported, and (k + 1) / 25 when it ends', () => {
    const got: number[] = [];
    const t = transitionMatrices(R0, V0, EPOCH, optionsOf('B'), { onProgress: (f) => { got.push(f); } });
    expect(t).not.toBeNull();
    expect(calls().length).toBe(25);
    const expected: number[] = [];
    calls().forEach((c, k) => {
      expect(c.reports.length, `run ${k} reported nothing`).toBeGreaterThan(0);
      for (const r of c.reports) expected.push((k + r.f) / 25);
      expected.push((k + 1) / 25);
    });
    expect(got.length).toBe(expected.length);
    got.forEach((f, n) => expect(Math.abs(f - expected[n]) <= 1e-12, `call ${n}: ${f} against ${expected[n]}`).toBe(true));
    expect(got[got.length - 1]).toBe(1);
  }, SLOW);

  it('(g) after the caller returns false the run\'s own callback returns false and the propagator is not called again', () => {
    let stoppedIn = -1, callsAfter = 0;
    const t = transitionMatrices(R0, V0, EPOCH, optionsOf('B'), {
      onProgress: () => {
        if (stoppedIn >= 0) { callsAfter++; return undefined; }
        if (spy.reporting >= 3) { stoppedIn = spy.reporting; return false; }
        return undefined;
      },
    });
    expect(t).toBeNull();
    expect(stoppedIn).toBe(3);
    expect(callsAfter).toBe(0);
    expect(calls().length).toBe(stoppedIn + 1);
    const reports = calls()[stoppedIn].reports;
    expect(reports.length).toBeGreaterThan(0);
    expect(reports[reports.length - 1].answer).toBe(false);
    for (const r of reports.slice(0, -1)) expect(r.answer === false).toBe(false);
  }, SLOW);

  it('from the text: the caller\'s onProgress throwing gives the NaN result, in the arc and in a displaced run', () => {
    for (const at of [1, 40]) {
      let n = 0;
      let t: Transition | null = null;
      expect(() => {
        t = transitionMatrices(R0, V0, EPOCH, optionsOf('B'), { onProgress: () => { if (++n === at) throw new Error('the caller'); } });
      }, `thrown at call ${at}`).not.toThrow();
      expectNaNResult(t, 1);
    }
  }, SLOW);
});

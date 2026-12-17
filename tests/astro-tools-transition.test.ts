/**
 * The transition matrix of a flown arc (OE-7 Task 1, E-3; docs/development/plan/S20-3B-OE7.md, section 6):
 * src/astro/tools/transition.ts against two references that share nothing with it.
 *
 * - `exact`: the exact linearization of two-body motion in many digits
 *   (tests/fixtures/astro/tools/transition/exact-transition.json, made by make_exact_fixture.py there): level A on
 *   PF-16's six orbits, arcs of 60 s, 600 s, 5,400 s and 21,600 s and the whole span every 6 h, and `station`'s whole
 *   span once more with theta 3e-4. 31 cases, 77 matrices.
 * - `orekit`: the reference tool's own matrix (orekit-transition.json, made by make_orekit_fixture.py in the reference
 *   environment): levels A to D on the six orbits and level G on `station` and `transfer`, every 6 h. 26 cases,
 *   204 matrices.
 *
 * Every case is flown as PF-16's tests fly it: the level's forces, the fixture's spacecraft, the reference's constants
 * and Earth orientation, from the stored start state and epoch.
 *
 * Form B, the measure of a matrix: for each of the four 3 x 3 blocks (position from position, position from velocity,
 * velocity from position, velocity from velocity) the largest |M - reference| over the largest |reference| in that
 * block; B is the largest of the four. A case's figure is the worst B over its instants; an instant of 0 is not
 * measured this way. A matrix is 36 numbers, row-major, rows and columns x, y, z, vx, vy, vz. Metres, seconds, m/s.
 *
 * Rows T1 to T13 are the task's acceptance set, with T10's additions of the review round. Row T14, the runs seen
 * through a spy on the propagator, is in tests/astro-tools-transition-runs.test.ts. The cases marked "from the text"
 * pin a sentence of the task's "Behaviour the signatures do not settle" that no row names.
 */
import { describe, expect, it, vi } from 'vitest';
import exactFixture from './fixtures/astro/tools/transition/exact-transition.json';
import orekitFixture from './fixtures/astro/tools/transition/orekit-transition.json';
import { phaseDisplacement, transitionMatrices, type Transition } from '../src/astro/tools/transition';
import { propagateCowell, type CowellOptions } from '../src/astro/propagate/core';
import {
  REFERENCE_CONSTANTS, bodyOf, levelForces, orbit, referenceEop, type Level,
} from './fixtures/astro/propagate/pf16-cases';
import type { Jd2 } from '../src/astro/base/time';
import type { V3 } from '../src/astro/base/geodesy';

interface Case {
  orbit: string; level: Level; epoch: Jd2; r0: number[]; v0: number[]; times: number[];
  theta: number; dr: number; dv: number; matrices: number[][];
}
interface Fixture { meta: { counts: { cases: number; matrices: number } }; cases: Case[] }

const EXACT = exactFixture as unknown as Fixture;
const OREKIT = orekitFixture as unknown as Fixture;
const SLOW = 120_000;
const BAD = [NaN, Infinity, -Infinity];
const BLOCKS: [number, number][] = [[0, 0], [0, 3], [3, 0], [3, 3]];

const v3 = (a: number[]): V3 => ({ x: a[0], y: a[1], z: a[2] });
const optionsOf = (c: Case, times: number[] = c.times): CowellOptions => {
  const o = orbit(c.orbit);
  return { forces: levelForces(o, c.level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times };
};

/** Form B of one matrix against its reference. NaN anywhere gives NaN, which no bound passes. */
function formB(m: number[], ref: number[]): number {
  let worst = 0;
  for (const [a, b] of BLOCKS) {
    let d = 0, big = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const k = 6 * (a + i) + b + j;
      d = Math.max(d, Math.abs(m[k] - ref[k]));
      big = Math.max(big, Math.abs(ref[k]));
    }
    worst = Math.max(worst, d / big);
  }
  return worst;
}

/** One run of the module per case, with the default theta unless the case stores another; kept for the rows that read it again. */
const made = new Map<Case, Transition>();
function resultOf(c: Case): Transition {
  const seen = made.get(c);
  if (seen) return seen;
  const t = c.theta === 1e-3
    ? transitionMatrices(v3(c.r0), v3(c.v0), c.epoch, optionsOf(c))
    : transitionMatrices(v3(c.r0), v3(c.v0), c.epoch, optionsOf(c), { theta: c.theta });
  if (t === null) throw new Error(`${c.orbit} ${c.level}: null without an onProgress`);
  made.set(c, t);
  return t;
}

/** The case's figure: the worst form B over its instants other than 0. */
function figure(c: Case): number {
  const t = resultOf(c);
  expect(t.matrices.length).toBe(c.times.length);
  expect(t.states.length).toBe(c.times.length);
  let worst = 0;
  c.times.forEach((time, k) => {
    expect(t.matrices[k].length).toBe(36);
    if (time !== 0) worst = Math.max(worst, formB(t.matrices[k], c.matrices[k]));
  });
  return worst;
}

const within = (x: number, ref: number, relative: number): boolean => Math.abs(x - ref) <= relative * Math.abs(ref);
const allNaN = (m: number[]): boolean => m.length === 36 && m.every((x) => Number.isNaN(x));
const allFinite = (m: number[]): boolean => m.length === 36 && m.every((x) => Number.isFinite(x));

/** The NaN result: no states, one array of 36 NaN per instant asked, NaN displacements. */
function expectNaNResult(t: Transition | null, instants: number): void {
  expect(t).not.toBeNull();
  const r = t as Transition;
  expect(r.states).toEqual([]);
  expect(r.matrices.length).toBe(instants);
  for (const m of r.matrices) expect(allNaN(m)).toBe(true);
  expect(r.dr).toBeNaN();
  expect(r.dv).toBeNaN();
}

const isWhole = (c: Case): boolean => c.times.length > 1;
const SHORT = EXACT.cases.filter((c) => !isWhole(c));
const WHOLE = EXACT.cases.filter((c) => isWhole(c) && c.theta === 1e-3);
const T12 = EXACT.cases.filter((c) => c.theta !== 1e-3);
const STATION_WHOLE = WHOLE.find((c) => c.orbit === 'station') as Case;
const ofLevel = (...levels: Level[]): Case[] => OREKIT.cases.filter((c) => levels.includes(c.level));
const one = (name: string, level: Level): Case => {
  const c = OREKIT.cases.find((x) => x.orbit === name && x.level === level);
  if (!c) throw new Error(`no orekit case ${name} ${level}`);
  return c;
};

describe('the fixtures are the ones the task names', () => {
  it('counts: exact 31 cases and 77 matrices, orekit 26 cases and 204 matrices', () => {
    const count = (f: Fixture) => ({ cases: f.cases.length, matrices: f.cases.reduce((n, c) => n + c.matrices.length, 0) });
    expect(count(EXACT)).toEqual({ cases: 31, matrices: 77 });
    expect(EXACT.meta.counts).toEqual({ cases: 31, matrices: 77 });
    expect(count(OREKIT)).toEqual({ cases: 26, matrices: 204 });
    expect(OREKIT.meta.counts).toEqual({ cases: 26, matrices: 204 });
  });

  it('shapes: the arcs, the instants and the levels', () => {
    expect(SHORT.length).toBe(24);
    expect(WHOLE.length).toBe(6);
    expect(T12.length).toBe(1);
    for (const c of [...EXACT.cases, ...OREKIT.cases]) {
      expect(c.matrices.length).toBe(c.times.length);
      for (const m of c.matrices) expect(allFinite(m)).toBe(true);
      expect(c.r0.length).toBe(3);
      expect(c.v0.length).toBe(3);
      expect(c.epoch).toEqual(orbit(c.orbit).epoch.utcJd);
    }
    for (const c of EXACT.cases) expect(c.level).toBe('A');
    for (const name of ['station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya']) {
      expect(SHORT.filter((c) => c.orbit === name).map((c) => c.times[0])).toEqual([60, 600, 5400, 21600]);
      const whole = WHOLE.find((c) => c.orbit === name) as Case;
      const span = orbit(name).spanDays * 86400;
      const sixHourly = Array.from({ length: span / 21600 }, (_, k) => 21600 * (k + 1));
      expect(whole.times).toEqual(name === 'station' ? [0, ...sixHourly] : sixHourly);
      for (const level of ['A', 'B', 'C', 'D'] as Level[]) expect(one(name, level).times).toEqual(sixHourly);
    }
    expect(T12[0].orbit).toBe('station');
    expect(T12[0].theta).toBe(3e-4);
    expect(T12[0].times).toEqual([21600, 43200, 64800, 86400]);
    expect(ofLevel('G').map((c) => c.orbit)).toEqual(['station', 'transfer']);
    expect(OREKIT.cases.every((c) => c.theta === 1e-3)).toBe(true);
  });
});

describe('against the exact linearization of two-body motion', () => {
  it('T1: the four short arcs on the six orbits, within 5e-9', () => {
    for (const c of SHORT) expect(figure(c), `${c.orbit} ${c.times[0]} s`).toBeLessThanOrEqual(5e-9);
  }, SLOW);

  it('T2: the whole spans on the six orbits, within 1e-8', () => {
    for (const c of WHOLE) expect(figure(c), c.orbit).toBeLessThanOrEqual(1e-8);
  }, SLOW);

  it('T9: the matrix at an instant of 0 is the identity, bit for bit, and the others are inside T2', () => {
    const c = STATION_WHOLE;
    expect(c.times[0]).toBe(0);
    const t = resultOf(c);
    t.matrices[0].forEach((x, k) => expect(Object.is(x, k % 7 === 0 ? 1 : 0), `entry ${k}: ${x}`).toBe(true));
    expect(figure(c)).toBeLessThanOrEqual(1e-8);
  }, SLOW);

  it('T12: theta 3e-4, the displacements as stored and the matrix within 1.5e-8', () => {
    const c = T12[0];
    const t = resultOf(c);
    expect(within(t.dr, c.dr, 1e-12)).toBe(true);
    expect(within(t.dv, c.dv, 1e-12)).toBe(true);
    const alone = phaseDisplacement(v3(c.r0), v3(c.v0), c.times[c.times.length - 1], c.theta);
    expect(within(alone.dr, c.dr, 1e-12)).toBe(true);
    expect(within(alone.dv, c.dv, 1e-12)).toBe(true);
    expect(c.dr).toBeLessThan(STATION_WHOLE.dr);
    expect(figure(c)).toBeLessThanOrEqual(1.5e-8);
  }, SLOW);
});

describe('against the reference tool\'s own matrix', () => {
  it('T3: levels A, B and C on the six orbits, within 1e-8', () => {
    const cases = ofLevel('A', 'B', 'C');
    expect(cases.length).toBe(18);
    for (const c of cases) expect(figure(c), `${c.orbit} ${c.level}`).toBeLessThanOrEqual(1e-8);
  }, SLOW);

  it('T4: level D on station, sun-synchronous and gps, within 3e-8', () => {
    for (const name of ['station', 'sun-synchronous', 'gps']) expect(figure(one(name, 'D')), name).toBeLessThanOrEqual(3e-8);
  }, SLOW);

  it('T5: level D on geostationary, within 1e-7', () => {
    expect(figure(one('geostationary', 'D'))).toBeLessThanOrEqual(1e-7);
  }, SLOW);

  it('T6: level D on transfer within 3e-7 and on molniya within 2e-7', () => {
    expect(figure(one('transfer', 'D'))).toBeLessThanOrEqual(3e-7);
    expect(figure(one('molniya', 'D'))).toBeLessThanOrEqual(2e-7);
  }, SLOW);

  it('T7: level G on station within 1e-7 and on transfer within 5e-7', () => {
    expect(figure(one('station', 'G'))).toBeLessThanOrEqual(1e-7);
    expect(figure(one('transfer', 'G'))).toBeLessThanOrEqual(5e-7);
  }, SLOW);
});

describe('the displacement rule', () => {
  it('T8: dr and dv returned, and phaseDisplacement called alone, equal the stored figures to 1e-12 in every case', () => {
    for (const c of [...EXACT.cases, ...OREKIT.cases]) {
      const label = `${c.orbit} ${c.level} to ${c.times[c.times.length - 1]} s`;
      const span = c.times[c.times.length - 1];
      const alone = c.theta === 1e-3 ? phaseDisplacement(v3(c.r0), v3(c.v0), span) : phaseDisplacement(v3(c.r0), v3(c.v0), span, c.theta);
      expect(within(alone.dr, c.dr, 1e-12), `${label}: dr ${alone.dr} against ${c.dr}`).toBe(true);
      expect(within(alone.dv, c.dv, 1e-12), `${label}: dv ${alone.dv} against ${c.dv}`).toBe(true);
      const t = resultOf(c);
      expect(within(t.dr, c.dr, 1e-12), `${label}: returned dr ${t.dr} against ${c.dr}`).toBe(true);
      expect(within(t.dv, c.dv, 1e-12), `${label}: returned dv ${t.dv} against ${c.dv}`).toBe(true);
    }
  }, SLOW);

  it('from the text: the default theta is 1e-3, and a span of 0 gives the two caps', () => {
    const c = STATION_WHOLE;
    const r0 = v3(c.r0), v0 = v3(c.v0);
    expect(phaseDisplacement(r0, v0, 86400)).toEqual(phaseDisplacement(r0, v0, 86400, 1e-3));
    const caps = phaseDisplacement(r0, v0, 0);
    expect(within(caps.dr, 1e-4 * Math.hypot(...c.r0), 1e-12)).toBe(true);
    expect(within(caps.dv, 1e-4 * Math.hypot(...c.v0), 1e-12)).toBe(true);
  });
});

describe('what it refuses, and what it does when a run fails', () => {
  const c = SHORT.find((x) => x.orbit === 'station' && x.times[0] === 600) as Case;
  const r0 = v3(c.r0), v0 = v3(c.v0);
  const good = (times: number[] = [300, 600]): Transition => {
    const t = transitionMatrices(r0, v0, c.epoch, optionsOf(c, times));
    expect(t).not.toBeNull();
    const r = t as Transition;
    expect(r.states.length).toBe(times.length);
    expect(r.matrices.length).toBe(times.length);
    for (const m of r.matrices) expect(allFinite(m)).toBe(true);
    expect(Number.isFinite(r.dr) && Number.isFinite(r.dv)).toBe(true);
    return r;
  };
  /** A bad call after a good one, for an arc and for an instant of 0 alone; neither throws. */
  const refused = (label: string, call: (times: number[]) => Transition | null): void => {
    for (const times of [[300, 600], [0]]) {
      good();
      let t: Transition | null = null;
      expect(() => { t = call(times); }, label).not.toThrow();
      expectNaNResult(t, times.length);
    }
  };

  it('T10: NaN, +Infinity and -Infinity in each component of r0 and v0 and in each part of the epoch', () => {
    for (const bad of BAD) {
      for (const key of ['x', 'y', 'z'] as const) {
        refused(`r0.${key} ${bad}`, (times) => transitionMatrices({ ...r0, [key]: bad }, v0, c.epoch, optionsOf(c, times)));
        refused(`v0.${key} ${bad}`, (times) => transitionMatrices(r0, { ...v0, [key]: bad }, c.epoch, optionsOf(c, times)));
      }
      for (const key of ['a', 'b'] as const) {
        refused(`epoch.${key} ${bad}`, (times) => transitionMatrices(r0, v0, { ...c.epoch, [key]: bad }, optionsOf(c, times)));
      }
    }
  }, SLOW);

  it('T10: NaN, +Infinity and -Infinity in an entry of o.times and in theta', () => {
    for (const bad of BAD) {
      for (const times of [[bad, 600], [300, bad], [bad], [0, bad]]) {
        good();
        let t: Transition | null = null;
        expect(() => { t = transitionMatrices(r0, v0, c.epoch, optionsOf(c, times)); }, `times ${times}`).not.toThrow();
        expectNaNResult(t, times.length);
      }
      refused(`theta ${bad}`, (times) => transitionMatrices(r0, v0, c.epoch, optionsOf(c, times), { theta: bad }));
    }
  }, SLOW);

  it('T10: each refused shape of o.times, and equal entries allowed', () => {
    for (const times of [[], [-1, 600], [-1e-9], [600, 300], [0, 600, 300]]) {
      good();
      let t: Transition | null = null;
      expect(() => { t = transitionMatrices(r0, v0, c.epoch, optionsOf(c, times)); }, `times [${times}]`).not.toThrow();
      expectNaNResult(t, times.length);
    }
    const twice = good([600, 600]);
    expect(twice.matrices[1]).toEqual(twice.matrices[0]);
  }, SLOW);

  it('T10: each refused option, and the same options spelled out as their defaults are not refused', () => {
    const plain = good();
    refused('thrust', (times) => transitionMatrices(r0, v0, c.epoch, { ...optionsOf(c, times), thrust: { force: { x: 0, y: 0, z: 0 }, flow: 0 } }));
    refused('backwardGravity', (times) => transitionMatrices(r0, v0, c.epoch, { ...optionsOf(c, times), backwardGravity: true }));
    refused('stop: reentry', (times) => transitionMatrices(r0, v0, c.epoch, { ...optionsOf(c, times), stop: 'reentry' }));
    const spelled = transitionMatrices(r0, v0, c.epoch, { ...optionsOf(c, [300, 600]), backwardGravity: false, stop: 'none' });
    expect(spelled).toEqual(plain);
  }, SLOW);

  it('T10: a displacement rule that gives NaN is refused: a theta of 0 or below, a hyperbolic state, no radius, no speed', () => {
    const fast = { x: 2 * v0.x, y: 2 * v0.y, z: 2 * v0.z };
    const zero = { x: 0, y: 0, z: 0 };
    refused('theta 0', (times) => transitionMatrices(r0, v0, c.epoch, optionsOf(c, times), { theta: 0 }));
    refused('theta below 0', (times) => transitionMatrices(r0, v0, c.epoch, optionsOf(c, times), { theta: -1e-3 }));
    refused('hyperbolic', (times) => transitionMatrices(r0, fast, c.epoch, optionsOf(c, times)));
    refused('r0 of zero', (times) => transitionMatrices(zero, v0, c.epoch, optionsOf(c, times)));
    refused('v0 of zero', (times) => transitionMatrices(r0, zero, c.epoch, optionsOf(c, times)));
  }, SLOW);

  it('T10: phaseDisplacement with each of its numbers bad, a span under 0, a theta of 0 and a hyperbolic state', () => {
    const none = { dr: NaN, dv: NaN };
    const ok = phaseDisplacement(r0, v0, 600, 1e-3);
    expect(Number.isFinite(ok.dr) && ok.dr > 0 && Number.isFinite(ok.dv) && ok.dv > 0).toBe(true);
    for (const bad of BAD) {
      for (const key of ['x', 'y', 'z'] as const) {
        expect(phaseDisplacement({ ...r0, [key]: bad }, v0, 600, 1e-3), `r0.${key} ${bad}`).toEqual(none);
        expect(phaseDisplacement(r0, { ...v0, [key]: bad }, 600, 1e-3), `v0.${key} ${bad}`).toEqual(none);
      }
      expect(phaseDisplacement(r0, v0, bad, 1e-3), `span ${bad}`).toEqual(none);
      expect(phaseDisplacement(r0, v0, 600, bad), `theta ${bad}`).toEqual(none);
    }
    expect(phaseDisplacement(r0, v0, -1, 1e-3)).toEqual(none);
    expect(phaseDisplacement(r0, v0, 600, 0)).toEqual(none);
    expect(phaseDisplacement(r0, v0, 600, -1e-3)).toEqual(none);
    expect(phaseDisplacement(r0, { x: 2 * v0.x, y: 2 * v0.y, z: 2 * v0.z }, 600, 1e-3)).toEqual(none);
    expect(phaseDisplacement({ x: 0, y: 0, z: 0 }, v0, 600, 1e-3)).toEqual(none);
    expect(phaseDisplacement(r0, { x: 0, y: 0, z: 0 }, 600, 1e-3)).toEqual(none);
    expect(phaseDisplacement(r0, v0, 600, 1e-3)).toEqual(ok);
  });

  it('T10: magnitudes no orbit has, where the formula gives 0 or NaN, give { dr: NaN, dv: NaN }', () => {
    const none = { dr: NaN, dv: NaN };
    // a radius of 1e-110 m with the speed of a circle there: finite inputs and an ellipse, but a cubed underflows
    const tiny = { x: 1e-110, y: 0, z: 0 }, quick = { x: 0, y: 6e61, z: 0 };
    expect(Number.isFinite(1 / (2 / 1e-110 - 6e61 * 6e61 / 3.986004415e14))).toBe(true);
    expect(phaseDisplacement(tiny, quick, 600, 1e-3)).toEqual(none);
    expect(phaseDisplacement(tiny, quick, 600)).toEqual(none);
    // a span so large that the denominators overflow, at an ordinary state: both displacements would come out 0
    expect(phaseDisplacement(r0, v0, 1e308, 1e-3)).toEqual(none);
    expect(phaseDisplacement(r0, v0, Number.MAX_VALUE)).toEqual(none);
    // with a span of 0 the same tiny state has caps that are finite and above 0, and is not refused
    const caps = phaseDisplacement(tiny, quick, 0);
    expect(within(caps.dr, 1e-114, 1e-12) && within(caps.dv, 6e57, 1e-12)).toBe(true);
  });

  it('T10: a span of -0 gives the caps, and instants [-0] the identity', () => {
    const caps = phaseDisplacement(r0, v0, 0);
    expect(Number.isFinite(caps.dr) && caps.dr > 0 && Number.isFinite(caps.dv) && caps.dv > 0).toBe(true);
    expect(phaseDisplacement(r0, v0, -0)).toEqual(caps);
    expect(phaseDisplacement(r0, v0, -0, 3e-4)).toEqual(caps);
    const t = transitionMatrices(r0, v0, c.epoch, optionsOf(c, [-0]));
    expect(t).not.toBeNull();
    const r = t as Transition;
    expect(r.matrices.length).toBe(1);
    r.matrices[0].forEach((x, k) => expect(Object.is(x, k % 7 === 0 ? 1 : 0), `entry ${k}: ${x}`).toBe(true));
    expect(r.states.length).toBe(1);
    expect(within(r.dr, caps.dr, 1e-12) && within(r.dv, caps.dv, 1e-12)).toBe(true);
  });

  it('T10: nothing is kept between calls: a good call after all of these equals the first', () => {
    const first = good();
    transitionMatrices({ ...r0, x: NaN }, v0, c.epoch, optionsOf(c, [300, 600]));
    transitionMatrices(r0, v0, c.epoch, optionsOf(c, []));
    expect(good()).toEqual(first);
  }, SLOW);

  it('T13: an eop that throws when called gives the NaN result, and nothing throws', () => {
    const o = orbit('station');
    const options: CowellOptions = {
      forces: levelForces(o, 'B'), body: bodyOf(o), constants: REFERENCE_CONSTANTS, times: [600],
      eop: () => { throw new Error('eop called'); },
    };
    let t: Transition | null = null;
    expect(() => { t = transitionMatrices(r0, v0, c.epoch, options); }).not.toThrow();
    expectNaNResult(t, 1);
  }, SLOW);
});

describe('progress, and what the caller\'s options are left as', () => {
  const c = STATION_WHOLE;
  const r0 = v3(c.r0), v0 = v3(c.v0);

  it('T11: onProgress lies in 0 to 1, never falls, is called at least 25 times and ends at exactly 1', () => {
    const seen: number[] = [];
    const t = transitionMatrices(r0, v0, c.epoch, optionsOf(c), { onProgress: (f) => { seen.push(f); } });
    expect(t).not.toBeNull();
    expect(seen.length).toBeGreaterThanOrEqual(25);
    seen.forEach((f, k) => {
      expect(f >= 0 && f <= 1, `call ${k}: ${f}`).toBe(true);
      if (k > 0) expect(f >= seen[k - 1], `call ${k}: ${f} after ${seen[k - 1]}`).toBe(true);
    });
    expect(seen[seen.length - 1]).toBe(1);
    expect((t as Transition).matrices).toEqual(resultOf(c).matrices);
  }, SLOW);

  it('T11: returning false at the first call past 0.5 gives null and no later call', () => {
    const seen: number[] = [];
    let stopped = -1;
    const t = transitionMatrices(r0, v0, c.epoch, optionsOf(c), {
      onProgress: (f) => {
        seen.push(f);
        if (stopped < 0 && f > 0.5) { stopped = seen.length; return false; }
        return undefined;
      },
    });
    expect(t).toBeNull();
    expect(stopped).toBeGreaterThan(0);
    expect(seen.length).toBe(stopped);
    expect(seen[seen.length - 1]).toBeLessThan(1);
  }, SLOW);

  it('T11: only false (=== false) ends it: 0, an empty string, null and undefined do not', () => {
    for (const answer of [0, '', null, undefined]) {
      const t = transitionMatrices(r0, v0, c.epoch, optionsOf(c, [600]), { onProgress: () => answer as unknown as void });
      expect(t, `returning ${JSON.stringify(answer)}`).not.toBeNull();
    }
  }, SLOW);

  it('T11: the caller\'s o.onState and o.onProgress are never called, and o is left as it was', () => {
    const onState = vi.fn();
    const onProgress = vi.fn();
    const o: CowellOptions = { ...optionsOf(c), onState, onProgress, recordShadow: true, tolerance: 1e-13 };
    const before = {
      ...o, times: [...o.times], forces: structuredClone(o.forces), body: { ...o.body }, constants: { ...o.constants },
    };
    const t = transitionMatrices(r0, v0, c.epoch, o);
    expect(t).not.toBeNull();
    expect(onState).not.toHaveBeenCalled();
    expect(onProgress).not.toHaveBeenCalled();
    expect(o).toEqual(before);
    expect(o.onState).toBe(onState);
    expect(o.onProgress).toBe(onProgress);
    expect(o.eop).toBe(referenceEop);
    expect((t as Transition).matrices).toEqual(resultOf(c).matrices);
  }, SLOW);

  it('T11: states are, bit for bit, those of propagateCowell with the same o and recordShadow false', () => {
    const arc = propagateCowell(r0, v0, c.epoch, { ...optionsOf(c), recordShadow: false });
    expect(arc.states.length).toBe(c.times.length);
    expect(resultOf(c).states).toEqual(arc.states);
  }, SLOW);

  it('from the text: when every instant is 0 the identity comes back, with the caps, and onProgress is called once, with 1', () => {
    const seen: number[] = [];
    const t = transitionMatrices(r0, v0, c.epoch, optionsOf(c, [0, 0]), { onProgress: (f) => { seen.push(f); } });
    expect(t).not.toBeNull();
    const r = t as Transition;
    expect(seen).toEqual([1]);
    expect(r.matrices.length).toBe(2);
    for (const m of r.matrices) m.forEach((x, k) => expect(Object.is(x, k % 7 === 0 ? 1 : 0)).toBe(true));
    expect(r.states).toEqual(propagateCowell(r0, v0, c.epoch, { ...optionsOf(c, [0, 0]), recordShadow: false }).states);
    expect(r.dr).toBe(phaseDisplacement(r0, v0, 0).dr);
    expect(r.dv).toBe(phaseDisplacement(r0, v0, 0).dv);
  });
});

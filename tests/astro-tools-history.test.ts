/**
 * The scatter of states carried to one instant about the state they are compared with (OE-7 Task 3;
 * docs/development/plan/S20-3B-OE7.md, section 8): `scatterOf` of src/astro/tools/history.ts against two references
 * that share nothing with it. The fixtures are in tests/fixtures/astro/tools/history/, each beside its generator.
 *
 * - `exact` (exact-history.json): the task's arithmetic at 50 digits on stored doubles. 54 cases on PF-16's six
 *   orbits: 2, 3, 5, 14 and 60 carried states with the scatter as it is (`ratio` 1), and 3, 5, 14 and 60 with the
 *   scatter a hundredth of the newest state's own offset (`ratio` 100). Four special cases.
 * - `orekit` (orekit-history.json): histories of 14 earlier element sets and a newest one, each carried to the
 *   newest epoch by the reference tool's SGP4, with the 50-digit figures of the scatter on those states. This file
 *   reads the stored states only (row H7); tests/oe7-history.test.ts reads the sets (rows H8 to H12).
 *
 * A state is six numbers, m and m/s. A matrix is 36 numbers, row-major, rows and columns position r, s, w then
 * velocity r, s, w; a fixture stores the 21 numbers of its upper triangle.
 *
 * The measures. Sigma: |module / reference - 1| for each sigma. Block: for each of the four 3 x 3 blocks the largest
 * |C - reference| over the largest |reference| in the block, the largest of the four. Mean: each number of `mean`
 * less the reference's, over the reference's sigma about the mean of that component (about zero with one state).
 *
 * Rows H1 to H7 of the task's acceptance set (H2 on H8's and H9's scatter is in tests/oe7-history.test.ts). A case marked "from the text" pins a sentence of the task's
 * "Behaviour the signatures do not settle" that no row names.
 */
import { describe, expect, it } from 'vitest';
import exactFixture from './fixtures/astro/tools/history/exact-history.json';
import orekitFixture from './fixtures/astro/tools/history/orekit-history.json';
import { scatterOf, type Scatter } from '../src/astro/tools/history';
import { rswBasis, type State } from '../src/astro/base/frames';

interface Figures { mean: number[]; covariance: (number | null)[]; sigmas: (number | null)[]; aboutZero: number[]; zeroSigmas: number[]; size: number }
interface ExactCase extends Figures { orbit: string; count: number; ratio: number; newest: number[]; carried: number[][]; differences?: number[][] }
interface SpecialCase extends Figures { case: string; what: string; newest: number[]; carried: number[][]; count: number; differences: number[][] }
interface ExactFixture {
  meta: {
    seeds: { seed: number };
    selfChecks: {
      floatsAgainstDigits: { bounds: Record<string, number>; room: number; worst: Record<string, { figure: number }> };
      leastSigma: { floor: number; least: number };
      shortcutOutside: { least: number; worst: number };
    };
    counts: { cases: number; special: number; withDifferences: number };
  };
  cases: ExactCase[];
  special: SpecialCase[];
}
interface OrekitHistory { name: string; lines: string[][]; states: number[][]; ages: number[]; all: Figures; week: Figures & { indices: number[] } }
interface OrekitFixture {
  meta: {
    made: { seed: number; fourth: { name: string; leftOut: string | null } };
    selfChecks: {
      bounds: { position: number; velocity: number; figures: { sigma: number; block: number; mean: number }; draws: number; epochOffAtLeast: number };
      histories: Record<string, {
        states: { position: number; velocity: number };
        all: { sigma: number; block: number; mean: number }; week: { sigma: number; block: number; mean: number };
        draws: number; epochOff: number;
      }>;
    };
    counts: { histories: number; sets: number; week: number[] };
  };
  histories: OrekitHistory[];
}

const EXACT = exactFixture as unknown as ExactFixture;
const OREKIT = orekitFixture as unknown as OrekitFixture;
const NAMES = ['station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya'];
const SHAPES: [number, number][] = [[1, 2], [1, 3], [1, 5], [1, 14], [1, 60], [100, 3], [100, 5], [100, 14], [100, 60]];
const BAD = [NaN, Infinity, -Infinity];
const BLOCKS: [number, number][] = [[0, 0], [0, 3], [3, 0], [3, 3]];
/** Row H1's bounds. */
const H1 = { sigma: 1e-11, block: 1e-11, zeroSigma: 1e-12, zeroBlock: 1e-13, mean: 5e-11, size: 1e-13, differences: 1e-13 };

const stateOf = (a: readonly number[]): State => ({ r: { x: a[0], y: a[1], z: a[2] }, v: { x: a[3], y: a[4], z: a[5] } });
const numbersOf = (s: State): number[] => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];

/** The 36 numbers of 21 stored ones (the upper triangle, row-major). */
function mirrored(tri: readonly (number | null)[]): number[] {
  if (tri.length !== 21) throw new Error(`a stored matrix of ${tri.length} numbers`);
  const m = new Array<number>(36);
  let k = 0;
  for (let i = 0; i < 6; i++) for (let j = i; j < 6; j++) { m[6 * i + j] = tri[k] ?? NaN; m[6 * j + i] = tri[k] ?? NaN; k++; }
  return m;
}

/** A measure that is NaN when any of its parts is, so that no bound passes it. */
const worstOf = (parts: number[]): number => parts.reduce((w, x) => (Number.isNaN(w) || Number.isNaN(x) ? NaN : Math.max(w, x)), 0);

function blockMeasure(c: readonly number[], ref: readonly number[]): number {
  return worstOf(BLOCKS.map(([a, b]) => {
    const d: number[] = [];
    let big = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const k = 6 * (a + i) + b + j;
      d.push(Math.abs(c[k] - ref[k]));
      big = Math.max(big, Math.abs(ref[k]));
    }
    return worstOf(d) / big;
  }));
}
const sigmaMeasure = (sigmas: readonly number[], ref: readonly (number | null)[]): number =>
  worstOf(sigmas.map((s, i) => Math.abs(s / (ref[i] as number) - 1)));
const meanMeasure = (mean: readonly number[], ref: readonly number[], refSigmas: readonly (number | null)[]): number =>
  worstOf(mean.map((m, i) => Math.abs(m - ref[i]) / (refSigmas[i] as number)));
/** Each number of each difference less the reference's, over the length of its half of that difference. */
function differencesMeasure(d: readonly number[][], ref: readonly number[][]): number {
  const parts: number[] = [];
  ref.forEach((r, k) => {
    for (const h of [0, 3]) {
      const length = Math.hypot(r[h], r[h + 1], r[h + 2]);
      for (let i = 0; i < 3; i++) parts.push(Math.abs(d[k][h + i] - r[h + i]) / length);
    }
  });
  return worstOf(parts);
}
const relative = (x: number, ref: number): number => Math.abs(x / ref - 1);

function expectShape(r: Scatter, count: number, label: string): void {
  expect(r.count, label).toBe(count);
  expect(Array.isArray(r.differences), label).toBe(true);
  expect(r.differences.length, label).toBe(count);
  for (const d of r.differences) expect(d.length, label).toBe(6);
  expect([r.mean.length, r.covariance.length, r.sigmas.length, r.aboutZero.length, r.zeroSigmas.length], label).toEqual([6, 36, 6, 36, 6]);
}

/**
 * Row H2. With one carried state the covariance is NaN in every number, which no entry equals; there its sigmas are
 * still the roots of its diagonal (NaN), and the matrix about zero is held as for the others.
 */
function expectH2(r: Scatter, label: string): void {
  expect(r.differences.length === r.count, `${label}: differences.length`).toBe(true);
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      if (r.count !== 1) expect(r.covariance[6 * i + j] === r.covariance[6 * j + i], `${label}: covariance ${i},${j}`).toBe(true);
      expect(r.aboutZero[6 * i + j] === r.aboutZero[6 * j + i], `${label}: aboutZero ${i},${j}`).toBe(true);
    }
    expect(Object.is(r.sigmas[i], Math.sqrt(r.covariance[7 * i])), `${label}: sigmas[${i}]`).toBe(true);
    expect(Object.is(r.zeroSigmas[i], Math.sqrt(r.aboutZero[7 * i])), `${label}: zeroSigmas[${i}]`).toBe(true);
    expect(r.covariance[7 * i] < 0, `${label}: covariance[${7 * i}] is negative`).toBe(false);
    expect(r.aboutZero[7 * i] < 0, `${label}: aboutZero[${7 * i}] is negative`).toBe(false);
  }
}

/** Row H1's figures of one result against stored ones (`differences` where stored). */
function expectH1(r: Scatter, ref: Figures & { differences?: number[][] }, count: number, label: string): void {
  expectShape(r, count, label);
  expect(sigmaMeasure(r.sigmas, ref.sigmas), `${label}: sigmas about the mean`).toBeLessThanOrEqual(H1.sigma);
  expect(blockMeasure(r.covariance, mirrored(ref.covariance)), `${label}: covariance`).toBeLessThanOrEqual(H1.block);
  expect(sigmaMeasure(r.zeroSigmas, ref.zeroSigmas), `${label}: sigmas about zero`).toBeLessThanOrEqual(H1.zeroSigma);
  expect(blockMeasure(r.aboutZero, mirrored(ref.aboutZero)), `${label}: aboutZero`).toBeLessThanOrEqual(H1.zeroBlock);
  expect(meanMeasure(r.mean, ref.mean, ref.sigmas), `${label}: mean`).toBeLessThanOrEqual(H1.mean);
  expect(relative(r.size, ref.size), `${label}: size`).toBeLessThanOrEqual(H1.size);
  if (ref.differences) expect(differencesMeasure(r.differences, ref.differences), `${label}: differences`).toBeLessThanOrEqual(H1.differences);
}

/** The NaN result of `count` carried states: every number of it. */
function expectNaNResult(r: Scatter, count: number, label: string): void {
  expectShape(r, count, label);
  const all = [...r.differences.flat(), ...r.mean, ...r.covariance, ...r.sigmas, ...r.aboutZero, ...r.zeroSigmas, r.size];
  expect(all.length, label).toBe(6 * count + 91);
  expect(all.every((x) => Number.isNaN(x)), `${label}: every number NaN`).toBe(true);
}

const everyNumber = (r: Scatter): number[] => [r.count, ...r.differences.flat(), ...r.mean, ...r.covariance, ...r.sigmas, ...r.aboutZero, ...r.zeroSigmas, r.size];
const resultOf = (c: { carried: number[][]; newest: number[] }): Scatter => scatterOf(c.carried.map(stateOf), stateOf(c.newest));
const labelOf = (c: ExactCase): string => `${c.orbit}, ${c.count} states, ratio ${c.ratio}`;
const specialOf = (key: string): SpecialCase => {
  const s = EXACT.special.find((x) => x.case === key);
  if (!s) throw new Error(`no special case (${key})`);
  return s;
};
/** The good case the walks start from: five carried states on `station`, the scatter as it is. */
const FIVE = EXACT.cases.find((c) => c.orbit === 'station' && c.count === 5 && c.ratio === 1) as ExactCase;

describe('the fixtures are the ones the task names', () => {
  it('exact: 54 cases in the order of the orbits and the shapes, 30 of them with their differences, and 4 special cases', () => {
    expect(EXACT.meta.counts).toEqual({ cases: 54, special: 4, withDifferences: 30 });
    expect(EXACT.cases.map((c) => [c.orbit, c.ratio, c.count])).toEqual(NAMES.flatMap((n) => SHAPES.map(([ratio, count]) => [n, ratio, count])));
    for (const c of EXACT.cases) {
      expect(c.newest.length).toBe(6);
      expect(c.carried.length).toBe(c.count);
      expect(c.carried.every((s) => s.length === 6 && s.every((x) => Number.isFinite(x)))).toBe(true);
      expect([c.mean.length, c.covariance.length, c.sigmas.length, c.aboutZero.length, c.zeroSigmas.length]).toEqual([6, 21, 6, 21, 6]);
      expect(c.differences !== undefined).toBe(c.count <= 5);
      if (c.differences) expect(c.differences.map((d) => d.length)).toEqual(new Array(c.count).fill(6));
      // one newest state an orbit
      expect(c.newest).toEqual((EXACT.cases.find((x) => x.orbit === c.orbit) as ExactCase).newest);
    }
    expect(EXACT.special.map((s) => [s.case, s.count, s.carried.length])).toEqual([['a', 1, 1], ['b', 3, 3], ['c', 5, 5], ['d', 3, 3]]);
  });

  it('exact: the self-checks are inside their bounds, and no stored sigma is under 1e-3 of the largest of its half', () => {
    const s = EXACT.meta.selfChecks;
    expect(s.floatsAgainstDigits.bounds).toEqual(H1);
    expect(s.floatsAgainstDigits.room).toBe(0.25);
    for (const [key, bound] of Object.entries(H1)) expect(s.floatsAgainstDigits.worst[key].figure, key).toBeLessThanOrEqual(0.25 * bound);
    expect(s.leastSigma.least).toBeGreaterThanOrEqual(1e-3);
    expect(s.shortcutOutside.worst).toBeGreaterThanOrEqual(3e-11);
    const halves = (sig: (number | null)[]): number[][] => [sig.slice(0, 3) as number[], sig.slice(3) as number[]];
    for (const c of EXACT.cases) for (const half of [...halves(c.sigmas), ...halves(c.zeroSigmas)]) {
      expect(Math.min(...half) / Math.max(...half), labelOf(c)).toBeGreaterThanOrEqual(1e-3);
    }
    for (const half of halves(specialOf('a').zeroSigmas)) expect(Math.min(...half) / Math.max(...half)).toBeGreaterThanOrEqual(1e-3);
  });

  it('orekit: the three histories of the reference pre-check, 14 earlier sets and the newest each, their self-checks inside their bounds', () => {
    expect(OREKIT.histories.map((h) => h.name)).toEqual(['station', 'sun-synchronous', 'navigation']);
    expect(OREKIT.meta.counts.histories).toBe(3);
    expect(OREKIT.meta.made.seed).toBe(20261216);
    expect(OREKIT.meta.made.fourth.leftOut).not.toBeNull();
    const b = OREKIT.meta.selfChecks.bounds;
    expect(b).toEqual({ position: 1e-4, velocity: 1e-7, figures: { sigma: 1.25e-8, block: 2.5e-8, mean: 2.5e-8 }, draws: 0.1, epochOffAtLeast: 1e-5 });
    for (const h of OREKIT.histories) {
      expect(h.lines.length).toBe(15);
      expect(h.lines.every((l) => l.length === 2 && l[0].startsWith('1 ') && l[1].startsWith('2 '))).toBe(true);
      expect(h.states.length).toBe(15);
      expect(h.states.every((s) => s.length === 6 && s.every((x) => Number.isFinite(x)))).toBe(true);
      expect(h.ages.length).toBe(14);
      // the oldest first, all within two weeks, and `week` is those no older than 7 days
      for (let k = 1; k < 14; k++) expect(h.ages[k]).toBeLessThan(h.ages[k - 1]);
      expect(h.ages[0]).toBeLessThanOrEqual(14);
      expect(h.ages[13]).toBeGreaterThan(0);
      expect(h.week.indices).toEqual(h.ages.map((a, k) => (a <= 7 ? k : -1)).filter((k) => k >= 0));
      expect(h.week.indices.length).toBeGreaterThanOrEqual(3);
      const c = OREKIT.meta.selfChecks.histories[h.name];
      expect(c.states.position, h.name).toBeLessThanOrEqual(b.position);
      expect(c.states.velocity, h.name).toBeLessThanOrEqual(b.velocity);
      for (const part of [c.all, c.week]) {
        expect(part.sigma, h.name).toBeLessThanOrEqual(b.figures.sigma);
        expect(part.block, h.name).toBeLessThanOrEqual(b.figures.block);
        expect(part.mean, h.name).toBeLessThanOrEqual(b.figures.mean);
      }
      expect(c.draws, h.name).toBeLessThanOrEqual(b.draws);
      expect(c.epochOff, h.name).toBeGreaterThanOrEqual(b.epochOffAtLeast);
    }
  });
});

describe('scatterOf against 50 digits', () => {
  it('H1: the 54 cases: sigmas and block about the mean 1e-11, about zero 1e-12 and 1e-13, the mean 5e-11, size and differences 1e-13', () => {
    for (const c of EXACT.cases) expectH1(resultOf(c), c, c.count, labelOf(c));
  });

  it('H2: every result of H1 and H3 is symmetric bit for bit, its sigmas the roots of its diagonals, no diagonal entry negative', () => {
    for (const c of EXACT.cases) expectH2(resultOf(c), labelOf(c));
    for (const s of EXACT.special) expectH2(resultOf(s), `special (${s.case})`);
  });

  it('H3 (a): one carried state: its difference is the mean, the matrix about zero stands, the covariance and its sigmas are NaN', () => {
    const s = specialOf('a');
    expect(s.covariance.every((x) => x === null)).toBe(true);
    expect(s.sigmas.every((x) => x === null)).toBe(true);
    const r = resultOf(s);
    expectShape(r, 1, '(a)');
    expect(meanMeasure(r.mean, s.mean, s.zeroSigmas), 'mean, over the sigma about zero').toBeLessThanOrEqual(H1.mean);
    expect(blockMeasure(r.aboutZero, mirrored(s.aboutZero)), 'aboutZero').toBeLessThanOrEqual(H1.zeroBlock);
    expect(sigmaMeasure(r.zeroSigmas, s.zeroSigmas), 'sigmas about zero').toBeLessThanOrEqual(H1.zeroSigma);
    expect(differencesMeasure(r.differences, s.differences), 'differences').toBeLessThanOrEqual(H1.differences);
    expect(relative(r.size, s.size), 'size').toBeLessThanOrEqual(H1.size);
    expect(r.covariance.every((x) => Number.isNaN(x)), 'covariance').toBe(true);
    expect(r.sigmas.every((x) => Number.isNaN(x)), 'sigmas').toBe(true);
  });

  it('H3 (b): three carried states that are one state have no scatter about their mean, within 1e-15 of the difference', () => {
    const s = specialOf('b');
    expect(s.carried[1]).toEqual(s.carried[0]);
    expect(s.carried[2]).toEqual(s.carried[0]);
    expect(s.differences[0].slice(3)).toEqual([0, 0, 0]);
    const r = resultOf(s);
    expectShape(r, 3, '(b)');
    const largest = [0, 3].map((h) => Math.max(...s.differences[0].slice(h, h + 3).map(Math.abs)));
    expect(largest[0]).toBeGreaterThan(499);
    for (let i = 0; i < 6; i++) expect(r.sigmas[i], `sigmas[${i}]`).toBeLessThanOrEqual(1e-15 * largest[i < 3 ? 0 : 1]);
  });

  it('H3 (c): a carried state that is the newest state itself has a difference of zeros', () => {
    const s = specialOf('c');
    expect(s.carried[2]).toEqual(s.newest);
    const r = resultOf(s);
    expectShape(r, 5, '(c)');
    for (const x of r.differences[2]) expect(x === 0, `a difference of ${x}`).toBe(true);
  });

  it('H3 (d): size is the longest position difference over the radius, within 1e-13', () => {
    const s = specialOf('d');
    expect(relative(s.size, 0.05)).toBeLessThan(1e-9);
    const r = resultOf(s);
    expectShape(r, 3, '(d)');
    expect(relative(r.size, s.size)).toBeLessThanOrEqual(1e-13);
  });

  it('H7: the reference tool\'s states of each history against their 50-digit figures, H1\'s bounds', () => {
    for (const h of OREKIT.histories) {
      const r = scatterOf(h.states.slice(0, 14).map(stateOf), stateOf(h.states[14]));
      expectH1(r, h.all, 14, h.name);
      expectH2(r, h.name);
    }
  });
});

describe('scatterOf at its edges', () => {
  const newest = (): State => stateOf(FIVE.newest);
  const carried = (): State[] => FIVE.carried.map(stateOf);
  const good = (label: string): void => expect(everyNumber(scatterOf(carried(), newest())).every((x) => Number.isFinite(x)), `${label}: the good call before`).toBe(true);
  const withComponent = (s: State, k: number, x: number): State => {
    const a = numbersOf(s);
    a[k] = x;
    return stateOf(a);
  };

  it('H4: no carried state: a count of 0, no differences, every other number NaN', () => {
    const r = scatterOf([], newest());
    expect(r.count).toBe(0);
    expect(Array.isArray(r.differences)).toBe(true);
    expect(r.differences.length).toBe(0);
    expectNaNResult(r, 0, 'no state');
  });

  it('H5: a non-finite number in each component of the newest state and of the first, third and last carried state', () => {
    for (const x of BAD) for (let k = 0; k < 6; k++) {
      good(`newest, component ${k} = ${x}`);
      expectNaNResult(scatterOf(carried(), withComponent(newest(), k, x)), 5, `newest, component ${k} = ${x}`);
      for (const which of [0, 2, 4]) {
        const c = carried();
        c[which] = withComponent(c[which], k, x);
        good(`carried ${which}, component ${k} = ${x}`);
        expectNaNResult(scatterOf(c, newest()), 5, `carried ${which}, component ${k} = ${x}`);
      }
    }
  });

  it('H5: a newest state without axes: r = 0, v = 0, and v = 2 r', () => {
    const n = newest();
    const zero = { x: 0, y: 0, z: 0 };
    for (const [name, broken] of [['r = 0', { r: zero, v: n.v }], ['v = 0', { r: n.r, v: zero }],
      ['v = 2 r', { r: n.r, v: { x: 2 * n.r.x, y: 2 * n.r.y, z: 2 * n.r.z } }]] as [string, State][]) {
      good(name);
      expectNaNResult(scatterOf(carried(), broken), 5, name);
    }
  });

  it('H5: finite states that overflow: every component of every state times 1e200', () => {
    const big = (s: State): State => stateOf(numbersOf(s).map((x) => x * 1e200));
    expect(numbersOf(big(newest())).every((x) => Number.isFinite(x))).toBe(true);
    good('times 1e200');
    expectNaNResult(scatterOf(carried().map(big), big(newest())), 5, 'times 1e200');
  });

  it('H6: frozen inputs give the same numbers, and every call returns arrays of its own', () => {
    const frozen = (a: readonly number[]): State => {
      const s = stateOf(a);
      Object.freeze(s.r);
      Object.freeze(s.v);
      return Object.freeze(s);
    };
    const c = Object.freeze(FIVE.carried.map(frozen)), n = frozen(FIVE.newest);
    const plain = scatterOf(carried(), newest());
    const a = scatterOf(c, n), b = scatterOf(c, n);
    expect(everyNumber(plain).every((x) => Number.isFinite(x))).toBe(true);
    expect(everyNumber(a).every((x, k) => Object.is(x, everyNumber(plain)[k]))).toBe(true);
    expect(everyNumber(b).every((x, k) => Object.is(x, everyNumber(plain)[k]))).toBe(true);
    for (const key of ['differences', 'mean', 'covariance', 'sigmas', 'aboutZero', 'zeroSigmas'] as const) expect(a[key], key).not.toBe(b[key]);
    a.differences.forEach((d, k) => expect(d, `differences[${k}]`).not.toBe(b.differences[k]));
    expect(c.map(numbersOf)).toEqual(FIVE.carried);
    expect(numbersOf(n)).toEqual(FIVE.newest);
    // the NaN result is made anew as well, its inner arrays included
    const bad = withComponent(newest(), 0, NaN);
    const n1 = scatterOf(c, bad), n2 = scatterOf(c, bad);
    for (const key of ['differences', 'mean', 'covariance', 'sigmas', 'aboutZero', 'zeroSigmas'] as const) expect(n1[key], key).not.toBe(n2[key]);
    expect(n1.differences[0]).not.toBe(n1.differences[1]);
    expect(n1.differences[0]).not.toBe(n2.differences[0]);
  });

  it('from the text: a non-finite number is refused with one carried state as with five, and with none', () => {
    const one = (): State[] => [stateOf(FIVE.carried[0])];
    expect(everyNumber(scatterOf(one(), newest())).filter((x) => Number.isFinite(x)).length).toBe(1 + 6 + 6 + 36 + 6 + 1);
    for (const x of BAD) for (let k = 0; k < 6; k++) {
      expectNaNResult(scatterOf([withComponent(one()[0], k, x)], newest()), 1, `one carried state, component ${k} = ${x}`);
      expectNaNResult(scatterOf(one(), withComponent(newest(), k, x)), 1, `one carried state, the newest's component ${k} = ${x}`);
      expectNaNResult(scatterOf([], withComponent(newest(), k, x)), 0, `no carried state, the newest's component ${k} = ${x}`);
    }
    // and the refusal after the arithmetic: one finite state 1e200 m away, whose products overflow
    for (let k = 0; k < 3; k++) expectNaNResult(scatterOf([withComponent(one()[0], k, 1e200)], newest()), 1, `one carried state, component ${k} = 1e200`);
  });

  it('from the text: a covariance that overflows where the differences do not, and a size that overflows alone, give the NaN result', () => {
    // axes that are the frame's: r along x, v along y
    const centre = stateOf([7e6, 0, 0, 0, 7.5e3, 0]);
    // two states 1.3e154 m either side along the track: the squares are finite, their sum over n - 1 is not
    const far = 1.3e154;
    expect(Number.isFinite(far * far)).toBe(true);
    expect(Number.isFinite(far * far + far * far)).toBe(false);
    expect(everyNumber(scatterOf([stateOf([7e6, 0.25, 0, 0, 7.5e3, 0]), stateOf([7e6, -0.25, 0, 0, 7.5e3, 0])], centre)).every((x) => Number.isFinite(x))).toBe(true);
    expectNaNResult(scatterOf([stateOf([7e6, far, 0, 0, 7.5e3, 0]), stateOf([7e6, -far, 0, 0, 7.5e3, 0])], centre), 2, 'two states 1.3e154 m either side');
    // a newest state 1e-160 m from the centre, with its axes, and differences of 1e152 m: every sum is finite, the size is not
    const low = stateOf([1e-160, 0, 0, 0, 7.5e3, 0]);
    const b = rswBasis(low);
    expect([b.r.x, b.r.y, b.r.z, b.s.x, b.s.y, b.s.z, b.w.x, b.w.y, b.w.z]).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const wide = [[1e152, 0, 0, 1, 7.5e3, 0], [0, 1e152, 0, 0, 7.5e3 + 2, 0], [0, 0, -1e152, 0, 7.5e3, 3]];
    expect(Number.isFinite(3 * 1e152 * 1e152)).toBe(true);
    expect(Number.isFinite(1e152 / 1e-160)).toBe(false);
    expectNaNResult(scatterOf(wide.map(stateOf), low), 3, 'a size that overflows alone');
    // the same differences about a newest state with a radius: a result
    const high = stateOf([1, 0, 0, 0, 7.5e3, 0]);
    expect(everyNumber(scatterOf(wide.map(stateOf), high)).every((x) => Number.isFinite(x))).toBe(true);
  });

  it('from the text: size where every difference is under a metre: 0.5 m over 7e6 m', () => {
    // axes that are the frame's, and differences that are exact in doubles
    const centre = stateOf([7e6, 0, 0, 0, 7.5e3, 0]);
    const near = [[7e6 + 0.5, 0, 0, 0, 7.5e3, 0], [7e6, 0.25, 0, 0.5, 7.5e3, 0], [7e6 + 0.125, 0, -0.375, 0, 7.5e3 - 0.25, 0.125]];
    const r = scatterOf(near.map(stateOf), centre);
    expectShape(r, 3, 'under a metre');
    expect(r.differences).toEqual([[0.5, 0, 0, 0, 0, 0], [0, 0.25, 0, 0.5, 0, 0], [0.125, 0, -0.375, 0, -0.25, 0.125]]);
    expect(relative(r.size, 0.5 / 7e6)).toBeLessThanOrEqual(H1.size);
    expect(r.mean.map((x, i) => Math.abs(x - [0.625, 0.25, -0.375, 0.5, -0.25, 0.125][i] / 3)).every((x) => x <= 1e-15)).toBe(true);
  });

  it('from the text: finite states whose sums overflow, about a newest state that has its axes, give the NaN result', () => {
    // a carried state far enough for its products to overflow: the differences and their mean are still finite
    for (const [name, which, factor] of [['a position times 1e200', 0, 1e200], ['a velocity times 1e160', 3, 1e160]] as [string, number, number][]) {
      const c = carried();
      const a = numbersOf(c[2]);
      for (let k = which; k < which + 3; k++) a[k] *= factor;
      expect(a.every((x) => Number.isFinite(x)), name).toBe(true);
      c[2] = stateOf(a);
      good(name);
      expectNaNResult(scatterOf(c, newest()), 5, name);
    }
  });

  it('from the text: the differences are in the order given, and the covariance about the mean does not see the newest state\'s own offset', () => {
    const r = scatterOf(carried(), newest());
    const reversed = scatterOf(carried().reverse(), newest());
    expect(reversed.differences).toEqual(r.differences.slice().reverse());
    // a hundredth of the scatter about the same offset: the sigmas about the mean fall a hundredfold, those about zero do not
    const far = EXACT.cases.find((c) => c.orbit === 'station' && c.count === 60 && c.ratio === 100) as ExactCase;
    const near = EXACT.cases.find((c) => c.orbit === 'station' && c.count === 60 && c.ratio === 1) as ExactCase;
    const f = resultOf(far), g = resultOf(near);
    expect(f.sigmas[1] / g.sigmas[1]).toBeLessThan(0.05);
    expect(f.zeroSigmas[1] / f.sigmas[1]).toBeGreaterThan(5);
  });
});

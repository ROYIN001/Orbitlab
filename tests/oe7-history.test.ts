/**
 * The newest of a history of element sets and the scatter of the others about it (OE-7 Task 3;
 * docs/development/plan/S20-3B-OE7.md, section 8): `historyOf` of src/orbit/oe-history.ts, which chooses the sets,
 * carries them with the app's own SGP4 and hands the states to `scatterOf` (tests/astro-tools-history.test.ts).
 *
 * The reference is tests/fixtures/astro/tools/history/orekit-history.json, beside its generator: three histories of
 * 14 earlier sets over two weeks and a newest one, as two-line text, each set carried to the newest epoch by the
 * reference tool's SGP4, with the 50-digit figures of the scatter on those states, of all 14 (`all`) and of those no
 * older than 7 days (`week`). The lines are read here by the app's own reader, so the rows hold the pair: the reader,
 * the app's SGP4, the time between two epochs, the choice of the sets and `scatterOf`.
 *
 * The measures are those of tests/astro-tools-history.test.ts. Sigma: |module / reference - 1| for each sigma.
 * Block: for each of the four 3 x 3 blocks the largest |C - reference| over the largest |reference| in the block,
 * the largest of the four. Mean: each number of `mean` less the reference's, over the reference's sigma about the
 * mean of that component.
 *
 * Rows H8 to H12 of the task's acceptance set, and H2 on H8's and H9's scatter. A case marked "from the text" pins a
 * sentence of the task's "Behaviour the signatures do not settle" that no row names.
 */
import { describe, expect, it } from 'vitest';
import orekitFixture from './fixtures/astro/tools/history/orekit-history.json';
import verText from './fixtures/sgp4/SGP4-VER.TLE?raw';
import { historyOf, type History, type HistoryOptions, type LeftOut } from '../src/orbit/oe-history';
import { scatterOf, type Scatter } from '../src/astro/tools/history';
import { parseTle, type ElementSet } from '../src/orbit/tle';
import { satrecFrom, sgp4, type Sgp4Options } from '../src/orbit/sgp4';
import type { State } from '../src/astro/base/frames';

interface Figures { mean: number[]; covariance: number[]; sigmas: number[]; aboutZero: number[]; zeroSigmas: number[]; size: number }
interface OrekitHistory { name: string; lines: string[][]; states: number[][]; ages: number[]; all: Figures; week: Figures & { indices: number[] } }

const HISTORIES = (orekitFixture as unknown as { histories: OrekitHistory[] }).histories;
const BAD = [NaN, Infinity, -Infinity];
const BLOCKS: [number, number][] = [[0, 0], [0, 3], [3, 0], [3, 3]];
/** Row H8's bounds: the ages in days, the newest state in m and m/s, and the scatter's three measures. */
const H8 = { ages: 1e-10, position: 1e-4, velocity: 1e-7, sigma: 5e-8, block: 1e-7, mean: 1e-7 };
/** Every numeric field of an element set, as the walk of H10 (h) takes them, with what the row says of each. */
const FIELDS: [keyof ElementSet, LeftOut | 'used'][] = [
  ['satnum', 'object'], ['jdEpoch', 'epoch'], ['jdEpochFrac', 'epoch'],
  ['bstar', 'sgp4'], ['inclo', 'sgp4'], ['nodeo', 'sgp4'], ['ecco', 'sgp4'], ['argpo', 'sgp4'], ['mo', 'sgp4'], ['noKozai', 'sgp4'],
  ['epochYear', 'used'], ['epochDays', 'used'], ['ndot', 'used'], ['nddot', 'used'], ['elnum', 'used'], ['revnum', 'used'],
];

const numbersOf = (s: State): number[] => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];

/** The 36 numbers of 21 stored ones (the upper triangle, row-major). */
function mirrored(tri: readonly number[]): number[] {
  if (tri.length !== 21) throw new Error(`a stored matrix of ${tri.length} numbers`);
  const m = new Array<number>(36);
  let k = 0;
  for (let i = 0; i < 6; i++) for (let j = i; j < 6; j++) { m[6 * i + j] = tri[k]; m[6 * j + i] = tri[k]; k++; }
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
const sigmaMeasure = (sigmas: readonly number[], ref: readonly number[]): number => worstOf(sigmas.map((s, i) => Math.abs(s / ref[i] - 1)));
const meanMeasure = (mean: readonly number[], ref: readonly number[], refSigmas: readonly number[]): number =>
  worstOf(mean.map((m, i) => Math.abs(m - ref[i]) / refSigmas[i]));

/** The sets of a history as the app's reader gives them, in the order of the file: the oldest first, the newest last. */
function setsOf(h: OrekitHistory): ElementSet[] {
  return h.lines.map(([line1, line2], k) => {
    const read = parseTle(line1, line2);
    if (!read.elements || read.problems.length > 0) throw new Error(`${h.name}, set ${k}: the app's reader did not take it`);
    return read.elements;
  });
}
const named = (name: string): OrekitHistory => {
  const h = HISTORIES.find((x) => x.name === name);
  if (!h) throw new Error(`no history ${name}`);
  return h;
};
const STATION = named('station');
const station = (): ElementSet[] => setsOf(STATION);
const range = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, k) => from + k);

const scatterNumbers = (r: Scatter): number[] => [r.count, ...r.differences.flat(), ...r.mean, ...r.covariance, ...r.sigmas, ...r.aboutZero, ...r.zeroSigmas, r.size];
/** Every number of a result, in one array. */
const everyNumber = (h: History): number[] => [
  h.newest, ...(h.state ? numbersOf(h.state) : []), ...h.used, ...h.ages, ...h.left.map((l) => l.index), ...scatterNumbers(h.scatter),
];
/** How many numbers of two arrays are not the same number (`Object.is`), a difference in length counting too. */
const unlike = (a: readonly number[], b: readonly number[]): number =>
  Math.abs(a.length - b.length) + a.slice(0, Math.min(a.length, b.length)).filter((x, k) => !Object.is(x, b[k])).length;

/** Row H2, for a scatter of two states or more. */
function expectH2(r: Scatter, label: string): void {
  expect(r.differences.length === r.count, `${label}: differences.length`).toBe(true);
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      expect(r.covariance[6 * i + j] === r.covariance[6 * j + i], `${label}: covariance ${i},${j}`).toBe(true);
      expect(r.aboutZero[6 * i + j] === r.aboutZero[6 * j + i], `${label}: aboutZero ${i},${j}`).toBe(true);
    }
    expect(Object.is(r.sigmas[i], Math.sqrt(r.covariance[7 * i])), `${label}: sigmas[${i}]`).toBe(true);
    expect(Object.is(r.zeroSigmas[i], Math.sqrt(r.aboutZero[7 * i])), `${label}: zeroSigmas[${i}]`).toBe(true);
    expect(r.covariance[7 * i] < 0, `${label}: covariance[${7 * i}] is negative`).toBe(false);
    expect(r.aboutZero[7 * i] < 0, `${label}: aboutZero[${7 * i}] is negative`).toBe(false);
  }
}

/** The scatter of no state (row H4's): a count of 0, no differences, every other number NaN. */
function expectNoScatter(r: Scatter, label: string): void {
  expect(r.count, label).toBe(0);
  expect(Array.isArray(r.differences), label).toBe(true);
  expect(r.differences.length, label).toBe(0);
  expect([r.mean.length, r.covariance.length, r.sigmas.length, r.aboutZero.length, r.zeroSigmas.length], label).toEqual([6, 36, 6, 36, 6]);
  const all = [...r.mean, ...r.covariance, ...r.sigmas, ...r.aboutZero, ...r.zeroSigmas, r.size];
  expect(all.length, label).toBe(91);
  expect(all.every((x) => Number.isNaN(x)), `${label}: every number NaN`).toBe(true);
}
/** A refusal: no state, nothing used, nothing left, the scatter of no state. */
function expectRefusal(h: History, newest: number, label: string): void {
  expect(h.newest, label).toBe(newest);
  expect(h.state, label).toBeNull();
  expect(h.used, label).toEqual([]);
  expect(h.ages, label).toEqual([]);
  expect(h.left, label).toEqual([]);
  expectNoScatter(h.scatter, label);
}

/** The newest state against the stored one, as a distance and a speed, and the scatter against stored figures: H8's bounds. */
function expectFigures(h: History, newest: readonly number[], ref: Figures, count: number, label: string): void {
  expect(h.state, `${label}: state`).not.toBeNull();
  const s = numbersOf(h.state as State);
  expect(Math.hypot(s[0] - newest[0], s[1] - newest[1], s[2] - newest[2]), `${label}: the newest state, m`).toBeLessThanOrEqual(H8.position);
  expect(Math.hypot(s[3] - newest[3], s[4] - newest[4], s[5] - newest[5]), `${label}: the newest state, m/s`).toBeLessThanOrEqual(H8.velocity);
  const r = h.scatter;
  expect(r.count, `${label}: count`).toBe(count);
  expect(r.differences.length, `${label}: differences`).toBe(count);
  expect([r.mean.length, r.covariance.length, r.sigmas.length, r.aboutZero.length, r.zeroSigmas.length], label).toEqual([6, 36, 6, 36, 6]);
  expect(sigmaMeasure(r.sigmas, ref.sigmas), `${label}: sigmas about the mean`).toBeLessThanOrEqual(H8.sigma);
  expect(sigmaMeasure(r.zeroSigmas, ref.zeroSigmas), `${label}: sigmas about zero`).toBeLessThanOrEqual(H8.sigma);
  expect(blockMeasure(r.covariance, mirrored(ref.covariance)), `${label}: covariance`).toBeLessThanOrEqual(H8.block);
  expect(blockMeasure(r.aboutZero, mirrored(ref.aboutZero)), `${label}: aboutZero`).toBeLessThanOrEqual(H8.block);
  expect(meanMeasure(r.mean, ref.mean, ref.sigmas), `${label}: mean`).toBeLessThanOrEqual(H8.mean);
  expectH2(r, label);
}

/** `sets` with one more set put in at index `at`, and where each index of `sets` is afterwards. */
function withOne(sets: readonly ElementSet[], extra: ElementSet, at: number): { sets: ElementSet[]; moved: (k: number) => number } {
  return { sets: [...sets.slice(0, at), extra, ...sets.slice(at)], moved: (k) => (k < at ? k : k + 1) };
}
/** A result that is the base's with one more set left out at `at`: the same newest, sets used, ages, state and scatter. */
function expectAsWithout(h: History, base: History, moved: (k: number) => number, at: number, why: LeftOut, label: string): void {
  expect(h.left, `${label}: left`).toEqual([{ index: at, why }]);
  expect(h.newest, `${label}: newest`).toBe(moved(base.newest));
  expect(h.used, `${label}: used`).toEqual(base.used.map(moved));
  expect(unlike(h.ages, base.ages), `${label}: ages`).toBe(0);
  expect(h.state, `${label}: state`).not.toBeNull();
  expect(unlike(numbersOf(h.state as State), numbersOf(base.state as State)), `${label}: state`).toBe(0);
  expect(unlike(scatterNumbers(h.scatter), scatterNumbers(base.scatter)), `${label}: scatter`).toBe(0);
}

/** A seeded generator of numbers in [0, 1) (mulberry32), for the shuffle of H10 (a). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('historyOf against the reference tool\'s SGP4', () => {
  it('the app\'s reader takes every set: one object a history, the epochs rising, the newest last', () => {
    expect(HISTORIES.map((h) => h.name)).toEqual(['station', 'sun-synchronous', 'navigation']);
    for (const h of HISTORIES) {
      const sets = setsOf(h);
      expect(sets.length, h.name).toBe(15);
      expect(new Set(sets.map((s) => s.satnum)).size, h.name).toBe(1);
      for (let k = 1; k < 15; k++) {
        expect((sets[k].jdEpoch - sets[k - 1].jdEpoch) + (sets[k].jdEpochFrac - sets[k - 1].jdEpochFrac), `${h.name}, set ${k}`).toBeGreaterThan(0);
      }
    }
  });

  it('H8: no options: the newest is the last, every other set is used in the file\'s order; ages 1e-10 d; state 1e-4 m, 1e-7 m/s; sigmas 5e-8, blocks 1e-7, mean 1e-7', () => {
    for (const h of HISTORIES) {
      const r = historyOf(setsOf(h));
      expect(r.newest, h.name).toBe(14);
      expect(r.used, h.name).toEqual(range(0, 14));
      expect(r.left, h.name).toEqual([]);
      expect(r.ages.length, h.name).toBe(14);
      r.ages.forEach((a, k) => expect(Math.abs(a - h.ages[k]), `${h.name}: age ${k}, days`).toBeLessThanOrEqual(H8.ages));
      expectFigures(r, h.states[14], h.all, 14, h.name);
    }
  });

  it('H9: a window of 7 days: the sets of the week are used, the older ones left as \'window\'; H8\'s bounds against the week\'s figures', () => {
    for (const h of HISTORIES) {
      const r = historyOf(setsOf(h), { windowDays: 7 });
      const week = h.week.indices;
      expect(r.newest, h.name).toBe(14);
      expect(r.used, h.name).toEqual(week);
      expect(r.left, h.name).toEqual(range(0, 14).filter((k) => !week.includes(k)).map((index) => ({ index, why: 'window' })));
      expect(r.ages.length, h.name).toBe(week.length);
      r.ages.forEach((a, k) => expect(Math.abs(a - h.ages[week[k]]), `${h.name}: age ${week[k]}, days`).toBeLessThanOrEqual(H8.ages));
      expectFigures(r, h.states[14], h.week, week.length, `${h.name}, the week`);
    }
  });

  it('H9: a window equal to the age of a set, taken from the result\'s own ages, uses that set', () => {
    for (const h of HISTORIES) {
      const sets = setsOf(h);
      const ages = historyOf(sets).ages;
      expect(ages.length, h.name).toBe(14);
      for (let k = 0; k < 14; k++) {
        const r = historyOf(sets, { windowDays: ages[k] });
        expect(r.used, `${h.name}: a window of the age of set ${k}`).toEqual(range(k, 14));
        expect(r.left, `${h.name}: a window of the age of set ${k}`).toEqual(range(0, k).map((index) => ({ index, why: 'window' })));
        expect(unlike(r.ages, ages.slice(k)), `${h.name}: a window of the age of set ${k}`).toBe(0);
      }
    }
  });
});

describe('historyOf and the choice of the sets (the station history)', () => {
  const base = (): History => historyOf(station());

  it('H10 (a): the same sets in a seeded shuffle: the same sets used in the same order, every number of the scatter the same', () => {
    const sets = station();
    const b = base();
    const random = seeded(20261217);
    for (let round = 0; round < 5; round++) {
      const order = range(0, 15);
      for (let k = 14; k > 0; k--) {
        const j = Math.floor(random() * (k + 1));
        [order[k], order[j]] = [order[j], order[k]];
      }
      expect(order.some((x, k) => x !== k), `round ${round}`).toBe(true);
      const r = historyOf(order.map((k) => sets[k]));
      expect(order[r.newest], `round ${round}: newest`).toBe(14);
      expect(r.used.map((k) => order[k]), `round ${round}: used`).toEqual(range(0, 14));
      expect(r.left, `round ${round}: left`).toEqual([]);
      expect(unlike(r.ages, b.ages), `round ${round}: ages`).toBe(0);
      expect(unlike(numbersOf(r.state as State), numbersOf(b.state as State)), `round ${round}: state`).toBe(0);
      expect(unlike(scatterNumbers(r.scatter), scatterNumbers(b.scatter)), `round ${round}: scatter`).toBe(0);
    }
  });

  it('H10 (b): a copy of an earlier set under another object\'s number, placed first and placed last, is left as \'object\'', () => {
    const sets = station();
    const b = base();
    const other = { ...sets[3], satnum: sets[3].satnum + 1 };
    for (const at of [0, 15]) {
      const w = withOne(sets, other, at);
      expectAsWithout(historyOf(w.sets), b, w.moved, at, 'object', `placed at ${at}`);
    }
  });

  it('H10 (c): a copy of the fifth set with the next set number and another mean anomaly, placed first, is used in its place', () => {
    const sets = station();
    const b = base();
    const copy = { ...sets[4], elnum: sets[4].elnum + 1, mo: sets[4].mo + 1e-3 };
    const r = historyOf([copy, ...sets]);
    expect(r.newest).toBe(15);
    expect(r.left).toEqual([{ index: 5, why: 'epoch' }]);
    expect(r.used).toEqual([1, 2, 3, 4, 0, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(unlike(r.ages, b.ages)).toBe(0);
    expect(r.scatter.count).toBe(14);
    expect(Math.abs(r.scatter.sigmas[1] / b.scatter.sigmas[1] - 1)).toBeGreaterThan(0.1);
  });

  it('H10 (d): a copy of the newest set placed first: the newest is the last of the two, the copy is left as \'epoch\'', () => {
    const sets = station();
    const w = withOne(sets, { ...sets[14] }, 0);
    const r = historyOf(w.sets);
    expect(r.newest).toBe(15);
    expectAsWithout(r, base(), w.moved, 0, 'epoch', 'the copy first');
  });

  it('H10 (e), (f): a copy of an earlier set a day older that SGP4 refuses, by an eccentricity of 1.2 and by an inclination of NaN, is left as \'sgp4\'', () => {
    const sets = station();
    const b = base();
    for (const [name, change] of [['ecco 1.2', { ecco: 1.2 }], ['inclo NaN', { inclo: NaN }]] as [string, Partial<ElementSet>][]) {
      for (const at of [0, 7, 15]) {
        const w = withOne(sets, { ...sets[9], jdEpoch: sets[9].jdEpoch - 1, ...change }, at);
        expectAsWithout(historyOf(w.sets), b, w.moved, at, 'sgp4', `${name}, placed at ${at}`);
      }
    }
  });

  it('H10 (g): a copy of an earlier set whose epoch has a fraction of NaN is left as \'epoch\'', () => {
    const sets = station();
    const b = base();
    for (const at of [0, 7, 15]) {
      const w = withOne(sets, { ...sets[9], jdEpochFrac: NaN }, at);
      expectAsWithout(historyOf(w.sets), b, w.moved, at, 'epoch', `placed at ${at}`);
    }
  });

  it('H10 (h): the walk: NaN and the two infinities in each numeric field of a copy of an earlier set a day older', () => {
    const sets = station();
    const b = base();
    const copy = { ...sets[9], jdEpoch: sets[9].jdEpoch - 1 };
    // the copy as it is: used, between the sets a day either side of it
    const whole = historyOf([...sets, copy]);
    expect(whole.newest).toBe(14);
    expect(whole.left).toEqual([]);
    expect(whole.used.length).toBe(15);
    expect(whole.used.includes(15)).toBe(true);
    expect(whole.scatter.count).toBe(15);
    expect(everyNumber(whole).every((x) => Number.isFinite(x))).toBe(true);
    expect(Object.keys(copy).filter((k) => typeof (copy as unknown as Record<string, unknown>)[k] === 'number').sort())
      .toEqual(FIELDS.map(([f]) => f as string).sort());
    for (const [field, what] of FIELDS) for (const x of BAD) {
      const label = `${field} = ${x}`;
      const r = historyOf([...sets, { ...copy, [field]: x }]);
      if (what === 'used') {
        expect(r.left, label).toEqual([]);
        expect(unlike(everyNumber(r), everyNumber(whole)), label).toBe(0);
      } else {
        expectAsWithout(r, b, (k) => k, 15, what, label);
      }
    }
  });

  it('H10 (i): a copy of an earlier set 40,000 days older is left as \'window\' with no options', () => {
    const sets = station();
    const b = base();
    for (const at of [0, 15]) {
      const w = withOne(sets, { ...sets[9], jdEpoch: sets[9].jdEpoch - 40000 }, at);
      expectAsWithout(historyOf(w.sets), b, w.moved, at, 'window', `placed at ${at}`);
    }
  });

  it('H11: no set; one set; a window of NaN, 0 and -1 is refused and one of +Infinity is every set; a newest set SGP4 refuses', () => {
    const sets = station();
    const b = base();
    expectRefusal(historyOf([]), -1, 'no set');

    const one = historyOf([sets[14]]);
    expect(one.newest).toBe(0);
    expect(one.state).not.toBeNull();
    expect(unlike(numbersOf(one.state as State), numbersOf(b.state as State))).toBe(0);
    expect(one.used).toEqual([]);
    expect(one.ages).toEqual([]);
    expect(one.left).toEqual([]);
    expectNoScatter(one.scatter, 'one set');

    for (const windowDays of [NaN, 0, -1]) expectRefusal(historyOf(sets, { windowDays }), -1, `a window of ${windowDays}`);
    const every = historyOf(sets, { windowDays: Infinity });
    expect(every.left).toEqual([]);
    expect(unlike(everyNumber(every), everyNumber(b))).toBe(0);

    const broken = [...sets.slice(0, 14), { ...sets[14], ecco: 1.2 }];
    expectRefusal(historyOf(broken), 14, 'a newest set with an eccentricity of 1.2');
  });

  it('H11: the options reach SGP4: with WGS 84 the newest state is more than 10 m from the default\'s', () => {
    const b = base();
    const r = historyOf(station(), { sgp4: { gravity: 'wgs84' } });
    expect(r.newest).toBe(14);
    expect(r.used).toEqual(range(0, 14));
    const s = numbersOf(r.state as State), s0 = numbersOf(b.state as State);
    expect(Math.hypot(s[0] - s0[0], s[1] - s0[1], s[2] - s0[2])).toBeGreaterThan(10);
    // and the default is WGS 72, as the reference tool's propagator
    expect(unlike(everyNumber(historyOf(station(), { sgp4: { gravity: 'wgs72' } })), everyNumber(b))).toBe(0);
  });

  it('H12: frozen sets and frozen options give the same numbers, and every call returns objects and arrays of its own', () => {
    for (const options of [undefined, { windowDays: 7, sgp4: { gravity: 'wgs72' } }] as (HistoryOptions | undefined)[]) {
      const label = options ? 'a window of 7 days' : 'no options';
      const plain = options ? historyOf(station(), { windowDays: 7, sgp4: { gravity: 'wgs72' } }) : historyOf(station());
      const frozenSets = Object.freeze(station().map((s) => Object.freeze(s)));
      if (options) {
        Object.freeze(options.sgp4);
        Object.freeze(options);
      }
      const a = options ? historyOf(frozenSets, options) : historyOf(frozenSets);
      const c = options ? historyOf(frozenSets, options) : historyOf(frozenSets);
      expect(everyNumber(plain).every((x) => Number.isFinite(x)), label).toBe(true);
      expect(unlike(everyNumber(a), everyNumber(plain)), label).toBe(0);
      expect(unlike(everyNumber(c), everyNumber(plain)), label).toBe(0);
      expect(a.left.map((l) => l.why), label).toEqual(plain.left.map((l) => l.why));
      expect(frozenSets, label).toEqual(station());
      expect(a, label).not.toBe(c);
      expect(a.state, label).not.toBe(c.state);
      expect((a.state as State).r, label).not.toBe((c.state as State).r);
      expect((a.state as State).v, label).not.toBe((c.state as State).v);
      for (const key of ['used', 'ages', 'left', 'scatter'] as const) expect(a[key], `${label}: ${key}`).not.toBe(c[key]);
      a.left.forEach((l, k) => expect(l, `${label}: left[${k}]`).not.toBe(c.left[k]));
      for (const key of ['differences', 'mean', 'covariance', 'sigmas', 'aboutZero', 'zeroSigmas'] as const) {
        expect(a.scatter[key], `${label}: scatter.${key}`).not.toBe(c.scatter[key]);
      }
      a.scatter.differences.forEach((d, k) => expect(d, `${label}: differences[${k}]`).not.toBe(c.scatter.differences[k]));
    }
    // a refusal is made anew as well
    const r1 = historyOf([]), r2 = historyOf([]);
    for (const key of ['used', 'ages', 'left', 'scatter'] as const) expect(r1[key], key).not.toBe(r2[key]);
    expect(r1.scatter.mean).not.toBe(r2.scatter.mean);
  });
});

describe('historyOf, from the text', () => {
  it('from the text: of two sets of one epoch with the same set number the last in the array counts', () => {
    const sets = station();
    const b = historyOf(sets);
    const copy = { ...sets[4], mo: sets[4].mo + 1e-3 };
    // the copy first: the set of the file counts, and the result is as without the copy
    const first = withOne(sets, copy, 0);
    expectAsWithout(historyOf(first.sets), b, first.moved, 0, 'epoch', 'the copy first');
    // the copy last: it counts, and the set of the file is left
    const last = historyOf([...sets, copy]);
    expect(last.newest).toBe(14);
    expect(last.left).toEqual([{ index: 4, why: 'epoch' }]);
    expect(last.used).toEqual([0, 1, 2, 3, 15, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(Math.abs(last.scatter.sigmas[1] / b.scatter.sigmas[1] - 1)).toBeGreaterThan(0.1);
  });

  it('from the text: a set number that is not finite is below every number, and of two such the last counts', () => {
    const sets = station();
    const b = historyOf(sets);
    for (const x of BAD) {
      // last in the array, yet it does not count against a set with a number
      const copy = { ...sets[4], mo: sets[4].mo + 1e-3, elnum: x };
      expectAsWithout(historyOf([...sets, copy]), b, (k) => k, 15, 'epoch', `elnum ${x}, last`);
      // against a set whose number is not finite either, the last counts
      for (const y of BAD) {
        const both = [...sets.slice(0, 4), { ...sets[4], elnum: y }, ...sets.slice(5), copy];
        const r = historyOf(both);
        expect(r.left, `elnum ${y} then ${x}`).toEqual([{ index: 4, why: 'epoch' }]);
        expect(r.used, `elnum ${y} then ${x}`).toEqual([0, 1, 2, 3, 15, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
      }
    }
  });

  it('from the text: the newest is the latest of all the sets, whatever its object, and the object is the newest\'s', () => {
    const sets = station();
    const later = { ...sets[3], satnum: sets[3].satnum + 1, jdEpoch: sets[14].jdEpoch + 30 };
    for (const at of [0, 15]) {
      const w = withOne(sets, later, at);
      const r = historyOf(w.sets);
      expect(r.newest, `placed at ${at}`).toBe(at);
      expect(r.state, `placed at ${at}`).not.toBeNull();
      expect(r.used, `placed at ${at}`).toEqual([]);
      expect(r.ages, `placed at ${at}`).toEqual([]);
      expect(r.left, `placed at ${at}`).toEqual(range(0, 15).map((k) => ({ index: w.moved(k), why: 'object' })));
      expectNoScatter(r.scatter, `placed at ${at}`);
    }
  });

  it('from the text: epochs are compared by the sum of the differences of their two parts, not part by part', () => {
    const sets = station();
    const b = historyOf(sets);
    // a day less in the one part and a day and a half more in the other: half a day after the newest of the file
    const later = { ...sets[14], jdEpoch: sets[14].jdEpoch - 1, jdEpochFrac: sets[14].jdEpochFrac + 1.5 };
    for (const at of [0, 15]) {
      const w = withOne(sets, later, at);
      const r = historyOf(w.sets);
      expect(r.newest, `placed at ${at}`).toBe(at);
      expect(r.left, `placed at ${at}`).toEqual([]);
      expect(r.used, `placed at ${at}`).toEqual(range(0, 15).map(w.moved));
      expect(r.ages.length, `placed at ${at}`).toBe(15);
      r.ages.forEach((a, k) => expect(Math.abs(a - ((k < 14 ? b.ages[k] : 0) + 0.5)), `placed at ${at}: age ${k}`).toBeLessThanOrEqual(1e-10));
    }
    // and the order of the sets used: a quarter of a day after the tenth set, written with a day less in the one part
    const between = { ...sets[9], jdEpoch: sets[9].jdEpoch - 1, jdEpochFrac: sets[9].jdEpochFrac + 1.25 };
    expect(b.ages[9] - b.ages[10]).toBeGreaterThan(0.5);
    for (const at of [0, 15]) {
      const w = withOne(sets, between, at);
      const r = historyOf(w.sets);
      expect(r.left, `placed at ${at}`).toEqual([]);
      expect(r.used, `placed at ${at}`).toEqual([...range(0, 10).map(w.moved), at, ...range(10, 14).map(w.moved)]);
      expect(Math.abs(r.ages[10] - (b.ages[9] - 0.25)), `placed at ${at}`).toBeLessThanOrEqual(1e-10);
    }
  });

  it('from the text: two sets have the same epoch when the two-part difference is exactly 0, however the parts are split', () => {
    const sets = station();
    // one epoch written twice: a fraction of a half, and a day less with a fraction of one and a half
    const half = { ...sets[9], jdEpochFrac: 0.5 };
    const split = { ...half, jdEpoch: half.jdEpoch - 1, jdEpochFrac: 1.5, elnum: half.elnum + 1 };
    expect((split.jdEpoch - half.jdEpoch) + (split.jdEpochFrac - half.jdEpochFrac)).toBe(0);
    const r = historyOf([...sets, half, split]);
    expect(r.newest).toBe(14);
    expect(r.left).toEqual([{ index: 15, why: 'epoch' }]);
    expect(r.used.length).toBe(15);
    expect(r.used.includes(16)).toBe(true);
    const other = historyOf([...sets, split, half]);
    expect(other.left).toEqual([{ index: 16, why: 'epoch' }]);
    expect(other.used.includes(15)).toBe(true);
  });

  it('from the text: the options reach SGP4 for every set: the scatter under WGS 84 is that of the states the app\'s SGP4 gives under it', () => {
    const sets = station();
    const top = sets[14];
    const carried = (set: ElementSet, options: Sgp4Options): State => {
      const r = [0, 0, 0], v = [0, 0, 0];
      const minutes = ((top.jdEpoch - set.jdEpoch) + (top.jdEpochFrac - set.jdEpochFrac)) * 1440;
      expect(sgp4(satrecFrom(set, options), minutes, r, v)).toBe(0);
      return { r: { x: r[0] * 1e3, y: r[1] * 1e3, z: r[2] * 1e3 }, v: { x: v[0] * 1e3, y: v[1] * 1e3, z: v[2] * 1e3 } };
    };
    const apart = (p: State, q: State): number => Math.hypot(p.r.x - q.r.x, p.r.y - q.r.y, p.r.z - q.r.z);
    const wgs84: Sgp4Options = { gravity: 'wgs84' };
    const own = scatterOf(sets.slice(0, 14).map((s) => carried(s, wgs84)), carried(top, wgs84));
    const r = historyOf(sets, { sgp4: wgs84 });
    expect(r.used).toEqual(range(0, 14));
    expect(r.scatter.count).toBe(14);
    r.scatter.differences.forEach((d, k) => {
      const o = own.differences[k];
      expect(Math.hypot(d[0] - o[0], d[1] - o[1], d[2] - o[2]), `difference ${k}, m`).toBeLessThanOrEqual(H8.position);
      expect(Math.hypot(d[3] - o[3], d[4] - o[4], d[5] - o[5]), `difference ${k}, m/s`).toBeLessThanOrEqual(H8.velocity);
    });
    // which a module that takes the options for the newest set only does not meet: every earlier set is over 10 m off
    for (let k = 0; k < 14; k++) expect(apart(carried(sets[k], wgs84), carried(sets[k], {})), `set ${k}`).toBeGreaterThan(10);
  });

  it('from the text: where sets of more than one object share the latest epoch, the object is that of the last of them, and the tie rule then chooses among its sets', () => {
    const sets = station();
    const b = historyOf(sets);
    const all = range(0, 15);
    // another object's set at the newest epoch, with a larger set number, which does not choose the object
    const other = { ...sets[14], satnum: sets[14].satnum + 1, elnum: sets[14].elnum + 5 };
    // placed last: the object is the other's, and every set of the file is another object's
    const last = historyOf([...sets, other]);
    expect(last.newest).toBe(15);
    expect(last.state).not.toBeNull();
    expect(last.used).toEqual([]);
    expect(last.left).toEqual(all.map((index) => ({ index, why: 'object' })));
    expectNoScatter(last.scatter, 'the other object last');
    // placed first: the object is the file's, and the result is as without the other
    const first = withOne(sets, other, 0);
    expectAsWithout(historyOf(first.sets), b, first.moved, 0, 'object', 'the other object first');

    // two sets of the object chosen at that epoch: the last of the three names the object, the set number its newest
    const higher = { ...sets[14], elnum: sets[14].elnum + 1, mo: sets[14].mo + 1e-3 };
    const r = historyOf([...sets.slice(0, 14), higher, other, sets[14]]);
    expect(r.newest).toBe(14);
    expect(r.left).toEqual([{ index: 15, why: 'object' }, { index: 16, why: 'epoch' }]);
    expect(r.used).toEqual(range(0, 14));
    expect(unlike(r.ages, b.ages)).toBe(0);
    expect(unlike(numbersOf(r.state as State), numbersOf(historyOf([higher]).state as State))).toBe(0);
    expect(unlike(numbersOf(r.state as State), numbersOf(b.state as State))).toBeGreaterThan(0);
    // and of the other object: its two sets last, the one with the smaller set number the very last
    const otherHigher = { ...other, elnum: other.elnum + 1, mo: other.mo + 1e-3 };
    const q = historyOf([...sets, otherHigher, other]);
    expect(q.newest).toBe(15);
    expect(q.used).toEqual([]);
    expect(q.left).toEqual([...all.map((index) => ({ index, why: 'object' as LeftOut })), { index: 16, why: 'epoch' as LeftOut }]);
    expect(unlike(numbersOf(q.state as State), numbersOf(historyOf([otherHigher]).state as State))).toBe(0);
    expectNoScatter(q.scatter, 'two sets of the other object last');
  });

  it('from the text: the sets left are in the order of the array, each with the first reason that applies', () => {
    const sets = station();
    const extras: [number, ElementSet, LeftOut][] = [
      // another object without an epoch: 'object' comes before 'epoch'
      [2, { ...sets[9], satnum: sets[9].satnum + 1, jdEpochFrac: NaN }, 'object'],
      // no epoch and an eccentricity SGP4 refuses: 'epoch' comes before 'sgp4'
      [5, { ...sets[9], jdEpoch: Infinity, ecco: 1.2 }, 'epoch'],
      // outside the window and refused by SGP4: 'window' comes before 'sgp4'
      [11, { ...sets[9], jdEpoch: sets[9].jdEpoch - 10, ecco: 1.2 }, 'window'],
      // inside the window and refused by SGP4
      [16, { ...sets[9], jdEpoch: sets[9].jdEpoch - 1, ecco: 1.2 }, 'sgp4'],
    ];
    let all = sets.slice();
    for (const [at, extra] of extras) all = [...all.slice(0, at), extra, ...all.slice(at)];
    // where the sets of the file are now: 0, 1 | 3, 4 | 6..10 | 12..15 | 17, 18 (the newest)
    const place = [0, 1, 3, 4, 6, 7, 8, 9, 10, 12, 13, 14, 15, 17, 18];
    all.forEach((s, k) => expect(place.includes(k) ? sets[place.indexOf(k)] : extras.find(([at]) => at === k)?.[1], `index ${k}`).toBe(s));
    const week = STATION.week.indices;
    const r = historyOf(all, { windowDays: 7 });
    expect(r.newest).toBe(18);
    expect(r.used).toEqual(week.map((k) => place[k]));
    const expected = [
      ...range(0, 14).filter((k) => !week.includes(k)).map((k) => ({ index: place[k], why: 'window' as LeftOut })),
      ...extras.map(([at, , why]) => ({ index: at, why })),
    ].sort((p, q) => p.index - q.index);
    expect(r.left).toEqual(expected);
    expect(unlike(scatterNumbers(r.scatter), scatterNumbers(historyOf(sets, { windowDays: 7 }).scatter))).toBe(0);
  });

  it('from the text: a window of -0 is refused, and no window reaches a set more than 36,525 days old', () => {
    const sets = station();
    expectRefusal(historyOf(sets, { windowDays: -0 }), -1, 'a window of -0');
    // the newest set's own epoch less whole days, so that the age is the whole number exactly
    const aged = (days: number): ElementSet => ({ ...sets[14], jdEpoch: sets[14].jdEpoch - days });
    for (const options of [undefined, { windowDays: Infinity }, { windowDays: 1e9 }] as (HistoryOptions | undefined)[]) {
      const label = options ? `a window of ${options.windowDays} days` : 'no options';
      const over = options ? historyOf([aged(36526), ...sets], options) : historyOf([aged(36526), ...sets]);
      expect(over.left, label).toEqual([{ index: 0, why: 'window' }]);
      // an age of 36,525 days exactly is not above it: the set goes to SGP4, which may carry it or refuse it
      const at = options ? historyOf([aged(36525), ...sets], options) : historyOf([aged(36525), ...sets]);
      expect(at.left.some((l) => l.why === 'window'), label).toBe(false);
      expect(at.used.includes(0) || (at.left.length === 1 && at.left[0].index === 0 && at.left[0].why === 'sgp4'), label).toBe(true);
    }
  });

  it('from the text: the sets used are ordered by the two-part difference between them, one step of a double apart included', () => {
    const sets = station();
    const b = historyOf(sets);
    // a copy of an earlier set one step of a double later in the fraction of its epoch: another epoch, the same orbit
    const f = sets[9].jdEpochFrac;
    const step = Math.max(Number.EPSILON * Math.abs(f), Number.MIN_VALUE);
    let later = f + step;
    if (later === f) later = f + 2 * step;
    expect(later > f).toBe(true);
    expect((sets[9].jdEpoch - sets[9].jdEpoch) + (later - f)).toBeGreaterThan(0);
    const copy = { ...sets[9], jdEpochFrac: later };
    for (const at of [0, 15]) {
      const w = withOne(sets, copy, at);
      const r = historyOf(w.sets);
      expect(r.left, `placed at ${at}`).toEqual([]);
      expect(r.used, `placed at ${at}`).toEqual([...range(0, 10).map(w.moved), at, ...range(10, 14).map(w.moved)]);
      expect(r.ages.length, `placed at ${at}`).toBe(15);
      expect(Math.abs(r.ages[10] - b.ages[9]), `placed at ${at}`).toBeLessThanOrEqual(1e-10);
    }
  });
});

describe('historyOf, from the text: which set counts, and what is judged first', () => {
  /** The days from set a to set b, from the two parts of both epochs. */
  const daysFrom = (a: ElementSet, b: ElementSet): number => (b.jdEpoch - a.jdEpoch) + (b.jdEpochFrac - a.jdEpochFrac);
  /** The station sets with a newest that SGP4 refuses. */
  const broken = (): ElementSet[] => { const sets = station(); return [...sets.slice(0, 14), { ...sets[14], ecco: 1.2 }]; };

  it('from the text: an earlier set that decays on the way (an error of SGP4 other than 1, with a finite state) is left as \'sgp4\'', () => {
    const sets = station();
    const b = historyOf(sets);
    // ten days older and with a drag term that brings it down before the newest epoch
    const decayed = { ...sets[9], jdEpoch: sets[9].jdEpoch - 10, bstar: 0.05 };
    const r = [0, 0, 0], v = [0, 0, 0];
    const error = sgp4(satrecFrom(decayed), daysFrom(decayed, sets[14]) * 1440, r, v);
    expect(error).not.toBe(0);
    expect(error).not.toBe(1);
    expect([...r, ...v].every((x) => Number.isFinite(x))).toBe(true);
    for (const at of [0, 7, 15]) {
      const w = withOne(sets, decayed, at);
      expectAsWithout(historyOf(w.sets), b, w.moved, at, 'sgp4', `placed at ${at}`);
    }
  });

  it('from the text: the set number decides the newest itself: of two sets at the latest epoch the larger number counts, though it is first', () => {
    const sets = station();
    const b = historyOf(sets);
    const higher = { ...sets[14], elnum: sets[14].elnum + 1, mo: sets[14].mo + 1e-3 };
    const r = historyOf([higher, ...sets]);
    expect(r.newest).toBe(0);
    expect(r.left).toEqual([{ index: 15, why: 'epoch' }]);
    expect(r.used).toEqual(range(1, 15));
    expect(unlike(r.ages, b.ages)).toBe(0);
    expect(unlike(numbersOf(r.state as State), numbersOf(historyOf([higher]).state as State))).toBe(0);
    expect(unlike(numbersOf(r.state as State), numbersOf(b.state as State))).toBeGreaterThan(0);
    expect(r.scatter.count).toBe(14);
  });

  it('from the text: a set that loses a tie is left as \'epoch\', though it is outside the window too, or SGP4 would refuse it', () => {
    const sets = station();
    const week = STATION.week.indices;
    // outside a window of 7 days: a copy of the third set, which loses by its place and by its number
    for (const [name, copy, at] of [['the same number, first', { ...sets[2], mo: sets[2].mo + 1e-3 }, 0],
      ['a smaller number, last', { ...sets[2], mo: sets[2].mo + 1e-3, elnum: sets[2].elnum - 1 }, 15]] as [string, ElementSet, number][]) {
      const w = withOne(sets, copy, at);
      const r = historyOf(w.sets, { windowDays: 7 });
      expect(r.used, name).toEqual(week.map(w.moved));
      const expected = [{ index: at, why: 'epoch' }, ...range(0, 14).filter((k) => !week.includes(k)).map((k) => ({ index: w.moved(k), why: 'window' }))];
      expect(r.left, name).toEqual(expected.sort((p, q) => p.index - q.index));
    }
    // refused by SGP4 if it were carried: a copy of the tenth set with an eccentricity of 1.2
    const b = historyOf(sets);
    for (const [name, copy, at] of [['the same number, first', { ...sets[9], ecco: 1.2 }, 0],
      ['a number that is not finite, last', { ...sets[9], ecco: 1.2, elnum: NaN }, 15]] as [string, ElementSet, number][]) {
      const w = withOne(sets, copy, at);
      expectAsWithout(historyOf(w.sets), b, w.moved, at, 'epoch', `refused by SGP4, ${name}`);
    }
  });

  it('from the text: which set counts is settled before SGP4: a sound set is lost to a copy of its epoch that SGP4 refuses, and a newest whose twin is refused is a refusal', () => {
    const sets = station();
    const b = historyOf(sets);
    const winner = { ...sets[9], elnum: sets[9].elnum + 1, ecco: 1.2 };
    for (const at of [0, 15]) {
      const w = withOne(sets, winner, at);
      const r = historyOf(w.sets);
      expect(r.newest, `placed at ${at}`).toBe(w.moved(14));
      expect(r.left, `placed at ${at}`).toEqual([{ index: w.moved(9), why: 'epoch' as LeftOut }, { index: at, why: 'sgp4' as LeftOut }].sort((p, q) => p.index - q.index));
      expect(r.used, `placed at ${at}`).toEqual(range(0, 14).filter((k) => k !== 9).map(w.moved));
      expect(unlike(r.ages, b.ages.filter((_, k) => k !== 9)), `placed at ${at}`).toBe(0);
      expect(r.scatter.count, `placed at ${at}`).toBe(13);
      expect(unlike(numbersOf(r.state as State), numbersOf(b.state as State)), `placed at ${at}`).toBe(0);
    }
    const twin = { ...sets[14], elnum: sets[14].elnum + 1, ecco: 1.2 };
    for (const at of [0, 15]) expectRefusal(historyOf(withOne(sets, twin, at).sets), at, `the newest's twin placed at ${at}`);
  });

  it('from the text: the window is judged before the sets, and in a refusal nothing is listed', () => {
    const sets = station();
    // a newest that SGP4 refuses: its index with a good window, -1 with a bad one
    for (const windowDays of [NaN, 0, -0, -1, -Infinity]) expectRefusal(historyOf(broken(), { windowDays }), -1, `a window of ${windowDays}, a newest refused`);
    for (const windowDays of [7, Infinity]) expectRefusal(historyOf(broken(), { windowDays }), 14, `a window of ${windowDays}, a newest refused`);
    // with another object's set and a set without an epoch in the array: still nothing left
    const other = { ...sets[3], satnum: sets[3].satnum + 1 };
    const noEpoch = { ...sets[5], jdEpochFrac: NaN };
    expectRefusal(historyOf([other, noEpoch, ...broken()]), 16, 'a newest refused, among other sets');
    expectRefusal(historyOf([other, noEpoch, ...broken()], { windowDays: 7 }), 16, 'a newest refused, among other sets, a window of 7');
    expectRefusal(historyOf([other, noEpoch, ...sets], { windowDays: 0 }), -1, 'a window of 0, among other sets');
    expectRefusal(historyOf([other, noEpoch, ...sets], { windowDays: NaN }), -1, 'a window of NaN, among other sets');
  });

  it('from the text: no set with an epoch: a refusal with newest -1, whatever the array holds', () => {
    const sets = station();
    const without = sets.map((s, k) => ({ ...s, ...(k % 3 === 0 ? { jdEpoch: NaN } : k % 3 === 1 ? { jdEpochFrac: Infinity } : { jdEpoch: -Infinity, jdEpochFrac: NaN }) }));
    expectRefusal(historyOf(without), -1, 'fifteen sets without an epoch');
    expectRefusal(historyOf([without[4]]), -1, 'one set without an epoch');
    expectRefusal(historyOf([{ ...without[3], satnum: sets[3].satnum + 1 }, ...without]), -1, 'another object\'s set without an epoch first');
    expectRefusal(historyOf(without, { windowDays: 7 }), -1, 'a window of 7');
    // and one set with an epoch among them is the newest, alone: the others have no epoch
    const r = historyOf([...without, sets[6]]);
    expect(r.newest).toBe(15);
    expect(r.state).not.toBeNull();
    expect(r.used).toEqual([]);
    expect(r.left).toEqual(range(0, 15).map((index) => ({ index, why: 'epoch' })));
    expectNoScatter(r.scatter, 'one set with an epoch');
  });

  it('from the text: a newest whose catalogue number is NaN is its own object, alone; of two such at the latest epoch the last is the newest', () => {
    const sets = station();
    const nameless = { ...sets[14], satnum: NaN, jdEpoch: sets[14].jdEpoch + 1 };
    for (const at of [0, 15]) {
      const w = withOne(sets, nameless, at);
      const r = historyOf(w.sets);
      expect(r.newest, `placed at ${at}`).toBe(at);
      expect(r.state, `placed at ${at}`).not.toBeNull();
      expect(r.used, `placed at ${at}`).toEqual([]);
      expect(r.left, `placed at ${at}`).toEqual(range(0, 15).map((k) => ({ index: w.moved(k), why: 'object' })));
      expectNoScatter(r.scatter, `placed at ${at}`);
    }
    // two at one epoch: each is another object to the other, so no set number chooses between them
    const second = { ...nameless, elnum: nameless.elnum + 5, mo: nameless.mo + 1e-3 };
    for (const [name, pair] of [['the larger set number first', [second, nameless]], ['the larger set number last', [nameless, second]]] as [string, ElementSet[]][]) {
      const r = historyOf([...sets, ...pair]);
      expect(r.newest, name).toBe(16);
      expect(r.used, name).toEqual([]);
      expect(r.left, name).toEqual(range(0, 16).map((index) => ({ index, why: 'object' })));
      expect(unlike(numbersOf(r.state as State), numbersOf(historyOf([pair[1]]).state as State)), name).toBe(0);
      expectNoScatter(r.scatter, name);
    }
  });

  it('from the text: a set whose days to the newest are exactly 0 is left as \'epoch\', though another epoch lies between them in the order', () => {
    const sets = station();
    const base = { ...sets[14], jdEpoch: sets[14].jdEpoch + 1 };
    // p is the same epoch as q and as r by the two-part difference, and q is one step of a double before r
    const p = { ...base, jdEpoch: base.jdEpoch - 1, jdEpochFrac: 1.5, elnum: 100 };
    const q = { ...base, jdEpochFrac: 0.5 - 2 ** -54, elnum: 1, mo: base.mo + 1e-3 };
    const r = { ...base, jdEpochFrac: 0.5, elnum: 2 };
    expect(q.jdEpochFrac).toBeLessThan(0.5);
    expect(daysFrom(q, p)).toBe(0);
    expect(daysFrom(r, p)).toBe(0);
    expect(daysFrom(q, r)).toBeGreaterThan(0);
    const h = historyOf([q, r, p]);
    expect(h.newest).toBe(2);
    expect(h.left).toEqual([{ index: 0, why: 'epoch' }, { index: 1, why: 'epoch' }]);
    expect(h.used).toEqual([]);
    expect(h.ages).toEqual([]);
    expect(unlike(numbersOf(h.state as State), numbersOf(historyOf([p]).state as State))).toBe(0);
    expectNoScatter(h.scatter, 'q, r, p');
  });

  it('from the text: days to the newest beyond 36,525 either way are \'window\' without the propagator: a resonant set 1e8 days after the newest', () => {
    const lines = verText.split(/\r?\n/);
    const at = lines.findIndex((l) => l.includes('MOLNIYA 2-14'));
    expect(at).toBeGreaterThanOrEqual(0);
    const read = parseTle(lines[at + 1], lines[at + 2].slice(0, 69));
    expect(read.problems).toEqual([]);
    const m = read.elements as ElementSet;
    const far = 1e8;
    // the third has the epoch of every other set by the two-part difference, so the scan for the latest ends on the last
    const sets = [
      { ...m, jdEpoch: m.jdEpoch + far, elnum: 0 },
      { ...m, jdEpoch: m.jdEpoch + far + 1, elnum: 1 },
      { ...m, jdEpoch: 1e308, jdEpochFrac: -1e308, elnum: 2 },
      { ...m, elnum: 9 },
    ];
    expect(daysFrom(sets[0], sets[3])).toBe(-far);
    expect(daysFrom(sets[2], sets[3])).toBe(0);
    const start = performance.now();
    const h = historyOf(sets);
    const took = performance.now() - start;
    expect(h.newest).toBe(3);
    expect(h.state).not.toBeNull();
    expect(h.used).toEqual([]);
    expect(h.left.map((l) => l.index)).toEqual([0, 1, 2]);
    expect(h.left[0].why).toBe('window');
    // the second is as far from the newest; the text does not say whether the third stands between them in the order
    expect(['window', 'epoch']).toContain(h.left[1].why);
    expect(h.left[2].why).toBe('epoch');
    expectNoScatter(h.scatter, 'four sets');
    expect(took, 'milliseconds').toBeLessThan(2000);
    // and a set 1e8 days before the newest, as any window has it
    const old = historyOf([{ ...m, jdEpoch: m.jdEpoch - far, elnum: 0 }, sets[3]]);
    expect(old.newest).toBe(1);
    expect(old.left).toEqual([{ index: 0, why: 'window' }]);
  });
});

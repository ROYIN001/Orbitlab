/**
 * A covariance carried along an arc, and what the straight axes leave out (OE-7 Task 2, E-5;
 * docs/development/plan/S20-3B-OE7.md, section 7): src/astro/tools/covariance.ts against three references that
 * share nothing with it. The fixtures are in tests/fixtures/astro/tools/covariance/, each beside its generator.
 *
 * - `orekit` (orekit-covariance.json): the reference tool's own covariance, given in the radial, along-track and
 *   cross-track axes of the start state with the axes held (or in GCRF), carried by its covariance provider and
 *   read in the axes of the state at each instant. PF-16's six orbits at levels A and D and `station` and
 *   `transfer` at level G, every 6 h: 14 arcs, 108 instants, three first covariances, 324 covariances. It also
 *   stores the reference's transition matrix and states, which are what every row passes to the module.
 * - `exact` (exact-covariance.json): the task's arithmetic at 50 digits on those stored doubles: the same 324,
 *   48 results from first covariances with no spread in some direction, 324 sets of curved figures, two special
 *   cases.
 * - `samples` (samples-covariance.json): the statistics of 400,000 seeded samples a case flown in two-body
 *   motion, 54 cases.
 *
 * A covariance is 36 numbers, row-major, rows and columns position r, s, w then velocity r, s, w; a fixture
 * stores the 21 numbers of its upper triangle and `mirrored` makes the 36 of them. The test passes the stored
 * numbers and flies nothing, except in U10.
 *
 * The measures. Sigma: |module / reference - 1| for each sigma named. Block: Task 1's form B on the 6 x 6, for
 * each of the four 3 x 3 blocks the largest |C - reference| over the largest |reference| in the block, the
 * largest of the four.
 *
 * Rows U1 to U13 are the task's acceptance set; U13, of the review round, is nine hand-made cases that are exact
 * in doubles on any order of the products and hold the two rules for a number that rounding left below zero. The
 * cases marked "from the text" pin a sentence of the task's "Behaviour the signatures do not settle" that no row
 * names.
 */
import { describe, expect, it } from 'vitest';
import orekitFixture from './fixtures/astro/tools/covariance/orekit-covariance.json';
import exactFixture from './fixtures/astro/tools/covariance/exact-covariance.json';
import samplesFixture from './fixtures/astro/tools/covariance/samples-covariance.json';
import transitionFixture from './fixtures/astro/tools/transition/orekit-transition.json';
import { carryCovariance, curveOf, type Carried, type Curved } from '../src/astro/tools/covariance';
import { transitionMatrices } from '../src/astro/tools/transition';
import { rswBasis, type State } from '../src/astro/base/frames';
import { REFERENCE_CONSTANTS, bodyOf, levelForces, orbit, referenceEop, type Level } from './fixtures/astro/propagate/pf16-cases';
import type { CowellOptions } from '../src/astro/propagate/core';
import type { Jd2 } from '../src/astro/base/time';

type Given = 'axes' | 'frame';
interface First { name: string; given: Given; p0: number[] }
interface OrekitInstant { time: number; to: number[]; phi: number[]; covariance: number[][] }
interface OrekitArc { orbit: string; level: Level; from: number[]; instants: OrekitInstant[] }
interface OrekitFixture {
  meta: {
    convention: { orbitRelativeFrameRtnLofType: string };
    selfChecks: { bounds: { sigma: number; block: number }; worst: { sigma: number; block: number } };
    counts: { arcs: number; instants: number; covariances: number };
  };
  firstCovariances: First[];
  arcs: OrekitArc[];
}
interface ExactInstant { time: number; covariance: number[][]; sigmas: number[][] }
interface DeficientArc { orbit: string; level: Level; instants: { time: number; sigmas: number[][] }[] }
interface CurveEntry {
  orbit: string; level: Level; time: number; scale: number; gm: number;
  sigmas: number[]; inward: number; inwardScale: number; size: number;
}
interface Special {
  name: string; from: number[]; to: number[]; phi: number[]; p0: number[]; given: Given;
  covariance: number[]; sigmas: (number | null)[];
}
interface ExactFixture {
  meta: {
    selfChecks: { floatsAgainstDigits: { bound: number; worst: number }; inwardNotVanishing: { floor: number; least: number } };
    counts: { arcs: number; instants: number; covariances: number; deficient: number; curve: number; special: number };
  };
  arcs: { orbit: string; level: Level; instants: ExactInstant[] }[];
  deficient: { firstCovariances: First[]; arcs: DeficientArc[] };
  curve: CurveEntry[];
  special: Special[];
}
interface SampleCase {
  orbit: string; hours: number; from: number[]; to: number[]; phi: number[]; p0: number[]; gm: number; n: number;
  size: number; sampleSigmas: number[]; sampleMean: number[]; linearSigmas: number[];
}
interface SamplesFixture {
  meta: {
    selfChecks: {
      stepAgainstTool: { bound: number; worst: number };
      matrixAgainstDifferences: { bound: number; worst: number };
      heldFigures: { room: number; worst: Record<string, { overItsBound: number }> };
      linearOutside: { least: number; count: number };
    };
    counts: { arcs: number; cases: number };
  };
  cases: SampleCase[];
}
interface TransitionCase { orbit: string; level: Level; epoch: Jd2; r0: number[]; v0: number[]; times: number[]; matrices: number[][] }

const OREKIT = orekitFixture as unknown as OrekitFixture;
const EXACT = exactFixture as unknown as ExactFixture;
const SAMPLES = samplesFixture as unknown as SamplesFixture;
const TRANSITION = transitionFixture as unknown as { cases: TransitionCase[] };
const FIRSTS = OREKIT.firstCovariances;
const SLOW = 120_000;
const BAD = [NaN, Infinity, -Infinity];
const BLOCKS: [number, number][] = [[0, 0], [0, 3], [3, 0], [3, 3]];
const NAMES = ['station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya'];

const stateOf = (a: readonly number[]): State => ({ r: { x: a[0], y: a[1], z: a[2] }, v: { x: a[3], y: a[4], z: a[5] } });

/** The 36 numbers of 21 stored ones (the upper triangle, row-major). */
function mirrored(tri: readonly number[]): number[] {
  if (tri.length !== 21) throw new Error(`a stored covariance of ${tri.length} numbers`);
  const m = new Array<number>(36);
  let k = 0;
  for (let i = 0; i < 6; i++) for (let j = i; j < 6; j++) { m[6 * i + j] = tri[k]; m[6 * j + i] = tri[k]; k++; }
  return m;
}

/** The block measure of a covariance against its reference. NaN anywhere gives NaN, which no bound passes. */
function blockMeasure(c: readonly number[], ref: readonly number[]): number {
  let worst = 0;
  for (const [a, b] of BLOCKS) {
    let d = 0, big = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const k = 6 * (a + i) + b + j;
      const e = Math.abs(c[k] - ref[k]);
      d = Number.isNaN(e) ? NaN : Math.max(d, e);
      big = Math.max(big, Math.abs(ref[k]));
    }
    const q = d / big;
    worst = Number.isNaN(q) ? NaN : Math.max(worst, q);
  }
  return worst;
}

/** The sigma measure over the sigmas of the given indices. */
function sigmaMeasure(sigmas: readonly number[], ref: readonly number[], indices: number[] = [0, 1, 2, 3, 4, 5]): number {
  let worst = 0;
  for (const i of indices) {
    const q = Math.abs(sigmas[i] / ref[i] - 1);
    worst = Number.isNaN(q) ? NaN : Math.max(worst, q);
  }
  return worst;
}

const relative = (x: number, ref: number): number => Math.abs(x / ref - 1);

/** The next double away from zero. */
function oneStep(x: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  view.setBigUint64(0, view.getBigUint64(0) + 1n);
  return view.getFloat64(0);
}

function expectShape(r: Carried): void {
  expect(r.covariance.length).toBe(36);
  expect(r.sigmas.length).toBe(6);
}

/** U3: symmetric bit for bit, and each sigma the square root of its diagonal entry as returned. */
function expectU3(r: Carried, label: string): void {
  expectShape(r);
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      expect(r.covariance[6 * i + j] === r.covariance[6 * j + i], `${label}: entries ${i},${j} and ${j},${i}`).toBe(true);
    }
    expect(Object.is(r.sigmas[i], Math.sqrt(r.covariance[7 * i])), `${label}: sigma ${i}`).toBe(true);
  }
}

function expectCarriedNaN(r: Carried, label: string): void {
  expect(r.covariance.length, label).toBe(36);
  expect(r.sigmas.length, label).toBe(6);
  expect(r.covariance.every((x) => Number.isNaN(x)), `${label}: the covariance`).toBe(true);
  expect(r.sigmas.every((x) => Number.isNaN(x)), `${label}: the sigmas`).toBe(true);
}

function expectCurvedNaN(r: Curved, label: string): void {
  expect(r.sigmas.length, label).toBe(3);
  expect(r.sigmas.every((x) => Number.isNaN(x)), `${label}: the sigmas`).toBe(true);
  expect(r.inward, `${label}: inward`).toBeNaN();
  expect(r.size, `${label}: size`).toBeNaN();
}

const carriedNumbers = (r: Carried): boolean =>
  r.covariance.length === 36 && r.sigmas.length === 6 && [...r.covariance, ...r.sigmas].every((x) => Number.isFinite(x));
const curvedNumbers = (r: Curved): boolean =>
  r.sigmas.length === 3 && [...r.sigmas, r.inward, r.size].every((x) => Number.isFinite(x));

/** One call of the module per arc, instant and first covariance, on the reference's matrix and states; kept for U3. */
const made = new Map<string, Carried>();
function carried(arc: OrekitArc, inst: OrekitInstant, k: number): Carried {
  const key = `${arc.orbit} ${arc.level} ${inst.time} ${k}`;
  const seen = made.get(key);
  if (seen) return seen;
  const f = FIRSTS[k];
  const r = f.given === 'axes'
    ? carryCovariance(mirrored(f.p0), inst.phi, stateOf(inst.to), stateOf(arc.from))
    : carryCovariance(mirrored(f.p0), inst.phi, stateOf(inst.to));
  made.set(key, r);
  return r;
}

const arcOf = (name: string, level: Level): OrekitArc => {
  const a = OREKIT.arcs.find((x) => x.orbit === name && x.level === level);
  if (!a) throw new Error(`no arc ${name} ${level}`);
  return a;
};
const exactOf = (arc: OrekitArc, inst: OrekitInstant): ExactInstant => {
  const a = EXACT.arcs.find((x) => x.orbit === arc.orbit && x.level === arc.level);
  const i = a?.instants.find((x) => x.time === inst.time);
  if (!i) throw new Error(`no exact instant ${arc.orbit} ${arc.level} ${inst.time}`);
  return i;
};
const specialOf = (name: string): Special => {
  const s = EXACT.special.find((x) => x.name === name);
  if (!s) throw new Error(`no special case "${name}"`);
  return s;
};
const carrySpecial = (s: Special): Carried => carryCovariance(mirrored(s.p0), s.phi, stateOf(s.to), stateOf(s.from));

/** The good call the walks start from: the second first covariance on `station` D at 6 h. */
const GOOD_ARC = arcOf('station', 'D');
const GOOD = GOOD_ARC.instants[0];
const goodP0 = (): number[] => mirrored(FIRSTS[1].p0);
const goodCovariance = (): number[] => mirrored(exactOf(GOOD_ARC, GOOD).covariance[1]);
const GM = 3.986004415e14;

describe('the fixtures are the ones the task names', () => {
  it('counts: 14 arcs, 108 instants and 324 covariances twice; 48 deficient results, 324 curve entries, 2 special cases; 54 sample cases', () => {
    expect(OREKIT.meta.counts).toEqual({ arcs: 14, instants: 108, covariances: 324 });
    expect(OREKIT.arcs.length).toBe(14);
    expect(OREKIT.arcs.reduce((n, a) => n + a.instants.length, 0)).toBe(108);
    expect(OREKIT.arcs.reduce((n, a) => n + a.instants.reduce((m, i) => m + i.covariance.length, 0), 0)).toBe(324);
    expect(EXACT.meta.counts).toEqual({ arcs: 14, instants: 108, covariances: 324, deficient: 48, curve: 324, special: 2 });
    expect(EXACT.arcs.reduce((n, a) => n + a.instants.reduce((m, i) => m + i.covariance.length, 0), 0)).toBe(324);
    expect(EXACT.deficient.arcs.reduce((n, a) => n + a.instants.reduce((m, i) => m + i.sigmas.length, 0), 0)).toBe(48);
    expect(EXACT.curve.length).toBe(324);
    expect(EXACT.special.map((s) => s.name)).toEqual(['the identity', 'the covariance that is not one']);
    expect(SAMPLES.meta.counts).toEqual({ arcs: 18, cases: 54 });
    expect(SAMPLES.cases.length).toBe(54);
  });

  it('shapes: the first covariances, the arcs and their instants, the same in both files', () => {
    expect(FIRSTS.map((f) => [f.name, f.given])).toEqual([
      ['typed, in the axes', 'axes'], ['full, in the axes', 'axes'], ['full, in the frame', 'frame'],
    ]);
    for (const f of [...FIRSTS, ...EXACT.deficient.firstCovariances]) {
      expect(f.p0.length).toBe(21);
      expect(f.p0.every((x) => Number.isFinite(x))).toBe(true);
    }
    // the typed one is diagonal; the two full ones have no small correlation and differ by direction
    const typed = mirrored(FIRSTS[0].p0);
    expect([0, 1, 2, 3, 4, 5].map((i) => Math.sqrt(typed[7 * i]))).toEqual([50, 200, 30, 0.05, 0.02, 0.03]);
    typed.forEach((x, k) => { if (k % 7 !== 0) expect(x).toBe(0); });
    for (const k of [1, 2]) {
      const p = mirrored(FIRSTS[k].p0);
      for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
        expect(Math.abs(p[6 * i + j]) / Math.sqrt(p[7 * i] * p[7 * j])).toBeGreaterThanOrEqual(0.05 * (1 - 1e-12));
      }
    }
    const levelsOf = (name: string) => OREKIT.arcs.filter((a) => a.orbit === name).map((a) => a.level);
    for (const name of NAMES) {
      expect(levelsOf(name)).toEqual(name === 'station' || name === 'transfer' ? ['A', 'D', 'G'] : ['A', 'D']);
      const span = orbit(name).spanDays * 86400;
      const sixHourly = Array.from({ length: span / 21600 }, (_, k) => 21600 * (k + 1));
      for (const a of OREKIT.arcs.filter((x) => x.orbit === name)) {
        expect(a.instants.map((i) => i.time)).toEqual(sixHourly);
        expect(a.from).toEqual(orbit(name).levels[a.level]?.states[0]);
        expect(a.from.length).toBe(6);
        for (const i of a.instants) {
          expect(i.to.length).toBe(6);
          expect(i.phi.length).toBe(36);
          expect(i.covariance.length).toBe(3);
          expect([...i.to, ...i.phi, ...i.covariance.flat()].every((x) => Number.isFinite(x))).toBe(true);
          for (const c of i.covariance) expect(c.length).toBe(21);
        }
      }
    }
    expect(EXACT.arcs.map((a) => [a.orbit, a.level, a.instants.map((i) => i.time)]))
      .toEqual(OREKIT.arcs.map((a) => [a.orbit, a.level, a.instants.map((i) => i.time)]));
    for (const a of EXACT.arcs) for (const i of a.instants) {
      expect(i.covariance.map((c) => c.length)).toEqual([21, 21, 21]);
      expect(i.sigmas.map((s) => s.length)).toEqual([6, 6, 6]);
    }
    expect(EXACT.deficient.firstCovariances.map((f) => f.given)).toEqual(['axes', 'axes', 'axes', 'axes']);
    expect(EXACT.deficient.arcs.map((a) => [a.orbit, a.level, a.instants.length])).toEqual([['station', 'D', 4], ['transfer', 'D', 8]]);
    expect(new Set(EXACT.curve.map((c) => c.scale))).toEqual(new Set([1, 900, 1e6]));
    for (const c of EXACT.curve) expect(c.gm).toBe(c.scale === 1e6 ? 4.9028e12 : GM);
  });

  it('shapes: the 18 sample arcs at three sizes, 400,000 samples each', () => {
    const arcs = new Map<string, number[]>();
    for (const c of SAMPLES.cases) {
      expect(c.n).toBe(400000);
      expect(c.gm).toBe(GM);
      expect(c.p0.length).toBe(21);
      expect(c.phi.length).toBe(36);
      expect([c.from.length, c.to.length, c.sampleSigmas.length, c.sampleMean.length, c.linearSigmas.length]).toEqual([6, 6, 3, 3, 3]);
      const key = `${c.orbit} ${c.hours}`;
      arcs.set(key, [...(arcs.get(key) ?? []), c.size]);
    }
    expect(arcs.size).toBe(18);
    for (const sizes of arcs.values()) {
      expect(sizes.length).toBe(3);
      [0.02, 0.05, 0.1].forEach((s, k) => expect(relative(sizes[k], s)).toBeLessThanOrEqual(1e-12));
    }
    const hoursOf = (name: string) => [...new Set(SAMPLES.cases.filter((c) => c.orbit === name).map((c) => c.hours))];
    for (const name of NAMES) expect(hoursOf(name)).toEqual(name === 'station' || name === 'sun-synchronous' ? [24, 168] : [72, 168]);
    const period = 2 * Math.PI * Math.sqrt(12.0e6 ** 3 / GM) / 3600;
    for (const name of ['e02', 'e04']) {
      const h = hoursOf(name);
      expect(h.length).toBe(3);
      [20, 20.25, 20.5].forEach((p, k) => expect(relative(h[k], p * period)).toBeLessThanOrEqual(1e-12));
    }
  });

  it('the generators\' self-checks are inside their bounds, and the reference tool\'s RTN is the axes held', () => {
    expect(OREKIT.meta.convention.orbitRelativeFrameRtnLofType).toBe('QSW_INERTIAL');
    expect(OREKIT.meta.selfChecks.bounds).toEqual({ sigma: 2.5e-9, block: 2.5e-13 });
    expect(OREKIT.meta.selfChecks.worst.sigma).toBeLessThanOrEqual(2.5e-9);
    expect(OREKIT.meta.selfChecks.worst.block).toBeLessThanOrEqual(2.5e-13);
    expect(EXACT.meta.selfChecks.floatsAgainstDigits.worst).toBeLessThanOrEqual(1e-12);
    expect(EXACT.meta.selfChecks.inwardNotVanishing.least).toBeGreaterThanOrEqual(1e-3);
    const s = SAMPLES.meta.selfChecks;
    expect(s.stepAgainstTool.bound).toBe(1e-4);
    expect(s.stepAgainstTool.worst).toBeLessThanOrEqual(1e-4);
    expect(s.matrixAgainstDifferences.worst).toBeLessThanOrEqual(1e-9);
    expect(s.heldFigures.room).toBe(0.75);
    for (const key of ['sigmas', 'inward', 'alongTrack']) expect(s.heldFigures.worst[key].overItsBound, key).toBeLessThanOrEqual(0.75);
    expect(s.linearOutside.count).toBeGreaterThanOrEqual(30);
  });

  it('the linear radial or cross-track sigma alone is outside U8\'s bound in at least 30 of the 54 sample cases', () => {
    const outside = SAMPLES.cases.filter((c) => {
      const bound = c.orbit === 'molniya' ? 0.07 : 0.03;
      return relative(c.linearSigmas[0], c.sampleSigmas[0]) > bound || relative(c.linearSigmas[2], c.sampleSigmas[2]) > bound;
    });
    expect(outside.length).toBeGreaterThanOrEqual(30);
  });
});

describe('carryCovariance against the two references', () => {
  it('U1: the 324 against 50 digits, each sigma within 5e-12 and the block measure within 2e-14', () => {
    let count = 0;
    for (const arc of OREKIT.arcs) for (const inst of arc.instants) {
      const ref = exactOf(arc, inst);
      FIRSTS.forEach((f, k) => {
        const label = `${arc.orbit} ${arc.level} ${inst.time} s, ${f.name}`;
        const r = carried(arc, inst, k);
        expectShape(r);
        expect(sigmaMeasure(r.sigmas, ref.sigmas[k]), `${label}: sigmas`).toBeLessThanOrEqual(5e-12);
        expect(blockMeasure(r.covariance, mirrored(ref.covariance[k])), `${label}: block`).toBeLessThanOrEqual(2e-14);
        count++;
      });
    }
    expect(count).toBe(324);
  });

  it('U2: the 324 against the reference tool\'s own covariance, each sigma within 1e-8 and the block measure within 1e-12', () => {
    let count = 0;
    for (const arc of OREKIT.arcs) for (const inst of arc.instants) {
      FIRSTS.forEach((f, k) => {
        const label = `${arc.orbit} ${arc.level} ${inst.time} s, ${f.name}`;
        const ref = mirrored(inst.covariance[k]);
        const refSigmas = [0, 1, 2, 3, 4, 5].map((i) => Math.sqrt(ref[7 * i]));
        const r = carried(arc, inst, k);
        expectShape(r);
        expect(sigmaMeasure(r.sigmas, refSigmas), `${label}: sigmas`).toBeLessThanOrEqual(1e-8);
        expect(blockMeasure(r.covariance, ref), `${label}: block`).toBeLessThanOrEqual(1e-12);
        count++;
      });
    }
    expect(count).toBe(324);
  });

  it('U5: the identity returns the first covariance, within 1e-14 in the block measure', () => {
    const s = specialOf('the identity');
    expect(s.given).toBe('axes');
    expect(s.from).toEqual(s.to);
    expect(s.from).toEqual(arcOf('station', 'A').from);
    expect(s.phi).toEqual(Array.from({ length: 36 }, (_, k) => (k % 7 === 0 ? 1 : 0)));
    expect(s.p0).toEqual(FIRSTS[1].p0);
    const r = carrySpecial(s);
    expectShape(r);
    expect(blockMeasure(r.covariance, mirrored(s.p0))).toBeLessThanOrEqual(1e-14);
  });

  it('U7: the covariance that is not one: the radial sigma is NaN, the other five and the covariance are inside U1\'s bounds', () => {
    const s = specialOf('the covariance that is not one');
    expect(s.sigmas[0]).toBeNull();
    expect(s.covariance[0]).toBe(-10000);
    const r = carrySpecial(s);
    expectShape(r);
    expect(r.sigmas[0]).toBeNaN();
    expect(sigmaMeasure(r.sigmas, s.sigmas as number[], [1, 2, 3, 4, 5])).toBeLessThanOrEqual(5e-12);
    expect(blockMeasure(r.covariance, mirrored(s.covariance))).toBeLessThanOrEqual(2e-14);
  });

  it('U12: first covariances with no spread in some direction: no sigma is NaN, each within 1e-6 of the largest of its half', () => {
    let count = 0;
    for (const d of EXACT.deficient.arcs) {
      const arc = arcOf(d.orbit, d.level);
      d.instants.forEach((di, n) => {
        const inst = arc.instants[n];
        expect(inst.time).toBe(di.time);
        EXACT.deficient.firstCovariances.forEach((f, k) => {
          const label = `${d.orbit} ${d.level} ${di.time} s, ${f.name}`;
          const r = carryCovariance(mirrored(f.p0), inst.phi, stateOf(inst.to), stateOf(arc.from));
          expectU3(r, label);
          const ref = di.sigmas[k];
          const largest = [Math.max(ref[0], ref[1], ref[2]), Math.max(ref[3], ref[4], ref[5])];
          for (let i = 0; i < 6; i++) {
            expect(Number.isNaN(r.sigmas[i]), `${label}: sigma ${i} is NaN`).toBe(false);
            expect(Math.abs(r.sigmas[i] - ref[i]), `${label}: sigma ${i}`).toBeLessThanOrEqual(1e-6 * largest[i < 3 ? 0 : 1]);
          }
          count++;
        });
      });
    }
    expect(count).toBe(48);
  });

  it('U3: every result of U1, U2, U5 and U7 is symmetric bit for bit, and each sigma is the square root of its diagonal entry', () => {
    let count = 0;
    for (const arc of OREKIT.arcs) for (const inst of arc.instants) {
      FIRSTS.forEach((f, k) => { expectU3(carried(arc, inst, k), `${arc.orbit} ${arc.level} ${inst.time} s, ${f.name}`); count++; });
    }
    expect(count).toBe(324);
    for (const s of EXACT.special) expectU3(carrySpecial(s), s.name);
  });
});

describe('curveOf against 50 digits', () => {
  it('U4: the 324 curve entries, the three sigmas and size within 1e-12, inward within 1e-12 of its scale', () => {
    let count = 0;
    for (const e of EXACT.curve) {
      const arc = arcOf(e.orbit, e.level);
      const inst = arc.instants.find((i) => i.time === e.time);
      if (!inst) throw new Error(`no instant ${e.orbit} ${e.level} ${e.time}`);
      const covariance = mirrored(exactOf(arc, inst).covariance[1]).map((x) => x * e.scale);
      const label = `${e.orbit} ${e.level} ${e.time} s, scale ${e.scale}`;
      const r = curveOf(covariance, stateOf(inst.to), e.gm);
      expect(r.sigmas.length, label).toBe(3);
      for (let i = 0; i < 3; i++) expect(relative(r.sigmas[i], e.sigmas[i]), `${label}: sigma ${i}`).toBeLessThanOrEqual(1e-12);
      expect(relative(r.size, e.size), `${label}: size`).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(r.inward - e.inward), `${label}: inward`).toBeLessThanOrEqual(1e-12 * e.inwardScale);
      count++;
    }
    expect(count).toBe(324);
  });
});

describe('against samples flown in two-body motion', () => {
  const both = (c: SampleCase): { carriedOf: Carried; curved: Curved } => {
    const carriedOf = carryCovariance(mirrored(c.p0), c.phi, stateOf(c.to));
    return { carriedOf, curved: curveOf(carriedOf.covariance, stateOf(c.to), c.gm) };
  };

  it('U8: the radial and cross-track sigmas within 3 % (7 % on molniya), inward within 6 %, size within 1e-9', () => {
    for (const c of SAMPLES.cases) {
      const label = `${c.orbit} ${c.hours} h, size ${c.size}`;
      const { curved } = both(c);
      const bound = c.orbit === 'molniya' ? 0.07 : 0.03;
      expect(relative(curved.sigmas[0], c.sampleSigmas[0]), `${label}: radial`).toBeLessThanOrEqual(bound);
      expect(relative(curved.sigmas[2], c.sampleSigmas[2]), `${label}: cross-track`).toBeLessThanOrEqual(bound);
      expect(relative(curved.inward, -c.sampleMean[0]), `${label}: inward`).toBeLessThanOrEqual(0.06);
      expect(relative(curved.size, c.size), `${label}: size`).toBeLessThanOrEqual(1e-9);
    }
  });

  it('U9: the along-track sigma of carryCovariance within 3 % of the samples\'', () => {
    for (const c of SAMPLES.cases) {
      const { carriedOf } = both(c);
      expect(relative(carriedOf.sigmas[1], c.sampleSigmas[1]), `${c.orbit} ${c.hours} h, size ${c.size}`).toBeLessThanOrEqual(0.03);
    }
  });
});

describe('with Task 1\'s matrix on arcs with forces', () => {
  it('U10: the covariance from the module\'s matrix against the one from the reference\'s: position sigmas 1e-5, rate sigmas 1e-3, block 1e-6', () => {
    const cases: [string, Level][] = [['station', 'D'], ['geostationary', 'D'], ['transfer', 'D'], ['molniya', 'D'], ['transfer', 'G']];
    const p0 = mirrored(FIRSTS[1].p0);
    let count = 0;
    for (const [name, level] of cases) {
      const c = TRANSITION.cases.find((x) => x.orbit === name && x.level === level);
      if (!c) throw new Error(`no transition case ${name} ${level}`);
      const o = orbit(name);
      const options: CowellOptions = { forces: levelForces(o, level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times: c.times };
      const from = stateOf([...c.r0, ...c.v0]);
      const t = transitionMatrices(from.r, from.v, c.epoch, options);
      if (t === null) throw new Error(`${name} ${level}: null without an onProgress`);
      expect(t.matrices.length).toBe(c.times.length);
      expect(t.states.length).toBe(c.times.length);
      c.times.forEach((time, k) => {
        const label = `${name} ${level} ${time} s`;
        const own = carryCovariance(p0, t.matrices[k], t.states[k], from);
        const ref = carryCovariance(p0, c.matrices[k], t.states[k], from);
        expect(carriedNumbers(ref), `${label}: the reference's matrix`).toBe(true);
        expect(sigmaMeasure(own.sigmas, ref.sigmas, [0, 1, 2]), `${label}: position sigmas`).toBeLessThanOrEqual(1e-5);
        expect(sigmaMeasure(own.sigmas, ref.sigmas, [3, 4, 5]), `${label}: rate sigmas`).toBeLessThanOrEqual(1e-3);
        expect(blockMeasure(own.covariance, ref.covariance), `${label}: block`).toBeLessThanOrEqual(1e-6);
        count++;
      });
    }
    expect(count).toBe(4 + 12 + 8 + 8 + 8);
  }, SLOW);
});

describe('U6: what carryCovariance refuses, each bad call after a good one', () => {
  const to = (): State => stateOf(GOOD.to);
  const from = (): State => stateOf(GOOD_ARC.from);
  /** A good call, then the bad one. */
  const refused = (label: string, p0: number[], phi: number[], toState: State, fromState: State | undefined): void => {
    expect(carriedNumbers(carryCovariance(goodP0(), GOOD.phi, to(), from())), `${label}: the good call before`).toBe(true);
    expectCarriedNaN(carryCovariance(p0, phi, toState, fromState), label);
  };
  const withEntries = (base: number[], entries: number[], x: number): number[] => {
    const a = base.slice();
    for (const k of entries) a[k] = x;
    return a;
  };
  const withComponent = (s: State, k: number, x: number): State => {
    const a = [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
    a[k] = x;
    return stateOf(a);
  };
  const noRadius = (s: State): State => ({ r: { x: 0, y: 0, z: 0 }, v: s.v });
  const noSpeed = (s: State): State => ({ r: s.r, v: { x: 0, y: 0, z: 0 } });
  const along = (s: State): State => ({ r: s.r, v: { x: 2 * s.r.x, y: 2 * s.r.y, z: 2 * s.r.z } });

  it('a non-finite number in p0: a diagonal entry of each half, a mirrored pair of each kind of block', () => {
    for (const x of BAD) {
      for (const k of [0, 21]) refused(`p0[${k}] = ${x}`, withEntries(goodP0(), [k], x), GOOD.phi, to(), from());
      for (const [a, b] of [[1, 6], [3, 18], [22, 27]]) refused(`p0[${a}] = p0[${b}] = ${x}`, withEntries(goodP0(), [a, b], x), GOOD.phi, to(), from());
    }
  });

  it('a non-finite number in one entry of each block of phi', () => {
    for (const x of BAD) for (const k of [1, 4, 19, 22]) refused(`phi[${k}] = ${x}`, goodP0(), withEntries(GOOD.phi, [k], x), to(), from());
  });

  it('a non-finite number in each component of to and of from', () => {
    for (const x of BAD) for (let k = 0; k < 6; k++) {
      refused(`to, component ${k} = ${x}`, goodP0(), GOOD.phi, withComponent(to(), k, x), from());
      refused(`from, component ${k} = ${x}`, goodP0(), GOOD.phi, to(), withComponent(from(), k, x));
    }
  });

  it('a length of 35 and of 37 for each array', () => {
    refused('p0 of 35', goodP0().slice(0, 35), GOOD.phi, to(), from());
    refused('p0 of 37', [...goodP0(), 0], GOOD.phi, to(), from());
    refused('phi of 35', goodP0(), GOOD.phi.slice(0, 35), to(), from());
    refused('phi of 37', goodP0(), [...GOOD.phi, 0], to(), from());
  });

  it('p0 not symmetric by one step of a double, in each of the three kinds of block', () => {
    for (const [a, b] of [[1, 6], [3, 18], [22, 27]]) {
      const p0 = goodP0();
      expect(p0[a]).toBe(p0[b]);
      expect(p0[a]).not.toBe(0);
      p0[a] = oneStep(p0[a]);
      expect(p0[a]).not.toBe(p0[b]);
      refused(`p0[${a}] one step from p0[${b}]`, p0, GOOD.phi, to(), from());
      const q0 = goodP0();
      q0[b] = oneStep(q0[b]);
      refused(`p0[${b}] one step from p0[${a}]`, q0, GOOD.phi, to(), from());
    }
  });

  it('each diagonal entry of p0 negative in turn', () => {
    for (let i = 0; i < 6; i++) {
      refused(`p0[${7 * i}] negative`, withEntries(goodP0(), [7 * i], -goodP0()[7 * i]), GOOD.phi, to(), from());
      refused(`p0[${7 * i}] the smallest negative number`, withEntries(goodP0(), [7 * i], -Number.MIN_VALUE), GOOD.phi, to(), from());
    }
  });

  it('a state without axes: r = 0, v = 0, and v = 2 r, for to and for from', () => {
    for (const [name, broken] of [['r = 0', noRadius], ['v = 0', noSpeed], ['v = 2 r', along]] as [string, (s: State) => State][]) {
      refused(`to with ${name}`, goodP0(), GOOD.phi, broken(to()), from());
      refused(`from with ${name}`, goodP0(), GOOD.phi, to(), broken(from()));
    }
    // v = 2 r has no axes because r x v is exactly 0 in doubles
    const s = along(to());
    expect(s.r.y * s.v.z - s.r.z * s.v.y).toBe(0);
    expect(s.r.z * s.v.x - s.r.x * s.v.z).toBe(0);
    expect(s.r.x * s.v.y - s.r.y * s.v.x).toBe(0);
  });

  it('finite inputs that overflow: a p0 of 1e300 on the diagonal with a phi of 1e10 on the diagonal', () => {
    const diagonal = (x: number): number[] => Array.from({ length: 36 }, (_, k) => (k % 7 === 0 ? x : 0));
    refused('with from', diagonal(1e300), diagonal(1e10), to(), from());
    refused('without from', diagonal(1e300), diagonal(1e10), to(), undefined);
  });

  it('from the text: the NaN result however many inputs are wrong at once, and for empty arrays', () => {
    refused('everything wrong', withEntries(goodP0(), [0], NaN).slice(0, 30), [], noRadius(to()), noSpeed(from()));
    refused('empty arrays', [], [], to(), from());
  });
});

describe('U6: what curveOf refuses, each bad call after a good one', () => {
  const at = (): State => stateOf(GOOD.to);
  const refused = (label: string, covariance: number[], atState: State, gm: number): void => {
    expect(curvedNumbers(curveOf(goodCovariance(), at(), GM)), `${label}: the good call before`).toBe(true);
    expectCurvedNaN(curveOf(covariance, atState, gm), label);
  };
  const withEntries = (entries: number[], x: number): number[] => {
    const a = goodCovariance();
    for (const k of entries) a[k] = x;
    return a;
  };
  const withComponent = (k: number, x: number): State => {
    const a = GOOD.to.slice();
    a[k] = x;
    return stateOf(a);
  };

  it('a non-finite number in the covariance: a diagonal entry of each half, a mirrored pair of each kind of block', () => {
    for (const x of BAD) {
      for (const k of [0, 21]) refused(`covariance[${k}] = ${x}`, withEntries([k], x), at(), GM);
      for (const [a, b] of [[1, 6], [3, 18], [22, 27]]) refused(`covariance[${a}] = covariance[${b}] = ${x}`, withEntries([a, b], x), at(), GM);
    }
  });

  it('a non-finite number in each component of at', () => {
    for (const x of BAD) for (let k = 0; k < 6; k++) refused(`at, component ${k} = ${x}`, goodCovariance(), withComponent(k, x), GM);
  });

  it('a length of 35 and of 37', () => {
    refused('35', goodCovariance().slice(0, 35), at(), GM);
    refused('37', [...goodCovariance(), 0], at(), GM);
  });

  it('a covariance not symmetric by one step of a double, in each of the three kinds of block', () => {
    for (const [a, b] of [[1, 6], [3, 18], [22, 27]]) {
      const c = goodCovariance();
      expect(c[a]).toBe(c[b]);
      expect(c[a]).not.toBe(0);
      c[a] = oneStep(c[a]);
      refused(`covariance[${a}] one step from covariance[${b}]`, c, at(), GM);
      const d = goodCovariance();
      d[b] = oneStep(d[b]);
      refused(`covariance[${b}] one step from covariance[${a}]`, d, at(), GM);
    }
  });

  it('each diagonal entry negative in turn', () => {
    for (let i = 0; i < 6; i++) {
      refused(`covariance[${7 * i}] negative`, withEntries([7 * i], -goodCovariance()[7 * i]), at(), GM);
      refused(`covariance[${7 * i}] the smallest negative number`, withEntries([7 * i], -Number.MIN_VALUE), at(), GM);
    }
  });

  it('a state without axes: r = 0, v = 0, and v = 2 r', () => {
    const s = at();
    refused('r = 0', goodCovariance(), { r: { x: 0, y: 0, z: 0 }, v: s.v }, GM);
    refused('v = 0', goodCovariance(), { r: s.r, v: { x: 0, y: 0, z: 0 } }, GM);
    refused('v = 2 r', goodCovariance(), { r: s.r, v: { x: 2 * s.r.x, y: 2 * s.r.y, z: 2 * s.r.z } }, GM);
  });

  it('gm NaN, infinite, 0 and negative', () => {
    for (const gm of [NaN, Infinity, -Infinity, 0, -0, -GM, -Number.MIN_VALUE]) refused(`gm = ${Object.is(gm, -0) ? '-0' : gm}`, goodCovariance(), at(), gm);
  });

  it('from the text: figures that are not finite after the arithmetic give the NaN result', () => {
    refused('a covariance of 1e300 on the diagonal', Array.from({ length: 36 }, (_, k) => (k % 7 === 0 ? 1e300 : 0)), at(), GM);
  });
});

describe('U6b: good calls at the edges', () => {
  const to = (): State => stateOf(GOOD.to);
  const from = (): State => stateOf(GOOD_ARC.from);
  const zeros = (): number[] => new Array<number>(36).fill(0);

  it('from undefined gives numbers, and another covariance than with from', () => {
    const without = carryCovariance(goodP0(), GOOD.phi, to());
    const explicit = carryCovariance(goodP0(), GOOD.phi, to(), undefined);
    const withFrom = carryCovariance(goodP0(), GOOD.phi, to(), from());
    expect(carriedNumbers(without)).toBe(true);
    expect(explicit).toEqual(without);
    expect(carriedNumbers(withFrom)).toBe(true);
    expect(sigmaMeasure(without.sigmas, withFrom.sigmas)).toBeGreaterThan(1e-3);
  });

  it('p0[1] = 0 with p0[6] = -0 is symmetric; a diagonal entry of -0 is not negative', () => {
    const typed = mirrored(FIRSTS[0].p0);
    expect(typed[1]).toBe(0);
    const signed = typed.slice();
    signed[6] = -0;
    expect(Object.is(signed[6], -0)).toBe(true);
    const a = carryCovariance(signed, GOOD.phi, to(), from());
    expect(carriedNumbers(a)).toBe(true);
    const diagonal = typed.slice();
    diagonal[14] = -0;
    const b = carryCovariance(diagonal, GOOD.phi, to(), from());
    expect(carriedNumbers(b)).toBe(true);
    const c = curveOf(signed, to(), GM);
    expect(curvedNumbers(c)).toBe(true);
    const d = curveOf(diagonal, to(), GM);
    expect(curvedNumbers(d)).toBe(true);
  });

  it('a p0 of zeros gives zeros, with from and without', () => {
    for (const r of [carryCovariance(zeros(), GOOD.phi, to(), from()), carryCovariance(zeros(), GOOD.phi, to())]) {
      expectShape(r);
      for (const x of [...r.covariance, ...r.sigmas]) expect(x === 0).toBe(true);
    }
  });

  it('curveOf of a covariance of zeros gives zeros', () => {
    const r = curveOf(zeros(), to(), GM);
    expect(r.sigmas.length).toBe(3);
    for (const x of [...r.sigmas, r.inward, r.size]) expect(x === 0).toBe(true);
  });

  it('from the text: a velocity parallel to the radius only to rounding has axes and is not refused', () => {
    const s = to();
    const nearly: State = { r: s.r, v: { x: 2 * s.r.x, y: 2 * s.r.y, z: 2 * s.r.z * (1 + 2 ** -40) } };
    const basis = rswBasis(nearly);
    expect([basis.r.x, basis.s.x, basis.w.x].every((x) => Number.isFinite(x))).toBe(true);
    expect(carriedNumbers(carryCovariance(goodP0(), GOOD.phi, nearly, from()))).toBe(true);
    expect(carriedNumbers(carryCovariance(goodP0(), GOOD.phi, to(), nearly))).toBe(true);
    expect(curvedNumbers(curveOf(goodCovariance(), nearly, GM))).toBe(true);
  });
});

describe('U11: inputs are not changed and every call returns fresh arrays', () => {
  const frozenState = (a: readonly number[]): State => {
    const s = stateOf(a);
    Object.freeze(s.r);
    Object.freeze(s.v);
    return Object.freeze(s);
  };

  it('carryCovariance with frozen inputs returns the same numbers, in arrays of its own', () => {
    const p0 = Object.freeze(goodP0()), phi = Object.freeze(GOOD.phi.slice());
    const to = frozenState(GOOD.to), from = frozenState(GOOD_ARC.from);
    const plain = carryCovariance(goodP0(), GOOD.phi.slice(), stateOf(GOOD.to), stateOf(GOOD_ARC.from));
    const a = carryCovariance(p0, phi, to, from);
    const b = carryCovariance(p0, phi, to, from);
    expect(carriedNumbers(plain)).toBe(true);
    expect(a).toEqual(plain);
    expect(b).toEqual(plain);
    expect(a.covariance).not.toBe(b.covariance);
    expect(a.sigmas).not.toBe(b.sigmas);
    expect(a.covariance).not.toBe(p0);
    expect(a.covariance).not.toBe(phi);
    expect([...p0]).toEqual(goodP0());
    expect([...phi]).toEqual(GOOD.phi);
    const frame = carryCovariance(p0, phi, to);
    expect(frame).toEqual(carryCovariance(goodP0(), GOOD.phi.slice(), stateOf(GOOD.to)));
    // the NaN result is made anew each time as well
    const n1 = carryCovariance([], phi, to), n2 = carryCovariance([], phi, to);
    expect(n1.covariance).not.toBe(n2.covariance);
    expect(n1.sigmas).not.toBe(n2.sigmas);
  });

  it('curveOf with frozen inputs returns the same numbers, in an array of its own', () => {
    const covariance = Object.freeze(goodCovariance());
    const at = frozenState(GOOD.to);
    const plain = curveOf(goodCovariance(), stateOf(GOOD.to), GM);
    const a = curveOf(covariance, at, GM);
    const b = curveOf(covariance, at, GM);
    expect(curvedNumbers(plain)).toBe(true);
    expect(a).toEqual(plain);
    expect(b).toEqual(plain);
    expect(a.sigmas).not.toBe(b.sigmas);
    expect([...covariance]).toEqual(goodCovariance());
    const n1 = curveOf([], at, GM), n2 = curveOf([], at, GM);
    expect(n1.sigmas).not.toBe(n2.sigmas);
  });

  it('from the text: the covariance carryCovariance returns is one curveOf takes', () => {
    const r = carryCovariance(goodP0(), GOOD.phi, stateOf(GOOD.to), stateOf(GOOD_ARC.from));
    expect(curvedNumbers(curveOf(r.covariance, stateOf(GOOD.to), GM))).toBe(true);
  });
});

describe('U13: the rules for a number that rounding left below zero, on hand-made cases that are exact in doubles', () => {
  // `to` has the frame's own axes, and `from` is undefined, so the carried covariance is phi p0 phi^T itself.
  const TO: State = { r: { x: 7e6, y: 0, z: 0 }, v: { x: 0, y: 7500, z: 0 } };
  const identity = (): number[] => Array.from({ length: 36 }, (_, k) => (k % 7 === 0 ? 1 : 0));
  /** phi: the identity with one more entry of 1; p0: zeros but for the entries named. */
  const carry = (one: number | null, entries: [number, number][]): Carried => {
    const phi = identity();
    if (one !== null) phi[one] = 1;
    const p0 = new Array<number>(36).fill(0);
    for (const [k, x] of entries) p0[k] = x;
    return carryCovariance(p0, phi, TO);
  };
  /** The off-diagonal entry x on both sides: the carried variance in question is 2 x. */
  const pair = (x: number): [number, number][] => [[3, x], [18, x]];

  it('the axes of `to` are the frame\'s', () => {
    const b = rswBasis(TO);
    expect([b.r.x, b.r.y, b.r.z, b.s.x, b.s.y, b.s.z, b.w.x, b.w.y, b.w.z].map((x) => x + 0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('(a) a position variance of -1e-12 beside one of 1 is returned as 0: the rule, at its boundary', () => {
    expect(2 * -5e-13).toBe(-1e-12);
    const r = carry(3, [...pair(-5e-13), [7, 1]]);
    expectShape(r);
    expect(r.covariance[0] === 0, `covariance[0] is ${r.covariance[0]}`).toBe(true);
    expect(r.sigmas[0] === 0, `sigmas[0] is ${r.sigmas[0]}`).toBe(true);
  });

  it('(b) a position variance of -2^-40 beside one of 1 is returned as 0', () => {
    const r = carry(3, [...pair(-(2 ** -41)), [7, 1]]);
    expectShape(r);
    expect(r.covariance[0] === 0, `covariance[0] is ${r.covariance[0]}`).toBe(true);
    expect(r.sigmas[0] === 0, `sigmas[0] is ${r.sigmas[0]}`).toBe(true);
  });

  it('(c) a position variance of -2^-39 beside one of 1 is returned as computed, and its sigma is NaN', () => {
    const r = carry(3, [...pair(-(2 ** -40)), [7, 1]]);
    expectShape(r);
    expect(r.covariance[0]).toBe(-(2 ** -39));
    expect(r.sigmas[0]).toBeNaN();
    expect(r.sigmas[1]).toBe(1);
    for (const i of [2, 3, 4, 5]) expect(r.sigmas[i] === 0, `sigmas[${i}] is ${r.sigmas[i]}`).toBe(true);
  });

  it('(d) a large entry in the velocity half does not excuse a negative position variance', () => {
    const r = carry(3, [...pair(-(2 ** -31)), [7, 1], [28, 1e6]]);
    expectShape(r);
    expect(r.covariance[0]).toBe(-(2 ** -30));
    expect(r.sigmas[0]).toBeNaN();
  });

  it('(e) a large entry in the position half does not excuse a negative velocity variance', () => {
    const r = carry(18, [...pair(-(2 ** -31)), [7, 1e6], [28, 1]]);
    expectShape(r);
    expect(r.covariance[21]).toBe(-(2 ** -30));
    expect(r.sigmas[3]).toBeNaN();
  });

  it('(f) a velocity variance of -1e-12 beside one of 1 is returned as 0', () => {
    const r = carry(18, [...pair(-5e-13), [28, 1]]);
    expectShape(r);
    expect(r.covariance[21] === 0, `covariance[21] is ${r.covariance[21]}`).toBe(true);
    expect(r.sigmas[3] === 0, `sigmas[3] is ${r.sigmas[3]}`).toBe(true);
  });

  it('(g) a small positive entry stands', () => {
    const r = carry(null, [[0, 1e-13], [7, 1]]);
    expectShape(r);
    expect(r.covariance[0]).toBe(1e-13);
  });

  // curveOf: the velocity is 0.6 along the radius and 0.8 along the track, so the variance along it is 0.96 y.
  const AT: State = { r: { x: 7e6, y: 0, z: 0 }, v: { x: 4500, y: 6000, z: 0 } };
  const curve = (y: number): Curved => {
    const c = new Array<number>(36).fill(0);
    c[1] = y;
    c[6] = y;
    c[14] = 1;
    return curveOf(c, AT, GM);
  };

  it('(h) a variance along the velocity of -0.96e-12 beside a sum of 1 is taken as 0 under its root', () => {
    const r = curve(-1e-12);
    expect(r.sigmas.length).toBe(3);
    expect(r.size === 0, `size is ${r.size}`).toBe(true);
    expect(r.sigmas[1] === 0, `sigmas[1] is ${r.sigmas[1]}`).toBe(true);
    expect(r.sigmas[2]).toBe(1);
    expect(r.sigmas[0]).toBeLessThan(1e-18);
  });

  it('(i) a variance along the velocity of -1.056e-12 beside a sum of 1 gives the NaN result', () => {
    expect(curvedNumbers(curve(-1e-12)), 'the good call before').toBe(true);
    expectCurvedNaN(curve(-1.1e-12), 'y = -1.1e-12');
  });
});

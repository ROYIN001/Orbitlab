/**
 * The first covariance typed figures stand for (OE-7 Task 4; docs/development/plan/S20-3B-OE7.md, section 9):
 * `typedFirst` of src/astro/tools/typed.ts against the six columns of the task's text in many digits. The fixture
 * is tests/fixtures/astro/tools/typed/exact-typed.json, beside its generator (mpmath at 50 digits), which shares
 * nothing with the module.
 *
 * - `cases`, 336: seven orbits from true anomalies of 40, 180 and 250 degrees, eight typed figures (three position
 *   sigmas, m, and a growth, m a day), each with J2 in the acceleration and without. A case stores its state and
 *   the 21 numbers of the covariance's upper triangle.
 * - `flights`, 42: a two-body flight of one revolution and of a day's whole revolutions from each of the 21 states,
 *   with its transition matrix. Rows Y3 and Y4 carry the module's covariance with them by `carryCovariance`
 *   (Task 2) and hold the position sigmas to the text's closed form, which is formed here.
 *
 * A covariance is 36 numbers, row-major, rows and columns position r, s, w then velocity r, s, w.
 *
 * The measures. Entry: an entry less the reference's, over the root of the product of the reference's two diagonal
 * entries of its row and column (0 over 0 counts as 0). Sigma: a sigma over the reference's, less 1.
 *
 * Rows Y1 to Y8 are the task's acceptance set. A case marked "from the text" pins a sentence of the task's text
 * that no row names.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/typed/exact-typed.json';
import { typedFirst, type TypedField } from '../src/astro/tools/typed';
import { carryCovariance } from '../src/astro/tools/covariance';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import type { State } from '../src/astro/base/frames';

interface Case { orbit: string; anomaly: number; typed: number[]; oblate: boolean; state: number[]; covariance: number[] }
interface Flight { orbit: string; anomaly: number; revolutions: number; seconds: number; start: number[]; end: number[]; matrix: number[] }
interface Fixture {
  meta: {
    digits: number;
    revolutions: number[];
    selfChecks: {
      positionBlock: { bound: number; worst: number };
      closedForm: { bound: number; worst: number };
      floatsAgainstDigits: { kinds: Record<string, { bound: number; worst: number }> };
    };
    counts: { cases: number; flights: number; states: number };
  };
  field: TypedField;
  cases: Case[];
  flights: Flight[];
}
const FIXTURE = fixture as unknown as Fixture;
const FIELD = FIXTURE.field;
const CENTRAL: TypedField = { ...FIELD, j2: 0 };

const ORBITS = ['low, e 0.001', 'low, e 0.02', 'low, e 0.1', 'navigation', 'stationary', 'transfer', 'Molniya'];
const ANOMALIES = [40, 180, 250];
const ORDINARY = [[107, 308, 169, 1500], [107, 308, 169, 0], [30, 2000, 50, 300], [100, 10000, 100, 1], [500, 200, 50, 100], [154, 308, 10, 5]];
const LONG_ALONG = [0.001, 100000, 0.001, 10000];
const LONG_ACROSS = [10000, 1, 10000, 0];
const same = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
const kindOf = (typed: readonly number[]): 'ordinary' | 'long along' | 'long across' =>
  (same(typed, LONG_ALONG) ? 'long along' : same(typed, LONG_ACROSS) ? 'long across' : 'ordinary');

const stateOf = (s: readonly number[]): State => ({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } });
const fieldOf = (c: Case): TypedField => (c.oblate ? FIELD : CENTRAL);
const ask = (typed: readonly number[], state: readonly number[], field: TypedField): number[] => typedFirst(typed.slice(0, 3), typed[3], stateOf(state), field);
const resultOf = (c: Case): number[] => ask(c.typed, c.state, fieldOf(c));

/** The 36 numbers of 21 stored ones (the upper triangle, row-major). */
function mirrored(tri: readonly number[]): number[] {
  const out = new Array<number>(36).fill(0);
  let k = 0;
  for (let i = 0; i < 6; i++) for (let j = i; j < 6; j++) { out[6 * i + j] = tri[k]; out[6 * j + i] = tri[k]; k++; }
  return out;
}
/** The entry measure: NaN when any entry is, so that no bound passes it. */
function entryMeasure(p: readonly number[], ref: readonly number[]): number {
  let worst = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const diff = Math.abs(p[6 * i + j] - ref[6 * i + j]), scale = Math.sqrt(ref[7 * i] * ref[7 * j]);
    const m = diff === 0 ? 0 : diff / scale;
    if (Number.isNaN(m) || Number.isNaN(worst)) worst = NaN;
    else worst = Math.max(worst, m);
  }
  return worst;
}
const allNaN = (p: readonly number[]): boolean => p.length === 36 && p.every((x) => Number.isNaN(x));
const finite36 = (p: readonly number[]): boolean => p.length === 36 && p.every((x) => Number.isFinite(x));
const unlike = (a: readonly number[], b: readonly number[]): number =>
  Math.abs(a.length - b.length) + a.slice(0, Math.min(a.length, b.length)).filter((x, k) => !Object.is(x, b[k])).length;
const label = (c: { orbit: string; anomaly: number }, typed?: readonly number[]): string => `${c.orbit} from ${c.anomaly} deg${typed ? `, typed (${typed.join(', ')})` : ''}`;

const caseOf = (orbit: string, anomaly: number, typed: readonly number[], oblate: boolean): Case => {
  const c = FIXTURE.cases.find((x) => x.orbit === orbit && x.anomaly === anomaly && same(x.typed, typed) && x.oblate === oblate);
  if (!c) throw new Error(`no case ${orbit} ${anomaly} ${typed.join(' ')} ${oblate}`);
  return c;
};
/** The good call of rows Y5 to Y8: low at e 0.001 from 40 degrees, typed (107, 308, 169, 1500), J2 in g. */
const GOOD = caseOf('low, e 0.001', 40, ORDINARY[0], true);

/** What the text's formulas need of a state, formed here: R, V, v_r, v_s, a and n. */
function orbitOf(s: readonly number[], gm: number): { R: number; V: number; vr: number; vs: number; a: number; n: number } {
  const r = s.slice(0, 3), v = s.slice(3);
  const R = Math.hypot(r[0], r[1], r[2]), V = Math.hypot(v[0], v[1], v[2]);
  const h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]];
  const vr = (r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) / R, vs = Math.hypot(h[0], h[1], h[2]) / R;
  const a = 1 / (2 / R - V * V / gm);
  return { R, V, vr, vs, a, n: Math.sqrt(gm / (a * a * a)) };
}
/** The closed form at whole revolutions in the central field: radial, along-track, cross-track sigma. */
function closedSigmas(typed: readonly number[], f: Flight): number[] {
  const { vr, vs, a, n } = orbitOf(f.start, FIELD.gm);
  const D = typed[3] * f.seconds / 86400;
  return [Math.hypot(typed[0], D * vr / (n * a)), Math.hypot(typed[1], D * vs / (n * a)), typed[2]];
}
/** The largest |sigma / closed - 1| of the three position sigmas of the module's covariance carried over a flight. */
function carriedMeasure(typed: readonly number[], f: Flight): number {
  const first = ask(typed, f.start, CENTRAL);
  const carried = carryCovariance(first, f.matrix, stateOf(f.end), stateOf(f.start));
  const closed = closedSigmas(typed, f);
  let worst = 0;
  for (let i = 0; i < 3; i++) {
    const m = Math.abs(carried.sigmas[i] / closed[i] - 1);
    worst = Number.isNaN(m) || Number.isNaN(worst) ? NaN : Math.max(worst, m);
  }
  return worst;
}

describe('the fixture is the one the task names', () => {
  it('336 cases, each orbit, anomaly, typed figures and field once; the field is the app\'s; the self-checks inside their bounds', () => {
    expect(FIXTURE.meta.counts).toEqual({ cases: 336, flights: 42, states: 21 });
    expect(FIXTURE.meta.digits).toBe(50);
    expect(FIXTURE.cases.length).toBe(336);
    const wanted: string[] = [];
    for (const orbit of ORBITS) for (const anomaly of ANOMALIES) for (const typed of [...ORDINARY, LONG_ALONG, LONG_ACROSS]) for (const oblate of [true, false]) wanted.push(`${orbit}|${anomaly}|${typed.join(' ')}|${oblate}`);
    expect(FIXTURE.cases.map((c) => `${c.orbit}|${c.anomaly}|${c.typed.join(' ')}|${c.oblate}`)).toEqual(wanted);
    for (const c of FIXTURE.cases) {
      expect([c.state.length, c.covariance.length, c.typed.length]).toEqual([6, 21, 4]);
      expect([...c.state, ...c.covariance].every((x) => Number.isFinite(x))).toBe(true);
      // one state an orbit and anomaly, whatever is typed
      expect(unlike(c.state, caseOf(c.orbit, c.anomaly, ORDINARY[0], true).state), label(c)).toBe(0);
    }
    expect(FIELD.gm).toBe(3.986004415e14);
    expect(FIELD.radius).toBe(6378136.3);
    expect([FIELD.gm, FIELD.radius]).toEqual([EGM2008_20.gm, EGM2008_20.radius]);
    expect(Object.is(FIELD.j2, -Math.sqrt(5) * EGM2008_20.c[3])).toBe(true);
    const checks = FIXTURE.meta.selfChecks;
    expect(checks.positionBlock.bound).toBe(1e-40);
    expect(checks.positionBlock.worst).toBeLessThanOrEqual(1e-40);
    expect(checks.closedForm.bound).toBe(1e-25);
    expect(checks.closedForm.worst).toBeLessThanOrEqual(1e-25);
    expect(Object.keys(checks.floatsAgainstDigits.kinds).sort()).toEqual(['long across', 'long along', 'ordinary']);
    for (const [kind, bound] of [['ordinary', 2.5e-13], ['long across', 2.5e-13], ['long along', 2.5e-7]] as [string, number][]) {
      expect(checks.floatsAgainstDigits.kinds[kind].bound, kind).toBe(bound);
      expect(checks.floatsAgainstDigits.kinds[kind].worst, kind).toBeLessThanOrEqual(bound);
    }
  });

  it('42 flights: each of the 21 states over one revolution and over 15, 15, 13, 3, 3, 3 and 3, ending where it began', () => {
    expect(FIXTURE.flights.length).toBe(42);
    expect(FIXTURE.meta.revolutions).toEqual([15, 15, 13, 3, 3, 3, 3]);
    const wanted: string[] = [];
    ORBITS.forEach((orbit, k) => { for (const anomaly of ANOMALIES) for (const revolutions of [1, FIXTURE.meta.revolutions[k]]) wanted.push(`${orbit}|${anomaly}|${revolutions}`); });
    expect(FIXTURE.flights.map((f) => `${f.orbit}|${f.anomaly}|${f.revolutions}`)).toEqual(wanted);
    for (const f of FIXTURE.flights) {
      expect([f.start.length, f.end.length, f.matrix.length]).toEqual([6, 6, 36]);
      expect([...f.start, ...f.end, ...f.matrix, f.seconds].every((x) => Number.isFinite(x))).toBe(true);
      expect(unlike(f.start, caseOf(f.orbit, f.anomaly, ORDINARY[0], true).state), label(f)).toBe(0);
      // whole revolutions of the period of the stored state: the many of them are the whole number nearest a day, 3 at the least
      const { a } = orbitOf(f.start, FIELD.gm);
      const period = 2 * Math.PI * Math.sqrt(a ** 3 / FIELD.gm);
      expect(Math.abs(f.seconds / (f.revolutions * period) - 1), label(f)).toBeLessThanOrEqual(1e-13);
      if (f.revolutions > 1) expect(f.revolutions, label(f)).toBe(Math.max(3, Math.round(86400 / period)));
      // a flight of whole revolutions ends where it began
      f.end.forEach((x, i) => expect(Math.abs(x - f.start[i]), `${label(f)}, ${f.revolutions} revolutions, component ${i}`).toBeLessThanOrEqual(1e-15 * Math.abs(f.start[i])));
    }
  });
});

describe('typedFirst against the columns in 50 digits', () => {
  it('Y1: the entries within 1e-12 on the six ordinary typed figures and on (10000, 1, 10000, 0), and within 1e-6 on (0.001, 100000, 0.001, 10000)', () => {
    const bounds = { ordinary: 1e-12, 'long across': 1e-12, 'long along': 1e-6 };
    const seen = { ordinary: 0, 'long across': 0, 'long along': 0 };
    for (const c of FIXTURE.cases) {
      const p = resultOf(c), kind = kindOf(c.typed);
      expect(p.length, label(c, c.typed)).toBe(36);
      expect(entryMeasure(p, mirrored(c.covariance)), `${label(c, c.typed)}, ${c.oblate ? 'with' : 'without'} J2`).toBeLessThanOrEqual(bounds[kind]);
      seen[kind]++;
    }
    expect(seen).toEqual({ ordinary: 252, 'long across': 42, 'long along': 42 });
  });

  it('Y2: the position block is the typed figures to 1e-14 with nothing off its diagonal, the array is symmetric exactly and no diagonal entry is under 0', () => {
    for (const c of FIXTURE.cases) {
      const p = resultOf(c), name = `${label(c, c.typed)}, ${c.oblate ? 'with' : 'without'} J2`;
      expect(finite36(p), name).toBe(true);
      for (let i = 0; i < 3; i++) {
        expect(Math.abs(Math.sqrt(p[7 * i]) / c.typed[i] - 1), `${name}: sigma ${i}`).toBeLessThanOrEqual(1e-14);
        for (let j = i + 1; j < 3; j++) expect(Math.abs(p[6 * i + j]) / (c.typed[i] * c.typed[j]), `${name}: entry ${i},${j}`).toBeLessThanOrEqual(1e-14);
      }
      for (let i = 0; i < 6; i++) {
        expect(p[7 * i] < 0, `${name}: diagonal entry ${i}`).toBe(false);
        for (let j = 0; j < 6; j++) expect(Object.is(p[6 * i + j], p[6 * j + i]), `${name}: entries ${i},${j} and ${j},${i}`).toBe(true);
      }
    }
  });
});

describe('typedFirst carried over whole revolutions in the central field', () => {
  it('Y3: the six ordinary typed figures come back as the closed form says, the three position sigmas within 1e-6', () => {
    let count = 0;
    for (const f of FIXTURE.flights) for (const typed of ORDINARY) {
      expect(carriedMeasure(typed, f), `${label(f, typed)}, ${f.revolutions} revolutions`).toBeLessThanOrEqual(1e-6);
      count++;
    }
    expect(count).toBe(252);
  });

  it('Y3: the closed form is not the typed figures alone: over a day the growth of 1,500 m a day is in it', () => {
    // a guard on the row: on the low orbit after 15 revolutions the along-track sigma is near the root of 308^2 + 1,500^2
    const f = FIXTURE.flights.find((x) => x.orbit === 'low, e 0.001' && x.anomaly === 40 && x.revolutions === 15) as Flight;
    const closed = closedSigmas(ORDINARY[0], f);
    expect(closed[1]).toBeGreaterThan(1400);
    expect(closed[1]).toBeLessThan(1600);
    const carried = carryCovariance(ask(ORDINARY[0], f.start, CENTRAL), f.matrix, stateOf(f.end), stateOf(f.start));
    expect(Math.abs(carried.sigmas[1] / closed[1] - 1)).toBeLessThanOrEqual(1e-6);
    // and on the transfer orbit, where the flight is not level, the growth shows in the radial sigma too
    const t = FIXTURE.flights.find((x) => x.orbit === 'transfer' && x.anomaly === 40 && x.revolutions === 3) as Flight;
    expect(closedSigmas(ORDINARY[0], t)[0]).toBeGreaterThan(1.5 * 107);
  });

  it('Y4: (10000, 1, 10000, 0) comes back within 0.1, which is what doubles lose of it', () => {
    for (const f of FIXTURE.flights) expect(carriedMeasure(LONG_ACROSS, f), `${label(f)}, ${f.revolutions} revolutions`).toBeLessThanOrEqual(0.1);
  });
});

describe('typedFirst: what it refuses, and what it takes', () => {
  const sigmas = GOOD.typed.slice(0, 3), growth = GOOD.typed[3];
  const good = (): number[] => typedFirst(sigmas.slice(), growth, stateOf(GOOD.state), { ...FIELD });
  const before = good();
  /**
   * A bad call gives 36 NaN without throwing, in an array of its own (it is written over here, so an array handed
   * out twice would not be NaN the second time), and the good call after it is as before.
   */
  const refused = (name: string, call: () => number[]): void => {
    let p: number[] = [];
    expect(() => { p = call(); }, name).not.toThrow();
    expect(allNaN(p), `${name}: ${p.length} numbers, the first ${p[0]}`).toBe(true);
    p.fill(7);
    expect(unlike(good(), before), `the good call after ${name}`).toBe(0);
  };

  it('Y5: a figure, a state or a field that cannot be gives 36 NaN, nothing throws, and the good call after each is as before', () => {
    expect(finite36(before)).toBe(true);
    const state = GOOD.state;
    for (const bad of [NaN, Infinity, -Infinity, -1]) {
      for (let i = 0; i < 3; i++) refused(`sigma ${i} of ${bad}`, () => typedFirst(sigmas.map((x, k) => (k === i ? bad : x)), growth, stateOf(state), FIELD));
      refused(`a growth of ${bad}`, () => typedFirst(sigmas, bad, stateOf(state), FIELD));
    }
    refused('two sigmas', () => typedFirst(sigmas.slice(0, 2), growth, stateOf(state), FIELD));
    refused('four sigmas', () => typedFirst([...sigmas, 10], growth, stateOf(state), FIELD));
    for (const bad of [NaN, Infinity, -Infinity]) for (let i = 0; i < 6; i++) refused(`component ${i} of the state ${bad}`, () => typedFirst(sigmas, growth, stateOf(state.map((x, k) => (k === i ? bad : x))), FIELD));
    const r = state.slice(0, 3), v = state.slice(3);
    // a velocity along the radius: r x v is 0 in doubles, each product the same number twice
    refused('v = r / 1024', () => typedFirst(sigmas, growth, stateOf([...r, ...r.map((x) => x / 1024)]), FIELD));
    refused('v = 2 r', () => typedFirst(sigmas, growth, stateOf([...r, ...r.map((x) => 2 * x)]), FIELD));
    refused('v 1.5 times as long: not bound', () => typedFirst(sigmas, growth, stateOf([...r, ...v.map((x) => 1.5 * x)]), FIELD));
    for (const bad of [NaN, 0, -1, Infinity]) refused(`gm ${bad}`, () => typedFirst(sigmas, growth, stateOf(state), { ...FIELD, gm: bad }));
    for (const bad of [NaN, Infinity, -Infinity]) refused(`j2 ${bad}`, () => typedFirst(sigmas, growth, stateOf(state), { ...FIELD, j2: bad }));
    for (const bad of [NaN, Infinity]) refused(`radius ${bad}`, () => typedFirst(sigmas, growth, stateOf(state), { ...FIELD, radius: bad }));
    refused('the state times 1e200', () => typedFirst(sigmas, growth, stateOf(state.map((x) => x * 1e200)), FIELD));
  });

  it('Y5: the two radial velocities are what the row says they are', () => {
    // a guard on the row's own cases: bound and along the radius; along the radius and not bound; not bound
    const r = GOOD.state.slice(0, 3), v = GOOD.state.slice(3), gm = FIELD.gm;
    const cross = (a: number[], b: number[]): number[] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    expect(cross(r, r.map((x) => x / 1024))).toEqual([0, 0, 0]);
    expect(cross(r, r.map((x) => 2 * x))).toEqual([0, 0, 0]);
    expect(orbitOf([...r, ...r.map((x) => x / 1024)], gm).a).toBeGreaterThan(0);
    expect(orbitOf([...r, ...v.map((x) => 1.5 * x)], gm).a).toBeLessThan(0);
    expect(orbitOf(GOOD.state, gm).a).toBeGreaterThan(0);
  });

  it('Y6: zeros are taken: three sigmas of 0 and no growth give 36 zeros; a radial sigma alone; a growth alone', () => {
    for (const field of [FIELD, CENTRAL]) {
      const none = typedFirst([0, 0, 0], 0, stateOf(GOOD.state), field);
      expect(none.length).toBe(36);
      expect(none.every((x) => x == 0)).toBe(true);
      const radial = typedFirst([107, 0, 0], 0, stateOf(GOOD.state), field);
      expect(finite36(radial)).toBe(true);
      expect(Math.abs(radial[0] / (107 * 107) - 1)).toBeLessThanOrEqual(1e-14);
      for (let i = 0; i < 6; i++) for (const k of [2, 5]) {
        expect(radial[6 * i + k] == 0, `entry ${i},${k}`).toBe(true);
        expect(radial[6 * k + i] == 0, `entry ${k},${i}`).toBe(true);
      }
      const grown = typedFirst([0, 0, 0], 1500, stateOf(GOOD.state), field);
      expect(finite36(grown)).toBe(true);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(grown[6 * i + j] == 0, `entry ${i},${j}`).toBe(true);
      // u = G n a / (259,200 V), a change of speed along the velocity: its square is the sum of the two entries in the plane
      const { V, a, n } = orbitOf(GOOD.state, field.gm);
      const u = 1500 * n * a / (259200 * V);
      expect(u).toBeGreaterThan(0);
      expect(Math.abs((grown[21] + grown[28]) / (u * u) - 1)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('Y7: the field is read: with J2 and without, the velocity part differs and the position block is the same', () => {
    const typed = ORDINARY[0];
    const withJ2 = ask(typed, GOOD.state, FIELD), without = ask(typed, GOOD.state, CENTRAL);
    expect(finite36(withJ2) && finite36(without)).toBe(true);
    let worst = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      if (i < 3 && j < 3) {
        expect(Object.is(withJ2[6 * i + j], without[6 * i + j]), `entry ${i},${j}`).toBe(true);
        continue;
      }
      const diff = Math.abs(without[6 * i + j] - withJ2[6 * i + j]);
      if (diff !== 0) worst = Math.max(worst, diff / Math.sqrt(withJ2[7 * i] * withJ2[7 * j]));
    }
    expect(worst).toBeGreaterThan(1e-9);
  });

  it('Y8: frozen inputs give the same numbers, and two calls return different arrays', () => {
    const frozenSigmas = Object.freeze(sigmas.slice());
    const state = stateOf(GOOD.state);
    const frozenState = Object.freeze({ r: Object.freeze({ ...state.r }), v: Object.freeze({ ...state.v }) }) as State;
    const frozenField = Object.freeze({ ...FIELD });
    const a = typedFirst(frozenSigmas, growth, frozenState, frozenField);
    expect(finite36(a)).toBe(true);
    expect(unlike(a, before)).toBe(0);
    const b = typedFirst(frozenSigmas, growth, frozenState, frozenField);
    expect(b).not.toBe(a);
    expect(unlike(b, a)).toBe(0);
    // an input is never changed, frozen or not
    const s = sigmas.slice(), st = stateOf(GOOD.state), f = { ...FIELD };
    typedFirst(s, growth, st, f);
    expect(unlike(s, sigmas)).toBe(0);
    expect(unlike([st.r.x, st.r.y, st.r.z, st.v.x, st.v.y, st.v.z], GOOD.state)).toBe(0);
    expect(f).toEqual(FIELD);
    // and the array returned is the caller's: writing into it changes nothing of the next call
    a.fill(7);
    expect(unlike(typedFirst(frozenSigmas, growth, frozenState, frozenField), before)).toBe(0);
  });

  it('from the text: a result with a number that is not finite is 36 NaN: figures whose squares overflow', () => {
    const state = stateOf(GOOD.state);
    // finite and above 0, so the figures themselves are not what is refused: at 1e150 the squares are still numbers
    for (let i = 0; i < 3; i++) {
      expect(finite36(typedFirst(sigmas.map((x, k) => (k === i ? 1e150 : x)), growth, state, FIELD)), `sigma ${i} of 1e150`).toBe(true);
      refused(`sigma ${i} of 1e200`, () => typedFirst(sigmas.map((x, k) => (k === i ? 1e200 : x)), growth, state, FIELD));
    }
    // the growth is in the velocity block alone: every other entry would be a number
    expect(finite36(typedFirst(sigmas, 1e150, state, FIELD))).toBe(true);
    refused('a growth of 1e300', () => typedFirst(sigmas, 1e300, state, FIELD));
    // a J2 so large that the acceleration's products overflow
    refused('j2 of 1e300', () => typedFirst(sigmas, growth, state, { ...FIELD, j2: 1e300 }));
  });

  it('from the text: a sigma or a growth of -0 is 0', () => {
    const state = stateOf(GOOD.state);
    for (let i = 0; i < 4; i++) {
      const plus = [107, 308, 169, 1500].map((x, k) => (k === i ? 0 : x)), minus = plus.map((x, k) => (k === i ? -0 : x));
      const a = typedFirst(plus.slice(0, 3), plus[3], state, FIELD), b = typedFirst(minus.slice(0, 3), minus[3], state, FIELD);
      expect(finite36(a), `figure ${i}`).toBe(true);
      expect(finite36(b), `figure ${i}`).toBe(true);
      // the same numbers, the sign of a zero aside
      expect(a.every((x, k) => x === b[k]), `figure ${i}`).toBe(true);
    }
    const none = typedFirst([-0, -0, -0], -0, state, FIELD);
    expect(none.length === 36 && none.every((x) => x == 0)).toBe(true);
  });

  it('from the text: any finite j2 and radius are taken, of either sign, and a radius of 0 is the central field', () => {
    const state = stateOf(GOOD.state), central = ask(ORDINARY[0], GOOD.state, CENTRAL), oblate = ask(ORDINARY[0], GOOD.state, FIELD);
    for (const field of [{ ...FIELD, j2: -FIELD.j2 }, { ...FIELD, radius: -FIELD.radius }, { ...FIELD, j2: 1e3 }, { ...FIELD, radius: 0 }, { ...FIELD, j2: -0 }]) {
      expect(finite36(typedFirst(sigmas, growth, state, field)), `j2 ${field.j2}, radius ${field.radius}`).toBe(true);
    }
    // the radius is read as its square, and with a radius of 0 nothing of J2 is left
    expect(entryMeasure(typedFirst(sigmas, growth, state, { ...FIELD, radius: -FIELD.radius }), oblate)).toBeLessThanOrEqual(1e-13);
    expect(entryMeasure(typedFirst(sigmas, growth, state, { ...FIELD, radius: 0 }), central)).toBeLessThanOrEqual(1e-13);
    // a J2 of the other sign is another field: as far from the central one, on the other side
    const other = typedFirst(sigmas, growth, state, { ...FIELD, j2: -FIELD.j2 });
    expect(entryMeasure(other, oblate)).toBeGreaterThan(1e-9);
    expect(entryMeasure(other, central)).toBeGreaterThan(1e-9);
  });

  it('from the text: the acceleration is the central term and J2 with the pole along z: the same orbit turned about z gives the same numbers, turned about x it does not', () => {
    // the covariance is in the axes of the state, so a turn of the whole frame changes it only through g
    const s = GOOD.state, c = Math.cos(0.9), sn = Math.sin(0.9);
    const aboutZ = [c * s[0] - sn * s[1], sn * s[0] + c * s[1], s[2], c * s[3] - sn * s[4], sn * s[3] + c * s[4], s[5]];
    const aboutX = [s[0], c * s[1] - sn * s[2], sn * s[1] + c * s[2], s[3], c * s[4] - sn * s[5], sn * s[4] + c * s[5]];
    const base = ask(ORDINARY[0], s, FIELD);
    expect(entryMeasure(ask(ORDINARY[0], aboutZ, FIELD), base)).toBeLessThanOrEqual(1e-12);
    expect(entryMeasure(ask(ORDINARY[0], aboutX, FIELD), base)).toBeGreaterThan(1e-9);
    // in the central field no direction is the pole
    expect(entryMeasure(ask(ORDINARY[0], aboutX, CENTRAL), ask(ORDINARY[0], s, CENTRAL))).toBeLessThanOrEqual(1e-12);
  });
});

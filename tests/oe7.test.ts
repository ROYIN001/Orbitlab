/**
 * The uncertainty of an object carried along a flown arc, as a job of the tools worker (OE-7 Task 4;
 * docs/development/plan/S20-3B-OE7.md, section 9): `carryUncertainty` of src/orbit/oe-uncertainty.ts, `HOURS` and
 * `intervalOf` of src/orbit/oe-uncertainty-data.ts, and the reply's check of `runOrbitTool` (src/orbit/oe-tools-job.ts).
 *
 * The job adds no arithmetic of its own: it is held bit for bit to the calls the text names, made here in the text's
 * order (`direct` below is steps 2 to 6 of "What it does", coded from the text). The element sets are those of
 * tests/fixtures/astro/tools/history/orekit-history.json (read by the app's own reader, oldest first and the newest
 * last, as tests/oe7-history.test.ts reads them) and MOLNIYA 2-14 of tests/fixtures/sgp4/SGP4-VER.TLE.
 *
 * Rows W1 to W8 of the task's acceptance set. A case marked "from the text" pins a sentence of the task that no row
 * names. W1's second kind, W5 and W6 fly the arc 25 times with every force or over a day: those cases set their own
 * time limits.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import orekitFixture from './fixtures/astro/tools/history/orekit-history.json';
import verText from './fixtures/sgp4/SGP4-VER.TLE?raw';
import { carryUncertainty, type CarriedRow, type HistoryUsed, type UncertaintyRequest } from '../src/orbit/oe-uncertainty';
import { HOURS, intervalOf } from '../src/orbit/oe-uncertainty-data';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { historyOf, type LeftOut } from '../src/orbit/oe-history';
import { minutesSinceEpoch, satrecFrom, sgp4 } from '../src/orbit/sgp4';
import { parseTle, type ElementSet } from '../src/orbit/tle';
import { eopAt, jd2, utcToTai, type EopTable, type Jd2 } from '../src/astro/base/time';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { ECSS_LEVELS } from '../src/astro/base/activity';
import { temeToGcrfState } from '../src/astro/propagate/core';
import { utcAfter } from '../src/astro/propagate/environment';
import { isoOf } from '../src/astro/tools/calendar';
import { transitionMatrices } from '../src/astro/tools/transition';
import { carryCovariance, curveOf } from '../src/astro/tools/covariance';
import { typedFirst } from '../src/astro/tools/typed';
import type { State } from '../src/astro/base/frames';

type Reply = ReturnType<typeof carryUncertainty>;
type Typed = { sigmas: number[]; growth: number };
type Past = { sets: ElementSet[]; windowDays: number | null };

const GM = EGM2008_20.gm;
const REASONS: LeftOut[] = ['object', 'epoch', 'window', 'sgp4'];
/** A whole day with every force took 6 s where this file was written; a limit for a slower machine. */
const LONG = 240_000;

interface OrekitHistory { name: string; lines: string[][] }
const HISTORIES = (orekitFixture as unknown as { histories: OrekitHistory[] }).histories;

function read(line1: string, line2: string): ElementSet {
  const parsed = parseTle(line1, line2);
  if (parsed.problems.length || !parsed.elements) throw new Error(`a fixture line that does not parse: ${line1}`);
  return parsed.elements;
}
/** A history's sets as parsed, oldest first and the newest last. */
function setsOf(name: string): ElementSet[] {
  const h = HISTORIES.find((x) => x.name === name);
  if (!h) throw new Error(`no history ${name}`);
  return h.lines.map(([a, b]) => read(a, b));
}
const newestOf = (name: string): ElementSet => setsOf(name).at(-1) as ElementSet;
function molniya(): ElementSet {
  const lines = verText.split(/\r?\n/);
  const at = lines.findIndex((l) => l.includes('MOLNIYA 2-14'));
  if (at < 0) throw new Error('MOLNIYA 2-14 is not in SGP4-VER.TLE');
  return read(lines[at + 1], lines[at + 2].slice(0, 69));
}

const STATION = setsOf('station');
const epochOf = (el: ElementSet): number => el.jdEpoch + el.jdEpochFrac;

/** A request of typed figures: 6 hours in the central field with nothing else on, unless said. */
function typedRequest(el: ElementSet, jd: number, more: Partial<UncertaintyRequest> = {}): UncertaintyRequest {
  return {
    kind: 'uncertainty', el, jd, table: null, hours: 6, degree: 0, sun: false, moon: false, drag: false, radiation: false,
    ratio: 0.02, first: { sigmas: [107, 308, 169], growth: 1500 }, ...more,
  };
}
/** Every force the panel offers. */
const EVERYTHING = { degree: 20, sun: true, moon: true, drag: true, radiation: true } as const;
/**
 * A request of a history. `el` and `jd` are not read for one: the element set here is one SGP4 refuses and the
 * date is NaN, so a job that reads either does not give the direct calls' rows.
 */
function pastRequest(sets: ElementSet[], windowDays: number | null, more: Partial<UncertaintyRequest> = {}): UncertaintyRequest {
  return {
    kind: 'uncertainty', el: { ...STATION[0], ecco: 1.2 }, jd: NaN, table: null, hours: 6, degree: 0, sun: false, moon: false,
    drag: false, radiation: false, ratio: 0.02, first: { sets, windowDays }, ...more,
  };
}
/** The first request of W1: the station's newest set, 0.3 d after its epoch. */
const first1 = (more: Partial<UncertaintyRequest> = {}): UncertaintyRequest =>
  typedRequest(STATION.at(-1) as ElementSet, epochOf(STATION.at(-1) as ElementSet) + 0.3, more);

interface Direct { rows: CarriedRow[]; interval: number; quality: 'data' | 'held' | 'none'; period: number; fractions: number[] }

/** Steps 4 to 6 of "What it does": the flight, the rows, the period and the quality, by the calls the text names. */
function flown(state: State, epoch: Jd2, first: number[], p: UncertaintyRequest): Direct {
  let held = false;
  const orientation = (utc: Jd2) => {
    const eop = eopAt(p.table, utc);
    if (eop.quality === 'held') held = true;
    return eop;
  };
  const start = temeToGcrfState(state, epoch, orientation);
  const interval = intervalOf(p.hours);
  const times: number[] = [];
  for (let i = 0; i * interval <= p.hours * 3600; i++) times.push(i * interval);
  const fractions: number[] = [];
  const run = transitionMatrices(start.r, start.v, epoch, {
    times,
    forces: {
      field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 }, sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance: p.hours <= 24 ? 1e-11 : 1e-9,
    recordShadow: false,
    eop: orientation,
  }, { onProgress: (fraction: number) => { fractions.push(fraction); } });
  if (run === null || run.states.length !== times.length) throw new Error('the direct flight is not whole');
  const tai = utcToTai(epoch);
  const rows = times.map((t, i): CarriedRow => {
    const carried = carryCovariance(first, run.matrices[i], run.states[i], start);
    const curve = curveOf(carried.covariance, run.states[i], GM);
    return {
      t, utc: i === 0 ? isoOf(epoch, 3) : isoOf(utcAfter(tai, t), 3),
      linear: carried.sigmas.slice(0, 3), rates: carried.sigmas.slice(3, 6),
      curved: curve.sigmas, inward: curve.inward, size: curve.size,
    };
  });
  const R = Math.hypot(start.r.x, start.r.y, start.r.z), V = Math.hypot(start.v.x, start.v.y, start.v.z);
  const a = 1 / (2 / R - V * V / GM);
  const period = 2 * Math.PI * Math.sqrt(a ** 3 / GM);
  return { rows, interval, quality: p.table === null ? 'none' : held ? 'held' : 'data', period, fractions };
}

/** Steps 2 and 4 to 6 for typed figures. */
function directTyped(p: UncertaintyRequest): Direct {
  const typed = p.first as Typed;
  const sat = satrecFrom(p.el);
  const r: number[] = [], v: number[] = [];
  const error = sgp4(sat, minutesSinceEpoch(sat, p.jd), r, v);
  if (error) throw new Error(`SGP4 error ${error} in the direct calls`);
  const state: State = { r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } };
  const field = { gm: GM, radius: EGM2008_20.radius, j2: p.degree > 0 ? -Math.sqrt(5) * EGM2008_20.c[3] : 0 };
  return flown(state, jd2(p.jd), typedFirst(typed.sigmas, typed.growth, state, field), p);
}

/** Step 3's `history`, from `historyOf`'s own figures. */
function usedOf(sets: ElementSet[], windowDays: number | null): { h: ReturnType<typeof historyOf>; history: HistoryUsed } {
  const h = historyOf(sets, windowDays === null ? {} : { windowDays });
  const left: Record<LeftOut, number> = { object: 0, epoch: 0, window: 0, sgp4: 0 };
  for (const l of h.left) left[l.why] += 1;
  return {
    h,
    history: {
      used: h.used.length, left, days: h.used.length ? h.ages[0] : 0,
      sigmas: h.scatter.sigmas.slice(0, 3), mean: h.scatter.mean.slice(0, 3), size: h.scatter.size,
    },
  };
}
/** Steps 3 to 6 for a history of three used sets or more. */
function directPast(p: UncertaintyRequest): Direct & { history: HistoryUsed } {
  const past = p.first as Past;
  const { h, history } = usedOf(past.sets, past.windowDays);
  if (h.state === null) throw new Error('the direct history has no newest state');
  const newest = past.sets[h.newest];
  return { ...flown(h.state, { a: newest.jdEpoch, b: newest.jdEpochFrac }, h.scatter.covariance, p), history };
}

function sameNumbers(got: readonly number[], want: readonly number[], what: string): void {
  expect(Array.isArray(got), what).toBe(true);
  expect(got.length, what).toBe(want.length);
  for (let i = 0; i < want.length; i++) {
    if (!Object.is(got[i], want[i])) throw new Error(`${what}[${i}]: ${got[i]} is not ${want[i]}`);
  }
}
/** Every number and string of every row, `Object.is` for each number. */
function sameRows(got: readonly CarriedRow[], want: readonly CarriedRow[], what: string): void {
  expect(got.length, what).toBe(want.length);
  for (let i = 0; i < want.length; i++) {
    const g = got[i], w = want[i], at = `${what}, row ${i}`;
    sameNumbers([g.t, g.inward, g.size], [w.t, w.inward, w.size], `${at}, t, inward and size`);
    expect(g.utc, at).toBe(w.utc);
    sameNumbers(g.linear, w.linear, `${at}, linear`);
    sameNumbers(g.rates, w.rates, `${at}, rates`);
    sameNumbers(g.curved, w.curved, `${at}, curved`);
  }
}
function sameHistory(got: HistoryUsed | null, want: HistoryUsed, what: string): void {
  expect(got, what).not.toBeNull();
  const g = got as HistoryUsed;
  sameNumbers([g.used, g.days, g.size], [want.used, want.days, want.size], `${what}, used, days and size`);
  sameNumbers(g.sigmas, want.sigmas, `${what}, sigmas`);
  sameNumbers(g.mean, want.mean, `${what}, mean`);
  expect(Object.keys(g.left).sort(), what).toEqual([...REASONS].sort());
  for (const why of REASONS) expect(g.left[why], `${what}, left.${why}`).toBe(want.left[why]);
}
/** What a call throws, or null. */
function thrownBy(f: () => unknown): unknown {
  try { f(); } catch (e) { return e === null ? new Error('null was thrown') : e; }
  return null;
}
const never = (): void => { throw new Error('progress was called'); };
const quiet = (): void => {};

describe('OE-7 Task 4: the uncertainty carried along an arc, as a job (rows W1 to W8)', () => {
  it('the data: the spans, the spacing of the rows and the fixtures the rows stand on', () => {
    expect([...HOURS]).toEqual([6, 24, 72, 168]);
    expect(HOURS.map((h) => intervalOf(h))).toEqual([300, 600, 1800, 3600]);
    expect(HISTORIES.map((h) => h.name)).toEqual(['station', 'sun-synchronous', 'navigation']);
    for (const h of HISTORIES) expect(h.lines.length).toBe(15);
    expect(molniya().satnum).toBe(8195);
  });

  describe('W1: typed figures, every number of every row against the same calls made directly', () => {
    const objects: [string, () => ElementSet][] = [
      ['station', () => newestOf('station')], ['sun-synchronous', () => newestOf('sun-synchronous')],
      ['navigation', () => newestOf('navigation')], ['MOLNIYA 2-14', molniya],
    ];
    for (const [name, set] of objects) {
      for (const [kind, more] of [['the central field alone', { degree: 0 }], ['20 x 20 with the Sun, the Moon, drag and radiation', EVERYTHING]] as const) {
        it(`${name}, 0.3 d after its epoch, 6 hours, ${kind}`, () => {
          const el = set();
          const p = typedRequest(el, epochOf(el) + 0.3, more);
          const fractions: number[] = [];
          const got = carryUncertainty(p, (f) => { fractions.push(f); });
          const want = directTyped(p);
          expect(want.rows.length).toBe(73);
          sameRows(got.rows, want.rows, name);
          expect(Object.is(got.interval, 300)).toBe(true);
          expect(got.quality).toBe('none');
          expect(got.history).toBeNull();
          expect(Math.abs(got.period / want.period - 1)).toBeLessThanOrEqual(1e-12);
          // "onProgress hands each fraction to progress"
          sameNumbers(fractions, want.fractions, `${name}, the fractions handed to progress`);
          expect(fractions.length).toBeGreaterThan(0);
          // the first row is the typed figures at the start, whatever the forces
          expect(Math.abs(got.rows[0].linear[0] / 107 - 1)).toBeLessThan(1e-9);
          expect(Math.abs(got.rows[0].linear[1] / 308 - 1)).toBeLessThan(1e-9);
          expect(Math.abs(got.rows[0].linear[2] / 169 - 1)).toBeLessThan(1e-9);
          expect(got.rows[0].utc).toBe(isoOf(jd2(p.jd), 3));
          expect(got.rows[72].t).toBe(21600);
        }, LONG);
      }
    }

    for (const [hours, count, interval] of [[24, 145, 600], [72, 145, 1800], [168, 169, 3600]] as const) {
      it(`from the text: ${hours} hours in the central field, rows ${interval} s apart, as the direct calls with the tolerance of that span`, () => {
        const p = first1({ hours });
        const got = carryUncertainty(p, quiet);
        const want = directTyped(p);
        expect(want.rows.length).toBe(count);
        sameRows(got.rows, want.rows, `${hours} hours`);
        expect(Object.is(got.interval, interval)).toBe(true);
        expect(got.rows.at(-1)?.t).toBe(hours * 3600);
      }, LONG);
    }

    it('from the text: each of the four switches is the force it names: one on at a time, degree 2, as the direct calls', () => {
      const ends: number[][] = [];
      for (const more of [{ sun: true }, { moon: true }, { drag: true }, { radiation: true }]) {
        const p = first1({ degree: 2, ...more });
        const got = carryUncertainty(p, quiet);
        sameRows(got.rows, directTyped(p).rows, JSON.stringify(more));
        ends.push([...got.rows[72].linear, ...got.rows[72].rates]);
      }
      // the four flights differ, so no two switches can stand for each other
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
        expect(ends[i].some((x, k) => !Object.is(x, ends[j][k])), `switches ${i} and ${j}`).toBe(true);
      }
    }, LONG);

    it('from the text: utc is the start for the first row and the start through TAI plus t for the others: a start where a Julian date plus t / 86,400 gives another millisecond', () => {
      const el = STATION.at(-1) as ElementSet;
      const times = Array.from({ length: 73 }, (_, i) => i * 300);
      const ulp = 2 ** -31;   // of a Julian date of these years, 40 microseconds
      let jd = NaN, parted = 0;
      for (let k = 0; k < 200 && !(parted >= 10); k++) {
        const at = epochOf(el) + 0.3 + k * ulp;
        const epoch = jd2(at), tai = utcToTai(epoch);
        const n = times.filter((t) => t > 0 && isoOf(utcAfter(tai, t), 3) !== isoOf(jd2(at + t / 86400), 3)).length;
        if (n > parted) { parted = n; jd = at; }
      }
      expect(parted).toBeGreaterThanOrEqual(10);
      const p = typedRequest(el, jd);
      const got = carryUncertainty(p, quiet);
      const want = directTyped(p);
      for (let i = 0; i < 73; i++) expect(got.rows[i].utc, `row ${i}`).toBe(want.rows[i].utc);
      expect(got.rows[0].utc).toBe(isoOf(jd2(jd), 3));
      sameRows(got.rows, want.rows, 'rows');
    });

    it('from the text: j2 is in the first covariance when the degree is above 0 and not when it is 0', () => {
      const el = newestOf('sun-synchronous');
      const jd = epochOf(el) + 0.3;
      const central = carryUncertainty(typedRequest(el, jd, { degree: 0 }), quiet).rows[0];
      const oblate = carryUncertainty(typedRequest(el, jd, { degree: 2 }), quiet).rows[0];
      const want0 = directTyped(typedRequest(el, jd, { degree: 0 })).rows[0];
      const want2 = directTyped(typedRequest(el, jd, { degree: 2 })).rows[0];
      sameNumbers(central.rates, want0.rates, 'degree 0, the rates at the start');
      sameNumbers(oblate.rates, want2.rates, 'degree 2, the rates at the start');
      // the two differ, so the row above cannot be met by one of them for both
      expect(central.rates.some((x, i) => !Object.is(x, oblate.rates[i]))).toBe(true);
      sameNumbers(central.linear, oblate.linear, 'the position sigmas at the start are the typed ones either way');
    });
  });

  describe('W2: a history, every number against the direct calls with historyOf\'s state, epoch and covariance', () => {
    for (const [windowDays, used, window] of [[null, 14, 0], [7, 8, 6]] as const) {
      it(`the station's fifteen sets, ${windowDays === null ? 'every set' : 'a window of 7 days'}, 6 hours, degree 2: ${used} used`, () => {
        const p = pastRequest(STATION, windowDays, { degree: 2 });
        const fractions: number[] = [];
        const got = carryUncertainty(p, (f) => { fractions.push(f); });
        const want = directPast(p);
        expect(want.history.used).toBe(used);
        expect(want.history.left).toEqual({ object: 0, epoch: 0, window, sgp4: 0 });
        sameHistory(got.history, want.history, 'history');
        // "the age of the oldest set used": ages[0] is the largest of the ages here
        const { h } = usedOf(STATION, windowDays);
        expect((got.history as HistoryUsed).days).toBe(Math.max(...h.ages));
        expect(want.rows.length).toBe(73);
        sameRows(got.rows, want.rows, 'rows');
        expect(Object.is(got.interval, 300)).toBe(true);
        expect(got.quality).toBe('none');
        expect(Math.abs(got.period / want.period - 1)).toBeLessThanOrEqual(1e-12);
        sameNumbers(fractions, want.fractions, 'the fractions handed to progress');
        // the arc starts at the newest set's epoch
        const newest = STATION.at(-1) as ElementSet;
        expect(got.rows[0].utc).toBe(isoOf({ a: newest.jdEpoch, b: newest.jdEpochFrac }, 3));
        // the first row is the scatter's own sigmas (carried by the identity)
        for (let k = 0; k < 3; k++) expect(Math.abs(got.rows[0].linear[k] / want.history.sigmas[k] - 1)).toBeLessThan(1e-9);
      }, LONG);
    }
  });

  describe('W2, from the text: which set is the newest and which sets are used are historyOf\'s to say', () => {
    it('the station\'s sets newest first: the arc starts at the newest set\'s epoch, as the direct calls', () => {
      const sets = [...STATION].reverse();
      const p = pastRequest(sets, null, { degree: 2 });
      const got = carryUncertainty(p, quiet);
      const want = directPast(p);
      expect(usedOf(sets, null).h.newest).toBe(0);
      expect(want.history.used).toBe(14);
      sameHistory(got.history, want.history, 'history');
      sameRows(got.rows, want.rows, 'rows');
      const newest = STATION.at(-1) as ElementSet;
      expect(got.rows[0].utc).toBe(isoOf({ a: newest.jdEpoch, b: newest.jdEpochFrac }, 3));
    }, LONG);

    it('a null window is every set: sets older than 30 days are used with it, and left out by a window of 30 days', () => {
      // the fixture's fourteen earlier sets are a day apart; the oldest four are read here as 30 days older than they are
      const sets = STATION.map((s, i) => (i < 4 ? { ...s, jdEpoch: s.jdEpoch - 30 } : s));
      const every = usedOf(sets, null).history, month = usedOf(sets, 30).history;
      expect([every.used, every.left.window]).toEqual([14, 0]);
      expect([month.used, month.left.window]).toEqual([10, 4]);
      for (const windowDays of [null, 30]) {
        let got: Reply | null = null;
        // sets that old are far from the newest: whether such a scatter can be flown is not this case's question
        try { got = carryUncertainty(pastRequest(sets, windowDays), quiet); } catch (e) { expect((e as Error).message).toBe('Invalid covariance'); }
        if (got) sameHistory(got.history, windowDays === null ? every : month, `window ${windowDays}`);
        else expect(windowDays).toBeNull();
      }
      // the window of 30 days leaves ten sets a day apart: that one is flown
      const p = pastRequest(sets, 30);
      sameRows(carryUncertainty(p, quiet).rows, directPast(p).rows, 'rows');
    }, LONG);
  });

  describe('W3: a history too short flies nothing', () => {
    const newest = STATION.at(-1) as ElementSet;
    /** The newest set with the `n` sets just before it, oldest first. */
    const lastOf = (n: number): ElementSet[] => STATION.slice(STATION.length - 1 - n);

    for (const n of [0, 1, 2]) {
      it(`the newest set with ${n} of its earlier sets: no rows, and progress is never called`, () => {
        const sets = lastOf(n);
        expect(sets.length).toBe(n + 1);
        expect(sets.at(-1)).toEqual(newest);
        const got = carryUncertainty(pastRequest(sets, null), never);
        expect(got.rows).toEqual([]);
        expect(Object.is(got.interval, 300)).toBe(true);
        expect(got.quality).toBe('none');
        expect(Object.is(got.period, 0)).toBe(true);
        const { history } = usedOf(sets, null);
        expect(history.used).toBe(n);
        sameHistory(got.history, history, 'history');
        const g = got.history as HistoryUsed;
        expect(g.left).toEqual({ object: 0, epoch: 0, window: 0, sgp4: 0 });
        if (n === 0) {
          expect([...g.sigmas, ...g.mean, g.size].every(Number.isNaN)).toBe(true);
          expect(Object.is(g.days, 0)).toBe(true);
        }
        if (n === 1) {
          expect(g.sigmas.every(Number.isNaN)).toBe(true);
          expect([...g.mean, g.size].every(Number.isFinite)).toBe(true);
        }
        if (n === 2) expect([...g.sigmas, ...g.mean, g.size].every(Number.isFinite)).toBe(true);
        if (n > 0) expect(g.days).toBeGreaterThan(0);
      });
    }

    it('no sets at all: no rows, history.used 0 and NaN figures', () => {
      const got = carryUncertainty(pastRequest([], null), never);
      expect(got.rows).toEqual([]);
      expect(Object.is(got.interval, 300)).toBe(true);
      expect(got.quality).toBe('none');
      expect(Object.is(got.period, 0)).toBe(true);
      const g = got.history as HistoryUsed;
      expect(g).not.toBeNull();
      expect(g.used).toBe(0);
      expect(Object.is(g.days, 0)).toBe(true);
      expect(g.left).toEqual({ object: 0, epoch: 0, window: 0, sgp4: 0 });
      expect(g.sigmas.length).toBe(3);
      expect(g.mean.length).toBe(3);
      expect([...g.sigmas, ...g.mean, g.size].every(Number.isNaN)).toBe(true);
    });

    it('the short reply keeps the span\'s interval: 24, 72 and 168 hours', () => {
      for (const hours of [24, 72, 168]) {
        const got = carryUncertainty(pastRequest(lastOf(2), null, { hours }), never);
        expect(got.rows).toEqual([]);
        expect(got.interval).toBe(intervalOf(hours));
        expect(got.quality).toBe('none');
      }
    });

    it('with three of its earlier sets: 73 rows, as the direct calls give them', () => {
      const p = pastRequest(lastOf(3), null);
      const got = carryUncertainty(p, quiet);
      const want = directPast(p);
      expect(got.rows.length).toBe(73);
      sameRows(got.rows, want.rows, 'rows');
      expect((got.history as HistoryUsed).used).toBe(3);
      sameHistory(got.history, want.history, 'history');
      expect(got.period).toBeGreaterThan(0);
      expect(got.quality).toBe('none');
    });

    it('from the text: a window that leaves two sets is as short as two sets; with a table the short reply is still \'none\'', () => {
      // the fixture's ages: one set a day; a window of 7 days on the newest five leaves four, so take the oldest out by hand
      const five = lastOf(4);
      const far = five.map((s, i) => (i < 2 ? { ...s, jdEpoch: s.jdEpoch - 40 } : s));
      const { history } = usedOf(far, 30);
      expect(history.used).toBe(2);
      expect(history.left.window).toBe(2);
      const table: EopTable = { from: '2026-09-26', dut1: [0.08, 0.07], xp: [0.2, 0.25], yp: [0.3, 0.32] };
      const got = carryUncertainty(pastRequest(far, 30, { table }), never);
      expect(got.rows).toEqual([]);
      expect(got.quality).toBe('none');
      expect(Object.is(got.period, 0)).toBe(true);
      sameHistory(got.history, history, 'history');
    });
  });

  describe('W4: what the job refuses, each bad request after a good one', () => {
    const good = (): UncertaintyRequest => first1();
    const typed = (sigmas: number[], growth: number): UncertaintyRequest => first1({ first: { sigmas, growth } });
    const settings: [string, () => UncertaintyRequest][] = [
      ['hours 12', () => first1({ hours: 12 })],
      ['degree 3', () => first1({ degree: 3 })],
      ['ratio 0.03', () => first1({ ratio: 0.03 })],
      ['sigmas of length 2', () => typed([107, 308], 1500)],
      ['sigmas of length 4', () => typed([107, 308, 169, 169], 1500)],
      ['jd NaN', () => first1({ jd: NaN })],
    ];
    for (const bad of [0, -1, NaN, Infinity]) {
      for (let k = 0; k < 3; k++) {
        settings.push([`sigma ${k} of ${bad}`, () => typed([107, 308, 169].map((x, i) => (i === k ? bad : x)), 1500)]);
      }
      settings.push([`a growth of ${bad}`, () => typed([107, 308, 169], bad)]);
      settings.push([`windowDays ${bad === -1 ? 8 : bad} with the station's sets`, () => pastRequest(STATION, bad === -1 ? 8 : bad)]);
    }

    it(`'Invalid settings' for each of ${settings.length} bad requests; the good one after each gives the same rows`, () => {
      const before = carryUncertainty(good(), quiet);
      expect(before.rows.length).toBe(73);
      for (const [name, make] of settings) {
        const e = thrownBy(() => carryUncertainty(make(), never));
        expect(e, name).toBeInstanceOf(Error);
        expect((e as Error).message, name).toBe('Invalid settings');
        const after = carryUncertainty(good(), quiet);
        sameRows(after.rows, before.rows, `the good request after ${name}`);
        expect(Object.is(after.period, before.period), name).toBe(true);
      }
    }, LONG);

    it('\'SGP4\' for an element set with ecco 1.2, an Error of any message for inclo NaN; the good one after each as before', () => {
      const before = carryUncertainty(good(), quiet);
      const el = STATION.at(-1) as ElementSet;
      const jd = epochOf(el) + 0.3;
      const refused = thrownBy(() => carryUncertainty(typedRequest({ ...el, ecco: 1.2 }, jd), never));
      expect(refused).toBeInstanceOf(Error);
      expect((refused as Error).message).toBe('SGP4');
      sameRows(carryUncertainty(good(), quiet).rows, before.rows, 'the good request after ecco 1.2');
      const lost = thrownBy(() => carryUncertainty(typedRequest({ ...el, inclo: NaN }, jd), quiet));
      expect(lost).toBeInstanceOf(Error);
      sameRows(carryUncertainty(good(), quiet).rows, before.rows, 'the good request after inclo NaN');
    }, LONG);

    it('from the text: \'Invalid covariance\' when a carried figure is not finite: sigmas whose squares overflow', () => {
      const before = carryUncertainty(good(), quiet);
      for (const sigmas of [[1e200, 308, 169], [107, 1e200, 169], [107, 308, 1e200]]) {
        const e = thrownBy(() => carryUncertainty(typed(sigmas, 1500), quiet));
        expect(e, sigmas.join(' ')).toBeInstanceOf(Error);
        expect((e as Error).message, sigmas.join(' ')).toBe('Invalid covariance');
      }
      const grown = thrownBy(() => carryUncertainty(typed([107, 308, 169], 1e300), quiet));
      expect(grown).toBeInstanceOf(Error);
      expect((grown as Error).message).toBe('Invalid covariance');
      sameRows(carryUncertainty(good(), quiet).rows, before.rows, 'the good request after them');
    }, LONG);

    it('from the text: a history is refused by its settings too, and jd is not read for one', () => {
      for (const more of [{ hours: 12 }, { degree: 3 }, { ratio: 0.03 }]) {
        const e = thrownBy(() => carryUncertainty(pastRequest(STATION, null, more), never));
        expect(e).toBeInstanceOf(Error);
        expect((e as Error).message).toBe('Invalid settings');
      }
      // pastRequest's jd is NaN: "for typed figures, jd not finite" is the refusal, so a history is taken
      for (const windowDays of [7, 14, 30]) {
        expect(carryUncertainty(pastRequest(STATION.slice(-3), windowDays), never).rows).toEqual([]);
      }
    });
  });

  describe('from the text: the flight\'s options and a run that is not whole, with transitionMatrices of the module the text names wrapped', () => {
    type Flown = typeof import('../src/astro/tools/transition');
    type Seen = Parameters<Flown['transitionMatrices']>;
    afterEach(() => { vi.doUnmock('../src/astro/tools/transition'); vi.resetModules(); });

    /** The job, loaded afresh over a `transitionMatrices` that records what it is asked and can spoil what it gives. */
    async function wrapped(spoil: (run: ReturnType<Flown['transitionMatrices']>) => ReturnType<Flown['transitionMatrices']>) {
      const seen: Seen[] = [];
      vi.resetModules();
      vi.doMock('../src/astro/tools/transition', async (importOriginal) => {
        const real = await importOriginal<Flown>();
        return { ...real, transitionMatrices: (...args: Seen) => { seen.push(args); return spoil(real.transitionMatrices(...args)); } };
      });
      const job = await import('../src/orbit/oe-uncertainty');
      return { seen, carry: job.carryUncertainty };
    }

    it('the options are the text\'s, for 6 hours with every force and for 72 hours in the central field', async () => {
      const { seen, carry } = await wrapped((run) => run);
      const el = STATION.at(-1) as ElementSet;
      const full = typedRequest(el, epochOf(el) + 0.3, { ...EVERYTHING, ratio: 0.05 });
      const got = carry(full, quiet);
      expect(seen.length).toBe(1);
      const [r0, v0, epoch, o, t] = seen[0];
      expect(o.times).toEqual(Array.from({ length: 73 }, (_, i) => i * 300));
      expect(o.forces).toEqual({ field: { degree: 20, order: 20 }, sun: true, moon: true, radiation: true, drag: { model: 'msis', activity: ECSS_LEVELS.moderate } });
      expect(o.body).toEqual({ mass: 1, dragArea: 0.05, srpArea: 0.05, cd: 2.2, cr: 1.3 });
      expect(o.tolerance).toBe(1e-11);
      expect(o.recordShadow).toBe(false);
      expect(typeof o.eop).toBe('function');
      expect(o.eop(jd2(full.jd))).toEqual(eopAt(null, jd2(full.jd)));
      expect(epoch).toEqual(jd2(full.jd));
      expect(typeof t?.onProgress).toBe('function');
      // the start is the GCRF state, and the rows are those of the job loaded plainly
      const R = Math.hypot(r0.x, r0.y, r0.z), V = Math.hypot(v0.x, v0.y, v0.z);
      expect(Math.abs(2 * Math.PI * Math.sqrt((1 / (2 / R - V * V / GM)) ** 3 / GM) / got.period - 1)).toBeLessThanOrEqual(1e-12);
      sameRows(got.rows, carryUncertainty(full, quiet).rows, 'rows');

      carry(first1({ hours: 72, degree: 4, drag: true }), quiet);
      const far = seen[1][3];
      expect(far.times).toEqual(Array.from({ length: 145 }, (_, i) => i * 1800));
      expect(far.forces).toEqual({ field: { degree: 4, order: 0 }, sun: false, moon: false, radiation: false, drag: { model: 'msis', activity: ECSS_LEVELS.moderate } });
      expect(far.tolerance).toBe(1e-9);
      expect(far.recordShadow).toBe(false);
      carry(first1({ hours: 24, degree: 2 }), quiet);
      expect(seen[2][3].forces).toEqual({ field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null });
      expect(seen[2][3].tolerance).toBe(1e-11);
      expect(seen[2][3].times.length).toBe(145);
    }, LONG);

    it('a run that returns null, or other than one state for each time, throws \'Incomplete propagation\'', async () => {
      const spoils: [string, (run: ReturnType<Flown['transitionMatrices']>) => ReturnType<Flown['transitionMatrices']>][] = [
        ['null', () => null],
        ['one state short', (run) => (run === null ? run : { ...run, states: run.states.slice(0, -1) })],
        ['one state too many', (run) => (run === null ? run : { ...run, states: [...run.states, run.states[0]] })],
        ['no states', (run) => (run === null ? run : { ...run, states: [] })],
      ];
      for (const [name, spoil] of spoils) {
        const { seen, carry } = await wrapped(spoil);
        const e = thrownBy(() => carry(first1(), quiet));
        expect(seen.length, name).toBe(1);
        expect(e, name).toBeInstanceOf(Error);
        expect((e as Error).message, name).toBe('Incomplete propagation');
        vi.doUnmock('../src/astro/tools/transition');
      }
    }, LONG);

    it('a matrix with a number that is not finite throws \'Invalid covariance\'', async () => {
      for (const bad of [NaN, Infinity]) {
        const { carry } = await wrapped((run) => (run === null ? run : { ...run, matrices: run.matrices.map((m, i) => (i === 40 ? m.map((x, k) => (k === 7 ? bad : x)) : m)) }));
        const e = thrownBy(() => carry(first1(), quiet));
        expect(e, String(bad)).toBeInstanceOf(Error);
        expect((e as Error).message, String(bad)).toBe('Invalid covariance');
        vi.doUnmock('../src/astro/tools/transition');
      }
    }, LONG);
  });

  describe('W5: J2 in the first covariance when the arc is flown with it, and not otherwise', () => {
    for (const degree of [2, 0]) {
      it(`the sun-synchronous set at its epoch, (107, 308, 169, 1), a day, degree ${degree}: the along-track sigma stays within 1 % of 308 m`, () => {
        const el = newestOf('sun-synchronous');
        const p = typedRequest(el, epochOf(el), { hours: 24, degree, ratio: 0.01, first: { sigmas: [107, 308, 169], growth: 1 } });
        const got = carryUncertainty(p, quiet);
        expect(got.rows.length).toBe(145);
        expect(got.interval).toBe(600);
        let worst = 0;
        for (const row of got.rows) worst = Math.max(worst, Math.abs(row.linear[1] / 308 - 1));
        expect(worst).toBeLessThanOrEqual(0.01);
      }, LONG);
    }
  });

  describe('W6: the growth, with every force', () => {
    it('the same set, (107, 308, 169, 1500), a day, 20 x 20, the Sun, the Moon, drag and radiation', () => {
      const el = newestOf('sun-synchronous');
      const p = typedRequest(el, epochOf(el), { hours: 24, ...EVERYTHING, ratio: 0.01 });
      const fractions: number[] = [];
      const got = carryUncertainty(p, (f) => { fractions.push(f); });
      expect(got.rows.length).toBe(145);
      const last = got.rows[144];
      expect(last.t).toBe(86400);
      expect(Math.abs(last.linear[1] / Math.sqrt(308 ** 2 + 1500 ** 2) - 1)).toBeLessThanOrEqual(0.02);
      for (const row of got.rows) {
        expect(row.linear[0]).toBeGreaterThanOrEqual(0.98 * 107);
        expect(row.linear[0]).toBeLessThanOrEqual(1.04 * 107);
      }
      expect(fractions.length).toBeGreaterThan(0);
      for (let i = 0; i < fractions.length; i++) {
        expect(fractions[i]).toBeGreaterThan(0);
        expect(fractions[i]).toBeLessThanOrEqual(1);
        if (i > 0) expect(fractions[i]).toBeGreaterThanOrEqual(fractions[i - 1]);
      }
      expect(fractions.at(-1)).toBe(1);
    }, LONG);
  });

  describe('W7: the reply\'s check, with a stub in place of the worker', () => {
    class WorkerStub extends EventTarget {
      static active: WorkerStub;
      constructor() { super(); WorkerStub.active = this; }
      postMessage = vi.fn();
      terminate = vi.fn();
      onmessage!: ((event: { data: unknown }) => void) | null;
    }
    afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

    function start(request: UncertaintyRequest) {
      vi.stubGlobal('Worker', WorkerStub);
      const ctrl = new AbortController();
      const fractions: number[] = [];
      const promise = runOrbitTool(request, ctrl.signal, (f) => { fractions.push(f); });
      return { ctrl, promise, worker: WorkerStub.active, fractions };
    }
    async function delivered(request: UncertaintyRequest, reply: Reply, what: string): Promise<void> {
      const { ctrl, worker, promise } = start(request);
      expect(worker.postMessage, what).toHaveBeenCalledWith(request);
      (worker.onmessage as (event: { data: unknown }) => void)({ data: reply });
      await expect(promise, what).resolves.toBe(reply);
      ctrl.abort();
      expect(worker.terminate, what).toHaveBeenCalledOnce();
      expect(worker.onmessage, what).toBeNull();
    }
    async function failed(request: UncertaintyRequest, reply: unknown, what: string): Promise<void> {
      const { worker, promise } = start(request);
      (worker.onmessage as (event: { data: unknown }) => void)({ data: reply });
      await expect(promise, what).rejects.toThrow('Orbit worker failed');
      expect(worker.terminate, what).toHaveBeenCalledOnce();
    }
    /** A copy of a reply with one change. */
    function changed(reply: Reply, change: (r: Reply) => void): Reply {
      const copy = structuredClone(reply);
      change(copy);
      return copy;
    }

    const request1 = first1();
    const request2 = pastRequest(STATION, null, { degree: 2 });
    const short = (n: number): UncertaintyRequest => pastRequest(STATION.slice(STATION.length - 1 - n), null);
    let reply1: Reply | undefined, reply2: Reply | undefined;
    const one = (): Reply => (reply1 ??= carryUncertainty(request1, quiet));
    const two = (): Reply => (reply2 ??= carryUncertainty(request2, quiet));

    it('the five good replies are delivered and the worker is ended once each', async () => {
      expect(one().rows.length).toBe(73);
      expect(one().history).toBeNull();
      await delivered(request1, one(), 'W1\'s first reply');
      expect(two().rows.length).toBe(73);
      expect((two().history as HistoryUsed).used).toBe(14);
      await delivered(request2, two(), 'W2\'s first reply');
      for (const n of [0, 1, 2]) {
        const reply = carryUncertainty(short(n), never);
        expect(reply.rows).toEqual([]);
        expect((reply.history as HistoryUsed).used).toBe(n);
        await delivered(short(n), reply, `W3's short reply with ${n} used`);
      }
    }, LONG);

    it('W1\'s first reply with one thing wrong fails the job and ends the worker once', async () => {
      const bad: [string, (r: Reply) => void][] = [
        ['a linear sigma NaN', (r) => { r.rows[7].linear[1] = NaN; }],
        ['a rate NaN', (r) => { r.rows[0].rates[2] = NaN; }],
        ['a curved sigma NaN', (r) => { r.rows[72].curved[0] = NaN; }],
        ['inward NaN', (r) => { r.rows[30].inward = NaN; }],
        ['size NaN', (r) => { r.rows[30].size = NaN; }],
        ['the last row removed', (r) => { r.rows.pop(); }],
        ['a row removed from the middle', (r) => { r.rows.splice(20, 1); }],
        ['t of a row moved', (r) => { r.rows[5].t += 1; }],
        ['utc not a date', (r) => { r.rows[5].utc = 'not a date'; }],
        ['interval wrong', (r) => { r.interval = 600; }],
        ['quality another word', (r) => { (r as { quality: string }).quality = 'good'; }],
        ['a linear sigma negative', (r) => { r.rows[11].linear[0] = -r.rows[11].linear[0]; }],
        ['a rate negative', (r) => { r.rows[11].rates[1] = -r.rows[11].rates[1]; }],
        ['a curved sigma negative', (r) => { r.rows[11].curved[2] = -r.rows[11].curved[2]; }],
        ['period 0', (r) => { r.period = 0; }],
      ];
      for (const [name, change] of bad) {
        const reply = changed(one(), change);
        expect(reply, name).not.toEqual(one());
        await failed(request1, reply, name);
      }
      // the copy alone is not what fails them
      await delivered(request1, structuredClone(one()), 'an unchanged copy');
    }, LONG);

    it('W2\'s first reply with its history or its rows wrong fails the job and ends the worker once', async () => {
      const bad: [string, (r: Reply) => void][] = [
        ['history.used 1.5', (r) => { (r.history as HistoryUsed).used = 1.5; }],
        ['a number of history.sigmas NaN', (r) => { (r.history as HistoryUsed).sigmas[1] = NaN; }],
        ['a reason missing from left', (r) => { delete (r.history as { left: Partial<Record<LeftOut, number>> }).left.window; }],
        ['its rows removed', (r) => { r.rows = []; }],
      ];
      for (const [name, change] of bad) {
        const reply = changed(two(), change);
        if (name === 'its rows removed') {
          expect((reply.history as HistoryUsed).used).toBe(14);
          expect(reply.period).toBe(two().period);
          expect(reply.quality).toBe(two().quality);
        }
        await failed(request2, reply, name);
      }
      await delivered(request2, structuredClone(two()), 'an unchanged copy');
    }, LONG);

    it('W3\'s short reply with two used: a wrong interval or days NaN fails the job and ends the worker once', async () => {
      const reply = carryUncertainty(short(2), never);
      await failed(short(2), changed(reply, (r) => { r.interval = 600; }), 'interval wrong');
      await failed(short(2), changed(reply, (r) => { (r.history as HistoryUsed).days = NaN; }), 'history.days NaN');
      await delivered(short(2), structuredClone(reply), 'an unchanged copy');
    });

    it('from the text: a short reply is one by its rows, period and quality, whatever its count: a history of 14 used that could not be flown is delivered', async () => {
      // step 3 gives the short reply also when the newest state is null or the scatter is not finite
      const reply = changed(two(), (r) => { r.rows = []; r.period = 0; r.quality = 'none'; });
      expect((reply.history as HistoryUsed).used).toBe(14);
      await delivered(request2, reply, 'no rows, period 0, quality none, 14 used');
      await delivered(request2, changed(reply, (r) => { (r.history as HistoryUsed).sigmas = [NaN, NaN, NaN]; (r.history as HistoryUsed).size = NaN; }), 'the same with NaN figures');
    }, LONG);

    it('a reply after Stop is ignored', async () => {
      const { ctrl, worker, promise, fractions } = start(request1);
      const queued = worker.onmessage as (event: { data: unknown }) => void;
      ctrl.abort();
      queued({ data: { progress: 0.5 } });
      queued({ data: one() });
      await expect(promise).rejects.toBe(ctrl.signal.reason);
      expect(worker.terminate).toHaveBeenCalledOnce();
      expect(fractions).toEqual([]);
    });

    it('from the text: other replies the check names as not to be taken', async () => {
      const reply3 = carryUncertainty(short(2), never);
      const cases: [string, UncertaintyRequest, unknown][] = [
        ['typed figures with no rows, period 0 and quality none (the short reply needs a history)', request1,
          changed(one(), (r) => { r.rows = []; r.period = 0; r.quality = 'none'; })],
        ['a full reply whose history has two used', request2, changed(two(), (r) => { (r.history as HistoryUsed).used = 2; })],
        ['a full reply whose history has a mean that is NaN', request2, changed(two(), (r) => { (r.history as HistoryUsed).mean[0] = NaN; })],
        ['a full reply whose history has a size that is NaN', request2, changed(two(), (r) => { (r.history as HistoryUsed).size = NaN; })],
        ['a short reply with a period', short(2), changed(reply3, (r) => { r.period = 5500; })],
        ['a short reply with quality data', short(2), changed(reply3, (r) => { r.quality = 'data'; })],
        ['a short reply with a negative days', short(2), changed(reply3, (r) => { (r.history as HistoryUsed).days = -1; })],
        ['a short reply with a negative count in left', short(2), changed(reply3, (r) => { (r.history as HistoryUsed).left.sgp4 = -1; })],
        ['a short reply with two numbers in mean', short(2), changed(reply3, (r) => { (r.history as HistoryUsed).mean.pop(); })],
        ['a short reply with two numbers in sigmas', short(2), changed(reply3, (r) => { (r.history as HistoryUsed).sigmas.pop(); })],
        ['a short reply with a sigma that is no number', short(2), changed(reply3, (r) => { ((r.history as HistoryUsed).sigmas as unknown[])[1] = null; })],
        ['a short reply with a mean that is no number', short(2), changed(reply3, (r) => { ((r.history as HistoryUsed).mean as unknown[])[1] = '0'; })],
        ['a short reply with no size', short(2), changed(reply3, (r) => { delete (r.history as Partial<HistoryUsed>).size; })],
        ['a short reply with a size that is no number', short(2), changed(reply3, (r) => { (r.history as { size: unknown }).size = null; })],
        ['a short reply with no days', short(2), changed(reply3, (r) => { delete (r.history as Partial<HistoryUsed>).days; })],
        ['a history with used -1', short(2), changed(reply3, (r) => { (r.history as HistoryUsed).used = -1; })],
        ['a size negative in a row', request1, changed(one(), (r) => { r.rows[3].size = -r.rows[3].size - 1; })],
        ['a period that is not finite', request1, changed(one(), (r) => { r.period = Infinity; })],
        ['two numbers in a row\'s linear', request1, changed(one(), (r) => { r.rows[3].linear.pop(); })],
        ['a utc that does not parse back to itself', request1, changed(one(), (r) => { r.rows[3].utc = r.rows[3].utc.slice(0, 19); })],
        ['null', request1, null],
        ['a reply of another span: W1\'s rows for a request of 24 hours', first1({ hours: 24 }), one()],
      ];
      for (const [name, request, reply] of cases) await failed(request, reply, name);
    }, LONG);

    it('from the text: the progress messages are taken as the other kinds\' are, and the limit is 180 s', async () => {
      const a = start(request1);
      const send = a.worker.onmessage as (event: { data: unknown }) => void;
      send({ data: { progress: 0.25 } });
      send({ data: { progress: 1 } });
      expect(a.fractions).toEqual([0.25, 1]);
      expect(a.worker.terminate).not.toHaveBeenCalled();
      send({ data: one() });
      await expect(a.promise).resolves.toBe(one());
      await failed(request1, { progress: 2 }, 'a fraction over 1');
      await failed(request1, { progress: NaN }, 'a fraction that is NaN');

      vi.useFakeTimers();
      const b = start(request1);
      const outcome = b.promise.then(() => 'delivered', (e: Error) => e.message);
      await vi.advanceTimersByTimeAsync(179_999);
      expect(b.worker.terminate).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(await outcome).toBe('Orbit worker failed');
      expect(b.worker.terminate).toHaveBeenCalledOnce();
    });
  });

  describe('W8: the quality of a flight with a table', () => {
    /** As tests/oe1.test.ts makes it: two days from 2026-09-26, which hold the station's 16:47 to 22:47 of that day. */
    const covers: EopTable = { from: '2026-09-26', dut1: [0.08, 0.07], xp: [0.2, 0.25], yp: [0.3, 0.32] };
    /** The same figures a day earlier: the table ends at 2026-09-26 00:00, before the span. */
    const ended: EopTable = { from: '2026-09-25', dut1: [0.08, 0.07], xp: [0.2, 0.25], yp: [0.3, 0.32] };

    it('W1\'s first request with a table that covers the span: \'data\', and every row as the direct calls with the same table', () => {
      const p = first1({ table: covers });
      expect(isoOf(jd2(p.jd), 0).slice(0, 13)).toBe('2026-09-26T16');
      const got = carryUncertainty(p, quiet);
      const want = directTyped(p);
      expect(want.quality).toBe('data');
      expect(got.quality).toBe('data');
      sameRows(got.rows, want.rows, 'rows');
      // the table is read: the rows are not those of no table
      const bare = carryUncertainty(first1(), quiet);
      expect(bare.quality).toBe('none');
      expect(got.rows.some((row, i) => row.linear.some((x, k) => !Object.is(x, bare.rows[i].linear[k])))).toBe(true);
    }, LONG);

    it('W1\'s first request with a table that ends before the span: \'held\'', () => {
      const p = first1({ table: ended });
      const got = carryUncertainty(p, quiet);
      expect(got.quality).toBe('held');
      sameRows(got.rows, directTyped(p).rows, 'rows');
    }, LONG);

    it('from the text: \'held\' when any orientation asked for in the flight was held: a table that ends inside the span', () => {
      // the navigation set 0.3 d after its epoch: 2006-06-24 20:53 to 2006-06-25 02:53; the table ends at midnight
      const el = newestOf('navigation');
      const table: EopTable = { from: '2006-06-24', dut1: [0.2, 0.19], xp: [0.1, 0.11], yp: [0.35, 0.36] };
      const p = typedRequest(el, epochOf(el) + 0.3, { ...EVERYTHING, table });
      expect(eopAt(table, jd2(p.jd)).quality).toBe('data');
      const want = directTyped(p);
      expect(want.quality).toBe('held');
      const got = carryUncertainty(p, quiet);
      expect(got.quality).toBe('held');
      sameRows(got.rows, want.rows, 'rows');
    }, LONG);

    it('from the text: \'held\' when the start\'s turn was held: a table that begins inside the span', () => {
      // the same six hours; the table begins at the midnight inside them, so the start is before it and the end is in it
      const el = newestOf('navigation');
      const table: EopTable = { from: '2006-06-25', dut1: [0.2, 0.19, 0.18], xp: [0.1, 0.11, 0.12], yp: [0.35, 0.36, 0.37] };
      const p = typedRequest(el, epochOf(el) + 0.3, { table });
      expect(eopAt(table, jd2(p.jd)).quality).toBe('held');
      expect(eopAt(table, jd2(p.jd + 0.25)).quality).toBe('data');
      const want = directTyped(p);
      expect(want.quality).toBe('held');
      const got = carryUncertainty(p, quiet);
      expect(got.quality).toBe('held');
      sameRows(got.rows, want.rows, 'rows');
    }, LONG);
  });
});

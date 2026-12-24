/**
 * The parts of src/orbit/drag-history.ts (OE-9, the lifetime half; docs/development/plan/S20-3B-OE9.md, §11), by the
 * engine's own author: made histories, each refusal, the order and the doubles of the sets, and the window's ends
 * against the same three runs made here. The acceptance set H1 to H10 is the reference author's, in
 * tests/drag-history.test.ts and tests/heavy/drag-history.test.ts.
 */
import { describe, expect, it } from 'vitest';
import HISTORY from '../src/data/solar-daily.json';
import { jd2 } from '../src/astro/base/time';
import { ECSS_LEVELS, propagate, type Activity } from '../src/astro/propagate';
import { craftOfB, forces } from '../src/orbit/ballistic';
import { dragOfHistory, lifeOfHistory, sumOfHistory, type DragOfHistory, type SunSides } from '../src/orbit/drag-history';
import { tableEop } from '../src/orbit/eop-table';
import { meanStart } from '../src/orbit/mean-state';
import { satrecFrom } from '../src/orbit/sgp4';
import { measuredActivity, type SolarDaily } from '../src/orbit/solar-activity';
import type { ElementSet } from '../src/orbit/tle';
import { MU_EARTH, R_EARTH } from '../src/physics/constants';

const RAD = Math.PI / 180;
const measured = measuredActivity(HISTORY as SolarDaily, null).series;
/** 1995-01-01, 0 h UTC */
const JD = 2449718.5;

/** An element set of the mean size `a`, m, at `jd`: Kozai's mean motion found so that undoing it gives `a` back. */
function setOf(a: number, jd: number, more: Partial<ElementSet> = {}): ElementSet {
  const n = Math.sqrt(MU_EARTH / a ** 3) * 60;
  const el: ElementSet = {
    name: null, satnum: 1, classification: 'U', intldesg: '', epochYear: 1995, epochDays: 1, jdEpoch: jd, jdEpochFrac: 0,
    ndot: 0, nddot: 0, bstar: 0, inclo: 97.4 * RAD, nodeo: 1, ecco: 0.001, argpo: 1, mo: 0, noKozai: n, elnum: 1, revnum: 0, ...more,
  };
  for (let k = 0; k < 5; k++) el.noKozai *= n / satrecFrom(el).no_unkozai;
  return el;
}

/** A set every ten days from the app's own mean-element run with drag B. */
function history(height: number, b: number, days = 360): ElementSet[] {
  const start = meanStart(setOf(R_EARTH + height, JD));
  const { samples } = propagate(start.r, start.v, jd2(JD), {
    method: 'mean', state: 'mean', duration: days * 86400, samples: days, forces: forces(measured), spacecraft: { ...craftOfB(b), cr: 1 }, eop: tableEop,
  });
  return Array.from({ length: days / 10 + 1 }, (_, k) => {
    const s = samples.reduce((p, q) => (Math.abs(q.t - k * 864e3) < Math.abs(p.t - k * 864e3) ? q : p));
    return setOf(s.a, JD + s.t / 86400, { ecco: s.e, inclo: s.i, nodeo: s.raan, argpo: s.argp, elnum: k + 1 });
  });
}
/** The sets with `change(k)` metres added to the size of the k-th. */
const moved = (sets: ElementSet[], change: (k: number) => number): ElementSet[] =>
  sets.map((el, k) => setOf(meanStart(el).a + change(k), el.jdEpoch, el));

const reason = (d: DragOfHistory): string => (d.ok ? `B ${d.b}` : d.reason);
const fitted = (d: DragOfHistory): Extract<DragOfHistory, { ok: true }> => {
  if (!d.ok) throw new Error(`refused: ${d.reason}`);
  return d;
};

const year = history(450e3, 0.02);

describe('the fit', () => {
  it('gives a made history its B back, and tells what it was fitted on', () => {
    const d = fitted(dragOfHistory(year, measured));
    expect(Math.abs(d.b / 0.02 - 1)).toBeLessThan(0.05);
    expect(d.sigma).toBeLessThan(0.02);
    expect([d.used, d.from, d.to]).toEqual([year.length, year[0].jdEpoch, year[year.length - 1].jdEpoch]);
    expect(d.fall).toBeCloseTo(meanStart(year[0]).a - meanStart(year[year.length - 1]).a, 6);
  });

  it('does not move by a bit with the order of the sets or a set given twice', () => {
    const d = dragOfHistory(year, measured);
    expect(dragOfHistory([...year].reverse(), measured)).toEqual(d);
    expect(dragOfHistory([...year.slice(20), year[3], ...year.slice(0, 20), year[30]], measured)).toEqual(d);
  });

  it('keeps of one epoch the larger set number, then the larger mean motion, and nothing older than 365 days', () => {
    const [p, q] = [year[0], year[5]], a = meanStart(q).a;
    const older = setOf(a - 900, q.jdEpoch, { elnum: q.elnum - 1 }), twin = setOf(a - 400, q.jdEpoch, { elnum: q.elnum });
    const early = setOf(a + 5e3, q.jdEpoch - 366);
    for (const sets of [[p, q, older, twin, early], [early, twin, older, q, p]]) {
      const { points, m } = sumOfHistory(sets, measured);
      expect(points.map((x) => x.t)).toEqual([p.jdEpoch, q.jdEpoch]);
      expect(points[1].a).toBeCloseTo(a - 400, 3);
      expect(m[0]).toBe(0);
      expect(m[1]).toBeGreaterThan(0);
    }
    expect(sumOfHistory([], measured)).toEqual({ points: [], m: [] });
  });

  it('of two sets gives their ratio, with the least scatter for its uncertainty', () => {
    const two = [year[0], year[20]], { points, m } = sumOfHistory(two, measured), d = fitted(dragOfHistory(two, measured));
    expect(d.b).toBeCloseTo((points[0].a - points[1].a) / m[1], 12);
    expect(d.sigma).toBeCloseTo(30 / (d.b * Math.SQRT2 * (m[1] / 2)), 12);
  });

  it('is hardly moved by one set in eight wrong by a kilometre', () => {
    const wrong = moved(year, (k) => (k % 8 === 4 ? (k % 16 === 4 ? 1000 : -1000) : 0));
    expect(Math.abs(fitted(dragOfHistory(wrong, measured)).b / fitted(dragOfHistory(year, measured)).b - 1)).toBeLessThan(0.05);
  });
});

describe('the refusals', () => {
  const cases: [string, string, ElementSet[]][] = [
    ['no set', 'few', []],
    ['one set', 'few', [year[0]]],
    ['two sets within a day', 'few', [year[0], setOf(R_EARTH + 449e3, JD + 0.9)]],
    ['a latest set of e 0.1', 'eccentric', [year[0], setOf(R_EARTH + 2000e3, JD + 100, { ecco: 0.1 })]],
    ['an orbit raised by 100 km', 'raised', moved(year, (k) => (k > 18 ? 100e3 : 0))],
    ['an orbit that does not fall', 'noise', year.map((el, k) => setOf(R_EARTH + 450e3 + (k % 2) * 50, el.jdEpoch))],
    ['a geostationary orbit, where there is no air', 'noise', [0, 100].map((d) => setOf(42164e3, JD + d, { inclo: 0.001 }))],
    ['a burn 10 km down at mid-year', 'changed', moved(year, (k) => (k > 18 ? -10e3 : 0))],
    ['a B of 2', 'range', history(700e3, 2)],
  ];
  /** `sets` by day as `every` days apart, on the line between the made ones, with a scatter of 30 m in the size. */
  const dense = (sets: ElementSet[], every: number, change = (_day: number): number => 0, scatter = 30): ElementSet[] => {
    const days = sets[sets.length - 1].jdEpoch - JD;
    return Array.from({ length: Math.floor(days / every) + 1 }, (_, k) => {
      const day = k * every, q = Math.max(1, sets.findIndex((el) => el.jdEpoch - JD >= day)), [p0, q0] = [sets[q - 1], sets[q]];
      const x = (day + JD - p0.jdEpoch) / (q0.jdEpoch - p0.jdEpoch), a = meanStart(p0).a * (1 - x) + meanStart(q0).a * x;
      return setOf(a + scatter * Math.SQRT2 * Math.sin(k * k) + change(day), JD + day, { ...(x < 0.5 ? p0 : q0), jdEpoch: JD + day, elnum: k });
    });
  };
  const slow = history(500e3, 0.01); // 1.8 km in the year: 5 m a day, far less than the scatter

  it('does not take the scatter of a set a day, or three a day, for an engine', () => {
    for (const every of [1, 1 / 3]) expect(Math.abs(fitted(dragOfHistory(dense(slow, every), measured)).b / 0.01 - 1)).toBeLessThan(0.05);
  });

  it('sees a burn of 5 km, up or down, in such a history', () => {
    for (const d of [5e3, -5e3]) expect(dragOfHistory(dense(slow, 1, (day) => (day > 180 ? d : 0)), measured).ok).toBe(false);
  });

  it('takes a few wrong sets of a slow fall for no engine', () => {
    const wrong = moved(slow, (k) => ({ 6: 1000, 15: -1000, 24: 1000 })[k] ?? 0);
    expect(Math.abs(fitted(dragOfHistory(wrong, measured)).b / fitted(dragOfHistory(slow, measured)).b - 1)).toBeLessThan(0.05);
  });

  /** What the year's history lost by `day`, m. */
  const lost = (day: number): number => meanStart(year[0]).a - meanStart(year[Math.min(year.length - 1, Math.round(day / 10))]).a;

  it('sees an engine that makes up most of the fall every thirty days', () => {
    for (const share of [0.6, 0.8, 1]) {
      const kept = dense(year, 1, (day) => share * lost(30 * Math.floor(day / 30)));
      expect(reason(dragOfHistory(kept, measured))).toBe('raised');
    }
  });

  it('hears from the decay rates of the sets an engine that rises too little at a time to be seen', () => {
    // half the fall made up without a step; the rates, taken between burns, still tell the whole of it
    const fall = (k: number): number => (meanStart(year[Math.max(0, k - 1)]).a - meanStart(year[Math.min(year.length - 1, k + 1)]).a)
      / (year[Math.min(year.length - 1, k + 1)].jdEpoch - year[Math.max(0, k - 1)].jdEpoch) / 1440;
    const rated = (sets: ElementSet[], times: number) => sets.map((el, k) => ({ ...el, ndot: 0.75 * (el.noKozai / meanStart(el).a) * fall(k) * times }));
    const half = moved(year, (k) => lost(10 * k) / 2);
    const heard = (times: number, count = year.length): string =>
      reason(dragOfHistory(rated(year, times).map((el, k) => (k < count ? el : { ...el, ndot: 0 })), measured));
    expect(dragOfHistory(half, measured).ok).toBe(true);
    expect(reason(dragOfHistory(rated(half, 1), measured))).toBe('raised');
    // rates that agree with the fall change nothing, and on a slow fall they are not listened to
    expect(dragOfHistory(rated(year, 1), measured)).toEqual(dragOfHistory(year, measured));
    expect(dragOfHistory(slow.map((el) => ({ ...el, ndot: 5e-11 })), measured)).toEqual(dragOfHistory(slow, measured));
    // the edges: e^0.35 = 1.42 times the fall, and more than half of the sets
    expect([heard(1.35), heard(1.5)]).toEqual([expect.stringMatching(/^B /), 'raised']);
    expect([heard(2, year.length * 0.45), heard(2, year.length * 0.6)]).toEqual([expect.stringMatching(/^B /), 'raised']);
  }, 30_000); // 1.1 to 3.8 s on CI

  it('counts the rises between neighbours from a fifth of the fall on, and only where there is one', () => {
    // raised once at mid-year by a share of what the year took: the rise over the fall between the ends and the rise
    const once = (share: number): string => reason(dragOfHistory(moved(year, (k) => (k > 18 ? share * lost(360) : 0)), measured));
    expect(once(0.05)).toMatch(/^B /);
    expect(once(0.3)).toBe('raised');
    // the first set low and no rise after it: the fall between the ends says nothing
    const low = moved(slow, (k) => (k === 0 ? -5e3 : 0));
    expect(Math.abs(fitted(dragOfHistory(low, measured)).b / fitted(dragOfHistory(slow, measured)).b - 1)).toBeLessThan(0.05);
    // of sets close together two wrong neighbours are no rise, nor is what a scatter of 200 m does by chance
    for (const sets of [dense(slow, 1, (day) => (day === 100 || day === 101 ? 1000 : 0)), dense(slow, 1, undefined, 200)]) {
      expect(reason(dragOfHistory(sets, measured))).toMatch(/^B /);
    }
    // no measurable fall and no rise is no engine
    const high = Array.from({ length: 37 }, (_, k) => setOf(R_EARTH + 1400e3 + 5 * k / 36, JD + 10 * k));
    expect(reason(dragOfHistory(high, measured))).toBe('noise');
  });

  it('does not start a life from a latest set that the others do not lead to', () => {
    const last = (sets: ElementSet[], by: number): string => reason(dragOfHistory(moved(sets, (k) => (k === sets.length - 1 ? by : 0)), measured));
    // a slow fall: 1.5 km, and up by so much it is an engine; of one of 35 km a tenth
    expect([last(slow, -1300), last(slow, -1700)]).toEqual([expect.stringMatching(/^B /), 'latest']);
    const fast = history(420e3, 0.03);
    for (const sign of [1, -1]) {
      expect([last(fast, 2.8e3 * sign), last(fast, 4.3e3 * sign)]).toEqual([expect.stringMatching(/^B /), 'latest']);
    }
    // where single sets scatter by 200 m, 1.8 km is no wonder
    expect(reason(dragOfHistory(dense(slow, 1, (day) => (day === 360 ? -1800 : 0), 200), measured))).toMatch(/^B /);
  });

  for (const [what, why, sets] of cases) it(`${what}: ${why}`, () => { expect(reason(dragOfHistory(sets, measured))).toBe(why); });
});

describe('the life', () => {
  const latest = setOf(R_EARTH + 220e3, JD), drag = { b: 0.5 }; // down in hours, in few steps
  const sun: SunSides = { expected: ECSS_LEVELS.moderate, high: ECSS_LEVELS.high, low: ECSS_LEVELS.low };
  const life = (activity: Activity): number => {
    const s = meanStart(latest);
    return propagate(s.r, s.v, jd2(s.jd), {
      method: 'mean', state: 'mean', duration: 400 * 86400, forces: forces(activity), spacecraft: { ...craftOfB(drag.b), cr: 1 }, eop: tableEop,
    }).lifetime! / 86400;
  };
  const T = life(sun.expected), Th = life(sun.high), Tl = life(sun.low);
  const early = T * Math.exp(-Math.sqrt(Math.log(Th / T) ** 2 + 0.24 ** 2)), late = T * Math.exp(Math.sqrt(Math.log(Tl / T) ** 2 + 0.24 ** 2));

  it('is the run with the Sun expected, and a window of the Sun and the drag together', () => {
    expect(early).toBeLessThan(Th);
    expect(late).toBeGreaterThan(Tl);
    const l = lifeOfHistory(latest, drag, sun, 2 * late)!;
    expect(l.expected).toBeCloseTo(T, 6);
    expect(l.early).toBeCloseTo(early, 6);
    expect(l.late).toBeCloseTo(late, 6);
  });

  it('leaves out what lies past the horizon', () => {
    // the late end alone; the expected life, within the run and past it; everything
    expect(lifeOfHistory(latest, drag, sun, (T + Tl) / 2)).toMatchObject({ expected: expect.closeTo(T, 6), early: expect.closeTo(early, 6), late: null });
    expect(lifeOfHistory(latest, drag, sun, 0.9 * T)).toMatchObject({ expected: null, early: expect.closeTo(early, 6), late: null });
    const short = 0.7 * T, end = 1.28 * short; // the run's end stands for T
    expect(end).toBeLessThan(T);
    expect(end).toBeGreaterThan(Th);
    const l = lifeOfHistory(latest, drag, sun, short)!;
    expect(l).toMatchObject({ expected: null, late: null });
    expect(l.early).toBeCloseTo(end * Math.exp(-Math.hypot(Math.log(Th / end), 0.24)), 6);
    expect(lifeOfHistory(latest, drag, sun, 0.5 * early)).toEqual({ expected: null, early: null, late: null });
  });

  it('is at least a minute for an orbit already down', () => {
    const l = lifeOfHistory(setOf(R_EARTH + 100e3, JD), drag, sun, 10)!;
    expect(l.expected).toBe(1 / 1440);
    expect(l.early).toBeCloseTo(Math.exp(-0.24) / 1440, 12);
  });

  it('tells its progress over the three runs, and stops when told to', () => {
    const seen: number[] = [];
    lifeOfHistory(latest, drag, sun, T, (f) => { seen.push(f); });
    expect(seen).toEqual([...seen].sort((p, q) => p - q));
    expect(seen.length).toBeGreaterThan(30);
    expect(seen[seen.length - 1]).toBe(1);
    for (const at of [0, 0.4, 0.99]) {
      let calls = 0;
      expect(lifeOfHistory(latest, drag, sun, T, (f) => { calls++; return f < at; })).toBeNull();
      expect(calls).toBe(seen.findIndex((f) => f >= at) + 1);
    }
  });

  it('gives the drag more of the window when the history is shorter than a year', () => {
    for (const days of [0.25, 1, 2].map((x) => x * 365)) {
      const share = 2 * Math.hypot(0.12, 0.14 * Math.max(0, 1 - days / 365));
      const l = lifeOfHistory(latest, { ...drag, from: JD - days, to: JD }, sun, 3 * late)!;
      expect(l.expected).toBeCloseTo(T, 6);
      expect(l.early).toBeCloseTo(T * Math.exp(-Math.hypot(Math.log(Th / T), share)), 6);
      expect(l.late).toBeCloseTo(T * Math.exp(Math.hypot(Math.log(Tl / T), share)), 6);
    }
    // and is carried further past the horizon, so that such an early end is not lost: 1.43 of it for 36 days
    const l = lifeOfHistory(latest, { ...drag, from: JD - 36.5, to: JD }, sun, T / 1.35)!;
    expect(l).toMatchObject({ expected: null, late: null });
    expect(l.early).toBeCloseTo(T * Math.exp(-Math.hypot(Math.log(Th / T), 2 * Math.hypot(0.12, 0.14 * 0.9))), 6);
  }, 30_000); // 1.0 to 3.6 s on CI

  it('throws on what it cannot carry', () => {
    const bad = (el: ElementSet, b = drag.b) => () => lifeOfHistory(el, { b }, sun, 60);
    for (const ecco of [0.1, NaN]) expect(bad({ ...latest, ecco })).toThrow(RangeError);
    expect(bad(setOf(R_EARTH - 10e3, JD))).toThrow(RangeError);
    for (const b of [0, -1, NaN, Infinity]) expect(bad(latest, b)).toThrow(RangeError);
  });
});

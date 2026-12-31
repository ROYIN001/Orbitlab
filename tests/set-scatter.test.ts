/**
 * How much an object's own element sets scattered (S20 Phase 5, topic 7):
 * the factors and the usual growth held to an independent computation in
 * Python with another port of SGP4 (tests/fixtures/uncertainty/), what a
 * short history and a manoeuvre do, and the dataset's own check.
 */
import { describe, expect, it } from 'vitest';
import file from './fixtures/uncertainty/sets.json';
import expected from './fixtures/uncertainty/expected.json';
import bundled from '../public/data/set-scatter.json';
import { elementsFromRecord } from '../src/orbit/omm';
import { attachScatter, skyObjects } from '../src/orbit/real-sky';
import { HISTORY_DAYS, ownScatter, scatterTable } from '../src/orbit/set-scatter';
import { growthAt, uncertaintyAt } from '../src/orbit/uncertainty';
import { passOdds } from '../src/orbit/pass-odds';
import { runScreeningJob, screenSets } from '../src/orbit/screening-job';
import { FEWEST_FACTORS, validSetScatter } from '../src/provider/set-scatter';
import type { ElementSet } from '../src/orbit/tle';

type Id = keyof typeof expected;
const ids = Object.keys(expected) as Id[];
const histories = new Map<number, ElementSet[]>(Object.entries(file.sets).map(([num, rows]) =>
  [Number(num), rows.map((row) => elementsFromRecord(Object.fromEntries(file.fields.map((f, k) => [f, row[k]])) as unknown as Parameters<typeof elementsFromRecord>[0]))]));
const setsOf = (id: Id | number): ElementSet[] => histories.get(Number(id))!;
const epoch = (e: ElementSet): number => e.jdEpoch + e.jdEpochFrac;

describe('the usual growth of the error, against Python', () => {
  it.each(ids)('%s: constants and a share of the set\'s own drag', (id) => {
    const [o] = skyObjects([setsOf(id).at(-1)!], 'imported');
    for (const [age, want] of Object.entries(expected[id].growth)) {
      const g = growthAt(o, Number(age))!;
      expect(g.radial).toBeCloseTo(want[0], 1);
      expect(g.along / want[1]).toBeCloseTo(1, 4);
      expect(g.cross).toBeCloseTo(want[2], 1);
    }
  });
});

describe('an object\'s own scatter, against Python', () => {
  it.each(ids)('%s', (id) => {
    const f = ownScatter(setsOf(id))!;
    f.forEach((x, k) => expect(x / expected[id].factor[k]).toBeCloseTo(1, 3));
  });

  it('does not depend on the order of the sets, nor on one given twice', () => {
    const sets = setsOf(58016);
    expect(ownScatter([...sets].reverse().concat(sets.slice(0, 5)))).toEqual(ownScatter(sets));
  });

  it('says nothing of a history shorter than its 30 days, or of fewer than eight sets before the last', () => {
    const sets = setsOf(58016), last = epoch(sets.at(-1)!);
    expect(HISTORY_DAYS).toBe(30);
    expect(ownScatter([])).toBeNull();
    expect(ownScatter(sets.filter((e) => epoch(e) > last - 29))).toBeNull();
    // the first is more than 30 days before the last
    expect(ownScatter([...sets.slice(0, 1), ...sets.slice(-8)])).toBeNull();
    expect(ownScatter([...sets.slice(0, 1), ...sets.slice(-9)])).not.toBeNull();
  });

  it('takes a difference along the track for no difference in height, however the orbit bends', () => {
    // an object coming down, its sets 1 to 7 days apart up to some hundreds of km along the track
    const f = ownScatter(setsOf(30764))!;
    expect(f[0]).toBeLessThan(1.1); // 2.3 along a straight axis
  });

  it('is drawn towards 1 when few differences can be made', () => {
    // two clusters of sets a month apart: no two of them 0.5 to 7.5 days apart but within the last
    const sets = setsOf(58016), few = ownScatter([sets[0], ...sets.slice(-9)])!, all = ownScatter(sets)!;
    expect(Math.abs(Math.log(few[2]))).toBeLessThan(Math.abs(Math.log(all[2])));
  });

  it('counts a set thrown far off, as a manoeuvre does, only so much', () => {
    const sets = setsOf(58016), k = sets.length - 20;
    // a tenth of a revolution along the track in one set of 60
    const off = sets.map((e, i) => (i === k ? { ...e, mo: e.mo + 0.6 } : e));
    const was = ownScatter(sets)!, is = ownScatter(off)!;
    expect(is[1]).toBeGreaterThan(was[1]);
    // each difference counts as five standard deviations at most, and the set is in a few of them
    expect(is[1]).toBeLessThan(2.5 * was[1]);
  });
});

describe('the table of factors', () => {
  const table = { to: '2026-12-28T00:00:00.000Z', days: HISTORY_DAYS, factors: scatterTable(histories) };

  it('holds two decimals of each object\'s', () => {
    expect(Object.keys(table.factors).sort()).toEqual([...ids].sort());
    for (const id of ids) table.factors[id].forEach((x, k) => expect(Math.abs(x - expected[id].factor[k])).toBeLessThan(0.0051));
    expect(validSetScatter(table)).toBe(true);
  });

  it('multiplies the growth, not the error at the epoch', () => {
    const [o] = skyObjects([setsOf(37216).at(-1)!], 'debris'), at = epoch(o.el), g = growthAt(o, 3)!;
    const plain = uncertaintyAt(o, at + 3).sigma, start = uncertaintyAt(o, at).sigma;
    attachScatter([o], table);
    expect(uncertaintyAt(o, at).sigma).toEqual(start);
    const f = table.factors['37216'];
    expect(new Set(f).size).toBe(3);
    (['radial', 'along', 'cross'] as const).forEach((axis, k) => expect(uncertaintyAt(o, at + 3).sigma[axis], axis).toBeCloseTo(Math.hypot(start[axis], f[k] * g[axis]), 3));
    expect(uncertaintyAt(o, at + 3).sigma.along).toBeGreaterThan(plain.along);
    attachScatter([o], null);
    expect(uncertaintyAt(o, at + 3).sigma).toEqual(plain);
  });

  it('is not used for an element set of other months', () => {
    const [o] = skyObjects([setsOf(58016).at(-1)!], 'thai');
    attachScatter([o], { ...table, to: '2027-03-01T00:00:00.000Z' });
    expect(o.scatter).toBeUndefined();
  });

  it('reaches the screening wherever it runs', async () => {
    const [self, other] = skyObjects([setsOf(58016).at(-1)!, setsOf(37216).at(-1)!], 'imported'), jd0 = epoch(self.el);
    const req = { self: self.el, others: [other.el], jd0, jd1: jd0 + 1, within: 2e7, radius: 10 };
    const plain = (await screenSets({ ...req, scatter: [null, null] }, () => {}))!;
    const own = (await screenSets({ ...req, scatter: [null, table.factors['37216']] }, () => {}))!;
    expect(plain.length).toBeGreaterThan(0);
    expect(own[0].sigma.self).toEqual(plain[0].sigma.self);
    expect(own[0].sigma.other.along).toBeGreaterThan(plain[0].sigma.other.along);
    // rated there, with the radius it was asked for: a page that asks for another size does not change the rows it has
    for (const c of own) expect(c.odds).toEqual(passOdds(c.approach, c.sigma, 10));
    const near = own.reduce((a, b) => (b.approach.miss < a.approach.miss ? b : a));
    expect(near.odds!.collision[1]).toBeLessThan(passOdds(near.approach, near.sigma, 20)!.collision[1]);
  });
});

describe('the screening as the page starts it', () => {
  it('gives each object its own factors', async () => {
    const [self, other, third] = skyObjects([setsOf(58016).at(-1)!, setsOf(37216).at(-1)!, setsOf(32230).at(-1)!], 'imported'), jd0 = epoch(self.el);
    self.scatter = [1, 1.5, 2]; other.scatter = [2, 3, 4]; third.scatter = [0.5, 6, 0.7];
    // no Worker here: the same work in the page's own thread
    const list = await runScreeningJob(self, [other, third], jd0, jd0 + 1, 2e7, 10, new AbortController().signal, () => {});
    expect(new Set(list.map((c) => c.other))).toEqual(new Set([other, third]));
    for (const c of list) {
      expect(c.sigma.self).toEqual(uncertaintyAt(self, c.approach.tca).sigma);
      expect(c.sigma.other).toEqual(uncertaintyAt(c.other, c.approach.tca).sigma);
    }
  });
});

describe('the dataset', () => {
  it('bundled: passes its check', () => {
    expect(bundled.dataset).toBe('setScatter');
    expect(validSetScatter(bundled.data)).toBe(true);
    expect(Object.keys(bundled.data.factors).length).toBeGreaterThanOrEqual(FEWEST_FACTORS);
  });

  it('refuses what is not one', () => {
    const good = { to: '2026-12-28T00:00:00.000Z', days: 30, factors: { 58016: [1, 1, 1] } };
    expect(validSetScatter(good)).toBe(true);
    for (const bad of [null, [], { ...good, to: 'soon' }, { ...good, days: 0 }, { ...good, factors: { THEOS: [1, 1, 1] } }, { ...good, factors: { 58016: [1, 1] } }, { ...good, factors: { 58016: [1, 1, 40] } }]) {
      expect(validSetScatter(bad)).toBe(false);
    }
  });
});

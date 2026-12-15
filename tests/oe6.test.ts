import { describe, expect, it } from 'vitest';
import type { Rel6 } from '../src/astro/tools/relative';
import { compareRelative, type RelativeRequest } from '../src/orbit/oe-relative';
import { validRelative } from '../src/orbit/oe-relative-data';
import data from './fixtures/astro/tools/relative/oe6.json';

const start: RelativeRequest = {
  kind: 'relative', perigee: 400, e: 0, anomaly: 0, turns: 1, initial: [10,0,0,0,0,0],
};
function result(p: RelativeRequest) {
  const r = compareRelative(p);
  if (r.status !== 'ok') throw Error(r.status);
  return r;
}
const gap = (a: readonly number[], b: readonly number[], i = 0) =>
  Math.hypot(a[i]-b[i], a[i+1]-b[i+1], a[i+2]-b[i+2]);

describe('OE-6 two-body and linear relative motion', () => {
  it('covers the registered twelve examples, seven epochs each', () => {
    expect(data.cases).toHaveLength(12);
    for (const c of data.cases) expect(c.rows.map(r => r.tick)).toEqual([1,67,180,469,720,1289,3600]);
  });
  for (const [index, c] of data.cases.entries()) {
    it('agrees with the eccentric-anomaly solution and its directional derivative, case ' + index, () => {
      const p: RelativeRequest = { kind: 'relative', perigee: c.perigee, e: c.e,
        anomaly: c.anomaly, initial: c.initial as unknown as Rel6, turns: 5 };
      const r = result(p);
      expect(validRelative(r, p)).toBe(true);
      expect(r.rows).toHaveLength(3601);
      expect(Math.abs(r.period - c.period)).toBeLessThanOrEqual(5e-9);
      expect(r.rows[0]).toEqual({ t: 0, exact: p.initial, ya: p.initial, cw: p.initial });
      for (const ref of c.rows) {
        const sample = r.rows[ref.tick];
        expect(sample.t).toBe(ref.tick / 720 * r.period);
        for (const key of ['cw', 'ya', 'exact'] as const) {
          const [pos,rate] = key === 'cw' ? [1e-6,1e-11] : c.e > .35 ? [5e-4,1e-7]
            : key === 'ya' ? [1e-7,1e-10] : [1e-5,5e-9];
          expect(gap(sample[key], ref[key]), key + ' position at ' + ref.tick).toBeLessThanOrEqual(pos);
          expect(gap(sample[key], ref[key], 3), key + ' rate at ' + ref.tick).toBeLessThanOrEqual(rate);
        }
      }
    });
  }
  it('uses the same physical time at every span, including the last sample', () => {
    const long = result({ ...start, turns: 5 });
    for (const turns of [.25, .75, 1, 2.5]) {
      const r = result({ ...start, turns });
      expect(r.rows).toHaveLength(turns * 720 + 1);
      expect(r.rows.at(-1)).toEqual(long.rows[turns * 720]);
    }
    expect(long.rows.every(s => gap(s.cw,s.ya) === 0)).toBe(true);
  });
  it('keeps co-located objects together and reports the 3-D effect of a cross-track offset', () => {
    const zero = result({ ...start, e: .45, anomaly: 280, initial: [0,0,0,0,0,0] });
    expect(zero.rows.every(s => [...s.exact,...s.ya,...s.cw].every(v => v === 0))).toBe(true);
    const r = result({ ...start, initial: [0,0,100,0,0,0] });
    expect(r.rows[180].cw[2]).toBeCloseTo(0,10);
    expect(r.rows[360].cw[2]).toBeCloseTo(-100,10);
    expect(r.rows[720].cw[2]).toBeCloseTo(100,10);
  });
  it('exposes the small-offset limit and the cost of applying CW to a non-circular target', () => {
    const a = result(start).rows[180], b = result({ ...start, e: .1 }).rows[180];
    expect(gap(a.cw,a.exact)).toBeLessThan(.001);
    expect(gap(b.ya,b.exact)).toBeLessThan(.001);
    expect(gap(b.cw,b.exact)).toBeCloseTo(15.478, 3);
    const c = result({ ...start, initial: [1000,0,0,0,0,0] }).rows[720];
    expect(gap(c.cw,c.exact)).toBeCloseTo(109.67, 2);
  });
  it('checks both ends of all input ranges including sparse and non-finite states', () => {
    const invalid = (patch: Partial<RelativeRequest>) =>
      expect(compareRelative({ ...start, ...patch })).toEqual({ status: 'invalid' });
    for (const [key, a, b] of [['perigee',199,35787], ['e',-.01,.7001], ['anomaly',-1,361], ['turns',.1,5.25]] as const) {
      for (const x of [a,b,NaN,Infinity,-Infinity]) invalid({ [key]: x });
    }
    invalid({ turns: .333 });
    for (let i=0; i<6; i++) {
      const limit = i < 3 ? 10000 : 10;
      for (const x of [NaN, Infinity, -Infinity, limit+1, -limit-1]) {
        const rel = [...start.initial];
        rel[i] = x;
        invalid({ initial: rel as unknown as Rel6 });
      }
    }
    for (const initial of [[], new Array(6), [1,2,3,4,5,6,7], null]) invalid({ initial: initial as unknown as Rel6 });
  });
  it('refuses a low chaser perigee even on a short display span', () => {
    const p = { ...start, perigee: 200, anomaly: 180, e: .7, turns: .25 };
    expect(compareRelative({ ...p, initial: [0,0,0,0,-10,0] })).toEqual({ status: 'low' });
    expect(compareRelative({ ...p, initial: [0,0,0,0,10,0] }).status).toBe('ok');
  });
  it('includes frame rotation in the 120 km perigee check at apogee', () => {
    const p = { ...start, perigee: 200, anomaly: 180, e: .7, turns: .25 };
    // Vis-viva at the second craft's apogee, 10 km inward from the target.
    // The following S rates place perigee at 119999.9 and 120000.1 m.
    const fly = (rate: number) => compareRelative({ ...p, initial: [-10000,0,0,0,rate,0] });
    expect(fly(-8.37537662897318)).toEqual({ status: 'low' });
    expect(fly(-8.375353274649386).status).toBe('ok');
  });
  it('refuses another starting anomaly even at the same period', () => {
    const p = { ...start, e: .1, turns: .25 };
    const other = result({ ...p, anomaly: 180 });
    expect(validRelative(other, p)).toBe(false);
  });
  it('rejects gaps, changed time grids, wrong start states and non-finite worker data', () => {
    const p = { ...start, turns: .25 };
    const r = result(p);
    for (const bad of [{ status: 'unexpected' }, { ...r, period: r.period + 1 },
      { ...r, rows: r.rows.slice(1) }, { ...r, rows: new Array(r.rows.length) }]) {
      expect(validRelative(bad, p)).toBe(false);
    }
    for (const [i, patch] of [[85, {t: 0}], [0, {exact: [0,0,0,0,0,0]}], [4, {ya: [0,0,0,0,0,0]}],
      [20, {exact:[0,0,0,NaN,0,0]}],
      [2, {exact:[Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE,0,0,0]}], [180, {cw: new Array(6)}], [17, {ya: []}]] as const) {
      const copy = r.rows.slice();
      copy[i] = { ...copy[i], ...patch } as typeof copy[number];
      expect(validRelative({ ...r, rows: copy }, p)).toBe(false);
    }
  });
});

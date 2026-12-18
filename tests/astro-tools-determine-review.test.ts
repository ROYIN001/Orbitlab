/**
 * OE-8 Task 3 (E-8), the review round: nine cases for what the reference tests left open, each from a sentence of
 * §8 of docs/development/plan/S20-3B-OE8.md and each failing on a break of the module that the reviewer made
 * (docs/development/reports/3B-E8-determine.md). The helpers are those of tests/astro-tools-determine.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { determine, type Determined, type DetermineOptions } from '../src/astro/tools/determine';
import type { State } from '../src/astro/base/frames';
import type { Jd2 } from '../src/astro/base/time';
import { propagateCowell } from '../src/astro/propagate/core';
import { observe } from '../src/astro/tools/observe';
import {
  FIELD, J2, SITES, makeSet, setNamed, siteAt, six, type GroundSite, type Made, type Observation,
} from './fixtures/astro/tools/determine/cases';

const run = (m: Made, flight: DetermineOptions['flight'], sites: GroundSite[] = SITES, field = FIELD, fit?: DetermineOptions['fit']): Determined =>
  determine(m.epoch, m.guess, sites, m.observations, { flight, field, fit });

const SMALL = (() => {
  // one case of (a): J2, the first hour of positions and of all three from the first site, kept short so that a good
  // call costs little
  const p = makeSet(setNamed('positions'), J2);
  return { ...p, observations: p.observations.slice(0, 7) };
})();
const GROUND = (() => {
  const g = makeSet(setNamed('all three from one site'), J2);
  return { ...g, observations: g.observations.slice(0, 12) };
})();
const good = (m: Made = GROUND) => run(m, J2);

type Call = { epoch: Jd2; guess: State; sites: GroundSite[]; observations: Observation[]; options: DetermineOptions };
const base = (m: Made = GROUND): Call => ({
  epoch: { ...m.epoch }, guess: { r: { ...m.guess.r }, v: { ...m.guess.v } }, sites: SITES.map((s) => ({ ...s })),
  observations: m.observations.map((o) => ({ ...o, value: [...o.value], sigma: [...o.sigma] })),
  options: { flight: J2, field: { ...FIELD } },
});
const callOf = (c: Call) => determine(c.epoch, c.guess, c.sites, c.observations, c.options);
const BAD = [NaN, Infinity, -Infinity];

function refusals(): [string, Call][] {
  const out: [string, Call][] = [];
  const add = (label: string, change: (c: Call) => void, m: Made = GROUND) => { const c = base(m); change(c); out.push([label, c]); };
  add('no observation', (c) => { c.observations = []; });
  for (const b of BAD) {
    add(`epoch.a ${b}`, (c) => { c.epoch.a = b; });
    add(`epoch.b ${b}`, (c) => { c.epoch.b = b; });
    for (const p of ['r', 'v'] as const) for (const k of ['x', 'y', 'z'] as const) add(`guess.${p}.${k} ${b}`, (c) => { c.guess[p][k] = b; });
    for (const k of ['lat', 'lon', 'height'] as const) for (const i of [0, 1]) add(`site ${i}.${k} ${b}`, (c) => { c.sites[i][k] = b; });
    for (const k of ['gm', 'j2', 'radius'] as const) add(`field.${k} ${b}`, (c) => { c.options.field[k] = b; });
    add(`an observation's t ${b}`, (c) => { c.observations[3].t = b; });
    add(`an azimuth ${b}`, (c) => { c.observations[0].value[0] = b; });
    add(`an elevation ${b}`, (c) => { c.observations[0].value[1] = b; });
    add(`a range ${b}`, (c) => { c.observations[1].value[0] = b; });
    add(`a sigma ${b}`, (c) => { c.observations[2].sigma[0] = b; });
    add(`a position's value ${b}`, (c) => { c.observations[2].value[1] = b; }, SMALL);
  }
  add('the second site not finite, unused', (c) => { c.observations = c.observations.filter((o) => o.site === 0); c.sites[1].lat = NaN; });
  for (const gm of [0, -1, -0]) add(`field.gm ${gm}`, (c) => { c.options.field.gm = gm; });
  add('a flight with thrust', (c) => { c.options.flight = { ...J2, thrust: { force: { x: 1, y: 0, z: 0 }, flow: 0 } }; });
  add('a flight with backwardGravity', (c) => { c.options.flight = { ...J2, backwardGravity: true }; });
  add('a flight with stop \'reentry\'', (c) => { c.options.flight = { ...J2, stop: 'reentry' }; });
  add('a t below 0', (c) => { c.observations[4].t = -1e-9; });
  for (const s of [0, -0, -10]) add(`a sigma of ${s}`, (c) => { c.observations[1].sigma = [s]; });
  add('a sigma of 0 on an elevation', (c) => { c.observations[0].sigma = [1e-4, 0]; });
  add('a sigma of another length (angles with one)', (c) => { c.observations[0].sigma = [1e-4]; });
  add('a sigma of another length (a range with two)', (c) => { c.observations[1].sigma = [10, 10]; });
  add('a value of the wrong length: angles with one', (c) => { c.observations[0].value = [1]; c.observations[0].sigma = [1e-4]; });
  add('a value of the wrong length: a range with two', (c) => { c.observations[1].value = [1e6, 1e6]; c.observations[1].sigma = [10, 10]; });
  add('a value of the wrong length: a position with two', (c) => { c.observations[0].value = [1, 2]; c.observations[0].sigma = [10, 10]; }, SMALL);
  add('a value of the wrong length: a range rate with none', (c) => { c.observations[2].value = []; c.observations[2].sigma = []; });
  add('twoWay with angles', (c) => { c.observations[0].twoWay = true; });
  add('twoWay with a position', (c) => { c.observations[0].twoWay = true; }, SMALL);
  add('a site of -1 for a range', (c) => { c.observations[1].site = -1; });
  add('a site past the last', (c) => { c.observations[1].site = 2; });
  add('a site that is not a whole number', (c) => { c.observations[1].site = 0.5; });
  add('a site of NaN', (c) => { c.observations[1].site = NaN; });
  add('a position with site 0', (c) => { c.observations[0].site = 0; }, SMALL);
  add('a ground observation with no sites', (c) => { c.sites = []; });
  return out;
}

/** Observed less computed over sigma at the guess, by the text's lines (§8, "The model"). */
function expected(m: Made, observations = m.observations): number[] {
  const times = [...new Set(observations.map((o) => o.t))].sort((a, b) => a - b);
  const states = propagateCowell(m.guess.r, m.guess.v, m.epoch, { ...J2, times }).states;
  const out: number[] = [];
  for (const o of observations) {
    const s = states[times.indexOf(o.t)];
    const c = o.kind === 'position' ? [s.r.x, s.r.y, s.r.z] : observe(o.kind, o.twoWay, s, siteAt(m.epoch, o.t, SITES[o.site], J2.eop), FIELD).value;
    o.value.forEach((v, q) => {
      let d = v - c[q];
      if (o.kind === 'azimuth-elevation' && q === 0) d = Math.atan2(Math.sin(d), Math.cos(d));
      out.push(d / o.sigma[q]);
    });
  }
  return out;
}
const stop: DetermineOptions['fit'] = { onStep: () => false };

describe('E-8 determine, the review round', () => {
  it('a refusal keeps the guess as fit.x, as E-6 keeps its start, and returns fresh arrays', () => {
    for (const [label, c] of refusals()) {
      const d = callOf(c);
      expect(d.fit.why, label).toBe('input');
      expect(d.fit.x, label).toEqual(six(c.guess));
      expect(d.covariance, label).not.toBe(d.fit.covariance);
    }
  });

  it('two sites at one instant: each observation is seen from its own site', () => {
    // the same instants from the second site, below its horizon: geometric values are not refused
    const observations = [...GROUND.observations, ...GROUND.observations.map((o) => ({ ...o, site: 1 }))];
    const d = determine(GROUND.epoch, GROUND.guess, SITES, observations, { flight: J2, field: FIELD, fit: stop });
    expected(GROUND, observations).forEach((x, k) =>
      expect(Math.abs(d.fit.residuals[k] - x), `residual ${k}`).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(x))));
  });

  it('stopped at the start, two-way residuals are the text\'s lines to the bit (p is the third row of gcrfToPef)', () => {
    const g = makeSet(setNamed('two-way range and range rate from one site'), J2);
    const m = { ...g, observations: g.observations.slice(0, 12) };
    expect(run(m, J2, SITES, FIELD, stop).fit.residuals).toEqual(expected(m));
  });

  it('an azimuth difference of exactly -pi is brought to +pi', () => {
    const m = makeSet(setNamed('angles from one site'), J2);
    const i = m.observations.findIndex((o) => o.value[0] > 2);
    const unit = m.observations.map((o, j) => (j === i ? { ...o, sigma: [1, 1] } : o));
    const first = determine(m.epoch, m.guess, SITES, unit, { flight: J2, field: FIELD, fit: stop });
    const c = unit[i].value[0] - first.residuals[i][0]; // the computed azimuth, exact (Sterbenz)
    const at = unit.map((o, j) => (j === i ? { ...o, value: [c - Math.PI, o.value[1]] } : o)); // exact for c in [pi/2, 2pi]
    expect(determine(m.epoch, m.guess, SITES, at, { flight: J2, field: FIELD, fit: stop }).residuals[i][0]).toBe(Math.PI);
  });

  it('an observed azimuth off by any whole number of turns fits the same', () => {
    const plain = good(), az = GROUND.observations.findIndex((o) => o.kind === 'azimuth-elevation');
    for (const turns of [-3, -2, 2, 3, 100]) {
      const d = good({ ...GROUND, observations: GROUND.observations.map((o, i) => (i === az ? { ...o, value: [o.value[0] + turns * 2 * Math.PI, o.value[1]] } : o)) });
      expect(Math.abs(d.residuals[az][0] - plain.residuals[az][0]), `${turns}`).toBeLessThan(1e-9);
      expect(Math.abs(d.fit.x[0] - plain.fit.x[0]), `${turns}`).toBeLessThan(1e-6);
    }
  });

  it('a model call without partials is one run: the Earth orientation is asked as one run asks it', () => {
    let n = 0;
    const flight = { ...J2, eop: (u: Jd2) => { n++; return J2.eop(u); } };
    const one = determine(SMALL.epoch, SMALL.guess, SITES, SMALL.observations, { flight, field: FIELD, fit: stop });
    expect([one.fit.evaluations, one.fit.partials]).toEqual([1, 1]);
    const perRun = n / 25;
    expect(Number.isInteger(perRun)).toBe(true);
    n = 0;
    const d = determine(SMALL.epoch, SMALL.guess, SITES, SMALL.observations, { flight, field: FIELD });
    expect(d.fit.evaluations).toBeGreaterThan(d.fit.partials);
    expect(n).toBe(perRun * d.flights);
  });

  it('onState and times handed in past the type change nothing', () => {
    const plain = good(SMALL);
    let called = 0;
    expect(run(SMALL, { ...J2, onState: () => { called++; return false; } } as DetermineOptions['flight'])).toEqual(plain);
    expect(called).toBe(0);
    expect(run(SMALL, { ...J2, times: [0] } as DetermineOptions['flight'])).toEqual(plain);
  });
});

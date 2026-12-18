/**
 * The state at one instant fitted to a list of observations (OE-8 Task 3, E-8; docs/development/plan/S20-3B-OE8.md,
 * section 8): `determine` of src/astro/tools/determine.ts. The unit share of "Where the rows run": D1 with J2 on every
 * data set and with the full model on all three kinds from two sites; D3 with no noise and D4 with the first draw on
 * all three kinds from both sites; D5; D6. The rest of D1, D2, D3 and D4 run in tests/heavy/astro-tools-determine-*.
 *
 * The cases are tests/fixtures/astro/tools/determine/cases.ts: (a) built here, a truth flown by `propagateCowell` and
 * observed by `observe`; (b) orekit-determine.json, the reference tool's measurements and BatchLSEstimator's estimates.
 *
 * The measures. "Against the truth": the distance of the fitted position and of the fitted velocity from the truth's;
 * "in formal sigmas": each component's error over that component's formal sigma, the root of the covariance's
 * diagonal (the module's, or for D4 the reference's). Rows D1 to D6 are the task's acceptance set; a case marked "from
 * the text" pins a sentence of the text that no row names.
 */
import { describe, expect, it } from 'vitest';
import { determine, type Determined, type DetermineOptions } from '../src/astro/tools/determine';
import type { State } from '../src/astro/base/frames';
import { utcToTai, type Jd2 } from '../src/astro/base/time';
import { utcAfter } from '../src/astro/propagate/environment';
import { propagateCowell } from '../src/astro/propagate/core';
import { observe } from '../src/astro/tools/observe';
import {
  D1_SETS, FIELD, FULL, J2, LEVEL_D, OREKIT, SITES, distances, errorOf, gaussian, mahalanobis, makeSet, noisy, orekitCase,
  setNamed, siteAt, six, type GroundSite, type Made, type Observation,
} from './fixtures/astro/tools/determine/cases';

const SLOW = 600_000;
const run = (m: Made, flight: DetermineOptions['flight'], sites: GroundSite[] = SITES, field = FIELD, fit?: DetermineOptions['fit']): Determined =>
  determine(m.epoch, m.guess, sites, m.observations, { flight, field, fit });

/** From the text: a model call makes one run, so the runs are 25 for each call with partials and 1 for each without. */
function expectFlights(d: Determined, label: string): void {
  expect(d.flights, `${label}: flights against ${d.fit.partials} calls with partials of ${d.fit.evaluations}`)
    .toBe(25 * d.fit.partials + (d.fit.evaluations - d.fit.partials));
}

describe('D1: (a) with no noise, the state against the truth within 1e-4 m and 1e-7 m/s, 1e-5 of each formal sigma', () => {
  const check = (name: string, flight: DetermineOptions['flight']) => {
    const m = makeSet(setNamed(name), flight);
    const d = run(m, flight);
    const e = errorOf(d.fit.x, m.truth), [dr, dv] = distances(e);
    const label = `${name}: ${d.fit.why} in ${d.fit.steps} steps, ${dr.toExponential(2)} m, ${dv.toExponential(2)} m/s`;
    expect(['converged', 'floor'], label).toContain(d.fit.why);
    expect(dr, label).toBeLessThanOrEqual(1e-4);
    expect(dv, label).toBeLessThanOrEqual(1e-7);
    const worst = Math.max(...e.map((x, i) => Math.abs(x) / d.fit.sigmas[i]));
    expect(worst, `${label}: ${worst.toExponential(2)} of a formal sigma`).toBeLessThanOrEqual(1e-5);
    expectFlights(d, label);
  };
  for (const s of D1_SETS) it(`J2: ${s.name}`, () => check(s.name, J2), SLOW);
  it('the full model: all three from two sites', () => check('all three from two sites', FULL), SLOW);
});

describe('D3 and D4: (b), all three kinds from both sites', () => {
  it('D3: with no noise, the state against the reference\'s truth within 1 m and 1e-3 m/s', () => {
    const c = orekitCase('all three', 0);
    const d = run(c, LEVEL_D, undefined, OREKIT.field);
    const [dr, dv] = distances(errorOf(d.fit.x, c.truth));
    const label = `${d.fit.why} in ${d.fit.steps} steps, ${dr.toExponential(2)} m, ${dv.toExponential(2)} m/s`;
    expect(['converged', 'floor'], label).toContain(d.fit.why);
    expect(dr, label).toBeLessThanOrEqual(1);
    expect(dv, label).toBeLessThanOrEqual(1e-3);
  }, SLOW);
  it('D4: the first draw, the state within 0.1 of the reference estimator\'s formal sigmas of its state, and the formal sigmas within 1e-2 of its', () => {
    const c = orekitCase('all three', 1);
    const d = run(c, LEVEL_D, undefined, OREKIT.field);
    const off = Math.max(...d.fit.x.map((x, i) => Math.abs(x - c.estimate.state[i]) / c.estimate.sigmas[i]));
    const sig = Math.max(...d.fit.sigmas.map((s, i) => Math.abs(s / c.estimate.sigmas[i] - 1)));
    const label = `${d.fit.why}: ${off.toExponential(2)} sigma, sigmas ${sig.toExponential(2)} of themselves`;
    expect(['converged', 'floor'], label).toContain(d.fit.why);
    expect(off, label).toBeLessThanOrEqual(0.1);
    expect(sig, label).toBeLessThanOrEqual(1e-2);
  }, SLOW);
});

describe('D5: (a), J2, with noise, the first pass of the first site, fitted at its first observation, 20 draws', () => {
  it('range and range rate: not an orbit in any draw', () => {
    const m = makeSet(setNamed('range and range rate from one site'), J2, true);
    const draw = gaussian(20261219);
    for (let k = 0; k < 20; k++) {
      const d = run({ ...m, observations: noisy(m.observations, draw) }, J2);
      const sigma = Math.sqrt(d.covariance[0] + d.covariance[7] + d.covariance[14]);
      const orbit = d.fit.why === 'converged' && sigma <= 1e5;
      expect(orbit, `draw ${k + 1}: ${d.fit.why}, formal position sigma ${sigma.toExponential(2)} m`).toBe(false);
    }
  }, SLOW);
  it('angles: converged in every draw, the mean of e^T P^-1 e / 6 under 1.5', () => {
    const m = makeSet(setNamed('angles from one site'), J2, true);
    const draw = gaussian(20261220);
    let sum = 0;
    for (let k = 0; k < 20; k++) {
      const d = run({ ...m, observations: noisy(m.observations, draw) }, J2);
      expect(d.fit.why, `draw ${k + 1}`).toBe('converged');
      sum += mahalanobis(errorOf(d.fit.x, m.truth), d.covariance) / 6;
    }
    expect(sum / 20).toBeLessThan(1.5);
  }, SLOW);
});

// ---- D6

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

const allNaN = (a: readonly number[], n: number) => a.length === n && a.every(Number.isNaN);
function expectRefused(d: Determined, obs: readonly Observation[] | unknown, label: string): void {
  expect(d.fit.why, label).toBe('input');
  expect(allNaN(d.fit.sigmas, 6), `${label}: sigmas`).toBe(true);
  expect(allNaN(d.fit.covariance, 36), `${label}: fit's covariance`).toBe(true);
  expect(d.fit.residuals, `${label}: fit's residuals`).toEqual([]);
  expect([d.fit.cost, d.fit.condition, d.fit.size].every(Number.isNaN), `${label}: cost, condition, size`).toBe(true);
  expect([d.fit.steps, d.fit.evaluations, d.fit.partials], `${label}: counts`).toEqual([0, 0, 0]);
  expect(allNaN(six(d.state), 6), `${label}: state`).toBe(true);
  expect(allNaN(d.covariance, 36), `${label}: covariance`).toBe(true);
  expect(d.flights, `${label}: flights`).toBe(0);
  const list = Array.isArray(obs) ? (obs as Observation[]) : [];
  expect(d.residuals.length, `${label}: residuals`).toBe(list.length);
  list.forEach((o, i) => {
    const n = Array.isArray(o?.value) ? o.value.length : NaN;
    expect(allNaN(d.residuals[i], n), `${label}: residuals of observation ${i}`).toBe(true);
  });
}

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

describe('D6: one case of (a), J2', () => {
  it('D6: each refusal, after a good call and before one: why \'input\', NaN as written, nothing throws, flights 0', () => {
    const first = good();
    expect(['converged', 'floor']).toContain(first.fit.why);
    const list = refusals();
    expect(list.length).toBeGreaterThan(90);
    for (const [label, c] of list) {
      let d: Determined | undefined;
      expect(() => { d = callOf(c); }, label).not.toThrow();
      expectRefused(d!, c.observations, label);
    }
    const after = good();
    expect(after).toEqual(first);
  }, SLOW);

  it('D6: each refusal is made before any run, whatever the eop: an eop that throws is never called', () => {
    for (const [label, c] of refusals()) {
      const options = { ...c.options, flight: { ...c.options.flight, eop: () => { throw new Error('eop called'); } } };
      let d: Determined | undefined;
      expect(() => { d = determine(c.epoch, c.guess, c.sites, c.observations, options); }, label).not.toThrow();
      expect(d!.fit.why, label).toBe('input');
    }
  }, SLOW);

  it('D6: a good call between refusals gives the same numbers each time', () => {
    const list = refusals();
    const before = good(SMALL);
    expect(['converged', 'floor']).toContain(before.fit.why);
    for (let i = 0; i < list.length; i += 9) {
      callOf(list[i][1]);
      expect(good(SMALL), list[i][0]).toEqual(before);
    }
  }, SLOW);

  it('D6: onStep returning false ends \'stopped\'', () => {
    const steps: number[] = [];
    const d = run(GROUND, J2, SITES, FIELD, { onStep: (at) => { steps.push(at.step); return false; } });
    expect(d.fit.why).toBe('stopped');
    expect(steps.length).toBe(1);
    expectFlights(d, 'stopped');
  }, SLOW);

  it('D6: inputs frozen deeply give the same numbers as unfrozen, and no input is changed', () => {
    const freeze = <T>(o: T): T => {
      if (o && typeof o === 'object') { for (const v of Object.values(o)) freeze(v); Object.freeze(o); }
      return o;
    };
    const plain = callOf(base());
    expect(['converged', 'floor']).toContain(plain.fit.why);
    const c = base();
    const copy = JSON.stringify([c.epoch, c.guess, c.sites, c.observations, c.options.field]);
    const flight = freeze({ ...J2, forces: JSON.parse(JSON.stringify(J2.forces)), body: { ...J2.body } });
    const frozen = determine(freeze(c.epoch), freeze(c.guess), freeze(c.sites), freeze(c.observations), freeze({ flight, field: c.options.field }));
    expect(frozen).toEqual(plain);
    expect(JSON.stringify([c.epoch, c.guess, c.sites, c.observations, c.options.field])).toBe(copy);
    expect(JSON.stringify(J2.forces)).toBe(JSON.stringify(flight.forces));
  }, SLOW);

  it('D6: the residuals\' shape: one per observation, of its value\'s length, the fit\'s residuals times each sigma, in order', () => {
    const d = good();
    expect(d.residuals.length).toBe(GROUND.observations.length);
    let k = 0;
    GROUND.observations.forEach((o, i) => {
      expect(d.residuals[i].length, `observation ${i}`).toBe(o.value.length);
      for (let q = 0; q < o.value.length; q++) expect(d.residuals[i][q], `observation ${i}, number ${q}`).toBe(d.fit.residuals[k++] * o.sigma[q]);
    });
    expect(k).toBe(d.fit.residuals.length);
    // the state and the covariance are the fit's
    expect(six(d.state)).toEqual(d.fit.x);
    expect(d.covariance).toEqual(d.fit.covariance);
    expect(d.covariance).not.toBe(d.fit.covariance);
  }, SLOW);
});

describe('from the text', () => {
  it('the azimuth\'s difference is brought into (-pi, pi]: an observed azimuth less 2 pi (or plus 2 pi) fits the same, with the same residual', () => {
    const plain = good();
    const az = GROUND.observations.findIndex((o) => o.kind === 'azimuth-elevation');
    for (const turn of [-2 * Math.PI, 2 * Math.PI]) {
      const m = { ...GROUND, observations: GROUND.observations.map((o, i) => (i === az ? { ...o, value: [o.value[0] + turn, o.value[1]] } : o)) };
      const d = good(m);
      expect(d.fit.why).toBe(plain.fit.why);
      const [dr] = distances(errorOf(d.fit.x, plain.state));
      expect(dr, `turned by ${turn}`).toBeLessThan(1e-6);
      expect(Math.abs(d.residuals[az][0] - plain.residuals[az][0]), `turned by ${turn}`).toBeLessThan(1e-9);
    }
  }, SLOW);

  it('the times are the distinct t ascending: observations in another order give the same fit, and the residuals follow their order', () => {
    const plain = good();
    const order = GROUND.observations.map((_, i) => i).reverse();
    const d = good({ ...GROUND, observations: order.map((i) => GROUND.observations[i]) });
    const [dr, dv] = distances(errorOf(d.fit.x, plain.state));
    expect(dr).toBeLessThan(1e-6);
    expect(dv).toBeLessThan(1e-9);
    order.forEach((i, j) => {
      for (let q = 0; q < d.residuals[j].length; q++) expect(Math.abs(d.residuals[j][q] - plain.residuals[i][q]), `observation ${i}`).toBeLessThan(1e-6 * GROUND.observations[i].sigma[q]);
    });
  }, SLOW);

  it('a position\'s computed value is the state\'s position: a fit to positions alone has residuals of observed less the fitted flight\'s position', () => {
    const d = good(SMALL);
    expect(['converged', 'floor']).toContain(d.fit.why);
    // with no noise the fitted flight passes through the positions, to D1's 1e-4 m
    for (const r of d.residuals) for (const x of r) expect(Math.abs(x)).toBeLessThanOrEqual(1e-4);
  }, SLOW);

  it('no onProgress is passed to either run: one handed in all the same (past the type) is never called', () => {
    const plain = good(SMALL);
    expect(['converged', 'floor']).toContain(plain.fit.why);
    let called = 0;
    const flight = { ...J2, onProgress: () => { called++; return false; } } as DetermineOptions['flight'];
    const d = determine(SMALL.epoch, SMALL.guess, SITES, SMALL.observations, { flight, field: FIELD });
    expect(called).toBe(0);
    expect(d).toEqual(plain);
  }, SLOW);

  it('the site of an observation at t is at the UTC instant utcAfter(utcToTai(epoch), t), its orientation by the flight\'s eop there', () => {
    const asked: Jd2[] = [];
    const flight = { ...J2, eop: (utc: Jd2) => { asked.push({ ...utc }); return J2.eop(utc); } };
    determine(GROUND.epoch, GROUND.guess, SITES, GROUND.observations, { flight, field: FIELD });
    for (const t of new Set(GROUND.observations.map((o) => o.t))) {
      const utc = utcAfter(utcToTai(GROUND.epoch), t);
      expect(asked.some((u) => u.a === utc.a && u.b === utc.b), `t ${t}: the eop asked at ${utc.a} + ${utc.b}`).toBe(true);
    }
  }, SLOW);

  it('stopped at the start, each residual is observed less computed on the guess\'s own flight, in its own units: the azimuth\'s brought into (-pi, pi], the elevation\'s not, each over its own sigma', () => {
    const az = GROUND.observations.findIndex((o) => o.kind === 'azimuth-elevation');
    const el = GROUND.observations.findIndex((o, i) => i > az && o.kind === 'azimuth-elevation');
    const observations = GROUND.observations.map((o, i) => (o.kind !== 'azimuth-elevation' ? o
      : { ...o, sigma: [1e-4, 2e-4], value: i === az ? [o.value[0] - 2 * Math.PI, o.value[1]] : i === el ? [o.value[0], o.value[1] + 2 * Math.PI] : o.value }));
    const d = determine(GROUND.epoch, GROUND.guess, SITES, observations, { flight: J2, field: FIELD, fit: { onStep: () => false } });
    expect(d.fit.why).toBe('stopped');
    const times = [...new Set(observations.map((o) => o.t))].sort((a, b) => a - b);
    const states = propagateCowell(GROUND.guess.r, GROUND.guess.v, GROUND.epoch, { ...J2, times }).states;
    let k = 0;
    observations.forEach((o, i) => {
      const s = states[times.indexOf(o.t)];
      const computed = o.kind === 'position' ? [s.r.x, s.r.y, s.r.z] : observe(o.kind, o.twoWay, s, siteAt(GROUND.epoch, o.t, SITES[o.site], J2.eop), FIELD).value;
      o.value.forEach((v, q) => {
        let diff = v - computed[q];
        if (o.kind === 'azimuth-elevation' && q === 0) diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        expect(Math.abs(d.residuals[i][q] - diff), `observation ${i}, number ${q}: ${d.residuals[i][q]} against ${diff}`).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(diff)));
        expect(Math.abs(d.fit.residuals[k++] - diff / o.sigma[q]), `observation ${i}, number ${q}, over sigma`).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(diff / o.sigma[q])));
      });
    });
    expect(d.residuals[el][1]).toBeGreaterThan(6);
  }, SLOW);

  it('a run that returns fewer states than times makes the model return null: the fit ends \'model\' at the start, residuals NaN, the runs counted, nothing throws', () => {
    // an Earth orientation that is not finite after the first half hour: the flight stops being finite there
    const late = utcAfter(utcToTai(SMALL.epoch), 1800);
    const flight = { ...J2, eop: (utc: Jd2) => ((utc.a - late.a) + (utc.b - late.b) > 0 ? { dut1: NaN, xp: NaN, yp: NaN } : J2.eop(utc)) };
    const short = propagateCowell(SMALL.guess.r, SMALL.guess.v, SMALL.epoch, { ...flight, times: [...new Set(SMALL.observations.map((o) => o.t))] });
    expect(short.states.length).toBeLessThan(new Set(SMALL.observations.map((o) => o.t)).size);
    let d: Determined | undefined;
    expect(() => { d = determine(SMALL.epoch, SMALL.guess, SITES, SMALL.observations, { flight, field: FIELD }); }).not.toThrow();
    expect(d!.fit.why).toBe('model');
    for (const r of d!.residuals) expect(allNaN(r, 3)).toBe(true);
    expect(d!.flights).toBe(25);
    expectFlights(d!, 'model');
  }, SLOW);

  it('a model that cannot be asked (fit refuses fewer residuals than parameters) still has residuals NaN of each value\'s length, and its runs counted', () => {
    const m = { ...SMALL, observations: SMALL.observations.slice(0, 1) };
    const d = good(m);
    expect(d.fit.why).toBe('few');
    expect(d.residuals.length).toBe(1);
    expect(allNaN(d.residuals[0], 3)).toBe(true);
    expectFlights(d, 'few');
  }, SLOW);
});

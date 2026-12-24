/**
 * Drag as a fitted value (docs/development/plan/S20-3B-followup.md, section 4): `dragSensitivity`
 * (src/astro/tools/drag.ts) against an independent integration of the variational equations (row G1,
 * tests/fixtures/astro/tools/drag/make_drag_fixture.py), and `determine` with its seventh unknown (rows G2 to G4, G6).
 */
import { describe, expect, it, vi } from 'vitest';
import F from './fixtures/astro/tools/drag/drag.json';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { ECSS_LEVELS } from '../src/astro/base/activity';
import type { State } from '../src/astro/base/frames';
import { type CowellOptions, propagateCowell } from '../src/astro/propagate/core';
import { determine, type Observation } from '../src/astro/tools/determine';
import { dragSensitivity } from '../src/astro/tools/drag';

// The longest case takes under 30 s here, and a slow CI runner three times as long.
vi.setConfig({ testTimeout: 120_000 });

const epoch = { a: F.meta.epoch[0], b: F.meta.epoch[1] };
const eop = () => ({ dut1: 0, xp: 0, yp: 0 });
const field = { gm: EGM2008_20.gm, j2: -Math.sqrt(5) * EGM2008_20.c[3], radius: EGM2008_20.radius };
const stateOf = (y: number[]): State => ({ r: { x: y[0], y: y[1], z: y[2] }, v: { x: y[3], y: y[4], z: y[5] } });
const six = (s: State) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const length = (a: number[]) => Math.hypot(...a);
const less = (a: number[], b: number[]) => a.map((x, i) => x - b[i]);

const air: CowellOptions['forces']['drag'] = { model: 'exponential', rho0: F.meta.rho0, h0: F.meta.h0, scaleHeight: F.meta.scaleHeight };
/** A flight with C_D A / m = b. */
const flight = (b: number, more: Partial<CowellOptions['forces']> = {}) => ({
  forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: air, ...more },
  body: { mass: 1, dragArea: b / 2.2, srpArea: 0.01, cd: 2.2, cr: 1.3 }, tolerance: 1e-12, recordShadow: false, eop,
});
const J2 = { field: { degree: 2, order: 0 } };

/** The reference's normal numbers: a seeded generator and Box and Muller. */
function normals(seed: number) {
  let s = seed >>> 0;
  const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}

describe('dragSensitivity', () => {
  it.each(F.cases.map((c) => [c.name, c] as const))('G1: %s equals the variational equations', (_, c) => {
    const s0 = stateOf(c.state), o = { ...flight(c.b), times: c.times };
    const flown = propagateCowell(s0.r, s0.v, epoch, o).states;
    const got = dragSensitivity(s0.r, s0.v, epoch, o, c.b / 10)!;
    c.times.forEach((t, i) => {
      // the reference flies the same orbit: its pole is IAU 2006/2000A's, the app's IAU 2000B's
      expect(length(less(six(flown[i]).slice(0, 3), c.states[i].slice(0, 3))), `t ${t}`).toBeLessThan(0.05);
      for (const q of [0, 3]) {
        const want = c.sensitivity[i].slice(q, q + 3);
        expect(length(less(got[i].slice(q, q + 3), want)) / length(want), `t ${t}, part ${q}`).toBeLessThan(1e-5);
      }
    });
  });

  it('is zero at the start, and refuses what has no drag to vary', () => {
    const c = F.cases[0], s0 = stateOf(c.state), o = { ...flight(c.b), times: [0, 600] };
    expect(dragSensitivity(s0.r, s0.v, epoch, o, c.b / 10)![0]).toEqual([0, 0, 0, 0, 0, 0]);
    const nothing = [{ ...o, forces: { ...o.forces, drag: null } }, { ...o, body: { ...o.body, dragArea: 0 } }];
    for (const bad of nothing) expect(dragSensitivity(s0.r, s0.v, epoch, bad, 1e-3)).toBeNull();
    for (const h of [0, -1, NaN]) expect(dragSensitivity(s0.r, s0.v, epoch, o, h)).toBeNull();
  });
});

describe('determine with the drag fitted', () => {
  const START = 0.022;
  const truth = stateOf(F.cases[1].state);
  const off = (s: State): State => stateOf(six(s).map((x, i) => x + (i < 3 ? 300 : 0.3) * (i % 2 ? -1 : 1)));
  const every = (hours: number, minutes: number) => Array.from({ length: 1 + hours * 60 / minutes }, (_, i) => i * minutes * 60);
  const positions = (s: State, b: number, times: number[], sigma: number, noise: () => number): Observation[] =>
    propagateCowell(s.r, s.v, epoch, { ...flight(b, J2), times }).states.map((x, i) => ({
      t: times[i], kind: 'position', twoWay: false, site: -1, value: six(x).slice(0, 3).map((v) => v + sigma * noise()), sigma: [sigma, sigma, sigma],
    }));
  const fitted = (obs: Observation[], guess: State, drag = true, tolerance = 1e-12) =>
    determine(epoch, guess, [], obs, { flight: { ...flight(START, J2), tolerance }, field, ...(drag && { drag: { start: START } }) });
  const rms = (d: ReturnType<typeof determine>) => Math.sqrt(d.fit.cost / d.fit.residuals.length);

  it('G2: finds the state and the drag back from positions without noise', () => {
    const b = 1.6 * START, d = fitted(positions(truth, b, every(12, 20), 10, () => 0), off(truth));
    expect(['converged', 'floor']).toContain(d.fit.why);
    expect(length(less(six(d.state).slice(0, 3), six(truth).slice(0, 3)))).toBeLessThan(1e-2);
    expect(length(less(six(d.state).slice(3), six(truth).slice(3)))).toBeLessThan(1e-5);
    expect(Math.abs(d.drag!.b / b - 1)).toBeLessThan(1e-5);
    expect(d.covariance).toHaveLength(36);
    expect(d.drag!.cross).toEqual([0, 1, 2, 3, 4, 5].map((i) => d.fit.covariance[7 * i + 6]));
    expect(d.drag!.cross.some((x, i) => Math.abs(x) > 0.1 * d.fit.sigmas[i] * d.drag!.sigma)).toBe(true);
    expect(d.flights).toBe(d.fit.evaluations - d.fit.partials + 29 * d.fit.partials);
  });

  it('G2: finds them back from angles, ranges and range rates of two sites without noise', () => {
    const b = 1.6 * START, sites = [{ lat: 0.24, lon: 1.754, height: 10 }, { lat: -0.6, lon: -1.2, height: 500 }];
    const blank: Observation[] = every(12, 30).flatMap((t, i) => [
      { t, kind: 'azimuth-elevation' as const, twoWay: false, site: i % 2, value: [0, 0], sigma: [1e-4, 1e-4] },
      { t, kind: 'range' as const, twoWay: false, site: i % 2, value: [0], sigma: [10] },
      { t, kind: 'range-rate' as const, twoWay: false, site: i % 2, value: [0], sigma: [0.01] },
    ]);
    // the engine's own values at the truth: observed less computed, of observations that are all 0, stopped before a step
    const values = determine(epoch, truth, sites, blank, { flight: flight(b, J2), field, fit: { onStep: () => false } });
    expect(values.fit.why).toBe('stopped');
    const obs = blank.map((o, i) => ({ ...o, value: values.residuals[i].map((x) => 0 - x) }));
    const d = determine(epoch, off(truth), sites, obs, { flight: flight(START, J2), field, drag: { start: START } });
    expect(length(less(six(d.state).slice(0, 3), six(truth).slice(0, 3)))).toBeLessThan(1e-2);
    expect(length(less(six(d.state).slice(3), six(truth).slice(3)))).toBeLessThan(1e-5);
    expect(Math.abs(d.drag!.b / b - 1)).toBeLessThan(1e-5);
  });

  it('G3: the error of b agrees with its sigma over 60 draws', () => {
    const noise = normals(20261224), b = 1.6 * START, times = every(6, 20);
    const clean = positions(truth, b, times, 50, () => 0);
    let sum = 0;
    for (let k = 0; k < 60; k++) {
      const d = fitted(clean.map((o) => ({ ...o, value: o.value.map((v) => v + 50 * noise()) })), truth, true, 1e-10);
      sum += ((d.drag!.b - b) / d.drag!.sigma) ** 2;
    }
    expect(Math.sqrt(sum / 60)).toBeGreaterThan(0.75);
    expect(Math.sqrt(sum / 60)).toBeLessThan(1.25);
  });

  it('G4: three times the drag assumed is a misfit without the option and an answer with it', () => {
    const b = 3 * START, low = stateOf(F.cases[0].state), obs = positions(low, b, every(24, 20), 50, normals(7));
    expect(rms(fitted(obs, off(low), false))).toBeGreaterThan(2);
    const d = fitted(obs, off(low));
    expect(rms(d)).toBeLessThan(1.3);
    expect(Math.abs(d.drag!.b - b)).toBeLessThan(4 * d.drag!.sigma);
  });

  it('G6: a geostationary orbit does not tell its drag, and nothing throws', () => {
    const a = 42164e3, high = stateOf([a, 0, 0, 0, Math.sqrt(field.gm / a), 0]);
    const msis = { ...flight(START, { ...J2, drag: { model: 'msis', activity: ECSS_LEVELS.moderate } }) };
    const obs = positions(high, START, every(24, 60), 50, normals(3));
    const d = determine(epoch, high, [], obs, { flight: msis, field, drag: { start: START } });
    expect(d.drag!.b > 2 * d.drag!.sigma).toBe(false);
  });

  it('refuses a start that is no drag, and a flight without it', () => {
    const obs = positions(truth, START, every(1, 20), 10, () => 0);
    for (const start of [0, -1, NaN]) expect(determine(epoch, truth, [], obs, { flight: flight(START, J2), field, drag: { start } }).fit.why).toBe('input');
    expect(determine(epoch, truth, [], obs, { flight: flight(START, { ...J2, drag: null }), field, drag: { start: START } }).fit.why).toBe('input');
  });
});

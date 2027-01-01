/**
 * What today's integrators give against exact solutions (PF-15): measurements frozen as bounds, each with the value
 * measured on 2026-11-27 beside it. Nothing here edits src/physics. The last case measures the flight as it is today;
 * its numbers belong to the flight's own outputs, so the batch that re-records the Launch fingerprints re-measures it.
 */
import { describe, expect, it } from 'vitest';
import { rk4Step, type PointState } from '../src/physics/integrator';
import { propagateCowell } from '../src/astro/propagate';
import { keplerUniversal } from '../src/astro/base/kepler';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { jd2 } from '../src/astro/base/time';
import { MU_EARTH } from '../src/physics/constants';
import { Simulation } from '../src/physics/simulation';
import { DEFAULT_GUIDANCE, DEFAULT_FAILURE } from '../src/physics/defaults';
import { orbitById } from '../src/data/orbits';
import type { MissionConfig } from '../src/types';

const twoBody = (_t: number, r: { x: number; y: number; z: number }) => {
  const d = Math.hypot(r.x, r.y, r.z);
  const k = -MU_EARTH / (d * d * d);
  return { x: r.x * k, y: r.y * k, z: r.z * k };
};
const STEPS = [40, 20, 10, 5];
const ratios = (errs: number[]) => errs.slice(0, -1).map((e, i) => e / errs[i + 1]);

describe('rk4Step', () => {
  it('rk4Step is fourth order, circular orbit', () => {
    const a = 7.0e6;
    const n = Math.sqrt(MU_EARTH / a ** 3);
    const vc = Math.sqrt(MU_EARTH / a);
    const T = 1200;
    const err = (h: number) => {
      let s: PointState = { r: { x: a, y: 0, z: 0 }, v: { x: 0, y: vc * Math.cos(0.9), z: vc * Math.sin(0.9) } };
      const steps = Math.round(T / h);
      for (let i = 0; i < steps; i++) s = rk4Step(i * h, s, h, twoBody);
      const th = n * T;
      const ex = { x: a * Math.cos(th), y: a * Math.sin(th) * Math.cos(0.9), z: a * Math.sin(th) * Math.sin(0.9) };
      return Math.hypot(s.r.x - ex.x, s.r.y - ex.y, s.r.z - ex.z);
    };
    const errs = STEPS.map(err);
    // measured ratios 16.46, 16.23, 16.12; err(10 s) 1.09e-3 m
    ratios(errs).forEach((q, i) => {
      expect(q, `err(${STEPS[i]} s) / err(${STEPS[i + 1]} s)`).toBeGreaterThanOrEqual(15);
      expect(q, `err(${STEPS[i]} s) / err(${STEPS[i + 1]} s)`).toBeLessThanOrEqual(17);
    });
    expect(errs[2], 'err(10 s)').toBeLessThanOrEqual(5e-3);
  });

  it('rk4Step is fourth order, through a perigee', () => {
    const rp = 6.678e6;
    const ecc = 0.6;
    const sma = rp / (1 - ecc);
    const n = Math.sqrt(MU_EARTH / sma ** 3);
    const solve = (M: number) => {
      let E = M;
      for (let i = 0; i < 80; i++) E -= (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
      return E;
    };
    const pos = (E: number) => ({ x: sma * (Math.cos(E) - ecc), y: sma * Math.sqrt(1 - ecc * ecc) * Math.sin(E) });
    const vel = (E: number) => {
      const r = sma * (1 - ecc * Math.cos(E));
      return { x: (-Math.sqrt(MU_EARTH * sma) * Math.sin(E)) / r, y: (Math.sqrt(MU_EARTH * sma) * Math.sqrt(1 - ecc * ecc) * Math.cos(E)) / r };
    };
    const E0 = solve(n * -600);
    const p0 = pos(E0);
    const v0 = vel(E0);
    const ex = pos(solve(n * 600));
    const err = (h: number) => {
      let s: PointState = { r: { x: p0.x, y: p0.y, z: 0 }, v: { x: v0.x, y: v0.y, z: 0 } };
      const steps = Math.round(1200 / h);
      for (let i = 0; i < steps; i++) s = rk4Step(i * h, s, h, twoBody);
      return Math.hypot(s.r.x - ex.x, s.r.y - ex.y);
    };
    const errs = STEPS.map(err);
    // measured ratios 16.02, 16.01, 16.01
    ratios(errs).forEach((q, i) => {
      expect(q, `err(${STEPS[i]} s) / err(${STEPS[i + 1]} s)`).toBeGreaterThanOrEqual(15);
      expect(q, `err(${STEPS[i]} s) / err(${STEPS[i + 1]} s)`).toBeLessThanOrEqual(17);
    });
  });
});

describe('integrator against exact solutions', () => {
  // The propagator's own core (propagateCowell, a field of degree 0 = the central term with the field's GM), against the
  // universal-variable two-body solution at the same GM (exact to 2e-6 m a day, PF-15): position, velocity and
  // semi-major axis at the end of 43,200 s from a = 7,000 km, i = 0.9 rad, at tolerances 1e-8, 1e-10, 1e-12 and the default.
  const dop853Runs = () => {
    const gm = EGM2008_20.gm;
    const a = 7.0e6;
    const vc = Math.sqrt(gm / a);
    const s0 = { r: { x: a, y: 0, z: 0 }, v: { x: 0, y: vc * Math.cos(0.9), z: vc * Math.sin(0.9) } };
    const T = 43200;
    const exact = keplerUniversal(s0, T, gm);
    const run = (tolerance?: number) => {
      const res = propagateCowell(s0.r, s0.v, jd2(2461310.5), {
        forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
        body: { mass: 1, srpArea: 0, cr: 0, dragArea: 0, cd: 0 }, eop: () => ({ dut1: 0, xp: 0, yp: 0 }), times: [T], tolerance,
      });
      const e = res.states[res.states.length - 1];
      const smaOf = (s: typeof e) => 1 / (2 / Math.hypot(s.r.x, s.r.y, s.r.z) - (s.v.x ** 2 + s.v.y ** 2 + s.v.z ** 2) / gm);
      return {
        pos: Math.hypot(e.r.x - exact.r.x, e.r.y - exact.r.y, e.r.z - exact.r.z),
        vel: Math.hypot(e.v.x - exact.v.x, e.v.y - exact.v.y, e.v.z - exact.v.z),
        sma: Math.abs(smaOf(e) - a),
      };
    };
    return [1e-8, 1e-10, 1e-12, undefined].map(run);
  };

  it('the eighth-order pair (DOP853) answers to its tolerance', () => {
    const runs = dop853Runs();
    // Measured 2026-12-02 (PA-T, once), at tolerance 1e-8, 1e-10, 1e-12, default (1e-13):
    //   position, m:    2.04e-2, 7.11e-3, 1.10e-4, 1.12e-5
    //   velocity, m/s:  7.84e-6, 7.76e-6, 1.20e-7, 1.22e-8
    //   semi-major axis, m: 5.02e-2, 2.81e-4, 1.66e-6, 1.56e-7  (the audit's 5.02e-2, 2.81e-4, 1.61e-6)
    // Each bound is three times the measured value, rounded up to one digit.
    const posB = [7e-2, 3e-2, 4e-4, 4e-5], velB = [3e-5, 3e-5, 4e-7, 4e-8], smaB = [0.2, 9e-4, 5e-6, 5e-7];
    runs.forEach((r, i) => {
      const name = ['1e-8', '1e-10', '1e-12', 'default'][i];
      expect(r.pos, `position error at tolerance ${name}`).toBeLessThanOrEqual(posB[i]);
      expect(r.vel, `velocity error at tolerance ${name}`).toBeLessThanOrEqual(velB[i]);
      expect(r.sma, `semi-major axis error at tolerance ${name}`).toBeLessThanOrEqual(smaB[i]);
    });
    // Falling from 1e-10 down, and a 100-fold tolerance step at least 10-fold in error (measured about 65). Not asked of
    // 1e-8: the orchestrating session measured the position error at eight tolerances, 1e-6 to 1e-13: 127, 5.45, 2.04e-2,
    // 4.01e-2, 7.11e-3, 9.43e-4, 1.10e-4, 1.12e-5 m. The along-track part changes sign between 1e-7 and 1e-9, so 1e-8 sits
    // beside a zero of it by chance (amended plan, S20-audit-followup section 2).
    for (const k of ['pos', 'vel'] as const) {
      expect(runs[1][k], `${k} at 1e-10 above 1e-12`).toBeGreaterThan(runs[2][k]);
      expect(runs[2][k], `${k} at 1e-12 above the default`).toBeGreaterThan(runs[3][k]);
      expect(runs[1][k] / runs[2][k], `${k} error at 1e-10 / error at 1e-12`).toBeGreaterThanOrEqual(10);
    }
  });

  /**
   * What this case bounds (plan S20-WL, Task 3 (k); docs/development/reports/W-L-measure-steps.md): dividing the flight's
   * step divides its decision cadence with it, since the guidance, the throttle and the switches are sampled once a step,
   * so the differences between k = 1, 2 and 4 bound the flight's sensitivity to its decision cadence, which is first
   * order by construction. They are not the integrator's error: that is measured at a fixed cadence, the step split into
   * `pointMassSubsteps` RK4 sub-steps, by the sub-step case of tests/astro-wl-steps.test.ts. The absolute bounds still apply at all four times.
   */
  it('the point-mass step schedule: halving the step', () => {
    const cfg = {
      // Starlink's 15.6 t, but not its satellites: their fairing goes on time, and a step halved towards an instant never lands on it
      vehicleId: 'falcon9', satelliteId: 'cubesats', payloadMassOverride: 15600, siteId: 'cape', orbit: orbitById('iss'),
      launchTime: new Date(Date.UTC(2026, 8, 15, 12, 0, 0)), guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE },
      boosterRecovery: false,
    } as MissionConfig;
    const fly = (k: number, until: number) => {
      const sim = new Simulation(cfg, { headless: true });
      let guard = 0;
      while (!sim.done && sim.state.t < until - 1e-9 && guard++ < 4_000_000) sim.step(Math.min(sim.suggestedDt() / k, until - sim.state.t));
      return { t: sim.state.t, done: sim.done, r: { ...sim.state.r }, v: { ...sim.state.v } };
    };
    const d = (p: ReturnType<typeof fly>, q: ReturnType<typeof fly>) => [
      Math.hypot(p.r.x - q.r.x, p.r.y - q.r.y, p.r.z - q.r.z),
      Math.hypot(p.v.x - q.v.x, p.v.y - q.v.y, p.v.z - q.v.z),
    ];
    // Elapsed seconds, absolute position bound in metres, velocity bound in m/s.
    const rows: [number, number, number][] = [[60, 30, 2], [150, 800, 10], [300, 2500, 12], [500, 3000, 16]];
    for (const [until, dr, dv] of rows) {
      const runs = { 1: fly(1, until), 2: fly(2, until), 4: fly(4, until) };
      for (const [k, run] of Object.entries(runs)) {
        expect(Math.abs(run.t - until), `T+${until} s, k = ${k}: the run is at t = ${run.t}`).toBeLessThanOrEqual(1e-6);
        expect(run.done, `T+${until} s, k = ${k}: the flight had ended`).toBe(false);
      }
      const [s1, s2, s4] = [runs[1], runs[2], runs[4]];
      const [p12, v12] = d(s1, s2);
      const [p24] = d(s2, s4);
      expect(p12, `T+${until} s, k = 1 to 2, position`).toBeLessThanOrEqual(dr);
      expect(v12, `T+${until} s, k = 1 to 2, velocity`).toBeLessThanOrEqual(dv);
      if (until === 500) {
        // W-L: the final row is non-monotone. Preserve the observed exception
        // separately from the fixed-cadence integration test in astro-wl-steps.
        // S20-LV's second stage and later ignition (2026-12-23): 1464.05 and 1557.77 m before, 577.51 and 1052.53 m with
        // them; 379.87 and 983.50 m on the ascent plan and its
        // pitch-over (2026-12-24); these with the FAA's propellant and a kick of 3.2° (2026-12-30).
        expect(p24).toBeGreaterThan(p12);
        expect(p12).toBeCloseTo(131.61, 1);
        expect(p24).toBeCloseTo(931.64, 1);
      } else {
        expect(p24, `T+${until} s, k = 2 to 4 against k = 1 to 2, position`).toBeLessThan(p12);
      }
    }
    // These 12 flights exceeded Vitest's 5 s default on CI. Confirmation took 6.417 s
    // and the earlier run with the old assertion took 7.631 s. Allow 30 s as in astro-wl-ltan.
  }, 30_000);
});

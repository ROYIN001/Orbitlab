/**
 * `astro-wl: one angle, one rate` (plan S20-WL, Task 1; group (a): the Earth's angle with the table). The flight has one
 * Earth angle, the flight's Earth's:
 *   - `earth.angle(t)` at t = 30 h is GMST-82 of UT1, `gmst1982(utcToUt1(earth.utc(t), earth.eop(t).dut1))` of the base,
 *     bit for bit (at the fleet's lift-off, inside the table, and at Vostok-1's, before it, where UT1 is UTC);
 *   - a point-mass `Simulation`'s `state.theta` and `siderealAngle()` are `earth.angle(state.t)` bit for bit, at every
 *     step end from the clock's start (T-10 s) to T+600 s, and the plan's `gmst0` is `earth.angle(0)` (the interface:
 *     "plan.gmst0 stays, as flightEarth(jd0, data).angle(0)").
 * It fails today: the flight carries two rates (`gmst0 + OMEGA_EARTH t` in the state, `gmst` of the Julian date in
 * `siderealAngle`), and the module does not exist yet. The deliberate break: `gmst0 + OMEGA_EARTH t` put back.
 */
import { describe, expect, it } from 'vitest';
import { flightEarth, type FlightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { gmst1982 } from '../src/astro/base/frames';
import { utcToUt1, type Jd2 } from '../src/astro/base/time';
import { Simulation } from '../src/physics/simulation';
import { julianDate } from '../src/physics/orbital';
import { orbitById } from '../src/data/orbits';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE } from '../src/physics/defaults';
import type { MissionConfig } from '../src/types';

/** The fleet's lift-off, 2026-09-15 12:00 UTC (tests/fleet-harness.ts's LAUNCH_TIME), inside the committed table. */
const LIFTOFF = new Date(Date.UTC(2026, 8, 15, 12, 0, 0));
/** Vostok-1's, 1961-04-12 06:07 UTC: before 2019, zero orientation. */
const VOSTOK = new Date(Date.UTC(1961, 3, 12, 6, 7, 0));

describe('astro-wl: one angle, one rate', () => {
  it('earth.angle(t) at t = 30 h is GMST-82 of UT1 from the table, bit for bit', () => {
    const t = 30 * 3600;
    for (const [when, dated] of [[LIFTOFF, true], [VOSTOK, false]] as const) {
      const earth: FlightEarth = flightEarth(julianDate(when), FLIGHT_DATA);
      const utc: Jd2 = earth.utc(t);
      const e = earth.eop(t);
      // the table is read there (UT1 - UTC is not zero), and before 2019 it is not (UT1 = UTC)
      expect(e.quality).toBe(dated ? 'data' : 'none');
      expect(e.dut1 !== 0).toBe(dated);
      const want = gmst1982(utcToUt1(utc, e.dut1));
      expect(Object.is(earth.angle(t), want), `${when.toISOString()}: ${earth.angle(t)} against ${want}`).toBe(true);
      expect(want >= 0 && want < 2 * Math.PI).toBe(true);
    }
  });

  it('a point-mass flight\'s state.theta and siderealAngle() are earth.angle(state.t), bit for bit, to T+600 s', () => {
    const cfg: MissionConfig = {
      vehicleId: 'falcon9', satelliteId: 'starlink', siteId: 'cape', orbit: orbitById('iss'), launchTime: LIFTOFF,
      guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false,
    };
    const sim = new Simulation(cfg, { headless: true });
    expect(sim.rigidRuntime, 'point mass').toBeFalsy();
    const earth: FlightEarth = sim.earth;
    expect(earth.jd0).toBe(julianDate(cfg.launchTime));
    expect(Object.is(sim.plan.gmst0, earth.angle(0)), 'plan.gmst0').toBe(true);
    const misses: string[] = [];
    const check = () => {
      const t = sim.state.t, want = earth.angle(t);
      if (!Object.is(sim.state.theta, want)) misses.push(`state.theta at t ${t}: ${sim.state.theta} against ${want}`);
      if (!Object.is(sim.siderealAngle(), want)) misses.push(`siderealAngle() at t ${t}: ${sim.siderealAngle()} against ${want}`);
    };
    check();
    let steps = 0;
    while (sim.state.t < 600 && !sim.isFailed() && steps++ < 100_000) { sim.step(sim.suggestedDt()); check(); }
    expect(sim.state.t).toBeGreaterThanOrEqual(600);
    expect(sim.state.liftoff).toBe(true);
    expect({ differing: misses.length, first: misses.slice(0, 5) }).toEqual({ differing: 0, first: [] });
  });
});

/**
 * W-O's propagator (src/astro/propagate), checks added after the independent review of the module. Written through
 * the public interface of docs/development/plan/S20-WO.md, section 7, Task 1 ("The interface"): the core's
 * `propagateCowell` with its `CowellOptions`, and the front's `propagate`.
 *
 * - `cowell: edges are located late in a long run`: a bug test. Edges are located to a fixed 1e-7 s on times counted
 *   in seconds after the epoch; from 2^29 s (about 17.01 years) neighbouring doubles are more than 1e-7 s apart, so a
 *   bisection to 1e-7 s cannot end there. The case runs a cheap orbit that crosses the Earth's shadow to 20 years.
 *   On the module as the review found it the run does not return: a hang inside one synchronous call, which the
 *   runner's timeout cannot stop. Run it alone under a time limit:
 *   `timeout 120 npx vitest run tests/astro-propagate-checks2.test.ts -t "located late"`.
 * - `cowell: steps are cut at the shadow's edges`: radiation on with a pressure of 1e-30 N/m² leaves the forces as
 *   they are with radiation off, so only the cuts at the shadow's edges can add steps.
 * - `cowell: the re-entry stop ends the run there`: `downState` at 60 km, and no state past `lifetime`.
 * - `cowell: the environment option is read`: the default is 'interpolated', and 'exact' is another path.
 * - `front: the Cowell path and its switches`: the front's `j2` alone is the core's field { 2, 0 }; `j3j4` alone is a
 *   field of its own; `onProgress` returning false ends the run; `recordShadow` and `onState` on the core.
 *
 * Metres, metres per second, seconds, radians; dates in two parts (UTC).
 */
import { describe, expect, it } from 'vitest';
import { elementsOf, gcrfToTemeState, propagate, propagateCowell, temeToGcrfState } from '../src/astro/propagate';
import { sunState } from '../src/astro/base/sun-moon';
import { jd2, utcToTt, type Jd2 } from '../src/astro/base/time';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import type { State } from '../src/astro/base/frames';
import type { V3 as Vec3 } from '../src/astro/base/geodesy';
import {
  REFERENCE_CONSTANTS, bodyOf, dist, levelForces, norm, orbit, referenceEop, stateOf, statesOf, timesOf, vec,
  type Body, type CowellRun, type EopAt, type Forces, type Trajectory,
} from './fixtures/astro/propagate/pf16-cases';

const DATUM = 6378137;   // the re-entry datum and the heights' sphere (S20-WO §7, "The re-entry stop")
const YEAR = 365.25 * 86400;
const zeroEop: EopAt = () => ({ dut1: 0, xp: 0, yp: 0 });
const NEW_YEAR: Jd2 = jd2(2461041.5);   // 2026-01-01 00:00 UTC
const cross = (a: Vec3, b: Vec3): Vec3 => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const scale = (k: number, a: Vec3): Vec3 => vec(k * a.x, k * a.y, k * a.z);
const unit = (a: Vec3): Vec3 => scale(1 / norm(a), a);

describe('W-O propagator, checks after the review', () => {
  it('cowell: edges are located late in a long run', { timeout: 600_000 }, () => {
    // An orbit of radius 7e8 m in the plane of the Sun's apparent motion, retrograde, two-body with the Sun and
    // radiation: the Sun's force lies in that plane, so the orbit stays in it, and the line behind the Earth from the
    // Sun lies in it too, so the orbit passes through the shadow once in each turn relative to the Sun (about 60
    // days). Retrograde, because at this radius (0.47 of the Earth's Hill radius, 1.5e9 m) a prograde orbit is
    // pulled away by the Sun. Checked before the case was written, with a fixed-step Runge-Kutta of the same forces
    // (the Sun from the base's `sunState`, radiation 1361/c with a cylindrical shadow of radius 6,378,137 m), at 3,600 s
    // and 1,800 s, with radiation and without: the radius stays within 6.87e8 to 8.25e8 m, the distance from the
    // plane within 3.6e4 m, and the cylinder is entered 118 times in 20 years, 17 of them after 17.1 years (17.25 to
    // 19.97 years). Its period is about 67 days, so the run is about 110 turns.
    const s0 = sunState(utcToTt(NEW_YEAR));
    const pole = unit(cross(s0.r, s0.v));
    const u = unit(cross(pole, cross(vec(1, 0, 0), pole)));   // the x axis put in that plane
    const w = cross(pole, u);
    const R = 7e8, speed = Math.sqrt(EGM2008_20.gm / R);
    const r0 = scale(R, u), v0 = scale(-speed, w);
    const forces: Forces = { field: { degree: 0, order: 0 }, sun: true, moon: false, radiation: true, drag: null };
    const body: Body = { mass: 1000, srpArea: 10, cr: 1.3, dragArea: 10, cd: 2.2 };
    const times = Array.from({ length: 21 }, (_, k) => k * YEAR);
    const run: CowellRun = propagateCowell(r0, v0, NEW_YEAR, { forces, body, eop: zeroEop, times, recordShadow: true });
    // reaching this line is the first assertion: the run ended
    expect(run.states).toHaveLength(times.length);
    const late = run.shadowEvents.filter((e) => e.t > 17.1 * YEAR);
    console.log(`20 years at 7e8 m: ${run.steps} steps, ${run.shadowEvents.length} shadow events, ${late.length} after 17.1 years`);
    expect(late.length, 'shadow events after 17.1 years').toBeGreaterThan(0);
    run.shadowEvents.forEach((e, k) => {
      expect(Number.isFinite(e.t), `event ${k} time`).toBe(true);
      if (k > 0) expect(e.t, `event ${k} after event ${k - 1}`).toBeGreaterThan(run.shadowEvents[k - 1].t);
    });
  });

  it("cowell: steps are cut at the shadow's edges", { timeout: 600_000 }, () => {
    for (const name of ['geostationary', 'station', 'transfer']) {
      const o: Trajectory = orbit(name);
      const s = stateOf(statesOf(o, 'D')[0]);
      const run = (forces: Forces, radiationPressure: number): CowellRun => propagateCowell(s.r, s.v, o.epoch.utcJd, {
        forces, body: bodyOf(o), constants: { ...REFERENCE_CONSTANTS, radiationPressure }, eop: referenceEop, times: timesOf(o),
      });
      const off = run(levelForces(o, 'D'), REFERENCE_CONSTANTS.radiationPressure);
      const on = run({ ...levelForces(o, 'D'), radiation: true }, 1e-30);
      console.log(`${name.padEnd(14)} level D: ${off.steps} steps with radiation off, ${on.steps} with it on at 1e-30 N/m^2 (${on.steps - off.steps} more); ${on.shadowEvents.length} shadow events`);
      expect(on.shadowEvents.length, `${name}: shadow events`).toBeGreaterThan(0);
      expect(on.steps - off.steps, `${name}: steps added by the cuts`).toBeGreaterThanOrEqual(on.shadowEvents.length / 2);
    }
  });

  it('cowell: the re-entry stop ends the run there', { timeout: 600_000 }, () => {
    const o = orbit('station');
    const s0 = stateOf(statesOf(o, 'A')[0]);
    const forces: Forces = { ...levelForces(o, 'G'), drag: { model: 'exponential', rho0: 1e-9, h0: 400e3, scaleHeight: 60e3 } };
    const times = Array.from({ length: 30 * 24 + 1 }, (_, k) => k * 3600);
    const down: CowellRun = propagateCowell(s0.r, s0.v, o.epoch.utcJd, {
      forces, body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times, stop: 'reentry',
    });
    expect(down.lifetime, 'comes down within 30 days').not.toBeNull();
    expect(down.downState, 'the state at the stop').not.toBeNull();
    const lifetime = down.lifetime!;
    const h = norm(down.downState!.r) - DATUM;
    const before = times.filter((t) => t <= lifetime).length;
    console.log(`station, rho0 1e-9 kg/m^3: lifetime ${lifetime.toFixed(4)} s; downState ${h.toFixed(6)} m above ${DATUM} m; ${down.states.length} states, ${before} times at or before the lifetime`);
    expect(Math.abs(h - 60e3), 'downState at 60 km').toBeLessThanOrEqual(1);
    expect(down.states.length, 'no state past the lifetime').toBe(before);
  });

  it('cowell: the environment option is read', { timeout: 600_000 }, () => {
    const o = orbit('station');
    const s = stateOf(statesOf(o, 'D')[0]);
    const end = (environment?: 'interpolated' | 'exact'): State => {
      const r: CowellRun = propagateCowell(s.r, s.v, o.epoch.utcJd, {
        forces: levelForces(o, 'D'), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times: timesOf(o),
        ...(environment === undefined ? {} : { environment }),
      });
      return r.states[r.states.length - 1];
    };
    const byDefault = end(), interpolated = end('interpolated'), exact = end('exact');
    const dDefault = dist(byDefault.r, interpolated.r), dExact = dist(interpolated.r, exact.r);
    console.log(`station D end positions: default to 'interpolated' ${dDefault.toExponential(3)} m, 'interpolated' to 'exact' ${dExact.toExponential(3)} m`);
    expect(dDefault, "the default is 'interpolated'").toBe(0);
    expect(dExact, "'exact' is another path").toBeGreaterThan(0);
  });

  describe('front: the Cowell path and its switches', () => {
    // a 500 km circular orbit at 51.6 degrees, TEME of 2026-01-01 00:00 UTC; one day, 24 samples
    const GM = EGM2008_20.gm, INC = 51.6 * Math.PI / 180;
    const rN = DATUM + 500e3, vN = Math.sqrt(GM / rN);
    const r0: [number, number, number] = [rN, 0, 0];
    const v0: [number, number, number] = [0, vN * Math.cos(INC), vN * Math.sin(INC)];
    const DURATION = 86400, SAMPLES = 24;
    const spacecraft = { mass: 1000, area: 10, cd: 2.2, cr: 1.3 };
    const activity = { f107: 150, f107a: 150, ap: 15 };
    const body: Body = { mass: spacecraft.mass, srpArea: spacecraft.area, cr: spacecraft.cr, dragArea: spacecraft.area, cd: spacecraft.cd };
    interface Sample { t: number; a: number; e: number; i: number; raan: number; argp: number; perigeeAlt: number; apogeeAlt: number }
    const front = (j2: boolean, j3j4: boolean, onProgress?: (f: number) => boolean | void) => propagate(r0, v0, NEW_YEAR, {
      method: 'cowell', state: 'osculating', duration: DURATION, samples: SAMPLES,
      forces: { j2, j3j4, drag: false, sun: false, moon: false, srp: false, activity }, spacecraft,
      ...(onProgress ? { onProgress } : {}),
    });
    const last = (s: Sample[]): Sample => s[s.length - 1];
    const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
    /**
     * How far apart two element sets put the orbit, in metres: the parts of a position the samples carry (they hold
     * no anomaly): a; a times the eccentricity vector in the plane, (e cos ω, e sin ω); a times the inclination; a
     * sin i times the node; and the two heights.
     */
    const apart = (p: Omit<Sample, 't'>, q: Omit<Sample, 't'>): number => Math.max(
      Math.abs(p.a - q.a),
      p.a * Math.hypot(p.e * Math.cos(p.argp) - q.e * Math.cos(q.argp), p.e * Math.sin(p.argp) - q.e * Math.sin(q.argp)),
      p.a * Math.abs(p.i - q.i),
      p.a * Math.sin(p.i) * Math.abs(wrap(p.raan - q.raan)),
      Math.abs(p.perigeeAlt - q.perigeeAlt), Math.abs(p.apogeeAlt - q.apogeeAlt),
    );
    const coreTimes = Array.from({ length: SAMPLES + 1 }, (_, k) => k * DURATION / SAMPLES);
    const s0Gcrf = (): State => temeToGcrfState({ r: vec(r0[0], r0[1], r0[2]), v: vec(v0[0], v0[1], v0[2]) }, NEW_YEAR, zeroEop);

    it('j2 alone is the core\'s field { 2, 0 }', { timeout: 600_000 }, () => {
      const got = front(true, false);
      expect(got.lifetime).toBeNull();
      expect(got.samples).toHaveLength(SAMPLES + 1);
      const end = last(got.samples);
      expect(end.t).toBe(DURATION);
      // the core as the plan says the front calls it: the state turned to GCRF at the epoch, times k * duration /
      // samples, the stop at 60 km, no shadow record; the end state turned back with the epoch's matrix
      const s = s0Gcrf();
      const core: CowellRun = propagateCowell(s.r, s.v, NEW_YEAR, {
        forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
        body, eop: zeroEop, times: coreTimes, stop: 'reentry', recordShadow: false,
      });
      expect(core.states).toHaveLength(SAMPLES + 1);
      const teme = gcrfToTemeState(core.states[SAMPLES], NEW_YEAR, zeroEop);
      const el = elementsOf([teme.r.x, teme.r.y, teme.r.z], [teme.v.x, teme.v.y, teme.v.z]);
      const want = { ...el, perigeeAlt: el.a * (1 - el.e) - DATUM, apogeeAlt: el.a * (1 + el.e) - DATUM };
      const d = apart(end, want);
      console.log(`front j2 alone against the core's field { 2, 0 }: end sample ${d.toExponential(3)} m apart (${got.steps} and ${core.steps} steps)`);
      expect(d).toBeLessThanOrEqual(1e-6);
    });

    it('j3j4 alone runs, and is neither j2 alone nor both', { timeout: 600_000 }, () => {
      const alone = front(false, true), j2 = front(true, false), both = front(true, true);
      expect(alone.lifetime).toBeNull();
      expect(alone.samples).toHaveLength(SAMPLES + 1);
      const toJ2 = apart(last(alone.samples), last(j2.samples)), toBoth = apart(last(alone.samples), last(both.samples));
      console.log(`front j3j4 alone: end sample ${toJ2.toExponential(3)} m from j2 alone, ${toBoth.toExponential(3)} m from both`);
      expect(toJ2).toBeGreaterThan(1e-6);
      expect(toBoth).toBeGreaterThan(1e-6);
    });

    it('onProgress returning false ends the run', { timeout: 600_000 }, () => {
      let calls = 0;
      const got = front(true, false, (f) => { calls++; return f >= 0.5 ? false : undefined; });
      console.log(`front, onProgress false from half the span: ${calls} calls, ${got.samples.length} samples of ${SAMPLES + 1}, last at ${last(got.samples).t} s`);
      expect(calls).toBeGreaterThan(0);
      expect(got.lifetime).toBeNull();
      expect(got.samples.length).toBeLessThan(SAMPLES + 1);
    });

    it('recordShadow and onState on the core', { timeout: 600_000 }, () => {
      // the orbit is eclipsed: the Sun is 27.7 degrees from its plane at the epoch, and from 500 km the Earth's disc
      // reaches 68 degrees from the nadir, so each turn passes behind the Earth
      const sun = unit(sunState(utcToTt(NEW_YEAR)).r);
      const s = s0Gcrf();
      const beta = Math.asin(Math.abs(dot(sun, unit(cross(s.r, s.v)))));
      expect(beta, 'the Sun from the orbit plane, below the limb angle').toBeLessThan(Math.asin(DATUM / rN));
      const forces: Forces = { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: true, drag: null };
      const run = (recordShadow: boolean, onState?: (k: number, st: State) => boolean | void): CowellRun =>
        propagateCowell(s.r, s.v, NEW_YEAR, { forces, body, eop: zeroEop, times: coreTimes, recordShadow, ...(onState ? { onState } : {}) });
      const without = run(false), withIt = run(true);
      console.log(`core, radiation on: ${without.shadowEvents.length} events with recordShadow false, ${withIt.shadowEvents.length} with it true (beta ${(beta * 180 / Math.PI).toFixed(2)} deg)`);
      expect(without.shadowEvents).toHaveLength(0);
      expect(withIt.shadowEvents.length).toBeGreaterThan(0);
      const K = 5;
      const ended = run(false, (k) => (k === K ? false : undefined));
      expect(ended.states).toHaveLength(K + 1);
    });
  });
});

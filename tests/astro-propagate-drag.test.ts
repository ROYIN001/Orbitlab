/**
 * PA-R (docs/development/plan/S20-audit-followup.md, section 4): the propagator's NRLMSISE-00 drag against an
 * independent reference, each case inside its budget row of docs/development/reports/PA-R-drag-reference.md, which
 * was committed with the fixtures before the app's code was run on any of them.
 *
 * - (a) the app's `msisDensity` at the 400 points of tests/fixtures/astro/drag/msis-density.json against both
 *   references (the NRL Fortran through pymsis, the C release through nrlmsise00): within three times the two
 *   references' own largest difference;
 * - (a2) the port's fidelity to the C version (added in the review round): msisDensity within 1e-12 of the C
 *   package at the 400 points, a check of the port against the code it descends from, not an independent witness;
 * - (a3) the app's msisInputEarthFixed at 40 Earth-fixed points (pyerfa's positions) against every field of the
 *   reference's input (added in the review round);
 * - (b) the Cowell core (`propagateCowell`) on level H (PF-16's level D and NRLMSISE-00 drag at ECSS moderate
 *   activity) for `station` and `transfer` against Orekit (orekit-drag.json): the end state within the row's position
 *   and velocity bounds, every stored hour within the position bound;
 * - (c) the Cowell core's lifetimes of the five objects of orekit-drag.json (`stop: 'reentry'`, whose `lifetime` is
 *   the instant the distance from the centre less 6,378,137 m falls below 60 km) against Orekit's, within three times
 *   the density ingredient times the lifetime plus one revolution;
 * - (d) a regression pin, and nothing more: C01 and C02 of tests/fixtures/astro/propagate/lifetimes.json through the
 *   front as the app's callers run them, at 1e-4 relative of the app's own recorded 95.557 d and 33.242 d.
 *
 * The core is given the reference's state in GCRF, its epoch, its Earth orientation (the hourly table of the fixture,
 * linear between entries), the Sun's and the Moon's GM of the reference's data set, and its spacecraft. Metres,
 * metres per second, seconds; dates in two parts (UTC).
 */
import { describe, expect, it } from 'vitest';
import { msisDensity, propagate, propagateCowell } from '../src/astro/propagate';
import { msisInputEarthFixed } from '../src/astro/propagate/density';
import { jd2, type Jd2 } from '../src/astro/base/time';
import density from './fixtures/astro/drag/msis-density.json';
import drag from './fixtures/astro/drag/orekit-drag.json';
import lifetimes from './fixtures/astro/propagate/lifetimes.json';
import { REFERENCE_CONSTANTS, dist, norm, stateOf, type CowellRun, type EopAt } from './fixtures/astro/propagate/pf16-cases';

// ---- the budget: docs/development/reports/PA-R-drag-reference.md, "The budget" (written before the app was run)

/** (a) max(3 x 1.8783e-05, 1e-9): the references' largest mutual difference over the 400 points, times three. */
const DENSITY_BOUND = 5.635e-5;
/**
 * (a2) Added in the review round (orchestrating session's ruling), after the app's difference from the C release
 * had been measured at 2.0e-15: five hundred times that figure. It checks the port against the code it descends
 * from; it is not an independent witness (the Fortran comparison at DENSITY_BOUND is). It is what sees a slip of a
 * model coefficient: ptm[0] or pd[1][0] raised by 1e-6 moves the density by 6.8e-6 or 9.4e-7, under DENSITY_BOUND.
 */
const PORT_BOUND = 1e-12;
/**
 * (a3) Added in the review round, written before the app was run on it: the app's msisInputEarthFixed at the
 * Earth-fixed position (pyerfa gd2gc, WGS-84) and UTC date (pyerfa dtf2d) of 40 of the 400 points, every field it
 * returns against the point's stored input. doy and the indices exact; sec 1e-6 s (one step of a double in the
 * milliseconds since 1970 is 2.4e-7 ms); alt 1e-6 km; lat, lon 1e-9 deg; lst 1e-9 h (circular difference).
 */
const INPUT_BOUNDS = { sec: 1e-6, alt: 1e-6, lat: 1e-9, lon: 1e-9, lst: 1e-9 };
/** (b) [position m, velocity m/s] at the end of the day; every stored hour within the position bound. */
const LEVEL_H_BOUNDS: Record<string, [number, number]> = { station: [0.996, 1.13e-3], transfer: [4.59, 6.83e-4] };
/** (c) s: 3 x the orbit-averaged density ingredient (2.180e-6) x the lifetime + one revolution, per object. */
const LIFETIME_BOUNDS: Record<string, number> = { L05: 5508.2, L28: 5510.9, L52: 5516.9, L98: 5520.0, E02: 5522.2 };
/** (d) the app's own recorded values (W-O-rerecord.md, row 12), days, and the pin's relative width. */
const PINS: Record<string, number> = { C01: 95.557, C02: 33.242 };
const PIN_WIDTH = 1e-4;

// ---- the fixtures

interface Point { set: string; doy: number; sec: number; alt: number; lat: number; lon: number; lst: number; f107: number; f107a: number; ap: number; pymsis: number; c: number }
interface Trajectory {
  name: string; spanDays: number; step: number;
  spacecraft: { mass: number; dragArea: number; cd: number };
  dragTermSize: { position: number; velocity: number };
  levels: Record<'D' | 'H', { noise: { position: number; velocity: number }; states: number[][] }>;
}
interface LifetimeObject {
  name: string; spacecraft: { mass: number; dragArea: number; cd: number };
  gcrf: number[]; teme: number[]; lifetime: number; period: number;
  firstRevolution: { times: number[]; states: number[][] };
  daily: { times: number[]; states: number[][] };
}
interface DragFixture {
  epoch: { utc: string; utcJd: Jd2 };
  activity: { f107: number; f107a: number; ap: number };
  eop: { step: number; dut1: number[]; xp: number[]; yp: number[] };
  trajectories: Trajectory[];
  lifetimes: LifetimeObject[];
}
const D = drag as unknown as DragFixture;
const POINTS = (density as unknown as { points: Point[] }).points;
const EARTH_FIXED = (density as unknown as { earthFixed: { rows: { index: number; r: { x: number; y: number; z: number }; utc: Jd2 }[] } }).earthFixed.rows;

/** The reference's Earth orientation: the hourly table, linear between entries, held at the ends. */
const EOP: EopAt = (utc) => {
  const t0 = D.epoch.utcJd;
  const k0 = ((utc.a - t0.a) + (utc.b - t0.b)) * 86400 / D.eop.step;
  const n = D.eop.dut1.length;
  const k = Math.min(Math.max(Math.floor(k0), 0), n - 2);
  const u = Math.min(Math.max(k0 - k, 0), 1);
  const lin = (x: number[]) => x[k] + u * (x[k + 1] - x[k]);
  return { dut1: lin(D.eop.dut1), xp: lin(D.eop.xp), yp: lin(D.eop.yp) };
};

const ACTIVITY = { f107: D.activity.f107, f107a: D.activity.f107a, ap: D.activity.ap };
const forcesH = () => ({
  field: { degree: 20, order: 20 }, sun: true, moon: true, radiation: false,
  drag: { model: 'msis' as const, activity: ACTIVITY },
});
const forcesD = () => ({ field: { degree: 20, order: 20 }, sun: true, moon: true, radiation: false, drag: null });
const bodyOf = (s: { mass: number; dragArea: number; cd: number }) => ({ mass: s.mass, srpArea: 0, cr: 1, dragArea: s.dragArea, cd: s.cd });

describe('PA-R: the propagator\'s NRLMSISE-00 drag against an independent reference', () => {
  it('(a) msisDensity at the 400 points, against both references', { timeout: 60_000 }, () => {
    expect(POINTS).toHaveLength(400);
    let worst = 0, at = -1, worstC = 0, worstF = 0;
    POINTS.forEach((p, i) => {
      const got = msisDensity({ doy: p.doy, sec: p.sec, alt: p.alt, lat: p.lat, lon: p.lon, lst: p.lst, f107a: p.f107a, f107: p.f107, ap: p.ap });
      const dc = Math.abs(got / p.c - 1), df = Math.abs(got / p.pymsis - 1);
      worstC = Math.max(worstC, dc); worstF = Math.max(worstF, df);
      if (Math.max(dc, df) > worst) { worst = Math.max(dc, df); at = i; }
      expect(dc, `point ${i} against the C release`).toBeLessThanOrEqual(DENSITY_BOUND);
      expect(df, `point ${i} against the NRL Fortran`).toBeLessThanOrEqual(DENSITY_BOUND);
    });
    console.log(`msisDensity: against C at most ${worstC.toExponential(3)}, against pymsis ${worstF.toExponential(3)} (point ${at}); bound ${DENSITY_BOUND} (${(worst / DENSITY_BOUND).toFixed(3)} of it)`);
  });

  it('(a2) the port\'s fidelity to the C version: msisDensity within 1e-12 of the C package at the 400 points', { timeout: 60_000 }, () => {
    let worst = 0, at = -1;
    POINTS.forEach((p, i) => {
      const got = msisDensity({ doy: p.doy, sec: p.sec, alt: p.alt, lat: p.lat, lon: p.lon, lst: p.lst, f107a: p.f107a, f107: p.f107, ap: p.ap });
      const d = Math.abs(got / p.c - 1);
      if (d > worst) { worst = d; at = i; }
      expect(d, `point ${i}: the port against the C release`).toBeLessThanOrEqual(PORT_BOUND);
    });
    console.log(`the port against the C release: at most ${worst.toExponential(3)} (point ${at}); bound ${PORT_BOUND} (a check of the port, not an independent witness)`);
  });

  it('(a3) msisInputEarthFixed forms the reference\'s input at Earth-fixed points', { timeout: 60_000 }, () => {
    expect(EARTH_FIXED.length).toBeGreaterThanOrEqual(20);
    const sets = new Set(EARTH_FIXED.map((e) => POINTS[e.index].set));
    expect(sets.has('f107-below-average') && sets.has('f107-above-average')).toBe(true);
    const worst = { sec: 0, alt: 0, lat: 0, lon: 0, lst: 0 };
    for (const e of EARTH_FIXED) {
      const p = POINTS[e.index];
      const got = msisInputEarthFixed(e.r, e.utc, { f107: p.f107, f107a: p.f107a, ap: p.ap },
        { doy: 0, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 });
      const what = `point ${e.index}`;
      expect(got.doy, `${what}: doy`).toBe(p.doy);
      expect(got.f107, `${what}: f107`).toBe(p.f107);
      expect(got.f107a, `${what}: f107a`).toBe(p.f107a);
      expect(got.ap, `${what}: ap`).toBe(p.ap);
      const lstDiff = Math.abs(((got.lst - p.lst) % 24 + 36) % 24 - 12);
      const d = { sec: Math.abs(got.sec - p.sec), alt: Math.abs(got.alt - p.alt), lat: Math.abs(got.lat - p.lat), lon: Math.abs(got.lon - p.lon), lst: lstDiff };
      for (const k of Object.keys(d) as (keyof typeof d)[]) {
        worst[k] = Math.max(worst[k], d[k]);
        expect(d[k], `${what}: ${k}`).toBeLessThanOrEqual(INPUT_BOUNDS[k]);
      }
    }
    console.log(`msisInputEarthFixed at ${EARTH_FIXED.length} points: doy and indices exact; worst ${Object.entries(worst).map(([k, v]) => `${k} ${v.toExponential(2)} (${(v / INPUT_BOUNDS[k as keyof typeof worst]).toFixed(3)})`).join(', ')}`);
  });

  for (const name of ['station', 'transfer']) {
    it(`(b) Cowell core, level H, ${name}`, { timeout: 300_000 }, () => {
      const o = D.trajectories.find((x) => x.name === name)!;
      const [bR, bV] = LEVEL_H_BOUNDS[name];
      const times = Array.from({ length: o.spanDays * 24 + 1 }, (_, k) => k * o.step);
      const common = { body: bodyOf(o.spacecraft), constants: REFERENCE_CONSTANTS, eop: EOP, times };
      for (const level of ['D', 'H'] as const) {
        const ref = o.levels[level].states;
        const s0 = stateOf(ref[0]);
        const run: CowellRun = propagateCowell(s0.r, s0.v, D.epoch.utcJd, { ...common, forces: level === 'H' ? forcesH() : forcesD() });
        expect(run.states).toHaveLength(ref.length);
        let hourly = 0, hour = 0;
        ref.forEach((s, k) => { const d = dist(run.states[k].r, stateOf(s).r); if (d > hourly) { hourly = d; hour = k; } });
        const end = stateOf(ref[ref.length - 1]), got = run.states[run.states.length - 1];
        const dr = dist(got.r, end.r), dv = dist(got.v, end.v);
        if (level === 'D') {
          console.log(`${name} D (printed, not asserted): end ${dr.toExponential(3)} m, ${dv.toExponential(3)} m/s; hourly ${hourly.toExponential(3)} m at ${hour} h`);
          continue;
        }
        console.log(`${name} H: end ${dr.toExponential(3)} m (${(dr / bR).toFixed(3)} of ${bR}), ${dv.toExponential(3)} m/s (${(dv / bV).toFixed(3)} of ${bV}); hourly ${hourly.toExponential(3)} m at ${hour} h (${(hourly / bR).toFixed(3)}); drag term ${o.dragTermSize.position.toFixed(1)} m; ${run.steps} steps`);
        expect(dr, `${name} H: end position`).toBeLessThanOrEqual(bR);
        expect(dv, `${name} H: end velocity`).toBeLessThanOrEqual(bV);
        expect(hourly, `${name} H: position at hour ${hour}`).toBeLessThanOrEqual(bR);
      }
    });
  }

  for (const name of ['L05', 'L28', 'L52', 'L98', 'E02']) {
    it(`(c) Cowell core, lifetime of ${name}`, { timeout: 600_000 }, () => {
      const o = D.lifetimes.find((x) => x.name === name)!;
      const s0 = stateOf(o.gcrf);
      const times = [0, ...o.daily.times.filter((t) => t > 0 && t < o.lifetime + 86400), 70 * 86400].filter((t, i, a) => i === 0 || t > a[i - 1]);
      const t = performance.now();
      const run: CowellRun = propagateCowell(s0.r, s0.v, D.epoch.utcJd, {
        forces: forcesH(), body: bodyOf(o.spacecraft), constants: REFERENCE_CONSTANTS, eop: EOP, times, stop: 'reentry',
      });
      const seconds = (performance.now() - t) / 1000;
      expect(run.lifetime, `${name} comes down`).not.toBeNull();
      const got = run.lifetime!, bound = LIFETIME_BOUNDS[name];
      const daily = o.daily.states.slice(1, run.states.length).map((s, k) => dist(run.states[k + 1].r, stateOf(s).r));
      console.log(`${name}: lifetime ${(got / 86400).toFixed(5)} d against Orekit's ${(o.lifetime / 86400).toFixed(5)} d: ${(got - o.lifetime).toFixed(1)} s (${(Math.abs(got - o.lifetime) / bound).toFixed(3)} of ${bound.toFixed(1)} s); ${run.steps} steps, ${seconds.toFixed(1)} s; daily position differences (km) ${daily.map((d) => (d / 1000).toFixed(1)).join(' ')}`);
      expect(Math.abs(got - o.lifetime), `${name}: lifetime`).toBeLessThanOrEqual(bound);
      expect(norm(run.downState!.r) - 6378137 - 60e3).toBeLessThan(1);
    });
  }

  it('(d) regression pin, not a reference: C01 and C02 against the app\'s own recorded lifetimes', { timeout: 600_000 }, () => {
    type Stored = { id: string; request: { r0: number[]; v0: number[]; jd0: number; options: Record<string, unknown> & { forces: Record<string, unknown> & { activity: string }; spacecraft: Record<string, number> } } };
    const fixture = lifetimes as unknown as { activities: Record<string, unknown>; cases: Stored[] };
    for (const id of ['C01', 'C02']) {
      const c = fixture.cases.find((x) => x.id === id)!;
      const { r0, v0, jd0, options } = c.request;
      const got = propagate([r0[0], r0[1], r0[2]], [v0[0], v0[1], v0[2]], jd2(jd0), {
        ...options, forces: { ...options.forces, activity: fixture.activities[options.forces.activity] }, spacecraft: { ...options.spacecraft },
      } as unknown as Parameters<typeof propagate>[3]);
      expect(got.lifetime, `${id} comes down`).not.toBeNull();
      const days = got.lifetime! / 86400;
      console.log(`${id} (regression pin): ${days.toFixed(4)} d against the recorded ${PINS[id]} d: ${(days / PINS[id] - 1).toExponential(3)} relative`);
      expect(Math.abs(days / PINS[id] - 1), id).toBeLessThanOrEqual(PIN_WIDTH);
    }
  });
});

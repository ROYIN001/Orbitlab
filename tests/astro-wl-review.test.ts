/**
 * W-L Task 3, the review's fix round: the cases R1, R2 and R3 that the orchestrating session ruled on after the two
 * independent reviews of 2026-12-11. Written at c73d6e51, before any code of the fix exists. (R4 is
 * tests/astro-wl-data-reach-inline.test.ts, R5 tests/verification/change-map-flight-base.test.mjs.)
 *
 * R1 (a guard: passes today). A flown `Simulation` gives the guidance the plumb line, not the radius. Until now the
 *   only thing that saw the simulation hand the guidance the radius was an unrelated bending-mode bound, by 1.5 %.
 *   `angaraa5/leo/25` (Plesetsk, 62.9° N: the plumb line stands 2.73e-3 rad off the radius) and `protonm/leo/50`
 *   (Baikonur, 3.36e-3 rad) flown by `flyCase` to the first ten steps whose state before the step and after it are
 *   'ascent' with the flight time before it at or above 1 s (t0 = 1.1 s to 2.0 s: the step from t0 = 0.99999...
 *   falls under 1 s by the clock's rounding; the pitch-over begins at 200 m above the pad, later than these).
 *   - Point mass: the axis after the step within 1e-9 rad of `earth.vertical(t0, r0)` at the state before it (the
 *     guidance forms its command there and the point mass flies the command; measured 0 to 6e-17 rad), and more than
 *     1e-3 rad from the radius (2.73e-3 and 3.36e-3 measured: the bound is the brief's, under both by a factor of 2.7).
 *   - Six-DOF (`{ model: 'sixDof', wind: 'calm', seed: 20260919 }`): the axis is the body's attitude, not the command:
 *     within 2e-4 rad of that vertical (the brief's bound; measured 2.05e-5 to 2.28e-5 on Angara, 2.73e-5 to 2.93e-5
 *     on Proton) and more than 1e-3 rad from the radius.
 *   Break seen to catch it (scratch worktree): in src/physics/simulation.ts, `const plumb = normalize(known.r)` in
 *   place of `this.earth.vertical(s.t, known.r)` (the report gives the run).
 *
 * R2 (fails today). A detached rigid body does not fly a whole step on one air density. In the six-DOF a detached
 *   piece is stepped in 0.01 s ticks over the simulation's whole step (10 s coasting, 30 s in orbit) with the air
 *   above 86 km held at the step's start (src/physics/sim/debris.ts, `stepDebris`). `vegac/sso/50` flown in the
 *   six-DOF as `flyCase` builds it, with and without the simulation's `airEachStage` (no hold anywhere), each to the
 *   first step at or after T+500 s. Bounds (the brief's, from the orchestrating session's measurement of the air
 *   held over each tick: 0.21 m and 0.014 m/s for the halves): each fairing half's positions within 5 m and velocities
 *   within 0.5 m/s; the P120C within 30 m (15.09 m both ways: it falls during the vehicle's own ticks); the vehicle's
 *   `state.r` within 1 m; the same step count. Today: the halves 131.78 m / 8.73 m/s and 106.00 m / 6.43 m/s apart;
 *   P120C 15.09 m; the vehicle 0.5 mm; 36,182 steps each, to T+501.65 s. The two flights take about 60 s together on
 *   this machine (one worker): the case's limit is 600 s.
 *   Seen to pass on the right code: a scratch worktree with the orchestrating session's switch
 *   (scratchpad/fix/debris-tick.diff.txt) applied, run with WL_DEBRIS_HOLD=tick (the report gives the run).
 *
 * R2b (the re-review, at a7881e96: passes). The hold reaches a detached rigid body, and only when asked. R2 compares
 *   two flights, so a `RigidDebrisRuntime.step` that holds whatever its `holdAir` says, or never holds, flies both
 *   alike and passes it. `vegac/sso/50` in the six-DOF as R2 builds it, once as flown and once with `airEachStage`,
 *   each to the first step at or after T+380 s (three of the vehicle's 10 s coasting steps, where a detached body's
 *   span is a thousand ticks). A spy on `RigidRuntime.prototype.step` keeps, for every runtime that is not the
 *   vehicle's own (`sim.rigidRuntime`), the tick's time and position (its arguments) and `heldDensity` as the tick is
 *   entered; heights and densities are a fresh Earth's of the flight's date and data (`flightEarth`), so the spy asks
 *   nothing of the flight. As flown: every tick starting at or above 86 km and under 1,000 km holds exactly that
 *   Earth's `density` at its start (`toBe`), every tick below 86 km holds NaN, and there are more than 20,000 of the
 *   first kind (68,053 measured). Under `airEachStage`: NaN at every detached tick (more than 20,000; 71,988).
 *   Breaks seen to catch it (scratch worktree, src/physics/rigid/debris-runtime.ts; the report gives the runs): the
 *   tick's hold whatever `holdAir` says; never holding; the hold taken once from the span's start.
 *
 * R3 (fails today). A latitude and longitude the flight gives a point are that point's: the turn to the Earth-fixed
 *   frame is the flight's own, the pole's motion included (`toEarthFixed`, `groundPointEci`, src/physics/orbital.ts).
 *   (a) The function the fix adds, `geodeticOfEci(earth, t, r): { lat, lon, h }` (rad, rad, m above WGS-84). It does
 *   not exist today: it is looked up at run time through a namespace import (so that the file loads, R1 and R2 run,
 *   and the typecheck stays clean), and the case fails today on its absence, saying so. On the fleet's date
 *   (`LAUNCH_TIME`), at t = 0, 400, 600, 86,400 s and six places (latitudes -45°, 5.2°, 28.5°, 32°, 45°, 62.9°;
 *   heights 0 and 150 km): `groundPointEci` of what `geodeticOfEci` returns for a point is that point within 1e-6 m,
 *   and `geodeticOfEci` of `groundPointEci(lat, lon, h)` is `lat`, `lon`, `h` within 1e-12 rad and 1e-6 m (the
 *   brief's bounds: a round trip of two exact maps, held at the double's rounding). The pole matters on that date:
 *   the old way (`geodeticFromEcef(r).lat`, `atan2(r.y, r.x) - earth.angle(t)`) misses by more than 5 m at 32° N,
 *   1 rad E, at t = 0 and h = 0 (7.70 m measured; it depends on the longitude: 5.5 to 11.0 m over these places).
 *   (b) The flight's impact points. `falcon9/leo/50` and `vegac/sso/50` in the point mass to their ends: every piece
 *   with an impact has its resting position `d.r` at the impact's time (`restT` is `impact.t` for every such piece
 *   at the base, asserted); the reported latitude and longitude (degrees), turned back by `groundPointEci` at
 *   `impact.t` and at the height of `d.r` there (the geodetic height of `toEarthFixed(d.r)`), lie within 0.5 m of `d.r`
 *   horizontally (the difference's component normal to `earth.vertical` at `d.r`). Today 11.49 to 11.54 m (Falcon 9's
 *   first stage and halves) and 11.71 to 11.76 m (Vega-C's P120C, halves and Zefiro 40).
 *   (c) (the re-review, at a7881e96: passes) Two more sites of the fix's one function. The state: `falcon9/leo/50` in
 *   the point mass by `flyCase`, at every step after the countdown (3,919, the ascent, the coasts and the orbit),
 *   `groundPointEci(sim.earth, s.t, s.lat·DEG, s.lon·DEG, s.altitude)` is `s.r` within 1e-6 m (a round trip of two
 *   exact maps, the degrees costing a rounding: 5.15e-9 m measured); the longitude by the one Earth angle would miss
 *   by more than 1 m on that date (0.007 to 5.01 m over the steps). `placeOf` (src/physics/sim/fall.ts): at R3 (a)'s
 *   places, times and heights, `placeOf(groundPointEci(earth, t, lat, lon, h), t, env)` is `lat`, `lon` within
 *   1e-10 degrees (2.1e-14° measured), the environment built as tests/crew-descent.test.ts builds one. Breaks seen
 *   to catch them: the state's longitude and `placeOf` each the old way (the report gives the runs). Not held: the
 *   splashdown's place (`sim/ship-descent.ts`) and the ship's station after the flip (`rigid/debris-runtime.ts`).
 */
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import * as orbital from '../src/physics/orbital';
import { groundPointEci, julianDate, toEarthFixed } from '../src/physics/orbital';
import { RigidRuntime } from '../src/physics/rigid/runtime';
import { placeOf } from '../src/physics/sim/fall';
import type { DebrisEnvironment } from '../src/physics/sim/debris';
import { v3 } from '../src/physics/vec3';
import { defaultEarthData, flightEarth, type FlightEarth } from '../src/physics/flight-earth';
import { geodeticFromEcef } from '../src/astro/base/geodesy';
import { DEG } from '../src/physics/constants';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { launchWindows } from '../src/physics/mission';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { VEHICLES } from '../src/data/vehicles';
import { allCases, caseKey, flyCase, LAUNCH_TIME, type FleetCase } from './fleet-harness';
import type { Vec3 } from '../src/physics/vec3';
import type { DynamicsConfig, MissionConfig } from '../src/types';

const SIX: DynamicsConfig = { model: 'sixDof', wind: 'calm', seed: 20260919 };
const row = (key: string): FleetCase => {
  const c = allCases().find((x) => caseKey(x) === key);
  if (!c) throw new Error(`no fleet row ${key}`);
  return c;
};
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const dist = (a: Vec3, b: Vec3): number => len(sub(a, b));
/** The angle between two vectors, rad, by atan2 (exact near 0, where acos is not). */
const angle = (a: Vec3, b: Vec3): number =>
  Math.atan2(len({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), dot(a, b));

// ---- R1

describe('astro-wl review R1: a flown Simulation gives the guidance the plumb line', () => {
  const rows = ['angaraa5/leo/25', 'protonm/leo/50'];
  const models: { name: string; dynamics?: DynamicsConfig; bound: number }[] = [
    { name: 'point mass', bound: 1e-9 },
    { name: 'six-DOF', dynamics: SIX, bound: 2e-4 },
  ];
  for (const model of models) for (const key of rows) {
    it(`${key}, ${model.name}: the axis within ${model.bound} rad of the plumb line at the step's start, over 1e-3 rad from the radius`, { timeout: 120_000 }, () => {
      const seen: { t0: number; toVertical: number; toRadius: number }[] = [];
      let before: { t: number; r: Vec3; status: string } | null = null;
      const STOP = new Error('ten steps seen');
      try {
        flyCase(row(key), 'cubesats', model.dynamics, (sim) => {
          const s = sim.state;
          if (before && before.status === 'ascent' && s.status === 'ascent' && before.t >= 1) {
            const vertical = sim.earth.vertical(before.t, before.r);
            seen.push({ t0: before.t, toVertical: angle(s.dir, vertical), toRadius: angle(s.dir, before.r) });
            if (seen.length >= 10) throw STOP;
          }
          before = { t: s.t, r: { ...s.r }, status: s.status };
        });
      } catch (e) {
        if (e !== STOP) throw e;
      }
      expect(seen.length, 'ten ascent steps from T+1 s').toBe(10);
      for (const step of seen) {
        expect.soft(step.toVertical, `T+${step.t0.toFixed(2)} s: the axis from the plumb line, rad`).toBeLessThanOrEqual(model.bound);
        expect.soft(step.toRadius, `T+${step.t0.toFixed(2)} s: the axis from the radius, rad`).toBeGreaterThan(1e-3);
      }
    });
  }
});

// ---- R2

/** `flyCase`'s configuration of a fleet row in the six-DOF (tests/fleet-harness.ts), to pass the simulation options. */
function sixDofRow(key: string): MissionConfig {
  const c = row(key);
  const spec = VEHICLES.find((v) => v.id === c.vehicle)!;
  const orbit = orbitById(c.orbit);
  const window = orbit.raanMode === 'free' ? undefined : launchWindows(orbit, siteById(c.site), LAUNCH_TIME, 1)[0];
  return {
    vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit,
    launchTime: window?.time ?? LAUNCH_TIME,
    guidance: guidanceForVehicle(spec, DEFAULT_GUIDANCE, SIX.model, c.mass),
    guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass,
    dynamics: SIX,
  };
}

function flyTo500(airEachStage: boolean): { sim: Simulation; steps: number } {
  const sim = new Simulation(sixDofRow('vegac/sso/50'), { headless: true, airEachStage });
  let steps = 0;
  while (!sim.done && sim.state.t < 500 && steps < 20_000_000) { sim.step(sim.suggestedDt()); steps++; }
  return { sim, steps };
}

describe('astro-wl review R2: a detached rigid body does not fly a whole step on one air density', () => {
  // measured: about 60 s for the two flights together at c73d6e51, one worker
  it('vegac/sso/50, six-DOF, to T+500 s with airEachStage and without: the fairing halves within 5 m and 0.5 m/s, the P120C 30 m, the vehicle 1 m', { timeout: 600_000 }, () => {
    const held = flyTo500(false), each = flyTo500(true);
    expect(held.steps, 'the same step count').toBe(each.steps);
    expect(dist(held.sim.state.r, each.sim.state.r), 'the vehicle apart, m').toBeLessThanOrEqual(1);
    expect(held.sim.debris.map((d) => [d.id, d.name]), 'the same pieces').toEqual(each.sim.debris.map((d) => [d.id, d.name]));
    const halves = held.sim.debris.filter((d) => d.name === 'fairing');
    const p120 = held.sim.debris.filter((d) => d.name.startsWith('P120C'));
    expect(halves.length, 'two fairing halves').toBe(2);
    expect(p120.length, 'one P120C').toBe(1);
    const other = (id: number) => each.sim.debris.find((d) => d.id === id)!;
    for (const d of halves) {
      expect.soft(dist(d.r, other(d.id).r), `fairing half ${d.id}: positions apart, m (131.8 and 106.0 today)`).toBeLessThanOrEqual(5);
      expect.soft(dist(d.v, other(d.id).v), `fairing half ${d.id}: velocities apart, m/s (8.7 and 6.4 today)`).toBeLessThanOrEqual(0.5);
    }
    expect.soft(dist(p120[0].r, other(p120[0].id).r), 'the P120C: positions apart, m (15.09 today)').toBeLessThanOrEqual(30);
  });
});

// ---- R2b

/** A tick of a detached body's rigid runtime as it is entered: `RigidRuntime.step`'s time and position, and the held air. */
interface DetachedTick { body: string; t: number; r: Vec3; held: number }

/**
 * `vegac/sso/50` in the six-DOF to the first step at or after `until`, every tick of a rigid runtime that is not the
 * vehicle's own (`sim.rigidRuntime`) kept as it is entered. The spy reads and copies; it asks nothing of the flight.
 */
function flyWatchingTicks(cfg: MissionConfig, airEachStage: boolean, until: number): { sim: Simulation; steps: number; ticks: DetachedTick[] } {
  const sim = new Simulation(cfg, { headless: true, airEachStage });
  const ticks: DetachedTick[] = [];
  const step = RigidRuntime.prototype.step;
  RigidRuntime.prototype.step = function (this: RigidRuntime, ...args: Parameters<RigidRuntime['step']>) {
    if (this !== sim.rigidRuntime) {
      const [time, state] = args;
      ticks.push({ body: this.bodyId, t: time, r: { ...state.r }, held: this.heldDensity });
    }
    return step.apply(this, args);
  };
  let steps = 0;
  try {
    while (!sim.done && sim.state.t < until && steps < 20_000_000) { sim.step(sim.suggestedDt()); steps++; }
  } finally {
    RigidRuntime.prototype.step = step;
  }
  return { sim, steps, ticks };
}

describe('astro-wl review R2b: a detached rigid body\'s air is held over each tick, and only when asked', () => {
  // measured: about 50 s for the two flights together at a7881e96, one worker (36,170 steps each, to T+381.65 s)
  it('vegac/sso/50, six-DOF, to T+380 s: as flown, each tick in 86 to 1,000 km holds the air at its own start, and none below; under airEachStage, none holds', { timeout: 600_000 }, () => {
    const cfg = sixDofRow('vegac/sso/50');
    // the reference: a fresh Earth of the flight's date and data, so that nothing is asked of the flight's own
    const earth = flightEarth(julianDate(cfg.launchTime), defaultEarthData());
    const flown = flyWatchingTicks(cfg, false, 380);
    const band: DetachedTick[] = [], below: DetachedTick[] = [];
    for (const k of flown.ticks) {
      const h = earth.height(k.t, k.r);
      if (h >= 86e3 && h < 1000e3) band.push(k);
      else if (h < 86e3) below.push(k);
    }
    const at = (k: DetachedTick) => `${k.body} at T+${k.t.toFixed(2)} s`;
    // 68,053 such ticks measured of 71,988 (the P120C 20,645 of its 24,580 from T+135.86 s, its other 3,935 below
    // 86 km; the fairing halves 16,166 each and the Zefiro 40 15,075, all of theirs; the Zefiro 9 its one), about
    // 9,000 of them inside the vehicle's three 10 s coasting steps from T+351 s, where a span is more than one tick
    expect(band.length, 'detached ticks starting in 86 to 1,000 km').toBeGreaterThan(20_000);
    const wrong = band.filter((k) => !Object.is(k.held, earth.density(k.t, k.r)));
    if (wrong.length) {
      expect(wrong[0].held, `${at(wrong[0])}: the held density is the flight's at the tick's start (${wrong.length} of ${band.length} ticks differ)`)
        .toBe(earth.density(wrong[0].t, wrong[0].r));
    }
    const heldBelow = below.filter((k) => !Number.isNaN(k.held));
    if (heldBelow.length) {
      expect(heldBelow[0].held, `${at(heldBelow[0])}: below 86 km nothing is held (${heldBelow.length} of ${below.length} ticks hold)`).toBeNaN();
    }
    const each = flyWatchingTicks(cfg, true, 380);
    expect(each.ticks.length, 'detached ticks under airEachStage').toBeGreaterThan(20_000);
    const heldEach = each.ticks.filter((k) => !Number.isNaN(k.held));
    if (heldEach.length) {
      expect(heldEach[0].held, `airEachStage, ${at(heldEach[0])}: nothing is held (${heldEach.length} of ${each.ticks.length} ticks hold)`).toBeNaN();
    }
  });
});

// ---- R3

type GeodeticOfEci = (earth: FlightEarth, t: number, r: Vec3) => { lat: number; lon: number; h: number };
/** The function the fix adds to src/physics/orbital.ts, looked up at run time: undefined at this file's base. */
const geodeticOfEci = (orbital as Record<string, unknown>).geodeticOfEci as GeodeticOfEci | undefined;
const MISSING = 'geodeticOfEci is not exported from src/physics/orbital.ts (the review fix adds it)';
const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

const PLACES = [
  { lat: -45, lon: 170 },
  { lat: 5.2, lon: -52.8 },
  { lat: 28.5, lon: -80.6 },
  { lat: 32, lon: 1 / DEG },
  { lat: 45, lon: 63.3 },
  { lat: 62.9, lon: 40.6 },
];
const TIMES = [0, 400, 600, 86_400];
const HEIGHTS = [0, 150e3];

describe('astro-wl review R3 (a): geodeticOfEci turns a point by the flight\'s own turn', () => {
  const earth = flightEarth(julianDate(LAUNCH_TIME), defaultEarthData());

  it('the pole matters on the fleet\'s date: the old way misses 32° N, 1 rad E by more than 5 m', () => {
    const r = groundPointEci(earth, 0, 32 * DEG, 1, 0);
    const lat = geodeticFromEcef(r).lat, lon = Math.atan2(r.y, r.x) - earth.angle(0);
    expect(dist(groundPointEci(earth, 0, lat, lon, geodeticFromEcef(r).h), r)).toBeGreaterThan(5);
  });

  it('a point to latitude, longitude and height and back is that point within 1e-6 m', () => {
    expect(typeof geodeticOfEci, MISSING).toBe('function');
    for (const t of TIMES) for (const p of PLACES) for (const h of HEIGHTS) {
      // a point that is not built by groundPointEci: the place moved off it by a few kilometres
      const point = sub(groundPointEci(earth, t, p.lat * DEG, p.lon * DEG, h), { x: 1200, y: -2300, z: 700 });
      const g = geodeticOfEci!(earth, t, point);
      expect.soft(dist(groundPointEci(earth, t, g.lat, g.lon, g.h), point), `t ${t} s, ${p.lat}°, ${p.lon}°, ${h} m`).toBeLessThanOrEqual(1e-6);
    }
  });

  it('latitude, longitude and height to a point and back are themselves within 1e-12 rad and 1e-6 m', () => {
    expect(typeof geodeticOfEci, MISSING).toBe('function');
    for (const t of TIMES) for (const p of PLACES) for (const h of HEIGHTS) {
      const g = geodeticOfEci!(earth, t, groundPointEci(earth, t, p.lat * DEG, p.lon * DEG, h));
      const at = `t ${t} s, ${p.lat}°, ${p.lon}°, ${h} m`;
      expect.soft(Math.abs(g.lat - p.lat * DEG), `${at}: latitude, rad`).toBeLessThanOrEqual(1e-12);
      expect.soft(Math.abs(wrapPi(g.lon - p.lon * DEG)), `${at}: longitude, rad`).toBeLessThanOrEqual(1e-12);
      expect.soft(Math.abs(g.h - h), `${at}: height, m`).toBeLessThanOrEqual(1e-6);
    }
  });
});

describe('astro-wl review R3 (b): the flight\'s impact points are where the pieces lie', () => {
  for (const key of ['falcon9/leo/50', 'vegac/sso/50']) {
    it(`${key}, point mass: each impact's latitude and longitude, turned back at its time and height, within 0.5 m of the piece`, { timeout: 120_000 }, () => {
      const sim = flyCase(row(key));
      const hit = sim.debris.filter((d) => d.impact);
      expect(hit.length, 'pieces with an impact').toBeGreaterThan(0);
      for (const d of hit) {
        const impact = d.impact!;
        const t = impact.t;
        expect(t, `${d.name} (${d.id}): the impact's time`).toBeTypeOf('number');
        // the resting position is the position at the impact's time: nothing moves an impacted piece after it
        expect(d.restT, `${d.name} (${d.id}): its rest time is the impact's`).toBe(t);
        const h = geodeticFromEcef(toEarthFixed(sim.earth, t!, d.r)).h;
        const back = groundPointEci(sim.earth, t!, impact.lat * DEG, impact.lon * DEG, h);
        const off = sub(back, d.r), up = sim.earth.vertical(t!, d.r);
        const along = dot(off, up);
        const horizontal = Math.sqrt(Math.max(0, dot(off, off) - along * along));
        expect.soft(horizontal, `${d.name} (${d.id}): the reported point from the piece, horizontally, m`).toBeLessThanOrEqual(0.5);
      }
    });
  }
});

describe('astro-wl review R3 (c): the state\'s own place, and a falling body\'s', () => {
  it('falcon9/leo/50, point mass: the state\'s latitude, longitude and height, turned back at its time, are its position within 1e-6 m', { timeout: 120_000 }, () => {
    const seen: { t: number; status: string; lat: number; lon: number; altitude: number; r: Vec3 }[] = [];
    const sim = flyCase(row('falcon9/leo/50'), 'cubesats', undefined, (flown) => {
      const s = flown.state;
      if (s.status !== 'prelaunch') seen.push({ t: s.t, status: s.status, lat: s.lat, lon: s.lon, altitude: s.altitude, r: { ...s.r } });
    });
    expect(seen.length, 'steps after the countdown').toBeGreaterThanOrEqual(10);
    for (const status of ['ascent', 'coast', 'orbit']) expect(seen.some((s) => s.status === status), `a step in ${status}`).toBe(true);
    // the round trip: the state's place (degrees, m) back to a point by the flight's own turn
    let worst = { off: -1, t: NaN }, oldWay = { off: -1, t: NaN };
    for (const s of seen) {
      const off = dist(groundPointEci(sim.earth, s.t, s.lat * DEG, s.lon * DEG, s.altitude), s.r);
      if (off > worst.off) worst = { off, t: s.t };
      // the old way: the longitude by the one Earth angle (`wrapPi(atan2(r.y, r.x) - s.theta)`)
      const old = dist(groundPointEci(sim.earth, s.t, s.lat * DEG, wrapPi(Math.atan2(s.r.y, s.r.x) - sim.earth.angle(s.t)), s.altitude), s.r);
      if (old > oldWay.off) oldWay = { off: old, t: s.t };
    }
    // measured: 3,919 steps to the orbit at T+3,229.85 s, at most 5.15e-9 m (the degrees' rounding); the old way
    // 0.007 to 5.01 m (the pole's part along the east depends on the place)
    expect(worst.off, `the state's place turned back, from its position, m (largest at T+${worst.t.toFixed(2)} s)`).toBeLessThanOrEqual(1e-6);
    // the pole matters on that date: the longitude by the one angle misses by more than a metre
    expect(oldWay.off, `the old way's longitude, from the position, m (largest at T+${oldWay.t.toFixed(2)} s)`).toBeGreaterThan(1);
  });

  it('placeOf: a ground point at R3 (a)\'s places and times is its own latitude and longitude within 1e-10 degrees', () => {
    const earth = flightEarth(julianDate(LAUNCH_TIME), defaultEarthData());
    // built as tests/crew-descent.test.ts builds one, with the flight's angle as `stepDebris`'s environment has it
    const env: DebrisEnvironment = { groundElevation: () => 0, wind: () => v3(), theta: (t) => earth.angle(t), nextId: () => 0, earth };
    const dDeg = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
    // measured: at most 2.1e-14° in latitude, 0 in longitude
    for (const t of TIMES) for (const p of PLACES) for (const h of HEIGHTS) {
      const place = placeOf(groundPointEci(earth, t, p.lat * DEG, p.lon * DEG, h), t, env);
      const at = `t ${t} s, ${p.lat}°, ${p.lon}°, ${h} m`;
      expect.soft(Math.abs(place.lat - p.lat), `${at}: latitude, degrees`).toBeLessThanOrEqual(1e-10);
      expect.soft(dDeg(place.lon, p.lon), `${at}: longitude, degrees`).toBeLessThanOrEqual(1e-10);
    }
  });
});

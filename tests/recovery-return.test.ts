/**
 * Flying a spent first stage back: the guidance pieces on their own
 * (src/physics/sim/return-guidance.ts), the grid fins as actuators
 * (src/physics/rigid/surfaces.ts), and whole point-mass flights to Landing
 * Zones 1 and 2 and to a drone ship. The six-DOF return is flown in
 * tests/rigid-return.test.ts, Falcon Heavy's three cores in six-DOF in
 * tests/heavy/falcon-heavy-returns.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { flyWithReturns } from './return-harness';
import { Simulation } from '../src/physics/simulation';
import { lessonConfig } from '../src/lessons/config';
import { missionDoc } from '../src/lessons/builtin/common';
import { vehicleById } from '../src/data/vehicles';
import { orbitById } from '../src/data/orbits';
import { landingZoneById } from '../src/data/landing-zones';
import { droneShipReserve, recoveryReserves, VehicleModel } from '../src/physics/vehicle';
import { openTopVehicle } from '../src/data/vehicles';
import { satelliteById } from '../src/data/satellites';
import {
  boostbackCommand, brakingHeight, distanceFromTarget, divertAcceleration, ENTRY_BURN_FLOOR, entrySteerTime, entryStep, landingLean, LANDING_MAX_TILT, predictDescent,
  secondsToFloor, targetPosition,
  type DescentModel, type ReturnTarget,
} from '../src/physics/sim/return-guidance';
import { SURFACE_MIN_Q, allocateSurfaces, gridFinSurfaces, stepSurfaces, surfaceWrench } from '../src/physics/rigid/surfaces';
import { add, dot, norm, normalize, scale, sub, v3 } from '../src/physics/vec3';
import { DEG, MU_EARTH, R_EARTH } from '../src/physics/constants';
import { enuFrame, groundVelocityEci, julianDate, toEarthFixed } from '../src/physics/orbital';
import { groundPositionEci } from './fixtures/astro/wl/legacy/orbital';
import { ecefFromGeodetic } from '../src/astro/base/geodesy';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import type { MissionConfig, RecoveryPlan, VehicleSpec } from '../src/types';
import type { Debris } from '../src/physics/sim/types';

/** The guidance pieces' states have no date of their own: they take the fleet's lift-off, 2026-09-15 12:00 UTC (the interface). */
const EARTH = flightEarth(julianDate(new Date(Date.UTC(2026, 8, 15, 12, 0, 0))), FLIGHT_DATA);
const CAPE: ReturnTarget = { kind: 'pad', id: 'lz1', lat: 28.48575 * DEG, lon: -80.54294 * DEG, alt: 3, radius: 43 };
const STAGE: DescentModel = { cd: 1.2, area: Math.PI * 1.83 ** 2 * 1.5, earth: EARTH };

/**
 * A stage above the Cape at `alt`, moving `east`/`north`/`up` m/s over the ground.
 *
 * Above the target where the guidance has it: on its plumb line (the WGS-84
 * normal, `earth.vertical`), at the height `alt` over the ellipsoid. The pad
 * stands on WGS-84 from plan S20-WL's group (b) on; this built the stage over
 * the sphere's point of the same latitude (`groundPositionEci`), the same point
 * on the sphere and 0.161° (about 18 km) from the WGS-84 target at the Cape on
 * the ellipsoid. The same quantity on WGS-84, every bound unchanged: the
 * owner's answer "3.ก" of 2026-10-18.
 */
function above(target: ReturnTarget, alt: number, east: number, north: number, up: number, t = 0) {
  const at = targetPosition(target, EARTH, t);
  const r = add(at, scale(EARTH.vertical(t, at), alt - target.alt));
  const f = enuFrame(r);
  const v = add(groundVelocityEci(r), add(add(scale(f.east, east), scale(f.north, north)), scale(f.up, up)));
  return { r, v, t, mass: 40000, propellant: 10000 };
}

describe('return guidance', () => {
  it('predicts a vertical drop in vacuum-like conditions', () => {
    // Straight down from 100 km with a negligible drag area: the time is the free fall's.
    const s = above(CAPE, 100e3, 0, 0, 0);
    const p = predictDescent(s, { cd: 1, area: 1e-9, earth: EARTH }, CAPE.alt);
    expect(p.landed).toBe(true);
    const g = MU_EARTH / (R_EARTH + 50e3) ** 2;
    expect(p.t).toBeCloseTo(Math.sqrt(2 * 100e3 / g), -1);
    expect(distanceFromTarget(p.r, CAPE, EARTH, p.t)).toBeLessThan(1500); // Coriolis only
  });

  it('steps the entry burn through armed, burning and done', () => {
    const burn = { targetSpeed: 700, reserve: 1000 };
    expect(entryStep('pending', true, 80e3, 900, 5000, burn)).toEqual({ state: 'pending', burn: false });
    expect(entryStep('pending', true, 69e3, 650, 5000, burn)).toEqual({ state: 'armed', burn: false });
    expect(entryStep('armed', true, 60e3, 750, 5000, burn)).toEqual({ state: 'burning', burn: true });
    expect(entryStep('burning', true, 55e3, 690, 5000, burn)).toEqual({ state: 'done', burn: false });
    expect(entryStep('burning', true, 55e3, 900, 900, burn)).toEqual({ state: 'done', burn: false });
    expect(entryStep('armed', true, 24e3, 900, 5000, burn)).toEqual({ state: 'done', burn: false });
  });

  it('ends an entry burn on its floor, so that the landing point does not jump', () => {
    // Falcon Heavy's core with more propellant than the burn can use on the way down: it burns to 25 km. The prediction
    // ended the burn on the first whole second below that, and as the stage burned its landing point jumped by 500 m.
    const engine = vehicleById('falconheavy').stages[0].engine;
    const model: DescentModel = { ...STAGE, entry: { engine, count: 3, mdot: 900, targetSpeed: 550, reserve: 9400 } };
    const east: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const s = { ...above(CAPE, 45e3 + 100 * i, 2250, 0, -1000), mass: 77e3, propellant: 49e3, entry: 'burning' as const };
      const p = predictDescent(s, model, CAPE.alt);
      east.push(dot(sub(p.r, targetPosition(CAPE, EARTH, p.t)), enuFrame(targetPosition(CAPE, EARTH, p.t)).east));
    }
    // 100 m higher moves the point by about the same distance every time
    const steps = east.slice(1).map((x, i) => x - east[i]);
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(60);
    expect(secondsToFloor(ENTRY_BURN_FLOOR + 5000, 1000)).toBeCloseTo(5, 2);
    expect(secondsToFloor(ENTRY_BURN_FLOOR, 1000)).toBeGreaterThan(0);
    // and what the landing point still needs is spread over the time there is: to the target speed, or to 3 s before the floor, never under 3 s
    expect(entrySteerTime(12, 60e3, 1000)).toBe(12);
    expect(entrySteerTime(30, 45e3, 1000)).toBeCloseTo(17, 2);
    expect(entrySteerTime(30, 27e3, 1000)).toBe(3);
  });

  it('lets the landing burn lean as far as the path it was predicted on, and no less than 20°', () => {
    const at = (east: number, down: number) => { const s = above(CAPE, 2000, east, 0, -down); return landingLean(s.r, s.v) / DEG; };
    expect(at(0, 200)).toBeCloseTo(LANDING_MAX_TILT / DEG, 9);
    expect(at(50, 250)).toBeCloseTo(20, 9);
    expect(at(158, 250)).toBeCloseTo(Math.atan2(158, 250) / DEG, 1);
  });

  it('brakes over the vacuum distance where there is no air, and over less where there is', () => {
    const common = { surfaceAlt: 0, vDown: 300, vTouch: 2, mass: 40000, thrust: () => 800e3, flow: 0, cd: 1.2, area: 15, gravity: 9.8 };
    const vacuum = (300 ** 2 - 2 ** 2) / (2 * (800e3 / 40000 - 9.8));
    expect(brakingHeight({ ...common, alt: 400e3 })).toBeCloseTo(vacuum, -1);
    expect(brakingHeight({ ...common, alt: 5000 })).toBeLessThan(0.8 * vacuum);
  });

  it('solves the boostback: the velocity it asks for puts the landing point on the pad', () => {
    // 60 km downrange east of LZ-1, climbing, still moving away at 1.2 km/s.
    const s = above(CAPE, 70e3, 1200, 0, 900);
    const east = enuFrame(s.r).east;
    s.r = add(s.r, scale(east, 60e3));
    const before = predictDescent(s, STAGE, CAPE.alt);
    const c = boostbackCommand(s, STAGE, CAPE, EARTH);
    expect(distanceFromTarget(before.r, CAPE, EARTH, before.t)).toBeGreaterThan(50e3);
    // It points back west, in the horizontal plane.
    expect(dot(c.dir, east)).toBeLessThan(-0.9);
    expect(Math.abs(dot(c.dir, normalize(s.r)))).toBeLessThan(1e-9);
    // One Newton step of the solution takes most of the miss out.
    let state = { ...s, v: add(s.v, scale(c.dir, c.dvNeeded)) };
    for (let i = 0; i < 4; i++) {
      const next = boostbackCommand(state, STAGE, CAPE, EARTH);
      state = { ...state, v: add(state.v, scale(next.dir, next.dvNeeded)) };
    }
    const after = predictDescent(state, STAGE, CAPE.alt);
    expect(distanceFromTarget(after.r, CAPE, EARTH, after.t)).toBeLessThan(20);
  });

  it('diverts towards the target and against the drift over the ground', () => {
    // A stage falling straight down onto the pad, 2 km over it, needs no
    // divert. "Straight down" is the plumb line: the WGS-84 normal at the pad
    // (`earth.vertical`), which the stage's position 2 km above it lies on and
    // which the divert's horizontal plane is square to (plan S20-WL, group
    // (b)). This built the fall along the radius (`above`, the ENU frame of r),
    // the same line on the sphere and 0.161° off the plumb line at the Cape on
    // the ellipsoid, and read 0.225 m/s² of divert for a fall that was not
    // straight down; down the normal, 1.35 × 10⁻¹¹ m/s² (measured on the parked
    // re-baseline, d7a6fea6). The same quantity on WGS-84, the same 10⁻⁶ bound:
    // the owner's answer "3.ก" of 2026-10-18.
    const at = targetPosition(CAPE, EARTH, 0), plumb = EARTH.vertical(0, at);
    const r0 = add(at, scale(plumb, 2000 - CAPE.alt));
    const s = { r: r0, v: add(groundVelocityEci(r0), scale(plumb, -200)) };
    expect(norm(divertAcceleration(s.r, s.v, CAPE, EARTH, 0, 10))).toBeLessThan(1e-6);
    const f = enuFrame(s.r);
    const east = add(s.r, scale(f.east, 100));
    expect(dot(divertAcceleration(east, s.v, CAPE, EARTH, 0, 10), f.east)).toBeLessThan(0);
    const drifting = add(s.v, scale(f.north, 20));
    expect(dot(divertAcceleration(s.r, drifting, CAPE, EARTH, 0, 10), f.north)).toBeLessThan(0);
    const fixed = toEarthFixed(EARTH, 0, at);
    expect(norm(sub(fixed, ecefFromGeodetic(CAPE.lat, CAPE.lon, CAPE.alt)))).toBeLessThan(1e-6);
  });
});

describe('grid fins', () => {
  const fins = gridFinSurfaces('s1', 42, 3.66, 3);
  const cg = v3(15, 0, 0);

  it('give the moment asked of them within their travel, nothing without air', () => {
    const q = 20e3;
    const wanted = v3(2e4, -1.5e5, 8e4);
    const deflections = allocateSurfaces(fins, wanted, q, 1, cg);
    const got = surfaceWrench(fins, deflections, q, 1, cg).momentBody;
    // Up to the small regularisation that keeps the split well-posed.
    expect(norm(sub(got, wanted))).toBeLessThan(1e-4 * norm(wanted));
    expect(allocateSurfaces(fins, wanted, 0, 1, cg)).toEqual([0, 0, 0, 0]);
    // Far beyond their authority they stop at the stops.
    const saturated = allocateSurfaces(fins, v3(0, 1e9, 0), q, 1, cg);
    for (const d of saturated) expect(Math.abs(d)).toBeLessThanOrEqual(20 * DEG + 1e-12);
  });

  it('rest at zero above the air, where they could only run to their stops', () => {
    // A coast's residual moment, a few hundred N·m, at the thin air of 120 km and less: they used to slam to ±20°.
    for (const q of [1e-9, 0.01, 1, SURFACE_MIN_Q]) expect(allocateSurfaces(fins, v3(0, 500, -300), q, 1, cg)).toEqual([0, 0, 0, 0]);
    expect(allocateSurfaces(fins, v3(0, 500, -300), 2 * SURFACE_MIN_Q, 1, cg).some((d) => d !== 0)).toBe(true);
  });

  it('push the other way in a stream from the nose', () => {
    const d = [0.1, 0.1, 0, 0];
    const base = surfaceWrench(fins, d, 1e4, 1, cg).forceBody;
    const nose = surfaceWrench(fins, d, 1e4, -1, cg).forceBody;
    expect(norm(add(base, nose))).toBeLessThan(1e-9);
  });

  it('move at their rate limit', () => {
    const next = stepSurfaces(fins, [0, 0, 0, 0], [0.3, -0.3, 0, 0.01], 0.1);
    expect(Math.abs(next[0])).toBeLessThanOrEqual(30 * DEG * 0.1 + 1e-12);
    expect(next[0]).toBeCloseTo(-next[1], 12);
    expect(next[2]).toBe(0);
  });
});

describe('recovery reserves', () => {
  it('keep the original reserve without a plan, the return reserve for a landing zone, none for an expended body', () => {
    const f9 = vehicleById('falcon9'), fh = vehicleById('falconheavy');
    expect(recoveryReserves(f9, false)).toEqual({ core: 0, boosters: 0 });
    expect(recoveryReserves(f9, true)).toEqual({ core: 0.12, boosters: 0.12 });
    expect(recoveryReserves(f9, true, { core: { kind: 'landingZone', zoneId: 'lz1' } }).core).toBe(0.15);
    expect(recoveryReserves(fh, true, { core: { kind: 'droneShip' }, boosters: [{ kind: 'landingZone', zoneId: 'lz1' }] }))
      .toEqual({ core: 0.12, boosters: 0.15 });
    expect(recoveryReserves(fh, true, { boosters: [{ kind: 'droneShip' }] })).toEqual({ core: 0, boosters: 0.12 });
  });
});

const fly = (vehicleId: string, payload: number, orbit: MissionConfig['orbit'], plan?: RecoveryPlan) =>
  flyWithReturns({ vehicleId, payload, orbit, plan, model: 'pointMass' });

describe('point-mass returns', () => {
  it('flies Falcon 9 back to Landing Zone 1 (Bandwagon-1)', { timeout: 120_000 }, () => {
    const sim = fly('falcon9', 1300, { ...orbitById('custom'), perigee: 590e3, apogee: 590e3, inclination: 45.4 },
      { core: { kind: 'landingZone', zoneId: 'lz1' } });
    const stage = sim.debris.find((d) => d.recovery)!;
    expect(stage.outcome).toBe('landed');
    expect(stage.recovery!.missDistance!).toBeLessThan(landingZoneById('lz1').radius);
    const keys = sim.events.map((e) => e.key);
    for (const key of ['evt.boostbackStart', 'evt.boostbackEnd', 'evt.entryBurnStart', 'evt.landingBurnStart']) expect(keys).toContain(key);
    expect(sim.events.find((e) => e.key === 'evt.boosterLandedZone')?.params?.zone).toBe('LZ-1');
    // Ordered as flown.
    const at = (key: string) => sim.events.find((e) => e.key === key)!.t;
    expect(at('evt.boostbackStart')).toBeLessThan(at('evt.boostbackEnd'));
    expect(at('evt.boostbackEnd')).toBeLessThan(at('evt.entryBurnStart'));
    expect(at('evt.entryBurnStart')).toBeLessThan(at('evt.landingBurnStart'));
    // Down, it stays on the pad while the flight goes on: it turns with the Earth.
    const target = stage.recovery!.target!, miss = stage.recovery!.missDistance!;
    const t0 = sim.state.t;
    while (sim.state.t < t0 + 300) sim.step(sim.suggestedDt());
    expect(Math.abs(distanceFromTarget(stage.r, target, sim.earth, sim.state.t) - miss)).toBeLessThan(0.01);
    expect(norm(sub(stage.v, groundVelocityEci(stage.r)))).toBeLessThan(1e-6);
  });

  // C01: the drone-ship reserve is sized for the mission, never above the vehicle's own
  it('sizes a lone stage\'s drone-ship reserve for its payload, and leaves Falcon Heavy\'s core alone', () => {
    const dragon = openTopVehicle(vehicleById('falcon9'), satelliteById('crewDragon'));
    const demo2 = droneShipReserve(dragon, 13055, 0.12);
    // (8.5 % with Falcon 9's published first-stage masses, F11)
    expect(demo2).toBeGreaterThan(0.08);
    expect(demo2).toBeLessThan(0.1);
    // a heavier payload separates slower and needs less to slow down
    expect(droneShipReserve(vehicleById('falcon9'), 1300, 0.12)).toBeGreaterThan(droneShipReserve(vehicleById('falcon9'), 15600, 0.12));
    expect(droneShipReserve(vehicleById('falcon9'), 0, 0.05)).toBe(0.05);
    const fh = vehicleById('falconheavy');
    expect(droneShipReserve(fh, 6465, 0.12)).toBe(0.12);
    expect(new VehicleModel(dragon, 13055, true, undefined, { core: { kind: 'droneShip' } }).recoveryReserve).toBeCloseTo(demo2, 10);
    // a return to the site keeps its own, larger reserve
    expect(new VehicleModel(vehicleById('falcon9'), 1300, true, undefined, { core: { kind: 'landingZone', zoneId: 'lz1' } }).recoveryReserve).toBe(0.15);
  });

  // C01: a lone Falcon 9 first stage to a drone ship, off a steep, fast ascent
  // with a heavy payload (Demo-2's 13 t to 51.6°). With the old fixed 1.4 km/s
  // entry burn it came through 3 km at ~300 m/s sideways with 30 t unburnt and
  // hit the sea beside the ship.
  it('flies Falcon 9\'s first stage to a drone ship off a heavy crewed ascent (Demo-2)', { timeout: 120_000 }, () => {
    const sim = fly('falcon9', 13055, { ...orbitById('custom'), perigee: 190e3, apogee: 211e3, inclination: 51.64 }, { core: { kind: 'droneShip' } });
    const stage = sim.debris.find((d) => d.recovery)!;
    expect(stage.outcome).toBe('landed');
    expect(stage.recovery!.missDistance!).toBeLessThan(stage.recovery!.target!.radius);
    expect(sim.events.some((e) => e.key === 'evt.boosterLandedShip')).toBe(true);
    // the entry burn now spends the propellant above the landing reserve
    expect(stage.recovery!.entryTargetSpeed!).toBeLessThan(1400);
    expect(stage.recovery!.propellant).toBeLessThan(0.5 * vehicleById('falcon9').stages[0].propellantMass * sim.vehicle.recoveryReserve);
    // the harness stops at the landing; the second stage, still burning, has not run dry
    expect(sim.isFailed()).toBe(false);
  });

  it('trims the boostback on the predicted miss, not on a wobble of the Δv still needed', { timeout: 240_000 }, () => {
    // Lesson 5.1's flight to 500 km: with 10 and 11 t on top the trim used to
    // stop at the first uptick of the Δv still needed, 40 m/s short, and the
    // stage came down 216 and 42 m off the pad at 79 and 35 m/s.
    for (const payloadMass of [10000, 11000]) {
      const sim = new Simulation(lessonConfig(missionDoc({
        vehicleId: 'falcon9', siteId: 'cape', satelliteId: 'cubesats', payloadMass, orbitId: 'leo', boosterRecovery: true,
        recoveryPlan: { core: { kind: 'landingZone', zoneId: 'lz1' } }, dynamics: { model: 'pointMass', wind: 'calm', seed: 20260919 },
      })), { headless: true });
      let stage: Debris | undefined;
      while (!sim.done && sim.state.t < 1200) {
        sim.step(sim.suggestedDt());
        stage ??= sim.debris.find((d) => d.recovery?.target);
        if (stage && !stage.alive) break;
      }
      expect(stage?.outcome, `${payloadMass} kg`).toBe('landed');
      expect(stage!.recovery!.missDistance!).toBeLessThan(5);
    }
  });

  it('flies Falcon Heavy\'s side boosters to LZ-1 and LZ-2 and its core to a drone ship (Arabsat-6A)', { timeout: 120_000 }, () => {
    const sim = fly('falconheavy', 6465, orbitById('gto'), {
      core: { kind: 'droneShip' }, boosters: [{ kind: 'landingZone', zoneId: 'lz1' }, { kind: 'landingZone', zoneId: 'lz2' }],
    });
    const zones = sim.events.filter((e) => e.key === 'evt.boosterLandedZone').map((e) => e.params?.zone).sort();
    expect(zones).toEqual(['LZ-1', 'LZ-2']);
    expect(sim.events.some((e) => e.key === 'evt.boosterLandedShip')).toBe(true);
    for (const d of sim.debris.filter((b) => b.recovery)) {
      expect(d.outcome).toBe('landed');
      expect(d.recovery!.missDistance!).toBeLessThan(d.recovery!.target!.radius);
    }
    // The ship is stationed where the core comes down, some 1,200 km downrange, 1,159 km
    // in the point mass (Of Course I Still Love You was 967 km out for the real flight).
    const core = sim.debris.find((d) => d.recovery?.target?.kind === 'droneShip')!;
    const ship = targetPosition(core.recovery!.target!, sim.earth, 0);
    const pad = groundPositionEci(sim.site.latitude * DEG, sim.site.longitude * DEG, 0, sim.plan.gmst0);
    const range = R_EARTH * Math.acos(dot(normalize(ship), normalize(pad)));
    expect(range).toBeGreaterThan(700e3);
    expect(range).toBeLessThan(1200e3);
  });

  // Flights that hit the sea 313, 269 and 493 m from the ship while an entry burn ended up to a step past its floor, spread its steering past
  // it, and the landing burn could lean 20° at most. All three burn down to the floor. What lands them is the prediction ending its burn there; the flight's own
  // step to the floor (debris.ts) only makes the two end alike, and without it they land as well. With the side boosters expended the core parts at 4 km/s
  // and its ship is 1,600 to 1,800 km out; with 18 % kept it has 24 t over and comes down more than 20° off the vertical.
  const home: RecoveryPlan = { core: { kind: 'droneShip' }, boosters: [{ kind: 'landingZone', zoneId: 'lz1' }, { kind: 'landingZone', zoneId: 'lz2' }] };
  it.each([
    ['with its side boosters expended, 6.5 t to a transfer orbit', 6465, 'gto', { core: { kind: 'droneShip' } }, {}],
    ['with its side boosters expended, 15 t to 500 km', 15000, 'leo', { core: { kind: 'droneShip' } }, {}],
    ['with more propellant than its entry burn can use', 6465, 'gto', home, { recoveryReserve: 0.18 }],
  ] as [string, number, string, RecoveryPlan, Partial<VehicleSpec>][])('lands Falcon Heavy\'s core on its ship %s', { timeout: 120_000 }, (_, payload, orbit, plan, change) => {
    const sim = flyWithReturns({ vehicleId: 'falconheavy', payload, orbit: orbitById(orbit), plan, model: 'pointMass', change });
    const core = sim.debris.find((d) => d.recovery?.target?.kind === 'droneShip')!;
    expect(core.outcome).toBe('landed');
    expect(core.recovery!.missDistance!).toBeLessThan(core.recovery!.target!.radius);
    if (change.recoveryReserve) expect(core.recovery!.landingLean!).toBeGreaterThan(LANDING_MAX_TILT);
  });

  it('flies Super Heavy back into the arms of the Starbase tower', { timeout: 120_000 }, () => {
    const sim = flyWithReturns({ vehicleId: 'starship', siteId: 'starbase', payload: 15600, orbit: orbitById('leo'),
      plan: { core: { kind: 'landingZone', zoneId: 'olm' } }, model: 'pointMass' });
    const booster = sim.debris.find((d) => d.recovery)!;
    expect(booster.recovery!.caught).toBe(true);
    expect(booster.outcome).toBe('landed');
    expect(booster.recovery!.missDistance!).toBeLessThan(landingZoneById('olm').radius);
    expect(sim.events.some((e) => e.key === 'evt.boosterCaught')).toBe(true);
    // Held by the arms, its base 13 m above the launch mount it lifted off from:
    // its height above the ground less the site's altitude. That height is
    // above the WGS-84 ellipsoid, where the pad stands (plan S20-WL, group (b));
    // this read it as |r| − 6 378 137 m, the height over the sphere, which at
    // Starbase (25.997° N) lies 4.08 km above the ellipsoid, so the caught
    // booster read −4 067.8 m; above WGS-84, 12.98 m (measured on the parked
    // re-baseline, d7a6fea6). The same quantity on WGS-84, the same 8-18 m
    // bounds: the owner's answer "3.ก" of 2026-10-18.
    const height = sim.earth.height(sim.state.t, booster.r) - sim.site.altitude;
    expect(height).toBeGreaterThan(8);
    expect(height).toBeLessThan(18);
  });

  it('keeps the original downrange recovery when there is no plan', () => {
    const sim = fly('falcon9', 1000, orbitById('leo'));
    const stage = sim.debris.find((d) => d.recovery)!;
    expect(stage.recovery!.target).toBeUndefined();
    expect(stage.outcome).toBe('landed');
    expect(sim.events.some((e) => e.key.startsWith('evt.boostback'))).toBe(false);
  });

  it('flies a stage planned "downrange" exactly as with no plan at all', { timeout: 120_000 }, () => {
    const free = fly('falcon9', 1000, orbitById('leo'));
    const planned = fly('falcon9', 1000, orbitById('leo'), { core: { kind: 'downrange' } });
    const a = free.debris.find((d) => d.recovery)!, b = planned.debris.find((d) => d.recovery)!;
    expect(b.recovery!.target).toBeUndefined();
    expect(b.outcome).toBe(a.outcome);
    expect(b.impact).toEqual(a.impact);
    expect(planned.events.map((e) => e.key)).toEqual(free.events.map((e) => e.key));
  });

  it('keeps nothing back for an expended stage, and brings the rest of the plan home', { timeout: 120_000 }, () => {
    const fh = vehicleById('falconheavy');
    const plan: RecoveryPlan = { core: { kind: 'expended' }, boosters: [{ kind: 'landingZone', zoneId: 'lz1' }, { kind: 'expended' }] };
    expect(recoveryReserves(fh, true, plan)).toEqual({ core: 0, boosters: 0.15 });
    const sim = fly('falconheavy', 6465, orbitById('gto'), plan);
    const recovered = sim.debris.filter((d) => d.recovery);
    // one side booster flown home; the other and the core are expended
    expect(recovered.map((d) => d.recovery!.target?.id)).toEqual(['lz1']);
    expect(recovered[0].outcome).toBe('landed');
    expect(sim.events.filter((e) => e.key === 'evt.boosterLandedZone').map((e) => e.params?.zone)).toEqual(['LZ-1']);
  });
});

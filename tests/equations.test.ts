import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { vehicleById } from '../src/data/vehicles';
import { orbitById } from '../src/data/orbits';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { captureFrame, cloneFrame, interpolateFrames, type VisualFrame } from '../src/physics/frame';
import { add, norm, sub } from '../src/physics/vec3';
import { OMEGA_EARTH } from '../src/physics/constants';
import { ecefFromGeodetic } from '../src/astro/base/geodesy';
import { ENGINEER_EQUATIONS, EXPLORE_EQUATIONS, equations, type Equation, type EquationContext } from '../src/ui/equations-model';
import type { MissionConfig } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

function mission(model: 'sixDof' | 'pointMass'): MissionConfig {
  const vehicle = vehicleById('falcon9');
  return { vehicleId: 'falcon9', satelliteId: 'cubesats', siteId: 'cape', orbit: orbitById('leo'), launchTime: LAUNCH_TIME,
    guidance: guidanceForVehicle(vehicle, DEFAULT_GUIDANCE, model), guidanceResolved: true, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false,
    dynamics: model === 'sixDof' ? { model: 'sixDof', wind: 'crosswind', seed: 20260919 } : { model: 'pointMass', wind: 'calm', seed: 1 } } as MissionConfig;
}
const context = (sim: Simulation): EquationContext => ({ siteLatitudeDeg: sim.site.latitude, siteAltitudeM: sim.site.altitude,
  activeStage: sim.vehicle.active, usablePropellant: (stage) => sim.vehicle.usablePropellant(stage) });
const byId = (list: Equation[], id: Equation['id']) => list.find((e) => e.id === id)!;

describe('the equation record (roadmap E02)', () => {
  for (const model of ['sixDof', 'pointMass'] as const) {
    it(`balances Newton's law, the thrust and the Δv book over a Falcon 9 ascent (${model})`, { timeout: 120_000 }, () => {
      const sim = new Simulation(mission(model), { headless: true });
      // The speed the stack has on the pad before it moves, the start of the
      // Δv book: the Earth's turn times the pad's distance from the axis. The
      // pad stands on WGS-84 (plan S20-WL, group (b)), at (N + h)·cos φ from the
      // axis; this read ω(R⊕ + h)·cos φ, the pad on the 6 378 137 m sphere,
      // 408.499 m/s at the Cape against the pad's own 408.813, and the six-DOF
      // book's residual read 3.18 × 10⁻³ on the parked re-baseline (d7a6fea6;
      // 6.0 × 10⁻⁵ with the pad's speed; the point mass 3.31 × 10⁻³ and
      // 6.1 × 10⁻⁴). The same quantity on WGS-84, the same bounds: the owner's
      // answer "3.ก" of 2026-10-18.
      const pad = ecefFromGeodetic(sim.site.latitude * Math.PI / 180, 0, sim.site.altitude);
      const v0 = OMEGA_EARTH * Math.hypot(pad.x, pad.y);
      let steps = 0, worstNewton = 0, worstThrust = 0, worstBudget = 0;
      while (sim.state.t < 150) {
        sim.step(sim.suggestedDt());
        const e = sim.state.eom;
        if (sim.state.t > 0.5 && sim.state.status === 'ascent') expect(e).toBeDefined();
        if (!e || (e.integrator !== 'rigid' && e.integrator !== 'pointMass')) continue;
        expect(e.integrator).toBe(model === 'sixDof' ? 'rigid' : 'pointMass');
        const sum = add(add(e.thrustAccel, e.aeroAccel), e.gravityAccel);
        worstNewton = Math.max(worstNewton, norm(sub(e.measuredAccel, sum)) / norm(e.measuredAccel));
        worstThrust = Math.max(worstThrust, Math.abs(e.vacuumThrust - e.pressure * e.exitArea - e.thrust) / Math.max(1, e.thrust));
        const l = e.losses;
        worstBudget = Math.max(worstBudget, Math.abs(l.dvThrust - l.gravity - l.drag - l.steering - (e.speedEnd - v0)) / Math.max(100, l.dvThrust));
        steps++;
      }
      expect(steps).toBeGreaterThan(model === 'sixDof' ? 10000 : 500);
      // The step's mean acceleration against its start: the integrator's own sub-step spread,
      // worst through staging and the slews (0.4 %); the panel calls a balance good under 1 %.
      expect(worstNewton).toBeLessThan(5e-3);
      // T = T_vac − p·A_e is how every engine's thrust is computed.
      expect(worstThrust).toBeLessThan(1e-12);
      expect(worstBudget).toBeLessThan(model === 'sixDof' ? 1e-3 : 5e-3);
    });
  }

  it('leaves the flight untouched: no record in the telemetry, and none outside flight steps', () => {
    const sim = new Simulation(mission('sixDof'), { headless: true });
    sim.step(sim.suggestedDt());
    expect(sim.state.status).toBe('prelaunch');
    expect(sim.state.eom).toBeUndefined();
    while (sim.state.t < 5) sim.step(sim.suggestedDt());
    expect(sim.telemetry.every((sample) => !('eom' in sample))).toBe(true);
  });

  it('is not written in a flight built without it (the tuner\'s), which flies the same', () => {
    const on = new Simulation(mission('pointMass'), { headless: true });
    const off = new Simulation(mission('pointMass'), { headless: true, equations: false });
    while (on.state.t < 60) {
      on.step(on.suggestedDt());
      off.step(off.suggestedDt());
      expect(off.state.eom).toBeUndefined();
    }
    expect(on.state.eom).toBeDefined();
    expect(off.state.t).toBe(on.state.t);
    expect(off.state.r).toEqual(on.state.r);
    expect(off.state.v).toEqual(on.state.v);
  });
});

describe('the equations panel\'s numbers', () => {
  const sim = new Simulation(mission('sixDof'), { headless: true });
  const frames: { t: number; frame: VisualFrame; list: Equation[]; gost: Equation[] }[] = [];
  const marks = [30, 62, 165, 200];
  let k = 0;
  while (k < marks.length) {
    sim.step(sim.suggestedDt());
    if (sim.state.t >= marks[k]) {
      const frame = captureFrame(sim);
      frames.push({ t: sim.state.t, frame, list: equations(frame, context(sim), 'engineer', 'iso'), gost: equations(frame, context(sim), 'engineer', 'gost') });
      k++;
    }
  }

  it('shows the Explore set in the Explore mode and the whole set in the Engineer mode', () => {
    expect(equations(frames[0].frame, context(sim), 'explore', 'iso').map((e) => e.id)).toEqual([...EXPLORE_EQUATIONS]);
    expect(frames[0].list.map((e) => e.id)).toEqual([...ENGINEER_EQUATIONS]);
    expect(EXPLORE_EQUATIONS).not.toContain('pressureThrust');
    expect(EXPLORE_EQUATIONS).not.toContain('visViva');
  });

  it('balances every equation that has an independent left-hand side, through max-q', () => {
    for (const { list } of frames.slice(0, 2)) {
      for (const e of list) {
        expect(e.available, e.id).toBe(true);
        if (e.check) expect(e.check.ok, `${e.id} ${e.check.relative}`).toBe(true);
      }
      for (const id of ['newton', 'budget', 'pressureThrust', 'visViva', 'gravity', 'euler', 'quaternion', 'control'] as const) expect(byId(list, id).check).toBeDefined();
    }
  });

  it('says when a limiter, not the gain, sets the rate command', () => {
    // T+165 s: between the stages (MECO at T+159 s, the second stage lit at T+170 s) nothing steers, the stack drifts off its
    // command, and the loop asks for its greatest rate from T+161 to T+171 s. It was T+135 s, on the slew after the load
    // relief let go, until the ascent's command was held to 1 °/s (docs/PHYSICS.md §5.1).
    const control = byId(frames[2].list, 'control');
    expect(control.check).toBeUndefined();
    expect(control.note).toBe('eq.note.rateLimited');
  });

  it('says so where the stage will drop a tank: one mass ratio over the whole load is less than the Δv left', () => {
    const angara = vehicleById('angaraa5');
    const cfg = { ...mission('pointMass'), vehicleId: 'angaraa5', siteId: 'plesetsk', orbit: orbitById('gto'), payloadMassOverride: 2600, guidance: guidanceForVehicle(angara, DEFAULT_GUIDANCE, 'pointMass', 2600) };
    const flight = new Simulation(cfg, { headless: true });
    while (flight.vehicle.active?.index !== 2 || !flight.vehicle.active.ignited) flight.step(flight.suggestedDt());
    const rocket = () => byId(equations(captureFrame(flight), context(flight), 'engineer', 'iso'), 'rocket');
    // the Briz-M alone, its ring tank on
    expect(rocket().note).toBe('eq.note.dropTank');
    expect(rocket().values.dvAll - rocket().values.dv).toBeGreaterThan(300);
    const briz = flight.vehicle.active!, { dropTank, ...rest } = briz.spec;
    briz.spec = { ...rest, dryMass: briz.spec.dryMass - dropTank!.mass };
    expect(rocket().note).toBeUndefined();
  });

  it('writes α and β alike in both standards, from each one\'s axes', () => {
    for (const { list, gost } of frames) {
      const iso = byId(list, 'aeroAngles'), g = byId(gost, 'aeroAngles');
      if (!iso.available) continue;
      expect(g.values.alpha).toBeCloseTo(iso.values.alpha, 12);
      expect(g.values.vy).toBeCloseTo(-iso.values.w, 9);
      expect(g.values.vz).toBeCloseTo(iso.values.v, 9);
      expect(Math.atan2(iso.values.w, iso.values.u)).toBeCloseTo(iso.values.alpha, 9);
      expect(-Math.atan2(g.values.vy, g.values.vx)).toBeCloseTo(g.values.alpha, 9);
    }
  });

  it('turns the Euler rows into each standard\'s axes and signs', () => {
    const iso = byId(frames[1].list, 'euler').rows!, gost = byId(frames[1].gost, 'euler').rows!;
    expect(gost.find((r) => r.axis === 'pitch')!.left).toBeCloseTo(iso.find((r) => r.axis === 'pitch')!.left, 9);
    expect(gost.find((r) => r.axis === 'yaw')!.right).toBeCloseTo(-iso.find((r) => r.axis === 'yaw')!.right, 9);
  });

  // Since the owner's decision of 2026-10-17 a vacuum engine has its nozzle's exit area (the Merlin Vacuum's 8.5 m²), and
  // above the air the term takes almost nothing (src/physics/nozzle.ts, Task 3 (g); the parked re-baseline's c6191ee).
  it('marks what does not apply on the second stage above the air, and gives the vacuum engine its exit area', () => {
    const upper = frames[3].list;
    const pressure = byId(upper, 'pressureThrust');
    expect(pressure.note).toBeUndefined();
    expect(pressure.values.Ae).toBeGreaterThan(8);
    expect(pressure.values.loss).toBeLessThan(1e-3 * pressure.values.vac);
    expect(pressure.check!.ok).toBe(true);
    expect(byId(upper, 'rocket').values.isp).toBeGreaterThan(340);
  });

  it('copies the record with every frame handed out, live or interpolated', () => {
    const a = frames[0].frame, copy = cloneFrame(a);
    expect(copy.eom).toEqual(a.eom);
    copy.eom!.measuredAccel.x = 1e9;
    expect(a.eom!.measuredAccel.x).not.toBe(1e9);
    const later = { ...cloneFrame(a), t: a.t + 0.1 };
    const mid = interpolateFrames(a, later, a.t + 0.05);
    expect(mid.eom).toEqual(a.eom);
    expect(mid.eom).not.toBe(a.eom);
  });
});

describe('why the panel has no air term (M-LAUNCH-060)', () => {
  // One frame per state the panel is asked about: the reason is chosen from the
  // frame, not from "not integrated or ≤ 1 m/s", which said "no air at this
  // height" on the pad, after a landing and in a replay frame without a record.
  const sim = new Simulation(mission('sixDof'), { headless: true });
  const pad = captureFrame(sim);
  while (sim.state.t < 30) sim.step(sim.suggestedDt());
  const flying = captureFrame(sim);
  const reasons = (frame: VisualFrame) => {
    const list = equations(frame, context(sim), 'engineer', 'iso');
    return { drag: byId(list, 'drag'), angles: byId(list, 'aeroAngles') };
  };

  it('says the air is still on the pad, before liftoff, and that a wind there is not flown yet', () => {
    expect(pad.status).toBe('prelaunch');
    const calm: VisualFrame = { ...cloneFrame(pad), airspeed: 0, q: 0 };
    expect(reasons(calm).drag).toMatchObject({ available: false, reason: 'eq.none.stillAir' });
    expect(reasons(calm).angles).toMatchObject({ available: false, reason: 'eq.none.stillAir' });
    // The crosswind mission: the wind blows over the pad, and α and β read it, but no step has flown it.
    const windy: VisualFrame = { ...cloneFrame(pad), airspeed: 5 };
    expect(reasons(windy).drag).toMatchObject({ available: false, reason: 'eq.none.prelaunch' });
  });

  it('says the air is still after a landing', () => {
    const landed: VisualFrame = { ...cloneFrame(flying), status: 'landed', airspeed: 0, q: 0 };
    landed.eom = { ...landed.eom!, airspeed: 0, dynamicPressure: 0 };
    const { drag, angles } = reasons(landed);
    expect(drag).toMatchObject({ available: false, reason: 'eq.none.stillAir' });
    expect(angles).toMatchObject({ available: false, reason: 'eq.none.stillAir' });
  });

  it('says a replayed frame carries no record, not that there is no air', () => {
    const replayed = cloneFrame(flying);
    delete replayed.eom;
    expect(reasons(replayed).drag).toMatchObject({ available: false, reason: 'eq.none.noRecord' });
  });

  it('says there is no air in orbit, live or replayed, not that the record is missing', () => {
    // stepOrbit, the escape and rendezvous never write a record: a frame in vacuum has no air to blame on it.
    const orbit: VisualFrame = { ...cloneFrame(flying), status: 'orbit', altitude: 400_000, airspeed: 7600 };
    delete orbit.eom;
    expect(reasons(orbit).drag).toMatchObject({ available: false, reason: 'eq.none.noAir' });
  });

  it('says a live escape through dense air has no record, not that there is no air', () => {
    const escape: VisualFrame = { ...cloneFrame(flying), status: 'abort', altitude: 5000, airspeed: 200 };
    delete escape.eom;
    expect(reasons(escape).drag).toMatchObject({ available: false, reason: 'eq.none.noRecord' });
  });

  it('says a landed vehicle in a wind has no record, not that the air is still', () => {
    // Six-DOF after landing: the airspeed is the scenario wind, and α and β read it.
    const landed: VisualFrame = { ...cloneFrame(flying), status: 'landed', altitude: 0, airspeed: 6 };
    delete landed.eom;
    expect(reasons(landed).drag).toMatchObject({ available: false, reason: 'eq.none.noRecord' });
  });

  it('says the air is still about a flown vehicle that has no airspeed', () => {
    const hover = cloneFrame(flying);
    hover.eom = { ...hover.eom!, airspeed: 0.5 };
    expect(hover.eom.density).toBeGreaterThan(0);
    expect(reasons(hover).drag).toMatchObject({ available: false, reason: 'eq.none.stillAir' });
  });

  it('still says there is no air where there is none', () => {
    const high = cloneFrame(flying);
    high.eom = { ...high.eom!, density: 0, dynamicPressure: 0 };
    expect(reasons(high).drag).toMatchObject({ available: false, reason: 'eq.none.noAir' });
    expect(reasons(flying).drag.available).toBe(true);
  });
});

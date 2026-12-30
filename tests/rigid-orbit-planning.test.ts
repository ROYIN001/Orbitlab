import { afterEach, describe, expect, it, vi } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { rigidMission } from './rigid-harness';
import { buildRigidVehicle } from '../src/physics/rigid/mass';
import { quatFromBasis } from '../src/physics/rigid/math';
import { elementsFromState } from '../src/physics/orbital';
import { cross, norm, normalize, scale, v3 } from '../src/physics/vec3';
import * as prediction from '../src/physics/rigid/orbit-prediction';
import { DEG, G0, MU_EARTH, R_EARTH, J2_EARTH } from '../src/physics/constants';

const boundary = (sim: Simulation) => sim.burns;

function cutoffFixture() {
  const sim = new Simulation(rigidMission('leo'), { headless: true });
  sim.state.t = 0; sim.step(0);
  sim.pending = [];
  sim.vehicle.stages[0].attached = false; sim.vehicle.activeIndex = 1; sim.vehicle.fairingAttached = false;
  sim.vehicle.stages[1].propellant = 20000;
  sim.vehicle.cutoffStage(sim.vehicle.stages[1], 476);
  const r = { x: -1911760.9277536185, y: 5531958.611252583, z: 3002423.2014054745 };
  const v = { x: -7529.928274189406, y: -1983.8878754978946, z: -1141.0086645731217 };
  const x = normalize(v), z = normalize(cross(r, v)), y = normalize(cross(z, x));
  const state = { r, v, attitudeQ: quatFromBasis(x, y, z), omegaBody: v3() };
  const snapshot = buildRigidVehicle(sim.vehicle, { pressure: 0, coreThrottle: 0, boosterThrottle: 0, time: 476.0780467593383 });
  Object.assign(sim.state, { ...state, t: 476.0780467593383, status: 'coast', liftoff: true,
    dir: x, altitude: norm(r) - 6378137, altitudeAGL: norm(r) - 6378137, mass: snapshot.mass,
    thrust: 0, throttle: 0, coreThrottle: 0, boosterThrottle: 0,
    elements: elementsFromState(r, v), rigid: sim.rigidRuntime!.telemetry(state, 476.0780467593383, snapshot) });
  sim.rigidRuntime!.snapshot = snapshot;
  sim.plan.burns = [{ id: 'shape', kind: 'shapeAtApoapsis', atU: 'asap', targetPeriapsis: 500000,
    targetInclination: sim.plan.target.inclination, dvEstimate: 85, done: false }];
  return sim;
}

afterEach(() => vi.restoreAllMocks());

describe('J2-consistent six-DOF burn planning', () => {
  it('can schedule a node plane change on an exact circular equatorial J2 orbit without a unique apex', () => {
    const sim = cutoffFixture(), radius = R_EARTH + 500000;
    sim.state.r = v3(radius, 0, 0);
    sim.state.v = v3(0, Math.sqrt(MU_EARTH / radius * (1 + 1.5 * J2_EARTH * (R_EARTH / radius) ** 2)), 0);
    sim.state.elements = elementsFromState(sim.state.r, sim.state.v);
    boundary(sim).scheduleNextBurn(sim.state.elements);
    expect(sim.state.status).toBe('coast');
    expect(sim.state.currentBurn?.kind).toBe('shapeAtApoapsis');
    expect(sim.state.nextBurnTime).toBeGreaterThan(sim.state.t);
    expect(sim.events.some(event => event.key === 'evt.burnPredictionUnavailable')).toBe(false);
  });

  it('delivers a real physical-apex correction when the frozen conic already meets the old cutoff condition', () => {
    const sim = cutoffFixture();
    expect(sim.state.elements.apoapsisAlt).toBeGreaterThan(498000);
    boundary(sim).scheduleNextBurn(sim.state.elements);
    const correction = sim.state.currentBurn!;
    expect(correction.physicalApoapsis).toBe(500000);
    expect(sim.plan.burns.map(b => b.kind)).toEqual(['raiseApoapsis', 'shapeAtApoapsis']);
    sim.pending = [];
    boundary(sim).startBurn(correction);
    boundary(sim).checkBurn(sim.state.elements);
    expect(correction.done).toBe(false); // cannot finish before physical ignition/impulse
    const fuel = sim.vehicle.active!.propellant, mass = sim.vehicle.totalMass();
    let maximumDelivered = 0;
    for (let count = 0; count < 4000 && !correction.done && !sim.done; count++) {
      sim.step(sim.suggestedDt());
      maximumDelivered = Math.max(maximumDelivered, boundary(sim).rigidTransfer?.deliveredDv ?? 0);
    }
    expect(correction.done).toBe(true);
    expect(maximumDelivered).toBeGreaterThan(0);
    // The burn is cut off on the orbit its tail-off leaves behind, so the
    // correction is only complete once that tail-off has been flown — and the
    // next burn is planned from there.
    for (let count = 0; count < 1000 && sim.vehicle.inTransient(sim.state.t); count++) sim.step(sim.suggestedDt());
    expect(sim.vehicle.inTransient(sim.state.t)).toBe(false);
    const delivered = G0 * sim.vehicle.active!.spec.engine.ispVac * Math.log(mass / sim.vehicle.totalMass());
    expect(delivered).toBeGreaterThan(3);
    expect(sim.vehicle.active!.propellant).toBeLessThan(fuel);
    expect(boundary(sim).stalledReplans).toBe(0);
    expect(sim.state.currentBurn?.kind).toBe('shapeAtApoapsis');
    const apex = prediction.nextApsis(sim.earth, sim.state, sim.state.t, 'apoapsis')!;
    expect(apex.radiusM - 6378137).toBeGreaterThan(499000);
    expect(apex.radiusM - 6378137).toBeLessThan(502000);
  });

  // The fixture a little faster, its physical apex above the 500 km circle:
  // by default 516 km, outside the 10 km band the orbit is judged on, the way
  // a Fregat's parking orbit from Plesetsk comes out 617.6 km for a 600 km one.
  function highApexFixture(speedFactor = 1.001, apexKm: [number, number] = [510, 520]) {
    const sim = cutoffFixture();
    sim.state.v = scale(sim.state.v, speedFactor);
    sim.state.elements = elementsFromState(sim.state.r, sim.state.v);
    const apex = prediction.nextApsis(sim.earth, sim.state, sim.state.t, 'apoapsis', { includeInitial: true })!.radiusM - R_EARTH;
    expect(apex).toBeGreaterThan(apexKm[0] * 1e3);
    expect(apex).toBeLessThan(apexKm[1] * 1e3);
    return sim;
  }

  it('circularises first and lowers a high apex after it when the shaping burn is the last', () => {
    const sim = highApexFixture();
    boundary(sim).scheduleNextBurn(sim.state.elements);
    // No lowering burn ahead of it: that would turn the stage retrograde and back.
    expect(sim.plan.burns.map(b => b.kind)).toEqual(['shapeAtApoapsis']);
    expect(sim.state.currentBurn?.kind).toBe('shapeAtApoapsis');
    expect(sim.state.currentBurn?.physicalObjective).toEqual({ measure: 'lowest', altitudeM: 500000 });
  });

  it('still lowers first an apex above the planner\'s band but inside the judged one', () => {
    // 509 km: circularised there it would stay, 1 km inside the band's edge;
    // lowered first, the aimed circularisation centres the orbit.
    const sim = highApexFixture(1.000745, [508, 510]);
    boundary(sim).scheduleNextBurn(sim.state.elements);
    expect(sim.plan.burns.map(b => b.kind)).toEqual(['raiseApoapsis', 'shapeAtApoapsis']);
    expect(sim.state.currentBurn?.physicalApoapsis).toBe(500000);
  });

  it('still lowers a high apex first when the shaping burn has a plane change to fly', () => {
    const sim = highApexFixture();
    sim.plan.target = { ...sim.plan.target, inclination: sim.plan.target.inclination + 1 * DEG };
    boundary(sim).scheduleNextBurn(sim.state.elements);
    expect(sim.plan.burns.map(b => b.kind)).toEqual(['raiseApoapsis', 'shapeAtApoapsis']);
    expect(sim.state.currentBurn?.physicalApoapsis).toBe(500000);
    expect(sim.state.currentBurn?.lowering).toBe(true);
  });

  it('does not re-plan a scheduled burn when an attitude-gas reservoir runs dry', () => {
    const sim = cutoffFixture(); boundary(sim).scheduleNextBurn(sim.state.elements);
    const burn = sim.state.currentBurn!, context = boundary(sim).rigidOrbitContext();
    const configuration = sim.state.rigid!.configurationId!;
    sim.state.rigid = { ...sim.state.rigid!, configurationId: configuration.split('|').filter(part => part !== 's2.rcs').join('|') };
    expect(sim.state.rigid.configurationId).not.toBe(configuration);
    expect(boundary(sim).rigidOrbitContext()).toBe(context);
    boundary(sim).checkCoast(sim.state.elements);
    expect(sim.state.currentBurn).toBe(burn);
    expect(sim.pending.filter(action => action.label === 'burnStart')).toHaveLength(1);
  });

  it('replans a changed coast and never executes a stale scheduled burn under manual control', () => {
    const sim = cutoffFixture(); boundary(sim).scheduleNextBurn(sim.state.elements);
    const burn = sim.state.currentBurn!;
    expect(boundary(sim).rigidBurnForecast).not.toBeNull();
    sim.setRigidCommand({ mode: 'manual', rates: v3(0.01, 0, 0), throttle: 0 });
    expect(boundary(sim).rigidBurnForecast).toBeNull();
    boundary(sim).startBurn(burn);
    expect(sim.state.status).toBe('coast'); expect(sim.state.thrust).toBe(0);
    sim.setRigidCommand({ mode: 'auto', rates: v3(), throttle: 0 });
    boundary(sim).checkCoast(sim.state.elements);
    expect(sim.pending.filter(action => action.label === 'burnStart')).toHaveLength(1);
    expect(sim.state.currentBurn).not.toBe(burn);
    const firstForecast = boundary(sim).rigidBurnForecast;
    sim.vehicle.active!.engineFraction = 0.8;
    boundary(sim).checkCoast(sim.state.elements);
    expect(boundary(sim).rigidBurnForecast).not.toBe(firstForecast);
    expect(sim.pending.filter(action => action.label === 'burnStart')).toHaveLength(1);
  });

  it('retains physical state and an honest off-target result if a needed forecast has no solution', () => {
    const sim = cutoffFixture();
    const before = structuredClone({ r: sim.state.r, v: sim.state.v, rigid: sim.state.rigid, mass: sim.state.mass });
    vi.spyOn(prediction, 'nextApsis').mockReturnValue(null);
    boundary(sim).scheduleNextBurn(sim.state.elements);
    expect({ r: sim.state.r, v: sim.state.v, rigid: sim.state.rigid, mass: sim.state.mass }).toEqual(before);
    expect(sim.state.status).toBe('orbit'); expect(sim.state.note).toBe('orbitOffTarget');
    expect(sim.events.slice(-2).map(e => e.key)).toEqual(['evt.burnPredictionUnavailable', 'evt.offTargetOrbit']);
    expect(sim.events.some(e => e.key === 'evt.insufficientDv')).toBe(false);
  });

  it('does not count operator mode changes before ignition as failed physical correction attempts', () => {
    const sim = cutoffFixture(); boundary(sim).scheduleNextBurn(sim.state.elements);
    const fuel = sim.vehicle.active!.propellant;
    for (let attempt = 0; attempt < 5; attempt++) {
      sim.setRigidCommand({ mode: 'manual', rates: v3(), throttle: 0 });
      sim.setRigidCommand({ mode: 'auto', rates: v3(), throttle: 0 });
      boundary(sim).checkCoast(sim.state.elements);
      expect(sim.state.status).toBe('coast');
      expect(sim.state.currentBurn?.physicalApoapsis).toBe(500000);
    }
    expect(sim.vehicle.active!.propellant).toBe(fuel);
    expect(sim.events.some(e => e.key === 'evt.burnPredictionUnavailable')).toBe(false);
  });

  it('nor as one of the two last corrections: the stage below that leaves after the cut-off changes the context as well', () => {
    const sim = highApexFixture();
    // 505 x 517 km in the field for a circle of 500 km, with no burn of the plan left
    const r = scale(normalize(sim.state.r), R_EARTH + 505e3), rp = norm(r);
    sim.state.r = r; sim.state.v = scale(normalize(cross(cross(r, sim.state.v), r)), Math.sqrt(MU_EARTH * (2 / rp - 2 / (rp + R_EARTH + 526e3))));
    sim.state.elements = elementsFromState(sim.state.r, sim.state.v);
    sim.plan.burns = []; sim.plan.target = { ...sim.plan.target, inclination: sim.state.elements.i };
    vi.spyOn(sim.burns, 'replanRemainingBurns').mockImplementation(() => { sim.plan.burns = []; });
    boundary(sim).scheduleNextBurn(sim.state.elements);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(sim.state.status, `${attempt}`).toBe('coast');
      expect(sim.state.currentBurn?.physicalObjective, `${attempt}`).toBeDefined();
      expect(boundary(sim).finalCorrections).toBe(1);
      sim.setRigidCommand({ mode: 'manual', rates: v3(), throttle: 0 });
      sim.setRigidCommand({ mode: 'auto', rates: v3(), throttle: 0 });
      boundary(sim).checkCoast(sim.state.elements);
    }
  });
});

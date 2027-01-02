/**
 * The attitude thrusters of Electron's kick stage (S20-LV §25; docs/SIXDOF-VEHICLE-DATA.md). Curie's nozzle is fixed, so the cold gas
 * alone turns the stage and holds it in a burn. Its pairs stood 0.3 m apart across the 0.5 m stage while the controller counted each
 * nozzle's arm to the centre of mass, 2.4 to 3 m with a long payload, and the roll nozzles' too: it turned the stage faster than the
 * pairs could stop it. With 282 kg to the station's orbit in six-DOF the nose swung about, 21 degrees from side to side, through the
 * first two burns until the 3 kg of gas were gone, and the last burn waited for an attitude in vain.
 */
import { describe, expect, it } from 'vitest';
import { VEHICLES, vehicleById } from '../src/data/vehicles';
import { assemble } from '../src/design/assemble';
import { remix } from '../src/design/remix';
import { julianDate } from '../src/physics/orbital';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { VehicleModel } from '../src/physics/vehicle';
import { buildRigidVehicle } from '../src/physics/rigid/mass';
import { RigidRuntime } from '../src/physics/rigid/runtime';
import { allocateRcs } from '../src/physics/rigid/actuators';
import { quatAngularDistance, quatFromAxisAngle, quatIdentity, quatRotate } from '../src/physics/rigid/math';
import { rcsGeometry, STAGE_RCS, thrusterMomentArm } from '../src/physics/rigid/vehicle-data';
import { add, norm, scale, v3 } from '../src/physics/vec3';

const DEG = Math.PI / 180;
const EARTH = flightEarth(julianDate(new Date(Date.UTC(2026, 8, 15, 12, 0, 0))), FLIGHT_DATA);
const electron = vehicleById('electron'), curie = electron.stages[2];

/** The kick stage alone, under a satellite 5.5 m long and 2.5 m wide. */
function kickStage(payload: number) {
  const vm = new VehicleModel(electron, payload);
  vm.separateStage(vm.stages[0], 155);
  vm.jettisonFairing();
  vm.separateStage(vm.stages[1], 565);
  return (_elapsed: number, consumed: Record<string, number>) =>
    buildRigidVehicle(vm, { payloadDiameter: 2.5, payloadLength: 5.5, rcsConsumedKgByStage: consumed });
}

describe("the thrusters of Electron's kick stage", () => {
  it('stand in opposed pairs across its rim, and only they are counted by the pair', () => {
    const jets = rcsGeometry('electron', curie).thrusters;
    expect(jets).toHaveLength(12);
    for (const [name, axis] of [['roll', 'x'], ['pitch', 'y'], ['yaw', 'z']] as const) for (const sign of [1, -1]) {
      const pair = jets.filter((jet) => jet.id.includes(`.${name}.${sign}.`));
      // about any centre of mass the same couple, 2 x 5 N x 0.6 m, and no push
      const moment = pair.reduce((sum, jet) => add(sum, scale(thrusterMomentArm(jet, v3(3, 0.2, -0.1)), jet.maxThrust)), v3());
      expect(pair.map((jet) => jet.couple)).toEqual([axis, axis]);
      expect(norm(pair.reduce((sum, jet) => add(sum, scale(jet.directionBody, jet.maxThrust)), v3()))).toBeLessThan(1e-12);
      expect(moment[axis]).toBeCloseTo(sign * 5 * curie.diameter, 10);
      expect(norm(moment)).toBeCloseTo(5 * curie.diameter, 10);
    }
    expect(Object.keys(STAGE_RCS).filter((id) => STAGE_RCS[id].rim)).toEqual(['curie']);
    for (const spec of VEHICLES) for (const stage of spec.stages) if (stage.id !== 'curie') {
      expect(rcsGeometry(spec.id, stage).thrusters.some((jet) => jet.couple), `${spec.id} ${stage.id}`).toBe(false);
    }
  });

  it('turn it with what the controller plans on, under a light and a heavy satellite 5.5 m long', () => {
    for (const payload of [50, 282]) {
      const snapshot = kickStage(payload)(0, {});
      const runtime = new RigidRuntime({ model: 'sixDof', wind: 'calm', seed: 42 }, 'vehicle', { earth: EARTH });
      // 0.35 of the pair's couple is the share the controller brakes with
      const planned = runtime.coastArrestRate(snapshot, 1) * snapshot.inertia[4];
      expect(planned).toBeCloseTo(0.35 * 5 * curie.diameter, 9);
      for (const axis of ['y', 'z'] as const) {
        const given = allocateRcs(snapshot.rcsThrusters, { ...v3(), [axis]: planned }, snapshot.cg, snapshot.aero.referenceLength);
        expect(given.wrench.momentBody[axis] / planned, `${payload} kg, ${axis}`).toBeGreaterThan(0.95);
        expect(norm(given.wrench.forceBody)).toBeLessThan(0.05);
      }
    }
  });

  it('bring a heavy satellite round once, without swinging back and forth', () => {
    const provider = kickStage(282);
    const runtime = new RigidRuntime({ model: 'sixDof', wind: 'calm', seed: 42 }, 'kick-stage-turn', { earth: EARTH });
    let state = { r: v3(1e12, 0, 0), v: v3(), attitudeQ: quatFromAxisAngle(v3(0, 1, 0), 20 * DEG), omegaBody: v3() };
    let over = 0, error = 0;
    for (let tick = 0; tick < 30000; tick++) {
      state = runtime.step(tick * 0.01, state, 0.01, v3(1, 0, 0), v3(0, 0, 1), provider).state;
      const nose = quatRotate(state.attitudeQ, v3(1, 0, 0));
      error = Math.atan2(-nose.z, nose.x) / DEG;
      over = Math.max(over, -error);
    }
    const gas = Object.values(runtime.consumed).reduce((sum, kg) => sum + kg, 0);
    expect({ over: over < 1, settled: Math.abs(error) < 0.5, gas: gas < 0.5 }, `${over} deg past, ${error} deg left, ${gas} kg`).toEqual({ over: true, settled: true, gas: true });
  }, 120000);

  it('still stop a roll with a roll thruster silent or closed off', () => {
    const provider = kickStage(282);
    for (const [kind, jet] of [['rcsFailedOff', 1], ['rcsFailedOff', 2], ['rcsStuckOn', 1]] as const) for (const rate of [-2, 2]) {
      const runtime = new RigidRuntime({ model: 'sixDof', wind: 'calm', seed: 42 }, 'kick-stage-roll',
        { earth: EARTH, faults: { faults: [{ kind, time: 0, jet }], fdir: true, seed: 1 } });
      let state = { r: v3(1e12, 0, 0), v: v3(), attitudeQ: quatIdentity(), omegaBody: v3(rate * DEG, 0, 0) };
      for (let tick = 0; tick < 12000; tick++) state = runtime.step(tick * 0.01, state, 0.01, v3(1, 0, 0), v3(0, 0, 1), provider).state;
      const what = `${kind} ${jet}, rolling at ${rate} deg/s`;
      expect(Math.abs(state.omegaBody.x) / DEG, what).toBeLessThan(0.05);
      expect(quatAngularDistance(state.attitudeQ, quatIdentity()) / DEG, what).toBeLessThan(0.5);
    }
  }, 120000);

  it('stand at the rim of a flat stage put together in Build as well, and nowhere else there', () => {
    const two = remix(electron, [{ op: 'swapEngine', target: { stage: 2 }, part: 'curie', count: 2 }], 'two-curies', 'Two Curies').spec;
    const falcon = assemble({ id: 'f9-curie', name: 'Falcon 9 with Curie', sites: ['cape'], derivedFrom: 'falcon9', stages: [{ body: 's1' }, { body: 's2' }, { body: 'curie' }], fairing: null }).spec!;
    for (const [id, spec] of [['electron', two], ['falcon9', falcon]] as const) {
      const jets = spec.stages.map((stage, index) => rcsGeometry(id, stage, v3(), index).thrusters);
      expect(jets.map((of) => of.some((jet) => jet.couple)), spec.name).toEqual([false, false, true]);
      expect(jets[2].filter((jet) => jet.couple === 'y').map((jet) => Math.abs(jet.positionBody.z))).toEqual(Array(4).fill(spec.stages[2].diameter / 2));
    }
  });
});

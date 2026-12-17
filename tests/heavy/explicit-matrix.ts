/**
 * Every vehicle flown on its reference mission (tests/sixdof-fleet) with the
 * explicit ascent guidance of roadmap G01 — PEG and IGM — as a rigid six-DOF
 * vehicle in crosswind, and judged as the fleet is: the target orbit, the orbit
 * re-derived from the raw state and the insertion clock (tests/fleet-harness.ts).
 */
import { expect, it } from 'vitest';
import { Simulation } from '../../src/physics/simulation';
import { acceptanceFailures, caseKey } from '../fleet-harness';
import { fleetCaseConfig, referenceCase } from './flex-matrix';
import type { ExplicitLaw } from '../../src/physics/explicit-guidance';

export function explicitFleet(vehicles: readonly string[], laws: readonly ExplicitLaw[] = ['peg', 'igm']): void {
  for (const vehicle of vehicles) for (const law of laws) {
    const c = referenceCase(vehicle);
    if (!c) continue;
    // W-L (head 49095161356) recorded falconheavy/leo/25 on IGM as a named miss: in orbit, no `evt.targetOrbit`, its
    // last events a burn alignment timeout and `evt.offTargetOrbit`. With the load relief's limit the trim torque's
    // alone below Mach 0.3 the flight reaches its target (heavy run 49916659794: guidance engaged at T+163 s,
    // 3,102 m/s left), and the case is held to the acceptance check like every other (the owner's signature of
    // 2026-12-17, docs/development/reports/kick-recovery-cause.md §6.9).
    it(`${caseKey(c)} reaches its target on ${law.toUpperCase()}`, () => {
      const base = fleetCaseConfig(c);
      const sim = new Simulation({ ...base, dynamics: { model: 'sixDof', wind: 'crosswind', seed: 20260919, explicitGuidance: { law } } }, { headless: true });
      const limit = c.orbit === 'gto' ? 30 * 3600 : 10 * 3600;
      let guard = 0;
      while (!sim.done && sim.state.t < limit && guard++ < 20_000_000) sim.step(sim.suggestedDt());
      const guidance = sim.events.filter((e) => e.key.startsWith('evt.guidance')).map((e) => `${e.key}@${e.t.toFixed(0)}`);
      // One line per flight for the record (docs/history/PARALLEL-GNC-2026-09.md, G01).
      console.log(`explicit ${law} ${caseKey(c)}: ${sim.state.status} ${guidance.join(' ')} Δv left ${sim.vehicle.deltaVRemaining().toFixed(0)} m/s`);
      const tail = sim.events.slice(-6).map((e) => e.key);
      const failures = acceptanceFailures(sim, c);
      expect(failures, JSON.stringify(tail)).toEqual([]);
    }, 3_600_000);
  }
}

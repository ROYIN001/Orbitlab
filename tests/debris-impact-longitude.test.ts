/**
 * Where a spent body came down: `Debris.impact`, the latitude and longitude
 * the telemetry panel's spent-stage list and the map show for it, and the
 * `lat`/`lon` of its `evt.stageImpact`.
 *
 * The longitude is the body's inertial position at contact, taken round with
 * Greenwich's sidereal angle at the contact time (`restT`) (since W-L Task 3's
 * review fix round, the flight's whole turn to the Earth-fixed frame there). The two contacts
 * `stepDebris` finds part-way through a step took the angle of another
 * instant:
 * - a passive point mass, in `stepDebris`'s sub-steps, took `state.theta`,
 *   which `Simulation.step` updates only after `stepDebris` returns, so the
 *   angle at the step's start;
 * - a six-DOF body's contact (`RigidDebrisRuntime.step`'s `contactTime`) took
 *   the angle at the step's end.
 * While the vehicle coasts or orbits a step is 10–30 s (60 s in a point-mass
 * coast above 2,000 km), so the longitude was up to OMEGA_EARTH × 30 s ≈
 * 0.125° off (0.25° in a 60 s step), 0.07° (about 5 km) on the watch missions.
 * Found in PR #195 (its report docs/development/reports/replay-debris-touchdown.md,
 * on #195's branch until it merges, "Not changed, for later"); report:
 * docs/development/reports/debris-impact-longitude.md.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Simulation, type Debris } from '../src/physics/simulation';
import { vehicleById } from '../src/data/vehicles';
import { guidanceForVehicle } from '../src/physics/defaults';
import { defaultDynamics } from '../src/physics/rigid/config';
import { toEarthFixed } from '../src/physics/orbital';
import { RAD } from '../src/physics/constants';
import { geodeticFromEcef } from '../src/astro/base/geodesy';
import { RigidDebrisRuntime } from '../src/physics/rigid/debris-runtime';
import type { Vec3 } from '../src/physics/vec3';
import type { DynamicsConfig } from '../src/types';
import { watchMissionSettings, type WatchMissionId } from '../src/ui/watch-missions';

/** The day the viewer missions' settings are built from, as tests/watch-missions-flights.ts builds them. */
const FROM = new Date('2026-09-22T03:00:00Z');

/** Longitude difference, degrees, wrapped to (−180, 180]. */
const dLon = (a: number, b: number) => ((a - b + 540) % 360) - 180;

/** A body that came down, with the step it came down in. */
interface Contact {
  d: Debris;
  /** the contact's inertial position and mission time */
  r: Vec3;
  t: number;
  /** the step it came down in: its start and end, and the vehicle's status during it */
  from: number;
  to: number;
  status: string;
}

function mission(id: WatchMissionId, dynamics: DynamicsConfig): Simulation {
  const s = watchMissionSettings(id, FROM);
  return new Simulation({
    vehicleId: s.vehicleId, satelliteId: s.satelliteId, siteId: s.siteId, orbit: s.orbit, padId: s.padId,
    launchTime: s.launchTime, payloadMassOverride: s.payloadMass,
    guidance: guidanceForVehicle(vehicleById(s.vehicleId), undefined, dynamics.model), guidanceResolved: true,
    failure: s.failure, boosterRecovery: s.boosterRecovery, recoveryPlan: s.recoveryPlan, dynamics,
  }, { headless: true });
}

/**
 * Fly `sim` one suggested step at a time until `until` holds or `limit`
 * s, keeping each body that comes down with the step it came down in. A
 * point mass's contact position and time are its own `r` and `restT`
 * (a crash is left where it hit); a six-DOF body's are the rigid runtime's
 * `contact.r` and `contactTime`, kept by `rigidContacts`.
 */
function fly(sim: Simulation, until: (contacts: Contact[]) => boolean, limit: number,
  rigidContacts?: Map<number, { r: Vec3; t: number }>): Contact[] {
  const contacts: Contact[] = [];
  const seen = new Set<number>();
  let guard = 0, offsetOrbitGrid = !rigidContacts;
  while (!sim.isFailed() && sim.state.t < limit && guard++ < 2_000_000 && !until(contacts)) {
    const from = sim.state.t, status = sim.state.status;
    // Offset the point-mass sampling grid by half the first long step in orbit.
    // On the unshifted grid the core lands in the first substep, too near the boundary.
    const dt = sim.suggestedDt();
    if (offsetOrbitGrid && status === 'orbit' && dt >= 10) {
      sim.step(dt / 2);
      offsetOrbitGrid = false;
    } else sim.step(dt);
    for (const d of sim.debris) {
      if (d.alive || seen.has(d.id) || d.restT === undefined || !d.impact) continue;
      seen.add(d.id);
      const rigid = rigidContacts?.get(d.id);
      contacts.push({ d, r: rigid ? rigid.r : { ...d.r }, t: rigid ? rigid.t : d.restT, from, to: sim.state.t, status });
    }
  }
  return contacts;
}

/**
 * The longitude and latitude at contact, radians: its position turned to the Earth-fixed frame by the flight's own turn at its
 * time, the pole included (`toEarthFixed`, plan S20-WL group (b); the app's impact longitude takes it since W-L
 * Task 3's review fix round, where it took the one Earth angle, `sim.earth.angle`, from group (a)), read by the base's
 * geodesy. A mirror of the app's model, built from its parts; its bound unchanged.
 */
const atContact = (sim: Simulation, c: Contact) => geodeticFromEcef(toEarthFixed(sim.earth, c.t, c.r));

describe('a spent body\'s impact longitude is taken at its contact time', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('a point mass that comes down part-way through an orbit step (Vostok-1: Blok A and the fairing)', () => {
    const sim = mission('vostok1', { model: 'pointMass', wind: 'calm', seed: 1 });
    const passive = (c: Contact) => !c.d.recovery && c.d.outcome === 'impact';
    const contacts = fly(sim, (cs) => cs.filter((c) => c.d.visual.kind === 'fairing').length >= 2, 2000).filter(passive);
    const blokA = contacts.find((c) => c.d.visual.kind === 'stage');
    const fairings = contacts.filter((c) => c.d.visual.kind === 'fairing');
    expect(blokA, 'Blok A came down').toBeDefined();
    expect(fairings).toHaveLength(2);
    for (const c of [blokA!, ...fairings]) {
      // the case this pins: an orbit step of 10–30 s with the contact well inside it
      expect(c.status, c.d.name).toBe('orbit');
      expect(c.to - c.from, c.d.name).toBeGreaterThanOrEqual(10);
      expect(c.t - c.from, c.d.name).toBeGreaterThan(1);
      expect(c.to - c.t, c.d.name).toBeGreaterThan(0.1);
      const { lat, lon } = atContact(sim, c);
      // The old step-start angle would be off by OMEGA_EARTH × (restT − start).
      expect(Math.abs(dLon(c.d.impact!.lon, lon * RAD)), c.d.name).toBeLessThan(1e-6);
      expect(c.d.impact!.lat).toBeCloseTo(lat * RAD, 9);
    }
    // the event carries the same place, to the list's two decimals
    const event = sim.events.find((e) => e.key === 'evt.stageImpact' && e.params?.name === blokA!.d.name)!;
    expect(event).toBeDefined();
    expect(event.params!.lat).toBe(+blokA!.d.impact!.lat.toFixed(2));
    expect(event.params!.lon).toBe(+blokA!.d.impact!.lon.toFixed(2));
  });

  it('a six-DOF core that comes down part-way through a held-coast step (Soyuz to the station: Blok A)', { timeout: 600_000 }, () => {
    // the rigid runtime's own contact: its lowest point, at its contact time
    const rigidContacts = new Map<number, { r: Vec3; t: number }>();
    const step = RigidDebrisRuntime.prototype.step;
    vi.spyOn(RigidDebrisRuntime.prototype, 'step').mockImplementation(function (this: RigidDebrisRuntime, ...args) {
      const result = step.call(this, ...args);
      if (result.contact && result.contactTime !== undefined) rigidContacts.set(this.debris.id, { r: { ...result.contact.r }, t: result.contactTime });
      return result;
    });
    const s = watchMissionSettings('soyuzIss', FROM);
    const sim = mission('soyuzIss', defaultDynamics(s.vehicleId));
    expect(sim.rigidRuntime, 'flown six-DOF, as the app flies it').toBeTruthy();
    const isBlokA = (c: Contact) => c.d.name === 'Blok A (core)';
    const blokA = fly(sim, (cs) => cs.some(isBlokA), 1500, rigidContacts).find(isBlokA);
    expect(blokA, 'Blok A came down').toBeDefined();
    const c = blokA!;
    expect(rigidContacts.has(c.d.id), 'by the rigid runtime').toBe(true);
    expect(c.d.outcome).toBe('impact');
    // a held coast: in six-DOF only a held-coast step is longer than a control tick
    expect(['coast', 'orbit']).toContain(c.status);
    expect(c.to - c.from).toBeGreaterThanOrEqual(10);
    expect(c.t - c.from).toBeGreaterThan(1);
    expect(c.to - c.t).toBeGreaterThan(1);
    const { lat, lon } = atContact(sim, c);
    // The old step-end angle would be off by OMEGA_EARTH × (end − contactTime).
    expect(Math.abs(dLon(c.d.impact!.lon, lon * RAD))).toBeLessThan(1e-6);
    expect(c.d.impact!.lat).toBeCloseTo(lat * RAD, 9);
    const event = sim.events.find((e) => e.key === 'evt.stageImpact' && e.params?.name === c.d.name)!;
    expect(event).toBeDefined();
    expect(event.params!.lat).toBe(+c.d.impact!.lat.toFixed(2));
    expect(event.params!.lon).toBe(+c.d.impact!.lon.toFixed(2));
  });
});

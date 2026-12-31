/**
 * What a rocket is prepared with for one mission (`missionLoads`, through `openTopVehicle`): the fairing's time from the site it
 * leaves (`FairingSpec.sepTimeBySite`) and the upper stage's load for a low orbit (`VehicleSpec.lowOrbitLoad`). Soyuz-2.1b has
 * both, from Starsem's launch kits (docs/VALIDATION.md, F22). No other vehicle has either.
 */
import { describe, expect, it } from 'vitest';
import '../src/physics/flight-data';
import { ORBIT_PRESETS } from '../src/data/orbits';
import { satelliteById } from '../src/data/satellites';
import { siteById } from '../src/data/sites';
import { ALL_VEHICLES, missionLoads, openTopVehicle, vehicleById } from '../src/data/vehicles';
import { Simulation } from '../src/physics/simulation';
import { flyMission, missionConfig } from './validation/flight-harness';
import { SOYUZ_ST27 } from './validation/reference-data';
import type { OrbitSpec } from '../src/types';

const v = vehicleById('soyuz21b');
const preset = (id: string): OrbitSpec => ORBIT_PRESETS.find((o) => o.id === id)!;
const circle = (km: number, inclination: OrbitSpec['inclination'] = 'site'): OrbitSpec => ({ ...preset('leo'), perigee: km * 1e3, apogee: km * 1e3, inclination });
const load = (siteId: string, orbit: OrbitSpec) => missionLoads(v, { siteId, orbit }).stages[2].propellantMass;

describe('what a rocket is prepared with for one mission', () => {
  it('drops the fairing at the time of the site, and at the common one from the others', () => {
    const at = (siteId: string) => missionLoads(v, { siteId, orbit: preset('gto') }).fairing!.sepTime;
    expect([at('baikonur'), at('vostochny'), at('plesetsk'), at('kourou')]).toEqual([290, 215, 208.4, 208.4]);
  });

  it('fills the Fregat for a low orbit with what one needs, and to the brim for the others', () => {
    for (const id of ['leo', 'sso', 'polar']) expect(load('plesetsk', preset(id)), id).toBe(2500);
    expect(load('baikonur', circle(2000))).toBe(2500);
    expect(load('baikonur', circle(2001))).toBe(5250);
    for (const id of ['gto', 'geo', 'gps', 'molniya']) expect(load('baikonur', preset(id)), id).toBe(5250);
    // Plesetsk launches to 62.8° at the least: to the 53° shell the Fregat turns the plane as well, and goes full. Half a degree under it does not count
    const lowest = siteById('plesetsk').minInclination;
    expect([load('plesetsk', circle(550, lowest)), load('plesetsk', circle(550, lowest - 0.4)), load('plesetsk', circle(550, lowest - 0.6)), load('plesetsk', preset('starlink'))]).toEqual([2500, 2500, 5250, 5250]);
    // the station is 0.06° under Vostochny's
    expect(load('vostochny', preset('iss'))).toBe(2500);
  });

  it('leaves the catalogue’s own rocket as it is, and gives one object for one combination', () => {
    const a = missionLoads(v, { siteId: 'baikonur', orbit: circle(500) });
    expect(missionLoads(v, { siteId: 'baikonur', orbit: circle(600) })).toBe(a);
    expect(missionLoads(v, { siteId: 'plesetsk', orbit: preset('gto') })).toBe(v);
    expect([v.stages[2].propellantMass, v.fairing!.sepTime]).toEqual([5250, 208.4]);
  });

  it('is asked for by the mission: without one the rocket is the catalogue’s, and no other vehicle has such a load', () => {
    const sat = satelliteById('cubesats');
    expect(openTopVehicle(v, sat).stages[2].propellantMass).toBe(5250);
    expect(openTopVehicle(v, sat, { siteId: 'baikonur', orbit: circle(500) }).stages[2].propellantMass).toBe(2500);
    for (const other of ALL_VEHICLES) if (other.id !== 'soyuz21b') {
      expect(missionLoads(other, { siteId: other.sites[0], orbit: circle(200) }), other.id).toBe(other);
    }
  });

  it('is what flies: from Baikonur the fairing stays on past the core, and the Fregat has 2 500 kg', () => {
    const f = flyMission(SOYUZ_ST27.mission, 'pointMass', { after: 10, until: 300 });
    expect(f.eventTime('evt.fairingSep')).toBeCloseTo(290, 0);
    expect(new Simulation(missionConfig(SOYUZ_ST27.mission, 'pointMass')).vehicle.spec.stages[2].propellantMass).toBe(2500);
  });
});

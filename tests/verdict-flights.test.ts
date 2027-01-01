/**
 * The Launch section's verdict on a satellite whose own engine has to finish
 * the way, against the whole flight (S20 Phase 5,
 * docs/development/plan/S20-P5-satellite.md §7).
 *
 * The page offered THEOS-2 and Sentinel-2 a Soyuz-2.1a and called it ready, and
 * the flights ended 420 and 590 km short. The whole set, 521 pairs of satellite
 * and rocket, is in the plan; these are the pairs that the page shows first and
 * one of each cause. Each is flown by the page's own hand-over as a point mass
 * to the end of the mission, `LONGEST_MISSION` at the most.
 *
 * The ends below were read from that run (2026-10-01 12:00 UTC) before this
 * test was written. They are the flights', not a tolerance.
 *
 * READ AGAIN on the joined tree (plan §7.6, 2027-01-01), whose flight code makes
 * the trim of the highest point up to three times where one burn that could not
 * finish it ended the mission before: THEOS-2 on Soyuz-2.1a ends on 594 × 620 km
 * (199 × 627 before), so it is a caution and no longer refused; Sentinel-2 there on
 * 215 × 796 (200 × 804) and THEOS-2 on Long March 2D on 597 × 623 (530 × 622).
 */
import { describe, expect, it } from 'vitest';
import { vehicleById } from '../src/data/vehicles';
import { designFromTemplate } from '../src/design/satellite-model';
import { designMission, type DesignFlight } from '../src/design/satellite-launch';
import { designVerdict } from '../src/design/satellite-verdict';
import { missionConfigFromState } from '../src/lessons/config';
import { LONGEST_MISSION } from '../src/physics/mission';
import { Simulation } from '../src/physics/simulation';

const FROM = new Date(Date.UTC(2026, 9, 1, 12));
/** As the page asks it: the Launch section's own rocket from its site, any other from its first that reaches the plane. */
const on = (vehicle: string): DesignFlight => ({ vehicle: vehicleById(vehicle), ...(vehicle === 'soyuz21a' ? { siteId: 'baikonur' } : {}), from: FROM });

/** How the whole mission ends: the word on its orbit with the two heights judged, km, and the events on the way. */
function fly(template: string, vehicle: string) {
  const sim = new Simulation(missionConfigFromState(designMission(designFromTemplate(template, `s-${template}`, template), on(vehicle))), { headless: true, equations: false, stackOnly: true });
  for (let guard = 0; !sim.done && sim.state.t < LONGEST_MISSION && guard < 2e6; guard++) sim.step(sim.suggestedDt());
  const end = sim.events.find((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit'), p = end?.params as { peJudgedM: number; apJudgedM: number } | undefined;
  return { arrives: end?.key === 'evt.targetOrbit', ended: !!end, orbit: p ? [Math.round(p.peJudgedM / 1000), Math.round(p.apJudgedM / 1000)] : null, keys: sim.events.map((e) => e.key) };
}
const verdict = (template: string, vehicle: string) => designVerdict(designFromTemplate(template, `s-${template}`, template), on(vehicle));

describe('the verdict where the satellite has to finish on its own engine, against the flight', () => {
  // A. nothing in the rocket lights again: a trim of the highest point, in three burns at the most, and then the passes
  it('fails Sentinel-2 on Soyuz-2.1a, whose flight ends on 215 × 796 km', () => {
    const v = verdict('sentinel2', 'soyuz21a'), flown = fly('sentinel2', 'soyuz21a');
    expect(flown).toMatchObject({ arrives: false, ended: true, orbit: [215, 796] });
    expect(v).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    expect(v.text).toMatch(/leaves it at 200 × 811 km, this orbit is 786 × 786 km, .* about 12 hours in all/);
  }, 30_000);

  it('says that THEOS-2 can miss on Soyuz-2.1a, and it does, a few passes short and with its tank empty', () => {
    const flown = fly('gistda-theos2', 'soyuz21a');
    expect(verdict('gistda-theos2', 'soyuz21a')).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
    expect(flown).toMatchObject({ arrives: false, ended: true, orbit: [594, 620] });
    // the trim that its 4 N cannot make in one burn is made again, and no longer ends the mission
    expect(flown.keys).not.toContain('evt.burnPredictionUnavailable');
    expect(flown.keys).toContain('evt.spacecraftPropellantOut');
  }, 30_000);

  for (const id of ['gistda-theos2', 'sentinel2']) {
    it(`calls ${id} ready on Vega-C, where it arrives`, () => {
      expect(verdict(id, 'vegac')).toMatchObject({ level: 'ok', cause: 'ready' });
      expect(fly(id, 'vegac').arrives).toBe(true);
    }, 30_000);
  }

  // B. the passes run out: more than a flight makes for Sentinel-2, close to it for THEOS-2
  it('counts the passes on Long March 2D', () => {
    expect(verdict('sentinel2', 'longmarch2d')).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    expect(fly('sentinel2', 'longmarch2d')).toMatchObject({ arrives: false, orbit: [326, 789] });
    expect(verdict('gistda-theos2', 'longmarch2d')).toMatchObject({ level: 'warn', mayMiss: true });
    expect(fly('gistda-theos2', 'longmarch2d')).toMatchObject({ arrives: false, orbit: [597, 623] });
  }, 30_000);

  it('says that SMAP can miss on Soyuz-2.1a, and it does, with the apogee 17 km high', () => {
    expect(verdict('smap', 'soyuz21a')).toMatchObject({ level: 'warn', mayMiss: true });
    expect(fly('smap', 'soyuz21a')).toMatchObject({ arrives: false, orbit: [662, 705] });
  }, 30_000);

  it('does not put the Atlas V 551 in the place of GOES-16\'s Atlas V 541: the flight ends beside its orbit', () => {
    expect(verdict('goes16', 'atlasv551')).toMatchObject({ level: 'warn', cause: 'inclination' });
    expect(fly('goes16', 'atlasv551')).toMatchObject({ arrives: false, orbit: [33810, 35695] });
  }, 30_000);

  // D. the last stage runs dry, and the satellite after it. E. not over when the app stops following it
  it('flies its check where the last stage has too little for the burns it is asked for', () => {
    expect(verdict('navigation', 'pslvxl')).toMatchObject({ level: 'warn', standardMisses: true });
    expect(fly('navigation', 'pslvxl').arrives).toBe(false);
    const v = verdict('galileo', 'starship');
    expect(v).toMatchObject({ level: 'warn', mayMiss: true });
    expect(v.text).toContain('longer than the 110 hours for which this app’s own checks follow a flight');
    expect(fly('galileo', 'starship').ended).toBe(false);
  }, 60_000);
});

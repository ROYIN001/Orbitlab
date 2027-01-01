/**
 * "Fly it" says the Launch section's verdict before the student flies
 * (roadmap D06; Phase 4 stage 3b, task I2, item 1 — the stage-3a integration
 * review's first doubt): src/design/satellite-verdict.ts.
 *
 * CRITERIA:
 * - the verdict is the setup panel's on the mission the Launch section reads
 *   back: the document "Fly it" hands over, through a JSON round trip and the
 *   Launch section's own parser (`parseMissionDocument`), judged the way
 *   `SetupPanel.feasibility` judges it — `getConfig()` of that state
 *   (`missionConfigFromState`), `openTopVehicle`, one `planMission`, the
 *   insertion probe wherever `marginalMission` says so (the panel leaves out the
 *   ones that change no word, `wantsCheckFlight`, and equality holds it to that), then
 *   `missionVerdict` — restated here from src/ui/panel.ts (`refresh`,
 *   `refreshInsertionProbe`, `feasibility`), since the panel needs a
 *   document. Equal exactly: level, cause, the plane-window flag and the
 *   text. For every template, on the Launch section's default rocket
 *   (Soyuz-2.1a, asked from Baikonur), on Electron and on Falcon 9.
 * - NAPA-2 on the default Soyuz-2.1a is "Not flyable as set" for the reason
 *   the review found (no restartable upper stage: the 200 × 540 km
 *   insertion is final), so it is said before the click.
 * - the rockets that can fly it (`designRockets`) are exactly those of the
 *   offered ones whose verdict is not a failure, in the order offered, each
 *   with the verdict `designVerdict` gives it alone.
 * - THE STATES PINNED BELOW were read from a probe run of `designVerdict`
 *   (2026-10-01, launch time 2026-10-01 12:00 UTC) before this test was
 *   written, except NAPA-2 on Soyuz-2.1a, which the review had reported.
 *   They are the record of what the verdict says of the templates today,
 *   not a tolerance: a change to any of them is a change to the planner, the
 *   verdict or a template, and is to be read, not re-pinned blindly.
 * - The seven satellites that flew (S20 Phase 5) are pinned the same way,
 *   from a probe of 2026-12-29 read before their pins were written. Where the
 *   fleet has the rocket that launched one, the verdict must offer it: Falcon
 *   9 for NAPA-2 and Thaicom 8, Vega for THEOS-2 and Sentinel-2 (Vega-C here),
 *   Atlas V for GOES-16 (the 541 flew it, the 551 is here), Soyuz-2.1b for
 *   Galileo. That one is history, not a record of the app.
 * - Thaicom 8 took GSAT-10's place on 2026-12-31. Its pins were worked out from
 *   the rockets' ratings before they were run, not read from a probe. No rating
 *   to a geostationary transfer orbit: Soyuz-2.1a and Electron, so 'noRating'.
 *   3025 kg is under Falcon 9's 8300 and Angara-A5's 5200, and neither flies
 *   from the equator, so the plane has to be turned: 'inclination', a caution.
 * - Since PR 380 (2026-12-31) the panel and `designVerdict` prepare the rocket
 *   for the mission, `openTopVehicle`'s third argument, and the restatement here
 *   does too. The four rockets pinned below have nothing to prepare (only
 *   Soyuz-2.1b has a fairing time by site and a load for a low orbit), and no pin
 *   moved.
 * - "Fly it" begins with the rocket that really launched the satellite where the
 *   fleet has it (`realRocket`, 2026-12-31): each of the seven names its rocket,
 *   and the ones the fleet has can fly the design as it starts. Which ones it has
 *   is history again: Falcon 9 for NAPA-2 and Thaicom 8, Soyuz-2.1b for Galileo;
 *   not Vega, Atlas V 541 or Delta II, for which a near relative is not that rocket.
 * - THE PINS ON SOYUZ-2.1a MOVED ON 2026-10-01's launch time, as measurements
 *   (S20 Phase 5, plan §7): THEOS-2 (both), Sentinel-2, the Earth observer and the
 *   science satellite were "ready" and are now a failure, 'weakEngine', and SMAP is
 *   a caution: each was flown whole, and each misses (tests/verdict-flights.test.ts
 *   flies four of them). So "Fly it" begins with Vega-C, Vega's successor, for
 *   THEOS-2 and Sentinel-2, and the page names it as that.
 * - THREE OF THOSE FIVE MOVED AGAIN WITH THE FLIGHT CODE, 2027-01-01 (plan §7.6):
 *   the trim of the highest point is now made up to three times, where one burn that
 *   could not finish it used to end the mission. Flown on the joined tree, the Earth
 *   observer arrives on 596 × 604 km, and the two THEOS-2 end on 556 × 606 and
 *   594 × 620 km, a few burns short. So they are a caution that says it can miss.
 *   Sentinel-2 (215 × 796 km) and the science satellite (508 × 799 km) need more
 *   burns than a flight makes, and stay refused.
 * - Where the plane has to be turned the page and the panel both read the verdict
 *   again with the mission flown ahead (plan §7.4, 2027-01-01). The panel's is the
 *   mission it read back from the document, flown by itself here, and the two
 *   verdicts are equal on it too. No pin moved: the level and the cause stay.
 * - The check flight is not flown for a refusal that no flight changes (2027-01-01):
 *   the five causes below come before it in `missionVerdict`. "Beyond its capability"
 *   does read it and keeps its flight, and so does a rocket that cannot light again
 *   where its ascent ends on the mission's own orbit (§7.6).
 */
import { describe, expect, it } from 'vitest';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { VEHICLES, openTopVehicle, missionVehicle, vehicleById } from '../src/data/vehicles';
import { missionSatellite } from '../src/data/satellites';
import { siteById } from '../src/data/sites';
import { planMission, resolveTarget, type MissionPlan } from '../src/physics/mission';
import { probeForVerdict, probeInsertion, type InsertionProbe } from '../src/physics/autotune';
import { RAD } from '../src/physics/constants';
import { designable } from '../src/config/designed-ascent';
import { flyMissionAhead, missionToFlyAhead } from '../src/config/mission-ahead';
import { marginalMission, missionVerdict, type Feasibility } from '../src/config/verdict';
import { parseMissionDocument } from '../src/config/mission-file';
import { defaultMissionState, missionConfigFromState } from '../src/lessons/config';
import { designFromTemplate, withEngine, withSso, withValue } from '../src/design/satellite-model';
import { designMissionDocument, designMissionIssues, designSite, realRocket, type DesignFlight } from '../src/design/satellite-launch';
import { designCheck, designRockets, designVerdict } from '../src/design/satellite-verdict';
import { t } from '../src/i18n';

/** The satellites the designer starts from, and the ones it started from before. */
const EVERY = [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES];
const FROM = new Date(Date.UTC(2026, 9, 1, 12));
/** The Launch section's default mission: Soyuz-2.1a from Baikonur (`defaultMissionState`). */
const DEFAULT = defaultMissionState();

/** `SetupPanel.feasibility()` on the mission the Launch section reads back from the document; `ahead`: once that mission has been flown ahead. */
function panelVerdict(flight: DesignFlight, designId: string, ahead = false): Feasibility {
  const design = designFromTemplate(designId, `s-${designId}`, `My ${designId}`);
  const doc = designMissionDocument(design, flight);
  const parsed = parseMissionDocument(JSON.parse(JSON.stringify(doc)), defaultMissionState());
  expect(parsed.issues).toEqual([]);
  const s = parsed.state;
  const cfg = missionConfigFromState(s);
  const satellite = missionSatellite(s);
  const spec = openTopVehicle(missionVehicle(s), satellite, s);
  const site = siteById(s.siteId);
  let plan: MissionPlan | null = null;
  try { plan = planMission(cfg, site, spec); } catch { plan = null; }
  let insertion: InsertionProbe | null = null;
  if (plan && marginalMission(spec, satellite, s.payloadMass, plan, s.orbit)) {
    try { insertion = probeInsertion({ ...cfg, dynamics: { ...(cfg.dynamics ?? { wind: 'calm', seed: 20260919 }), model: 'pointMass' } }); } catch { insertion = null; }
  }
  return missionVerdict({
    spec, site, orbit: s.orbit, satellite, payloadMass: s.payloadMass,
    inclinationDeg: resolveTarget(s.orbit, site, s.launchTime).inclination * RAD,
    plan, insertion, designable: designable(s), failureMode: s.failure.mode, siteReassigned: false,
    rigid: s.dynamics?.model === 'sixDof', ahead: ahead ? flyMissionAhead(missionToFlyAhead(cfg)) : undefined,
  });
}

/** The three rockets of the task, as "Fly it" flies them: the Launch section's own from its site, the others from their first site that reaches the plane. */
const ROCKETS: Record<string, DesignFlight> = {
  soyuz21a: { vehicle: vehicleById(DEFAULT.vehicleId), siteId: DEFAULT.siteId, from: FROM },
  electron: { vehicle: vehicleById('electron'), from: FROM },
  falcon9: { vehicle: vehicleById('falcon9'), from: FROM },
};

/**
 * What the probe run read (see the header): level and cause, per template and rocket. Soyuz-2.1a was "ok ready" for `theos2`, `earthObs`
 * and `science` until 2026-12-31. It cannot burn again, and their own engines of 4 and 22 N have two to four revolutions of burning to do
 * for the way: flown, one of the three arrives.
 */
const PINNED: Record<string, Record<keyof typeof ROCKETS, `${Feasibility['level']} ${Feasibility['cause']}`>> = {
  'rtaf-napa2': { soyuz21a: 'fail noRestart', electron: 'ok ready', falcon9: 'ok ready' },
  'gistda-theos2': { soyuz21a: 'warn margin', electron: 'fail overCapacity', falcon9: 'ok ready' },
  thaicom8: { soyuz21a: 'fail noRating', electron: 'fail noRating', falcon9: 'warn inclination' },
  sentinel2: { soyuz21a: 'fail weakEngine', electron: 'fail overCapacity', falcon9: 'ok ready' },
  goes16: { soyuz21a: 'fail noRating', electron: 'fail noRating', falcon9: 'warn inclination' },
  galileo: { soyuz21a: 'fail burnBudget', electron: 'fail overCapacity', falcon9: 'ok ready' },
  smap: { soyuz21a: 'warn margin', electron: 'fail overCapacity', falcon9: 'ok ready' },
  napa2: { soyuz21a: 'fail noRestart', electron: 'ok ready', falcon9: 'ok ready' },
  theos2: { soyuz21a: 'warn margin', electron: 'fail overCapacity', falcon9: 'ok ready' },
  earthObs: { soyuz21a: 'warn margin', electron: 'fail overCapacity', falcon9: 'ok ready' },
  comsat: { soyuz21a: 'fail noRating', electron: 'fail noRating', falcon9: 'warn inclination' },
  weather: { soyuz21a: 'fail noRating', electron: 'fail noRating', falcon9: 'warn inclination' },
  navigation: { soyuz21a: 'fail burnBudget', electron: 'fail overCapacity', falcon9: 'ok ready' },
  science: { soyuz21a: 'fail weakEngine', electron: 'fail overCapacity', falcon9: 'ok ready' },
};

describe('the Launch section\'s verdict, said before "Fly it" (D06, I2)', () => {
  it('pins exactly the templates offered by the designer, and those it offered before', () => {
    expect(Object.keys(PINNED).sort()).toEqual(EVERY.map((x) => x.id).sort());
  });

  it('offers each satellite the rocket that launched it', () => {
    for (const [id, vehicle] of [['rtaf-napa2', 'falcon9'], ['gistda-theos2', 'vegac'], ['thaicom8', 'falcon9'], ['sentinel2', 'vegac'], ['goes16', 'atlasv551'], ['galileo', 'soyuz21b']] as const) {
      expect(designVerdict(designFromTemplate(id, `s-${id}`, id), { vehicle: vehicleById(vehicle), from: FROM }).level, `${id} on ${vehicle}`).not.toBe('fail');
    }
  }, 60_000);

  // Keep the full set of checks and the original timeouts. Each template
  // gets its own test so unrelated insertion probes do not share one timer.
  for (const tpl of EVERY) {
    it(`matches the setup panel after reading back ${tpl.id} on Soyuz-2.1a, Electron and Falcon 9`, () => {
      const design = designFromTemplate(tpl.id, `s-${tpl.id}`, `My ${tpl.id}`);
      for (const [rocket, flight] of Object.entries(ROCKETS)) {
        const where = `${tpl.id} on ${rocket} from ${designSite(design, flight)}`;
        expect(designMissionIssues(design, flight), where).toEqual([]);
        const v = designVerdict(design, flight);
        expect(v, where).toEqual(panelVerdict(flight, tpl.id));
        expect(`${v.level} ${v.cause}`, where).toBe(PINNED[tpl.id][rocket as keyof typeof ROCKETS]);
        expect(v.text.length, where).toBeGreaterThan(0);
        // a caution for a turn of the plane is open until the mission is flown ahead; then both say what it came to
        expect(v.ahead, where).toBe(v.cause === 'inclination' ? 'open' : undefined);
        if (v.ahead) {
          const known = designVerdict(design, flight, flyMissionAhead(missionToFlyAhead(designCheck(design, flight).cfg)));
          expect(known, where).toEqual(panelVerdict(flight, tpl.id, true));
          expect(`${known.level} ${known.cause}`, where).toBe(`${v.level} ${v.cause}`);
          expect(['arrives', 'misses'], where).toContain(known.ahead);
        }
      }
    }, 30_000); // up to 3.1 s on CI
  }

  it('says NAPA-2 on the default Soyuz-2.1a is not flyable as set: no restartable upper stage, so the 200 × 540 km insertion is final', () => {
    const design = designFromTemplate('napa2', 's-napa2', 'My NAPA-2');
    const v = designVerdict(design, ROCKETS.soyuz21a);
    expect(designSite(design, ROCKETS.soyuz21a)).toBe('plesetsk');
    expect(v.level).toBe('fail');
    expect(v.cause).toBe('noRestart');
    expect(t('setup.light.fail')).toBe('Not flyable as set');
    // the panel's own sentence, with the insertion and the target in it
    expect(v.text).toMatch(/no restartable upper stage/);
    expect(v.text).toContain('200 × 540 km');
    expect(v.text).toContain('520 × 540 km');
  });

  for (const tpl of EVERY) {
    it(`offers the rockets that can fly ${tpl.id} in the original order`, () => {
      const design = designFromTemplate(tpl.id, `s-${tpl.id}`, `My ${tpl.id}`);
      // as the designer offers them: the Launch section's own from its site, then the fleet
      const flights: DesignFlight[] = [ROCKETS.soyuz21a, ...VEHICLES.filter((v) => v.id !== DEFAULT.vehicleId).map((vehicle) => ({ vehicle, from: FROM }))];
      const can = designRockets(design, flights);
      const each = flights.map((f) => ({ id: f.vehicle.id, v: designVerdict(design, f) }));
      expect(can.map((r) => r.flight.vehicle.id), tpl.id).toEqual(each.filter((x) => x.v.level !== 'fail').map((x) => x.id));
      for (const r of can) expect(r.verdict, `${tpl.id} on ${r.flight.vehicle.id}`).toEqual(each.find((x) => x.id === r.flight.vehicle.id)!.v);
      // the three of the task, where the pinned states say they can
      for (const rocket of Object.keys(ROCKETS) as (keyof typeof ROCKETS)[]) {
        expect(can.some((r) => r.flight.vehicle.id === rocket), `${tpl.id}: ${rocket}`).toBe(!PINNED[tpl.id][rocket].startsWith('fail'));
      }
    }, 60_000);
  }

  // Angara-A5's kick is wider for the six-DOF flight than for the point mass the probe flies: on the wrong one the probe broke up and the rocket was not offered
  // `napa2` and `theos2` had a caution until 2026-12-28, for a Δv that ran the throttled core dry with its strap-ons (docs/VALIDATION.md, F20): 340 to 500 m/s of it was not missing.
  it('offers Angara-A5 for the satellites it carries', () => {
    const angara: DesignFlight = { vehicle: vehicleById('angaraa5'), from: FROM };
    const states = EVERY.map((tpl) => [tpl.id, designVerdict(designFromTemplate(tpl.id, `s-${tpl.id}`, `My ${tpl.id}`), angara)] as const);
    expect(Object.fromEntries(states.map(([id, v]) => [id, `${v.level} ${v.cause}`]))).toEqual({
      'rtaf-napa2': 'ok ready', 'gistda-theos2': 'ok ready', thaicom8: 'warn inclination', sentinel2: 'ok ready', goes16: 'warn inclination', galileo: 'ok ready', smap: 'ok ready',
      napa2: 'ok ready', theos2: 'ok ready', earthObs: 'warn margin', comsat: 'fail overCapacity', weather: 'warn inclination', navigation: 'ok ready', science: 'warn margin',
    });
  }, 60_000);

  it('begins with the rocket that launched the real satellite, or its successor, where the fleet has it and it can', () => {
    const real = Object.fromEntries(SATELLITE_TEMPLATES.map((tpl) => [tpl.id, realRocket({ template: tpl.id })]));
    expect(Object.fromEntries(Object.entries(real).map(([id, r]) => [id, `${r?.name}: ${r?.vehicle?.id ?? `not here${r?.successor ? `, its successor ${r.successor.id}` : ''}`}`]))).toEqual({
      'rtaf-napa2': 'Falcon 9 Block 5: falcon9', 'gistda-theos2': 'Vega: not here, its successor vegac', thaicom8: 'Falcon 9 Full Thrust: falcon9', sentinel2: 'Vega: not here, its successor vegac',
      goes16: 'Atlas V 541: not here', galileo: 'Soyuz-2.1b: soyuz21b', smap: 'Delta II: not here',
    });
    for (const tpl of SATELLITE_TEMPLATES) {
      const vehicle = real[tpl.id]?.vehicle ?? real[tpl.id]?.successor;
      if (!vehicle) continue;
      const v = designVerdict(designFromTemplate(tpl.id, `s-${tpl.id}`, tpl.id), { vehicle, from: FROM });
      expect(v.level, tpl.id).not.toBe('fail');
      expect(v.mayMiss, tpl.id).toBeUndefined();
    }
    for (const tpl of EARLIER_TEMPLATES) expect(realRocket({ template: tpl.id }), tpl.id).toBeNull();
  }, 60_000);

  it('flies no check flight for a mission that is refused without one, and says the same as with it', () => {
    for (const [id, vehicle, cause] of [
      ['rtaf-napa2', 'angaraa5leo', 'noRestart'], ['rtaf-napa2', 'protonm', 'corridor'], ['thaicom8', 'soyuz21a', 'noRating'],
      ['sentinel2', 'electron', 'overCapacity'], ['galileo', 'soyuz21a', 'burnBudget'],
    ] as const) {
      const where = `${id} on ${vehicle}`, flight = { vehicle: vehicleById(vehicle), from: FROM };
      const { input, cfg } = designCheck(designFromTemplate(id, `s-${id}`, id), flight);
      expect(marginalMission(input.spec, input.satellite, input.payloadMass, input.plan!, input.orbit), where).toBe(true);
      expect(input.insertion, where).toBeNull();
      expect(missionVerdict(input).cause, where).toBe(cause);
      expect(missionVerdict({ ...input, insertion: probeForVerdict(cfg) }), where).toEqual(missionVerdict(input));
    }
    // 3395 kg to 300 × 540 km on Long March 2D, whose ascent has to be the whole mission
    let heavy = withSso(withEngine(designFromTemplate('gistda-theos2', 's', 'heavy'), false), false);
    for (const [path, value] of [['orbit.apogee', 540e3], ['orbit.perigee', 300e3], ['orbit.inclination', 55], ['bus.dryMass', 3395]] as const) heavy = withValue(heavy, path, value);
    const { input } = designCheck(heavy, { vehicle: vehicleById('longmarch2d'), from: FROM });
    expect(input.insertion).not.toBeNull();
    expect(missionVerdict(input).cause).toBe('beyondCapability');
  }, 60_000);

  it('offers Electron and Falcon 9 for NAPA-2 among the three reference rockets', () => {
    const napa = designRockets(designFromTemplate('napa2', 's', 'n'), [ROCKETS.soyuz21a, ROCKETS.electron, ROCKETS.falcon9]);
    expect(napa.map((r) => r.flight.vehicle.id)).toEqual(['electron', 'falcon9']);
  }, 60_000);
});

/**
 * A turn of the plane, flown to its end before the verdict speaks of it
 * (docs/development/plan/S20-P5-satellite.md §7.4).
 *
 * "A plane change is scheduled at apogee" stood over GOES-16 on Atlas V 551, which
 * ends 4.1° off the equator, and over GOES-16 on Ariane 64, which arrives. Now the
 * mission is flown ahead in a worker and the caution says what it came to.
 *
 * CRITERIA, the bounds of §7.4:
 * - T1, T2: a caution says "arrives" of a mission that arrives and "misses" of one that misses, by the orbit that the flight
 *   itself was judged on. The flight it is held against is made here, with the options of the Launch section's own, and not
 *   by the code under test. Each pair's outcome was read from the runs of §7.4 before the test was written.
 * - T3: whatever it comes to, a caution stays a caution and a refusal stays the same refusal.
 * - T5: in the list a rocket on which it misses stands last, and the page's mission is the Launch panel's, to the key that
 *   its result is kept by, so that the two cannot say different things.
 * - It says for which ascent it speaks where Launch would look for another, and that it is a point mass where the mission is not.
 */
import { describe, expect, it } from 'vitest';
import { vehicleById } from '../src/data/vehicles';
import { designable } from '../src/config/designed-ascent';
import { flyMissionAhead, missionAheadKey, missionToFlyAhead, type MissionEnd } from '../src/config/mission-ahead';
import { parseMissionDocument } from '../src/config/mission-file';
import { missionVerdict, type Feasibility, type VerdictInput } from '../src/config/verdict';
import { designFromTemplate, withEngine, withValue } from '../src/design/satellite-model';
import { designMission, designMissionDocument, type DesignFlight } from '../src/design/satellite-launch';
import { designCheck, designVerdict, rocketGroups, type DesignRocket } from '../src/design/satellite-verdict';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { defaultMissionState, missionConfigFromState } from '../src/lessons/config';
import { LONGEST_MISSION } from '../src/physics/mission';
import { Simulation } from '../src/physics/simulation';
import { MissionsAhead, missionAhead } from '../src/ui/build/missions-ahead';
import type { AheadReply, AheadRequest } from '../src/ui/build/readiness-job';

const FROM = new Date(Date.UTC(2026, 9, 1, 12));
const on = (vehicle: string): DesignFlight => ({ vehicle: vehicleById(vehicle), from: FROM });
const design = (id: string, name = id): SatelliteDesign => designFromTemplate(id, `s-${id}`, name);
const ahead = (d: SatelliteDesign, f: DesignFlight): MissionEnd => flyMissionAhead(missionToFlyAhead(designCheck(d, f).cfg));

/** The mission as the Launch section flies it, not by the code under test: its own word on the orbit, and the orbit it was judged on. */
function flown(d: SatelliteDesign, f: DesignFlight) {
  const sim = new Simulation(missionConfigFromState(designMission(d, f)));
  while (!sim.done && sim.state.t < LONGEST_MISSION) sim.step(sim.suggestedDt());
  const end = sim.events.find((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit')!, p = end.params as Record<string, number>;
  return { arrives: end.key === 'evt.targetOrbit', orbit: { perigee: p.peJudgedM, apogee: p.apJudgedM, inclination: p.incJudgedRad } };
}

const ARRIVES: MissionEnd = { arrives: true, over: true, orbit: { perigee: 35_715e3, apogee: 35_717e3, inclination: 0 }, misses: [], nodeOff: 0 };
const MISSES: MissionEnd = { arrives: false, over: true, orbit: { perigee: 33_810e3, apogee: 35_695e3, inclination: 0.0711 }, misses: ['perigee', 'inclination'], nodeOff: 0 };

describe('a turn of the plane, flown ahead', () => {
  // rocket, satellite, whether it arrives; no-engine payloads at a share of the rocket's transfer rating, as the independent reader flew them
  const thaicom = (thrust: number): SatelliteDesign => withValue(design('thaicom8'), 'propulsion.thrust', thrust);
  const inert = (vehicle: string, share: number): SatelliteDesign => withValue(withEngine(design('goes16'), false), 'bus.dryMass', Math.round(share * vehicleById(vehicle).payloadGTO));
  for (const [what, d, vehicle, arrives] of [
    ['GOES-16', design('goes16'), 'atlasv551', false],
    ['GOES-16', design('goes16'), 'ariane64', true],
    ['Thaicom 8', design('thaicom8'), 'falcon9', true],
    ['Thaicom 8 with 1 N', thaicom(1), 'falcon9', false],
    ['a payload with no engine at 15 % of the rating', inert('soyuz21b', 0.15), 'soyuz21b', false],
    ['a payload with no engine at 35 % of the rating', inert('longmarch5', 0.35), 'longmarch5', true],
  ] as const) {
    it(`says that ${what} on ${vehicle} ${arrives ? 'arrives' : 'misses'}, and it does`, () => {
      const before = designVerdict(d, on(vehicle)), end = ahead(d, on(vehicle)), v = designVerdict(d, on(vehicle), end), truth = flown(d, on(vehicle));
      expect(truth.arrives).toBe(arrives);
      expect(end.orbit).toEqual(truth.orbit);
      expect(before).toMatchObject({ level: 'warn', cause: 'inclination', ahead: 'open' });
      expect(before.text).toContain('A flight that turns its plane like this can miss its orbit.');
      expect(v).toMatchObject({ level: 'warn', cause: 'inclination', ahead: arrives ? 'arrives' : 'misses' });
      expect(v.text).toMatch(arrives ? /test-flown this mission.*: it arrives\.$/ : /test-flown this mission.*: it misses\. It ends at /);
      expect(v.text).not.toMatch(/can miss/);
      if (!arrives) expect(v.text).toContain(`${Math.round(truth.orbit.perigee / 1000).toLocaleString('en')} × ${Math.round(truth.orbit.apogee / 1000).toLocaleString('en')} km, inclined ${(truth.orbit.inclination * 180 / Math.PI).toFixed(1)}°`);
    }, 60_000);
  }

  it('speaks for the rocket\'s standard ascent where Launch looks for another first, and for the mission\'s own where it has one', () => {
    const check = designCheck(design('thaicom8'), on('falcon9')).input;
    expect(check.designable).toBe(true);
    const said = (i: Partial<VerdictInput>): Feasibility => missionVerdict({ ...check, ...i });
    expect(said({ ahead: ARRIVES }).text).toContain('on the rocket’s standard ascent: it arrives.');
    expect(said({ ahead: MISSES })).toMatchObject({ ahead: 'misses', mayMiss: true, standardMisses: true });
    // the mission that carries the ascent found for it: not searched for again, and not called standard
    expect(said({ ahead: ARRIVES, designable: false }).text).toContain('test-flown this mission: it arrives.');
    expect(said({ ahead: MISSES, designable: false }).standardMisses).toBeUndefined();
    const state = designMission(design('thaicom8'), on('falcon9'));
    expect(designable({ ...state, guidanceOverrides: { kickAngle: 3 } })).toBe(false);
  });

  it('says that it was a point mass where the mission flies as a rigid body', () => {
    const check = designCheck(design('goes16'), on('atlasv551')).input;
    expect(missionVerdict({ ...check, ahead: MISSES, rigid: true }).text).toContain('as a point mass: it misses.');
    expect(missionVerdict({ ...check, ahead: MISSES, rigid: true, designable: true }).text).toContain('as a point mass on the rocket’s standard ascent: it misses.');
    expect(missionVerdict({ ...check, ahead: MISSES }).text).not.toContain('point mass');
  });

  it('says it of a mission that is not over after 110 hours, of one in the wrong plane and of one in no orbit', () => {
    const check = designCheck(design('goes16'), on('atlasv551')).input, say = (end: Partial<MissionEnd>): string => missionVerdict({ ...check, ahead: { ...MISSES, ...end } }).text;
    expect(say({ over: false })).toContain('after 110 hours it has not arrived. It is then at 33,810 × 35,695 km, inclined 4.1°; the mission’s orbit is 35,786 × 35,786 km, inclined 0.0°.');
    expect(say({ misses: ['raan'], nodeOff: -0.05 })).toContain('Its height and inclination are right, but the plane of its orbit is 2.9° to one side (RAAN).');
    expect(say({ orbit: null })).toContain('it does not reach this orbit.');
  });

  it('moves no level: a caution stays one, and what is refused stays refused in the same words', () => {
    const warned = designCheck(design('goes16'), on('atlasv551')).input;
    for (const end of [null, undefined, ARRIVES, MISSES]) expect(missionVerdict({ ...warned, ahead: end })).toMatchObject({ level: 'warn', cause: 'inclination' });
    // no rating, over it, outside the corridor or the burns beyond the stack: GOES-16 on four rockets; and a mission that turns no plane
    for (const [id, vehicle] of [['goes16', 'electron'], ['goes16', 'h3'], ['goes16', 'vegac'], ['goes16', 'soyuz21b'], ['gistda-theos2', 'vegac'], ['smap', 'soyuz21a']] as const) {
      const input = designCheck(design(id), on(vehicle)).input, v = missionVerdict(input);
      expect(v.ahead, `${id} on ${vehicle}`).toBeUndefined();
      if (id === 'goes16') expect(v.level, vehicle).toBe('fail');
      for (const end of [ARRIVES, MISSES]) expect(missionVerdict({ ...input, ahead: end }), `${id} on ${vehicle}`).toEqual(v);
    }
  }, 60_000);

  it('does not speak of a flight that an armed fault would change', () => {
    const check = designCheck(design('goes16'), on('ariane64')).input, v = missionVerdict({ ...check, failureMode: 'engineOut', ahead: ARRIVES });
    expect(v.ahead).toBeUndefined();
    expect(v.text).toContain('can miss its orbit');
    expect(missionToFlyAhead({ ...designCheck(design('goes16'), on('ariane64')).cfg, failure: { mode: 'engineOut', time: 60, stage: 0 } }).failure.mode).toBe('none');
  });
});

describe('the page and the Launch panel, on one result', () => {
  it('ask for the same flight of a mission that "Fly it" has handed over', () => {
    for (const [id, vehicle] of [['goes16', 'atlasv551'], ['thaicom8', 'falcon9'], ['comsat', 'protonm']] as const) {
      const d = design(id, 'My satellite'), doc = designMissionDocument(d, on(vehicle));
      const read = parseMissionDocument(JSON.parse(JSON.stringify(doc)), defaultMissionState()).state;
      const page = missionAhead(designCheck(d, on(vehicle)).cfg), panel = missionAhead(missionConfigFromState(read));
      expect(panel.key, id).toBe(page.key);
      // a name flies nowhere; a kilogram does
      expect(missionAhead(designCheck({ ...d, name: 'Other' }, on(vehicle)).cfg).key).toBe(page.key);
      expect(missionAhead(designCheck(withValue(d, 'bus.dryMass', d.bus.dryMass + 1), on(vehicle)).cfg).key).not.toBe(page.key);
      // the same mission set to fly as a rigid body is flown ahead on the point mass's own guidance
      expect(missionAheadKey(missionToFlyAhead({ ...missionConfigFromState({ ...read, dynamics: { ...read.dynamics!, model: 'sixDof' } }) }))).toBe(page.key);
    }
  });

  it('list the rockets that are ready first, then those that arrive, then those that can miss, and those that miss last', () => {
    const r = (id: string, verdict: Partial<Feasibility>): DesignRocket => ({ flight: on(id), verdict: { level: 'warn', cause: 'inclination', offWindow: false, text: '', ...verdict } as Feasibility });
    const groups = rocketGroups([
      r('atlasv551', { ahead: 'misses', mayMiss: true }), r('protonm', { ahead: 'open', mayMiss: true }), r('vulcan', { ahead: 'open' }), r('starship', { mayMiss: true, cause: 'margin' }),
      r('ariane64', { ahead: 'arrives' }), r('falcon9', { level: 'ok', cause: 'ready' }), r('longmarch5', { ahead: 'arrives' }),
    ]);
    const ids = (rs: DesignRocket[]): string[] => rs.map((x) => x.flight.vehicle.id);
    expect(ids(groups.ready)).toEqual(['falcon9']);
    expect(ids(groups.caution)).toEqual(['ariane64', 'longmarch5', 'vulcan', 'protonm', 'starship']);
    expect(ids(groups.misses)).toEqual(['atlasv551']);
  });
});

/** A worker that answers when it is told to. */
class FakeWorker {
  onmessage: ((event: MessageEvent<AheadReply>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  asked: AheadRequest[] = [];
  ended = false;
  postMessage(request: AheadRequest): void { this.asked.push(request); }
  terminate(): void { this.ended = true; }
  answer(end: MissionEnd | null): void {
    const { id } = this.asked.at(-1)!;
    this.onmessage!({ data: end ? { id, type: 'ahead', end } : { id, type: 'error', message: 'no' } } as MessageEvent<AheadReply>);
  }
}

describe('the missions flown ahead, one worker between the page and the panel', () => {
  const m = (key: string) => ({ key, mission: { siteId: key } as never });
  const flying = (w: FakeWorker): string[] => w.asked.map((r) => (r.ahead as unknown as { siteId: string }).siteId);

  it('flies one at a time in the order asked, keeps each result, and flies none twice', () => {
    const w = new FakeWorker(), runner = new MissionsAhead(() => w), page = {};
    let told = 0;
    runner.want(page, [m('a'), m('b')], () => { told++; });
    expect(flying(w)).toEqual(['a']);
    expect(runner.end(m('a'))).toBeUndefined();
    w.answer(ARRIVES);
    expect(runner.end(m('a'))).toBe(ARRIVES);
    expect(flying(w)).toEqual(['a', 'b']);
    w.answer(MISSES);
    expect(told).toBe(2);
    // the panel opens the mission that the page has flown: known, and not flown again
    runner.want({}, [m('b')], () => { throw new Error('told of what it knew'); });
    expect(runner.end(m('b'))).toBe(MISSES);
    expect(flying(w)).toEqual(['a', 'b']);
  });

  it('puts what is wanted now before what was, and keeps the one that is under way', () => {
    const w = new FakeWorker(), runner = new MissionsAhead(() => w), page = {}, panel = {};
    runner.want(page, [m('a'), m('b'), m('c')]);
    runner.want(page, [m('d'), m('c')]);
    runner.want(panel, [m('e')]);
    w.answer(ARRIVES);
    expect(runner.end(m('a'))).toBe(ARRIVES);
    w.answer(ARRIVES); w.answer(ARRIVES); w.answer(ARRIVES);
    expect(flying(w)).toEqual(['a', 'e', 'd', 'c']);
  });

  it('asks again from within the answer, as the page does when a rocket is listed', () => {
    const w = new FakeWorker(), runner = new MissionsAhead(() => w), page = {};
    runner.want(page, [m('a')], () => runner.want(page, [m('a'), m('b')]));
    w.answer(MISSES);
    expect(flying(w)).toEqual(['a', 'b']);
  });

  it('leaves the verdict without a flight where no worker can be made, where it fails, and where the flight does', () => {
    let told = 0;
    const none = new MissionsAhead(() => { throw new Error('no workers here'); });
    none.want({}, [m('a')], () => { told++; });
    expect([none.end(m('a')), told]).toEqual([null, 1]);
    const w = new FakeWorker(), runner = new MissionsAhead(() => w);
    runner.want({}, [m('a'), m('b')], () => { told++; });
    w.answer(null);
    expect([runner.end(m('a')), told]).toEqual([null, 2]);
    w.onerror!({ preventDefault: () => undefined } as ErrorEvent);
    expect([runner.end(m('b')), told, w.ended]).toEqual([null, 3, true]);
  });
});

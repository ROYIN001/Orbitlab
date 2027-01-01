/**
 * The rule for a payload whose own engine has to finish the way, at its edges
 * (S20 Phase 5). Written from docs/development/plan/S20-P5-satellite.md §7
 * alone, by another author than the rule's. tests/verdict-flights.test.ts holds
 * the pairs that the page shows; this file holds where the words change.
 *
 * CRITERIA, each on a real satellite and on a made-up one beside the edge:
 * - TOO WEAK (§7.2, 2, and §7.6): nothing in the rocket lights again, and the trim
 *   of the highest point needs longer than three of the sequencer's longest burns
 *   for it, or the rest needs more burns than it makes. The edge is worked out here
 *   by hand, not read from the rule: two impulses by vis-viva from the orbit in
 *   which the flight lets the satellite go to the edge of the bands it is judged on,
 *   the burning time by the rocket equation, and the sequencer's own limits
 *   (`maxBurnDurationFor`: 0.1 of a revolution and at most 900 s for the trim, 0.12
 *   for a pass; `rigidApexCorrections`; `MAX_REPLANS` and the first burn, and one
 *   fewer after a trim; the last 40 m/s, which `checkBurn` does not split). The
 *   text names the two orbits and the hours, and the flight misses.
 *   Until 2027-01-01 the trim had one burn, which ended the mission where it could
 *   not finish, and THEOS-2 on Soyuz-2.1a was refused for it. The flight code it is
 *   joined with makes it three times, and the edges below are for that.
 * - MAY MISS (§7.2, 3): a fifth of a revolution of burning, or under 100 m/s to
 *   spare, counted the same way.
 * - ARRIVES: what is called ready does.
 * - The first rocket offered with each of the seven satellites (§7.2, 5; V4):
 *   it arrives, or it is one that the student did not pick and is told to change.
 * - The page and the Launch panel say the same on the pairs whose verdict this
 *   rule changed (§7.2, 6). The panel's own code runs here (`SetupPanel`), from
 *   the document that "Fly it" hands over.
 *
 * ERROR BARS, set before the edges were asked of the rule: 4 % of the thrust for
 * the trim and the fifth of a revolution, 7 % for the count of passes, whose
 * orbit grows from the first to the last by 6 % in period, and 10 m/s for the
 * 100 m/s: the planner leaves an orbit alone within its bands, which is worth up
 * to 6 m/s at these heights. Each edge is asked on both sides of its bar. (The
 * bars are the ones of before the join; what changed is that the bands are in the
 * hand count of a refusal now, because three trims are long enough for them to be
 * half of the trim.)
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { parseMissionDocument } from '../src/config/mission-file';
import { missionSatellite } from '../src/data/satellites';
import { siteById } from '../src/data/sites';
import { missionVehicle, openTopVehicle, vehicleById } from '../src/data/vehicles';
import { designFromTemplate, withValue } from '../src/design/satellite-model';
import { designMission, designMissionDocument, type DesignFlight } from '../src/design/satellite-launch';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { designVerdict } from '../src/design/satellite-verdict';
import { defaultMissionState, missionConfigFromState } from '../src/lessons/config';
import { G0, MU_EARTH, R_EARTH } from '../src/physics/constants';
import { LONGEST_MISSION, apsisTolerance, perigeeTolerance, planMission } from '../src/physics/mission';
import { visViva } from '../src/physics/orbital';
import { physicalApsides } from '../src/physics/rigid/orbit-prediction';
import { Simulation } from '../src/physics/simulation';
import { SatelliteFly } from '../src/ui/build/satellite-fly';
import { SetupPanel } from '../src/ui/panel';

const FROM = new Date(Date.UTC(2026, 9, 1, 12));
const LAUNCH = defaultMissionState();
const on = (vehicle: string): DesignFlight => ({ vehicle: vehicleById(vehicle), ...(vehicle === LAUNCH.vehicleId ? { siteId: LAUNCH.siteId } : {}), from: FROM });
const design = (template: string, over: Record<string, number> = {}): SatelliteDesign =>
  Object.entries(over).reduce((d, [path, value]) => withValue(d, path, value), designFromTemplate(template, `s-${template}`, template));

const mission = (d: SatelliteDesign, f: DesignFlight) => new Simulation(missionConfigFromState(designMission(d, f)), { headless: true, equations: false, stackOnly: true });
/** The whole flight, as far as the app follows one. */
function arrives(d: SatelliteDesign, f: DesignFlight): boolean {
  const sim = mission(d, f);
  while (!sim.done && sim.state.t < LONGEST_MISSION) sim.step(sim.suggestedDt());
  return sim.events.some((e) => e.key === 'evt.targetOrbit');
}

const speed = (at: number, pe: number, ap: number): number => visViva(R_EARTH + at, R_EARTH + (pe + ap) / 2);
const period = (pe: number, ap: number): number => 2 * Math.PI * Math.sqrt((R_EARTH + (pe + ap) / 2) ** 3 / MU_EARTH);
const within = (lo: number, x: number, hi: number): number => Math.min(hi, Math.max(lo, x));
/**
 * By hand, from the orbit in which the flight lets the satellite go: the trim of
 * its highest point and the lift of its lowest, m/s, and the thrust, N, at which
 * the least of the trim just fits in its three burns, the least of the rest in the
 * passes, and all of it in a fifth of a revolution.
 */
function byHand(d: SatelliteDesign, f: DesignFlight) {
  const sim = mission(d, f);
  while (!sim.done && !sim.events.some((e) => e.key === 'evt.payloadSep')) sim.step(sim.suggestedDt());
  const left = physicalApsides(sim.earth, sim.state, sim.state.t, { forecast: true })!, { target } = sim.plan, { perigee, apogee } = target;
  const pe = left.periapsisAlt, ap = left.apoapsisAlt, ve = G0 * d.propulsion!.isp, mass = d.bus.dryMass + d.propulsion!.propellant;
  const trim = Math.abs(speed(pe, pe, apogee) - speed(pe, pe, ap)), lift = speed(apogee, perigee, apogee) - speed(apogee, pe, apogee);
  const impulse = (dv: number): number => mass * ve * (1 - Math.exp(-dv / ve));
  // to the near edge of the band of each height; a satellite that is let go inside the band of its highest point trims nothing
  const band = apsisTolerance(apogee), above = ap - apogee, trims = Math.abs(above) > band;
  const leastTrim = trims ? Math.abs(speed(pe, pe, apogee + Math.sign(above) * band) - speed(pe, pe, ap)) : 0;
  const leastLift = speed(apogee, perigee - perigeeTolerance(target), apogee) - speed(apogee, pe, apogee);
  const pass = 0.12 * (period(pe, apogee) + period(perigee, apogee)) / 2, burns = trims ? 16 : 16 + 1;
  return {
    left: { pe, ap }, trim, lift, hours: (impulse(trim) + impulse(lift)) / d.propulsion!.thrust / 3600, tank: ve * Math.log(mass / d.bus.dryMass),
    trimEdge: impulse(leastTrim) / (3 * within(300, 0.1 * period(pe, ap), 900)),
    passEdge: (impulse(leastLift) - impulse(40)) / ((burns - 1) * within(400, pass, 3600)),
    fifthEdge: impulse(lift) / (0.2 * period(pe, apogee)),
  };
}

/** The two orbits, km, and the hours in the sentence of a refusal. */
const told = (text: string): number[] => /leaves it at (\d+) × (\d+) km, this orbit is (\d+) × (\d+) km, .* about ([\d.]+) hours in all/.exec(text)!.slice(1).map(Number);
const inKm = (...metres: number[]): number[] => metres.map((m) => Math.round(m / 1e3));

describe('too weak to finish', () => {
  it('Sentinel-2 on Soyuz-2.1a: refused with the two orbits and the hours that a hand count gives, and the flight misses', () => {
    const d = design('sentinel2'), f = on('soyuz21a'), v = designVerdict(d, f), hand = byHand(d, f);
    expect(v).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    const [pe, ap, low, high, hours] = told(v.text);
    expect([pe, ap, low, high]).toEqual([...inKm(hand.left.pe, hand.left.ap), 786, 786]);
    // the least of it, to the edge of the bands: a tenth under the whole way at the most
    expect(hours).toBeLessThanOrEqual(hand.hours + 0.05);
    expect(hours).toBeGreaterThan(0.9 * hand.hours);
    expect(hand.passEdge).toBeGreaterThan(d.propulsion!.thrust);
    expect(arrives(d, f)).toBe(false);
  }, 30_000);

  it('a made-up engine beside the edge of the passes after a trim: THEOS-2 on Soyuz-2.1a, whose own 4 N are over it', () => {
    const d = design('gistda-theos2'), f = on('soyuz21a'), hand = byHand(d, f);
    expect(hand.trimEdge, 'the trim is not what refuses it').toBeLessThan(0.93 * hand.passEdge);
    expect(hand.passEdge).toBeLessThan(d.propulsion!.thrust);
    const under = withValue(d, 'propulsion.thrust', 0.93 * hand.passEdge), over = withValue(d, 'propulsion.thrust', 1.07 * hand.passEdge);
    expect(designVerdict(under, f)).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    expect(arrives(under, f)).toBe(false);
    for (const x of [over, d]) expect(designVerdict(x, f)).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
  }, 30_000);

  it('a made-up engine beside the edge of the three burns for the trim, where the lift is small: THEOS-2 to 400 km', () => {
    const d = design('gistda-theos2', { 'orbit.perigee': 400e3, 'orbit.apogee': 400e3 }), f = on('soyuz21a'), { trimEdge, passEdge } = byHand(d, f);
    expect(passEdge, 'the passes are not what refuses it').toBeLessThan(0.93 * trimEdge);
    const under = withValue(d, 'propulsion.thrust', 0.96 * trimEdge), over = withValue(d, 'propulsion.thrust', 1.04 * trimEdge);
    expect(designVerdict(under, f)).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    expect(arrives(under, f)).toBe(false);
    // over it the three burns may do, and the rest is still long
    expect(designVerdict(over, f)).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
  }, 30_000);

  it('Sentinel-2 on Long March 2D, where the trim fits and the passes do not, and a made-up engine beside that edge', () => {
    const d = design('sentinel2'), f = on('longmarch2d'), hand = byHand(d, f);
    expect(hand.trimEdge, 'the trim is not what refuses it').toBeLessThan(d.propulsion!.thrust);
    expect(hand.passEdge).toBeGreaterThan(d.propulsion!.thrust);
    const v = designVerdict(d, f);
    expect(v).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    // the orbit in which it is let go, 200 × 790 km, not the one at the instant that the check flight first finds itself in one, 199 × 670 km
    expect(told(v.text).slice(0, 4)).toEqual([...inKm(hand.left.pe, hand.left.ap), 786, 786]);
    expect(arrives(d, f)).toBe(false);
    const under = withValue(d, 'propulsion.thrust', 0.93 * hand.passEdge), over = withValue(d, 'propulsion.thrust', 1.07 * hand.passEdge);
    expect(designVerdict(under, f)).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    expect(arrives(under, f)).toBe(false);
    expect(designVerdict(over, f)).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
  }, 30_000);
});

describe('may miss', () => {
  it('THEOS-2 on Long March 2D, and Galileo on Starship, which is not over when the app stops following it', () => {
    const theos = designVerdict(design('gistda-theos2'), on('longmarch2d'));
    expect(theos).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
    expect(theos.text).toContain('the payload’s own engine has to finish the way, and can miss it');
    const galileo = designVerdict(design('galileo'), on('starship'));
    expect(galileo).toMatchObject({ level: 'warn', mayMiss: true });
    expect(Number(/takes about (\d+) hours/.exec(galileo.text)![1])).toBeGreaterThan(LONGEST_MISSION / 3600);
    expect(galileo.text).toContain(`longer than the ${LONGEST_MISSION / 3600} hours`);
  }, 30_000);

  it('a made-up engine beside a fifth of a revolution: a caution under it, ready over it, and that one arrives', () => {
    // as heavy as Sentinel-2, with 200 of its 1,144 kg in the tank: the 100 m/s are not what decides
    const d = design('sentinel2', { 'bus.dryMass': 944, 'propulsion.propellant': 200 }), f = on('longmarch2d'), hand = byHand(d, f);
    expect(hand.tank - hand.trim - hand.lift).toBeGreaterThan(200);
    const under = withValue(d, 'propulsion.thrust', 0.96 * hand.fifthEdge), over = withValue(d, 'propulsion.thrust', 1.04 * hand.fifthEdge);
    expect(designVerdict(under, f)).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
    expect(designVerdict(over, f)).toMatchObject({ level: 'ok', cause: 'ready' });
    expect(arrives(over, f)).toBe(true);
  }, 30_000);

  it('a made-up tank beside 100 m/s to spare: a caution under it, ready over it, and that one arrives', () => {
    const strong = design('sentinel2', { 'propulsion.thrust': 400 }), f = on('longmarch2d'), { lift } = byHand(strong, f);
    /** the same satellite at launch, with so many m/s in its tank */
    const tank = (dv: number): SatelliteDesign => {
      const wet = strong.bus.dryMass + strong.propulsion!.propellant, dry = wet * Math.exp(-dv / (G0 * strong.propulsion!.isp));
      return design('sentinel2', { 'propulsion.thrust': 400, 'bus.dryMass': dry, 'propulsion.propellant': wet - dry });
    };
    expect(designVerdict(tank(lift + 90), f)).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
    expect(designVerdict(tank(lift + 110), f)).toMatchObject({ level: 'ok', cause: 'ready' });
    expect(arrives(tank(lift + 110), f)).toBe(true);
  }, 30_000);
});

describe('the first rocket that the page offers', () => {
  /** `SatelliteFly.flight()`, the page's own choice, with the Launch section as it opens and no rocket picked. */
  const first = (d: SatelliteDesign): DesignFlight => {
    const box = Object.create(SatelliteFly.prototype) as { ws: unknown; host: unknown; flight(): { flight: DesignFlight } };
    box.ws = { design: d, flyVehicle: null };
    box.host = { launchMission: () => ({ vehicleId: LAUNCH.vehicleId, siteId: LAUNCH.siteId, launchTime: FROM }) };
    return box.flight().flight;
  };
  for (const [id, vehicle] of [['rtaf-napa2', 'falcon9'], ['gistda-theos2', 'vegac'], ['thaicom8', 'falcon9'], ['sentinel2', 'vegac'], ['galileo', 'soyuz21b']] as const) {
    it(`${id}: ${vehicle}, which arrives as it says`, () => {
      const d = design(id), f = first(d), v = designVerdict(d, f);
      expect(f.vehicle.id).toBe(vehicle);
      expect(v.level).not.toBe('fail');
      expect(v.mayMiss).toBeFalsy();
      expect(arrives(d, f)).toBe(true);
    }, 30_000);
  }
  for (const id of ['goes16', 'smap'] as const) {
    it(`${id}: the Launch section's own stands in, and is one to change, as its flight is`, () => {
      const d = design(id), f = first(d), v = designVerdict(d, f);
      expect(f.vehicle.id).toBe(LAUNCH.vehicleId);
      expect(v.level === 'fail' || v.mayMiss).toBe(true);
      expect(arrives(d, f)).toBe(false);
    }, 30_000);
  }
});

describe('the page and the Launch panel, on the pairs that the rule changed', () => {
  beforeAll(() => { vi.stubGlobal('document', { body: { dataset: {} } }); });
  afterAll(() => { vi.unstubAllGlobals(); });
  /** What the Launch panel works out for the document that "Fly it" hands over. */
  const panelSays = (d: SatelliteDesign, f: DesignFlight) => {
    const read = parseMissionDocument(JSON.parse(JSON.stringify(designMissionDocument(d, f))), defaultMissionState());
    expect(read.issues).toEqual([]);
    const s = read.state;
    const panel = Object.assign(Object.create(SetupPanel.prototype), { state: s, inputIssues: new Map(), siteReassigned: false }) as SetupPanel;
    const inside = panel as unknown as { planCache: unknown; refreshInsertionProbe(): void };
    inside.planCache = planMission(panel.getConfig(), siteById(s.siteId), openTopVehicle(missionVehicle(s), missionSatellite(s), s));
    inside.refreshInsertionProbe();
    return panel.feasibility();
  };
  // read from the plan's table of 521 pairs: every pair of a satellite that flew, and one teaching design of each other kind of change
  const CHANGED: Record<string, readonly string[]> = {
    'gistda-theos2': ['soyuz21a', 'angaraa5leo', 'longmarch2d'], sentinel2: ['soyuz21a', 'angaraa5leo', 'longmarch2d'],
    thaicom8: ['angaraa5', 'h2a202', 'starship'], goes16: ['protonm', 'angaraa5', 'falcon9', 'longmarch3be', 'starship'],
    galileo: ['starship'], smap: ['soyuz21a', 'longmarch2d'],
    comsat: ['atlasv551'], weather: ['soyuz21b'], navigation: ['pslvxl'], science: ['pslvxl', 'vostokk'],
  };
  for (const [id, vehicles] of Object.entries(CHANGED)) {
    it(`${id} on ${vehicles.join(', ')}`, () => {
      const d = design(id);
      for (const vehicle of vehicles) {
        const v = designVerdict(d, on(vehicle));
        expect(v, vehicle).toEqual(panelSays(d, on(vehicle)));
        // what the change is: refused, or a caution that says it can miss; or, where Launch looks for the mission's own ascent, that the standard one does
        expect(v.level === 'fail' ? v.cause === 'weakEngine' : v.level === 'warn' && (v.mayMiss === true || v.standardMisses === true), vehicle).toBe(true);
      }
    }, 30_000);
  }
});

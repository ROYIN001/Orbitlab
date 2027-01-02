/**
 * The joined verdict of pull request 378 and the satellite designer, at the
 * places where the two rules met (S20 Phase 5). Written from
 * docs/development/plan/S20-P5-satellite.md §7.6 alone, by an independent reader
 * (an AI review) and not by the rule's author, and each proved by one break of it.
 *
 * CRITERIA, in the order of the table there:
 * - THE SHARE: the check flight is always flown from 80 % of the rating.
 * - THE LAST STAGE WITH LITTLE TO SPARE: 1,100 m/s over the burns on paper, and
 *   2,300 where it lights under 0.32 g, a turned plane included. The margin is
 *   worked out here by hand, from the orbit the ascent is cut off in, and each
 *   edge is asked 1 % of the payload to both of its sides.
 * - THE Δv LEFT: what a stage under the kick stage still holds is not counted for
 *   the satellite's engine either. Held against the m/s that the sentence names.
 * - THE THREE REFUSALS ON PAPER: each goes away for a check flight that ends on
 *   the orbit, and only for that one; the flight is asked for where it can end
 *   there, and nowhere else.
 * - WHERE THE CHECK FLIGHT STOPS: at the insertion where the rocket has burns to
 *   come, when the satellite's first burn is set where it flies them, through the
 *   correction where no burn is planned, and there 16,200 s after the insertion
 *   at the most.
 * - TOO WEAK FOR A CORRECTION: refused past two burns of a fifth of a revolution,
 *   counted to the edge of the band. The error bar is the 4 % of the thrust that
 *   tests/verdict-own-engine-rule.test.ts set for the trim; the flight misses.
 * - WHAT MAY MISS sets `mayMiss`, also the caution from paper and the one of a
 *   last stage that came there dry.
 * - THE ORDER of the sentences.
 * - THE READINESS REVIEW flies its check for a mission refused on paper too.
 * - THE TWO ADDITIONS of 2027-01-01: no sentence says that no burn follows where
 *   the satellite's own engine flew the correction; and a mission with no burn in
 *   its plan is flown through the burns that the flight plans at the cut-off.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MissionState } from '../src/config/mission-file';
import { missionVerdict } from '../src/config/verdict';
import { assessMission, marginalMission, wantsCheckFlight, type VerdictInput } from '../src/config/verdict-core';
import { orbitById } from '../src/data/orbits';
import { missionSatellite } from '../src/data/satellites';
import { lowestInclinationDeg, siteById } from '../src/data/sites';
import { missionVehicle, openTopVehicle } from '../src/data/vehicles';
import { readiness, type ReadinessMission } from '../src/design/readiness';
import { t } from '../src/i18n';
import { missionConfigFromState } from '../src/lessons/config';
import { probeInsertion, type InsertionProbe } from '../src/physics/autotune';
import { G0, MU_EARTH, R_EARTH, RAD } from '../src/physics/constants';
import { DEFAULT_FAILURE } from '../src/physics/defaults';
import { LONGEST_MISSION, apsisTolerance, planMission, resolveTarget } from '../src/physics/mission';
import { physicalApsides } from '../src/physics/rigid/orbit-prediction';
import { Simulation } from '../src/physics/simulation';
import type { OrbitSpec } from '../src/types';

// several check flights a test, and a machine that other runs share
vi.setConfig({ testTimeout: 30_000 });
const AT = new Date(Date.UTC(2027, 7, 3, 4));
interface Engine { thrust: number; isp: number; propellantFraction: number }

/** An orbit by its heights in km and its inclination. */
const orbit = (perigee: number, apogee: number, inclination: OrbitSpec['inclination']): OrbitSpec =>
  ({ ...orbitById('custom'), perigee: perigee * 1e3, apogee: apogee * 1e3, inclination });
/** A mission as the Launch section holds it: an inert payload, one of the catalogue, or a satellite with an engine of its own. */
function mission(vehicleId: string, siteId: string, to: OrbitSpec, payloadMass: number, own: Engine | string | null = null): MissionState {
  const mine = own !== null && typeof own === 'object';
  return {
    vehicleId, siteId, orbitId: 'custom', orbit: to, launchTime: AT, payloadMass, satelliteId: mine ? 'mine' : own ?? 'cubesats',
    ...(mine ? { satelliteSpec: { id: 'mine', kind: 'earthObs', name: 'Mine', mass: payloadMass, typicalOrbit: 'custom', description: '', size: { width: 2, height: 2, depth: 2 }, propulsion: own } } : {}),
    guidanceOverrides: {}, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 },
  } as MissionState;
}
/** What the verdict is asked with before its check flight. */
function ask(s: MissionState) {
  const site = siteById(s.siteId), satellite = missionSatellite(s), spec = openTopVehicle(missionVehicle(s), satellite, s), cfg = missionConfigFromState(s), plan = planMission(cfg, site, spec);
  const input: VerdictInput = { spec, site, orbit: s.orbit, satellite, payloadMass: s.payloadMass, inclinationDeg: resolveTarget(s.orbit, site, s.launchTime).inclination * RAD,
    plan, insertion: null, failureMode: 'none', siteReassigned: false };
  return { s, cfg, plan, spec, input };
}
type Asked = ReturnType<typeof ask>;
const flown = (m: Asked): InsertionProbe => probeInsertion(m.cfg);
const judged = (m: Asked, over: Partial<VerdictInput> = {}) => missionVerdict({ ...m.input, insertion: flown(m), ...over });
const marginal = ({ spec, plan, s, input }: Asked): boolean => marginalMission(spec, input.satellite, s.payloadMass, plan, s.orbit);
const keys = (input: VerdictInput): string[] => assessMission(input).messages.map((m) => m.key);
function arrives(m: Asked): boolean {
  const sim = new Simulation(m.cfg, { headless: true, equations: false, stackOnly: true });
  while (!sim.done && sim.state.t < LONGEST_MISSION) sim.step(sim.suggestedDt());
  return sim.events.some((e) => e.key === 'evt.targetOrbit');
}
afterEach(() => { vi.restoreAllMocks(); });

// ------------------------------------------------------------------ by hand
/** Speed at the lowest point of an orbit, m/s. */
const speed = (pe: number, ap: number): number => Math.sqrt(MU_EARTH * (2 / (R_EARTH + pe) - 2 / (2 * R_EARTH + pe + ap)));
const period = (pe: number, ap: number): number => 2 * Math.PI * Math.sqrt((R_EARTH + (pe + ap) / 2) ** 3 / MU_EARTH);
/** What the sum leaves the last stage over the burns, m/s, counted from the orbit that the ascent is cut off in. */
function spare({ plan }: Asked): number {
  return plan.ascentMargin + speed(plan.target.perigee, plan.target.apogee) - speed(plan.insertionAltitude, plan.insertionApoapsis) - plan.dvEstimateBurns;
}
/** The thrust of the last stage over its weight when it lights, g. */
function lights({ spec, s }: Asked): number {
  const top = spec.stages.at(-1)!;
  return top.engine.count * top.engine.thrustVac / (top.dryMass + top.propellantMass + s.payloadMass) / G0;
}

describe('the share of the rating', () => {
  it.each([['h3', 'tanegashima', 10000], ['vulcan', 'vandenberg', 21400]] as const)('asks for the check flight from 80 %% of it and not below, where nothing else does: %s', (vehicle, site, rating) => {
    const to = orbit(500, 500, Math.ceil(lowestInclinationDeg(siteById(site)) + 1));
    const [under, from] = [0.799, 0.8].map((share) => ask(mission(vehicle, site, to, share * rating)));
    expect(spare(from), 'the margin does not ask for it').toBeGreaterThan(2300);
    expect(wantsCheckFlight(under.input)).toBe(false);
    expect(wantsCheckFlight(from.input)).toBe(true);
  });
});

describe('a last stage with little to spare, where the plane has to be turned', () => {
  // Falcon 9's second stage lights at 0.8 g; Vulcan's Centaur under 0.32 g
  it.each([['falcon9', 'cape', 22.5, 1100, 22800], ['falcon9', 'vandenberg', 50, 1100, 22800], ['vulcan', 'cape', 22.5, 2300, 21400]] as const)('%s from %s to %f°: %i m/s over the burns on paper', (vehicle, site, inclination, line, rating) => {
    const at = (mass: number): Asked => ask(mission(vehicle, site, orbit(500, 500, inclination), mass));
    let light = 0.1 * rating, heavy = 0.79 * rating;
    expect(spare(at(light))).toBeGreaterThan(line);
    expect(spare(at(heavy))).toBeLessThan(line);
    for (let n = 0; n < 20; n++) { const mid = (light + heavy) / 2; if (spare(at(mid)) > line) light = mid; else heavy = mid; }
    const under = at(0.99 * light), over = at(1.01 * heavy);
    expect(over.plan.inclinationReachable, 'the plane is turned').toBe(false);
    expect(lights(under) < 0.32).toBe(line === 2300);
    expect(1.01 * heavy / rating, 'the share does not ask for it').toBeLessThan(0.8);
    expect(wantsCheckFlight(under.input), `${Math.round(0.99 * light)} kg, ${Math.round(spare(under))} m/s`).toBe(false);
    expect(wantsCheckFlight(over.input), `${Math.round(1.01 * heavy)} kg, ${Math.round(spare(over))} m/s`).toBe(true);
  });

  it('asks by the 2,300 under 0.32 g and by the 1,100 over it: Atlas V', () => {
    const at = (mass: number): Asked => ask(mission('atlasv551', 'cape', orbit(500, 500, 22.5), mass)), top = at(5000).spec.stages.at(-1)!;
    const edge = top.engine.count * top.engine.thrustVac / (0.32 * G0) - top.dryMass - top.propellantMass, [under, over] = [at(edge - 50), at(edge + 50)];
    for (const m of [under, over]) { expect(spare(m)).toBeGreaterThan(1200); expect(spare(m)).toBeLessThan(2200); }
    expect(wantsCheckFlight(under.input)).toBe(false);
    expect(wantsCheckFlight(over.input)).toBe(true);
  });
});

describe('the Δv that is left for the burns', () => {
  /**
   * Ariane 5G's core still holds some 490 m/s at the cut-off, and is dropped with them. For a burn up to 7,400 km the full
   * kick stage above it has 2,183 m/s; the rest is the satellite's, and 20 N are too little for that in sixteen passes.
   */
  it('does not count what goes with a dropped stage for the satellite’s engine either', () => {
    const own: Engine = { thrust: 20, isp: 300, propellantFraction: 0.3 }, m = ask(mission('ariane5g', 'kourou', orbit(7400, 7400, 28.6), 7150, own)), probe = flown(m), last = m.spec.stages.at(-1)!;
    const full = G0 * last.engine.ispVac * Math.log((last.dryMass + last.propellantMass + 7150) / (last.dryMass + 7150));
    expect(probe.dvLeft).toBeGreaterThan(full + 400);
    // two impulses from the orbit the ascent ends in, each to the near edge of its band
    const band = apsisTolerance(7400e3), r = (h: number): number => Math.sqrt(MU_EARTH * (2 / (R_EARTH + h) - 1 / (R_EARTH + (h + probe.bestPerigee) / 2)));
    const top = 7400e3 - band, up = speed(probe.bestPerigee, top) - speed(probe.bestPerigee, probe.apoapsis), round = Math.sqrt(MU_EARTH / (R_EARTH + top)) - r(top);
    const v = judged(m), said = Number(/at least ([\d,]+) m\/s to go/.exec(v.text)?.[1].replace(',', ''));
    expect(v, v.text).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    expect(Math.abs(said - (up + round - full)), `${said} against ${up + round - full} m/s`).toBeLessThan(0.02 * (up + round));
    expect(arrives(m)).toBe(false);
  });
});

describe('the three refusals on paper', () => {
  const inert = (to: OrbitSpec, mass: number, vehicle = 'longmarch2d', site = 'jiuquan') => ask(mission(vehicle, site, to, mass));
  const there: InsertionProbe = { reachesOrbit: true, tInsertion: 500, bestPerigee: 0, apoapsis: 0, endedWith: '', dvLeft: 150, onTarget: true, handover: null };

  it('each goes away for a check flight that ends on the orbit, and for no other', () => {
    // a rocket that burns once, aimed at 200 km: short of it on paper; cut off at 200 km for 600; and a turn of the plane that nothing can pay
    const short = inert(orbit(200, 200, 72), 3499), stranded = inert(orbit(600, 600, 72), 1200), turned = ask(mission('soyuz21a', 'plesetsk', orbit(200, 200, 51.6), 3000, { thrust: 400, isp: 300, propellantFraction: 0.1 }));
    const thirsty: VerdictInput = { ...short.input, plan: { ...short.plan, ascentMargin: 0 } };
    for (const [input, cause] of [[thirsty, 'beyondCapability'], [stranded.input, 'noRestart'], [turned.input, 'burnBudget']] as const) {
      for (const insertion of [null, { ...there, onTarget: false }, { ...there, onTarget: null }]) expect(missionVerdict({ ...input, insertion })).toMatchObject({ level: 'fail', cause });
      expect(missionVerdict({ ...input, insertion: there }).level, cause).not.toBe('fail');
    }
  });

  it('has the flight flown for them where it can end there, and leaves it out of what no flight lifts', () => {
    // 90 % of the rating, so the budget's own gate asks for every one
    const short = inert(orbit(200, 200, 72), 3499), stranded = inert(orbit(600, 600, 72), 3200);
    expect(marginal(stranded)).toBe(true);
    expect(missionVerdict(stranded.input)).toMatchObject({ cause: 'noRestart' });
    expect(wantsCheckFlight(stranded.input), 'cut off at 200 km, and no burn can follow').toBe(false);
    expect(wantsCheckFlight({ ...short.input, plan: { ...short.plan, ascentMargin: 0 } }), 'beyond its capability').toBe(true);
    // the same refusal for a mission that is aimed at another orbit than it is judged on (Vostok-1)
    expect(wantsCheckFlight({ ...stranded.input, plan: { ...stranded.plan, aim: { perigee: 200e3, apogee: 200e3 } as never } })).toBe(true);
    for (const [s, cause] of [[mission('longmarch2d', 'jiuquan', orbit(200, 200, 72), 3501), 'overCapacity'], [mission('longmarch2d', 'jiuquan', orbitById('gto'), 100), 'noRating'],
      [mission('starship', 'starbase', orbit(400, 400, 51.6), 90000), 'corridor']] as const) {
      expect(missionVerdict(ask(s).input)).toMatchObject({ level: 'fail', cause });
      expect(wantsCheckFlight(ask(s).input), cause).toBe(false);
    }
  });

  it('keeps the flight of the readiness review, which reports it also of a mission that is refused', () => {
    const m = inert(orbit(600, 600, 72), 3200), { s, spec } = m;
    expect(wantsCheckFlight(m.input)).toBe(false);
    const review = readiness(spec, { satelliteId: s.satelliteId, siteId: s.siteId, orbit: s.orbit, launchTime: s.launchTime, guidance: m.cfg.guidance, guidanceResolved: true,
      failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: s.payloadMass } satisfies ReadinessMission);
    expect(review.verdict).toMatchObject({ level: 'fail', cause: 'noRestart' });
    expect(review.insertion).toEqual(flown(m));
    expect(review.items.some((i) => i.step === 'probe')).toBe(true);
  });
});

describe('where the check flight stops', () => {
  /** The check flight, and the time at which it was over, s. */
  function stops(m: Asked): { probe: InsertionProbe; at: number } {
    let at = 0;
    const step = Simulation.prototype.step;
    vi.spyOn(Simulation.prototype, 'step').mockImplementation(function (this: Simulation, ...args) { const r = step.apply(this, args); at = this.state.t; return r; });
    return { probe: flown(m), at };
  }
  const slow: Engine = { thrust: 22, isp: 220, propellantFraction: 0.3 };

  it('at the insertion, where the rocket has burns to come', () => {
    const { probe, at } = stops(ask(mission('falcon9', 'cape', orbit(500, 500, 28.6), 12000, slow)));
    expect(probe).toMatchObject({ reachesOrbit: true, onTarget: null, handover: null });
    expect(at).toBe(probe.tInsertion);
  });

  it('when the satellite’s first burn is set, where it flies them', () => {
    const { probe, at } = stops(ask(mission('soyuz21a', 'baikonur', orbit(500, 500, 70), 3000, slow)));
    expect(probe).toMatchObject({ reachesOrbit: true, onTarget: null });
    expect(probe.handover).not.toBeNull();
    expect(at).toBeGreaterThan(probe.tInsertion);
    expect(at).toBeLessThan(probe.tInsertion + 600); // long before that burn, half a revolution on
  });

  it('through the correction, where no burn is planned: with the orbit that the satellite was left in noted on the way', () => {
    const m = ask(mission('soyuz21a', 'baikonur', orbit(240, 240, 70), 3000, { ...slow, thrust: 200 })), { probe, at } = stops(m);
    expect(m.plan.burns).toEqual([]);
    expect(probe.onTarget).toBe(true);
    expect(probe.handover).not.toBeNull();
    // left with its highest point outside the 10 km band, which the correction then mended
    expect(probe.handover!.apogee - 240e3).toBeGreaterThan(apsisTolerance(240e3));
    expect(at).toBeGreaterThan(probe.tInsertion + 1000);
    expect(at).toBeLessThan(probe.tInsertion + 16200);
  });

  // the cut-off leaves it at 234 × 264 km, far enough off for the flight to plan a burn of its own there, which is none of the mission's plan
  it('through the burns that the flight plans at the cut-off too, where the mission’s plan has none: Soyuz-2.1a to 235 km', () => {
    const at = (thrust: number): Asked => ask(mission('soyuz21a', 'plesetsk', orbit(235, 235, 65.6), 769, { thrust, isp: 280, propellantFraction: 0.131 })), weak = at(4.008), strong = at(7.88);
    expect(weak.plan.burns).toEqual([]);
    expect(flown(weak)).toMatchObject({ reachesOrbit: true, onTarget: false });
    expect(judged(weak)).toMatchObject({ level: 'warn', mayMiss: true, text: t('setup.verdict.ownEngine') });
    expect(arrives(weak), 'it ends 20 km high').toBe(false);
    expect(flown(strong).onTarget).toBe(true);
    expect(judged(strong)).toMatchObject({ level: 'ok', cause: 'ready' });
    expect(arrives(strong)).toBe(true);
  });

  it('16,200 s after the insertion at the most', () => {
    // a flight that is never over: the sequencer is let go on, and the clock is what ends it
    const over = vi.spyOn(Simulation.prototype, 'done', 'get').mockReturnValue(false);
    const { probe, at } = stops(ask(mission('soyuz21a', 'baikonur', orbit(240, 240, 70), 3000)));
    expect(over).toHaveBeenCalled();
    expect(at - probe.tInsertion).toBeGreaterThanOrEqual(16200);
    expect(at - probe.tInsertion).toBeLessThan(16200 + 120);
  });
});

describe('a correction that the satellite’s own engine has to make', () => {
  /** By hand, from the orbit in which the flight lets the satellite go: the thrust, N, at which the least of the correction just fits in two burns of a fifth of a revolution. */
  function edge(m: Asked, own: Engine): number {
    const sim = new Simulation(m.cfg, { headless: true, equations: false, stackOnly: true });
    while (!sim.done && !sim.events.some((e) => e.key === 'evt.payloadSep')) sim.step(sim.suggestedDt());
    const left = physicalApsides(sim.earth, sim.state, sim.state.t, { forecast: true })!, { target } = m.plan, pe = left.periapsisAlt, ap = left.apoapsisAlt;
    const near = target.apogee + apsisTolerance(target.apogee), exhaust = G0 * own.isp;
    expect(ap, 'it is left above the band').toBeGreaterThan(near);
    return m.s.payloadMass * exhaust * (1 - Math.exp(-(speed(pe, ap) - speed(pe, near)) / exhaust)) / (2 * 0.2 * period(pe, ap));
  }
  it.each([['soyuz21a', 'baikonur', 246, 72.2, 6400], ['angaraa5leo', 'vostochny', 272, 79.4, 9371]] as const)('%s from %s to %i km at %f°, %i kg: too weak past two burns of it, and the flight misses', (vehicle, site, km, inclination, mass) => {
    const own: Engine = { thrust: 10, isp: 260, propellantFraction: 0.3 }, to = orbit(km, km, inclination), at = (thrust: number): Asked => ask(mission(vehicle, site, to, mass, { ...own, thrust }));
    expect(at(10).plan.burns).toEqual([]);
    const thrust = edge(at(10), own), under = at(0.96 * thrust), over = at(1.04 * thrust);
    expect(judged(under), `${thrust} N`).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    expect(arrives(under)).toBe(false);
    expect(judged(over), `${thrust} N`).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
  });

  // the two burns were flown, and the highest point is still a little over its band: the sentence must not say that no burn followed
  it.each([['soyuz21a', 'plesetsk', orbit(188, 188, 101), 3092, { thrust: 5.39, isp: 259, propellantFraction: 0.626 }],
    ['angaraa5leo', 'vostochny', orbit(274, 274, 70.6), 18881, 'science']] as const)('%s from %s: is not told that no burn follows, where its own engine flew the correction and missed', (vehicle, site, to, mass, own) => {
    const m = ask(mission(vehicle, site, to, mass, own)), probe = flown(m), v = judged(m);
    expect(probe).toMatchObject({ reachesOrbit: true, onTarget: false });
    expect(probe.handover).not.toBeNull();
    expect(v, v.text).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
    expect(keys({ ...m.input, insertion: probe }).filter((k) => k !== 'setup.verdict.tight')).toEqual(['setup.verdict.ownEngine']);
    expect(arrives(m)).toBe(false);
  });

  it('nor after a last stage that ran dry on the way, where it is the satellite that burns three times: Soyuz-2.1b', () => {
    const m = ask(mission('soyuz21b', 'baikonur', orbit(279, 279, 51.6), 7368, { thrust: 1.3, isp: 262, propellantFraction: 0.53 })), probe = flown(m);
    expect(probe).toMatchObject({ reachesOrbit: true, onTarget: false, dvLeft: 0, handover: null });
    expect(judged(m)).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true });
    expect(keys({ ...m.input, insertion: probe }).filter((k) => k !== 'setup.verdict.tight')).toEqual(['setup.verdict.ownEngine']);
  });

  it('is told so where nothing flew one: Long March 2D with an inert payload', () => {
    const m = ask(mission('longmarch2d', 'jiuquan', orbit(240, 240, 72), 2625));
    expect(flown(m).handover).toBeNull();
    expect(flown(m).onTarget).not.toBe(true);
    expect(keys({ ...m.input, insertion: flown(m) })).toEqual(['setup.verdict.insertedOff']);
  });
});

describe('what may miss', () => {
  it('is marked so, also by the caution from paper where no check flight could be made', () => {
    const at = (thrust: number): Asked => ask(mission('longmarch2d', 'jiuquan', orbit(600, 600, 'sso'), 650, { thrust, isp: 220, propellantFraction: 0.2 }));
    expect(wantsCheckFlight(at(22).input)).toBe(true);
    expect(missionVerdict(at(22).input)).toMatchObject({ level: 'warn', cause: 'margin', mayMiss: true, text: t('setup.verdict.ownEngine') });
    expect(missionVerdict(at(2000).input), 'an engine that needs no such time').toMatchObject({ level: 'ok', cause: 'ready' });
  });

  it('where the last stage came to the orbit dry, and where it runs dry before it', () => {
    const there = ask(mission('soyuz21b', 'plesetsk', orbit(287, 306, 89.7), 6368, 'earthObs')), probe = flown(there);
    expect(probe).toMatchObject({ onTarget: true, dvLeft: 0 });
    expect(judged(there)).toMatchObject({ level: 'warn', mayMiss: true, text: t('setup.verdict.ownEngine') });
    const short = ask(mission('ariane5g', 'kourou', orbit(7000, 7000, 28.6), 7150, { thrust: 400, isp: 300, propellantFraction: 0.3 }));
    expect(judged(short)).toMatchObject({ level: 'warn', mayMiss: true, text: t('setup.verdict.ownEngine') });
  });
});

describe('the order of the sentences', () => {
  it('puts an engine that is too weak before the turn of the plane, and both before the change of site', () => {
    const weak = ask(mission('soyuz21b', 'plesetsk', orbit(280, 25707, 45.9), 3800, 'earthObs'));
    expect(weak.plan.inclinationReachable).toBe(false);
    for (const siteReassigned of [false, true]) expect(judged(weak, { siteReassigned })).toMatchObject({ level: 'fail', cause: 'weakEngine' });
    const turned = ask(mission('falcon9', 'cape', orbit(500, 500, 22.5), 5000));
    for (const siteReassigned of [false, true]) expect(missionVerdict({ ...turned.input, siteReassigned })).toMatchObject({ level: 'warn', cause: 'inclination' });
  });

  it('puts the change of site before every note, and what is left of the way before the share of the rating', () => {
    const m = ask(mission('soyuz21a', 'plesetsk', orbit(188, 188, 62.8), 7000, { thrust: 50, isp: 300, propellantFraction: 0.3 })), insertion: InsertionProbe = { ...flown(m), onTarget: false, handover: null };
    expect(keys({ ...m.input, insertion, siteReassigned: true })).toEqual(['setup.verdict.siteChanged']);
    expect(keys({ ...m.input, insertion })).toEqual(['setup.verdict.insertedOff', 'setup.verdict.tight']);
  });
});

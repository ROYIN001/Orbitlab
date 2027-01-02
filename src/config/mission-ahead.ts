/**
 * A mission flown ahead to its end, before the launch, where its verdict turns on a flight that no budget can stand in for:
 * the plane that the site cannot reach has to be turned (docs/development/plan/S20-P5-satellite.md §7.4).
 *
 * Why a flight: the turn costs the last stage up to 1,165 m/s more than the plan has for it, Ariane 64, Vulcan and Long March 5
 * pay that and arrive, and GOES-16 on Atlas V 551 ends 4.1° off the equator under the same plan. No margin tells them apart.
 *
 * It is the app's own flight, as a point mass and on the point mass's guidance, as the check flight is (`probeForVerdict`), of the
 * mission as it is set but for a fault that is armed. An ascent that Launch would search for first is not searched for here: the
 * verdict names the ascent it speaks for (`aheadClause`, src/config/verdict-core.ts).
 *
 * Cost, warm in Node on the shared 4-core machine on 2027-01-01: 0.24 to 1.9 s for the 44 pairs measured, half of them under
 * 0.6 s. So the page and the Launch panel fly it in a worker and keep each result (src/ui/build/missions-ahead.ts).
 *
 * No dictionary and no DOM: a worker runs it.
 */
import type { MissionConfig } from '../types';
import { asPointMass } from '../physics/autotune';
import { LONGEST_MISSION, orbitResiduals, type OrbitMissParam } from '../physics/mission';
import { Simulation } from '../physics/simulation';

/** How a mission flown ahead ended, plain data that crosses out of a worker. */
export interface MissionEnd {
  /** the flight itself said that it is on its target orbit (`evt.targetOrbit`) */
  arrives: boolean;
  /** it was over by `LONGEST_MISSION` */
  over: boolean;
  /** the orbit it ends in, as the flight judged it (the one it is in, where it is not over), m and rad; null for none */
  orbit: { perigee: number; apogee: number; inclination: number } | null;
  /** what of that orbit is not the mission's */
  misses: OrbitMissParam[];
  /** how far its node is from the one asked for, rad; 0 where none is */
  nodeOff: number;
}

/** The mission that is flown ahead for `cfg`: a point mass, and no fault. */
export const missionToFlyAhead = (cfg: MissionConfig): MissionConfig => ({ ...asPointMass(cfg), failure: { mode: 'none', time: 0, stage: 0 } });

/** Fly `missionToFlyAhead`'s mission to its end, or to `LONGEST_MISSION`. */
export function flyMissionAhead(mission: MissionConfig): MissionEnd {
  const sim = new Simulation(mission, { headless: true, equations: false, stackOnly: true });
  while (!sim.done && sim.state.t < LONGEST_MISSION) sim.step(sim.suggestedDt());
  const judged = sim.events.find((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit'), p = judged?.params;
  const el = p ? { periapsisAlt: Number(p.peJudgedM), apoapsisAlt: Number(p.apJudgedM), i: Number(p.incJudgedRad), raan: Number(p.raanJudgedRad), e: 0 } : sim.state.elements;
  const inOrbit = !!judged || (sim.state.status !== 'failed' && el.e < 1 && el.periapsisAlt > 0);
  const off = orbitResiduals(sim.plan.target, el, true), arrives = judged?.key === 'evt.targetOrbit';
  return {
    arrives, over: sim.done,
    orbit: inOrbit ? { perigee: el.periapsisAlt, apogee: el.apoapsisAlt, inclination: el.i } : null,
    misses: arrives ? [] : off.misses.map((m) => m.param),
    nodeOff: ((off.raan ?? 0) * Math.PI) / 180,
  };
}

/** `value` with the keys of every object in order, so that two ways of writing the same mission read alike. */
const inOrder = (_key: string, value: unknown): unknown =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value;

/**
 * What the flight of `missionToFlyAhead(cfg)` depends on, to keep its result by. A satellite's name and the words about it are
 * left out: the page and the Launch panel then ask for the same flight.
 */
export function missionAheadKey(mission: MissionConfig): string {
  const { satelliteSpec: own, ...rest } = mission;
  if (!own) return JSON.stringify(rest, inOrder);
  const { name: _name, description: _words, ...satellite } = own;
  return JSON.stringify({ ...rest, satellite }, inOrder);
}

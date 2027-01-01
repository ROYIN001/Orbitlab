/**
 * What a payload's own engine can do where it has to finish the way, by the
 * burn sequencer's own limits (src/physics/sim/burns.ts): how long one burn may
 * last on an orbit (`maxBurnDurationFor`) and how often it re-plans before it
 * gives the mission up (`MAX_REPLANS`), and how often it makes an aimed burn
 * again. A weak engine has the Δv and is still given up on: Sentinel-2 in an orbit of 200 × 786 km has 1,140 kg to lift with
 * 4 N, twelve hours of burning in burns of a quarter of an hour at most.
 *
 * Everything here is the least it can take, so that a mission failed for it
 * cannot arrive: each burn as long as the sequencer lets it be on the larger of
 * the two orbits, at full thrust, and nothing lost to the burns' own length.
 *
 * No dictionary, and no flight: src/config/verdict-core.ts asks it.
 */
import { G0, MU_EARTH, R_EARTH } from '../physics/constants';
import type { BurnPlan } from '../physics/mission';
import type { OrbitalElements } from '../physics/orbital';
import { BurnSequencer } from '../physics/sim/burns';
import { MAX_REPLANS } from '../physics/sim/constants';

/** With this much left or less, m/s, the sequencer lets a burn run on and does not split it (burns.ts writes the number out; tests/own-engine.test.ts holds the two together). */
export const UNSPLIT_DV = 40;

/** The most burns a mission is given after the ascent: each but the last ends in a re-plan. */
export const MOST_BURNS = MAX_REPLANS + 1;

/**
 * How often the sequencer makes a burn that is aimed at a height again when its time is up before it is done: the trim of the highest
 * point ahead of another burn, and the correction of an orbit with nothing to follow. These do not count among `MOST_BURNS`. burns.ts
 * writes both numbers out, and tests/own-engine.test.ts holds them together. Until 2026-12-31 it gave the mission up at the first.
 */
export const MOST_TRIMS = 3;
export const MOST_CORRECTIONS = 2;

export interface OwnEngineWay {
  /** the burns it takes at the least, one a revolution */
  burns: number;
  /** all of them together at full thrust, s */
  burning: number;
  /** from the first of them to the last, s */
  takes: number;
}

/** An orbit by the heights of its lowest and highest points, m. */
export interface Heights { perigee: number; apogee: number }

const period = (o: Heights): number => 2 * Math.PI * Math.sqrt((R_EARTH + (o.perigee + o.apogee) / 2) ** 3 / MU_EARTH);

/** The least an engine of `thrust` N and `isp` s takes to give `mass` kg the last `dv` m/s from `from` to `target`. */
export function ownEngineWay(from: Heights, target: Heights, dv: number, mass: number, engine: { thrust: number; isp: number }): OwnEngineWay {
  const T = Math.max(period(from), period(target));
  const longest = BurnSequencer.prototype.maxBurnDurationFor({ kind: 'circularize' } as BurnPlan, { period: T } as OrbitalElements);
  const exhaust = G0 * engine.isp;
  const seconds = (v: number): number => (mass * exhaust / engine.thrust) * (1 - Math.exp(-Math.max(0, v) / exhaust));
  const burns = dv <= 0 ? 0 : Math.min(Math.ceil(seconds(dv) / longest), Math.ceil(seconds(dv - UNSPLIT_DV) / longest) + 1);
  return { burns, burning: seconds(dv), takes: Math.max(0, burns - 1) * T };
}

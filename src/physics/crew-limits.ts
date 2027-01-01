/**
 * How long a crew may be held at a load, and which published limit a flight
 * kept within.
 *
 * NASA-STD-3001 Volume 2, Revision F (14 July 2026), [V2 6064], upper limits,
 * seated: Table 6.5-1 for a load from back to chest (+Gx, the way a reclined
 * crew takes the escape motor's push and a ballistic entry), for a crew that
 * is not deconditioned and for an emergency ("launch aborts, emergency
 * entry"), above which "humans are never to be exposed". The tables' points
 * are joined by straight lines on logarithmic scales, as Figure 6.5-2 draws
 * them. Past a limit's last point it is held here at that point's value: this
 * code's own rule, not the standard's. The standard's limits are for loads
 * longer than half a second, so a shorter peak is held to none of them.
 *
 * "Each axis is to be analyzed separately", and square to that axis, from the
 * side and along the spine, the limits are far lower. An escape head that
 * swings side-on to the air loads the crew that way, along a direction the
 * app does not know, so nothing is said of such a flight but that. This code
 * calls it "across": across the body's axis.
 *
 * It is a limit for designers, not a prediction for one person: the crew of
 * Soyuz 18a took 21.3 g on 5 April 1975 and lived.
 */
import { G0 } from './constants';

/** [longest time, s; load, m/s²], from the short, high end. */
type Limit = ReadonlyArray<readonly [number, number]>;
export const CREW_LIMITS: { nominal: Limit; emergency: Limit; across: Limit } = {
  nominal: [[0.5, 186], [5, 157], [300, 73.5]],
  emergency: [[0.5, 373], [120, 86.3], [300, 73.5], [1200, 49]],
  /** from the side, a normal flight (Table 6.5-2): up to half a minute, the strictest of the directions square to the axis */
  across: [[0.5, 29.4], [1000, 19.6]],
};

/**
 * Which limit a flight's loads kept within. `over`: not even the emergency's;
 * `across`: part of the load came from the side or along the spine, for longer
 * than the limit from the side, and the two limits from back to chest do not
 * say how it was borne.
 */
export type CrewLoad = 'nominal' | 'emergency' | 'over' | 'across';

/** The longest a crew may be held at `load`, m/s², s; Infinity below the limit's last point. */
export function allowedTime(limit: Limit, load: number): number {
  if (load >= limit[0][1]) return limit[0][0];
  for (let i = 1; i < limit.length; i++) {
    const [t0, a0] = limit[i - 1], [t1, a1] = limit[i];
    if (load >= a1) return t0 * (t1 / t0) ** (Math.log(a0 / load) / Math.log(a0 / a1));
  }
  return Infinity;
}

/** The longest unbroken time spent at or above each of a row of levels, 0.25 % apart, from `low` to past `high`, m/s². */
class Held {
  private readonly levels: number[];
  private readonly since: number[];
  private readonly longest: number[];
  /** the levels at or below the last load */
  private reached = 0;

  constructor(low: number, high: number) {
    this.levels = Array.from({ length: Math.ceil(Math.log(high / low) / Math.log(1.0025)) + 1 }, (_, i) => low * 1.0025 ** i);
    this.since = this.levels.map(() => NaN);
    this.longest = this.levels.map(() => 0);
  }

  add(t: number, load: number): void {
    let k = 0;
    for (; k < this.levels.length && this.levels[k] <= load; k++) {
      if (k >= this.reached) this.since[k] = t;
      else this.longest[k] = Math.max(this.longest[k], t - this.since[k]);
    }
    this.reached = k;
  }

  within(limit: Limit): boolean { return this.levels.every((a, k) => this.longest[k] <= allowedTime(limit, a)); }
}

/** The loads of a flight, in order of time, held against the limits. */
export class LoadMeter {
  private readonly along = new Held(49, 373);
  private readonly across = new Held(19.6, 29.4);

  /** The load on the crew at time `t`, s, in g: the part along the body's axis, from back to chest, and the part square to it. */
  add(t: number, along: number, across = 0): void {
    this.along.add(t, along * G0);
    this.across.add(t, across * G0);
  }

  get load(): CrewLoad {
    if (!this.along.within(CREW_LIMITS.emergency)) return 'over';
    if (!this.across.within(CREW_LIMITS.across)) return 'across';
    return this.along.within(CREW_LIMITS.nominal) ? 'nominal' : 'emergency';
  }
}

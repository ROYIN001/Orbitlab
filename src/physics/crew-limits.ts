/**
 * How long a crew may be held at a load, chest to back (+Gx: the way a
 * reclined crew takes a launch escape and a ballistic entry), and which
 * published limit a flight kept within.
 *
 * NASA-STD-3001 Volume 2, Revision F (14 July 2026), [V2 6064], Table 6.5-1,
 * upper limits, seated: for a crew that is not deconditioned, and for an
 * emergency ("launch aborts, emergency entry"), above which "humans are never
 * to be exposed". The table's points are joined by straight lines on
 * logarithmic scales, as Figure 6.5-2 draws them; past its last point a limit
 * stays at that point's value. The standard's limits are for loads longer
 * than half a second, so a shorter peak is held to none of them.
 *
 * It is a limit for designers, not a prediction for one person: the crew of
 * Soyuz 18a took 21.3 g on 5 April 1975 and lived.
 */
import { G0 } from './constants';

/** [longest time, s; load, m/s²], from the short, high end. */
type Limit = ReadonlyArray<readonly [number, number]>;
export const CREW_LIMITS: { nominal: Limit; emergency: Limit } = {
  nominal: [[0.5, 186], [5, 157], [300, 73.5]],
  emergency: [[0.5, 373], [120, 86.3], [300, 73.5], [1200, 49]],
};

/** Which limit a flight's loads kept within; `over`: not even the emergency's. */
export type CrewLoad = 'nominal' | 'emergency' | 'over';

/** The longest a crew may be held at `load`, m/s², s; Infinity below the limit's last point. */
export function allowedTime(limit: Limit, load: number): number {
  if (load >= limit[0][1]) return limit[0][0];
  for (let i = 1; i < limit.length; i++) {
    const [t0, a0] = limit[i - 1], [t1, a1] = limit[i];
    if (load >= a1) return t0 * (t1 / t0) ** (Math.log(a0 / load) / Math.log(a0 / a1));
  }
  return Infinity;
}

/** The levels the time is kept at, m/s²: 2 % apart, from the lowest limit's last point to past the highest one's first. */
const LEVELS = Array.from({ length: 106 }, (_, i) => 49 * 1.02 ** i);

/** The longest unbroken time a flight spent at or above each level, from its loads in order of time. */
export class LoadMeter {
  private readonly since = new Array<number>(LEVELS.length).fill(NaN);
  private readonly longest = new Array<number>(LEVELS.length).fill(0);
  /** the levels at or below the last load */
  private reached = 0;

  /** The load on the crew at time `t`, s, in g. */
  add(t: number, g: number): void {
    const a = g * G0;
    let k = 0;
    for (; k < LEVELS.length && LEVELS[k] <= a; k++) {
      if (k >= this.reached) this.since[k] = t;
      else this.longest[k] = Math.max(this.longest[k], t - this.since[k]);
    }
    this.reached = k;
  }

  get load(): CrewLoad {
    const within = (limit: Limit) => LEVELS.every((a, k) => this.longest[k] <= allowedTime(limit, a));
    return within(CREW_LIMITS.nominal) ? 'nominal' : within(CREW_LIMITS.emergency) ? 'emergency' : 'over';
  }
}

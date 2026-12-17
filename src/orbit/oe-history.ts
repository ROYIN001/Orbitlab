/**
 * The newest of a history of element sets, and the scatter of the others about it at its epoch (OE-7 Task 3;
 * docs/development/plan/S20-3B-OE7.md, section 8). This is Osweiler's method: each earlier set of one object is
 * carried to the newest set's epoch by SGP4, and the differences from the newest set's state give a first covariance.
 * This module chooses the sets and carries them with the app's own SGP4; the arithmetic on the states is `scatterOf`
 * of the astro base, which knows nothing of element sets. Nothing here knows about a page or a file.
 *
 * - An epoch is the two parts `jdEpoch` and `jdEpochFrac`, and a set with a part that is not finite has none. The
 *   days from set a to set b are (b.jdEpoch - a.jdEpoch) + (b.jdEpochFrac - a.jdEpochFrac), and two sets have the
 *   same epoch when that is exactly 0. The time handed to SGP4 is that difference in minutes. The sum of the two
 *   parts in one double is 20 microseconds coarse, which is up to 0.14 m in a state.
 * - The newest is the set with the latest epoch, whatever its `satnum`, and the object is the newest's. Where sets
 *   of more than one `satnum` share the latest epoch, the object is that of the last of them in `sets`.
 * - Of sets of one `satnum` with the same epoch one counts: the one with the largest `elnum` (one that is not finite
 *   is below every number), and of those the last in `sets`.
 * - Every other set is used or is left out for the first of these reasons that applies. 'object': its `satnum` is
 *   not the newest's (a `satnum` of NaN is no object's). 'epoch': it has no epoch, or another set counts in its place
 *   (the newest too). 'window': it is more than `windowDays` older than the newest, or its days to the newest are
 *   more than 36,525 either way or are not a number, whatever the window. 'sgp4': the propagator returns an error
 *   for it at the newest epoch, or a state that is not finite.
 * - Which set counts at an epoch is settled before the window and before SGP4, so a sound set is lost to a copy of
 *   its epoch with a larger `elnum` that SGP4 then refuses.
 * - The fields the method does not read (`name`, `classification`, `intldesg`, `epochYear`, `epochDays`, `revnum`,
 *   and `elnum` outside a tie) do not matter, whatever they hold. Nor do `ndot` and `nddot`: the propagator is given
 *   them and does not use them.
 * - What it does not do. It does not ask whether the sets are of one orbit: a manoeuvre between two sets makes the
 *   differences the manoeuvre's, and nothing here can tell. It does not correct for the sets' ages: an older set is
 *   further off at the newest epoch, so the covariance of a long window is mostly its oldest sets'. It does not
 *   remove a set because it stands apart. `ages` is returned beside the scatter's `differences` so that a caller can
 *   show the one against the other, where a manoeuvre and a trend are both plain.
 * - A refusal is `{ newest, state: null, used: [], ages: [], left: [], scatter }` with the scatter of no state:
 *   nothing was judged, so nothing is left. `newest` is -1 for a `windowDays` that is given and is NaN, 0 or negative
 *   (judged before the sets) and where no set has an epoch; it is the newest set's index where SGP4 refuses that set
 *   at its own epoch.
 * - Nothing throws, nothing is kept between calls, an input is never changed, and each call returns fresh arrays and
 *   a fresh `state`.
 */
import type { State } from '../astro/base/frames';
import { type Scatter, scatterOf } from '../astro/tools/history';
import { type Sgp4Options, satrecFrom, sgp4 } from './sgp4';
import type { ElementSet } from './tle';

export type LeftOut = 'object' | 'epoch' | 'window' | 'sgp4';
export interface HistoryOptions {
  /** Earlier sets older than this many days before the newest are left out. Undefined: none is. */
  windowDays?: number;
  /** As `satrecFrom` takes them. */
  sgp4?: Sgp4Options;
}
export interface History {
  /** The index in `sets` of the newest set; −1 when there is none. */
  newest: number;
  /** The newest set's state at its own epoch: TEME, m and m/s. Null when it could not be had. */
  state: State | null;
  /** The indices in `sets` of the earlier sets used, the oldest first. */
  used: number[];
  /** For each of `used`, the days from its epoch to the newest set's. */
  ages: number[];
  /** The sets not used, in the order of `sets`, each with its reason. */
  left: { index: number; why: LeftOut }[];
  /** `scatterOf` of the used sets' states at the newest epoch, in the order of `used`, about `state`. */
  scatter: Scatter;
}

/**
 * No set older than this many days is carried, whatever the window. SGP4 walks a resonant orbit from its epoch in
 * steps of half a day, and a set a million days old takes over a second.
 */
const OLDEST = 36525;

const hasEpoch = (s: ElementSet): boolean => Number.isFinite(s.jdEpoch) && Number.isFinite(s.jdEpochFrac);
/** The days from the epoch of `a` to the epoch of `b`, from the two parts of both. */
const days = (a: ElementSet, b: ElementSet): number => (b.jdEpoch - a.jdEpoch) + (b.jdEpochFrac - a.jdEpochFrac);
const setNumber = (s: ElementSet): number => (Number.isFinite(s.elnum) ? s.elnum : -Infinity);

/** `scatterOf` of no carried state is the same about any state, so a refusal that has no state can have it too. */
const scatterOfNone = (): Scatter => scatterOf([], { r: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } });
const refusal = (newest: number): History => ({ newest, state: null, used: [], ages: [], left: [], scatter: scatterOfNone() });

/**
 * The state of a set `minutes` after its epoch, TEME, m and m/s; null where SGP4 refuses the set. The error code is
 * asked as well as the numbers because both are needed: an eccentricity of 1.2 gives error 1 and leaves the state
 * of zeros it was handed, and an element that is NaN gives error 0 and a NaN state.
 */
function stateOf(set: ElementSet, minutes: number, options?: Sgp4Options): State | null {
  const r = [0, 0, 0], v = [0, 0, 0];
  const error = sgp4(satrecFrom(set, options), minutes, r, v);
  const state = { r: { x: r[0] * 1e3, y: r[1] * 1e3, z: r[2] * 1e3 }, v: { x: v[0] * 1e3, y: v[1] * 1e3, z: v[2] * 1e3 } };
  const finite = [state.r.x, state.r.y, state.r.z, state.v.x, state.v.y, state.v.z].every(Number.isFinite);
  return error === 0 && finite ? state : null;
}

/** The newest of `sets`, and the scatter of the others about it at its epoch. */
export function historyOf(sets: readonly ElementSet[], options: HistoryOptions = {}): History {
  const { windowDays } = options;
  if (windowDays !== undefined && !(windowDays > 0)) return refusal(-1);

  // The last in `sets` of the sets with the latest epoch: it names the object.
  let latest = -1;
  sets.forEach((s, k) => {
    if (hasEpoch(s) && (latest < 0 || days(sets[latest], s) >= 0)) latest = k;
  });
  if (latest < 0) return refusal(-1);
  const object = sets[latest].satnum;
  // `latest` is asked by its index too, because a `satnum` of NaN is not equal to itself.
  const ofObject = (k: number): boolean => k === latest || sets[k].satnum === object;

  // The object's sets that have an epoch: the oldest first, and within one epoch the one that counts last.
  const dated = sets.map((_, k) => k).filter((k) => ofObject(k) && hasEpoch(sets[k]));
  dated.sort((a, b) => days(sets[b], sets[a])
    || Number(setNumber(sets[a]) > setNumber(sets[b])) - Number(setNumber(sets[a]) < setNumber(sets[b]))
    || a - b);
  const newest = dated[dated.length - 1];
  const at = (k: number): State | null => stateOf(sets[k], days(sets[k], sets[newest]) * 1440, options.sgp4);
  const state = at(newest);
  if (!state) return refusal(newest);

  const why: (LeftOut | undefined)[] = sets.map((s, k) => (!ofObject(k) ? 'object' : hasEpoch(s) ? undefined : 'epoch'));
  const oldest = Math.min(windowDays ?? Infinity, OLDEST);
  const used: number[] = [], ages: number[] = [], carried: State[] = [];
  dated.slice(0, -1).forEach((k, i) => {
    const age = days(sets[k], sets[newest]);
    // The newest is asked directly as well as the next set: with an epoch split very unevenly between its two parts
    // a set can have the newest's epoch and not its neighbour's.
    if (age === 0 || days(sets[k], sets[dated[i + 1]]) === 0) why[k] = 'epoch';
    // Sets in order have ages that are numbers and not negative. Epoch parts of absurd size can give any age, and
    // none outside the span reaches the propagator.
    else if (age > oldest || !(Math.abs(age) <= OLDEST)) why[k] = 'window';
    else {
      const carriedState = at(k);
      if (!carriedState) why[k] = 'sgp4';
      else {
        used.push(k);
        ages.push(age);
        carried.push(carriedState);
      }
    }
  });
  const left = why.flatMap((w, index) => (w ? [{ index, why: w }] : []));
  return { newest, state, used, ages, left, scatter: scatterOf(carried, state) };
}

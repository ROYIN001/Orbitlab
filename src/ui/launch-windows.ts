/**
 * The launch windows the pages list and move to: each one on its plane, and told apart from the one the launch time
 * is already in.
 *
 * `launchWindows` (src/physics/mission.ts) gives the windows a minute or more after an instant, and goes wrong near
 * one. Asked a minute before the launch time for the window it is in, it stood on that edge: after a press on Next
 * window it found the same window again on a Sun-synchronous orbit, so the next press did nothing. And asked within
 * four minutes after a window, which is how it steps to its second and later ones, it gives a Sun-synchronous orbit
 * the plane of the day before, 0.9° off and 3.6 minutes early, and the right one next: a list of three held two days.
 * So a window is asked for here well clear of any other, one at a time, and once more from just before the answer.
 */
import { launchWindows, type LaunchWindow } from '../physics/mission';
import type { SiteExtra } from '../data/sites';
import type { OrbitSpec } from '../types';

/** How far from a window a search starts, ms: over the four minutes a Sun-synchronous window moves in a day. */
const CLEAR = 600e3;
/** Two times this close are one window, ms: found again from elsewhere, a window comes back within 0.1 s. */
const SAME_WINDOW = 5e3;

/** The next `count` windows from `from` on. None when any time will do. */
export function windowsFrom(orbit: OrbitSpec, site: SiteExtra, from: Date, count: number, nodeShiftDeg?: number): LaunchWindow[] {
  const search = (ms: number) => launchWindows(orbit, site, new Date(ms), 1, undefined, nodeShiftDeg)[0];
  const out: LaunchWindow[] = [];
  let at = from.getTime() - CLEAR;
  // one more search than windows asked for: the first may find the one just before `from`
  for (let k = 0; k <= count && out.length < count; k++) {
    const near = search(at);
    if (!near) break;
    const w = search(near.time.getTime() - CLEAR);
    if (w.time.getTime() >= from.getTime() - SAME_WINDOW) out.push(w);
    at = w.time.getTime() + CLEAR;
  }
  return out;
}

/** The next `count` windows after the launch time, without the one it is in. */
export const windowsAfter = (orbit: OrbitSpec, site: SiteExtra, launchTime: Date, count: number, nodeShiftDeg?: number): LaunchWindow[] =>
  windowsFrom(orbit, site, new Date(launchTime.getTime() + 2 * SAME_WINDOW), count, nodeShiftDeg);

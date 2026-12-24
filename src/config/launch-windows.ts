/**
 * The launch windows the pages list and move to: each one on its plane, and told apart from the one the launch time
 * is already in. DOM-free.
 *
 * `launchWindows` (src/physics/mission.ts) gives the windows a minute or more after an instant, and goes wrong near
 * one. Asked a minute before the launch time for the window it is in, it stood on that edge: after a press on Next
 * window it found the same window again on a Sun-synchronous orbit, so the next press did nothing. And asked up to
 * three and a half minutes after a window, which is how it steps to its second and later ones, it gives a
 * Sun-synchronous orbit the plane of the day before, as much as the Sun has moved: 0.9° off and 3.6 minutes early in
 * September, 1.1° and 4.4 minutes at the end of December. The right one came next, so a list of three held two days.
 * So a window is asked for here one at a time, and once more from well before the answer.
 */
import { launchWindows, type LaunchWindow } from '../physics/mission';
import type { SiteExtra } from '../data/sites';
import type { OrbitSpec } from '../types';

/** How far before a window a search is clear of every other, ms: over the minutes a Sun-synchronous one moves in a day. */
const CLEAR = 600e3;
/** Two times this close are one window, ms: found again from elsewhere, a window comes back within 0.8 s. */
const SAME_WINDOW = 5e3;
/** A launch time up to a minute before a window is in it, ms: the field and the rows are written to the minute. */
const IN_WINDOW = 60e3;

/** `launchWindows`' first window after `from`, on its plane: its own answer, to the millisecond, where that is right. */
export function firstWindow(orbit: OrbitSpec, site: SiteExtra, from: Date, nodeShiftDeg?: number): LaunchWindow | null {
  const search = (ms: number) => launchWindows(orbit, site, new Date(ms), 1, undefined, nodeShiftDeg)[0];
  const found = search(from.getTime());
  if (!found) return null;
  const again = search(found.time.getTime() - CLEAR);
  if (Math.abs(again.time.getTime() - found.time.getTime()) < SAME_WINDOW) return found;
  // the right window of the wrong answer's day can be the one just gone: then the next
  return again.time.getTime() < from.getTime() ? search(again.time.getTime() + CLEAR) : again;
}

/** The next `count` windows from `from` on, the one it is at included. None when any time will do. */
export function windowsFrom(orbit: OrbitSpec, site: SiteExtra, from: Date, count: number, nodeShiftDeg?: number): LaunchWindow[] {
  const out: LaunchWindow[] = [];
  let at = from.getTime() - CLEAR;
  // one more search than windows asked for: the first may find the one just before `from`
  for (let k = 0; k <= count && out.length < count; k++) {
    const w = firstWindow(orbit, site, new Date(at), nodeShiftDeg);
    if (!w) break;
    if (w.time.getTime() >= from.getTime() - SAME_WINDOW) out.push(w);
    at = w.time.getTime() + CLEAR;
  }
  return out;
}

/** The next `count` windows after the launch time, without the one it is in. */
export const windowsAfter = (orbit: OrbitSpec, site: SiteExtra, launchTime: Date, count: number, nodeShiftDeg?: number): LaunchWindow[] =>
  windowsFrom(orbit, site, new Date(launchTime.getTime() + IN_WINDOW + SAME_WINDOW), count, nodeShiftDeg);

/**
 * A re-entry prediction (roadmap M03) off the main thread (P2.5): fitting the
 * ballistic coefficient to a history of element sets runs the orbit down a
 * dozen times, and an eccentric orbit is carried by Cowell with the Sun and
 * the Moon — seconds, either of them, which a page must not spend on its own
 * thread. The element sets go to a Web Worker, which fits B where it is asked
 * to (src/orbit/ballistic.ts) and predicts from the latest set
 * (src/orbit/reentry.ts). Where no module worker is to be had, the same runs
 * here after a frame.
 */
import { propagate, type Activity, type Spacecraft } from '../astro/propagate';
import { jd2 } from '../astro/base/time';
import { tableEop } from './eop-table';
import { ballisticFromDecayRate, ballisticFromSets, craftOfB } from './ballistic';
import { dragOfHistory, HISTORY_DAYS } from './drag-history';
import { reentryOf, reentryRun, type Reentry } from './reentry';
import type { ElementSet } from './tle';

/** How the drag is had: fitted to the latest set's decay rate, fitted to a history of sets, or from the mass and size given. */
export type DragFrom = 'decay' | 'history' | 'size';

export interface ReentryRequest {
  /** the object's element sets, any order; the prediction starts from the latest */
  sets: ElementSet[];
  from: DragFrom;
  /** for `size` */
  craft: Omit<Spacecraft, 'cr'>;
  activity: Activity;
  horizonDays: number;
}

/** The ballistic coefficient used, m²/kg, and the prediction; a null prediction when the fit found no B. */
export interface ReentryAnswer {
  b: number | null; reentry: Reentry | null;
  /** the element sets show an engine at work, or a latest set the others do not lead to (src/orbit/drag-history.ts) */
  doubtful?: true;
}

export type ReentryReply =
  | { type: 'progress'; fraction: number }
  | { type: 'result'; answer: ReentryAnswer }
  | { type: 'error'; message: string };

const epochOf = (el: ElementSet): number => el.jdEpoch + el.jdEpochFrac;

/**
 * Whether the history tells of more than drag. B itself stays fitted to the first and the last set by carrying the orbit
 * between them: in the last month before a re-entry, which is what this prediction is for, that does better than the sum
 * along the sets (S20-3B-OE9.md, §12). That fit spans every set there is, so with it every year of them is looked at,
 * each up to the first set of the one after; for a drag had another way it is the last year that tells.
 */
function doubtful(sets: readonly ElementSet[], activity: Activity, whole: boolean): boolean {
  let left = [...sets].sort((p, q) => epochOf(p) - epochOf(q));
  while (left.length > 1) {
    const d = dragOfHistory(left, activity);
    if (!d.ok && (d.reason === 'raised' || d.reason === 'changed' || d.reason === 'latest')) return true;
    if (!whole) return false;
    const from = epochOf(left[left.length - 1]) - HISTORY_DAYS;
    const before = left.slice(0, 1 + left.findIndex((s) => epochOf(s) >= from));
    // a year of one set only: go on from the one before it
    left = before.length < left.length ? before : left.slice(0, -1);
  }
  return false;
}

/** The work itself, wherever it runs. */
export function predictFromRequest(req: ReentryRequest, onProgress: (fraction: number) => boolean | void): ReentryAnswer {
  const latest = req.sets.reduce((p, q) => (epochOf(q) > epochOf(p) ? q : p));
  let craft = req.craft, b: number | null = (req.craft.cd * req.craft.area) / req.craft.mass;
  const doubt = doubtful(req.sets, req.activity, req.from === 'history') ? { doubtful: true as const } : {};
  if (req.from !== 'size') {
    b = req.from === 'history' ? ballisticFromSets(req.sets, req.activity) : ballisticFromDecayRate(latest, req.activity);
    if (b === null) return { b: null, reentry: null, ...doubt };
    craft = craftOfB(b);
  }
  const run = reentryRun(latest, craft, req.activity, req.horizonDays);
  const reentry = reentryOf(run, propagate(run.r0, run.v0, jd2(run.jd0), { ...run.options, eop: tableEop, onProgress }));
  return { b, reentry, ...doubt };
}

/** Predict in a worker; resolves with the answer. */
export function runReentryJob(req: ReentryRequest, signal: AbortSignal, onProgress: (fraction: number) => void): Promise<ReentryAnswer> {
  return new Promise((resolve, reject) => {
    let worker: Worker | null = null;
    try { worker = new Worker(new URL('./reentry.worker.ts', import.meta.url), { type: 'module' }); } catch { worker = null; }
    if (!worker) {
      setTimeout(() => {
        try { resolve(predictFromRequest(req, (f) => { onProgress(f); return !signal.aborted; })); } catch (e) { reject(e); }
      }, 0);
      return;
    }
    const w = worker;
    const stop = (): void => { w.terminate(); reject(new DOMException('Cancelled', 'AbortError')); };
    signal.addEventListener('abort', stop, { once: true });
    w.onmessage = ({ data }: MessageEvent<ReentryReply>) => {
      if (data.type === 'progress') { onProgress(data.fraction); return; }
      signal.removeEventListener('abort', stop);
      w.terminate();
      if (data.type === 'result') resolve(data.answer); else reject(new Error(data.message));
    };
    w.onerror = (e) => { signal.removeEventListener('abort', stop); w.terminate(); reject(new Error(e.message)); };
    w.postMessage(req);
  });
}

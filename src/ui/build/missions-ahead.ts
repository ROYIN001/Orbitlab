/**
 * Missions flown ahead to their ends (src/config/mission-ahead.ts) off the main thread, for the verdicts that turn on them: the
 * setup panel's and "Fly it"'s of the satellite designer. One worker, one flight at a time; what is wanted now goes before what
 * was wanted before, and a flight under way is flown out and kept, for it takes a second or two. The page's list, asked for again
 * at each result, is no new wish: a mission that the setup panel has wanted since goes before the rest of it.
 *
 * What a mission came to is kept by what its flight depends on, for the page's life, so a mission that the satellite designer has
 * flown ahead is known when it opens in the Launch section.
 *
 * Where no worker can be made nothing is flown: on the main thread it would hold the page for a second or two a mission. The
 * verdict then says that such a flight can miss.
 */
import type { MissionConfig } from '../../types';
import { missionAheadKey, missionToFlyAhead, type MissionEnd } from '../../config/mission-ahead';
import type { AheadReply, AheadRequest } from './readiness-job';

/** Results kept, at most; a satellite's whole list takes some ten. */
const KEPT = 400;

interface AheadWorker {
  onmessage: ((event: MessageEvent<AheadReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(request: AheadRequest): void;
  terminate(): void;
}

/** A mission to fly ahead, and what its result is kept by. */
export interface MissionAhead { key: string; mission: MissionConfig }

/** The mission that is flown ahead for the configuration `cfg`. */
export function missionAhead(cfg: MissionConfig): MissionAhead {
  const mission = missionToFlyAhead(cfg);
  return { key: missionAheadKey(mission), mission };
}

export class MissionsAhead {
  private readonly ends = new Map<string, MissionEnd | null>();
  private readonly wants = new Map<object, { missions: MissionAhead[]; done: () => void }>();
  /** undefined until first asked for; null where none can be made or it cannot run */
  private worker: AheadWorker | null | undefined;
  private flying: { id: number; key: string } | null = null;
  /** those who wanted a result are being told of it */
  private telling = false;
  private seq = 0;

  constructor(private readonly make: () => AheadWorker = () => new Worker(new URL('./readiness.worker.ts', import.meta.url), { type: 'module' })) {}

  /** What the mission came to; undefined while it is not known, null where it cannot be. */
  end(m: MissionAhead): MissionEnd | null | undefined {
    return this.worker === null ? this.ends.get(m.key) ?? null : this.ends.get(m.key);
  }

  /** The missions `who` wants flown, the first first, in place of those it wanted before; `done` is called at each that is in, and who asks again from there keeps its turn. */
  want(who: object, missions: readonly MissionAhead[], done: () => void = () => undefined): void {
    const open = missions.filter((m) => this.end(m) === undefined);
    // while results are told an empty wish stands too, for its turn: `settle` clears it away
    if (!this.telling) this.wants.delete(who);
    if (open.length || this.telling) this.wants.set(who, { missions: open, done });
    this.next();
  }

  private next(): void {
    if (this.flying || this.telling || !this.wants.size) return;
    const worker = this.ready();
    if (!worker) return;
    const m = [...this.wants.values()].at(-1)!.missions[0];
    this.flying = { id: ++this.seq, key: m.key };
    worker.postMessage({ id: this.seq, ahead: m.mission });
  }

  /** `key` is known: those who wanted it are told, once what they still want stands without it. */
  private settle(key: string, end: MissionEnd | null): void {
    if (this.ends.size >= KEPT) this.ends.delete(this.ends.keys().next().value!);
    this.ends.set(key, end);
    const told: (() => void)[] = [];
    for (const w of this.wants.values()) {
      const rest = w.missions.filter((m) => m.key !== key);
      if (rest.length === w.missions.length) continue;
      w.missions = rest;
      told.push(w.done);
    }
    this.telling = true;
    try { for (const done of told) done(); } finally { this.telling = false; }
    for (const [who, w] of [...this.wants]) if (!w.missions.length) this.wants.delete(who);
  }

  private ready(): AheadWorker | null {
    if (this.worker !== undefined) return this.worker;
    try {
      const w = this.make();
      w.onmessage = ({ data }) => {
        const f = this.flying;
        if (f?.id !== data.id) return;
        this.flying = null;
        this.settle(f.key, data.type === 'ahead' ? data.end : null);
        this.next();
      };
      w.onerror = (e) => { e.preventDefault(); this.fail(); };
      this.worker = w;
    } catch { this.fail(); }
    return this.worker ?? null;
  }

  /** No worker, now or later: everyone who waits is told, and finds null. */
  private fail(): void {
    this.worker?.terminate();
    this.worker = null;
    this.flying = null;
    const waiting = [...this.wants.values()];
    this.wants.clear();
    for (const w of waiting) w.done();
  }
}

/** The page's and the panel's, one between them. */
export const missionsAhead = new MissionsAhead();

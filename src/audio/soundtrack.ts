/**
 * Real launch audio for the viewer's launches (roadmap V01): the broadcast of
 * the flight a launch re-enacts, played in step with the mission clock — the
 * countdown, launch control's calls and the commentary, in the language the
 * broadcast was in (English wherever the page is in Thai, as no broadcast was).
 *
 * Only audio whose licence lets it be published with the app is bundled:
 * NASA's own broadcast is in the public domain. The other launches were
 * broadcast by companies that keep their rights, so they play the simulator's
 * synthesised sound — unless the user adds a recording they have themselves,
 * which is kept in this browser (IndexedDB) and never leaves it.
 */
import type { WatchMissionId } from '../ui/watch-missions';
import { workspaceOwner, registerWorkspaceFlush } from '../workspace/storage';
import { trackKey } from '../workspace/media';

export interface Soundtrack {
  /** the audio, relative to the page, or an object URL */
  url: string;
  /** seconds into the audio of T-0, liftoff */
  t0: number;
  /** who made it and under what terms, for the viewer */
  credit: string;
  source: 'bundled' | 'user';
}

/**
 * Soyuz to the space station: NASA TV's coverage of Soyuz MS-27 (NASA
 * astronaut Jonny Kim, Roscosmos cosmonauts Sergey Ryzhikov and Alexey
 * Zubritsky), Baikonur, 8 April 2025, from T-60 s to T+540 s: the Russian
 * launch-control loop under NASA's English commentary. NASA video
 * iss073m260980444 (images.nasa.gov), public domain as a work of the US
 * government. T-0 is 3731 s into that video, read from the Roscosmos
 * countdown clock on the picture (T-00:07:11 at 3300 s, T-00:01:21 at
 * 3650 s; ±1 s) and matched by the engines' roar rising after it; the clip
 * starts 60 s before.
 */
export const BUNDLED_SOUNDTRACKS: Partial<Record<WatchMissionId, Omit<Soundtrack, 'source'> & { flight: string }>> = {
  soyuzIss: { url: 'audio/soyuz-ms-27-nasa.mp3', t0: 60, flight: 'Soyuz MS-27', credit: 'NASA TV · Soyuz MS-27, 8 April 2025 · public domain' },
};

/** How far the audio may drift from the mission clock before it is re-cued, s; less is eased out. */
export const MAX_DRIFT = 1.5;
/** Most the playback rate is bent to ease out a drift: ±6 %, too little to hear as a change of pitch. */
export const MAX_RATE_BEND = 0.06;

export type SoundtrackAction = { kind: 'pause' } | { kind: 'play'; seek: number | null; rate: number };

/**
 * What the audio element should do this frame: play in step with the mission
 * clock in real time (re-cued when it drifts), pause otherwise — warped time
 * has no broadcast to match, and neither has the part of the flight before
 * or after the recording.
 */
export function soundtrackAction(o: {
  t: number; warp: number; playing: boolean; enabled: boolean;
  t0: number; duration: number; currentTime: number; paused: boolean;
}): SoundtrackAction {
  const at = o.t0 + o.t;
  const inside = Number.isFinite(o.duration) ? at >= 0 && at < o.duration - 0.05 : at >= 0;
  if (!o.enabled || !o.playing || Math.abs(o.warp - 1) > 1e-3 || !inside) return { kind: 'pause' };
  const lag = at - o.currentTime;
  if (o.paused || Math.abs(lag) > MAX_DRIFT) return { kind: 'play', seek: at, rate: 1 };
  // a small drift (a slow frame, a clock that does not keep real time) is
  // caught up by playing a little faster or slower, not by an audible jump
  return { kind: 'play', seek: null, rate: 1 + Math.max(-MAX_RATE_BEND, Math.min(MAX_RATE_BEND, lag * 0.5)) };
}

// ─── the user's own recordings ──────────────────────────────────────────────

const DB = 'orbitlab-soundtracks';
const STORE = 'tracks';

interface StoredTrack { id: string; blob: Blob; t0: number; name: string; profileId?: string; missionId?: string }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction | undefined;
    let settled = false;
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      db.close();
      reject(error);
    };
    try {
      transaction = db.transaction(STORE, mode);
      const req = run(transaction.objectStore(STORE));
      let result: T;
      req.onsuccess = () => { result = req.result; };
      // Request success precedes commit and can still be followed by an abort.
      // Only a completed transaction may announce a saved/deleted recording.
      transaction.oncomplete = () => {
        if (settled) return;
        settled = true;
        db.close();
        resolve(result);
      };
      transaction.onerror = transaction.onabort = () => fail(transaction!.error ?? req.error ?? new Error('Recording storage transaction failed'));
    } catch (error) {
      try { transaction?.abort(); } catch { /* already inactive */ }
      fail(error);
    }
  });
}

const pendingMedia = new Set<Promise<void>>();
const visitTracks = new Map<string, StoredTrack>();
let flushRegistered = false;
function trackWrite(promise: Promise<void>): Promise<void> {
  if (!flushRegistered) {
    registerWorkspaceFlush(async () => { await Promise.all([...pendingMedia]); });
    flushRegistered = true;
  }
  pendingMedia.add(promise);
  void promise.then(() => pendingMedia.delete(promise), () => pendingMedia.delete(promise));
  return promise;
}
export async function saveUserSoundtrack(id: WatchMissionId, file: Blob, name: string, t0: number): Promise<void> {
  const owner = workspaceOwner(), key = owner ? trackKey(owner.profileId, id) : id;
  const value: StoredTrack = { id: key, blob: file, t0, name, ...(owner ? { profileId: owner.profileId, missionId: id } : {}) };
  if (owner && !owner.durable) { visitTracks.set(key, value); return; }
  await trackWrite(tx('readwrite', (s) => { owner?.assert(); return s.put(value); }).then(() => { owner?.assert(); }));
}
export async function loadUserSoundtrack(id: WatchMissionId): Promise<StoredTrack | null> {
  try {
    const owner = workspaceOwner(false), key = owner ? trackKey(owner.profileId, id) : id;
    if (owner && !owner.durable) return visitTracks.get(key) ?? null;
    const value = (await tx<StoredTrack | undefined>('readonly', (s) => s.get(key))) ?? null;
    owner?.assert();
    return value && (!owner || value.profileId === owner.profileId) ? value : null;
  } catch { return null; }
}
export async function removeUserSoundtrack(id: WatchMissionId): Promise<void> {
  const owner = workspaceOwner(), key = owner ? trackKey(owner.profileId, id) : id;
  if (owner && !owner.durable) { visitTracks.delete(key); return; }
  await trackWrite(tx('readwrite', (s) => { owner?.assert(); return s.delete(key); }).then(() => { owner?.assert(); }));
}

/** The soundtrack a viewer launch plays: the user's own recording first, else the bundled one, else none. */
export async function soundtrackFor(id: WatchMissionId, userCredit: (name: string) => string): Promise<Soundtrack | null> {
  const mine = await loadUserSoundtrack(id);
  if (mine) return { url: URL.createObjectURL(mine.blob), t0: mine.t0, credit: userCredit(mine.name), source: 'user' };
  const b = BUNDLED_SOUNDTRACKS[id];
  return b ? { url: b.url, t0: b.t0, credit: b.credit, source: 'bundled' } : null;
}

/** Plays a soundtrack in step with the flight. */
export class SoundtrackPlayer {
  /** `makeAudio` makes the element when one is first needed; a test passes a fake. */
  constructor(private readonly makeAudio: () => HTMLAudioElement = () => new Audio()) {}

  private el: HTMLAudioElement | null = null;
  /** the URL the element was given: a track's own, relative; `el.src` reads back absolute */
  private loaded: string | null = null;
  private track: Soundtrack | null = null;
  private lastSeek = -Infinity;

  get active(): Soundtrack | null { return this.track; }
  /** true while the recording is actually playing: the synthesised roar steps aside */
  get sounding(): boolean { return !!this.el && !this.el.paused; }

  /**
   * The flight's recording, or none. Only remembered here: the file is not
   * fetched until `update()` finds the sound on (D-7 keeps it out of the
   * precache so that nobody pays for it before hearing it; M-LAUNCH-088).
   */
  set(track: Soundtrack | null): void {
    if (this.track?.source === 'user' && this.track.url !== track?.url) URL.revokeObjectURL(this.track.url);
    this.track = track;
    if (!track) this.el?.pause();
  }

  update(t: number, warp: number, playing: boolean, enabled: boolean): void {
    const track = this.track;
    if (!track) return;
    if (!enabled) { if (this.el && !this.el.paused) this.el.pause(); return; }
    if (!this.el) { this.el = this.makeAudio(); this.el.preload = 'auto'; }
    const el = this.el;
    if (this.loaded !== track.url) { this.loaded = track.url; el.src = track.url; }
    const a = soundtrackAction({ t, warp, playing, enabled, t0: track.t0, duration: el.duration, currentTime: el.currentTime, paused: el.paused });
    if (a.kind === 'pause') { if (!el.paused) el.pause(); return; }
    // a seek takes a moment to land: one at a time, and not every frame
    const now = performance.now();
    if (a.seek !== null && !el.seeking && now - this.lastSeek > 1000) {
      this.lastSeek = now;
      el.currentTime = a.seek;
    }
    if (Math.abs(el.playbackRate - a.rate) > 0.005) el.playbackRate = a.rate;
    if (el.paused) void el.play().catch(() => { /* waits for a gesture */ });
  }
}

/**
 * `astro-wl: the data record` (plan S20-WL, Task 1; group (a): the flight's data and its record, 19.ข). A flight
 * records the data it flew with, and the re-check says when a record's data are not the re-flight's:
 *   - a flight's `dataRecord` (and its `earth.record`) is `FLIGHT_DATA.record` in tests, the committed files' `asOf`
 *     and last days; a flight given `data` records that data's; `{ ...sim }` keeps `earth` and `dataRecord`
 *     (`LessonFlight` picks both);
 *   - on the page the shell has it from the worker's reply to `start` (src/session/protocol.ts, src/session/mirror.ts):
 *     a worker flying under another default records that one, and the shell says so;
 *   - `flightRecord` keeps the `data` it is given, and a record made without it has none (every record made before W-L);
 *   - the stored format (D-25; Task 1's review, ruling 2): a record with `data` passes the project validator
 *     (`validProgress`, src/projects/validation.ts) and keeps its `data` through the store (`saveProgress`, `loadProgress`);
 *     a record without it stays valid; any `data` but a record of exactly the four keys, each a string or null, is refused;
 *   - the re-check (`checkRecord`) of two records of one live flight whose `data` differ says so for the one whose
 *     `data` is not the re-flight's (`dataDiffers`), and not for the other, nor for a record without `data`; the
 *     re-flight is the same flight, so the rest of the check is the same.
 * It fails today: no flight records its data, and the modules do not exist yet (the stored format's keeping cases would
 * pass on today's loader and validator, which keep and ignore an unknown key; its refusals fail: today's validator
 * accepts any `data`). The deliberate breaks: `asOf` left out; `dataDiffers` always false; a validator that accepts any
 * `data`.
 */
import { describe, expect, it } from 'vitest';
import { defaultEarthData, setDefaultEarthData, TABLE_DATA, type DataRecord, type EarthData } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { Simulation } from '../src/physics/simulation';
import { SimCore } from '../src/session/core';
import { WorkerSession, type SessionWorker } from '../src/session/session';
import type { FromCore, ToCore } from '../src/session/protocol';
import { emptyProgress, flightRecord, loadProgress, PROGRESS_STORAGE_KEY, saveProgress, type KeyValueStore, type LessonRecord, type ProgressData } from '../src/lessons/progress';
import { validProgress } from '../src/projects/validation';
import { checkRecord, type RecheckJob } from '../src/lessons/recheck';
import { allLessons, BUILTIN_LESSONS } from '../src/lessons/catalog';
import { lessonConfig } from '../src/lessons/config';
import { orbitById } from '../src/data/orbits';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE } from '../src/physics/defaults';
import type { MissionConfig } from '../src/types';
import { expectedOf, flyLessonLive } from './recheck-harness';
import EOP_FILE from '../public/data/earth-orientation.json';
import SW_FILE from '../public/data/space-weather.json';

const cfg = (): MissionConfig => ({
  vehicleId: 'falcon9', satelliteId: 'starlink', siteId: 'cape', orbit: orbitById('iss'),
  launchTime: new Date(Date.UTC(2026, 8, 15, 12, 0, 0)),
  guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE }, boosterRecovery: false,
});
/** The committed files' record, as the interface defines its four fields (tests/astro-wl-earth.test.ts holds them). */
const COMMITTED: DataRecord = {
  eopAsOf: EOP_FILE.asOf, eopLastDay: '2027-10-02', activityLastMeasured: '2026-09-25', spaceWeatherAsOf: SW_FILE.asOf,
};

/** A `SimCore` behind a transport that clones like `postMessage` (tests/session.test.ts's), flying under `data`. */
class InProcessWorker implements SessionWorker {
  onmessage: ((event: MessageEvent<FromCore>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent<unknown>) => void) | null = null;
  private readonly replies: FromCore[] = [];
  private readonly continuations: Array<() => void> = [];
  private readonly core: SimCore;
  constructor(private readonly data: EarthData) {
    this.core = new SimCore({ post: (m) => this.replies.push(structuredClone(m)), later: (fn) => this.continuations.push(fn), now: () => performance.now() });
  }
  /** Run `fn` in the worker: under its own registered data, as a worker that imported its own build's would. */
  private inWorker(fn: () => void): void {
    const page = defaultEarthData();
    setDefaultEarthData(this.data);
    try { fn(); } finally { setDefaultEarthData(page); }
  }
  postMessage(message: ToCore): void { this.inWorker(() => this.core.handle(structuredClone(message))); }
  flush(): void {
    while (this.replies.length > 0 || this.continuations.length > 0) {
      while (this.replies.length > 0) this.onmessage?.({ data: this.replies.shift()! } as MessageEvent<FromCore>);
      const next = this.continuations.shift();
      if (next) this.inWorker(next);
    }
  }
  terminate(): void {}
}

describe('astro-wl: the data record', () => {
  it('a flight records the data it flew with: FLIGHT_DATA\'s in tests, the committed files\'', () => {
    expect(FLIGHT_DATA.record).toEqual(COMMITTED);
    expect(defaultEarthData()).toBe(FLIGHT_DATA);
    const sim = new Simulation(cfg(), { headless: true });
    expect(sim.dataRecord).toEqual(COMMITTED);
    expect(sim.earth.record).toEqual(COMMITTED);
    // a lesson's flight (LessonFlight) and its spread copies keep both
    const copy = { ...sim };
    expect(copy.earth).toBe(sim.earth);
    expect(copy.dataRecord).toEqual(COMMITTED);
    // a flight given other data records that data's: the table without the day's indices
    const table = new Simulation(cfg(), { headless: true, data: TABLE_DATA });
    expect(TABLE_DATA.record).toEqual({ eopAsOf: EOP_FILE.asOf, eopLastDay: '2027-10-02', activityLastMeasured: null, spaceWeatherAsOf: null });
    expect(table.dataRecord).toEqual(TABLE_DATA.record);
    expect(table.earth.record).toEqual(TABLE_DATA.record);
  });

  it('on the page the shell has it from the worker\'s reply to start', () => {
    // the worker flies the same table and indices under a record of its own, so the shell's can only come from it
    const workerData: EarthData = { ...FLIGHT_DATA, record: { ...FLIGHT_DATA.record, spaceWeatherAsOf: 'the worker\'s build' } };
    const worker = new InProcessWorker(workerData);
    const remote = new WorkerSession(cfg(), worker, 1, (m) => { throw new Error(m); });
    worker.flush();
    expect(remote.sim.dataRecord).toEqual(workerData.record);
    remote.advance(30, 1e9);
    worker.flush();
    expect(remote.sim.state.t).toBeGreaterThan(0);
    expect(remote.sim.dataRecord).toEqual(workerData.record);
  });

  it('flightRecord keeps the data it is given; a record made without it has none', () => {
    const l = BUILTIN_LESSONS.find((x) => x.id === 'orbit-first')!;
    const sim = new Simulation(lessonConfig(l.mission), { headless: true });
    const grade = { lessonId: l.id, final: true, verdict: 'open' as const, criteria: [], lockBroken: [], t: 612.5 };
    const input = { at: new Date(0), grade, answers: {}, hintsShown: 0, cfg: sim.cfg, clock: 612.25, actions: [], app: 'x+y' };
    const kept = flightRecord({ ...input, data: sim.dataRecord });
    expect(kept.data).toEqual(COMMITTED);
    // the stored format: it survives JSON as it is
    expect((JSON.parse(JSON.stringify(kept)) as LessonRecord).data).toEqual(COMMITTED);
    expect(flightRecord(input).data).toBeUndefined();
  });

  describe('the stored format', () => {
    /** A graded flight as the store keeps it (tests/progress-storage-recovery.test.ts's), with `data` when given. */
    const stored = (data?: unknown): LessonRecord => ({
      at: '2026-09-29T20:00:00Z', verdict: 'pass', criteria: [], answers: {}, hintsShown: 0, t: 612.5, clock: 612.25, app: 'x+y',
      ...(data === undefined ? {} : { data }),
    } as LessonRecord);
    const progress = (record: LessonRecord): ProgressData => ({
      ...emptyProgress(), lessons: { 'orbit-first': { attempts: 1, hintsShown: 0, passed: true, passedRecord: record, last: record } },
    });
    /** An in-memory store, as tests/progress-storage-recovery.test.ts's. */
    const memory = (): KeyValueStore => {
      const values = new Map<string, string>();
      return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => { values.set(k, v); } };
    };

    it('(i) a record with data passes validProgress and keeps its data through saveProgress and loadProgress', () => {
      for (const data of [COMMITTED, { eopAsOf: EOP_FILE.asOf, eopLastDay: '2027-10-02', activityLastMeasured: null, spaceWeatherAsOf: null }]) {
        const kept = progress(stored(structuredClone(data)));
        expect(validProgress(kept), JSON.stringify(data)).toBe(true);
        const store = memory();
        expect(saveProgress(kept, store)).toBe(true);
        expect(JSON.parse(store.getItem(PROGRESS_STORAGE_KEY)!).lessons['orbit-first'].last.data).toEqual(data);
        const loaded = loadProgress(store);
        expect(validProgress(loaded)).toBe(true);
        expect(loaded.lessons['orbit-first'].last?.data).toEqual(data);
        expect(loaded.lessons['orbit-first'].passedRecord?.data).toEqual(data);
        expect(loaded).toEqual(kept);
      }
    });

    it('(ii) a record without data stays valid (every record made before W-L)', () => {
      const old = progress(stored());
      expect('data' in old.lessons['orbit-first'].last!).toBe(false);
      expect(validProgress(old)).toBe(true);
      const store = memory();
      expect(saveProgress(old, store)).toBe(true);
      const loaded = loadProgress(store);
      expect(loaded.lessons['orbit-first'].last?.data).toBeUndefined();
      expect(validProgress(loaded)).toBe(true);
    });

    it('(iii) validProgress refuses any data but a record of exactly the four keys, each a string or null', () => {
      const keys = ['eopAsOf', 'eopLastDay', 'activityLastMeasured', 'spaceWeatherAsOf'] as const;
      const malformed: [string, unknown][] = [
        ['data: 5', 5],
        ['data: null', null],
        ...keys.map((k): [string, unknown] => {
          const { [k]: _gone, ...rest } = COMMITTED;
          void _gone;
          return [`${k} missing`, rest];
        }),
        ...keys.map((k): [string, unknown] => [`${k} a number`, { ...COMMITTED, [k]: 5 }]),
        ['an extra key', { ...COMMITTED, other: 'x' }],
      ];
      const accepted = malformed.filter(([, data]) => validProgress(progress(stored(data)))).map(([what]) => what);
      expect(accepted).toEqual([]);
      // and in the first passed record alone
      const onlyPassed = malformed.filter(([, data]) => {
        const p = progress(stored());
        p.lessons['orbit-first'].passedRecord = stored(data);
        return validProgress(p);
      }).map(([what]) => what);
      expect(onlyPassed).toEqual([]);
    });
  });

  it('the re-check says when a record\'s data are not the re-flight\'s, and only then', { timeout: 60_000 }, () => {
    const l = BUILTIN_LESSONS.find((x) => x.id === 'orbit-first')!;
    const live = flyLessonLive(l, { seed: 1, answers: (g) => ({ period: expectedOf(g, 'period'), speed: expectedOf(g, 'speed') }) });
    // the record as the page keeps it, with the flight's own data (lesson-mode.ts writes sim.dataRecord)
    const own = live.session.sim.dataRecord;
    expect(own).toEqual(COMMITTED);
    const strip = ({ data: _data, ...rest }: LessonRecord): LessonRecord => { void _data; return rest; };
    const base = strip(live.record);
    const records: Record<string, LessonRecord> = {
      same: { ...base, data: structuredClone(own) },
      otherTable: { ...base, data: { ...structuredClone(own), eopAsOf: '2026-01-05T00:00:00Z', eopLastDay: '2026-12-31' } },
      otherIndices: { ...base, data: structuredClone(TABLE_DATA.record) },
      none: base,
    };
    const job = (record: LessonRecord): RecheckJob => ({ file: 0, student: 'A', lessonId: l.id, which: ['last'], record });
    const checks = Object.fromEntries(Object.entries(records).map(([k, r]) => [k, checkRecord(job(r), allLessons(), 'test+build')]));
    expect(Object.fromEntries(Object.entries(checks).map(([k, c]) => [k, c.dataDiffers]))).toEqual({
      same: false, otherTable: true, otherIndices: true, none: false,
    });
    // the same flight, flown again: the rest of the check is the same, whatever data the record names
    const { dataDiffers: _s, ...same } = checks.same;
    void _s;
    for (const k of ['otherTable', 'otherIndices']) {
      const { dataDiffers: _d, ...rest } = checks[k];
      void _d;
      expect(rest, k).toEqual(same);
    }
    expect(checks.same.status).toBe('match');
    expect([checks.none.status, checks.none.recheckedVerdict, checks.none.criteria]).toEqual([same.status, same.recheckedVerdict, same.criteria]);
  });
});

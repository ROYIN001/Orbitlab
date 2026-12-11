/**
 * W-L, the page's main-thread flight, a second round (docs/DECISIONS.md, "Decided 2026-12-11, later", the fourth
 * row): the cases G1 to G8 of `FlightDataGate` (src/session/flight-data-gate.ts), the waiting for the flight's data
 * moved out of src/main.ts into a module without the DOM. Written at f4e26182, before the module exists.
 *
 * The page flies on the main thread when it has no physics worker (or runs with `?physics=inline`, or its worker
 * fails), and there a mission is built only once the flight's data (a lazy chunk) have loaded. The re-review
 * (docs/development/reports/W-L-report.md, "Task 3's re-review", findings 1 to 3) found a Launch or an edit made
 * while the fallback's load runs lost, a viewer launch's identity reset by the deferred build, and nothing checking
 * either. The gate holds the rules; src/main.ts gives it `ready` (`flightDataReady`, or not on the main thread),
 * `load` (`loadFlightData`), `build` (the body of `preview`) and `fly` (`startFlying`).
 *
 * Fakes only: `ready` is a flag, `load` one promise resolved by hand and given to every call (as `loadFlightData`
 * gives one), `build`, `fly` and each `after` write to one ordered log. No timers: `settle` awaits microtasks.
 *
 * The module is looked up through `import.meta.glob`, so that this file type-checks and loads before it exists;
 * until then every case fails on `MISSING`.
 */
import { describe, expect, it } from 'vitest';

interface GateAsk { launch?: boolean; after?: () => void }
interface GateDeps<C> { ready: () => boolean; load: () => Promise<void>; build: (cfg: C) => void; fly: () => void }
interface Gate<C> { ask(cfg: C, opts?: GateAsk): boolean; readonly waiting: boolean; readonly launchWaiting: boolean }
type GateClass = new <C>(deps: GateDeps<C>) => Gate<C>;

const MODULE = import.meta.glob('../src/session/flight-data-gate.ts', { eager: true }) as Record<string, Record<string, unknown>>;
/** The class the second round adds, looked up at run time: undefined at this file's base. */
const FlightDataGate = Object.values(MODULE)[0]?.FlightDataGate as GateClass | undefined;
const MISSING = 'FlightDataGate is not exported from src/session/flight-data-gate.ts (the second round adds it)';

/** Enough turns of the microtask queue for any chain of `then`s the gate makes on `load`. */
async function settle(): Promise<void> {
  for (let i = 0; i < 50; i++) await Promise.resolve();
}

/**
 * A gate over fakes. `endLoad` sets `ready` and then resolves the one load promise, as the page's load does
 * (`flightDataLoaded = true` inside the promise's own handler). With `failing`, `load` is shaped as
 * `loadFlightData` is: an import that rejects, turned into a promise that resolves either way and sets `ready`.
 */
function harness(opts: { ready?: boolean; failing?: boolean } = {}) {
  expect(typeof FlightDataGate, MISSING).toBe('function');
  const log: string[] = [];
  let ready = opts.ready ?? false;
  let loads = 0;
  let resolveImport!: () => void;
  let rejectImport!: (e: Error) => void;
  const imported = new Promise<void>((res, rej) => { resolveImport = res; rejectImport = rej; });
  const loading = opts.failing
    ? imported.then(() => { ready = true; }, () => { ready = true; })
    : imported;
  const gate = new FlightDataGate!<string>({
    ready: () => ready,
    load: () => { loads++; return loading; },
    build: (cfg) => { log.push(`build ${cfg}`); },
    fly: () => { log.push('fly'); },
  });
  return {
    gate,
    log,
    after: (name: string) => () => { log.push(`after ${name}`); },
    loads: () => loads,
    /** the load ends: the data are ready, then the promise resolves (or, `failing`, the import rejects) */
    endLoad: () => {
      if (opts.failing) rejectImport(new Error('chunk failed to load'));
      else { ready = true; resolveImport(); }
    },
  };
}

describe('W-L second round: the flight-data gate (src/session/flight-data-gate.ts)', () => {
  // G1 holds the rule for data already there: nothing waits, and the order is build, fly, after.
  it('G1, ready: built at once, true returned, no load; build, fly, after with a Launch; build, after without', () => {
    const h = harness({ ready: true });
    expect(h.gate.ask('A', { launch: true, after: h.after('A') })).toBe(true);
    expect(h.log).toEqual(['build A', 'fly', 'after A']);
    expect(h.gate.ask('B', { after: h.after('B') })).toBe(true);
    expect(h.log).toEqual(['build A', 'fly', 'after A', 'build B', 'after B']);
    expect(h.loads()).toBe(0);
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
  });

  // G2 holds the first review's finding 5 (c): a Launch pressed while the data load is kept and flown once.
  it('G2, the press is kept: a Launch asked while the data load is built, flown and followed once when it ends', async () => {
    const h = harness();
    expect(h.gate.ask('A', { launch: true, after: h.after('A') })).toBe(false);
    expect(h.log).toEqual([]);
    expect(h.gate.waiting).toBe(true);
    expect(h.gate.launchWaiting).toBe(true);
    await settle();
    expect(h.log, 'nothing is built before the load ends').toEqual([]);
    h.endLoad();
    await settle();
    expect(h.log).toEqual(['build A', 'fly', 'after A']);
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
  });

  // G3 holds the re-review's finding 1: the fallback's older mission must not be rebuilt over a later request.
  describe('G3, the latest request wins', () => {
    it('two Launches: only the second is built, once, and flown once', async () => {
      const h = harness();
      expect(h.gate.ask('OLD', { launch: true, after: h.after('OLD') })).toBe(false);
      expect(h.gate.ask('NEW', { launch: true, after: h.after('NEW') })).toBe(false);
      expect(h.gate.launchWaiting).toBe(true);
      h.endLoad();
      await settle();
      expect(h.log).toEqual(['build NEW', 'fly', 'after NEW']);
      expect(h.gate.waiting).toBe(false);
      expect(h.gate.launchWaiting).toBe(false);
    });

    it('the fallback of a mission not playing, then a Launch: only the Launch is built and flown', async () => {
      const h = harness();
      expect(h.gate.ask('OLD', { after: h.after('OLD') })).toBe(false);
      expect(h.gate.launchWaiting).toBe(false);
      expect(h.gate.ask('NEW', { launch: true, after: h.after('NEW') })).toBe(false);
      expect(h.gate.launchWaiting).toBe(true);
      h.endLoad();
      await settle();
      expect(h.log).toEqual(['build NEW', 'fly', 'after NEW']);
      expect(h.gate.waiting).toBe(false);
      expect(h.gate.launchWaiting).toBe(false);
    });

    it('three requests: only the third is built, flown and followed', async () => {
      const h = harness();
      h.gate.ask('A', { launch: true, after: h.after('A') });
      h.gate.ask('B', { after: h.after('B') });
      h.gate.ask('C', { launch: true, after: h.after('C') });
      h.endLoad();
      await settle();
      expect(h.log).toEqual(['build C', 'fly', 'after C']);
      expect(h.gate.waiting).toBe(false);
      expect(h.gate.launchWaiting).toBe(false);
    });
  });

  // G4 holds the re-review's finding 2: the viewer sets its identity in `after`, which must follow the deferred build.
  describe('G4, the viewer\'s identity is set after the build', () => {
    it('`after` has not run when `ask` returns; it runs once, after the build and the fly', async () => {
      const h = harness();
      expect(h.gate.ask('W', { launch: true, after: h.after('W') })).toBe(false);
      expect(h.log).toEqual([]);
      h.endLoad();
      await settle();
      expect(h.log).toEqual(['build W', 'fly', 'after W']);
      await settle();
      expect(h.log.filter((e) => e === 'after W')).toHaveLength(1);
    });

    it('a viewer launch superseded while it waits is never followed', async () => {
      const h = harness();
      h.gate.ask('W', { launch: true, after: h.after('W') });
      h.gate.ask('X', { launch: true });
      h.endLoad();
      await settle();
      expect(h.log).toEqual(['build X', 'fly']);
    });
  });

  // G5 holds that a reset or a loaded project while the data load displaces a waiting Launch (the latest wins).
  it('G5, a request that only shows the pad displaces a waiting Launch: it is built and nothing flies', async () => {
    const h = harness();
    expect(h.gate.ask('A', { launch: true, after: h.after('A') })).toBe(false);
    expect(h.gate.launchWaiting).toBe(true);
    expect(h.gate.ask('B')).toBe(false);
    expect(h.gate.waiting).toBe(true);
    expect(h.gate.launchWaiting).toBe(false);
    h.endLoad();
    await settle();
    expect(h.log).toEqual(['build B']);
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
  });

  // G6 holds that a request served at once (data ready) supersedes one still waiting for its turn.
  it('G6, a request made once the data are ready, before the waiting one is served, is built at once and wins', async () => {
    const h = harness();
    h.gate.ask('A', { launch: true, after: h.after('A') });
    h.endLoad();
    // the same tick: the load has ended and `ready` is true, the waiting request's turn has not come
    expect(h.gate.ask('B', { after: h.after('B') })).toBe(true);
    expect(h.log).toEqual(['build B', 'after B']);
    // the waiting Launch is displaced: nothing waits, or the page would hold every later edit
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
    await settle();
    expect(h.log).toEqual(['build B', 'after B']);
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
  });

  // G7 holds that a load that fails still ends (the page then flies the table's data) and that a joined load builds once.
  describe('G7, a load that fails still serves the request, and a joined load builds once', () => {
    it('the data\'s chunk fails to load: the waiting Launch is built, flown and followed as in G2', async () => {
      const h = harness({ failing: true });
      expect(h.gate.ask('A', { launch: true, after: h.after('A') })).toBe(false);
      h.endLoad();
      await settle();
      expect(h.log).toEqual(['build A', 'fly', 'after A']);
      expect(h.gate.waiting).toBe(false);
    });

    it('the same mission asked for twice during one load: one build, one fly, the latest request followed', async () => {
      const h = harness();
      const cfg = 'A';
      expect(h.gate.ask(cfg, { launch: true, after: h.after('A first') })).toBe(false);
      expect(h.gate.ask(cfg, { launch: true, after: h.after('A second') })).toBe(false);
      h.endLoad();
      await settle();
      expect(h.log).toEqual(['build A', 'fly', 'after A second']);
    });
  });

  // G8 holds that the gate keeps nothing across served requests: a later request is served alone.
  it('G8, nothing is kept across served requests: after G2, a ready Launch builds, flies and follows only itself', async () => {
    const h = harness();
    h.gate.ask('A', { launch: true, after: h.after('A') });
    h.endLoad();
    await settle();
    expect(h.log).toEqual(['build A', 'fly', 'after A']);
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
    expect(h.gate.ask('C', { launch: true, after: h.after('C') })).toBe(true);
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
    await settle();
    expect(h.log).toEqual(['build A', 'fly', 'after A', 'build C', 'fly', 'after C']);
    expect(h.gate.waiting).toBe(false);
    expect(h.gate.launchWaiting).toBe(false);
  });
});

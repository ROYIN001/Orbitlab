/**
 * AF-7 (M-LEARNING-077, M-ORBIT-070): one failed load of a lazy chunk does
 * not leave a control dead. The bundled solar history is loaded again after a
 * failed load; and a re-entry case whose space weather cannot be read ends as
 * failed, with a reason, and offers its button again, rather than staying
 * "running" for the life of the page.
 *
 * A browser may keep a module's failed fetch for the life of the page, per
 * address (Chromium 153 does; 158 fetches it again), so after a failure a
 * lazy chunk is asked for at a fresh address, the one its error names with
 * `?retry=N` (src/lazy-chunk.ts). That import itself is the browser's: the
 * journey af7-chunk-retry checks it; here, the address and the fallback.
 */
import { describe, expect, it, vi } from 'vitest';
import { freshAddress, lazyChunk } from '../src/lazy-chunk';

describe('a lazy chunk after a failed load (the fix after AF-7)', () => {
  const at = 'http://127.0.0.1:4173/Orbitlab/assets/solar-daily-Bvt8ZPKr.js';

  it('asks again at the address the failure names, made new each time', () => {
    const first = freshAddress(new TypeError(`Failed to fetch dynamically imported module: ${at}`));
    expect(first).toMatch(new RegExp(`^${at.replace(/[.?]/g, '\\$&')}\\?retry=\\d+$`));
    // a failed retry names its own address: the query is dropped, the count goes on
    const second = freshAddress(new TypeError(`Failed to fetch dynamically imported module: ${first}`));
    expect(second?.startsWith(`${at}?retry=`)).toBe(true);
    expect(second).not.toBe(first);
    // Firefox words it otherwise and names it too
    expect(freshAddress(new TypeError(`error loading dynamically imported module: ${at}`))?.startsWith(`${at}?retry=`)).toBe(true);
  });

  it('no address where the failure names none (Safari), or nothing was thrown', () => {
    expect(freshAddress(new TypeError('Importing a module script failed.'))).toBeNull();
    expect(freshAddress(undefined)).toBeNull();
    expect(freshAddress(null)).toBeNull();
    expect(freshAddress(new Error('see https://example.org/data.json'))).toBeNull();
  });

  it('without an address, the same import is made again; once in, it is kept', async () => {
    let calls = 0;
    const load = lazyChunk(() => (++calls === 1 ? Promise.reject(new TypeError('Importing a module script failed.')) : Promise.resolve({ ok: calls })));
    await expect(load()).rejects.toThrow('Importing a module script failed.');
    await expect(load()).resolves.toEqual({ ok: 2 });
    await expect(load()).resolves.toEqual({ ok: 2 });
    expect(calls).toBe(2);
  });

  it('calls made while a load is under way share it, and a failure is not kept', async () => {
    let calls = 0;
    const load = lazyChunk(() => { calls += 1; return Promise.reject(new Error('offline')); });
    const both = [load(), load()];
    await Promise.allSettled(both);
    expect(calls).toBe(1);
    await expect(load()).rejects.toThrow('offline');
    expect(calls).toBe(2);
  });
});

describe('the bundled solar history after a failed load (AF-7, M-ORBIT-070)', () => {
  it('a second call loads it again instead of handing back the same refusal', async () => {
    vi.resetModules();
    let loads = 0;
    vi.doMock('../src/data/solar-daily.json', () => {
      loads += 1;
      if (loads === 1) throw new Error('Failed to fetch dynamically imported module');
      return { default: { from: '2020-01-01', to: '2020-01-02', f107: [70, 71], ap: [4, 5] } };
    });
    const { loadSolarDaily } = await import('../src/orbit/solar-activity');
    await expect(loadSolarDaily()).rejects.toThrow();
    await expect(loadSolarDaily()).resolves.toMatchObject({ from: '2020-01-01', f107: [70, 71] });
    // and once in, it is kept
    await loadSolarDaily();
    expect(loads).toBe(2);
    vi.doUnmock('../src/data/solar-daily.json');
    vi.resetModules();
  });
});

describe('the re-entry cases when the space weather cannot be had (AF-7, M-ORBIT-070)', () => {
  const skyWhoseSunFails = async () => {
    const { RealSky } = await import('../src/ui/orbit/sky-panel');
    const sky = new RealSky({ level: () => 'explore', provider: () => ({ mode: 'offline' }) as never, refresh: () => {}, refreshFacts: () => {}, toPlayground: () => {} });
    (sky as unknown as { sun: () => Promise<never> }).sun = () => Promise.reject(new Error('Failed to fetch dynamically imported module'));
    return sky;
  };

  it('NAPA-2: the slot fails with the reason, and the run does not reject', async () => {
    const sky = await skyWhoseSunFails();
    await expect(sky.runNapaCase()).resolves.toBeUndefined();
    expect(sky.results.napaCase.state).toBe('failed');
    expect(sky.results.napaCase.reason).toMatch(/Failed to fetch/);
  });

  it('the Long March 5B stages: the same', async () => {
    const sky = await skyWhoseSunFails();
    await expect((sky as unknown as { runCaseStudy: () => Promise<void> }).runCaseStudy()).resolves.toBeUndefined();
    expect(sky.results.caseStudy.state).toBe('failed');
    expect(sky.results.caseStudy.reason).toMatch(/Failed to fetch/);
  });
});

/**
 * The fix after group (a) moved the flight's data onto a static import of the
 * history: with two importers the bundler emits src/data/solar-daily.json as a
 * shared chunk whose exports carry names of its own (`export{t as n,s as t}`:
 * `n` a namespace object it builds, with `default` and the history's own
 * fields, `t` the history itself), with no `default`. The retry at a fresh
 * address read `.default`, found none and kept `undefined` (NAPA-2's second
 * run: "Cannot read properties of undefined (reading 'from')"). solarDailyIn
 * reads the history out of whatever namespace a chunk hands over.
 */
describe('the solar history out of a built chunk, whatever its exports are named (AF-7, group (a))', () => {
  const H = { from: '2020-01-01', to: '2020-01-02', f107: [70, 71], ap: [4, 5] };
  const HS = { ...H, f107: [...H.f107], ap: [...H.ap], source: 'NOAA SWPC / GFZ Potsdam' };
  // a namespace as the bundler builds it: no prototype, frozen, the module's exports its own enumerable keys
  const ns = (exports: Record<string, unknown>) => Object.freeze(Object.assign(Object.create(null) as object, exports));
  // the shared chunk's `n`: `default` the history, and the history's own fields beside it
  const built = (h: typeof H & { source?: string }) => ns({ ...h, default: h });
  const solarDailyIn = async () => (await import('../src/orbit/solar-activity')).solarDailyIn;

  for (const [name, h] of [['the history', H], ['the history with its source', HS]] as const) {
    it(`${name}: found as the chunk's default, or beside a namespace the bundler built, under any names, as that very object`, async () => {
      const pick = await solarDailyIn();
      const N = built(h);
      expect(pick(ns({ default: h }))).toBe(h);   // one lazy importer: `export{e as default}`
      expect(pick(ns({ n: N, t: h }))).toBe(h);   // the measured shared chunk: `export{t as n,s as t}`
      expect(pick(ns({ n: N, t: h }))).not.toBe(N);
      expect(pick(ns({ x: h, y: N }))).toBe(h);   // other names, the other order
      expect(pick(ns({ q: N }))).toBe(h);         // the built namespace alone: its default, not itself
      expect(pick(ns({ q: N }))).not.toBe(N);
      expect(pick(ns({ z: h }))).toBe(h);         // the history alone under a name
    });
  }

  it('a namespace with no history in it is refused with a TypeError naming the solar history, never undefined', async () => {
    const pick = await solarDailyIn();
    const none: unknown[] = [
      ns({}),
      ns({ default: undefined }),
      ns({ a: 1, b: 'x', c: null }),
      ns({ a: { from: '2020-01-01' } }),                     // some of the fields only
      ns({ a: { from: 1, to: 2, f107: [], ap: [] } }),       // the fields, of the wrong kind
      null,
      undefined,
      42,
      'solar-daily',
    ];
    for (const [i, m] of none.entries()) {
      let returned = false;
      let error: unknown;
      try { pick(m); returned = true; } catch (e) { error = e; }
      expect(returned, `returned for case ${i}`).toBe(false);
      expect(error).toBeInstanceOf(TypeError);
      expect((error as Error).message).toMatch(/solar/i);
    }
  });

  // The ruling on item 3: loadSolarDaily applies solarDailyIn to what either path hands over, the first
  // load's module namespace too, so it never resolves to anything but a history.
  it('loadSolarDaily: a first load whose module holds no history rejects, naming it; a later one resolves to it and keeps it', async () => {
    vi.resetModules();
    let loads = 0;
    // one module object, as a module is cached once in: its `default` is no history, then H
    const module: { default: unknown } = { default: undefined };
    vi.doMock('../src/data/solar-daily.json', () => { loads += 1; return module; });
    const { loadSolarDaily } = await import('../src/orbit/solar-activity');
    const failed = await loadSolarDaily().then(() => 'resolved', (e: unknown) => e);
    expect(failed).toBeInstanceOf(TypeError);
    expect((failed as Error).message).toMatch(/solar/i);
    module.default = H;
    await expect(loadSolarDaily()).resolves.toBe(H);
    // and once in, it is kept
    module.default = undefined;
    await expect(loadSolarDaily()).resolves.toBe(H);
    expect(loads).toBe(1);
    vi.doUnmock('../src/data/solar-daily.json');
    vi.resetModules();
  });

  /*
   * The retry with this pick. lazyChunk applies `pick` only on its fresh-address
   * path (`import(again).then(pick)`), and that import is the browser's: a unit
   * test cannot take it. What a unit test reaches is the same pick composed into
   * `load`, which shows lazyChunk's contract with solarDailyIn as the step that
   * fails: a pick that throws is a failed load, nothing is kept, the next call
   * asks again; what is kept is what pick handed back. That loadSolarDaily passes
   * solarDailyIn as its retry's pick, and that the fresh address hands over the
   * shared chunk, is the journey af7-chunk-retry's (NAPA-2's second run).
   */
  it('through lazyChunk: a pick that throws is a failed load, nothing is kept, the next call asks again', async () => {
    const pick = await solarDailyIn();
    const chunks = [ns({ n: ns({ from: 'x' }), t: 7 }), ns({ n: built(H), t: H })];
    let calls = 0;
    let thrown: unknown;
    const picking = (m: unknown) => { try { return pick(m); } catch (e) { thrown = e; throw e; } };
    const load = lazyChunk(() => Promise.resolve(chunks[calls++]).then(picking));
    const failed = await load().then(() => 'resolved', (e: unknown) => e);
    expect(failed).toBeInstanceOf(TypeError);
    expect((failed as Error).message).toMatch(/solar/i);
    expect(failed).toBe(thrown);                 // the call rejects with pick's own error
    expect(calls).toBe(1);
    await expect(load()).resolves.toBe(H);       // asked again, and this time the history is there
    expect(calls).toBe(2);
  });

  it('through lazyChunk: the value kept is the one pick handed back, and only once it has', async () => {
    const pick = await solarDailyIn();
    const chunk = ns({ n: built(HS), t: HS });
    let calls = 0;
    let picked = 0;
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const load = lazyChunk(() => { calls += 1; return gate.then(() => chunk).then((m) => { picked += 1; return pick(m); }); });
    const first = load();
    const second = load();                       // under way: shares the load, nothing kept yet to hand back
    expect(picked).toBe(0);
    release();
    await expect(first).resolves.toBe(HS);       // the history, not the namespace it came in
    await expect(second).resolves.toBe(HS);
    await expect(load()).resolves.toBe(HS);      // kept: no further load, no further pick
    expect([calls, picked]).toEqual([1, 1]);
  });
});

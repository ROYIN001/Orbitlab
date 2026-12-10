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

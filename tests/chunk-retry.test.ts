/**
 * AF-7 (M-LEARNING-077, M-ORBIT-070): one failed load of a lazy chunk does
 * not leave a control dead. The bundled solar history is loaded again after a
 * failed load (Chromium fetches a failed dynamic import again: the report
 * gives the experiment); and a re-entry case whose space weather cannot be
 * read ends as failed, with a reason, and offers its button again, rather
 * than staying "running" for the life of the page.
 */
import { describe, expect, it, vi } from 'vitest';

describe('the bundled solar history after a failed load (AF-7, M-ORBIT-070)', () => {
  it('a second call loads it again instead of handing back the same refusal', async () => {
    vi.resetModules();
    let loads = 0;
    vi.doMock('../src/data/solar-daily.json', () => {
      loads += 1;
      if (loads === 1) throw new Error('Failed to fetch dynamically imported module');
      return { default: { from: '2020-01-01', to: '2020-01-02', f107: [70, 71], ap: [4, 5] } };
    });
    const { loadSolarDaily } = await import('../src/physics/propagator/activity');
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

import { describe, expect, it, vi } from 'vitest';
import { vehicleById } from '../src/data/vehicles';
import { orbitById } from '../src/data/orbits';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { defaultMonteCarlo } from '../src/physics/monte-carlo';
import { MonteCarloJob, type MonteCarloReply, type MonteCarloWorker } from '../src/physics/monte-carlo-job';
import type { MissionConfig } from '../src/types';

const mission = (): MissionConfig => ({
  vehicleId: 'falcon9', satelliteId: 'cubesats', siteId: 'cape', orbit: orbitById('leo'),
  launchTime: new Date('2026-09-15T12:00:00Z'),
  guidance: guidanceForVehicle(vehicleById('falcon9'), DEFAULT_GUIDANCE, 'sixDof'), guidanceResolved: true,
  failure: { ...DEFAULT_FAILURE }, boosterRecovery: false,
  dynamics: { model: 'sixDof', wind: 'crosswind', seed: 20260919 },
});

function worker(): MonteCarloWorker {
  return { onmessage: null, onerror: null, postMessage: vi.fn(), terminate: vi.fn() };
}
function complete(w: MonteCarloWorker, index = 0): void {
  w.onmessage?.({ data: { type: 'error', index, law: 'standard', message: 'named flight error' } } as MessageEvent<MonteCarloReply>);
}
function released(w: MonteCarloWorker): void {
  expect(w.terminate).toHaveBeenCalledOnce();
  expect(w.onmessage).toBeNull();
  expect(w.onerror).toBeNull();
}

describe('Monte Carlo worker failures release the pool (audit 2026-09-29)', () => {
  it('terminates already-created workers when constructing the next worker throws', () => {
    const first = worker();
    const createWorker = vi.fn().mockReturnValueOnce(first).mockImplementationOnce(() => { throw new Error('factory blocked'); });
    expect(() => new MonteCarloJob(mission(), { ...defaultMonteCarlo(), runs: 4 }, { workers: 2, createWorker })).toThrow('factory blocked');
    released(first);
  });

  it('terminates the partially constructed pool when the initial dispatch throws', () => {
    const first = worker(), second = worker();
    second.postMessage = vi.fn(() => { throw new Error('dispatch blocked'); });
    const createWorker = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    expect(() => new MonteCarloJob(mission(), { ...defaultMonteCarlo(), runs: 4 }, { workers: 2, createWorker })).toThrow('dispatch blocked');
    released(first);
    released(second);
  });

  it('loses the run and retires the worker when dispatching its next run throws, and flies on with the rest', () => {
    const first = worker(), second = worker();
    first.postMessage = vi.fn().mockImplementationOnce(() => {}).mockImplementationOnce(() => { throw new Error('later dispatch blocked'); });
    const createWorker = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    const job = new MonteCarloJob(mission(), { ...defaultMonteCarlo(), runs: 4 }, { workers: 2, createWorker });
    complete(first);
    expect(job.state).toBe('running');
    expect(job.runs).toEqual([
      expect.objectContaining({ index: 0, outcome: 'lost', reason: 'error: named flight error' }),
      expect.objectContaining({ index: 2, outcome: 'lost', reason: 'error: later dispatch blocked' }),
    ]);
    released(first);
    complete(second, 1);
    complete(second, 3);
    expect(job.state).toBe('done');
    expect(job.runs).toHaveLength(4);
    expect(job.finishedAt).toBeDefined();
    released(second);
  });

  it('ends the set as failed, completed results kept, when the last worker crashes and cannot be replaced', () => {
    const first = worker();
    const createWorker = vi.fn().mockReturnValueOnce(first).mockImplementationOnce(() => { throw new Error('replacement blocked'); });
    const job = new MonteCarloJob(mission(), { ...defaultMonteCarlo(), runs: 4 }, { workers: 1, createWorker });
    complete(first);
    first.onerror?.({ message: 'worker crashed', preventDefault() {} } as ErrorEvent);
    expect(job.state).toBe('failed');
    expect(job.error).toBe('replacement blocked');
    expect(job.runs).toEqual([
      expect.objectContaining({ index: 0, reason: 'error: named flight error' }),
      expect.objectContaining({ index: 1, outcome: 'lost', reason: 'error: worker crashed' }),
    ]);
    expect(job.progress()).toEqual({ done: 2, total: 4, etaS: null });
    released(first);
  });

  it('ignores callbacks already queued when the user stops the job', () => {
    const first = worker();
    const job = new MonteCarloJob(mission(), { ...defaultMonteCarlo(), runs: 4 }, { workers: 1, createWorker: () => first });
    const staleCallback = first.onmessage!;
    job.stop();
    staleCallback({ data: { type: 'error', index: 0, law: 'standard', message: 'late result' } } as MessageEvent<MonteCarloReply>);
    job.stop();
    expect(job.runs).toEqual([]);
    expect(job.state).toBe('stopped');
    released(first);
  });
});

describe('Monte Carlo: workers that die before answering end the set (AF-8, M-PHYSICS-086)', () => {
  /** A pool whose every worker dies before it has sent anything (its chunk cannot load): how many are made, and how the set ends. */
  function allDying(runs: number, workers: number) {
    const made: MonteCarloWorker[] = [];
    const createWorker = vi.fn(() => { const w = worker(); made.push(w); return w; });
    const job = new MonteCarloJob(mission(), { ...defaultMonteCarlo(), runs }, { workers, createWorker });
    // each live worker in turn fails, as a worker whose script cannot be fetched does
    for (let guard = 0; job.state === 'running' && guard < 1000; guard++) {
      const live = made.find((w) => w.onerror);
      if (!live) break;
      live.onerror!({ message: 'Failed to fetch a worker script', preventDefault() {} } as ErrorEvent);
    }
    return { job, made };
  }

  it('fails the set, with the reason, after three in a row, instead of making a worker for every run', () => {
    const { job, made } = allDying(50, 1);
    expect(job.state).toBe('failed');
    expect(job.error).toMatch(/Failed to fetch a worker script/);
    expect(made.length).toBeLessThanOrEqual(3);
    for (const w of made) released(w);
  });

  it('a pool of several stops as soon: no more workers made than the pool and two more', () => {
    const { job, made } = allDying(50, 4);
    expect(job.state).toBe('failed');
    expect(job.error).toBeDefined();
    expect(made.length).toBeLessThanOrEqual(4 + 2);
    for (const w of made) released(w);
  });

  it('a set so small that the third silent death is its last run still ends failed, not done (review)', () => {
    // three runs, one law (compareLaws off by default): the third silent death is the set's last run
    const { job } = allDying(3, 1);
    expect(job.total).toBe(3);
    expect(job.runs).toHaveLength(3);
    expect(job.runs.every((r) => r.outcome === 'lost')).toBe(true);
    expect(job.state).toBe('failed');
    expect(job.error).toMatch(/stopped before answering/);
  });

  it('a worker that has answered resets the count: deaths between answers fly on', () => {
    const made: MonteCarloWorker[] = [];
    const createWorker = vi.fn(() => { const w = worker(); made.push(w); return w; });
    const job = new MonteCarloJob(mission(), { ...defaultMonteCarlo(), runs: 12 }, { workers: 1, createWorker });
    // die, die, answer, die, die, answer ... never three silent deaths in a row
    for (let k = 0; job.state === 'running' && k < 100; k++) {
      const live = made.find((w) => w.onerror)!;
      if (k % 3 === 2) complete(live, job.runs.length);
      else live.onerror!({ message: 'worker crashed', preventDefault() {} } as ErrorEvent);
    }
    expect(job.state).toBe('done');
    expect(job.error).toBeUndefined();
  });
});

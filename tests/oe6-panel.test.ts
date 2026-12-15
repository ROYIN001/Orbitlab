import { afterEach, describe, expect, it, vi } from 'vitest';
import { compareRelative, type RelativeRequest } from '../src/orbit/oe-relative';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { distance } from '../src/ui/orbit/oe6/plot';
import { labels } from '../src/ui/orbit/oe6/text';
import { relativeTitle } from '../src/ui/orbit/oe6/title';
import layout from '../src/ui/orbit/oe6/layout.html?raw';

const request: RelativeRequest = {
  kind: 'relative', perigee: 400, e: .1, anomaly: 0, turns: .25, initial: [10,0,0,0,0,0],
};

class WorkerStub extends EventTarget {
  static active: WorkerStub;
  constructor() { super(); WorkerStub.active = this; }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: unknown }) => void;
}

describe('OE-6 panel', () => {
  it('covers every label and heading in each of the three languages', () => {
    expect(Object.keys(relativeTitle).sort()).toEqual(['en','ru','th']);
    for (const [,key] of layout.matchAll(/data-k="([^"]+)"/g)) expect(labels).toHaveProperty(key);
    for (const v of [...Object.values(labels),Object.values(relativeTitle)]) {
      expect(v).toHaveLength(3);
      expect(v.every(s => s.trim().length > 0)).toBe(true);
    }
  });

  it('keeps millimetre, metre and kilometre scales distinct', () => {
    const print = (x: number) => distance(x, n => String(n));
    expect([0,.00099999,.001,.012,1,10000].map(print)).toEqual(['0 m','< 1 mm','1 mm','12 mm','1 m','10 km']);
  });

  afterEach(() => { vi.unstubAllGlobals(); });
  function start() {
    vi.stubGlobal('Worker', WorkerStub);
    const ctrl = new AbortController();
    const promise = runOrbitTool(request, ctrl.signal);
    return { ctrl, promise, worker: WorkerStub.active };
  }
  it('delivers both predictions and stops the worker exactly once', async () => {
    const r = compareRelative(request);
    const { ctrl, worker, promise } = start();
    expect(worker.postMessage).toHaveBeenCalledWith(request);
    worker.onmessage({ data: r });
    await expect(promise).resolves.toBe(r);
    ctrl.abort();
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(worker.onmessage).toBeNull();
  });
  it('runs and cancels on browsers without throwIfAborted or reason', async () => {
    const controller = new AbortController();
    const signal = controller.signal;
    Object.defineProperties(signal, { throwIfAborted: { value: undefined }, reason: { value: undefined } });
    vi.stubGlobal('Worker', WorkerStub);
    const pending = runOrbitTool(request, signal);
    const worker = WorkerStub.active;
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminate).toHaveBeenCalledOnce();
    await expect(runOrbitTool(request, signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(WorkerStub.active).toBe(worker);
  });
  it('ignores a queued answer after dismissal', async () => {
    const { ctrl, worker, promise } = start();
    const queued = worker.onmessage;
    ctrl.abort();
    queued({ data: compareRelative(request) });
    await expect(promise).rejects.toBe(ctrl.signal.reason);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it('rejects broken, mismatched and incomplete replies and releases the worker', async () => {
    const wrong = compareRelative({ ...request, e: 0 });
    for (const data of [wrong, null, { progress: 1 }, { status: 'ok', rows: [] }, { status: 'unknown' }]) {
      const { worker, promise } = start();
      worker.onmessage({ data });
      await expect(promise).rejects.toThrow('Orbit worker failed');
      expect(worker.terminate).toHaveBeenCalledOnce();
    }
  });
});

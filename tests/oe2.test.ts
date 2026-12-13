import { afterEach, describe, expect, it, vi } from 'vitest';
import { framesAt } from '../src/astro/base/frames';
import { fromGcrf, stateViews } from '../src/astro/tools/views';
import { frameViews, type ViewRequest } from '../src/orbit/oe-tools';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { text } from '../src/ui/orbit/oe2/text';
import fixture from './fixtures/astro/tools/views/orekit-views.json';

const row = fixture.states[123];
const [x, y, z, vx, vy, vz] = row.gcrf;
const gcrf = { r: { x, y, z }, v: { x: vx, y: vy, z: vz } };
const input: ViewRequest = {
  kind: 'frames', jd: row.utc.a + row.utc.b,
  teme: fromGcrf('teme', gcrf, framesAt(row.utc, row)),
  eop: { dut1: row.dut1, xp: row.xp, yp: row.yp, quality: 'data' },
};

describe('OE-2 • one Sky reading', () => {
  it('displays the same satellite in all four frames at the specified precision', () => {
    const { state, clocks } = frameViews(input);
    // The display follows E-0 (IAU 2000B), including where Orekit's
    // different frame model rounds to a different final digit.
    const reference = stateViews(gcrf, framesAt(row.utc, row));
    for (const key of ['gcrf', 'eme2000', 'teme', 'itrf'] as const) {
      const source = key === 'teme' ? input.teme : reference[key];
      const expected = [...Object.values(source.r), ...Object.values(source.v)];
      const { r, v } = state[key];
      const display = (n: number, i: number) => (n / 1000).toFixed(i < 3 ? 4 : 6);
      expect([r.x, r.y, r.z, v.x, v.y, v.z].map(display)).toEqual(expected.map(display));
    }
    // Hold the original independent Orekit bounds from astro-tools-views, too.
    const { r, v } = state.itrf;
    const [a, b, c, u, w, z] = row.itrf;
    expect(Math.hypot(r.x - a, r.y - b, r.z - c)).toBeLessThanOrEqual(9.7e-9 * Math.hypot(a, b, c));
    expect(Math.hypot(v.x - u, v.y - w, v.z - z)).toBeLessThanOrEqual(1.5e-3);
    const { lat, lon, h } = state.geodetic;
    expect([lat, lon].map(a => (a * 180 / Math.PI).toFixed(4))).toEqual(['-0.1443', '-158.2012']);
    expect((h / 1000).toFixed(3)).toBe('35797.919');
    expect(clocks).toEqual(['12:00:00.000000', '11:59:59.990728', '12:00:37.000000', '12:01:09.184000']
      .map(time => '2024-03-20T' + time));
  });

  it('shows the preceding day for UT1 at UTC midnight, and zero offset when there is no table', () => {
    const atMidnight = { ...input, jd: row.utc.a };
    expect(frameViews(atMidnight).clocks[1]).toBe('2024-03-19T23:59:59.990728');
    const missing = frameViews({ ...atMidnight, eop: { quality: 'none', dut1: 0, xp: 0, yp: 0 } });
    expect(missing.clocks[0]).toBe(missing.clocks[1]);
    expect(missing.offsets).toEqual([0, 0, 37, 69.184]);
  });

  it('ships matching keys in the opt-in dictionaries', () => {
    for (const dict of Object.values(text)) {
      expect(Object.keys(dict).sort()).toEqual(Object.keys(text.en).sort());
      expect(Object.values(dict).flat().every(s => s.trim().length > 0)).toBe(true);
    }
  });
});

class FakeWorker extends EventTarget {
  static instance: FakeWorker;
  constructor() { super(); FakeWorker.instance = this; }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: unknown }) => void;
  onerror!: (event: { preventDefault(): void }) => void;
}

describe('Orbit tools worker life cycle', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  function start() {
    vi.stubGlobal('Worker', FakeWorker);
    const ctrl = new AbortController();
    return { ctrl, promise: runOrbitTool(input, ctrl.signal), worker: FakeWorker.instance };
  }
  it('forwards the frozen state, then terminates and removes handlers', async () => {
    const { promise, worker, ctrl } = start();
    const result = frameViews(input);
    expect(worker.postMessage).toHaveBeenCalledWith(input);
    worker.onmessage({ data: result });
    await expect(promise).resolves.toBe(result);
    ctrl.abort();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(worker.onmessage).toBeNull();
  });
  it('stops work on cancellation and ignores a queued answer', async () => {
    const { promise, worker, ctrl } = start();
    const late = worker.onmessage;
    ctrl.abort();
    late({ data: frameViews(input) });
    await expect(promise).rejects.toBe(ctrl.signal.reason);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it('does not construct a worker after cancellation', async () => {
    const create = vi.fn();
    vi.stubGlobal('Worker', create);
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(runOrbitTool(input, ctrl.signal)).rejects.toBe(ctrl.signal.reason);
    expect(create).not.toHaveBeenCalled();
  });
  it.each(['invalid', 'nan', 'sparse', 'bad-date', 'messageerror', 'error', 'timeout'])('rejects %s and frees the worker', async problem => {
    vi.useFakeTimers();
    const { promise, worker } = start();
    if (problem === 'sparse') worker.onmessage({ data: { ...frameViews(input), offsets: new Array(4) } });
    if (problem === 'bad-date') worker.onmessage({ data: { ...frameViews(input), clocks: Array(4).fill('2024-02-31T12:00:00.000000') } });
    if (problem === 'invalid') worker.onmessage({ data: {} });
    if (problem === 'nan') worker.onmessage({ data: frameViews({ ...input, jd: NaN }) });
    if (problem === 'messageerror') worker.dispatchEvent(new Event('messageerror'));
    if (problem === 'error') worker.onerror({ preventDefault() {} });
    if (problem === 'timeout') vi.advanceTimersByTime(30_000);
    await expect(promise).rejects.toThrow('Orbit worker failed');
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});

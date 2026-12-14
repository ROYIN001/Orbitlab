import { afterEach, describe, expect, it, vi } from 'vitest';
import { eopAt, jd2 } from '../src/astro/base/time';
import { frameViews } from '../src/orbit/oe-tools';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { simulate, type PropagationRequest } from '../src/orbit/oe-propagation';
import { readElementFile } from '../src/orbit/omm';
import { skyObjects, skyState } from '../src/orbit/real-sky';
import { parseTle } from '../src/orbit/tle';
import { text } from '../src/ui/orbit/oe1/text';
import json from './fixtures/gp/iss.json?raw';

const el = readElementFile(json).sets[0];
const jd = el.jdEpoch + el.jdEpochFrac + 0.125;
const table = { from: '2026-09-26', dut1: [0.08, 0.07], xp: [0.2, 0.25], yp: [0.3, 0.32] };
const input: PropagationRequest = {
  kind: 'numerical', el, jd, table, hours: 1.5, degree: 0, tolerance: 1e-13,
  sun: false, moon: false, drag: false, radiation: false, ratio: 0.01,
};
const run = (options: Partial<PropagationRequest> = {}) => simulate({ ...input, ...options }, () => {});
const point = run();

describe('OE-1 • numerical orbit comparison', () => {
  it('starts on the exact Sky reading seen by OE-2, away from the element epoch', () => {
    const [o] = skyObjects([el], 'stations');
    const teme = skyState(o, jd);
    if (teme.error) throw Error('missing state');
    const { state, clocks } = frameViews({ kind: 'frames', jd, teme, eop: eopAt(table, jd2(jd)) });
    const vector = [...Object.values(state.gcrf.r), ...Object.values(state.gcrf.v)];
    const first = point.rows[0];
    expect(first.states).toEqual([vector, vector, vector]);
    expect(first.delta).toEqual([0, 0]);
    // OE-2 reports microseconds. Date.parse would truncate, while OE-1 rounds.
    const ms = Date.parse(clocks[0].slice(0, 19) + 'Z') + Math.round(Number(clocks[0].slice(20)) / 1000);
    expect(Date.parse(first.utc + 'Z')).toBe(ms);
    expect(point.quality).toBe('data');
  });
  it('samples the entire span and compares vectors before display rounding', () => {
    expect(point.rows.length).toBe(91);
    for (const [i, row] of point.rows.entries()) {
      expect(row.t).toBe(i * 60);
      expect(Date.parse(row.utc + 'Z') - Date.parse(point.rows[0].utc + 'Z')).toBe(row.t * 1000);
      for (const j of [0, 1]) {
        const d = row.states[0].slice(0, 3).map((v, k) => v - row.states[j + 1][k]);
        expect(row.delta[j]).toBe(Math.hypot(...d));
      }
    }
    const max = (result: typeof point) => Math.max(...result.rows.map(r => r.delta[0]));
    expect(max(point)).toBeLessThan(0.001);
    expect(max(point)).toBeLessThan(max(run({ tolerance: 1e-9 })));
  });
  it.each([{ sun: true }, { moon: true }, { drag: true }, { radiation: true }, { degree: 2 }, { degree: 4 }, { degree: 20 }])(
    'changes only Cowell when toggling %j', options => {
      const row = run(options).rows.at(-1)!;
      const base = point.rows.at(-1)!;
      expect(row.states[0]).not.toEqual(base.states[0]);
      expect(row.states.slice(1)).toEqual(base.states.slice(1));
    });
  it('reports progress, uses the area ratio and flags unavailable or held orientation', () => {
    const progress: number[] = [];
    const result = simulate({ ...input, degree: 20, sun: true, moon: true, drag: true, radiation: true },
      f => { progress.push(f); });
    expect(progress.length).toBeGreaterThan(1);
    expect(progress.every((v, i) => v > (progress[i - 1] ?? 0) && v <= 1)).toBe(true);
    expect(result.rows[0].states).toEqual(point.rows[0].states);
    expect(run({ drag: true, ratio: .02 }).rows.at(-1)).not.toEqual(run({ drag: true }).rows.at(-1));
    expect(run({ table: null }).quality).toBe('none');
    expect(run({ hours: 24 }).quality).toBe('held');
  });
  it('handles a deep-space element set, preserving the catalogue state at the end', () => {
    const geo = parseTle(
      '1 24208U 96044A   06177.04061740 -.00000094  00000-0  10000-3 0  1600',
      '2 24208   3.8536  80.0121 0026640 311.0977  48.3000  1.00778054 36119',
    ).elements!;
    const start = geo.jdEpoch + geo.jdEpochFrac;
    const [o] = skyObjects([geo], 'imported');
    expect(o.sat.method).toBe('d');
    const last = run({ el: geo, jd: start, hours: 24 }).rows.at(-1)!;
    const teme = skyState(o, start + 1);
    if (teme.error) throw Error('missing state');
    const { gcrf } = frameViews({ kind: 'frames', jd: start + 1, teme, eop: eopAt(table, jd2(start + 1)) }).state;
    expect(last.states[2]).toEqual([...Object.values(gcrf.r), ...Object.values(gcrf.v)]);
  });
  it('rejects invalid configurations and failed element sets', () => {
    for (const options of [{ degree: 21 }, { hours: Infinity }, { ratio: -1 }, { tolerance: 0 }, { jd: NaN },
      { el: { ...el, ecco: 2 } }]) expect(() => run(options)).toThrow();
  });
  it('ships matching keys in all three languages', () => {
    for (const dict of Object.values(text)) {
      expect(Object.keys(dict).sort()).toEqual(Object.keys(text.en).sort());
      expect(Object.values(dict).every(s => s.trim().length > 0)).toBe(true);
    }
  });
});

class WorkerStub extends EventTarget {
  static instance: WorkerStub;
  constructor() { super(); WorkerStub.instance = this; }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: unknown }) => void;
}

describe('numerical worker', () => {
  afterEach(() => vi.unstubAllGlobals());
  function start() {
    vi.stubGlobal('Worker', WorkerStub);
    const ctrl = new AbortController(), progress = vi.fn();
    const promise = runOrbitTool(input, ctrl.signal, progress);
    return { worker: WorkerStub.instance, promise, ctrl, progress };
  }
  it('ignores queued progress after Stop', async () => {
    const { worker, promise, ctrl, progress } = start();
    const reply = worker.onmessage;
    reply({ data: { progress: 0.25 } });
    ctrl.abort();
    reply({ data: { progress: 0.5 } });
    reply({ data: point });
    await expect(promise).rejects.toBe(ctrl.signal.reason);
    expect(progress).toHaveBeenCalledExactlyOnceWith(0.25);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it('rejects incomplete or invalid results and terminates', async () => {
    for (const data of [{ progress: 1.1 }, { ...point, rows: point.rows.slice(1) },
      { ...point, rows: [{ ...point.rows[0], delta: [NaN, 0] }, ...point.rows.slice(1)] }]) {
      const { worker, promise } = start();
      worker.onmessage({ data });
      await expect(promise).rejects.toThrow('Orbit worker failed');
      expect(worker.terminate).toHaveBeenCalledOnce();
    }
  });
});

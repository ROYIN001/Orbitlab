import type { ExchangeRequest, Reply } from './oe-exchange';
import type { ViewRequest, ViewResult } from './oe-tools';
import type { History, PropagationRequest } from './oe-propagation';

export const FRAMES = ['gcrf', 'eme2000', 'teme', 'itrf'] as const;

function valid({ state, clocks, offsets }: ViewResult): boolean {
  const { lat, lon, h } = state.geodetic;
  return Array.isArray(clocks) && clocks.length === 4 && Array.isArray(offsets) && offsets.length === 4
    && [0, 1, 2, 3].every(i => {
      const s = clocks[i];
      if (!Number.isFinite(offsets[i]) || typeof s !== 'string'
          || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}$/.test(s)) return false;
      const ms = s.slice(0, 23) + 'Z';
      return new Date(ms).toISOString() === ms;
    })
    && [lat, lon, h].every(Number.isFinite) && FRAMES.every((key) => {
      const { r, v } = state[key];
      return [r.x, r.y, r.z, v.x, v.y, v.z].every(Number.isFinite);
    });
}

/** One worker per request. A failed import, invalid reply or silent worker must
 * release the job just as cancellation does. Never run on the caller's thread. */
export function runOrbitTool(input: ViewRequest, signal: AbortSignal): Promise<ViewResult>;
export function runOrbitTool(input: PropagationRequest, signal: AbortSignal, progress: (fraction: number) => void): Promise<History>;
export function runOrbitTool(input: ExchangeRequest, signal: AbortSignal): Promise<Reply>;
export function runOrbitTool(input: ViewRequest | PropagationRequest | ExchangeRequest, signal: AbortSignal,
  progress?: (fraction: number) => void): Promise<ViewResult | History | Reply> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./oe-tools.worker.ts', import.meta.url), { type: 'module' });
    const timer = setTimeout(fail, progress ? 60_000 : 30_000);
    let done = false;
    function stop() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      worker.onmessage = worker.onerror = null;
      worker.removeEventListener('messageerror', fail);
      worker.terminate();
    }
    function abort() { stop(); reject(signal.reason); }
    function fail() { stop(); reject(new Error('Orbit worker failed')); }
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = (event) => { event.preventDefault(); fail(); };
    // Chromium 153 accepts the event but lacks Worker.onmessageerror.
    worker.addEventListener('messageerror', fail);
    worker.onmessage = ({ data }) => {
      if (done) return;
      try {
        if (input.kind === 'numerical' && 'progress' in data) {
          if (!Number.isFinite(data.progress) || data.progress < 0 || data.progress > 1) return fail();
          progress?.(data.progress);
          return;
        }
        if (input.kind === 'exchange' ? !validFile(data) : input.kind === 'frames' ? !valid(data) : !validHistory(data, input.hours)) return fail();
        stop();
        resolve(data);
      } catch { fail(); }
    };
    try { worker.postMessage(input); } catch { fail(); }
  });
}

function validHistory({ rows, steps, interval, quality }: History, hours: number) {
  if (!['data', 'held', 'none'].includes(quality) || !Number.isInteger(steps) || steps < 1
      || ![60, 120, 300, 600].includes(interval) || !Array.isArray(rows)
      || rows.length !== 1 + hours * 3600 / interval) return false;
  const finite = (values: number[], n: number) =>
    Array.isArray(values) && values.length === n && [...values].every(Number.isFinite);
  for (const [i, row] of rows.entries()) {
    if (row.t !== i * interval || typeof row.utc !== 'string'
        || new Date(row.utc + 'Z').toISOString() !== row.utc + 'Z'
        || !finite(row.delta, 2) || row.delta.some(d => d < 0)
        || !Array.isArray(row.states) || row.states.length !== 3
        || ![...row.states].every(v => finite(v, 6))) return false;
  }
  return true;
}

function validFile(data: Reply) {
  if ('error' in data) return typeof data.error.code === 'string' && Number.isInteger(data.error.line);
  return [data.body, data.source, data.details, data.first, data.last].every(x => typeof x === 'string')
    && data.body.length > 0 && /^Orbitlab-[a-zA-Z0-9-]+\.(oem|opm|csv)$/.test(data.filename)
    && Number.isSafeInteger(data.total) && data.total > 0
    && (data.segments === undefined || (Number.isSafeInteger(data.segments) && data.segments > 0))
    && (!data.sample || (Array.isArray(data.sample) && data.sample.length <= 21 &&
      data.sample.every(row => Array.isArray(row) && row.every(x => typeof x === 'string'))));
}

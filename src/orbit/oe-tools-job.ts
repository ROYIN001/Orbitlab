import type { ViewRequest, ViewResult } from './oe-tools';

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
export function runOrbitTool(input: ViewRequest, signal: AbortSignal): Promise<ViewResult> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./oe-tools.worker.ts', import.meta.url), { type: 'module' });
    const timer = setTimeout(fail, 30_000);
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
      try {
        if (!valid(data)) return fail();
        stop();
        resolve(data);
      } catch { fail(); }
    };
    try { worker.postMessage(input); } catch { fail(); }
  });
}

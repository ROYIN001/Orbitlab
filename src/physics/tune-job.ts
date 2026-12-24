import type { DesignSettings } from '../config/designed-ascent';
import type { MissionConfig } from '../types';
import type { AutotuneOutcome, TuneProgress } from './autotune';

type Reply<P, R> = { type: 'progress'; progress: P } | { type: 'result'; result: R } | { type: 'error'; message: string };
export type TuneReply = Reply<TuneProgress, AutotuneOutcome>;
/** An ascent to design for the mission (src/physics/ascent-design.ts): the flights flown so far, then what it found, null for none. */
export interface DesignRequest { design: MissionConfig }
export type DesignReply = Reply<number, DesignSettings | null>;

/** Small worker contract, injectable for cancellation/race regression tests. */
interface JobWorker<Q, A> {
  onmessage: ((event: MessageEvent<A>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(request: Q): void;
  terminate(): void;
}
export type TuneWorker = JobWorker<MissionConfig, TuneReply>;
export type DesignWorker = JobWorker<DesignRequest, DesignReply>;

const createTuneWorker = (): Worker => new Worker(new URL('./tune.worker.ts', import.meta.url), { type: 'module' });

export function runTuneJob(config: MissionConfig, signal: AbortSignal, onProgress: (progress: TuneProgress) => void,
  createWorker: () => TuneWorker = createTuneWorker): Promise<AutotuneOutcome> {
  return runJob(config, signal, onProgress, createWorker);
}

export function runDesignJob(config: MissionConfig, signal: AbortSignal, onFlight: (flights: number) => void,
  createWorker: () => DesignWorker = createTuneWorker): Promise<DesignSettings | null> {
  return runJob({ design: config }, signal, onFlight, createWorker);
}

function runJob<Q, P, R>(request: Q, signal: AbortSignal, onProgress: (progress: P) => void, createWorker: () => JobWorker<Q, Reply<P, R>>): Promise<R> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Tuning cancelled', 'AbortError')); return; }
    const worker = createWorker();
    let settled = false;
    const finish = (result?: { value: R }, error?: Error): void => {
      if (settled) return;
      settled = true;
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      worker.terminate();
      signal.removeEventListener('abort', abort);
      if (error) reject(error); else resolve(result!.value);
    };
    const abort = (): void => finish(undefined, new DOMException('Tuning cancelled', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      if (settled) return;
      try {
        if (data.type === 'progress') onProgress(data.progress);
        else if (data.type === 'error') finish(undefined, new Error(data.message));
        else finish({ value: data.result });
      } catch (error) {
        // A failing progress consumer must not strand a running worker or keep
        // the UI awaiting a promise that will never report that failure.
        finish(undefined, error instanceof Error ? error : new Error(String(error)));
      }
    };
    worker.onerror = (event) => finish(undefined, new Error(event.message));
    worker.onmessageerror = () => finish(undefined, new Error('Unable to decode tuning worker response'));
    // An injected factory can abort synchronously. Adding a listener after that
    // event does not replay it, so do not post work when setup was cancelled.
    if (signal.aborted) { abort(); return; }
    try { worker.postMessage(request); } catch (error) { finish(undefined, error instanceof Error ? error : new Error(String(error))); }
  });
}

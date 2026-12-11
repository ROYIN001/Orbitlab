/**
 * One mission as the app flies it: the simulation, its recording, and the
 * clock that advances them (roadmap F02).
 *
 * Two implementations behind one interface:
 *
 * - `WorkerSession` flies the mission in a Web Worker. The app's animation
 *   frame only asks for mission time and draws what has arrived, so a slow
 *   renderer no longer takes the physics down with it: the integrator gets a
 *   thread of its own instead of the eight milliseconds a frame could spare.
 * - `InlineSession` flies it on the main thread, exactly as the app always
 *   did. It is the fallback where a module worker cannot start, and
 *   `?physics=inline` selects it for comparison.
 *
 * Both run the same `Simulation` and `FlightRecorder` code on the same
 * sequence of requests, so the flight and the recording do not depend on which
 * thread flew them (tests/session.test.ts holds the worker path's mirror to the
 * in-process recording frame for frame).
 */
import type { ToruCommand } from '../physics/sim/rendezvous';
import { attitudeTestAt, attitudeTestDuration, validateAttitudeTestSpec, type AttitudeTestRecord, type AttitudeTestSpec } from '../physics/rigid/attitude-test';
import { Simulation } from '../physics/simulation';
import { validateRigidCommand } from '../physics/rigid/runtime';
import type { RigidCommand } from '../physics/rigid/telemetry';
import { FlightRecorder, type RecordingSource } from '../replay/recorder';
import type { MissionConfig } from '../types';
import { RecordingMirror } from './mirror';
import type { FromCore, ToCore } from './protocol';
import { validControlFaultsConfig } from '../physics/rigid/fault-config';
import type { ControlFaultSpec } from '../types';

export interface FlightSession {
  readonly kind: 'inline' | 'worker';
  /**
   * The mission's simulation. For a worker session this is the main-thread
   * shell (see src/session/mirror.ts): read it, never step it.
   */
  readonly sim: Simulation;
  readonly recorder: RecordingSource;
  /** Fly `seconds` of live mission time within about `budgetMs` of wall time. */
  advance(seconds: number, budgetMs: number): void;
  /** Fly on to mission time `target` (in chunks; `fastForwarding` until done). */
  fastForward(target: number): void;
  readonly fastForwarding: boolean;
  /** Abandon a fast-forward. */
  halt(): void;
  /** Once per animation frame. */
  tick(): void;
  /** A live flight-control command; throws `RangeError` for one the runtime would refuse. */
  setRigidCommand(command: RigidCommand): void;
  /** Fire a crewed launch's escape system now (roadmap G06); nothing when there is none to fire. */
  commandAbort(): void;
  /** The TORU hand controllers during a rendezvous's approach (G07); null hands it back to Kurs. */
  commandToru(cmd: ToruCommand | null): void;
  dispose(): void;
}

/** Wall-clock budget of one fast-forward chunk on the main thread, ms. */
const INLINE_FAST_FORWARD_MS = 30;

let flightDataLoad: Promise<void> | null = null;
let flightDataLoaded = false;

/**
 * The flight's data (src/physics/flight-data.ts, plan S20-WL group (a)) for a flight on the main thread: a lazy chunk
 * the page loads only when it flies here (the worker has it by its own static import), never in its start load. A
 * load that fails resolves too, and the flight then flies the table's data and records it.
 */
export function loadFlightData(): Promise<void> {
  flightDataLoad ??= import('../physics/flight-data').then(() => { flightDataLoaded = true; }, () => { flightDataLoaded = true; });
  return flightDataLoad;
}
/** Whether `loadFlightData` has finished, so that an `InlineSession` made now flies the flight's data. */
export const flightDataReady = (): boolean => flightDataLoaded;

export class InlineSession implements FlightSession {
  readonly kind = 'inline' as const;
  readonly sim: Simulation;
  readonly recorder: FlightRecorder;
  private target: number | null = null;

  constructor(cfg: MissionConfig, recorder = new FlightRecorder()) {
    this.sim = new Simulation(cfg);
    this.recorder = recorder;
    this.recorder.start(this.sim);
  }

  advance(seconds: number, budgetMs: number): void {
    this.recorder.advance(seconds, 20000, performance.now() + budgetMs);
  }
  get fastForwarding(): boolean {
    return this.target !== null;
  }
  fastForward(target: number): void {
    this.target = target;
  }
  halt(): void {
    this.target = null;
  }
  tick(): void {
    // Counted on the live instant, not the simulation's clock: a point-mass
    // flight runs up to one step ahead of the picture (T02, src/replay/recorder.ts).
    const target = this.target, sim = this.sim, recorder = this.recorder;
    if (target === null) return;
    if (!(target > recorder.clock + 1e-3) || sim.isFailed()) { this.target = null; return; }
    const budget = performance.now() + INLINE_FAST_FORWARD_MS;
    while (recorder.clock < target - 1e-3 && performance.now() < budget && !sim.isFailed()) {
      const before = recorder.clock;
      recorder.advance(Math.min(600, target - recorder.clock), 3000, budget);
      if (recorder.clock <= before) { this.target = null; return; } // no progress: give up rather than spin
    }
    if (recorder.clock >= target - 1e-3 || sim.isFailed()) this.target = null;
  }
  setRigidCommand(command: RigidCommand): void {
    this.sim.setRigidCommand(command);
    this.recorder.captureChangedState();
  }
  commandAbort(): void {
    if (this.sim.commandAbort()) this.recorder.captureChangedState();
  }
  commandToru(cmd: ToruCommand | null): void {
    if (this.sim.commandToru(cmd)) this.recorder.captureChangedState();
  }
  dispose(): void {
    this.target = null;
  }
}

/** The worker transport, injectable so the tests can run the core in-process. */
export interface SessionWorker {
  onmessage: ((event: MessageEvent<FromCore>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(message: ToCore): void;
  terminate(): void;
}

/** Advance requests the worker may have in hand before the app stops asking. */
const MAX_OUTSTANDING = 2;

export class WorkerSession implements FlightSession {
  readonly kind = 'worker' as const;
  readonly sim: Simulation;
  readonly recorder: RecordingMirror;
  private nextId = 1;
  private readonly pendingAdvance = new Set<number>();
  private ff: { id: number; target: number } | null = null;
  private disposed = false;
  /** E04: when the last attitude test was sent, and until when it can still be running. */
  private sentTestFrom?: number;
  private sentTestUntil?: number;

  /**
   * @param onFailure the worker could not fly the mission at all (it failed
   *        before its first delta, or the transport broke); the app falls back
   *        to an `InlineSession`.
   * @param onError a request failed in flight; reported, and the flight stops
   *        where it is.
   */
  constructor(cfg: MissionConfig, private readonly worker: SessionWorker, private readonly session: number,
    private readonly onFailure: (message: string) => void, private readonly onError: (message: string) => void = () => {}) {
    this.sim = new Simulation(cfg);
    this.recorder = new RecordingMirror(this.sim);
    // The WebMCP tools command a live flight through `sim.setRigidCommand`;
    // on the shell that has to mean the flight in the worker.
    this.sim.setRigidCommand = (command) => this.setRigidCommand(command);
    // E04: and an attitude test.
    this.sim.startAttitudeTest = (spec) => this.startAttitudeTest(spec);
    // G08: and a failure injected live.
    this.sim.injectControlFault = (spec, fdir) => this.injectControlFault(spec, fdir);
    let started = false;
    worker.onmessage = ({ data }) => {
      if (this.disposed || data.session !== this.session) return;
      if (data.type === 'error') {
        if (data.ack !== undefined) this.pendingAdvance.delete(data.ack);
        this.ff = null;
        if (!started) { this.fail(data.message); return; }
        this.onError(data.message);
        return;
      }
      started = true;
      this.recorder.apply(data.delta);
      if (data.ack !== undefined) this.pendingAdvance.delete(data.ack);
      if (data.fastForwardDone) this.ff = null;
    };
    worker.onerror = (event) => { if (!this.disposed) this.fail(event.message || 'physics worker failed'); };
    worker.onmessageerror = () => { if (!this.disposed) this.fail('physics worker reply could not be decoded'); };
    this.post({ type: 'start', session, cfg });
  }

  private post(message: ToCore): void {
    try {
      this.worker.postMessage(message);
    } catch (err) {
      this.fail(err instanceof Error ? err.message : String(err));
    }
  }

  private fail(message: string): void {
    if (this.disposed) return;
    this.dispose();
    this.onFailure(message);
  }

  advance(seconds: number, budgetMs: number): void {
    if (this.disposed || this.ff || !(seconds > 0)) return;
    // The worker is still busy with the previous frames' time: drop this
    // frame's rather than queue it, exactly as a main-thread step loop that
    // ran out of its budget drops the rest (the achieved warp says so).
    if (this.pendingAdvance.size >= MAX_OUTSTANDING) return;
    const id = this.nextId++;
    this.pendingAdvance.add(id);
    this.post({ type: 'advance', session: this.session, id, seconds, maxSteps: 20000, budgetMs });
  }
  get fastForwarding(): boolean {
    return this.ff !== null;
  }
  fastForward(target: number): void {
    if (this.disposed || (this.ff && this.ff.target === target)) return;
    this.ff = { id: this.nextId++, target };
    this.post({ type: 'fastForward', session: this.session, id: this.ff.id, target });
  }
  halt(): void {
    if (!this.ff) return;
    this.ff = null;
    this.post({ type: 'halt', session: this.session });
  }
  tick(): void {
    // Deltas arrive on their own, between animation frames.
  }
  setRigidCommand(command: RigidCommand): void {
    // The shell answers what the real `Simulation.setRigidCommand` would ignore
    // or refuse, synchronously, before anything is sent.
    if (!this.sim.rigidRuntime || this.sim.isFailed()) return;
    validateRigidCommand(command);
    this.post({ type: 'command', session: this.session, command: { ...command, rates: { ...command.rates } } });
  }
  commandAbort(): void {
    // the worker's flight decides whether there is an escape to fire
    this.post({ type: 'abort', session: this.session });
  }
  commandToru(cmd: ToruCommand | null): void {
    // and whether there is an approach to take over
    this.post({ type: 'toru', session: this.session, cmd: cmd ? { translate: { ...cmd.translate }, rotate: { ...cmd.rotate } } : null });
  }
  /**
   * E04: the shell answers what the worker's `Simulation.startAttitudeTest` would refuse, from the
   * mirrored state, then sends it; the record comes back on the telemetry.
   */
  startAttitudeTest(spec: AttitudeTestSpec): AttitudeTestRecord | 'notSixDof' | 'notFlying' | 'manual' | 'running' {
    const shell = this.sim;
    validateAttitudeTestSpec(spec);
    if (!shell.rigidRuntime || !shell.rigidRuntime.recordLoop) return 'notSixDof';
    if (!['ascent', 'coast', 'burn', 'orbit'].includes(shell.state.status) || shell.state.destroyed || shell.isFailed()) return 'notFlying';
    if (shell.state.rigid?.controlMode === 'manual') return 'manual';
    const last = attitudeTestAt(shell.telemetry, shell.state.t);
    if (last && !last.done && shell.state.t < last.startS + attitudeTestDuration(last.spec) + 1) return 'running';
    // One just sent shows on the telemetry only with the worker's next sample.
    if (this.sentTestUntil !== undefined && shell.state.t < this.sentTestUntil && !(last && last.done && last.startS >= this.sentTestFrom!)) return 'running';
    this.sentTestFrom = shell.state.t;
    this.sentTestUntil = shell.state.t + attitudeTestDuration(spec) + 1;
    this.post({ type: 'attitudeTest', session: this.session, spec: { ...spec } });
    return { spec: { ...spec }, startS: shell.state.t, t: [], command: [], response: [], limits: [], baselineRad: 0, done: false };
  }
  /** G08: the shell answers what the worker's `Simulation.injectControlFault` would refuse, then sends it. */
  injectControlFault(spec: ControlFaultSpec, fdir?: boolean): 'injected' | 'notSixDof' | 'notFlying' | 'invalid' {
    const shell = this.sim;
    if (!shell.rigidRuntime) return 'notSixDof';
    if (!validControlFaultsConfig({ faults: [spec] }, { navigation: !!shell.rigidRuntime.navigation })) return 'invalid';
    if (['failed', 'done'].includes(shell.state.status) || shell.state.destroyed || shell.isFailed() || shell.done) return 'notFlying';
    this.post({ type: 'controlFault', session: this.session, spec: { ...spec, ...(Array.isArray(spec.units) ? { units: [...spec.units] } : {}) },
      ...(fdir !== undefined ? { fdir } : {}) });
    return 'injected';
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.ff) this.post({ type: 'halt', session: this.session });
    this.ff = null;
    this.pendingAdvance.clear();
  }
}

/** Create the physics worker, or null where module workers are unavailable. */
export function createPhysicsWorker(): SessionWorker | null {
  if (typeof Worker === 'undefined') return null;
  try {
    return new Worker(new URL('./flight.worker.ts', import.meta.url), { type: 'module' }) as unknown as SessionWorker;
  } catch {
    return null;
  }
}

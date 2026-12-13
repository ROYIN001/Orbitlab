/**
 * The wait for the flight's data before a mission is built on the main thread (plan S20-WL, the page's main-thread
 * flight, a second round: docs/development/reports/W-L-report.md, "The page's main-thread flight, a second round").
 *
 * A flight on the main thread flies the flight's data, a lazy chunk (`loadFlightData` in ./session.ts), so a mission
 * asked for before it has loaded is built when it has. Every request for a mission on the page goes through one gate:
 *
 * - the latest request only is served; one that was superseded while it waited is never built, flown or followed;
 * - a mission is built, then set flying when the request was a Launch, then followed by the request's own `after`;
 * - a request made while the data are ready is served at once, and supersedes any still waiting for its turn.
 *
 * No DOM and nothing of the flight: the page gives the gate what it asks and does (src/main.ts).
 */

/** How a mission is asked for. */
export interface GateAsk {
  /** set the mission flying once it is built (a Launch) */
  launch?: boolean;
  /** run once, after the build and the fly; never for a request that was superseded */
  after?: () => void;
}

/** What the page gives the gate. */
export interface GateDeps<C> {
  /** whether a mission can be built now (not on the main thread, or the flight's data loaded) */
  ready: () => boolean;
  /** the flight's data loaded; resolves when the load has ended, whether or not it succeeded */
  load: () => Promise<void>;
  /** the mission built and shown on the pad */
  build: (cfg: C) => void;
  /** the mission just built set flying */
  fly: () => void;
}

interface Waiting<C> {
  readonly cfg: C;
  readonly launch: boolean;
}

export class FlightDataGate<C> {
  /** counts every request: a waiting one is served only while it is still the latest */
  private asked = 0;
  private pending: Waiting<C> | null = null;

  constructor(private readonly deps: GateDeps<C>) {}

  /** Whether a request waits for the flight's data. */
  get waiting(): boolean {
    return this.pending !== null;
  }

  /** Whether the request that waits is a Launch. */
  get launchWaiting(): boolean {
    return this.pending?.launch ?? false;
  }

  /**
   * Ask for the mission `cfg`: built now, then set flying when `launch`, then `after`, and true; or, while the
   * flight's data load, false, and the same done when the load has ended if it is still the latest request.
   */
  ask(cfg: C, opts: GateAsk = {}): boolean {
    const ticket = ++this.asked;
    const launch = opts.launch ?? false;
    if (this.deps.ready()) {
      this.serve(cfg, launch, opts.after);
      return true;
    }
    this.pending = { cfg, launch };
    void this.deps.load().then(() => {
      if (ticket !== this.asked) return;
      this.serve(cfg, launch, opts.after);
    });
    return false;
  }

  private serve(cfg: C, launch: boolean, after: (() => void) | undefined): void {
    this.pending = null;
    this.deps.build(cfg);
    if (launch) this.deps.fly();
    after?.();
  }
}

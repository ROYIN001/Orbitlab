import { validRelative, type RelativeRequest, type RelativeResult } from './oe-relative-data';
import type { FiniteRequest, FiniteResult } from './oe-finite';
import type { RendezvousRequest, RendezvousResult } from './oe-rendezvous';
import { validFinite, validRendezvous } from './oe-plan-check';
import { circles, endpoints, type Impulses, type TransferRequest, type Transfer } from './oe-lambert';
import { inspectTrack, segmentTimes } from './oe-track';
import type { Flight, ForceSettings } from './oe-flight';
import { expenditure } from './oe-vessel';
import { dist, norm, type Vec3 } from '../physics/vec3';
import type { ExchangeRequest, Reply } from './oe-exchange';
import type { ViewRequest, ViewResult } from './oe-tools';
import type { History, PropagationRequest } from './oe-propagation';
import { intervalOf } from './oe-uncertainty-data';
import type { Carried, UncertaintyRequest } from './oe-uncertainty';
import type { DetermineRequest, Determination, ExampleRequest } from './oe-determine';
import type { HistoryLife, HistoryLifeRequest } from './oe-history-life';
import { HISTORY_REFUSALS } from './oe-history-life-data';
import { FIT_ENDS, REASONS, REFUSED_ENDS, RESIDUAL_KINDS } from './oe-determine-data';
import { isoOf, parseIso } from '../astro/tools/calendar';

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
export function runOrbitTool(input: TransferRequest, signal: AbortSignal, progress?: (fraction: number) => void): Promise<Transfer>;
export function runOrbitTool(input: RelativeRequest, signal: AbortSignal): Promise<RelativeResult>;
export function runOrbitTool(input: RendezvousRequest, signal: AbortSignal, progress: (fraction: number) => void): Promise<RendezvousResult>;
export function runOrbitTool(input: FiniteRequest, signal: AbortSignal, progress: (fraction: number) => void): Promise<FiniteResult>;
export function runOrbitTool(input: UncertaintyRequest, signal: AbortSignal, progress: (fraction: number) => void): Promise<Carried>;
export function runOrbitTool(input: DetermineRequest, signal: AbortSignal): Promise<Determination>;
export function runOrbitTool(input: ExampleRequest, signal: AbortSignal): Promise<{ text: string }>;
export function runOrbitTool(input: HistoryLifeRequest, signal: AbortSignal, progress: (fraction: number) => void): Promise<HistoryLife>;
export function runOrbitTool(input: RelativeRequest | ViewRequest | PropagationRequest | ExchangeRequest | TransferRequest | RendezvousRequest | FiniteRequest | UncertaintyRequest | DetermineRequest | ExampleRequest | HistoryLifeRequest, signal: AbortSignal,
  progress?: (fraction: number) => void): Promise<ViewResult | History | Reply | Transfer | RelativeResult | RendezvousResult | FiniteResult | Carried | Determination | { text: string } | HistoryLife> {
  return new Promise((resolve, reject) => {
    // Chromium 94 supports abort events but lacks throwIfAborted and reason.
    const reason = () => signal.reason === undefined ? new DOMException('Aborted', 'AbortError') : signal.reason;
    if (signal.aborted) throw reason();
    const worker = new Worker(new URL('./oe-tools.worker.ts', import.meta.url), { type: 'module' });
    // OE-7 flies the arc 25 times (a week with every force on took 19 s on a desktop): its limit is 180 s. So is
    // OE-8's: 72 h of positions every 5 minutes with every force on took 85 s in Node (plan S20-3B-OE8 §9, P4).
    const long = input.kind === 'history-life' || input.kind === 'uncertainty' || input.kind === 'determine' || input.kind === 'observations';
    const timer = setTimeout(fail, long ? 180_000 : progress ? 60_000 : 30_000);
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
    function abort() { stop(); reject(reason()); }
    function fail() { stop(); reject(new Error('Orbit worker failed')); }
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = (event) => { event.preventDefault(); fail(); };
    // Chromium 153 accepts the event but lacks Worker.onmessageerror.
    worker.addEventListener('messageerror', fail);
    worker.onmessage = ({ data }) => {
      if (done) return;
      try {
        if (['numerical','lambert','finite','rendezvous','uncertainty','history-life'].includes(input.kind) && 'progress' in data) {
          if (!Number.isFinite(data.progress) || data.progress < 0 || data.progress > 1) return fail();
          progress?.(data.progress);
          return;
        }
        const accepted = input.kind === 'history-life' ? validHistoryLife(data, input)
          : input.kind === 'determine' ? validDetermination(data) && (data.status !== 'done' || (!!data.carry === !!(input.carry || input.fitDrag) && !!data.carry?.drag === !!input.fitDrag))
          : input.kind === 'observations' ? validExample(data)
          : input.kind === 'uncertainty' ? validCarried(data, input.hours)
          : input.kind === 'relative' ? validRelative(data, input)
          : input.kind === 'rendezvous' ? validRendezvous(data, input)
          : input.kind === 'finite' ? validFinite(data, input)
          : input.kind === 'lambert' ? validTransfer(data, input)
          : input.kind === 'exchange' ? validFile(data)
          : input.kind === 'frames' ? valid(data) : validHistory(data, input.hours);
        if (!accepted) return fail();
        stop();
        resolve(data);
      } catch { fail(); }
    };
    try { worker.postMessage(input); } catch { fail(); }
  });
}

/**
 * OE-7's reply (docs/development/plan/S20-3B-OE7.md, section 9, "The reply's check"). Three kinds are taken: a history
 * too short to start from, which has no rows and says how many sets it had; an object that comes down within the span,
 * which has no rows and says when; and a full reply. A history's figures may be NaN only in the short kind.
 */
function validCarried({ rows, interval, quality, period, history, down }: Carried, hours: number) {
  const number = (x: unknown) => typeof x === 'number';
  const count = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  const three = (values: number[], each: (x: number) => boolean) => Array.isArray(values) && values.length === 3 && [...values].every(each);
  if (history !== null && !(typeof history === 'object' && count(history.used) && Number.isFinite(history.days) && history.days >= 0
      && three(history.sigmas, number) && three(history.mean, number) && number(history.size)
      && typeof history.left === 'object' && history.left !== null
      && (['object', 'epoch', 'window', 'sgp4'] as const).every(why => count(history.left[why])))) return false;
  if (!Array.isArray(rows) || interval !== intervalOf(hours)) return false;
  if (down !== undefined) return !rows.length && period === 0 && quality === 'none' && Number.isFinite(down) && down >= 0 && down <= hours * 3600;
  if (history && !rows.length && period === 0 && quality === 'none') return true;
  if (!['data', 'held', 'none'].includes(quality) || !Number.isFinite(period) || !(period > 0)
      || rows.length !== 1 + hours * 3600 / interval) return false;
  if (history && !(three(history.sigmas, Number.isFinite) && three(history.mean, Number.isFinite) && Number.isFinite(history.size)
      && history.used >= 3)) return false;
  const measure = (x: number) => Number.isFinite(x) && x >= 0;
  return [...rows].every((row, i) => row.t === i * interval && typeof row.utc === 'string'
    && new Date(row.utc + 'Z').toISOString() === row.utc + 'Z'
    && three(row.linear, measure) && three(row.rates, measure) && three(row.curved, measure)
    && Number.isFinite(row.inward) && measure(row.size));
}

/** OE-9's lifetime from a history (plan S20-3B-OE9 §12, "The reply's check"): a refusal with the sets it was made on, or a fit with its life and its fall. */
function validHistoryLife({ drag, from, life, points, curve }: HistoryLife, { sets, horizonDays }: HistoryLifeRequest): boolean {
  const finite = Number.isFinite, count = (x: unknown) => Number.isInteger(x) && (x as number) >= 1;
  if (!drag || !finite(from) || !Array.isArray(points) || !Array.isArray(curve)
      || !count(points.length) || points.length > sets.length || points[points.length - 1].t !== from
      || !points.every((p, k) => finite(p.t) && finite(p.h) && (drag.ok ? finite(p.fit) : p.fit === null) && (k === 0 || p.t > points[k - 1].t))) return false;
  if (drag.ok === false) return HISTORY_REFUSALS.includes(drag.reason) && life === null && !curve.length;
  if (drag.ok !== true || !finite(drag.b) || !(drag.b > 0) || !finite(drag.sigma) || !(drag.sigma >= 0) || drag.used !== points.length
      || drag.from !== points[0].t || drag.to !== from || !(drag.from < drag.to) || !finite(drag.fall) || !life) return false;
  const { early, expected, late } = life;
  const day = (x: number | null) => x === null || (finite(x) && x > 0 && x <= horizonDays);
  // an end past the horizon is null, and then so is every later one
  if (![early, expected, late].every(day) || (early === null && expected !== null) || (expected === null && late !== null)
      || (expected !== null && !(early! <= expected)) || (late !== null && !(expected! <= late))) return false;
  // one sample is an orbit whose perigee is in the atmosphere already
  return curve.length >= 1 && curve.every((p, k) => finite(p.t) && finite(p.h) && p.t >= (k === 0 ? from : curve[k - 1].t));
}

/** An ISO date and time, UTC, to the second and without a zone letter, that parses back to itself. */
function isoBack(s: unknown): boolean {
  if (typeof s !== 'string') return false;
  const u = parseIso(s);
  // isoOf of an instant that is not a date is the string 'NaN', which would otherwise parse back to itself.
  return Number.isFinite(u.a) && Number.isFinite(u.b) && isoOf(u, 0) === s;
}

/** OE-8's example (plan S20-3B-OE8 §9, "The reply's check"): a text that is not empty. */
function validExample(data: unknown): boolean {
  return typeof data === 'object' && data !== null && typeof (data as { text?: unknown }).text === 'string'
    && (data as { text: string }).text.length > 0;
}

/** OE-8's determination (plan S20-3B-OE8 §9, "The reply's check"): a refusal, or a fit whose parts are of their shape. */
function validDetermination(data: Determination): boolean {
  if (typeof data !== 'object' || data === null) return false;
  const whole = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  const among = (list: readonly string[], x: unknown) => typeof x === 'string' && list.includes(x);
  if (data.status === 'parse') return whole(data.line) && among(REASONS, data.reason);
  if (data.status !== 'done') return false;
  const d = data;
  const numbers = (x: unknown, n: number) => Array.isArray(x) && x.length === n && x.every(v => typeof v === 'number');
  if (!isoBack(d.epoch) || !among(FIT_ENDS, d.why) || !whole(d.steps) || !whole(d.flights)
      || typeof d.size !== 'number' || typeof d.condition !== 'number'
      || !numbers(d.r, 3) || !numbers(d.v, 3) || !numbers(d.sigmas, 6) || !numbers(d.fromSet, 3)
      || !whole(d.sites) || typeof d.rms !== 'number' || !Number.isFinite(d.span) || !(d.span >= 0)) return false;
  if (d.carry !== undefined) {
    const { start, covariance, drag } = d.carry;
    if (!start || !Number.isFinite(start.a) || !Number.isFinite(start.b) || !numbers(covariance, 36)
        || (drag !== undefined && !(typeof drag.b === 'number' && typeof drag.sigma === 'number' && numbers(drag.cross, 6)))) return false;
  }
  const { kinds, residuals } = d;
  if (d.odd !== undefined && !(whole(d.odd) && d.odd < d.count)) return false;
  if (typeof kinds !== 'object' || kinds === null || Array.isArray(kinds) || !Array.isArray(residuals)) return false;
  let sum = 0;
  for (const [key, n] of Object.entries(kinds)) {
    if (!among(RESIDUAL_KINDS, key) || !whole(n)) return false;
    sum += n;
  }
  if (!Number.isInteger(d.count) || d.count < 1 || d.count !== residuals.length || d.count !== sum) return false;
  const refused = among(REFUSED_ENDS, d.why);
  if (!refused && ![...d.r, ...d.v, ...d.fromSet].every(Number.isFinite)) return false;
  let before = 0;
  for (const x of residuals) {
    if (typeof x !== 'object' || x === null || !Number.isFinite(x.t) || !(x.t >= before) || !isoBack(x.utc)
        || !among(RESIDUAL_KINDS, x.kind) || typeof x.site !== 'string'
        || !numbers(x.values, x.kind === 'pos' ? 3 : x.kind === 'azel' ? 2 : 1)
        || (!refused && !x.values.every(Number.isFinite))) return false;
    before = x.t;
  }
  return true;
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

function validTransfer(value: Transfer, p: TransferRequest) {
  if (!('minimum' in value)) return ['no-unique-plane', 'invalid', 'failed'].includes(value.status);
  const measure = (v: number) => Number.isFinite(v) && v >= 0;
  if (!measure(value.minimum) || !Number.isSafeInteger(value.maximum) || value.maximum < 0) return false;
  if (value.status === 'below-minimum-time') return p.seconds < value.minimum && p.turns > value.maximum;
  if (value.status !== 'ok' || !['pro','retro','polar'].includes(value.direction) || p.seconds < value.minimum
      || p.turns > value.maximum || !Array.isArray(value.arcs) || ![1,2].includes(value.arcs.length)
      || (!p.turns && value.arcs.length !== 1)) return false;
  const s = value.sources;
  if (!!s !== !!p.model || (s && (typeof s.held !== 'boolean' || typeof s.predicted !== 'boolean' || typeof s.mixed !== 'boolean'
    || ![s.ap, s.f107, s.f107a].every(measure)))) return false;
  const vector = (w: Vec3) => [w.x, w.y, w.z].every(Number.isFinite);
  const cost = (a: Impulses) => measure(a.departure) && measure(a.arrival) && vector(a.v1) && vector(a.v2);
  const { a, b } = endpoints(p);
  return [...value.arcs].every(arc => {
    const f = arc.flight;
    if (!cost(arc) || !Number.isFinite(arc.height) || !Array.isArray(arc.line)
        || (arc.status === 'earth') !== (arc.height < 0)) return false;
    if (arc.status !== 'clear') return !f && !arc.line.length && ['earth','unverified','fast'].includes(arc.status);
    if (!measure(arc.miss) || arc.miss > 1 || !measure(arc.speedError) || arc.speedError > 1e-3
        || arc.line.length !== 361 || ![...arc.line].every(pt =>
          Array.isArray(pt) && pt.length === 2 && [...pt].every(Number.isFinite))) return false;
    if (!p.model) return !f;
    if (!f || (f.rawMiss != null && !measure(f.rawMiss))) return false;
    if (f.status === 'reserve' || f.status === 'shortfall') return (f.status !== 'reserve' || !p.model.finite)
      && [f.departure, f.arrival].every(measure) && expenditure(p.model.vessel, f.departure, f.arrival).short;
    if (f.status !== 'corrected') return ['limit','low','fuel','incomplete','unresolved','overlap'].includes(f.status);
    const powered = f.powered;
    if (!!powered !== p.model.finite) return false;
    if (!Array.isArray(f.sensitivity) || f.sensitivity.length !== 2
      || ![...f.sensitivity].every(x => x === null || measure(x))) return false;
    if (powered && (!vector(powered.a) || !vector(powered.b) || norm(powered.a) !== f.departure || norm(powered.b) !== f.arrival
      || !measure(powered.secondsA) || !measure(powered.secondsB) || powered.secondsA + powered.secondsB >= p.seconds
      || !measure(powered.velocityMiss) || powered.velocityMiss > 1e-3)) return false;
    if (f.rawMiss === null ? !f.seedIssue || !['low','fuel','overlap'].includes(f.seedIssue)
      : f.seedIssue !== undefined || !measure(f.rawMiss)) return false;
    if (!cost(f) || !measure(f.height) || f.height < 120000
      || !Number.isInteger(f.iterations) || f.iterations < 0 || f.iterations > (p.model.finite ? 32 : 8)
      || !measure(f.miss) || f.miss > 1 || !measure(f.positionDelta) || f.positionDelta > 1
      || !measure(f.speedError) || f.speedError > 1e-3 || !Array.isArray(f.track)
      || !(p.seconds >= 1 && p.seconds <= 172800)) return false;
    return validTrack(p, p.model, f, a, b) && f.track.every(s => vector(s.r) && vector(s.v));
  });
}

/** Reconstruct the sampling grid and check what will actually be plotted.
 * A reported residual alone cannot vouch for a track or for its burn times. */
function validTrack(p: TransferRequest, m: ForceSettings, f: Extract<Flight,{status:'corrected'}>, a: Vec3, b: Vec3) {
  const { track, powered } = f, { seconds } = p;
  const use = expenditure(m.vessel, f.departure, f.arrival);
  if (use.short || track[0]?.t !== 0 || dist(track[0].r, a) !== 0 || dist(track[0].v, f.v1) !== 0) return false;
  const target = circles(p, a, b);
  const cutoff = powered ? use.secondsA : 0, ignition = powered ? seconds - use.secondsB : seconds;
  if (powered) {
    const miss = dist(f.v2, target.end);
    if (powered.secondsA !== cutoff || powered.secondsB !== seconds - ignition || cutoff >= ignition
      || dist(f.v1,target.start) !== 0 || miss > 1e-3 || Math.abs(miss-powered.velocityMiss) > 1e-9) return false;
  } else if (f.departure !== dist(f.v1,target.start) || f.arrival !== dist(f.v2,target.end)) return false;
  let i = 0;
  function segment(start: number, end: number, rate = 0) {
    const span = end - start;
    for (const t of segmentTimes(seconds, span, rate)) {
      if (track[++i]?.t !== (t === span ? end : start+t) || track[i].t <= track[i-1].t) return false;
    }
    return true;
  }
  if (!segment(0,cutoff,use.flow/m.vessel.mass) || !segment(cutoff,ignition)
    || !segment(ignition,seconds,use.flow/use.coastMass) || i !== track.length-1) return false;
  const end = track[i], height = inspectTrack(track,p);
  return height !== null && height >= 120000 && Math.abs(height-f.height) <= 1e-5
    && dist(end.v, f.v2) === 0 && dist(end.r, b) <= 1 && Math.abs(dist(end.r, b) - f.miss) <= 1e-6;
}

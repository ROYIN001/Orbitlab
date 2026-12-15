/** A separate experiment in the Engineer dialog. Keep the two-body solution
 * and its closure intact, even when the perturbed transfer has no usable fit. */
import { ECSS_LEVELS, indicesAt, type EcssLevel } from '../astro/base/activity';
import { eopAt, utcToTai, type Jd2 } from '../astro/base/time';
import type { Forces } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { parseIso } from '../astro/tools/calendar';
import { correctTransfer } from '../astro/tools/correct';
import { dist, norm } from '../physics/vec3';
import SOLAR from '../data/solar-daily.json';
import SPACE_WEATHER from '../../public/data/space-weather.json';
import type { SpaceWeather } from '../provider/space-weather';
import { EOP_TABLE } from './eop-table';
import { measuredActivity } from './solar-series';
import { endpoints, impulses, transfer, type Arc, type Impulses, type Transfer, type TransferRequest } from './oe-lambert';
import { inspectTrack, minimumHeight, type Sample } from './oe-track';
import { expenditure, validVessel, type Vessel } from './oe-vessel';
import { coastModel, type Powered } from './oe-segments';

export interface ForceSettings {
  finite: boolean;
  utc: string;
  degree: 2 | 20;
  sun: boolean; moon: boolean; drag: boolean; radiation: boolean;
  activity: 'daily' | EcssLevel;
  vessel: Vessel;
}

export interface Sources {
  held: boolean; predicted: boolean; mixed: boolean; f107: number; f107a: number; ap: number;
}

export type Flight =
  | { status: 'reserve' | 'shortfall'; rawMiss?: number; departure: number; arrival: number }
  | { status: 'limit' | 'low' | 'fuel' | 'incomplete' | 'unresolved' | 'overlap'; rawMiss?: number }
  | (Impulses & {
    status: 'corrected'; rawMiss: number | null; miss: number; positionDelta: number; speedError: number;
    iterations: number; height: number; track: Sample[]; powered?: Powered;
    seedIssue?: 'fuel' | 'low' | 'overlap';
    sensitivity: (number | null)[]; // distance to B for −0.1, +0.1 m/s in initial GCRF Y
  });

const validSettings = (m: ForceSettings) => typeof m.utc === 'string'
  && /^(2019|20[23]\d|2040)-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(m.utc)
  && [2, 20].includes(m.degree) && [m.finite, m.sun, m.moon, m.radiation, m.drag].every(x => typeof x === 'boolean')
  && ['daily', 'low', 'moderate', 'high'].includes(m.activity) && !!m.vessel && validVessel(m.vessel);

function environment(m: ForceSettings, epoch: Jd2, seconds: number) {
  const end = utcAfter(utcToTai(epoch), seconds);
  const daily = m.drag && m.activity === 'daily';
  const activity = m.activity !== 'daily' ? ECSS_LEVELS[m.activity] : daily
    ? measuredActivity(SOLAR, SPACE_WEATHER.data as unknown as SpaceWeather).series : ECSS_LEVELS.moderate;
  const forces: Forces = {
    field: { degree: m.degree, order: m.degree === 20 ? 20 : 0 }, sun: m.sun, moon: m.moon, radiation: m.radiation,
    drag: m.drag ? { model: 'msis', activity } : null,
  };
  const forecast = (EOP_TABLE as { predictedFrom?: string }).predictedFrom;
  const sources: Sources = {
    held: [epoch, end].some(t => eopAt(EOP_TABLE, t).quality === 'held'),
    // Interpolation uses the next UT day when the instant falls between rows.
    predicted: !!forecast && Math.ceil(end.a + end.b - 2440587.5) >= Date.parse(forecast) / 86400000,
    // A centred 81-day mean needs 40 observed days beyond the final day.
    mixed: daily && Math.floor(end.a + end.b - 2440587.5) + 40 > Date.parse(SOLAR.to) / 86400000,
    ...indicesAt(activity, epoch.a + epoch.b),
  };
  return { epoch, forces, sources };
}

function fly(p: TransferRequest, model: ForceSettings, env: ReturnType<typeof environment>, arc: Arc,
  radius: number, progress: (fraction: number) => void): Flight {
  // Conservative educational limits on duration and radial height. These are
  // not a definition of the atmosphere or a criterion for orbital survival.
  if (p.seconds > 172800) return { status: 'limit' };
  if (arc.height < 120000) return { status: 'low' };
  const { a, b } = endpoints(p);
  const { seed, simulate, residual } = coastModel(p, model, env.epoch, env.forces);
  let runs = 0;
  const initial = seed(arc);
  // The change of one |Δv| is bounded by the trust radius. For two burns
  // the sum can fall by at most sqrt(2) times the six-dimensional radius.
  const lower = model.finite ? arc.departure + arc.arrival - Math.SQRT2 * radius : arc.departure - radius;
  if (lower > 0 && expenditure(model.vessel, lower, 0).short) return { status: 'fuel' };
  const first = simulate(initial, false);
  const seedIssue = typeof first === 'string' ? first : first.short ? 'fuel' : undefined;
  const rawMiss = typeof first === 'string' || first.short ? null : dist(first.state.r, b);
  const fail: Flight = seedIssue ? { status: seedIssue } : { status: 'unresolved', rawMiss:rawMiss ?? undefined };
  const dv = Math.min(0.02, 150 / p.seconds);
  function refine(seed: number[], scaleTime: number, begin = simulate(seed, false, scaleTime)) {
    if (typeof begin === 'string') return null;
    const trial = (x: number[]) => {
      progress(Math.min(0.95, ++runs / (model.finite ? 100 : 30)));
      const s = simulate(x, false, scaleTime);
      return typeof s === 'string' ? null : residual(s.state);
    };
    return correctTransfer(seed, residual(begin.state), trial, radius, dv);
  }
  let fit = refine(initial, 1, first);
  // A long first guess may hit the atmosphere before Newton has a residual,
  // or be too far from the target for a direct fit, even on a two-day arc.
  // Continue from shorter burns with the same integrated velocity increments.
  // Only a final fit at the requested thrust may pass the independent replay.
  if (!fit && model.finite) {
    let x = initial, n = 0;
    for (const factor of [0.25, 0.5, 0.75, 1]) {
      const next = refine(x, factor);
      if (!next || Math.hypot(...next.v.map((z,j) => z - initial[j])) >= radius) return fail;
      x = next.v;
      n += next.iterations;
    }
    fit = { v: x, iterations: n };
  }
  if (!fit) return fail;
  const check = simulate(fit.v, false);
  if (typeof check === 'string') return fail;
  if (check.short) {
    const arrival = check.powered ? norm(check.powered.b) : impulses(p,a,b,arc.v1,check.state.v).arrival;
    return { status: 'shortfall', rawMiss:rawMiss ?? undefined, departure:check.departure, arrival };
  }
  // Reintegrate with fresh environment evaluations at *every* integrator stage.
  // Never infer success from the shooting loop's position residual alone.
  const run = simulate(fit.v, true);
  if (typeof run === 'string') return fail;
  const { state: last, track, powered } = run;
  const miss = dist(last.r, b), positionDelta = dist(last.r, check.state.r), speedError = dist(last.v, check.state.v);
  if (!(miss <= 1 && positionDelta <= 1 && speedError <= 1e-3 && (!powered || powered.velocityMiss <= 1e-3))) return fail;
  const height = inspectTrack(track, p);
  if (height === null || !Number.isFinite(height)) return fail;
  if (height < 120000) return { status: 'low', rawMiss: rawMiss ?? undefined };
  const cost = powered
    ? { v1: track[0].v, v2: last.v, departure: norm(powered.a), arrival: norm(powered.b) }
    : impulses(p, a, b, track[0].v, last.v);
  // An impulsive transfer can make it to B but be unable to match velocity.
  // Keep the cost for diagnostics without publishing a verified trajectory.
  if (!powered && expenditure(model.vessel, cost.departure, cost.arrival).short) {
    return { status: 'reserve', rawMiss:rawMiss ?? undefined, departure: cost.departure, arrival: cost.arrival };
  }
  // A deterministic comparison, independent of the convergence test. Keep the
  // command fixed, with no retargeting and no assumption about a distribution.
  const sensitivity = [-0.1, 0.1].map(offset => {
    try {
      const s = simulate(fit.v, true, 1, offset);
      return typeof s === 'string' || !(minimumHeight(s.track) >= 120000) ? null : dist(s.state.r, b);
    } catch { return null; }
  });
  return { status: 'corrected', ...cost, rawMiss, seedIssue, miss, positionDelta, speedError, sensitivity,
    height, track, powered, iterations: fit.iterations };
}

export function experiment(p: TransferRequest, progress: (fraction: number) => void = () => {}): Transfer {
  const m = p.model;
  if (m === undefined) return transfer(p);
  if (!m || !validSettings(m)) return { status: 'invalid' };
  const epoch = parseIso(m.utc);
  if (!Number.isFinite(epoch.a + epoch.b)) return { status: 'invalid' };
  const result = transfer(p);
  if (result.status !== 'ok') return result;
  const env = environment(m, epoch, p.seconds);
  result.sources = env.sources;
  const arcs = result.arcs;
  const radius = m.finite ? 2000 : 300;
  const separation = arcs.length === 2 ? Math.hypot(dist(arcs[0].v1, arcs[1].v1),
    m.finite ? dist(arcs[0].v2, arcs[1].v2) : 0) : Infinity;
  let reported = 0;
  const report = (x: number) => {
    if (x > reported) { reported = x; progress(x); }
  };
  arcs.forEach((arc, i) => {
    if (arc.status === 'clear') {
      try {
        arc.flight = fly(p, m, env, arc, Math.min(radius, 0.49 * separation), f => report((i + f) / arcs.length));
      } catch {
        arc.flight = { status: 'incomplete' };
      }
    }
    report((i + 1) / arcs.length);
  });
  return result;
}

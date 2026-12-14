/** OE-1. Compare physical states in GCRF, never SGP4 mean elements against osculating elements. */
import { propagateCowell, temeToGcrfState } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { ECSS_LEVELS } from '../astro/base/activity';
import { EGM2008_20 } from '../astro/base/egm2008-20';
import { eopAt, jd2, utcToTai, type Jd2, type EopTable } from '../astro/base/time';
import { keplerUniversal } from '../astro/base/kepler';
import { isoOf } from '../astro/tools/calendar';
import { sgp4, satrecFrom, minutesSinceEpoch } from './sgp4';
import type { State } from '../astro/base/frames';
import type { ElementSet } from './tle';

export interface PropagationRequest {
  kind: 'numerical';
  el: ElementSet;
  jd: number;
  table: EopTable | null;
  hours: number;
  degree: number;
  tolerance: number;
  sun: boolean;
  moon: boolean;
  drag: boolean;
  radiation: boolean;
  /** Assumed area per unit mass in m²/kg, shared by drag and radiation. */
  ratio: number;
}

function vector({ r, v }: State) {
  const values = [r.x, r.y, r.z, v.x, v.y, v.z];
  if (!values.every(Number.isFinite)) throw Error('Invalid state');
  return values;
}

export function simulate(p: PropagationRequest, progress: (fraction: number) => void) {
  if (![1.5, 6, 24, 72, 168].includes(p.hours) || ![0, 2, 4, 20].includes(p.degree)
      || ![1e-9, 1e-11, 1e-13].includes(p.tolerance) || ![.005, .01, .02, .05].includes(p.ratio)
      || !Number.isFinite(p.jd)) throw Error('Invalid settings');
  const sat = satrecFrom(p.el);
  const epoch = jd2(p.jd);
  const tai = utcToTai(epoch);
  const since = minutesSinceEpoch(sat, p.jd);
  let held = false;
  function orientation(utc: Jd2) {
    const eop = eopAt(p.table, utc);
    if (eop.quality === 'held') held = true;
    return eop;
  }
  function catalogue(utc: Jd2, t: number) {
    const r: number[] = [], v: number[] = [];
    // SGP4 counts 1440 minutes per UTC day. Preserve Sky's exact argument at t=0.
    const minutes = t === 0 ? since : since + ((utc.a - epoch.a) + (utc.b - epoch.b)) * 1440;
    if (sgp4(sat, minutes, r, v)) throw Error('SGP4');
    const si = ([x, y, z]: number[]) => ({ x: x * 1000, y: y * 1000, z: z * 1000 });
    return temeToGcrfState({ r: si(r), v: si(v) }, utc, orientation);
  }
  const start = catalogue(epoch, 0);
  vector(start);
  const interval = p.hours <= 6 ? 60 : p.hours <= 24 ? 120 : p.hours <= 72 ? 300 : 600;
  const times = Array.from({ length: 1 + p.hours * 3600 / interval }, (_, i) => interval * i);
  const run = propagateCowell(start.r, start.v, epoch, {
    times, forces: {
      field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 },
      sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance: p.tolerance, onProgress: progress, stop: 'reentry', recordShadow: false, eop: orientation,
  });
  if (run.lifetime !== null || run.states.length !== times.length) throw Error('Incomplete propagation');
  const rows = run.states.map((s, i) => {
    const t = times[i], utc = i === 0 ? epoch : utcAfter(tai, t);
    const k = keplerUniversal(start, t, EGM2008_20.gm);
    const g = i === 0 ? start : catalogue(utc, t);
    const diff = (b: State) => Math.hypot(s.r.x - b.r.x, s.r.y - b.r.y, s.r.z - b.r.z);
    return { t, utc: isoOf(utc, 3), states: [vector(s), vector(k), vector(g)], delta: [diff(k), diff(g)] };
  });
  const quality = !p.table ? 'none' : held ? 'held' : 'data';
  return { rows, steps: run.steps, interval, quality } as const;
}

export type History = ReturnType<typeof simulate>;

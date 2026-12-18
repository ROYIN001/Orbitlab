/**
 * OE-8 (prototype): one object's orbit fitted to observations, in the shared Orbit tools worker. The fit is E-8's
 * `determine` (src/astro/tools/determine.ts) at the first observation's instant; the first guess is the object's
 * element set by the app's SGP4 at that instant. The observations are positions sampled from the element set, or a
 * table the user pastes (or an example the job writes from the object's own flight).
 */
import { ECSS_LEVELS } from '../astro/base/activity';
import { EGM2008_20 } from '../astro/base/egm2008-20';
import type { State } from '../astro/base/frames';
import { type EopTable, type Jd2, eopAt, jd2, utcToTai } from '../astro/base/time';
import { type CowellOptions, propagateCowell, temeToGcrfState } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { isoOf, parseIso } from '../astro/tools/calendar';
import { determine, type GroundSite, type Observation } from '../astro/tools/determine';
import { observe, type ObservationKind } from '../astro/tools/observe';
import { refraction } from './visibility';
import { minutesSinceEpoch, satrecFrom, sgp4 } from './sgp4';
import type { ElementSet } from './tle';

const DEG = Math.PI / 180;
const RATIOS = [0.005, 0.01, 0.02, 0.05];

export interface Forces { degree: number; sun: boolean; moon: boolean; drag: boolean; radiation: boolean; ratio: number }

export interface DetermineRequest extends Forces {
  kind: 'determine';
  el: ElementSet;
  /** The Sky reading's instant, a Julian date (UTC): where sampled positions start. */
  jd: number;
  table: EopTable | null;
  source: { kind: 'set'; hours: number; every: number; sigma: number }
    | { kind: 'table'; text: string; apparent: boolean };
}

export interface ExampleRequest extends Forces {
  kind: 'observations';
  el: ElementSet; jd: number; table: EopTable | null;
  /** The site's name, latitude and longitude (degrees) and height (m). */
  site: { name: string; lat: number; lon: number; height: number };
  /** 'azel', 'range', 'rate', 'range2', 'rate2'. */
  kinds: string[];
  hours: number;
  /** Elevations written as seen through the air (the refraction added). */
  apparent: boolean;
  seed: number;
}

export interface Residual { t: number; utc: string; kind: string; site: string; values: number[] }

export type Determination = {
  status: 'parse'; line: number; reason: string;
} | {
  status: 'done';
  /** The instant fitted at: the first observation's, ISO UTC. */
  epoch: string;
  why: string; steps: number; flights: number; size: number; condition: number;
  /** The fitted state, GCRF, m and m/s. */
  r: number[]; v: number[];
  /** Formal sigmas in the radial, along-track and cross-track axes: m, then m/s. */
  sigmas: number[];
  /** How far the fit moved from the element set's state at the same instant: radial, along-track, cross-track, m. */
  fromSet: number[];
  count: number; kinds: Record<string, number>; sites: number;
  /** The root mean square of the residuals over their sigmas, and the residuals over their sigmas. */
  rms: number; residuals: Residual[];
  /** The span of the data, s. */
  span: number;
};

const typed = (x: number) => Number.isFinite(x) && x > 0;

function flightOf(p: Forces, table: EopTable | null, hours: number): Omit<CowellOptions, 'times' | 'onState' | 'onProgress'> {
  if (![0, 2, 4, 20].includes(p.degree) || !RATIOS.includes(p.ratio)) throw Error('Invalid settings');
  return {
    forces: {
      field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 }, sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance: hours <= 24 ? 1e-11 : 1e-9, recordShadow: false, eop: (utc: Jd2) => eopAt(table, utc),
  };
}

const FIELD = { gm: EGM2008_20.gm, j2: -Math.sqrt(5) * EGM2008_20.c[3], radius: EGM2008_20.radius };

/** The element set's state at a UTC instant, GCRF, m and m/s; null where SGP4 fails. */
function setState(el: ElementSet, utc: Jd2, table: EopTable | null): State | null {
  const sat = satrecFrom(el), r: number[] = [], v: number[] = [];
  if (sgp4(sat, minutesSinceEpoch(sat, utc.a + utc.b), r, v)) return null;
  const teme = { r: { x: r[0] * 1e3, y: r[1] * 1e3, z: r[2] * 1e3 }, v: { x: v[0] * 1e3, y: v[1] * 1e3, z: v[2] * 1e3 } };
  return temeToGcrfState(teme, utc, (u) => eopAt(table, u));
}

/** Seconds from a to b, both UTC, as SI seconds (by TAI). */
function seconds(a: Jd2, b: Jd2): number {
  const ta = utcToTai(a), tb = utcToTai(b);
  return ((tb.a - ta.a) + (tb.b - ta.b)) * 86400;
}

/** The radial, along-track and cross-track axes of a state, as three rows. */
function axes(s: State): number[][] {
  const r = [s.r.x, s.r.y, s.r.z], v = [s.v.x, s.v.y, s.v.z];
  const unit = (a: number[]) => { const n = Math.hypot(...a); return a.map((x) => x / n); };
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const R = unit(r), N = unit(cross(r, v)), T = cross(N, R);
  return [R, T, N];
}

/** A pasted table: sites and observations. Angles in degrees, ranges in km, rates in km/s, positions in km (GCRF). */
export function parseTable(text: string, apparent: boolean): { status: 'parse'; line: number; reason: string } | {
  status: 'ok'; sites: GroundSite[]; names: string[]; rows: { utc: Jd2; obs: Omit<Observation, 't'> }[];
} {
  const names: string[] = [], sites: GroundSite[] = [], rows: { utc: Jd2; obs: Omit<Observation, 't'> }[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const words = lines[i].replace(/#.*/, '').trim().split(/[\s,;]+/).filter(Boolean);
    if (!words.length) continue;
    const bad = (reason: string) => ({ status: 'parse' as const, line: i + 1, reason });
    if (words[0].toLowerCase() === 'site') {
      const [, name, ...rest] = words, n = rest.map(Number);
      if (!name || n.length !== 3 || !n.every(Number.isFinite) || Math.abs(n[0]) > 90) return bad('site');
      if (names.includes(name)) return bad('site-twice');
      names.push(name); sites.push({ lat: n[0] * DEG, lon: n[1] * DEG, height: n[2] });
      continue;
    }
    const utc = parseIso(words[0].replace(/Z$/, ''));
    if (!Number.isFinite(utc.a + utc.b)) return bad('time');
    const [, siteName, kindWord, ...rest] = words, n = rest.map(Number);
    if (!n.every(Number.isFinite)) return bad('number');
    const kind = (kindWord ?? '').toLowerCase();
    const site = names.indexOf(siteName);
    const of = (k: Observation['kind'], twoWay: boolean, count: number, scale: number) => {
      if (n.length !== 2 * count || !n.slice(count).every(typed)) return bad('values');
      if (k !== 'position' && site < 0) return bad('unknown-site');
      let value = n.slice(0, count).map((x) => x * scale);
      if (k === 'azimuth-elevation' && apparent) {
        // apparent to geometric: the app's refraction is of the true elevation, so solve e + R(e) = apparent
        let e = value[1];
        for (let j = 0; j < 8; j++) e = value[1] - refraction(e);
        value = [value[0], e];
      }
      rows.push({ utc, obs: { kind: k, twoWay, site: k === 'position' ? -1 : site, value, sigma: n.slice(count).map((x) => x * scale) } });
      return null;
    };
    const fail = kind === 'azel' ? of('azimuth-elevation', false, 2, DEG)
      : kind === 'range' ? of('range', false, 1, 1e3) : kind === 'range2' ? of('range', true, 1, 1e3)
      : kind === 'rate' ? of('range-rate', false, 1, 1e3) : kind === 'rate2' ? of('range-rate', true, 1, 1e3)
      : kind === 'pos' ? of('position', false, 3, 1e3) : bad('kind');
    if (fail) return fail;
  }
  if (!rows.length) return { status: 'parse', line: 0, reason: 'empty' };
  return { status: 'ok', sites, names, rows };
}

const KIND_WORD: Record<string, string> = { position: 'pos', 'azimuth-elevation': 'azel', range: 'range', 'range-rate': 'rate' };

export function determineOrbit(p: DetermineRequest): Determination {
  // 1. The observations, with their UTC instants.
  let sites: GroundSite[] = [], names: string[] = [], rows: { utc: Jd2; obs: Omit<Observation, 't'> }[] = [];
  const s = p.source;
  if (s.kind === 'set') {
    if (!(s.hours > 0 && s.hours <= 72 && s.every >= 1 && typed(s.sigma))) throw Error('Invalid settings');
    const start = jd2(p.jd);
    for (let t = 0; t <= s.hours * 3600 + 1e-9; t += s.every * 60) {
      const utc = { a: start.a, b: start.b + t / 86400 };
      const st = setState(p.el, utc, p.table);
      if (!st) break;
      rows.push({ utc, obs: { kind: 'position', twoWay: false, site: -1, value: [st.r.x, st.r.y, st.r.z], sigma: [s.sigma, s.sigma, s.sigma] } });
    }
    if (!rows.length) return { status: 'parse', line: 0, reason: 'sgp4' };
  } else {
    const t = parseTable(s.text, s.apparent);
    if (t.status === 'parse') return t;
    ({ sites, names, rows } = t);
  }
  rows.sort((a, b) => (a.utc.a - b.utc.a) + (a.utc.b - b.utc.b));
  const epoch = rows[0].utc;
  const observations: Observation[] = rows.map((r) => ({ ...r.obs, t: seconds(epoch, r.utc) }));
  const span = Math.max(...observations.map((o) => o.t));

  // 2. The first guess: the element set at the first observation, and the flight.
  const guess = setState(p.el, epoch, p.table);
  if (!guess) return { status: 'parse', line: 0, reason: 'sgp4' };
  const flight = flightOf(p, p.table, span / 3600);
  const d = determine(epoch, guess, sites, observations, { flight, field: FIELD });

  // 3. What is shown.
  const M = axes(d.state.r.x === d.state.r.x ? d.state : guess);
  const rot = (P: number[], o: number) => M.map((row) => {
    let sum = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) sum += row[i] * row[j] * P[(o + i) * 6 + o + j];
    return Math.sqrt(sum);
  });
  const sigmas = [...rot(d.covariance, 0), ...rot(d.covariance, 3)];
  const dr = [d.state.r.x - guess.r.x, d.state.r.y - guess.r.y, d.state.r.z - guess.r.z];
  const fromSet = M.map((row) => row[0] * dr[0] + row[1] * dr[1] + row[2] * dr[2]);
  const tai = utcToTai(epoch);
  const kinds: Record<string, number> = {};
  const residuals = observations.map((o, i): Residual => {
    const word = KIND_WORD[o.kind] + (o.twoWay ? '2' : '');
    kinds[word] = (kinds[word] ?? 0) + 1;
    return { t: o.t, utc: isoOf(utcAfter(tai, o.t), 0), kind: word, site: o.site < 0 ? '' : names[o.site], values: d.residuals[i].map((x, k) => x / o.sigma[k]) };
  });
  const all = residuals.flatMap((r) => r.values);
  const rms = Math.sqrt(all.reduce((a, x) => a + x * x, 0) / all.length);
  return {
    status: 'done', epoch: isoOf(epoch, 0), why: d.fit.why, steps: d.fit.steps, flights: d.flights, size: d.fit.size, condition: d.fit.condition,
    r: [d.state.r.x, d.state.r.y, d.state.r.z], v: [d.state.v.x, d.state.v.y, d.state.v.z], sigmas, fromSet,
    count: observations.length, kinds, sites: new Set(observations.filter((o) => o.site >= 0).map((o) => o.site)).size, rms, residuals, span,
  };
}

/** An example table: the object flown from its element set with the chosen forces, seen from one site, with noise. */
export function exampleObservations(p: ExampleRequest): { text: string } {
  const start = jd2(p.jd), first = setState(p.el, start, p.table);
  if (!first) throw Error('SGP4');
  const flight = flightOf(p, p.table, p.hours);
  const times = Array.from({ length: Math.floor(p.hours * 60) + 1 }, (_, i) => i * 60);
  const states = propagateCowell(first.r, first.v, start, { ...flight, times }).states;
  const site: GroundSite = { lat: p.site.lat * DEG, lon: p.site.lon * DEG, height: p.site.height };
  let seed = p.seed >>> 0;
  const uniform = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) + 0.5) / 4294967296;
  const gauss = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
  const lines = [`# ${p.el.name ?? 'object'}: example observations made by the app's own models, with noise`, `site ${p.site.name} ${p.site.lat} ${p.site.lon} ${p.site.height}`];
  const tai = utcToTai(start);
  const sigma: Record<string, number[]> = { azel: [0.006, 0.006], range: [0.01], rate: [0.00001], range2: [0.01], rate2: [0.00001] };
  states.forEach((st, i) => {
    const utc = utcAfter(tai, times[i]);
    const at = siteOf(utc, site, flight.eop);
    const el = observe('azimuth-elevation', false, st, at, FIELD).value[1];
    if (!(el > 10 * DEG)) return;
    const when = isoOf(utc, 0) + 'Z';
    for (const k of p.kinds) {
      const kind: ObservationKind = k === 'azel' ? 'azimuth-elevation' : k.startsWith('range') ? 'range' : 'range-rate';
      const value = observe(kind, k.endsWith('2'), st, at, FIELD).value;
      if (k === 'azel') {
        const az = (value[0] / DEG + gauss() * 0.006 + 360) % 360, e = value[1] / DEG + gauss() * 0.006;
        const shown = p.apparent ? e + refraction(e * DEG) / DEG : e;
        lines.push(`${when} ${p.site.name} azel ${az.toFixed(5)} ${shown.toFixed(5)} 0.006 0.006`);
      } else {
        const scale = k.startsWith('range') ? 1e3 : 1e3, sd = sigma[k][0];
        lines.push(`${when} ${p.site.name} ${k} ${(value[0] / scale + gauss() * sd).toFixed(k.startsWith('range') ? 4 : 7)} ${sd}`);
      }
    }
  });
  return { text: lines.join('\n') + '\n' };
}

// The site as E-8 forms it (§8 of the brief), for the example's elevations and values.
import { EARTH_ROTATION_RATE, framesAt, itrfToGcrfState, matT, matVec } from '../astro/base/frames';
import { ecefFromGeodetic, enuBasis } from '../astro/base/geodesy';
function siteOf(utc: Jd2, g: GroundSite, eop: CowellOptions['eop']) {
  const f = framesAt(utc, eop(utc));
  const { r: R, v: V } = itrfToGcrfState(f, { r: ecefFromGeodetic(g.lat, g.lon, g.height), v: { x: 0, y: 0, z: 0 } });
  const p = { x: f.gcrfToPef[6], y: f.gcrfToPef[7], z: f.gcrfToPef[8] }, w = EARTH_ROTATION_RATE;
  const Rp = R.x * p.x + R.y * p.y + R.z * p.z;
  const A = { x: -w * w * (R.x - Rp * p.x), y: -w * w * (R.y - Rp * p.y), z: -w * w * (R.z - Rp * p.z) };
  const e = enuBasis(g.lat, g.lon), T = matT(f.gcrfToItrf);
  return { r: R, v: V, a: A, east: matVec(T, e.east), north: matVec(T, e.north), up: matVec(T, e.up) };
}

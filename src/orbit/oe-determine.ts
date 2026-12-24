/**
 * OE-8: one object's orbit fitted to observations, in the shared Orbit tools worker (docs/development/plan/S20-3B-OE8.md,
 * section 9, "The job"). The fit is E-8's `determine` (src/astro/tools/determine.ts) at the earliest observation's
 * instant; the first guess is the object's element set by the app's SGP4 at that instant. The observations are
 * positions from the element set, or a table the person pastes or types (or an example this job writes from the
 * object's own flight). The job adds no arithmetic of its own beyond units, sorting and step 8, which is written out
 * so that a test can repeat it bit for bit.
 */
import { ECSS_LEVELS } from '../astro/base/activity';
import { EGM2008_20 } from '../astro/base/egm2008-20';
import { EARTH_ROTATION_RATE, framesAt, itrfToGcrfState, matT, matVec, type State } from '../astro/base/frames';
import { ecefFromGeodetic, enuBasis } from '../astro/base/geodesy';
import { type EopTable, type Jd2, eopAt, jd2, utcToTai } from '../astro/base/time';
import { type CowellOptions, propagateCowell, temeToGcrfState } from '../astro/propagate/core';
import { utcAfter } from '../astro/propagate/environment';
import { isoOf, parseIso } from '../astro/tools/calendar';
import { determine, type GroundSite, type Observation } from '../astro/tools/determine';
import { dragSensitivity } from '../astro/tools/drag';
import { observe, type ObservingSite } from '../astro/tools/observe';
import { transitionMatrices } from '../astro/tools/transition';
import { EXAMPLE_KINDS, MISFIT_RMS, ORBIT_SIGMA, type Reason } from './oe-determine-data';
import { refraction } from './visibility';
import { minutesSinceEpoch, satrecFrom, sgp4 } from './sgp4';
import type { ElementSet } from './tle';

export interface ToolForces {
  /** Gravity: 0 (central), 2, 4 (zonals to that degree) or 20 (20 × 20). */
  degree: number;
  sun: boolean; moon: boolean; drag: boolean; radiation: boolean;
  /** Assumed area per unit mass, m²/kg: 0.005, 0.01, 0.02 or 0.05. */
  ratio: number;
}

export interface DetermineRequest extends ToolForces {
  kind: 'determine';
  /** The object's element set, the instant of the Sky reading (a Julian date, UTC) and the page's Earth-orientation table or null. */
  el: ElementSet; jd: number; table: EopTable | null;
  /** Positions from the element set from `jd` (hours 6, 24 or 72; every 5, 10 or 30 minutes; sigma in m, finite and above 0), or a table. */
  /** Fit C_D A / m as well, from 2.2 times `ratio`; only with `drag` (S20-3B-followup.md, section 1). */
  fitDrag?: boolean;
  /** Give `carry` in the reply; a fitted drag gives it unasked. */
  carry?: boolean;
  source: { kind: 'set'; hours: number; every: number; sigma: number } | { kind: 'table'; text: string; apparent: boolean };
}

export interface ExampleRequest extends ToolForces {
  kind: 'observations';
  el: ElementSet; jd: number; table: EopTable | null;
  /** The site: a name (a letter, then letters, digits, '_' or '-'), latitude and longitude in degrees, height in m. */
  site: { name: string; lat: number; lon: number; height: number };
  /** Some of 'azel', 'range', 'rate', each once, at least one. */
  kinds: string[];
  /** 24. */
  hours: number;
  /** The elevations written as seen through the air. */
  apparent: boolean;
  /** A whole number from 0 to 2³² − 1. */
  seed: number;
}

export interface Residual {
  /** Seconds after the first observation; that instant as an ISO date and time, UTC, to the second, no zone letter. */
  t: number; utc: string;
  /** 'pos', 'azel', 'range', 'range2', 'rate' or 'rate2'; the site's name, '' for a position. */
  kind: string; site: string;
  /** The residuals of the observation's numbers over their sigmas. */
  values: number[];
}

export type Determination =
  | { status: 'parse'; line: number; reason: string }
  | {
      status: 'done';
      /** The first observation's instant, ISO UTC to the second, no zone letter. */
      epoch: string;
      /** E-6's `why`, `steps`, `size` and `condition`; §8's `flights`. */
      why: string; steps: number; flights: number; size: number; condition: number;
      /** The fitted state, GCRF, m and m/s. */
      r: number[]; v: number[];
      /**
       * What OE-7 can start from: the same instant in two parts (UTC), the state's formal covariance (GCRF, 36 numbers
       * by rows) and, where it was fitted, C_D A / m with its formal sigma (m²/kg) and its covariance with each number
       * of the state.
       */
      carry?: { start: Jd2; covariance: number[]; drag?: { b: number; sigma: number; cross: number[] } };
      /** Formal sigmas, radial, along-track, cross-track: m, then m/s. */
      sigmas: number[];
      /** The fitted position less the element set's at the same instant, in the same axes, m. */
      fromSet: number[];
      /** The observations, their count by `Residual.kind`, and the number of distinct sites they name. */
      count: number; kinds: Record<string, number>; sites: number;
      /** The root mean square of every residual over its sigma, and each observation's residuals. */
      rms: number; residuals: Residual[];
      /** The last observation's `t`, s. */
      span: number;
      /** On a table whose residuals are a misfit: the index in `residuals` of the one observation that stands out, if one does. */
      odd?: number;
    };

type Refusal = { status: 'parse'; line: number; reason: Reason };
type Row = { utc: Jd2; obs: Omit<Observation, 't'> };

const DEG = Math.PI / 180;
const DEGREES = [0, 2, 4, 20];
const RATIOS = [0.005, 0.01, 0.02, 0.05];
/** §7's field of the models' shift over the time of flight. */
const FIELD = { gm: EGM2008_20.gm, j2: -Math.sqrt(5) * EGM2008_20.c[3], radius: EGM2008_20.radius };

/** How far above the next observation's one has to be to stand out (`standsOut`); measured in docs/development/reports/3B-OE-live-test.md. */
const ODD = 1.5;

const invalid = () => new Error('Invalid settings');
const finite = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Step 1's checks shared by both kinds of request: the forces and the instant. */
function checkForces(p: ToolForces & { jd: number }) {
  if (!DEGREES.includes(p.degree) || !RATIOS.includes(p.ratio) || !finite(p.jd)) throw invalid();
}

/** Step 7's flight, with its tolerance. */
function flightOf(p: ToolForces, table: EopTable | null, tolerance: number): Omit<CowellOptions, 'times' | 'onState' | 'onProgress'> {
  return {
    forces: {
      field: { degree: p.degree, order: p.degree === 20 ? 20 : 0 }, sun: p.sun, moon: p.moon, radiation: p.radiation,
      drag: p.drag ? { model: 'msis', activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: p.ratio, srpArea: p.ratio, cd: 2.2, cr: 1.3 },
    tolerance, recordShadow: false, eop: (utc: Jd2) => eopAt(table, utc),
  };
}

/** Step 2: the element set's state at a UTC instant, GCRF, m and m/s; null where SGP4 fails. */
function setState(el: ElementSet, u: Jd2, table: EopTable | null): State | null {
  const sat = satrecFrom(el), r: number[] = [], v: number[] = [];
  if (sgp4(sat, minutesSinceEpoch(sat, u.a + u.b), r, v)) return null;
  const teme = { r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } };
  return temeToGcrfState(teme, u, (utc) => eopAt(table, utc));
}

/** `jd` rounded to the whole second, so that the epoch shown (and each time an example writes) is its instant. */
const wholeSecond = (jd: number): Jd2 => parseIso(isoOf(jd2(jd), 0));

/** The SI seconds from a to b (UTC both), by TAI. */
function seconds(ta: Jd2, tb: Jd2): number {
  return ((tb.a - ta.a) + (tb.b - ta.b)) * 86400;
}

const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Step 8's axes of a state: r̂, ŝ = ŵ × r̂ (not normalized again) and ŵ, each a row. */
function axes(r: number[], v: number[]): number[][] {
  const c = cross(r, v);
  const nr = Math.hypot(r[0], r[1], r[2]), nc = Math.hypot(c[0], c[1], c[2]);
  const rh = [r[0] / nr, r[1] / nr, r[2] / nr], wh = [c[0] / nc, c[1] / nc, c[2] / nc];
  return [rh, cross(wh, rh), wh];
}

/** A word of a table is a number when `Number(word)` is finite. */
const isNumber = (word: string) => Number.isFinite(Number(word));

/** An observation's kind: the engine's kind, two-way or not, the count of its values and their unit. */
const KINDS: Record<string, { kind: Observation['kind']; twoWay: boolean; count: number; unit: number }> = {
  azel: { kind: 'azimuth-elevation', twoWay: false, count: 2, unit: DEG },
  range: { kind: 'range', twoWay: false, count: 1, unit: 1000 },
  range2: { kind: 'range', twoWay: true, count: 1, unit: 1000 },
  rate: { kind: 'range-rate', twoWay: false, count: 1, unit: 1000 },
  rate2: { kind: 'range-rate', twoWay: true, count: 1, unit: 1000 },
  pos: { kind: 'position', twoWay: false, count: 3, unit: 1000 },
};

/** A year from here on is of the Buddhist era, 543 years ahead: no element set is of a time so far off. */
const BUDDHIST = 2400;
/**
 * An instant further than this from every other, in revolutions of the element set, has a mistyped month or year, and the
 * flight there takes minutes: 19 days for a station and 299 for a geostationary orbit. Under it a table is fitted: a row
 * a month off on a 12-hour or a 24-hour orbit is one of its answer's residuals.
 */
const ALONE = 300;

/** "The table": sites and observations. Angles in degrees, ranges in km, rates in km/s, positions in km (GCRF). */
export function parseTable(text: string, apparent: boolean): { status: 'parse'; line: number; reason: string }
  | { status: 'ok'; sites: GroundSite[]; names: string[]; rows: { utc: Jd2; obs: Omit<Observation, 't'> }[]; at: number[] } {
  const names: string[] = [], sites: GroundSite[] = [], rows: Row[] = [], at: number[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const hash = lines[i].indexOf('#');
    const words = (hash < 0 ? lines[i] : lines[i].slice(0, hash)).split(/[ \t,;]+/).filter((w) => w.length > 0);
    if (!words.length) continue;
    const bad = (reason: Reason): Refusal => ({ status: 'parse', line: i + 1, reason });
    if (words[0].toLowerCase() === 'site') {
      if (words.length !== 5 || !words.slice(2).every(isNumber)) return bad('site');
      const [lat, lon, height] = words.slice(2).map(Number);
      if (!(Math.abs(lat) <= 90)) return bad('site');
      if (names.includes(words[1])) return bad('site-twice');
      names.push(words[1]);
      sites.push({ lat: lat * DEG, lon: lon * DEG, height });
      continue;
    }
    // TIME SITE KIND VALUES… SIGMAS…, checked in the order year, time, number, kind, values, unknown-site: 29 February
    // of a Buddhist year is not a date of the same year of the common era.
    if (/^\d{4}-/.test(words[0]) && Number(words[0].slice(0, 4)) >= BUDDHIST) return bad('year');
    const utc = parseIso(words[0]);
    if (!Number.isFinite(utc.a) || !Number.isFinite(utc.b)) return bad('time');
    const numbers = words.slice(3);
    if (!numbers.every(isNumber)) return bad('number');
    const word = words.length > 2 ? words[2].toLowerCase() : '';
    if (!Object.prototype.hasOwnProperty.call(KINDS, word)) return bad('kind');
    const of = KINDS[word];
    const n = numbers.map(Number);
    if (n.length !== 2 * of.count || !n.slice(of.count).every((s) => s > 0)) return bad('values');
    const site = of.kind === 'position' ? -1 : names.indexOf(words[1]);
    if (of.kind !== 'position' && site < 0) return bad('unknown-site');
    const value = n.slice(0, of.count).map((x) => x * of.unit), sigma = n.slice(of.count).map((x) => x * of.unit);
    if (apparent && of.kind === 'azimuth-elevation') {
      // The app's refraction is of the geometric elevation: e + refraction(e) = e_a, solved by ten iterates.
      const ea = value[1];
      let e = ea;
      for (let k = 0; k < 10; k++) e = ea - refraction(e);
      value[1] = e;
    }
    rows.push({ utc, obs: { kind: of.kind, twoWay: of.twoWay, site, value, sigma } });
    at.push(i + 1);
  }
  if (!rows.length) return { status: 'parse', line: 0, reason: 'empty' };
  return { status: 'ok', sites, names, rows, at };
}

const KIND_WORD: Record<Observation['kind'], string> = { position: 'pos', 'azimuth-elevation': 'azel', range: 'range', 'range-rate': 'rate' };

export function determineOrbit(p: DetermineRequest): Determination {
  // 1. The settings.
  checkForces(p);
  const s = p.source;
  if (s === null || typeof s !== 'object') throw invalid();
  if (s.kind === 'set') {
    if (![6, 24, 72].includes(s.hours) || ![5, 10, 30].includes(s.every) || !finite(s.sigma) || !(s.sigma > 0)) throw invalid();
  } else if (s.kind === 'table') {
    if (typeof s.text !== 'string' || typeof s.apparent !== 'boolean') throw invalid();
  } else throw invalid();
  if (p.fitDrag && !p.drag) throw invalid();

  // 3 and 4. The observations, with their UTC instants.
  let sites: GroundSite[] = [], names: string[] = [], lines: number[] = [];
  let rows: Row[] = [];
  if (s.kind === 'set') {
    const start = utcToTai(wholeSecond(p.jd));
    for (let k = 0; k * s.every * 60 <= s.hours * 3600; k++) {
      const utc = utcAfter(start, k * s.every * 60);
      const st = setState(p.el, utc, p.table);
      if (!st) break;
      rows.push({ utc, obs: { kind: 'position', twoWay: false, site: -1, value: [st.r.x, st.r.y, st.r.z], sigma: [s.sigma, s.sigma, s.sigma] } });
    }
    if (!rows.length) return { status: 'parse', line: 0, reason: 'sgp4' };
  } else {
    const table = parseTable(s.text, s.apparent);
    if (table.status === 'parse') return table;
    ({ sites, names, rows, at: lines } = table);
  }

  // 5. The instant fitted at: the earliest observation's, by a stable sort; t in SI seconds from it.
  const tai = rows.map((r) => utcToTai(r.utc));
  const order = rows.map((_, i) => i).sort((i, j) => (tai[i].a - tai[j].a) + (tai[i].b - tai[j].b));
  const epoch = rows[order[0]].utc, epochTai = tai[order[0]];
  const observations: Observation[] = order.map((i) => ({ ...rows[i].obs, t: seconds(epochTai, tai[i]) }));
  let span = -Infinity;
  for (const o of observations) span = Math.max(span, o.t);
  if (s.kind === 'table') {
    // Two instants cannot tell which of them is wrong; among three or more the first or the last can stand alone.
    const times = [...new Set(observations.map((o) => o.t))], n = times.length;
    const far = (i: number, j: number) => (times[j] - times[i]) / 60 * p.el.noKozai / (2 * Math.PI) > ALONE;
    const lone = n < 3 ? -1 : far(n - 2, n - 1) ? n - 1 : far(0, 1) ? 0 : -1;
    if (lone >= 0) return { status: 'parse', line: Math.min(...lines.filter((_, i) => observations[order.indexOf(i)].t === times[lone])), reason: 'alone' };
  }

  // 6. The first guess.
  const guess = setState(p.el, epoch, p.table);
  if (!guess) return { status: 'parse', line: 0, reason: 'sgp4' };

  // 7. The fit.
  const flight = flightOf(p, p.table, span <= 24 * 3600 ? 1e-11 : 1e-9);
  const d = determine(epoch, guess, sites, observations, { flight, field: FIELD, ...(p.fitDrag && { drag: { start: 2.2 * p.ratio } }) });

  // 8. What is shown.
  const R = [d.state.r.x, d.state.r.y, d.state.r.z], V = [d.state.v.x, d.state.v.y, d.state.v.z];
  const fitted = [...R, ...V].every(Number.isFinite);
  const m = fitted ? axes(R, V) : axes([guess.r.x, guess.r.y, guess.r.z], [guess.v.x, guess.v.y, guess.v.z]);
  const P = d.covariance, sigmas: number[] = [];
  for (const o of [0, 3]) {
    for (let i = 0; i < 3; i++) {
      let sum = 0;
      for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) sum += m[i][j] * m[i][k] * P[(o + j) * 6 + o + k];
      sigmas.push(Math.sqrt(sum));
    }
  }
  const dr = [R[0] - guess.r.x, R[1] - guess.r.y, R[2] - guess.r.z];
  const fromSet = [0, 1, 2].map((i) => m[i][0] * dr[0] + m[i][1] * dr[1] + m[i][2] * dr[2]);
  const kinds: Record<string, number> = {};
  const residuals = observations.map((o, i): Residual => {
    const kind = KIND_WORD[o.kind] + (o.twoWay ? '2' : '');
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    return {
      t: o.t, utc: isoOf(utcAfter(epochTai, o.t), 0), kind, site: o.site >= 0 ? names[o.site] : '',
      values: d.residuals[i].map((x, k) => x / o.sigma[k]),
    };
  });
  let squares = 0, numbers = 0;
  for (const r of residuals) for (const x of r.values) { squares += x * x; numbers++; }
  const rms = Math.sqrt(squares / numbers);
  const odd = s.kind === 'table' && fitted && rms > MISFIT_RMS && numbers > (p.fitDrag ? 7 : 6) && sigmas.slice(0, 3).every((x) => x <= ORBIT_SIGMA)
    ? standsOut(d, epoch, sites, observations, flight, residuals.map((r) => r.values)) : -1;
  return {
    status: 'done', epoch: isoOf(epoch, 0), why: d.fit.why, steps: d.fit.steps, flights: d.flights, size: d.fit.size,
    condition: d.fit.condition, r: R, v: V, ...((p.carry || d.drag) && { carry: { start: epoch, covariance: P, ...(d.drag && { drag: d.drag }) } }), sigmas, fromSet, count: observations.length, kinds,
    sites: new Set(observations.filter((o) => o.site >= 0).map((o) => o.site)).size, rms, residuals, span,
    ...(odd >= 0 && { odd }),
  };
}

/**
 * The one observation that stands out from the rest, or -1: the likeliest to be mistyped. The largest residual will not
 * do: a wrong observation draws the fit to itself, so its own residual comes out smaller and its neighbours' larger.
 * With H = A P A^T the hold of the numbers on the fit (A their partials over their sigmas, P the covariance), what is
 * taken for an observation J is the sum of squares that the fit would lose without it, e_J^T (I - H)_JJ^-1 e_J. In a
 * linear fit with one wrong observation, whichever of its numbers are wrong, that is the largest of them. It is named
 * only when all of these hold, and otherwise nothing is:
 * - its root is ODD times the next one's;
 * - the search ended near the least squares: the step it did not take holds at most a fifth of the sum of squares;
 * - without it the rest agree: a tenth of the residuals is left, or no misfit.
 * This costs one more call of `transitionMatrices`, and only on a misfit. Where the drag is fitted A has its column too.
 */
function standsOut(d: ReturnType<typeof determine>, epoch: Jd2, sites: GroundSite[], observations: Observation[],
  flight: Omit<CowellOptions, 'times' | 'onState' | 'onProgress'>, values: number[][]): number {
  const times = [...new Set(observations.map((o) => o.t))].sort((a, b) => a - b), tai = utcToTai(epoch), P = d.fit.covariance, n = d.fit.x.length;
  const { body } = flight, flown = { ...flight, times, ...(d.drag && { body: { ...body, cd: d.drag.b * body.mass / body.dragArea } }) };
  const at = transitionMatrices(d.state.r, d.state.v, epoch, flown);
  const drag = d.drag && dragSensitivity(d.state.r, d.state.v, epoch, flown, body.cd * body.dragArea / body.mass / 10);
  if (!at || at.states.length < times.length || drag === null) return -1;
  const columns = d.fit.x.map((_, i) => i);
  const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);
  const through = (a: number[]) => columns.map((i) => dot(a, P.slice(n * i, n * i + n)));
  const A = observations.flatMap((o) => {
    const k = times.indexOf(o.t), phi = at.matrices[k];
    const rows = o.kind === 'position' ? [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
      : observe(o.kind, o.twoWay, at.states[k], siteAt(utcAfter(tai, o.t), sites[o.site], flight.eop), FIELD).partials;
    return o.sigma.map((sigma, q) => {
      const row = [0, 0, 0, 0, 0, 0];
      for (let m = 0; m < 36; m++) row[m % 6] += rows[6 * q + Math.floor(m / 6)] * phi[m] / sigma;
      if (drag) row.push(drag[k].reduce((sum, x, i) => sum + rows[6 * q + i] * x, 0) / sigma);
      return row;
    });
  });
  const held = A.map(through), e = values.flat();
  const step = through(columns.map((j) => A.reduce((sum, row, i) => sum + row[j] * e[i], 0)));
  const left = e.map((x, i) => x - dot(A[i], step)), all = dot(left, left);
  let first = 0;
  const lost = values.map(({ length }) => {
    // (I - H)_JJ = L L^T, and the sum of the squares of L^-1 e_J
    const L: number[][] = [], z: number[] = [];
    for (let i = 0; i < length; i++) {
      L.push([]);
      for (let j = 0; j <= i; j++) {
        const x = (i === j ? 1 : 0) - dot(A[first + i], held[first + j]) - L[j].slice(0, j).reduce((sum, y, k) => sum + y * L[i][k], 0);
        // a number the fit passes through whatever it is leaves nothing to judge it by
        L[i].push(i === j ? (x > 1e-6 ? Math.sqrt(x) : Infinity) : x / L[j][j]);
      }
      z.push((left[first + i] - dot(L[i].slice(0, i), z)) / L[i][i]);
    }
    first += length;
    return dot(z, z);
  });
  const [one, next] = lost.map((_, i) => i).sort((i, j) => lost[j] - lost[i]);
  const rest = all - lost[one];
  return lost[one] > 0 && lost[one] >= ODD ** 2 * lost[next] && all >= 0.8 * dot(e, e)
    && (rest <= 0.01 * all || rest <= MISFIT_RMS ** 2 * (e.length - values[one].length)) ? one : -1;
}

/** §8's site at a UTC instant, formed again as src/astro/tools/determine.ts forms it (that module keeps it private). */
function siteAt(utc: Jd2, g: GroundSite, eop: CowellOptions['eop']): ObservingSite {
  const f = framesAt(utc, eop(utc));
  const { r: R, v: V } = itrfToGcrfState(f, { r: ecefFromGeodetic(g.lat, g.lon, g.height), v: { x: 0, y: 0, z: 0 } });
  const p = { x: f.gcrfToPef[6], y: f.gcrfToPef[7], z: f.gcrfToPef[8] }, w2 = EARTH_ROTATION_RATE * EARTH_ROTATION_RATE;
  const Rp = R.x * p.x + R.y * p.y + R.z * p.z;
  const A = { x: -w2 * (R.x - Rp * p.x), y: -w2 * (R.y - Rp * p.y), z: -w2 * (R.z - Rp * p.z) };
  const toGcrf = matT(f.gcrfToItrf), e = enuBasis(g.lat, g.lon);
  return { r: R, v: V, a: A, east: matVec(toGcrf, e.east), north: matVec(toGcrf, e.north), up: matVec(toGcrf, e.up) };
}

const SITE_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;

/** An example table: the object flown from its element set with the chosen forces, seen from one site, with noise. */
export function exampleObservations(p: ExampleRequest): { text: string } {
  checkForces(p);
  const g = p.site;
  if (g === null || typeof g !== 'object' || typeof g.name !== 'string' || !SITE_NAME.test(g.name)
      || !finite(g.lat) || !finite(g.lon) || !finite(g.height) || !(Math.abs(g.lat) <= 90)) throw invalid();
  const kinds = p.kinds;
  if (!Array.isArray(kinds) || !kinds.length || new Set(kinds).size !== kinds.length
      || !kinds.every((k) => (EXAMPLE_KINDS as readonly unknown[]).includes(k))) throw invalid();
  if (p.hours !== 24 || !Number.isInteger(p.seed) || p.seed < 0 || p.seed > 2 ** 32 - 1 || typeof p.apparent !== 'boolean') throw invalid();

  const start = wholeSecond(p.jd);
  const first = setState(p.el, start, p.table);
  if (!first) throw new Error('SGP4');
  const flight = flightOf(p, p.table, 1e-11);
  const times = Array.from({ length: 1 + p.hours * 60 }, (_, i) => i * 60);
  const states = propagateCowell(first.r, first.v, start, { ...flight, times }).states;
  const site: GroundSite = { lat: g.lat * DEG, lon: g.lon * DEG, height: g.height };

  let state = p.seed;
  const uniform = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state + 0.5) / 4294967296;
  };
  const normal = () => {
    const u1 = uniform(), u2 = uniform();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  const lines = [
    `# ${p.el.name ? p.el.name : 'object'}: example observations made by the app's own models, with noise`,
    `site ${g.name} ${g.lat} ${g.lon} ${g.height}`,
  ];
  const tai = utcToTai(start);
  const wanted = EXAMPLE_KINDS.filter((k) => kinds.includes(k));
  states.forEach((st, i) => {
    const utc = utcAfter(tai, times[i]);
    const at = siteAt(utc, site, flight.eop);
    const angles = observe('azimuth-elevation', false, st, at, FIELD).value;
    if (!(angles[1] > 10 * DEG)) return;
    const when = isoOf(utc, 0) + 'Z';
    for (const k of wanted) {
      if (k === 'azel') {
        const az = angles[0] / DEG + normal() * 0.006, e = angles[1] / DEG + normal() * 0.006;
        const written = p.apparent ? e + refraction(e * DEG) / DEG : e;
        lines.push(`${when} ${g.name} azel ${(((az % 360) + 360) % 360).toFixed(5)} ${written.toFixed(5)} 0.006 0.006`);
      } else if (k === 'range') {
        const value = observe('range', false, st, at, FIELD).value[0] / 1000 + normal() * 0.01;
        lines.push(`${when} ${g.name} range ${value.toFixed(4)} 0.01`);
      } else {
        const value = observe('range-rate', false, st, at, FIELD).value[0] / 1000 + normal() * 1e-5;
        lines.push(`${when} ${g.name} rate ${value.toFixed(7)} 0.00001`);
      }
    }
  });
  return { text: lines.join('\n') + '\n' };
}

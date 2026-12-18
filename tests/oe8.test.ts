/**
 * An orbit fitted to observations, as a job of the tools worker (OE-8 Task 4; docs/development/plan/S20-3B-OE8.md,
 * section 9): `determineOrbit`, `exampleObservations` and `parseTable` of src/orbit/oe-determine.ts, the words of
 * src/ui/orbit/oe8/verdict.ts (`verdictOf`, `onePass`, `misfit`), and the reply's check of `runOrbitTool`
 * (src/orbit/oe-tools-job.ts). Rows T1 to T13 of the task's acceptance set.
 *
 * The job adds no arithmetic of its own beyond units, sorting and step 8 of "What `determineOrbit` does": it is held
 * bit for bit to `determine` (src/astro/tools/determine.ts) called here on observations formed as the text writes
 * them (`setRows`, `tableRows` and `direct` below are steps 2, 3, 5, 6, 7 and 8, coded from the text). The app's
 * `refraction` is held to Orekit 13.1.9's `EarthStandardAtmosphereRefraction` at its defaults
 * (tests/fixtures/astro/tools/refraction/orekit-refraction.json, made by make_orekit_fixture.py beside it).
 *
 * The station is tests/fixtures/gp/iss.tle; MOLNIYA 2-14 and ITALSAT 2 are of tests/fixtures/sgp4/SGP4-VER.TLE.
 * J2 is degree 2 with nothing else on, full degree 20 with the Sun, the Moon, drag and radiation, and both have a
 * ratio of 0.01; jd is the set's epoch plus 0.1 d and the Earth-orientation table null. Bangkok, ChiangMai and Quito
 * are the example's three sites.
 *
 * Readings coded where the text allows two (agreed with the plan's author, 2026-12-18): `verdictOf` returns
 * { key, tone } with the raw tone of the text, and turning '' into 'weak' for one pass or a misfit is the panel's;
 * `kinds` holds only the kinds present; step 5's stable sort compares instants by their TAI difference; T7's pass is
 * the example's lines within 1,200 s of its first written time; T8 is written geometric (apparent false).
 * A case marked "from the text" pins a sentence of the task that no row names. T1's full case and T9 fly long arcs
 * with every force: those cases set their own time limits.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import refractionFixture from './fixtures/astro/tools/refraction/orekit-refraction.json';
import issText from './fixtures/gp/iss.tle?raw';
import verText from './fixtures/sgp4/SGP4-VER.TLE?raw';
import {
  determineOrbit, exampleObservations, parseTable, type Determination, type DetermineRequest, type ExampleRequest,
  type Residual, type ToolForces,
} from '../src/orbit/oe-determine';
import { misfit, onePass, verdictOf } from '../src/ui/orbit/oe8/verdict';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { refraction } from '../src/orbit/visibility';
import { parseTle, type ElementSet } from '../src/orbit/tle';
import { minutesSinceEpoch, satrecFrom, sgp4 } from '../src/orbit/sgp4';
import { eopAt, jd2, utcToTai, type Jd2 } from '../src/astro/base/time';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { ECSS_LEVELS } from '../src/astro/base/activity';
import { EARTH_ROTATION_RATE, framesAt, itrfToGcrfState, matT, matVec, type State } from '../src/astro/base/frames';
import { ecefFromGeodetic, enuBasis } from '../src/astro/base/geodesy';
import { propagateCowell, temeToGcrfState, type CowellOptions } from '../src/astro/propagate/core';
import { utcAfter } from '../src/astro/propagate/environment';
import { isoOf, parseIso } from '../src/astro/tools/calendar';
import { determine, type GroundSite, type Observation } from '../src/astro/tools/determine';
import { observe, type ObservingSite } from '../src/astro/tools/observe';

type Done = Extract<Determination, { status: 'done' }>;
type Refusal = { status: 'parse'; line: number; reason: string };
type Row = { utc: Jd2; obs: Omit<Observation, 't'> };

/**
 * Where this file was written (on a stand-in coded from the text) it took 121 s: T9's two runs 89 s, T1's full case 5.8 s
 * and its 72-hour case 6.1 s, T8 3.7 s, T11's first case 2.8 s, the rest about a second or less. Every case above a
 * second has this limit, for a slower or busier machine.
 */
const LONG = 240_000;
const RAD = Math.PI / 180;

// ---------------------------------------------------------------------------------------------------------------
// The element sets and the requests.

function read(line1: string, line2: string, name: string | null): ElementSet {
  const parsed = parseTle(line1, line2, name);
  if (parsed.problems.length || !parsed.elements) throw new Error(`a fixture line that does not parse: ${line1}`);
  return parsed.elements;
}
function station(): ElementSet {
  const lines = issText.split(/\r?\n/);
  return read(lines[1], lines[2], lines[0].trim());
}
function verSet(name: string): ElementSet {
  const lines = verText.split(/\r?\n/);
  const at = lines.findIndex((l) => l.includes(name));
  if (at < 0) throw new Error(`${name} is not in SGP4-VER.TLE`);
  return read(lines[at + 1], lines[at + 2].slice(0, 69), name);
}
const STATION = station();
const MOLNIYA = verSet('MOLNIYA 2-14');
const ITALSAT = verSet('ITALSAT 2');
const jdOf = (el: ElementSet): number => el.jdEpoch + el.jdEpochFrac + 0.1;

const J2: ToolForces = { degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01 };
const FULL: ToolForces = { degree: 20, sun: true, moon: true, drag: true, radiation: true, ratio: 0.01 };
const BANGKOK = { name: 'Bangkok', lat: 13.736, lon: 100.523, height: 10 };
const QUITO = { name: 'Quito', lat: -0.2, lon: -78.5, height: 2850 };

function setRequest(el: ElementSet, forces: ToolForces, hours: number, every: number, sigma: number): DetermineRequest {
  return { kind: 'determine', el, jd: jdOf(el), table: null, ...forces, source: { kind: 'set', hours, every, sigma } };
}
function tableRequest(text: string, apparent: boolean, forces: ToolForces = J2, el: ElementSet = STATION): DetermineRequest {
  return { kind: 'determine', el, jd: jdOf(el), table: null, ...forces, source: { kind: 'table', text, apparent } };
}
function exampleRequest(kinds: string[], seed: number, more: Partial<ExampleRequest> = {}): ExampleRequest {
  return {
    kind: 'observations', el: STATION, jd: jdOf(STATION), table: null, ...J2, site: { ...BANGKOK }, kinds, hours: 24,
    apparent: false, seed, ...more,
  };
}
const memo = <T>(f: () => T): (() => T) => { let v: T | undefined; return () => (v ??= f()); };
const example = (kinds: string[], seed: number, more: Partial<ExampleRequest> = {}): string =>
  exampleObservations(exampleRequest(kinds, seed, more)).text;
function done(d: Determination): Done {
  if (d.status !== 'done') throw new Error(`a refusal where a fit was expected: ${JSON.stringify(d)}`);
  return d;
}

// ---------------------------------------------------------------------------------------------------------------
// The job's steps, coded from the text.

const orientation: CowellOptions['eop'] = (utc) => eopAt(null, utc);
/** Step 2: the element set's state at a UTC instant, GCRF, or null on an SGP4 error. */
function stateAt(el: ElementSet, u: Jd2): State | null {
  const sat = satrecFrom(el);
  const r: number[] = [], v: number[] = [];
  if (sgp4(sat, minutesSinceEpoch(sat, u.a + u.b), r, v)) return null;
  return temeToGcrfState({ r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } }, u, orientation);
}
/** Step 3: the positions of a set. */
function setRows(el: ElementSet, jd: number, hours: number, every: number, sigma: number): Row[] {
  const u0 = parseIso(isoOf(jd2(jd), 0)), tai0 = utcToTai(u0);
  const rows: Row[] = [];
  for (let k = 0; k * every * 60 <= hours * 3600; k++) {
    const u = utcAfter(tai0, k * every * 60);
    const s = stateAt(el, u);
    if (!s) break;
    rows.push({ utc: u, obs: { kind: 'position', twoWay: false, site: -1, value: [s.r.x, s.r.y, s.r.z], sigma: [sigma, sigma, sigma] } });
  }
  return rows;
}
const words = (line: string): string[] => line.replace(/#.*$/, '').split(/[ \t,;]+/).filter((w) => w.length > 0);
/** "The table", for the regular tables this file writes: every site line and every observation, numbers turned by the text's products. */
function tableRows(text: string): { sites: GroundSite[]; names: string[]; rows: Row[] } {
  const sites: GroundSite[] = [], names: string[] = [], rows: Row[] = [];
  for (const line of text.split(/\r?\n/)) {
    const w = words(line);
    if (!w.length) continue;
    if (w[0].toLowerCase() === 'site') {
      names.push(w[1]);
      sites.push({ lat: Number(w[2]) * (Math.PI / 180), lon: Number(w[3]) * (Math.PI / 180), height: Number(w[4]) });
      continue;
    }
    const kind = w[2].toLowerCase();
    const n = kind === 'azel' ? 2 : kind === 'pos' ? 3 : 1;
    const unit = kind === 'azel' ? Math.PI / 180 : 1000;
    const numbers = w.slice(3).map(Number);
    rows.push({
      utc: parseIso(w[0]),
      obs: {
        kind: kind === 'azel' ? 'azimuth-elevation' : kind === 'pos' ? 'position' : kind.startsWith('range') ? 'range' : 'range-rate',
        twoWay: kind.endsWith('2'), site: kind === 'pos' ? -1 : names.indexOf(w[1]),
        value: numbers.slice(0, n).map((x) => x * unit), sigma: numbers.slice(n).map((x) => x * unit),
      },
    });
  }
  return { sites, names, rows };
}
/** Step 5's seconds by TAI from a to b. */
function secondsBetween(a: Jd2, b: Jd2): number {
  const ta = utcToTai(a), tb = utcToTai(b);
  return ((tb.a - ta.a) + (tb.b - ta.b)) * 86400;
}
/** Section 8's site at a UTC instant, as src/astro/tools/determine.ts's header writes it. */
function siteAt(utc: Jd2, g: GroundSite): ObservingSite {
  const f = framesAt(utc, orientation(utc));
  const { r: R, v: V } = itrfToGcrfState(f, { r: ecefFromGeodetic(g.lat, g.lon, g.height), v: { x: 0, y: 0, z: 0 } });
  const p = { x: f.gcrfToPef[6], y: f.gcrfToPef[7], z: f.gcrfToPef[8] }, w2 = EARTH_ROTATION_RATE * EARTH_ROTATION_RATE;
  const Rp = R.x * p.x + R.y * p.y + R.z * p.z;
  const toGcrf = matT(f.gcrfToItrf), e = enuBasis(g.lat, g.lon);
  return {
    r: R, v: V, a: { x: -w2 * (R.x - Rp * p.x), y: -w2 * (R.y - Rp * p.y), z: -w2 * (R.z - Rp * p.z) },
    east: matVec(toGcrf, e.east), north: matVec(toGcrf, e.north), up: matVec(toGcrf, e.up),
  };
}
/** Steps 5 to 8 on rows formed by step 3 or "The table", with `determine` called here. */
function direct(el: ElementSet, forces: ToolForces, rows: Row[], sites: GroundSite[], names: string[]): Determination {
  const tai = rows.map((r) => utcToTai(r.utc));
  const order = rows.map((_, i) => i).sort((i, j) => (tai[i].a - tai[j].a) + (tai[i].b - tai[j].b));
  const epoch = rows[order[0]].utc;
  const observations: Observation[] = order.map((i) => ({ ...rows[i].obs, t: secondsBetween(epoch, rows[i].utc) }));
  const span = Math.max(...observations.map((o) => o.t));
  const guess = stateAt(el, epoch);
  if (!guess) return { status: 'parse', line: 0, reason: 'sgp4' };
  const flight = {
    forces: {
      field: { degree: forces.degree, order: forces.degree === 20 ? 20 : 0 }, sun: forces.sun, moon: forces.moon, radiation: forces.radiation,
      drag: forces.drag ? { model: 'msis' as const, activity: ECSS_LEVELS.moderate } : null,
    },
    body: { mass: 1, dragArea: forces.ratio, srpArea: forces.ratio, cd: 2.2, cr: 1.3 },
    tolerance: span <= 24 * 3600 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  };
  const field = { gm: EGM2008_20.gm, radius: EGM2008_20.radius, j2: -Math.sqrt(5) * EGM2008_20.c[3] };
  const d = determine(epoch, guess, sites, observations, { flight, field });
  // Step 8.
  const R = [d.state.r.x, d.state.r.y, d.state.r.z], V = [d.state.v.x, d.state.v.y, d.state.v.z];
  const useFit = [...R, ...V].every(Number.isFinite);
  const r = useFit ? R : [guess.r.x, guess.r.y, guess.r.z], v = useFit ? V : [guess.v.x, guess.v.y, guess.v.z];
  const crossOf = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const c = crossOf(r, v);
  const nr = Math.hypot(r[0], r[1], r[2]), nc = Math.hypot(c[0], c[1], c[2]);
  const rh = [r[0] / nr, r[1] / nr, r[2] / nr], wh = [c[0] / nc, c[1] / nc, c[2] / nc];
  const m = [rh, crossOf(wh, rh), wh];
  const P = d.covariance;
  const sigmas: number[] = [];
  for (const o of [0, 3]) {
    for (let i = 0; i < 3; i++) {
      let s = 0;
      for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) s += m[i][j] * m[i][k] * P[(o + j) * 6 + o + k];
      sigmas.push(Math.sqrt(s));
    }
  }
  const dd = [R[0] - guess.r.x, R[1] - guess.r.y, R[2] - guess.r.z];
  const fromSet = [0, 1, 2].map((i) => m[i][0] * dd[0] + m[i][1] * dd[1] + m[i][2] * dd[2]);
  const t0 = utcToTai(epoch);
  const kinds: Record<string, number> = {};
  const residuals: Residual[] = observations.map((o, i) => {
    const base = { position: 'pos', 'azimuth-elevation': 'azel', range: 'range', 'range-rate': 'rate' }[o.kind];
    const kind = o.twoWay ? `${base}2` : base;
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    return {
      t: o.t, utc: isoOf(utcAfter(t0, o.t), 0), kind, site: o.site >= 0 ? names[o.site] : '',
      values: d.residuals[i].map((x, k) => x / o.sigma[k]),
    };
  });
  const all = residuals.flatMap((x) => x.values);
  let squares = 0;
  for (const x of all) squares += x * x;
  return {
    status: 'done', epoch: isoOf(epoch, 0), why: d.fit.why, steps: d.fit.steps, flights: d.flights, size: d.fit.size,
    condition: d.fit.condition, r: R, v: V, sigmas, fromSet, count: observations.length, kinds,
    sites: new Set(observations.map((o) => o.site).filter((s) => s >= 0)).size, rms: Math.sqrt(squares / all.length), residuals, span,
  };
}

/** The first place two values part, numbers compared by Object.is, or null. */
function parted(a: unknown, b: unknown, at = ''): string | null {
  if (typeof a === 'number' || typeof b === 'number') return Object.is(a, b) ? null : `${at}: ${String(a)} against ${String(b)}`;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return `${at}: arrays of other lengths`;
    for (let i = 0; i < a.length; i++) { const p = parted(a[i], b[i], `${at}[${i}]`); if (p) return p; }
    return null;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
    if (ka.join() !== kb.join()) return `${at}: keys ${ka.join()} against ${kb.join()}`;
    for (const k of ka) { const p = parted((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`); if (p) return p; }
    return null;
  }
  return a === b ? null : `${at}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`;
}
const expectSame = (a: unknown, b: unknown) => expect(parted(a, b)).toBeNull();
const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The example's header lines and its observation lines. */
function split(text: string): { head: string[]; lines: string[] } {
  const all = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return { head: all.filter((l) => l.startsWith('#') || /^site\s/i.test(l)), lines: all.filter((l) => !l.startsWith('#') && !/^site\s/i.test(l)) };
}
/** The example's lines within 1,200 s of its first written time, under its header. */
function firstPass(text: string): string {
  const { head, lines } = split(text);
  const t0 = parseIso(words(lines[0])[0]);
  return [...head, ...lines.filter((l) => secondsBetween(t0, parseIso(words(l)[0])) < 1200)].join('\n');
}

// ---------------------------------------------------------------------------------------------------------------

describe('T1: positions from an element set, against determine called directly', () => {
  const cases: [string, ElementSet, ToolForces, number, number, number][] = [
    ['the station, J2, 6 h every 10 min', STATION, J2, 6, 10, 1000],
    ['the station, full, 6 h every 10 min', STATION, FULL, 6, 10, 1000],
    ['MOLNIYA 2-14, J2, 24 h every 30 min', MOLNIYA, J2, 24, 30, 1000],
    ['ITALSAT 2, J2, 24 h every 30 min', ITALSAT, J2, 24, 30, 1000],
    // From the text: a span above 24 h is flown with a tolerance of 1e-9.
    ['from the text: the station, J2, 72 h every 30 min', STATION, J2, 72, 30, 1000],
  ];
  for (const [name, el, forces, hours, every, sigma] of cases) {
    it(name, () => {
      const p = setRequest(el, forces, hours, every, sigma);
      const reply = done(determineOrbit(p));
      const rows = setRows(el, p.jd, hours, every, sigma);
      expect(rows.length).toBe(1 + hours * 60 / every);
      expectSame(reply, direct(el, forces, rows, [], []));
      expect(reply.count).toBe(1 + hours * 60 / every);
      expect(reply.kinds).toEqual({ pos: 1 + hours * 60 / every });
      expect(reply.sites).toBe(0);
      expect(reply.epoch).toBe(isoOf(jd2(p.jd), 0));
      expect(['converged', 'floor', 'stalled', 'steps']).toContain(reply.why);
      expect([...reply.r, ...reply.v, ...reply.sigmas, ...reply.fromSet].every(Number.isFinite)).toBe(true);
    }, LONG);
  }
  it('from the text: the epoch shown is jd rounded to the whole second, and the instant fitted', () => {
    const p = setRequest(STATION, J2, 6, 30, 1000);
    const whole = parseIso(isoOf(jd2(p.jd), 0)), jd = whole.a + whole.b;
    const a = done(determineOrbit({ ...p, jd: jd + 0.4 / 86400 })), b = done(determineOrbit({ ...p, jd: jd - 0.4 / 86400 }));
    expectSame(a, b);
    expect(a.epoch).toBe(isoOf(whole, 0));
    const c = done(determineOrbit({ ...p, jd: jd + 0.6 / 86400 }));
    expect(c.epoch).toBe(isoOf(utcAfter(utcToTai(whole), 1), 0));
    expect(a.residuals).toHaveLength(13);
    a.residuals.forEach((x, k) => expect(Math.abs(x.t - k * 1800)).toBeLessThanOrEqual(1e-6));
    expect(a.residuals[1].utc).toBe(isoOf(utcAfter(utcToTai(parseIso(a.epoch)), 1800), 0));
  });
  it('from the text: the axes, the sigmas and the offset are the fitted state\'s radial, along-track and cross-track', () => {
    const reply = done(determineOrbit(setRequest(STATION, J2, 6, 10, 1000)));
    // With a 1 km scatter about SGP4's own motion the along-track sigma is the largest and every one is under 1 km.
    expect(reply.sigmas[1]).toBeGreaterThan(reply.sigmas[0]);
    expect(Math.max(...reply.sigmas.slice(0, 3))).toBeLessThan(1000);
    expect(Math.hypot(...reply.fromSet)).toBeLessThan(2000);
  });
});

describe('T2: a table, parsed and fitted, against determine called directly', () => {
  const base = memo(() => example(['azel', 'range'], 1));
  function check(text: string) {
    const parsed = parseTable(text, false);
    const own = tableRows(text);
    expect(parsed.status).toBe('ok');
    if (parsed.status !== 'ok') return;
    expectSame(parsed.sites, own.sites);
    expect(parsed.names).toEqual(own.names);
    expectSame(parsed.rows, own.rows);
    const reply = done(determineOrbit(tableRequest(text, false)));
    expectSame(reply, direct(STATION, J2, own.rows, own.sites, own.names));
    return reply;
  }
  it('the example of the station from Bangkok, angles and range, seed 1', () => {
    const reply = check(base()) as Done;
    expect(reply.sites).toBe(1);
    expect(Object.keys(reply.kinds).sort()).toEqual(['azel', 'range']);
    expect(reply.kinds.azel).toBe(reply.kinds.range);
    expect(reply.residuals.every((x) => x.site === 'Bangkok')).toBe(true);
  }, LONG);
  it('with a second site: Quito\'s lines under a second site line, out of time order', () => {
    const quito = split(example(['azel', 'range'], 2, { site: { ...QUITO } }));
    expect(quito.lines.length).toBeGreaterThan(0);
    const text = `${base()}\nsite Quito -0.2 -78.5 2850\n${quito.lines.join('\n')}\n`;
    const reply = check(text) as Done;
    expect(reply.sites).toBe(2);
    expect(new Set(reply.residuals.map((x) => x.site))).toEqual(new Set(['Bangkok', 'Quito']));
    expect(reply.residuals.every((x, i) => i === 0 || x.t >= reply.residuals[i - 1].t)).toBe(true);
  }, LONG);
  it('with range2, rate2 and pos lines added', () => {
    const { lines } = split(base());
    const rates = split(example(['rate'], 3)).lines.slice(0, 6).map((l) => l.replace(' rate ', ' rate2 '));
    const ranges = lines.filter((l) => l.includes(' range ')).slice(0, 6).map((l) => l.replace(' range ', ' RANGE2 '));
    const pos = [600, 1800, 3000].map((s) => {
      const u = utcAfter(utcToTai(parseIso(words(lines[0])[0])), s);
      const st = stateAt(STATION, u) as State;
      return `${isoOf(u, 0)} - pos ${(st.r.x / 1000).toFixed(4)} ${(st.r.y / 1000).toFixed(4)} ${(st.r.z / 1000).toFixed(4)} 1 1 1`;
    });
    const reply = check(`${base()}\n${ranges.join('\n')}\n${rates.join('\n')}\n${pos.join('\n')}\n`) as Done;
    expect(reply.kinds).toEqual({ azel: lines.length / 2, range: lines.length / 2, range2: 6, rate2: 6, pos: 3 });
    expect(reply.residuals.filter((x) => x.kind === 'pos').every((x) => x.site === '' && x.values.length === 3)).toBe(true);
    expect(reply.sites).toBe(1);
  });
  it('from the text: a stable sort by instant; the epoch is the earliest; lines of one instant keep their order', () => {
    const { head, lines } = split(base());
    // The last instant's two lines first, and the range before the angles at the first instant.
    const moved = [...lines.slice(-2), lines[1], lines[0], ...lines.slice(2, -2)];
    const text = [...head, ...moved].join('\n');
    const reply = check(text) as Done;
    expect(reply.epoch).toBe(words(lines[0])[0].replace('Z', ''));
    expect(reply.residuals.slice(0, 2).map((x) => x.kind)).toEqual(['range', 'azel']);
    expect(reply.residuals.slice(-2).map((x) => x.kind)).toEqual(['azel', 'range']);
    expect(reply.span).toBe(reply.residuals.at(-1)?.t);
  });
  it('from the text: separators, comments, any case of site and kind, and a time without its Z', () => {
    const text = [
      '# a comment line', '', 'SITE Bangkok, 13.736; 100.523\t10   # trailing comment',
      '2026-09-26T14:53:46 Bangkok AZEL 312.28825;10.78050,0.006 0.006',
      '2026-09-26T14:54:46Z\tBangkok\tRange\t1046.3524\t0.01',
    ].join('\r\n');
    const parsed = parseTable(text, false);
    expect(parsed.status).toBe('ok');
    if (parsed.status !== 'ok') return;
    expect(parsed.names).toEqual(['Bangkok']);
    expectSame(parsed.sites, [{ lat: 13.736 * (Math.PI / 180), lon: 100.523 * (Math.PI / 180), height: 10 }]);
    expectSame(parsed.rows.map((r) => r.obs), [
      { kind: 'azimuth-elevation', twoWay: false, site: 0, value: [312.28825 * (Math.PI / 180), 10.7805 * (Math.PI / 180)], sigma: [0.006 * (Math.PI / 180), 0.006 * (Math.PI / 180)] },
      { kind: 'range', twoWay: false, site: 0, value: [1046.3524 * 1000], sigma: [0.01 * 1000] },
    ]);
    expectSame(parsed.rows.map((r) => r.utc), [parseIso('2026-09-26T14:53:46'), parseIso('2026-09-26T14:54:46')]);
  });
  it('from the text: site names are compared as written, a longitude of any finite value, a latitude of 90', () => {
    const parsed = parseTable('site a 90 400 0\nsite A -90 -1000 -5\n2026-09-26T14:54:46 A range 1000 0.01\n', false);
    expect(parsed.status).toBe('ok');
    if (parsed.status !== 'ok') return;
    expect(parsed.names).toEqual(['a', 'A']);
    expect(parsed.rows[0].obs.site).toBe(1);
    expectSame(parsed.sites[0], { lat: 90 * (Math.PI / 180), lon: 400 * (Math.PI / 180), height: 0 });
  });
  it('from the text: sites counts the sites the observations name, not the site lines', () => {
    const text = `site Unused 50 10 0\n${base()}\nsite Other 0 0 0\n`;
    const reply = check(text) as Done;
    expect(reply.sites).toBe(1);
  });
  it('from the text: a position\'s site word is read and not checked; its values are GCRF km', () => {
    const parsed = parseTable('2026-09-26T14:54:46 nowhere pos 1 2 3 0.5 0.5 0.5\n', false);
    expect(parsed.status).toBe('ok');
    if (parsed.status !== 'ok') return;
    expect(parsed.sites).toEqual([]);
    expectSame(parsed.rows[0].obs, { kind: 'position', twoWay: false, site: -1, value: [1000, 2000, 3000], sigma: [500, 500, 500] });
  });
});

describe('T3 to T5: apparent elevations and the app\'s refraction', () => {
  it('T3: angles written apparent and read apparent fit within 0.5 m of the same written geometric; read geometric, over 500 m away', () => {
    const apparent = example(['azel'], 7, { apparent: true }), geometric = example(['azel'], 7);
    const a = done(determineOrbit(tableRequest(apparent, true)));
    const g = done(determineOrbit(tableRequest(geometric, false)));
    const wrong = done(determineOrbit(tableRequest(apparent, false)));
    expect(distance(a.r, g.r)).toBeLessThanOrEqual(0.5);
    expect(distance(wrong.r, g.r)).toBeGreaterThan(500);
    // The written apparent elevations are the geometric ones raised by the app's refraction (to the 5 decimals written).
    const ea = split(apparent).lines.map((l) => Number(words(l)[4])), eg = split(geometric).lines.map((l) => Number(words(l)[4]));
    expect(ea.length).toBe(eg.length);
    ea.forEach((e, i) => expect(Math.abs(e - eg[i] - refraction(eg[i] * RAD) / RAD)).toBeLessThanOrEqual(2e-5));
  }, LONG);
  it('T4: the ten iterates invert the refraction: |e + refraction(e) - e_a| at most 1e-9 rad from -1 to 90 deg by 0.01 deg', () => {
    const lines = ['site S 0 0 0'];
    for (let k = -100; k <= 9000; k++) lines.push(`2026-09-26T00:00:00 S azel 10 ${(k / 100).toFixed(2)} 0.006 0.006`);
    const parsed = parseTable(lines.join('\n'), true);
    expect(parsed.status).toBe('ok');
    if (parsed.status !== 'ok') return;
    expect(parsed.rows.length).toBe(9101);
    let worst = 0;
    parsed.rows.forEach((row, i) => {
      const ea = Number(words(lines[i + 1])[4]) * (Math.PI / 180), e = row.obs.value[1];
      expect(row.obs.value[0]).toBe(10 * (Math.PI / 180));
      expect(row.obs.sigma).toEqual([0.006 * (Math.PI / 180), 0.006 * (Math.PI / 180)]);
      worst = Math.max(worst, Math.abs(e + refraction(e) - ea));
    });
    expect(worst).toBeLessThanOrEqual(1e-9);
    // Read geometric, the same lines are the written numbers turned by the product.
    const plain = parseTable(lines.join('\n'), false);
    if (plain.status !== 'ok') throw new Error('refused');
    plain.rows.forEach((row, i) => expect(row.obs.value[1]).toBe(Number(words(lines[i + 1])[4]) * (Math.PI / 180)));
  });
  it('T5: the app\'s refraction is Orekit\'s EarthStandardAtmosphereRefraction at its defaults, to 1e-12 relative', () => {
    const f = refractionFixture as { model: { pressurePa: number; temperatureK: number }; rows: { degrees: number; elevation: number; refraction: number }[] };
    expect(f.model).toMatchObject({ pressurePa: 101000, temperatureK: 283 });
    expect(f.rows.length).toBe(206);
    expect(f.rows[0].degrees).toBe(-1);
    expect(f.rows.at(-1)?.degrees).toBe(89.8);
    for (let k = 0; k <= 200; k++) expect(f.rows.some((r) => r.degrees === k / 10)).toBe(true);
    for (const row of f.rows) {
      expect(row.refraction).toBeGreaterThan(0);
      expect(Math.abs(refraction(row.elevation) - row.refraction) / row.refraction).toBeLessThanOrEqual(1e-12);
    }
  });
});

describe('T6: the refusals of a table', () => {
  const good = memo(() => firstPass(example(['azel', 'range'], 1)));
  const goodReply = memo(() => determineOrbit(tableRequest(good(), false)));
  const T = '2026-09-26T14:53:46';
  const OK = `${T} BKK range 1000 0.01`;
  /** The bad line is line 5, after a blank line, a comment, the site line and a line of spaces; a good line follows it. */
  const table = (bad: string) => ['', '# observations', 'site BKK 13.736 100.523 10', '  \t ', bad, OK].join('\n');
  const cases: [string, string][] = [
    ['site X 1 2', 'site'], ['site X 1 2 3 4', 'site'], ['site 1 2 3', 'site'], ['Site X a 2 3', 'site'],
    ['site X 1 b 3', 'site'], ['site X 1 2 c', 'site'], ['site X 90.5 0 0', 'site'], ['site X -91 0 0', 'site'],
    ['site X Infinity 0 0', 'site'],
    ['site BKK 0 0 0', 'site-twice'],
    ['yesterday BKK range 1000 0.01', 'time'], ['2026-13-01T00:00:00 BKK range 1000 0.01', 'time'],
    ['2026-09-26 14:53:46 BKK range 1000 0.01', 'time'], ['2026-09-26T23:59:60 BKK range 1000 0.01', 'time'],
    [`${T} BKK range 1000 x`, 'number'], [`${T} BKK range NaN 0.01`, 'number'], [`${T} BKK azel 1 2 0.1 Infinity`, 'number'],
    [`${T} BKK range 1000`, 'values'], [`${T} BKK azel 1 2 0.006`, 'values'], [`${T} BKK range 1000 0`, 'values'],
    [`${T} BKK range 1000 -0.01`, 'values'], [`${T} - pos 1 2 3 1 1`, 'values'], [`${T} BKK rate2 1 0.01 0.01`, 'values'],
    [`${T} QUITO range 1000 0.01`, 'unknown-site'], [`${T} bkk range 1000 0.01`, 'unknown-site'],
    [`${T} BKK angles 1 2 0.1 0.1`, 'kind'], [`${T} BKK`, 'kind'], [T, 'kind'], [`${T} BKK range3 1000 0.01`, 'kind'],
    // The order of a line's checks: time, number, kind, values, unknown-site.
    ['later BKK foo x', 'time'], [`${T} BKK foo x`, 'number'], [`${T} BKK foo 1 2`, 'kind'], [`${T} QUITO range 1000`, 'values'],
    [`${T} QUITO range -1 0`, 'values'],
  ];
  for (const [bad, reason] of cases) {
    it(`${reason}: "${bad}"`, () => {
      const first = goodReply();
      const refusal: Refusal = { status: 'parse', line: 5, reason };
      expect(parseTable(table(bad), false)).toEqual(refusal);
      expect(determineOrbit(tableRequest(table(bad), false))).toEqual(refusal);
      expect(determineOrbit(tableRequest(table(bad).replace(/\n/g, '\r\n'), true))).toEqual(refusal);
      expectSame(determineOrbit(tableRequest(good(), false)), first);
    });
  }
  it('empty: no observation read gives line 0', () => {
    for (const text of ['', '\n\n', '# only a comment', 'site BKK 13.736 100.523 10\n# nothing else\n']) {
      expect(parseTable(text, false)).toEqual({ status: 'parse', line: 0, reason: 'empty' });
      expect(determineOrbit(tableRequest(text, false))).toEqual({ status: 'parse', line: 0, reason: 'empty' });
    }
  });
  it('the first bad line is the one named, the later ones unread', () => {
    const text = ['site BKK 13.736 100.523 10', OK, `${T} QUITO range 1000 0.01`, 'site X 1 2'].join('\n');
    expect(parseTable(text, false)).toEqual({ status: 'parse', line: 3, reason: 'unknown-site' });
    // A site named after the line that uses it does not count.
    expect(parseTable([OK.replace('BKK', 'Q'), 'site Q 0 0 0'].join('\n'), false)).toEqual({ status: 'parse', line: 1, reason: 'unknown-site' });
  });
});

describe('T7: one pass of the station from Bangkok, seed 11, J2', () => {
  const cases: [string, string[], string, boolean | null][] = [
    ['angles', ['azel'], 'ok', true], ['range', ['range'], 'notOrbit', null], ['rate', ['rate'], 'notOrbit', null],
    ['range and rate', ['range', 'rate'], 'notOrbit', null], ['angles and range', ['azel', 'range'], 'ok', true],
  ];
  for (const [name, kinds, key, pass] of cases) {
    it(`${name}: ${key}${pass ? ' with one pass' : ''}`, () => {
      const text = firstPass(example(kinds, 11));
      const reply = done(determineOrbit(tableRequest(text, false)));
      expect(reply.sites).toBe(1);
      expect(reply.span).toBeLessThan(1200);
      expect(verdictOf(reply)).toEqual({ key, tone: key === 'ok' ? '' : 'bad' });
      if (pass !== null) expect(onePass(reply)).toBe(pass);
      expect(misfit(reply)).toBe(false);
    });
  }
});

describe('T8: the example\'s noise, angles and range from Bangkok, seeds 1 to 10, J2', () => {
  it('every line parses, every written elevation is above 9.95 deg, and each fit\'s RMS is 0.6 to 1.4', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const text = example(['azel', 'range'], seed);
      const { head, lines } = split(text);
      expect(head).toEqual([`# ${STATION.name}: example observations made by the app's own models, with noise`, 'site Bangkok 13.736 100.523 10']);
      const parsed = parseTable(text, false);
      expect(parsed.status).toBe('ok');
      if (parsed.status !== 'ok') return;
      expect(parsed.rows.length).toBe(lines.length);
      for (const [i, line] of lines.entries()) {
        const w = words(line);
        expect(w[0]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
        expect(w[1]).toBe('Bangkok');
        expect(w[2]).toBe(i % 2 === 0 ? 'azel' : 'range');
        if (w[2] === 'azel') {
          expect(w.slice(3)).toHaveLength(4);
          expect(w[3]).toMatch(/^\d+\.\d{5}$/);
          expect(w[4]).toMatch(/^\d+\.\d{5}$/);
          expect(Number(w[3])).toBeLessThanOrEqual(360);
          expect(Number(w[4])).toBeGreaterThan(9.95);
          expect(w.slice(5)).toEqual(['0.006', '0.006']);
        } else {
          expect(w[3]).toMatch(/^\d+\.\d{4}$/);
          expect(w[4]).toBe('0.01');
        }
      }
      const reply = done(determineOrbit(tableRequest(text, false)));
      expect(reply.rms).toBeGreaterThanOrEqual(0.6);
      expect(reply.rms).toBeLessThanOrEqual(1.4);
    }
  }, LONG);
  it('from the text: each written value is the app\'s own model at its written time, within six sigmas of the noise', () => {
    const p = exampleRequest(['azel', 'range', 'rate'], 5);
    const { lines } = split(exampleObservations(p).text);
    const start = parseIso(isoOf(jd2(p.jd), 0));
    const s0 = stateAt(STATION, start) as State;
    const field = { gm: EGM2008_20.gm, radius: EGM2008_20.radius, j2: -Math.sqrt(5) * EGM2008_20.c[3] };
    const g = { lat: BANGKOK.lat * (Math.PI / 180), lon: BANGKOK.lon * (Math.PI / 180), height: BANGKOK.height };
    const times = [...new Set(lines.map((l) => Math.round(secondsBetween(start, parseIso(words(l)[0])))))];
    const run = propagateCowell(s0.r, s0.v, start, {
      forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
      body: { mass: 1, dragArea: 0.01, srpArea: 0.01, cd: 2.2, cr: 1.3 }, tolerance: 1e-11, recordShadow: false, eop: orientation, times,
    });
    expect(run.states).toHaveLength(times.length);
    let worst = 0;
    for (const l of lines) {
      const w = words(l), t = Math.round(secondsBetween(start, parseIso(w[0])));
      const sat = run.states[times.indexOf(t)], site = siteAt(utcAfter(utcToTai(start), t), g);
      if (w[2] === 'azel') {
        const [az, el] = observe('azimuth-elevation', false, sat, site, field).value;
        const daz = ((Number(w[3]) - az / RAD) % 360 + 540) % 360 - 180;
        worst = Math.max(worst, Math.abs(daz) / 0.006, Math.abs(Number(w[4]) - el / RAD) / 0.006);
      } else if (w[2] === 'range') {
        worst = Math.max(worst, Math.abs(Number(w[3]) - observe('range', false, sat, site, field).value[0] / 1000) / 0.01);
      } else {
        worst = Math.max(worst, Math.abs(Number(w[3]) - observe('range-rate', false, sat, site, field).value[0] / 1000) / 1e-5);
      }
    }
    expect(worst).toBeLessThanOrEqual(6);
  });
  it('from the text: the noise of each written number is of its sigma (seeds 1 to 5: the RMS of written less model over sigma, 0.7 to 1.3 for each)', () => {
    const field = { gm: EGM2008_20.gm, radius: EGM2008_20.radius, j2: -Math.sqrt(5) * EGM2008_20.c[3] };
    const g = { lat: BANGKOK.lat * (Math.PI / 180), lon: BANGKOK.lon * (Math.PI / 180), height: BANGKOK.height };
    const sums = { azimuth: [0, 0], elevation: [0, 0], range: [0, 0], rate: [0, 0] };
    const add = (k: keyof typeof sums, z: number) => { sums[k][0] += z * z; sums[k][1] += 1; };
    for (let seed = 1; seed <= 5; seed++) {
      const p = exampleRequest(['azel', 'range', 'rate'], seed);
      const { lines } = split(exampleObservations(p).text);
      const start = parseIso(isoOf(jd2(p.jd), 0));
      const s0 = stateAt(STATION, start) as State;
      const times = [...new Set(lines.map((l) => Math.round(secondsBetween(start, parseIso(words(l)[0])))))];
      const run = propagateCowell(s0.r, s0.v, start, {
        forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
        body: { mass: 1, dragArea: 0.01, srpArea: 0.01, cd: 2.2, cr: 1.3 }, tolerance: 1e-11, recordShadow: false, eop: orientation, times,
      });
      for (const l of lines) {
        const w = words(l), t = Math.round(secondsBetween(start, parseIso(w[0])));
        const sat = run.states[times.indexOf(t)], site = siteAt(utcAfter(utcToTai(start), t), g);
        if (w[2] === 'azel') {
          const [az, el] = observe('azimuth-elevation', false, sat, site, field).value;
          add('azimuth', (((Number(w[3]) - az / RAD) % 360 + 540) % 360 - 180) / 0.006);
          add('elevation', (Number(w[4]) - el / RAD) / 0.006);
        } else if (w[2] === 'range') add('range', (Number(w[3]) - observe('range', false, sat, site, field).value[0] / 1000) / 0.01);
        else add('rate', (Number(w[3]) - observe('range-rate', false, sat, site, field).value[0] / 1000) / 1e-5);
      }
    }
    for (const [, [squares, n]] of Object.entries(sums)) {
      expect(n).toBeGreaterThanOrEqual(50);
      expect(Math.sqrt(squares / n)).toBeGreaterThanOrEqual(0.7);
      expect(Math.sqrt(squares / n)).toBeLessThanOrEqual(1.3);
    }
  }, LONG);
  it('from the text: a rate is written with 7 decimals and its sigma 0.00001; the seed changes the noise, not the instants', () => {
    const a = split(example(['rate'], 1)).lines, b = split(example(['rate'], 2)).lines;
    expect(a.length).toBe(b.length);
    expect(a.every((l) => /^\S+ Bangkok rate -?\d+\.\d{7} 0\.00001$/.test(l))).toBe(true);
    expect(a.map((l) => words(l)[0])).toEqual(b.map((l) => words(l)[0]));
    expect(a).not.toEqual(b);
    // The kinds in the order azel, range, rate whatever the request's order.
    const c = split(example(['rate', 'azel', 'range'], 1)).lines;
    expect(c.slice(0, 3).map((l) => words(l)[2])).toEqual(['azel', 'range', 'rate']);
  });
  it('from the text: the written times are whole seconds a minute apart from jd rounded to the second; the header names "object" without a name', () => {
    const p = exampleRequest(['range'], 1, { el: { ...STATION, name: null } });
    const { head, lines } = split(exampleObservations(p).text);
    expect(head[0]).toBe('# object: example observations made by the app\'s own models, with noise');
    const start = parseIso(isoOf(jd2(p.jd), 0));
    for (const l of lines) {
      const s = secondsBetween(start, parseIso(words(l)[0]));
      expect(Math.abs(s / 60 - Math.round(s / 60))).toBeLessThan(1e-6);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(86400);
    }
  });
});

describe('T9: positions from the station\'s set over 72 h with every force', () => {
  it('1 sigma 1,000 m: \'ok\' or \'small\' and no misfit; 100 m: a misfit', () => {
    const a = done(determineOrbit(setRequest(STATION, FULL, 72, 10, 1000)));
    expect(['ok', 'small']).toContain(verdictOf(a).key);
    expect(misfit(a)).toBe(false);
    const b = done(determineOrbit(setRequest(STATION, FULL, 72, 10, 100)));
    expect(misfit(b)).toBe(true);
  }, LONG);
});

describe('T10: the words on replies made here', () => {
  const after = (x: number): number => {
    const view = new DataView(new ArrayBuffer(8));
    view.setFloat64(0, x);
    view.setBigUint64(0, view.getBigUint64(0) + (x >= 0 ? 1n : -1n));
    return view.getFloat64(0);
  };
  const reply = (more: Partial<Done> = {}): Done => ({
    status: 'done', epoch: '2026-09-26T12:00:00', why: 'converged', steps: 4, flights: 100, size: 1e-9, condition: 10,
    r: [7e6, 0, 0], v: [0, 7.5e3, 0], sigmas: [10, 20, 30, 0.1, 0.1, 0.1], fromSet: [1, 2, 3], count: 1, kinds: { range: 1 },
    sites: 2, rms: 1, residuals: [{ t: 0, utc: '2026-09-26T12:00:00', kind: 'range', site: 'A', values: [1] }], span: 86400, ...more,
  });
  it('the ends of the fit', () => {
    for (const why of ['model', 'few', 'input']) expect(verdictOf(reply({ why }))).toEqual({ key: why, tone: 'bad' });
    for (const why of ['converged', 'floor']) expect(verdictOf(reply({ why, size: 5 }))).toEqual({ key: 'ok', tone: '' });
    for (const why of ['stalled', 'steps']) {
      expect(verdictOf(reply({ why, size: 0.1 }))).toEqual({ key: 'small', tone: '' });
      expect(verdictOf(reply({ why, size: 0 }))).toEqual({ key: 'small', tone: '' });
      expect(verdictOf(reply({ why, size: after(0.1) }))).toEqual({ key: 'unsettled', tone: 'weak' });
      expect(verdictOf(reply({ why, size: NaN }))).toEqual({ key: 'unsettled', tone: 'weak' });
    }
    expect(verdictOf(reply({ why: 'stopped', size: 0 }))).toEqual({ key: 'unsettled', tone: 'weak' });
    // 'model', 'few' and 'input' come first, whatever the sigmas.
    expect(verdictOf(reply({ why: 'few', sigmas: [NaN, NaN, NaN, NaN, NaN, NaN] }))).toEqual({ key: 'few', tone: 'bad' });
  });
  it('the position sigma: the largest of the first three, at or under 1e5 m', () => {
    for (const i of [0, 1, 2]) {
      const s = [10, 20, 30, 0.1, 0.1, 0.1];
      s[i] = 1e5;
      expect(verdictOf(reply({ sigmas: s.slice() })).key).toBe('ok');
      s[i] = after(1e5);
      expect(verdictOf(reply({ sigmas: s.slice() }))).toEqual({ key: 'notOrbit', tone: 'bad' });
      s[i] = NaN;
      expect(verdictOf(reply({ sigmas: s.slice() }))).toEqual({ key: 'notOrbit', tone: 'bad' });
      s[i] = Infinity;
      expect(verdictOf(reply({ sigmas: s.slice() }))).toEqual({ key: 'notOrbit', tone: 'bad' });
    }
    // The velocity sigmas are not read; the root of the sum of the variances is not the measure.
    expect(verdictOf(reply({ sigmas: [6e4, 6e4, 6e4, 1e9, NaN, 1e9] })).key).toBe('ok');
    expect(verdictOf(reply({ why: 'stalled', size: 0.05, sigmas: [1, after(1e5), 1, 0, 0, 0] })).key).toBe('notOrbit');
  });
  it('one pass: one site and a span under 1,800 s', () => {
    expect(onePass(reply({ sites: 1, span: 1800 }))).toBe(false);
    expect(onePass(reply({ sites: 1, span: 1799.999999 }))).toBe(true);
    expect(onePass(reply({ sites: 1, span: 0 }))).toBe(true);
    expect(onePass(reply({ sites: 2, span: 0 }))).toBe(false);
    expect(onePass(reply({ sites: 0, span: 0 }))).toBe(false);
    expect(onePass(reply({ sites: 1, span: NaN }))).toBe(false);
  });
  it('the misfit: an RMS above 2 when the tone is not \'bad\'', () => {
    expect(misfit(reply({ rms: 2 }))).toBe(false);
    expect(misfit(reply({ rms: after(2) }))).toBe(true);
    expect(misfit(reply({ rms: NaN }))).toBe(false);
    expect(misfit(reply({ rms: Infinity }))).toBe(true);
    expect(misfit(reply({ why: 'stalled', size: 0.05, rms: 3 }))).toBe(true);
    expect(misfit(reply({ why: 'stopped', rms: 3 }))).toBe(true);
    expect(misfit(reply({ why: 'model', rms: 3 }))).toBe(false);
    expect(misfit(reply({ sigmas: [1e6, 1, 1, 1, 1, 1], rms: 3 }))).toBe(false);
    expect(misfit(reply({ sigmas: [NaN, 1, 1, 1, 1, 1], rms: 3 }))).toBe(false);
    expect(misfit(reply({ rms: 3, sites: 1, span: 10 }))).toBe(true);
  });
  it('from the text: the words read the reply and change nothing in it', () => {
    const d = reply();
    const copy = structuredClone(d);
    verdictOf(d); onePass(d); misfit(d);
    expect(d).toEqual(copy);
  });
});

describe('T11: refusals of the settings', () => {
  const goodSet = (): DetermineRequest => setRequest(STATION, J2, 6, 30, 1000);
  const goodTable = memo(() => firstPass(example(['azel'], 11)));
  const goodExample = (): ExampleRequest => exampleRequest(['azel', 'range'], 1);
  const setReply = memo(() => determineOrbit(goodSet()));
  const tableReply = memo(() => determineOrbit(tableRequest(goodTable(), false)));
  const exampleReply = memo(() => exampleObservations(goodExample()));
  const bad = <T,>(p: T, more: Record<string, unknown>): T => ({ ...p, ...more });
  const forces: [string, Record<string, unknown>][] = [
    ['degree 1', { degree: 1 }], ['degree 3', { degree: 3 }], ['degree 21', { degree: 21 }], ['degree \'2\'', { degree: '2' }],
    ['degree NaN', { degree: NaN }], ['ratio 0.03', { ratio: 0.03 }], ['ratio \'0.01\'', { ratio: '0.01' }], ['ratio 0', { ratio: 0 }],
    ['jd NaN', { jd: NaN }], ['jd Infinity', { jd: Infinity }],
  ];
  it('step 1, a set', () => {
    const first = setReply();
    const sources: [string, unknown][] = [
      ['hours 12', { kind: 'set', hours: 12, every: 30, sigma: 1000 }], ['hours 168', { kind: 'set', hours: 168, every: 30, sigma: 1000 }],
      ['every 15', { kind: 'set', hours: 6, every: 15, sigma: 1000 }], ['every 1', { kind: 'set', hours: 6, every: 1, sigma: 1000 }],
      ['sigma 0', { kind: 'set', hours: 6, every: 30, sigma: 0 }], ['sigma -1', { kind: 'set', hours: 6, every: 30, sigma: -1 }],
      ['sigma NaN', { kind: 'set', hours: 6, every: 30, sigma: NaN }], ['sigma Infinity', { kind: 'set', hours: 6, every: 30, sigma: Infinity }],
      ['another kind', { kind: 'file', hours: 6, every: 30, sigma: 1000 }],
    ];
    for (const [name, more] of [...forces, ...sources.map(([n, s]) => [n, { source: s }] as [string, Record<string, unknown>])]) {
      expect(() => determineOrbit(bad(goodSet(), more)), name).toThrowError(new Error('Invalid settings'));
      expectSame(determineOrbit(goodSet()), first);
    }
  }, LONG);
  it('step 1, a table; and jd is not read beyond the check', () => {
    const first = tableReply();
    const p = tableRequest(goodTable(), false);
    const sources: [string, unknown][] = [
      ['text null', { kind: 'table', text: null, apparent: false }], ['text 5', { kind: 'table', text: 5, apparent: false }],
      ['apparent \'true\'', { kind: 'table', text: goodTable(), apparent: 'true' }], ['apparent 1', { kind: 'table', text: goodTable(), apparent: 1 }],
      ['apparent missing', { kind: 'table', text: goodTable() }],
    ];
    for (const [name, more] of [...forces, ...sources.map(([n, s]) => [n, { source: s }] as [string, Record<string, unknown>])]) {
      expect(() => determineOrbit(bad(p, more)), name).toThrowError(new Error('Invalid settings'));
      expectSame(determineOrbit(p), first);
    }
    expectSame(determineOrbit({ ...p, jd: p.jd + 5 }), first);
  }, LONG);
  it('exampleObservations', () => {
    const first = exampleReply();
    const site = (more: Record<string, unknown>) => ({ site: { ...BANGKOK, ...more } });
    const cases: [string, Record<string, unknown>][] = [
      ...forces,
      ['name 1abc', site({ name: '1abc' })], ['name with a space', site({ name: 'a b' })], ['name empty', site({ name: '' })],
      ['name _a', site({ name: '_a' })], ['name a.b', site({ name: 'a.b' })], ['name 5', site({ name: 5 })],
      ['lat NaN', site({ lat: NaN })], ['lat 91', site({ lat: 91 })], ['lat -90.5', site({ lat: -90.5 })], ['lon Infinity', site({ lon: Infinity })],
      ['height NaN', site({ height: NaN })],
      ['kinds empty', { kinds: [] }], ['kinds twice', { kinds: ['azel', 'azel'] }], ['kinds another word', { kinds: ['angles'] }],
      ['kinds range2', { kinds: ['range2'] }], ['kinds pos', { kinds: ['azel', 'pos'] }],
      ['hours 6', { hours: 6 }], ['hours 72', { hours: 72 }],
      ['seed -1', { seed: -1 }], ['seed 1.5', { seed: 1.5 }], ['seed 2^32', { seed: 2 ** 32 }], ['seed NaN', { seed: NaN }],
      ['apparent \'no\'', { apparent: 'no' }], ['apparent 0', { apparent: 0 }],
    ];
    for (const [name, more] of cases) {
      expect(() => exampleObservations(bad(goodExample(), more)), name).toThrowError(new Error('Invalid settings'));
      expect(exampleObservations(goodExample())).toEqual(first);
    }
    // The edges that are taken.
    for (const more of [site({ name: 'a_1-B' }), site({ lat: 90 }), site({ lat: -90 }), site({ lon: 1000 }), site({ height: -100 }), { seed: 0 }, { seed: 2 ** 32 - 1 }]) {
      expect(typeof exampleObservations(bad(goodExample(), more)).text).toBe('string');
    }
  }, LONG);
  it('an element set SGP4 refuses: \'SGP4\' from exampleObservations, the \'sgp4\' refusal from determineOrbit', () => {
    const broken = { ...STATION, ecco: 1.2 };
    expect(() => exampleObservations(goodExample()), 'the good request').not.toThrow();
    expect(() => exampleObservations({ ...goodExample(), el: broken })).toThrowError(new Error('SGP4'));
    expect(exampleObservations(goodExample())).toEqual(exampleReply());
    expect(determineOrbit({ ...goodSet(), el: broken })).toEqual({ status: 'parse', line: 0, reason: 'sgp4' });
    expect(determineOrbit(tableRequest(goodTable(), false, J2, broken))).toEqual({ status: 'parse', line: 0, reason: 'sgp4' });
    // The refusals of the settings come before SGP4's.
    expect(() => exampleObservations({ ...goodExample(), el: broken, seed: -1 })).toThrowError(new Error('Invalid settings'));
    expect(() => determineOrbit({ ...goodSet(), el: broken, degree: 3 })).toThrowError(new Error('Invalid settings'));
    expectSame(determineOrbit(goodSet()), setReply());
  });
});

class WorkerStub extends EventTarget {
  static active: WorkerStub;
  constructor() { super(); WorkerStub.active = this; }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: unknown }) => void;
}

describe('T12: the reply\'s check, through a stub in place of the worker', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const station = memo(() => done(determineOrbit(setRequest(STATION, J2, 6, 10, 1000))));
  const refusalReply = memo(() => determineOrbit(tableRequest(['site BKK 13.736 100.523 10', 'site X 1 2'].join('\n'), false)));
  const exampleText = memo(() => exampleObservations(exampleRequest(['azel', 'range'], 1)));
  async function taken(request: DetermineRequest | ExampleRequest, data: unknown) {
    vi.stubGlobal('Worker', WorkerStub);
    const promise = request.kind === 'determine' ? runOrbitTool(request, new AbortController().signal)
      : runOrbitTool(request, new AbortController().signal);
    const worker = WorkerStub.active;
    expect(worker.postMessage).toHaveBeenCalledWith(request);
    worker.onmessage({ data });
    await expect(promise).resolves.toBe(data);
    expect(worker.terminate).toHaveBeenCalledOnce();
  }
  async function failed(request: DetermineRequest | ExampleRequest, data: unknown, name: string) {
    vi.stubGlobal('Worker', WorkerStub);
    const promise = request.kind === 'determine' ? runOrbitTool(request, new AbortController().signal)
      : runOrbitTool(request, new AbortController().signal);
    const worker = WorkerStub.active;
    worker.onmessage({ data });
    await expect(promise, name).rejects.toThrow('Orbit worker failed');
    expect(worker.terminate).toHaveBeenCalledOnce();
  }
  const setReq = () => setRequest(STATION, J2, 6, 10, 1000);
  it('takes T1\'s first reply, T6\'s first refusal and an example', async () => {
    expect(refusalReply()).toEqual({ status: 'parse', line: 2, reason: 'site' });
    await taken(setReq(), station());
    await taken(tableRequest('site BKK 13.736 100.523 10\nsite X 1 2', false), refusalReply());
    await taken(exampleRequest(['azel', 'range'], 1), exampleText());
    for (const reason of ['site', 'site-twice', 'time', 'number', 'values', 'unknown-site', 'kind', 'empty', 'sgp4']) {
      await taken(setReq(), { status: 'parse', line: reason === 'empty' || reason === 'sgp4' ? 0 : 3, reason });
    }
  });
  it('from the text: the two kinds\' limit of time is 180 s', async () => {
    vi.useFakeTimers();
    try {
      for (const request of [setReq(), exampleRequest(['azel'], 1)]) {
        vi.stubGlobal('Worker', WorkerStub);
        let end: unknown = 'pending';
        (request.kind === 'determine' ? runOrbitTool(request, new AbortController().signal) : runOrbitTool(request, new AbortController().signal))
          .then(() => { end = 'resolved'; }, (e: Error) => { end = e.message; });
        const worker = WorkerStub.active;
        await vi.advanceTimersByTimeAsync(179_999);
        expect(end).toBe('pending');
        expect(worker.terminate).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(end).toBe('Orbit worker failed');
        expect(worker.terminate).toHaveBeenCalledOnce();
      }
    } finally { vi.useRealTimers(); }
  });
  it('takes a \'model\', \'few\' or \'input\' end with NaN numbers', async () => {
    const d = station();
    for (const why of ['model', 'few', 'input']) {
      const nan = structuredClone(d);
      Object.assign(nan, { why, r: [NaN, NaN, NaN], v: [NaN, NaN, NaN], sigmas: Array(6).fill(NaN), fromSet: [NaN, NaN, NaN], size: NaN, condition: NaN, rms: NaN });
      for (const x of nan.residuals) x.values = x.values.map(() => NaN);
      await taken(setReq(), nan);
    }
  });
  it('fails every other one', async () => {
    const d = station();
    const change = (f: (x: Done) => void): Done => { const c = structuredClone(d); f(c); return c; };
    const cases: [string, unknown][] = [
      ['a number of r NaN', change((x) => { x.r[1] = NaN; })],
      ['a number of v Infinity', change((x) => { x.v[2] = Infinity; })],
      ['a number of fromSet NaN', change((x) => { x.fromSet[0] = NaN; })],
      ['a residual\'s number NaN', change((x) => { x.residuals[3].values[1] = NaN; })],
      ['a residual removed', change((x) => { x.residuals.pop(); })],
      ['a residual\'s t falling', change((x) => { x.residuals[2].t = x.residuals[1].t - 1; })],
      ['the first t below 0', change((x) => { x.residuals[0].t = -1; })],
      ['a t not finite', change((x) => { x.residuals.at(-1)!.t = Infinity; })],
      ['a utc not a date', change((x) => { x.residuals[1].utc = 'yesterday'; })],
      ['a utc that does not parse back to itself', change((x) => { x.residuals[1].utc = '2026-02-30T00:00:00'; })],
      ['a kind not one of the six', change((x) => { x.residuals[1].kind = 'angle'; })],
      ['values of the wrong length', change((x) => { x.residuals[1].values.pop(); })],
      ['a site not a string', change((x) => { (x.residuals[1] as unknown as { site: number }).site = 0; })],
      ['count not the sum of kinds', change((x) => { x.kinds = { pos: x.count - 1 }; })],
      ['a key of kinds not one of the six', change((x) => { x.kinds = { pos: x.count - 1, angle: 1 }; })],
      ['count not the residuals\' length', change((x) => { x.count += 1; x.kinds = { pos: x.count }; })],
      ['count 0', change((x) => { x.count = 0; x.residuals = []; x.kinds = {}; })],
      ['why another word', change((x) => { x.why = 'done'; })],
      ['epoch not a date', change((x) => { x.epoch = 'NaN'; })],
      ['epoch with a zone letter', change((x) => { x.epoch += 'Z'; })],
      ['steps not whole', change((x) => { x.steps = 1.5; })],
      ['flights below 0', change((x) => { x.flights = -1; })],
      ['size a string', change((x) => { (x as unknown as { size: string }).size = '1'; })],
      ['r of two numbers', change((x) => { x.r.pop(); })],
      ['sigmas of five numbers', change((x) => { x.sigmas.pop(); })],
      ['fromSet of four numbers', change((x) => { x.fromSet.push(0); })],
      ['sites not whole', change((x) => { x.sites = 0.5; })],
      ['rms missing', change((x) => { delete (x as Partial<Done>).rms; })],
      ['span below 0', change((x) => { x.span = -1; })],
      ['span NaN', change((x) => { x.span = NaN; })],
      ['status another word', change((x) => { (x as unknown as { status: string }).status = 'ok'; })],
      ['reason another word', { status: 'parse', line: 3, reason: 'bad' }],
      ['line -1', { status: 'parse', line: -1, reason: 'time' }],
      ['line 1.5', { status: 'parse', line: 1.5, reason: 'time' }],
      ['null', null],
      ['a progress message', { progress: 0.5 }],
    ];
    for (const [name, data] of cases) await failed(setReq(), data, name);
    for (const [name, data] of [['empty text', { text: '' }], ['text a number', { text: 5 }], ['null', null], ['a determination', d]] as [string, unknown][]) {
      await failed(exampleRequest(['azel'], 1), data, name);
    }
  });
});

describe('T13: frozen inputs and fresh replies', () => {
  function freeze<T>(x: T): T {
    if (x && typeof x === 'object' && !Object.isFrozen(x)) {
      for (const v of Object.values(x)) freeze(v);
      Object.freeze(x);
    }
    return x;
  }
  /** Every array and object of a reply. */
  function parts(x: unknown, into = new Set<object>()): Set<object> {
    if (x && typeof x === 'object') { into.add(x); for (const v of Object.values(x)) parts(v, into); }
    return into;
  }
  function apart(a: unknown, b: unknown) {
    const seen = parts(a);
    expect([...parts(b)].filter((x) => seen.has(x))).toEqual([]);
  }
  it('a set, a table and a two-site table', () => {
    const table = `${firstPass(example(['azel', 'range'], 1))}\nsite Quito -0.2 -78.5 2850\n${split(firstPass(example(['azel'], 2, { site: { ...QUITO } }))).lines.join('\n')}\n`;
    for (const make of [() => setRequest(STATION, J2, 6, 30, 1000), () => tableRequest(table, false), () => tableRequest(table, true)]) {
      const a = determineOrbit(freeze(make())), b = determineOrbit(freeze(make()));
      expectSame(a, b);
      expectSame(a, determineOrbit(make()));
      apart(a, b);
    }
  });
  it('parseTable and exampleObservations', () => {
    const text = example(['azel', 'range', 'rate'], 4);
    const a = parseTable(text, true), b = parseTable(text, true);
    expectSame(a, b);
    apart(a, b);
    const p = freeze(exampleRequest(['azel', 'range', 'rate'], 4));
    expect(exampleObservations(p)).toEqual(exampleObservations(p));
    expect(exampleObservations(p).text).toBe(text);
  });
});

/**
 * The review round's cases for OE-8 Task 4 (docs/development/plan/S20-3B-OE8.md, section 9): sentences of the text that
 * tests/oe8.test.ts does not reach, each found by a deliberate break of the job, the reply's check or the example that
 * its rows let through (the reviewer's 19 real gaps of 153 breaks; docs/development/reports/3B-OE8-tool.md), and the
 * panel's tone rule.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import issText from './fixtures/gp/iss.tle?raw';
import verText from './fixtures/sgp4/SGP4-VER.TLE?raw';
import { determineOrbit, exampleObservations, parseTable, type Determination, type DetermineRequest, type ExampleRequest, type Residual, type ToolForces } from '../src/orbit/oe-determine';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { refraction } from '../src/orbit/visibility';
import { parseTle, type ElementSet } from '../src/orbit/tle';
import { minutesSinceEpoch, satrecFrom, sgp4 } from '../src/orbit/sgp4';
import { eopAt, jd2, utcToTai, type EopTable, type Jd2 } from '../src/astro/base/time';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { EARTH_ROTATION_RATE, framesAt, itrfToGcrfState, matT, matVec, type State } from '../src/astro/base/frames';
import { ecefFromGeodetic, enuBasis } from '../src/astro/base/geodesy';
import { propagateCowell, temeToGcrfState, type CowellOptions } from '../src/astro/propagate/core';
import { utcAfter } from '../src/astro/propagate/environment';
import { isoOf, parseIso } from '../src/astro/tools/calendar';
import { determine, type GroundSite, type Observation } from '../src/astro/tools/determine';
import { observe, type ObservingSite } from '../src/astro/tools/observe';
import { exact, misfit, shownTone, titleOf, verdictOf } from '../src/ui/orbit/oe8/verdict';

type Done = Extract<Determination, { status: 'done' }>;
type Row = { utc: Jd2; obs: Omit<Observation, 't'> };
const LONG = 240_000;
const RAD = Math.PI / 180;

const issLines = issText.split(/\r?\n/);
const STATION: ElementSet = parseTle(issLines[1], issLines[2], issLines[0].trim()).elements as ElementSet;
const JD = STATION.jdEpoch + STATION.jdEpochFrac + 0.1;
const J2: ToolForces = { degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01 };
const BANGKOK = { name: 'Bangkok', lat: 13.736, lon: 100.523, height: 10 };
const FIELD = { gm: EGM2008_20.gm, radius: EGM2008_20.radius, j2: -Math.sqrt(5) * EGM2008_20.c[3] };
/** An Earth-orientation table over the station's days, with a large UT1 − UTC so that a site moves by hundreds of metres. */
const TABLE: EopTable = { from: '2026-09-24', dut1: [0.8, 0.79, 0.78, 0.77, 0.76, 0.75], xp: [0.2, 0.21, 0.22, 0.23, 0.24, 0.25], yp: [0.3, 0.31, 0.32, 0.33, 0.34, 0.35] };

const words = (line: string): string[] => line.replace(/#.*$/, '').split(/[ \t,;]+/).filter((w) => w.length > 0);
const exampleRequest = (kinds: string[], seed: number, more: Partial<ExampleRequest> = {}): ExampleRequest => ({
  kind: 'observations', el: STATION, jd: JD, table: null, ...J2, site: { ...BANGKOK }, kinds, hours: 24, apparent: false, seed, ...more,
});
const observationLines = (text: string) => text.split('\n').filter((l) => l.trim() && !l.startsWith('#') && !/^site\s/i.test(l));
const done = (d: Determination): Done => { if (d.status !== 'done') throw new Error(JSON.stringify(d)); return d; };
const seconds = (a: Jd2, b: Jd2) => { const ta = utcToTai(a), tb = utcToTai(b); return ((tb.a - ta.a) + (tb.b - ta.b)) * 86400; };

/** Steps 2 to 8 coded from the text, as tests/oe8.test.ts codes them, with the orientation of a given table. */
function direct(table: EopTable | null, rows: Row[], sites: GroundSite[], names: string[]): Done {
  const orientation: CowellOptions['eop'] = (utc) => eopAt(table, utc);
  const stateAt = (u: Jd2): State => {
    const sat = satrecFrom(STATION), r: number[] = [], v: number[] = [];
    if (sgp4(sat, minutesSinceEpoch(sat, u.a + u.b), r, v)) throw new Error('sgp4');
    return temeToGcrfState({ r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } }, u, orientation);
  };
  const tai = rows.map((r) => utcToTai(r.utc));
  const order = rows.map((_, i) => i).sort((i, j) => (tai[i].a - tai[j].a) + (tai[i].b - tai[j].b));
  const epoch = rows[order[0]].utc;
  const observations: Observation[] = order.map((i) => ({ ...rows[i].obs, t: seconds(epoch, rows[i].utc) }));
  const span = Math.max(...observations.map((o) => o.t));
  const guess = stateAt(epoch);
  const flight = {
    forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1, dragArea: 0.01, srpArea: 0.01, cd: 2.2, cr: 1.3 },
    tolerance: span <= 24 * 3600 ? 1e-11 : 1e-9, recordShadow: false, eop: orientation,
  };
  const d = determine(epoch, guess, sites, observations, { flight, field: FIELD });
  const R = [d.state.r.x, d.state.r.y, d.state.r.z], V = [d.state.v.x, d.state.v.y, d.state.v.z];
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const c = cross(R, V), nr = Math.hypot(R[0], R[1], R[2]), nc = Math.hypot(c[0], c[1], c[2]);
  const rh = [R[0] / nr, R[1] / nr, R[2] / nr], wh = [c[0] / nc, c[1] / nc, c[2] / nc];
  const m = [rh, cross(wh, rh), wh], P = d.covariance, sigmas: number[] = [];
  for (const o of [0, 3]) for (let i = 0; i < 3; i++) {
    let s = 0;
    for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) s += m[i][j] * m[i][k] * P[(o + j) * 6 + o + k];
    sigmas.push(Math.sqrt(s));
  }
  const dd = [R[0] - guess.r.x, R[1] - guess.r.y, R[2] - guess.r.z];
  const fromSet = [0, 1, 2].map((i) => m[i][0] * dd[0] + m[i][1] * dd[1] + m[i][2] * dd[2]);
  const t0 = utcToTai(epoch), kinds: Record<string, number> = {};
  const residuals: Residual[] = observations.map((o, i) => {
    const kind = { position: 'pos', 'azimuth-elevation': 'azel', range: 'range', 'range-rate': 'rate' }[o.kind] + (o.twoWay ? '2' : '');
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    return { t: o.t, utc: isoOf(utcAfter(t0, o.t), 0), kind, site: o.site >= 0 ? names[o.site] : '', values: d.residuals[i].map((x, k) => x / o.sigma[k]) };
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
/** §8's site at a UTC instant with a given orientation. */
function siteAt(utc: Jd2, g: GroundSite, table: EopTable | null): ObservingSite {
  const f = framesAt(utc, eopAt(table, utc));
  const { r: R, v: V } = itrfToGcrfState(f, { r: ecefFromGeodetic(g.lat, g.lon, g.height), v: { x: 0, y: 0, z: 0 } });
  const p = { x: f.gcrfToPef[6], y: f.gcrfToPef[7], z: f.gcrfToPef[8] }, w2 = EARTH_ROTATION_RATE * EARTH_ROTATION_RATE;
  const Rp = R.x * p.x + R.y * p.y + R.z * p.z;
  const toGcrf = matT(f.gcrfToItrf), e = enuBasis(g.lat, g.lon);
  return { r: R, v: V, a: { x: -w2 * (R.x - Rp * p.x), y: -w2 * (R.y - Rp * p.y), z: -w2 * (R.z - Rp * p.z) }, east: matVec(toGcrf, e.east), north: matVec(toGcrf, e.north), up: matVec(toGcrf, e.up) };
}
/** The flown J2 states of the station from the example's start, at the given seconds. */
function flown(table: EopTable | null, times: number[]) {
  const start = parseIso(isoOf(jd2(JD), 0));
  const sat = satrecFrom(STATION), r: number[] = [], v: number[] = [];
  sgp4(sat, minutesSinceEpoch(sat, start.a + start.b), r, v);
  const orientation: CowellOptions['eop'] = (utc) => eopAt(table, utc);
  const s0 = temeToGcrfState({ r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } }, start, orientation);
  const run = propagateCowell(s0.r, s0.v, start, {
    forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1, dragArea: 0.01, srpArea: 0.01, cd: 2.2, cr: 1.3 }, tolerance: 1e-11, recordShadow: false, eop: orientation, times,
  });
  return { start, states: run.states };
}
/** The point under a GCRF position at a UTC instant: geocentric latitude and longitude, degrees. */
function under(r: { x: number; y: number; z: number }, utc: Jd2) {
  const p = matVec(framesAt(utc, eopAt(null, utc)).gcrfToItrf, r);
  return { lat: Math.atan2(p.z, Math.hypot(p.x, p.y)) / RAD, lon: Math.atan2(p.y, p.x) / RAD };
}

describe('step 2 and step 7: the orientation is the request\'s table, not null', () => {
  it('a set and a table, with a table: every number against the steps coded with eopAt(table)', () => {
    const p: DetermineRequest = { kind: 'determine', el: STATION, jd: JD, table: TABLE, ...J2, source: { kind: 'set', hours: 6, every: 30, sigma: 1000 } };
    const reply = done(determineOrbit(p));
    const u0 = parseIso(isoOf(jd2(JD), 0)), rows: Row[] = [];
    for (let k = 0; k <= 12; k++) {
      const u = utcAfter(utcToTai(u0), k * 1800);
      const sat = satrecFrom(STATION), r: number[] = [], v: number[] = [];
      sgp4(sat, minutesSinceEpoch(sat, u.a + u.b), r, v);
      const s = temeToGcrfState({ r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } }, u, (x) => eopAt(TABLE, x));
      rows.push({ utc: u, obs: { kind: 'position', twoWay: false, site: -1, value: [s.r.x, s.r.y, s.r.z], sigma: [1000, 1000, 1000] } });
    }
    expect(reply).toStrictEqual(direct(TABLE, rows, [], []));
    // A table of angles and range from Bangkok: the sites are formed with the table's orientation too.
    const text = exampleObservations(exampleRequest(['azel', 'range'], 1)).text;
    const parsed = parseTable(text, false);
    if (parsed.status !== 'ok') throw new Error('refused');
    const t = done(determineOrbit({ ...p, source: { kind: 'table', text, apparent: false } }));
    expect(t).toStrictEqual(direct(TABLE, parsed.rows, parsed.sites, parsed.names));
    expect(t.r).not.toEqual(done(determineOrbit({ ...p, table: null, source: { kind: 'table', text, apparent: false } })).r);
  }, LONG);

  it('the example: each written range is the model with the table\'s orientation, within six sigmas', () => {
    const text = exampleObservations(exampleRequest(['range'], 3, { table: TABLE })).text;
    const lines = observationLines(text);
    const start = parseIso(isoOf(jd2(JD), 0));
    const times = [...new Set(lines.map((l) => Math.round(seconds(start, parseIso(words(l)[0])))))];
    const { states } = flown(TABLE, times);
    const g = { lat: BANGKOK.lat * RAD, lon: BANGKOK.lon * RAD, height: BANGKOK.height };
    let worst = 0;
    for (const l of lines) {
      const t = Math.round(seconds(start, parseIso(words(l)[0])));
      const model = observe('range', false, states[times.indexOf(t)], siteAt(utcAfter(utcToTai(start), t), g, TABLE), FIELD).value[0] / 1000;
      worst = Math.max(worst, Math.abs(Number(words(l)[3]) - model) / 0.01);
    }
    expect(lines.length).toBeGreaterThan(10);
    expect(worst).toBeLessThanOrEqual(6);
  }, LONG);
});

describe('"The table": refusals and the apparent switch', () => {
  it('a kind that is a name of Object.prototype is an unknown kind', () => {
    for (const kind of ['constructor', '__proto__', 'CONSTRUCTOR']) {
      const text = `site BKK 13.736 100.523 10\n2026-09-26T14:53:46 BKK ${kind} 1 0.01\n`;
      expect(parseTable(text, false), kind).toEqual({ status: 'parse', line: 2, reason: 'kind' });
    }
  });
  it('every sigma above 0: the elevation\'s sigma of an azel line too', () => {
    for (const sigmas of ['0.006 0', '0.006 -0.006']) {
      const text = `site BKK 13.736 100.523 10\n2026-09-26T14:53:46 BKK azel 10 20 ${sigmas}\n`;
      expect(parseTable(text, false), sigmas).toEqual({ status: 'parse', line: 2, reason: 'values' });
    }
    expect(parseTable('2026-09-26T14:53:46 - pos 1 2 3 1 1 0\n', false)).toEqual({ status: 'parse', line: 1, reason: 'values' });
  });
  it('each residual is divided by its own sigma: an azel line with two different sigmas', () => {
    const base = exampleObservations(exampleRequest(['azel', 'range'], 1)).text.replace(/ 0\.006 0\.006$/gm, ' 0.006 0.012');
    expect(base).toContain('0.006 0.012');
    const parsed = parseTable(base, false);
    if (parsed.status !== 'ok') throw new Error('refused');
    const d = done(determineOrbit({ kind: 'determine', el: STATION, jd: JD, table: null, ...J2, source: { kind: 'table', text: base, apparent: false } }));
    expect(d).toStrictEqual(direct(null, parsed.rows, parsed.sites, parsed.names));
  }, LONG);
  it('a position\'s site word is not read as a site, even when it names one: site -1, residual site \'\', sites 0', () => {
    const at = parseIso(isoOf(jd2(JD), 0));
    const sat = satrecFrom(STATION), r: number[] = [], v: number[] = [];
    sgp4(sat, minutesSinceEpoch(sat, at.a + at.b), r, v);
    const s = temeToGcrfState({ r: { x: r[0] * 1000, y: r[1] * 1000, z: r[2] * 1000 }, v: { x: v[0] * 1000, y: v[1] * 1000, z: v[2] * 1000 } }, at, (x) => eopAt(null, x));
    const lines = ['site BKK 13.736 100.523 10'];
    for (let k = 0; k < 4; k++) lines.push(`${isoOf(utcAfter(utcToTai(at), 600 * k), 0)} BKK pos ${(s.r.x / 1000).toFixed(3)} ${(s.r.y / 1000).toFixed(3)} ${(s.r.z / 1000).toFixed(3)} 100 100 100`);
    const parsed = parseTable(lines.join('\n'), false);
    if (parsed.status !== 'ok') throw new Error('refused');
    expect(parsed.rows.every((x) => x.obs.site === -1)).toBe(true);
    const d = done(determineOrbit({ kind: 'determine', el: STATION, jd: JD, table: null, ...J2, source: { kind: 'table', text: lines.join('\n'), apparent: false } }));
    expect(d.sites).toBe(0);
    expect(d.residuals.every((x) => x.site === '')).toBe(true);
  });
  it('apparent: each elevation is ten iterates of e <- e_a - refraction(e) from e = e_a, bit for bit', () => {
    const lines = ['site S 0 0 0'];
    for (let k = -100; k <= 9000; k += 7) lines.push(`2026-09-26T00:00:00 S azel 10 ${(k / 100).toFixed(2)} 0.006 0.006`);
    const parsed = parseTable(lines.join('\n'), true);
    if (parsed.status !== 'ok') throw new Error('refused');
    parsed.rows.forEach((row, i) => {
      const ea = Number(words(lines[i + 1])[4]) * (Math.PI / 180);
      let e = ea;
      for (let n = 0; n < 10; n++) e = ea - refraction(e);
      expect(Object.is(row.obs.value[1], e), lines[i + 1]).toBe(true);
    });
  });
});

describe('exampleObservations: the instants and the azimuth', () => {
  it('flies to t = 86,400 s: a site under the station at the last instant gets a line at start + 24 h', () => {
    const { start, states } = flown(null, [86400]);
    const last = utcAfter(utcToTai(start), 86400), p = under(states[0].r, last);
    const text = exampleObservations(exampleRequest(['range'], 1, { site: { name: 'Under', lat: p.lat, lon: p.lon, height: 0 } })).text;
    const lines = observationLines(text);
    expect(words(lines.at(-1) as string)[0]).toBe(isoOf(last, 0) + 'Z');
  }, LONG);
  it('keeps exactly the instants of t = 0, 60, ..., 86,400 s whose elevation is above 10 deg (the three example sites)', () => {
    const times = Array.from({ length: 1441 }, (_, i) => i * 60);
    const { start, states } = flown(null, times);
    let near = 0;
    for (const s of [BANGKOK, { name: 'ChiangMai', lat: 18.79, lon: 98.98, height: 310 }, { name: 'Quito', lat: -0.2, lon: -78.5, height: 2850 }]) {
      const g = { lat: s.lat * RAD, lon: s.lon * RAD, height: s.height };
      const want = times.filter((t, i) => {
        const el = observe('azimuth-elevation', false, states[i], siteAt(utcAfter(utcToTai(start), t), g, null), FIELD).value[1] / RAD;
        if (el > 9 && el <= 10) near++;
        return el > 10;
      }).map((t) => isoOf(utcAfter(utcToTai(start), t), 0) + 'Z');
      const got = observationLines(exampleObservations(exampleRequest(['range'], 1, { site: s })).text).map((l) => words(l)[0]);
      expect(got, s.name).toEqual(want);
    }
    // The case reaches the cut: some instants are just under 10 deg.
    expect(near).toBeGreaterThan(0);
  }, LONG);
  it('the header names "object" for an element set whose name is empty', () => {
    const text = exampleObservations(exampleRequest(['range'], 1, { el: { ...STATION, name: '' } })).text;
    expect(text.split('\n')[0]).toBe('# object: example observations made by the app\'s own models, with noise');
  });
  it('the azimuth is written in [0, 360): a site due south of the station at the start, seeds 1 to 24', () => {
    const { start, states } = flown(null, [0]);
    const p = under(states[0].r, start);
    const site = { name: 'South', lat: p.lat - 10, lon: p.lon, height: 0 };
    const first: number[] = [];
    for (let seed = 1; seed <= 24; seed++) {
      const lines = observationLines(exampleObservations(exampleRequest(['azel'], seed, { site })).text);
      const w = words(lines[0]);
      expect(w[0]).toBe(isoOf(start, 0) + 'Z');
      expect(w[3], `seed ${seed}`).toMatch(/^\d+\.\d{5}$/);
      expect(Number(w[3]), `seed ${seed}`).toBeLessThanOrEqual(360);
      first.push(Number(w[3]));
    }
    // The case reaches the wrap: some azimuths are written just above 0 and some just under 360.
    expect(first.some((a) => a < 1) && first.some((a) => a > 359)).toBe(true);
  }, LONG);
});

class WorkerStub extends EventTarget {
  static active: WorkerStub;
  constructor() { super(); WorkerStub.active = this; }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: unknown }) => void;
}
async function through(request: DetermineRequest, data: unknown): Promise<boolean> {
  vi.stubGlobal('Worker', WorkerStub);
  const promise = runOrbitTool(request, new AbortController().signal);
  WorkerStub.active.onmessage({ data });
  return promise.then(() => true, () => false);
}

describe('the reply\'s check on replies of tables', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const request = (text: string): DetermineRequest => ({ kind: 'determine', el: STATION, jd: JD, table: null, ...J2, source: { kind: 'table', text, apparent: false } });
  function allKinds(): { text: string; reply: Done } {
    const base = exampleObservations(exampleRequest(['azel', 'range', 'rate'], 1)).text;
    const lines = observationLines(base);
    const twoWay = lines.filter((l) => / (range|rate) /.test(l)).slice(0, 8).map((l) => l.replace(' range ', ' range2 ').replace(' rate ', ' rate2 '));
    const text = `${base}\n${twoWay.join('\n')}\n${lines[0].split(' ')[0]} - pos 1 2 3 1e6 1e6 1e6\n`;
    return { text, reply: done(determineOrbit(request(text))) };
  }
  it('takes a reply with all six kinds, rows of one instant sharing a t, and fails one whose azel values are short', async () => {
    const { text, reply } = allKinds();
    expect(Object.keys(reply.kinds).sort()).toEqual(['azel', 'pos', 'range', 'range2', 'rate', 'rate2']);
    expect(reply.residuals.some((x, i) => i > 0 && x.t === reply.residuals[i - 1].t)).toBe(true);
    expect(await through(request(text), reply)).toBe(true);
    const short = structuredClone(reply);
    short.residuals.find((x) => x.kind === 'azel')?.values.pop();
    expect(await through(request(text), short)).toBe(false);
  }, LONG);
  it('takes each of E-6\'s eight words; fails v of two numbers and a condition that is not a number', async () => {
    const { text, reply } = allKinds();
    for (const why of ['converged', 'floor', 'stalled', 'steps', 'stopped', 'model', 'few', 'input']) {
      expect(await through(request(text), { ...structuredClone(reply), why }), why).toBe(true);
    }
    const v = structuredClone(reply); v.v.pop();
    expect(await through(request(text), v)).toBe(false);
    // the odd row is the number of one of the rows, or left out
    for (const odd of [0, reply.count - 1]) expect(await through(request(text), { ...structuredClone(reply), odd }), `${odd}`).toBe(true);
    for (const odd of [reply.count, -1, 0.5, NaN, '0']) expect(await through(request(text), { ...structuredClone(reply), odd }), `${odd}`).toBe(false);
    expect(await through(request(text), { ...structuredClone(reply), condition: '1' })).toBe(false);
    // A residual's kind is one of the six even when its values have the length of a range's.
    const kind = structuredClone(reply); (kind.residuals.find((x) => x.kind === 'range') as Residual).kind = 'radar';
    expect(await through(request(text), kind)).toBe(false);
    // NaN is taken only on a 'model', 'few' or 'input' end.
    for (const why of ['stalled', 'steps', 'floor', 'stopped']) {
      const nan = structuredClone(reply); nan.why = why; nan.r[0] = NaN;
      expect(await through(request(text), nan), why).toBe(false);
    }
    // A 'few' end of a real table (one line) is taken, with its NaN numbers.
    const few = 'site Bangkok 13.736 100.523 10\n' + observationLines(text)[0] + '\n';
    const d = done(determineOrbit(request(few)));
    expect(d.why).toBe('few');
    expect(await through(request(few), d)).toBe(true);
  }, LONG);
});

describe("the panel's tone (verdict.ts shownTone)", () => {
  const base = (more: Partial<Done>): Done => ({
    status: 'done', epoch: '2026-12-18T00:00:00', why: 'converged', steps: 3, flights: 77, size: 1e-8, condition: 10,
    r: [7e6, 0, 0], v: [0, 7.5e3, 0], sigmas: [10, 20, 30, 0.01, 0.02, 0.03], fromSet: [1, 2, 3],
    count: 40, kinds: { azel: 40 }, sites: 2, rms: 1, residuals: [], span: 86400, ...more,
  });
  it('an ok answer is plain; one pass or a misfit makes it weak; a weak or bad one keeps its tone', async () => {
    const { shownTone } = await import('../src/ui/orbit/oe8/verdict');
    expect(shownTone(base({}))).toBe('');
    expect(shownTone(base({ sites: 1, span: 600 }))).toBe('weak');
    expect(shownTone(base({ rms: 2.5 }))).toBe('weak');
    expect(shownTone(base({ why: 'stalled', size: 0.05, rms: 2.5 }))).toBe('weak');
    expect(shownTone(base({ why: 'stalled', size: 0.5 }))).toBe('weak');
    // steps that ran out just short of the best fit: the answer's title is the misfit's
    expect([titleOf(base({ why: 'steps', size: 0.05, rms: 9 })), titleOf(base({ why: 'steps', size: 0.5, rms: 9 })), titleOf(base({ why: 'steps', size: 0.05 }))]).toEqual(['mismatch', 'unsettled', 'small']);
    expect(shownTone(base({ why: 'few', rms: 9, sites: 1, span: 0 }))).toBe('bad');
    expect(shownTone(base({ sigmas: [2e5, 1, 1, 1, 1, 1], rms: 9 }))).toBe('bad');
  });
});

// The live test of 2026-12-23: a table with one wrong row was
// still titled an orbit found, a Buddhist year was put down to the element set, and one row a month off ran for minutes.
describe('OE-8 on a table with something wrong in it', () => {
  const good = () => exampleObservations(exampleRequest(['azel', 'range'], 1)).text.trim().split('\n');
  const fit = (lines: string[]) => determineOrbit({ kind: 'determine', el: STATION, jd: JD, table: null, ...J2, source: { kind: 'table', text: lines.join('\n'), apparent: false } });
  /** The table with the words of one observation changed. */
  const wrong = (at: number, change: (w: string[]) => void) => { const lines = good(), w = lines[at].split(' '); change(w); lines[at] = w.join(' '); return { lines, w }; };

  /** The time, site and kind of the row the answer names, as the table writes them. */
  const named = (d: ReturnType<typeof done>) => { const o = d.residuals[d.odd!]; return o ? [o.utc + 'Z', o.site, o.kind] : null; };

  it('calls the good table\'s answer an orbit found, and names no row', () => {
    const d = done(fit(good()));
    expect([titleOf(d), verdictOf(d).key, named(d), exact(d)]).toEqual(['ok', 'ok', null, false]);
  }, LONG);

  it('does not call an orbit found what one wrong row was fitted into, and names that row', () => {
    const n = good().length;
    const cases: [number, (w: string[]) => void][] = [
      [2, w => { w[3] = String(Number(w[3]) > 180 ? Number(w[3]) - 10 : Number(w[3]) + 10); }],
      [n - 1, w => { w[3] = String(Number(w[3]) + 100); }],
      [Math.floor(n / 2), w => { w[0] = new Date(Date.parse(w[0]) + 60_000).toISOString().slice(0, 19) + 'Z'; }],
    ];
    for (const [at, change] of cases) {
      const { lines, w } = wrong(at, change), d = done(fit(lines));
      expect(misfit(d), w.join(' ')).toBe(true);
      expect(titleOf(d)).toMatch(/^(mismatch|unsettled)$/);
      expect(shownTone(d)).toBe('weak');
      expect(named(d), w.join(' ')).toEqual(w.slice(0, 3));
    }
  }, LONG);

  it('never names a good row, on a short table where the largest residual is often a good row\'s', () => {
    const lines = good().filter((_, i) => i < 2 || Math.floor((i - 2) / 2) % 3 === 0);
    expect(lines).toHaveLength(12);
    let right = 0, misled = 0;
    for (let at = 2; at < lines.length; at++) {
      const w = lines[at].split(' ');
      w[3] = String(Number(w[3]) + (w[2] === 'range' ? 5 : -1));
      const d = done(fit(lines.map((l, i) => (i === at ? w.join(' ') : l)))), names = named(d);
      if (names) { expect(names, w.join(' ')).toEqual(w.slice(0, 3)); right++; }
      const size = (r: typeof d.residuals[number]) => Math.max(...r.values.map(Math.abs));
      const top = d.residuals.reduce((p, q) => (size(q) > size(p) ? q : p));
      if (top.utc + 'Z' !== w[0] || top.kind !== w[2]) misled++;
    }
    expect([right >= 3, misled >= 3]).toEqual([true, true]);
  }, LONG);

  it('names no row, or the wrong one, where the search ended away from the least squares', () => {
    // five good ranges and one direction typed ten seconds late, seven numbers in all: thirty steps are not enough for it
    const lines = ['site Bangkok 13.736 100.523 10', ...[['26T14:53:46', 1435.9379], ['26T14:55:46', 700.9272], ['26T14:59:46', 1318.5862], ['27T04:12:46', 1475.4255], ['27T04:15:46', 556.9889]]
      .map(([t, km]) => `2026-09-${t}Z Bangkok range ${km} 0.01`), '2026-09-26T14:58:56Z Bangkok azel 163.15888 22.61685 0.006 0.006'];
    const d = done(fit(lines)), names = named(d);
    expect(misfit(d)).toBe(true);
    if (names) expect(names[2]).toBe('azel');
    // a good table flown round a point mass: no row is wrong
    const p = done(determineOrbit({ kind: 'determine', el: STATION, jd: JD, table: null, ...J2, degree: 0, source: { kind: 'table', text: good().join('\n'), apparent: false } }));
    expect([misfit(p), named(p)]).toEqual([true, null]);
    // the last rate ten minutes late: the good direction before it would stand out, but the step not taken holds two fifths
    const s = done(fit(['site Bangkok 13.736 100.523 10', '2026-09-26T14:54:46Z Bangkok rate -6.2586845 0.00001', '2026-09-26T14:59:46Z Bangkok rate 6.5773183 0.00001',
      '2026-09-27T04:12:46Z Bangkok azel 231.70063 10.50878 0.006 0.006', '2026-09-27T04:25:46Z Bangkok rate -1.1676560 0.00001',
      '2026-09-27T04:17:46Z Bangkok azel 13.58541 23.24085 0.006 0.006', '2026-09-27T04:18:46Z Bangkok azel 21.96715 13.50179 0.006 0.006']));
    expect([s.why, misfit(s), named(s)]).toEqual(['steps', true, null]);
  }, LONG);

  it('names no row when the rest do not agree without it: a clock is wrong, not a row', () => {
    const at = verText.split(/\r?\n/), i = at.findIndex((l) => l.startsWith('1 08195U'));
    const el = parseTle(at[i].slice(0, 69), at[i + 1].slice(0, 69)).elements as ElementSet;
    const text = ['site Bangkok 13.736 100.523 10', 'site Quito -0.2 -78.5 2850', '2006-06-25T20:00:23Z Bangkok azel 256.42670 36.37913 0.006 0.006',
      '2006-06-25T22:24:23Z Bangkok rate 1.6803001 0.00001', '2006-06-26T00:10:23Z Bangkok rate 0.6016604 0.00001', '2006-06-26T03:41:23Z Bangkok azel 341.99201 30.80038 0.006 0.006',
      '2006-06-26T04:27:23Z Bangkok rate -1.9203430 0.00001', '2006-06-26T05:59:23Z Bangkok rate -3.4221299 0.00001', '2006-06-25T12:35:18Z Quito rate 0.3973524 0.00001',
      '2006-06-25T16:43:18Z Quito azel 340.96518 21.33464 0.006 0.006', '2006-06-25T18:09:18Z Quito azel 323.78493 38.74714 0.006 0.006', '2006-06-26T10:11:18Z Quito azel 334.13018 22.43775 0.006 0.006'].join('\n');
    const d = done(determineOrbit({ kind: 'determine', el, jd: el.jdEpoch + el.jdEpochFrac, table: null, ...J2, source: { kind: 'table', text, apparent: false } }));
    expect([d.why, misfit(d), named(d)]).toEqual(['converged', true, null]);
  }, LONG);

  it('names no row when the 1σ given are too small for all of them alike', () => {
    const d = done(fit(good().map(l => l.replace(/0\.006 0\.006$/, '0.0001 0.0001').replace(/ 0\.01$/, ' 0.0001'))));
    expect(titleOf(d)).toBe('mismatch');
    expect(named(d)).toBeNull();
  }, LONG);

  it('says that six values leave nothing to check the answer by', () => {
    const lines = good(), six = [lines[1], ...lines.slice(2, 4), ...lines.slice(-2)];
    expect(six.slice(1).map(l => l.split(' ')[2])).toEqual(['azel', 'range', 'azel', 'range']);
    expect(exact(done(fit(six)))).toBe(true);
    // with one of them wrong, a fit that does not pass through them is a misfit, and no row can be told
    const d = done(fit(six.map((l, i) => (i === 4 ? l.replace(/range (\S+)/, (_, km) => `range ${Number(km) + 3000}`) : l))));
    expect([misfit(d), exact(d), d.odd]).toEqual([true, false, undefined]);
  }, LONG);

  it('tells a year of the Buddhist era by its line, before any other thing about the line', () => {
    const { lines } = wrong(4, w => { w[0] = w[0].replace(/^\d{4}/, y => String(Number(y) + 543)); });
    expect(parseTable(lines.join('\n'), false)).toEqual({ status: 'parse', line: 5, reason: 'year' });
    expect(fit(lines)).toEqual({ status: 'parse', line: 5, reason: 'year' });
    // 29 February of a Buddhist year is not a date of that year of the common era
    for (const t of ['2569-12-23', '2567-02-29']) expect(parseTable(t + 'T10:00:00Z X range x', false), t).toEqual({ status: 'parse', line: 1, reason: 'year' });
  });

  it('names the first row of the one instant that stands far from every other, before or after them, and fits nothing', () => {
    const later = (l: string, days: number) => l.replace(/^\S+/, t => new Date(Date.parse(t) + days * 86400e3).toISOString().slice(0, 19) + 'Z');
    const alone = (lines: string[], line: number, why: string) => expect(fit(lines), why).toEqual({ status: 'parse', line, reason: 'alone' });
    for (const [at, days] of [[2, 31], [5, -30], [7, 365], [7, -365]]) alone(good().map((l, i) => (i === at ? later(l, days) : l)), at + 1, `${at} ${days}`);
    // both rows of one instant with the month wrong
    expect(good()[4].split(' ')[0]).toBe(good()[5].split(' ')[0]);
    alone(good().map((l, i) => (i === 4 || i === 5 ? later(l, 31) : l)), 5, 'two rows');
  });

  it('fits a geostationary orbit seen every fifteen days, and refuses one of its rows with the year wrong', () => {
    const day = 2 * Math.PI / 1436.07, el: ElementSet = { ...STATION, noKozai: day, ecco: 3e-4, inclo: 1e-3, bstar: 0, ndot: 0, nddot: 0 };
    const sat = satrecFrom(el), rows = [0, 15, 30].map((d) => {
      const r: number[] = [], jd = JD + d;
      expect(sgp4(sat, minutesSinceEpoch(sat, jd), r, [])).toBe(0);
      return `${isoOf(jd2(jd), 0)}Z - pos ${r.map((x) => x.toFixed(3)).join(' ')} 50 50 50`;
    });
    const ask = (lines: string[]) => determineOrbit({ kind: 'determine', el, jd: JD, table: null, ...J2, source: { kind: 'table', text: lines.join('\n'), apparent: false } });
    expect(ask(rows).status).toBe('done');
    expect(ask([rows[0], rows[1].replace('2026', '2027'), rows[2]])).toEqual({ status: 'parse', line: 2, reason: 'alone' });
  }, LONG);
});

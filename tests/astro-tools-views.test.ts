/**
 * The views of src/astro/tools (P3-E0, Task 1): one state in GCRF, EME2000, TEME, ITRF and as a geodetic point, one instant in
 * UTC, UT1, TAI and TT, and a vector along the radial, along-track and cross-track axes. Against the base's own functions,
 * against Orekit (tests/fixtures/astro/tools/views/, made by make_views_fixture.py there) and, for TEME, against Skyfield
 * (tests/fixtures/astro/frames/skyfield-teme.json).
 *
 * The test builds each Frames from the values the fixture copies from the ties, with `framesAt`; TEME is not held to Orekit,
 * whose TEME is 31 mas from the base's by definition.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/views/orekit-views.json';
import skyfield from './fixtures/astro/frames/skyfield-teme.json';
import calendar from './fixtures/astro/tools/calendar/erfa-calendar.json';
import { fromGcrf, rswComponents, stateViews, timeViews, toGcrf, type FrameName } from '../src/astro/tools/views';
import {
  framesAt, gcrfToItrfState, itrfToGcrfState, matT, matVec, type Frames, type Mat3, type State,
} from '../src/astro/base/frames';
import { geodeticFromEcef, type V3 } from '../src/astro/base/geodesy';
import { taiMinusUtc, tdbMinusTt, utcToTai, utcToTt, utcToUt1, type Jd2 } from '../src/astro/base/time';

const vec = (p: number[]): V3 => ({ x: p[0], y: p[1], z: p[2] });
const norm = (a: V3) => Math.hypot(a.x, a.y, a.z);
const dist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const stateOf = (y: number[]): State => ({ r: vec(y.slice(0, 3)), v: vec(y.slice(3, 6)) });
const numbers = (s: State) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];

type Row = (typeof fixture.states)[number];
const states = fixture.states as Row[];
const framesOf = (row: Row): Frames => framesAt({ a: row.utc.a, b: row.utc.b }, { dut1: row.dut1, xp: row.xp, yp: row.yp });
const FRAMES: FrameName[] = ['gcrf', 'eme2000', 'teme', 'itrf'];

/** What the base itself gives for a view: the named matrix applied to r and to v, or the base's state function. */
function baseFrom(name: FrameName, s: State, f: Frames): State {
  if (name === 'gcrf') return { r: { ...s.r }, v: { ...s.v } };
  if (name === 'itrf') return gcrfToItrfState(f, s);
  const m: Mat3 = name === 'eme2000' ? f.gcrfToEme2000 : f.gcrfToTeme;
  return { r: matVec(m, s.r), v: matVec(m, s.v) };
}
function baseTo(name: FrameName, s: State, f: Frames): State {
  if (name === 'gcrf') return { r: { ...s.r }, v: { ...s.v } };
  if (name === 'itrf') return itrfToGcrfState(f, s);
  const m: Mat3 = matT(name === 'eme2000' ? f.gcrfToEme2000 : f.gcrfToTeme);
  return { r: matVec(m, s.r), v: matVec(m, s.v) };
}
function expectSame(got: State, want: State, label: string) {
  const g = numbers(got), w = numbers(want);
  for (let i = 0; i < 6; i++) expect(g[i], `${label} [${i}]`).toBe(w[i]);
}
function expectSameJd(got: Jd2, want: Jd2, label: string) {
  expect(got.a, `${label} a`).toBe(want.a);
  expect(got.b, `${label} b`).toBe(want.b);
}

describe('astro tools views', () => {
  it("each view is the base's own function", () => {
    expect(states).toHaveLength(294);
    for (const row of states) {
      const f = framesOf(row), s = stateOf(row.gcrf);
      const label = `${row.orbit} ${row.k}`;
      for (const name of FRAMES) {
        const out = fromGcrf(name, s, f);
        expectSame(out, baseFrom(name, s, f), `${label} fromGcrf ${name}`);
        const back = toGcrf(name, out, f);
        expectSame(back, baseTo(name, out, f), `${label} toGcrf ${name}`);
      }
      // 'gcrf' returns the numbers bit for bit in a new object
      const g = fromGcrf('gcrf', s, f);
      expect(g, label).not.toBe(s);
      expect(g.r, label).not.toBe(s.r);
      expect(g.v, label).not.toBe(s.v);
      expectSame(g, s, `${label} gcrf copy`);
      const tg = toGcrf('gcrf', s, f);
      expect(tg, label).not.toBe(s);
      expect(tg.r, label).not.toBe(s.r);
      expect(tg.v, label).not.toBe(s.v);
      expectSame(tg, s, `${label} toGcrf gcrf`);
      // the five views
      const all = stateViews(s, f);
      expectSame(all.gcrf, s, `${label} stateViews gcrf`);
      expectSame(all.eme2000, baseFrom('eme2000', s, f), `${label} stateViews eme2000`);
      expectSame(all.teme, baseFrom('teme', s, f), `${label} stateViews teme`);
      const itrf = gcrfToItrfState(f, s);
      expectSame(all.itrf, itrf, `${label} stateViews itrf`);
      const geo = geodeticFromEcef(itrf.r);
      expect(all.geodetic.lat, `${label} lat`).toBe(geo.lat);
      expect(all.geodetic.lon, `${label} lon`).toBe(geo.lon);
      expect(all.geodetic.h, `${label} h`).toBe(geo.h);
    }
  });

  it('there and back', () => {
    for (const row of states) {
      const f = framesOf(row), s = stateOf(row.gcrf);
      for (const name of ['eme2000', 'teme', 'itrf'] as FrameName[]) {
        const back = toGcrf(name, fromGcrf(name, s, f), f);
        expect(dist(back.r, s.r), `${row.orbit} ${row.k} ${name} position`).toBeLessThanOrEqual(1.5e-14 * norm(s.r));
        expect(dist(back.v, s.v), `${row.orbit} ${row.k} ${name} velocity`).toBeLessThanOrEqual(1.5e-14 * norm(s.v));
      }
    }
  });

  it('EME2000 against a second tool', () => {
    for (const row of states) {
      const out = fromGcrf('eme2000', stateOf(row.gcrf), framesOf(row));
      const ref = stateOf(row.eme2000);
      expect(dist(out.r, ref.r), `${row.orbit} ${row.k} position`).toBeLessThanOrEqual(5e-7);
      expect(dist(out.v, ref.v), `${row.orbit} ${row.k} velocity`).toBeLessThanOrEqual(1e-10);
    }
  });

  it('ITRF against a second tool', () => {
    for (const row of states) {
      const out = fromGcrf('itrf', stateOf(row.gcrf), framesOf(row));
      const ref = stateOf(row.itrf);
      expect(dist(out.r, ref.r), `${row.orbit} ${row.k} position`).toBeLessThanOrEqual(9.7e-9 * norm(ref.r));
      expect(dist(out.v, ref.v), `${row.orbit} ${row.k} velocity`).toBeLessThanOrEqual(1.5e-3);
    }
  });

  it('the geodetic point against a second tool', () => {
    for (const row of states) {
      const g = stateViews(stateOf(row.gcrf), framesOf(row)).geodetic;
      const ref = row.geodetic;
      const dlon = Math.abs(Math.atan2(Math.sin(g.lon - ref.lon), Math.cos(g.lon - ref.lon)));
      expect(Math.abs(g.lat - ref.lat), `${row.orbit} ${row.k} latitude`).toBeLessThanOrEqual(9.7e-9);
      expect(dlon * Math.cos(ref.lat), `${row.orbit} ${row.k} longitude`).toBeLessThanOrEqual(9.7e-9);
      expect(Math.abs(g.h - ref.h), `${row.orbit} ${row.k} height`).toBeLessThanOrEqual(5e-4);
    }
  });

  it('TEME against Skyfield', () => {
    let n = 0;
    for (const inst of skyfield.instants) {
      const f = framesAt({ a: inst.utc[0], b: inst.utc[1] }, { dut1: inst.dut1, xp: 0, yp: 0 });
      for (const p of inst.vectors) {
        const zero = { x: 0, y: 0, z: 0 };
        // the fixture holds positions only: the velocity is 0 and only r is compared
        const teme = fromGcrf('teme', { r: vec(p.gcrs), v: zero }, f);
        expect(dist(teme.r, vec(p.teme)), `${inst.utc} ${p.teme} to TEME`).toBeLessThanOrEqual(0.2);
        const gcrs = toGcrf('teme', { r: vec(p.teme), v: zero }, f);
        expect(dist(gcrs.r, vec(p.gcrs)), `${inst.utc} ${p.teme} to GCRF`).toBeLessThanOrEqual(0.2);
        n++;
      }
    }
    expect(n).toBe(60);
  });

  it("components along the orbit's axes", () => {
    expect(fixture.rsw).toHaveLength(100);
    fixture.rsw.forEach((c, i) => {
      const out = rswComponents({ r: c.r, v: c.v }, c.d);
      const bound = 1e-14 * norm(c.d);
      expect(Math.abs(out.r - c.qsw[0]), `case ${i} radial`).toBeLessThanOrEqual(bound);
      expect(Math.abs(out.s - c.qsw[1]), `case ${i} along-track`).toBeLessThanOrEqual(bound);
      expect(Math.abs(out.w - c.qsw[2]), `case ${i} cross-track`).toBeLessThanOrEqual(bound);
    });
  });

  it('along-track is not along the velocity', () => {
    // e = 0.7 and a true anomaly of 90 degrees, in the orbit of the plan's Molniya-like orbit (i = 63.4, node 250, perigee 270 degrees),
    // built here from the perifocal vectors with plain arithmetic
    const mu = 3.986004418e14, a = 2.6554e7, e = 0.7, nu = Math.PI / 2;
    const p = a * (1 - e * e), rr = p / (1 + e * Math.cos(nu)), k = Math.sqrt(mu / p);
    const peri = { r: [rr * Math.cos(nu), rr * Math.sin(nu), 0], v: [-k * Math.sin(nu), k * (e + Math.cos(nu)), 0] };
    const rad = (x: number) => (x * Math.PI) / 180;
    const [ci, si, co, so, cw, sw] = [Math.cos(rad(63.4)), Math.sin(rad(63.4)), Math.cos(rad(250)), Math.sin(rad(250)), Math.cos(rad(270)), Math.sin(rad(270))];
    // perifocal to inertial: R3(-node) R1(-i) R3(-perigee)
    const R = [
      [co * cw - so * sw * ci, -co * sw - so * cw * ci, so * si],
      [so * cw + co * sw * ci, -so * sw + co * cw * ci, -co * si],
      [sw * si, cw * si, ci],
    ];
    const rot = (x: number[]): V3 => ({ x: R[0][0] * x[0] + R[0][1] * x[1] + R[0][2] * x[2], y: R[1][0] * x[0] + R[1][1] * x[1] + R[1][2] * x[2], z: R[2][0] * x[0] + R[2][1] * x[1] + R[2][2] * x[2] });
    const state: State = { r: rot(peri.r), v: rot(peri.v) };
    const sp = norm(state.v);
    const d = { x: (1000 * state.v.x) / sp, y: (1000 * state.v.y) / sp, z: (1000 * state.v.z) / sp };
    expect(dot(state.r, state.v) / (norm(state.r) * sp)).toBeGreaterThan(0.5);   // far from a circular orbit's right angle
    const out = rswComponents(state, d);
    expect(Math.abs(out.r - 573.4623443633282)).toBeLessThanOrEqual(1e-11);
    expect(Math.abs(out.s - 819.2319205190405)).toBeLessThanOrEqual(1e-11);
    expect(Math.abs(out.w - 0)).toBeLessThanOrEqual(1e-11);
  });

  it('one instant in every scale', () => {
    const first = calendar.instants.slice(0, 50);
    expect(first).toHaveLength(50);
    first.forEach((inst, i) => {
      const utc: Jd2 = { a: inst.splits[0].a, b: inst.splits[0].b };
      const dut1 = i % 2 === 0 ? 0.3 : -0.3;
      const tv = timeViews(utc, dut1);
      const label = `instant ${i}`;
      expect(tv.utc, label).not.toBe(utc);
      expectSameJd(tv.utc, utc, `${label} utc`);
      expectSameJd(tv.ut1, utcToUt1(utc, dut1), `${label} ut1`);
      expectSameJd(tv.tai, utcToTai(utc), `${label} tai`);
      expectSameJd(tv.tt, utcToTt(utc), `${label} tt`);
      expect(tv.taiMinusUtc, `${label} TAI - UTC`).toBe(taiMinusUtc(utc));
      expect(tv.dut1, `${label} dut1`).toBe(dut1);
      expect(tv.tdbMinusTt, `${label} TDB - TT`).toBe(tdbMinusTt(utcToTt(utc)));
    });
  });

  it('a non-finite input gives NaN in every number returned', () => {
    const BAD = [NaN, Infinity, -Infinity];
    const row = states[30];
    const f0 = framesOf(row), s0 = stateOf(row.gcrf);
    const MATS = ['gcrfToItrf', 'temeToItrf', 'gcrfToTeme', 'gcrfToEme2000', 'gcrfToPef', 'pole'] as const;
    const stateNumbers = (s: State) => numbers(s);
    const viewNumbers = (v: ReturnType<typeof stateViews>) => [
      ...stateNumbers(v.gcrf), ...stateNumbers(v.eme2000), ...stateNumbers(v.teme), ...stateNumbers(v.itrf), v.geodetic.lat, v.geodetic.lon, v.geodetic.h,
    ];
    /** f with one of its 56 numbers replaced */
    const withBad = (index: number, bad: number): Frames => {
      if (index >= 54) return { ...f0, [index === 54 ? 'gst' : 'gmst82']: bad } as Frames;
      const key = MATS[Math.floor(index / 9)];
      const m = [...f0[key]];
      expect(m).toHaveLength(9);
      m[index % 9] = bad;
      return { ...f0, [key]: m } as Frames;
    };
    const allNaN = (xs: number[], count: number, label: string) => {
      expect(xs, label).toHaveLength(count);
      xs.forEach((x, i) => expect(x, `${label} [${i}]`).toBeNaN());
    };
    const noNaN = (xs: number[], label: string) => xs.forEach((x, i) => expect(Number.isNaN(x), `${label} [${i}]`).toBe(false));

    // the good calls first, so that nothing below passes against a function that always answers NaN
    noNaN(numbers(fromGcrf('itrf', s0, f0)), 'good fromGcrf');
    noNaN(viewNumbers(stateViews(s0, f0)), 'good stateViews');
    noNaN(Object.values(rswComponents(s0, { x: 1, y: 2, z: 3 })), 'good rswComponents');

    for (const bad of BAD) {
      // a state: each of its six numbers, for every frame name, in both directions
      for (let i = 0; i < 6; i++) {
        const y = [...row.gcrf]; y[i] = bad;
        const s = stateOf(y);
        for (const name of FRAMES) {
          allNaN(numbers(fromGcrf(name, s, f0)), 6, `fromGcrf ${name} state[${i}]=${bad}`);
          allNaN(numbers(toGcrf(name, s, f0)), 6, `toGcrf ${name} state[${i}]=${bad}`);
        }
        allNaN(viewNumbers(stateViews(s, f0)), 27, `stateViews state[${i}]=${bad}`);
      }
      // each of the 56 numbers of the frames
      for (let i = 0; i < 56; i++) {
        const f = withBad(i, bad);
        for (const name of FRAMES) {
          allNaN(numbers(fromGcrf(name, s0, f)), 6, `fromGcrf ${name} f[${i}]=${bad}`);
          allNaN(numbers(toGcrf(name, s0, f)), 6, `toGcrf ${name} f[${i}]=${bad}`);
        }
        allNaN(viewNumbers(stateViews(s0, f)), 27, `stateViews f[${i}]=${bad}`);
      }
      // the instant: each part of utc, and dut1
      const utc: Jd2 = { a: 2460389.5, b: 0.25 };
      const tv = (u: Jd2, d: number) => {
        const t = timeViews(u, d);
        return [t.utc.a, t.utc.b, t.ut1.a, t.ut1.b, t.tai.a, t.tai.b, t.tt.a, t.tt.b, t.taiMinusUtc, t.dut1, t.tdbMinusTt];
      };
      noNaN(tv(utc, 0.1), 'good timeViews');
      allNaN(tv({ a: bad, b: utc.b }, 0.1), 11, `timeViews utc.a=${bad}`);
      allNaN(tv({ a: utc.a, b: bad }, 0.1), 11, `timeViews utc.b=${bad}`);
      allNaN(tv(utc, bad), 11, `timeViews dut1=${bad}`);
      // the components: each number of the reference state and of d
      const d = { x: 10, y: 20, z: 30 };
      for (let i = 0; i < 6; i++) {
        const y = [...row.gcrf]; y[i] = bad;
        allNaN(Object.values(rswComponents(stateOf(y), d)), 3, `rswComponents reference[${i}]=${bad}`);
      }
      for (const k of ['x', 'y', 'z'] as const) allNaN(Object.values(rswComponents(s0, { ...d, [k]: bad })), 3, `rswComponents d.${k}=${bad}`);
    }
    // a frame name that is none of the four
    for (const name of ['', 'ITRF', 'ecef', 'j2000'] as unknown as FrameName[]) {
      allNaN(numbers(fromGcrf(name, s0, f0)), 6, `fromGcrf '${name}'`);
      allNaN(numbers(toGcrf(name, s0, f0)), 6, `toGcrf '${name}'`);
    }
    // a reference state with r parallel to v
    allNaN(Object.values(rswComponents({ r: { x: 7e6, y: 0, z: 0 }, v: { x: 7500, y: 0, z: 0 } }, { x: 1, y: 2, z: 3 })), 3, 'r parallel to v');
    allNaN(Object.values(rswComponents({ r: { x: 7e6, y: 1e6, z: -2e6 }, v: { x: 3500, y: 500, z: -1000 } }, { x: 1, y: 2, z: 3 })), 3, 'r parallel to v, oblique');
  });
});

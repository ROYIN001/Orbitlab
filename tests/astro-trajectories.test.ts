/**
 * The reference trajectories of PF-16 (tests/fixtures/astro/trajectories/, made by make_trajectories.py there with
 * Orekit 13.1.9) and the ties that hold the reference to the base's own modules one ingredient at a time:
 * two-body motion (keplerUniversal), the field (fieldAcceleration of EGM2008_20), the Earth-fixed frame (framesAt),
 * the Sun and the Moon (sunState, moonState). No propagator is compared here: that is W-O's.
 * Metres, metres per second, seconds, radians; dates in two parts.
 */
import { describe, expect, it } from 'vitest';
import ties from './fixtures/astro/trajectories/orekit-ties.json';
import station from './fixtures/astro/trajectories/orekit-station.json';
import sunSynchronous from './fixtures/astro/trajectories/orekit-sun-synchronous.json';
import gps from './fixtures/astro/trajectories/orekit-gps.json';
import geostationary from './fixtures/astro/trajectories/orekit-geostationary.json';
import transfer from './fixtures/astro/trajectories/orekit-transfer.json';
import molniya from './fixtures/astro/trajectories/orekit-molniya.json';
import { keplerUniversal } from '../src/astro/base/kepler';
import { fieldAcceleration } from '../src/astro/base/gravity';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { framesAt, type State } from '../src/astro/base/frames';
import { moonState, sunState } from '../src/astro/base/sun-moon';
import type { V3 } from '../src/astro/base/geodesy';

type Level = { noise: { position: number; velocity: number }; states: number[][] };
type Trajectory = {
  name: string; spanDays: number; step: number; gm: number;
  epoch: { utc: string; utcJd: { a: number; b: number } };
  versions: { orekit: string; orekit_jpype: string; jpype1: string };
  data: { commit: string };
  elements: { a: number; e: number; i: number; raan: number; argp: number; nu: number };
  levels: Record<string, Level>;
};

const ORBITS: Trajectory[] = [station, sunSynchronous, gps, geostationary, transfer, molniya];
const GM = 3.986004415e14;
const COMMIT = '2d6edc9118983d95c51303df05db16ada90b7ee2';
/** The table of the work plan: a (m), e, i, node, perigee, true anomaly (deg), span (days). */
const TABLE: Record<string, { a: number; e: number; i: number; raan: number; argp: number; nu: number; days: number }> = {
  station: { a: 6778137, e: 0.001, i: 51.6, raan: 20, argp: 60, nu: 0, days: 1 },
  'sun-synchronous': { a: 7078137, e: 0.001, i: 98.19, raan: 80, argp: 90, nu: 0, days: 1 },
  gps: { a: 26559800, e: 0.01, i: 55, raan: 120, argp: 30, nu: 0, days: 3 },
  geostationary: { a: 42164170, e: 0.0003, i: 0.05, raan: 0, argp: 0, nu: 200, days: 3 },
  transfer: { a: 24396137, e: 0.728312, i: 27, raan: 10, argp: 178, nu: 0, days: 2 },
  molniya: { a: 26554000, e: 0.72, i: 63.4, raan: 250, argp: 270, nu: 180, days: 2 },
};
const WITH_DRAG = ['station', 'transfer'];
/**
 * What each level adds at the end of the span, as the task's table "The size of each term and the reference's
 * noise" prints it (position m, velocity m/s); `sun-synchronous` radiation is 1.92 m, the task's 1.93 being a
 * double rounding. J2 = B − A, rest of the field = C − B, Sun and Moon = D − C, radiation = E − D, drag = F − E.
 */
const TERMS: Record<string, [string, string, number, number][]> = {
  station: [['B', 'A', 307.7e3, 618], ['C', 'B', 13.42e3, 14.6], ['D', 'C', 100.1, 0.110], ['E', 'D', 5.13, 5.8e-3], ['F', 'E', 17.39e3, 19.6]],
  'sun-synchronous': [['B', 'A', 2066e3, 2180], ['C', 'B', 15.30e3, 15.6], ['D', 'C', 67.2, 0.066], ['E', 'D', 1.92, 2.5e-3]],
  gps: [['B', 'A', 59.95e3, 8.14], ['C', 'B', 1701, 0.236], ['D', 'C', 8541, 1.32], ['E', 'D', 505, 0.056]],
  geostationary: [['B', 'A', 59.04e3, 4.31], ['C', 'B', 5599, 0.407], ['D', 'C', 20.84e3, 1.58], ['E', 'D', 1382, 0.077]],
  transfer: [['B', 'A', 2075e3, 238], ['C', 'B', 10.89e3, 1.46], ['D', 'C', 6284, 0.944], ['E', 'D', 91.8, 0.022], ['F', 'E', 13.08e3, 1.65]],
  molniya: [['B', 'A', 100.6e3, 7.53], ['C', 'B', 1393, 0.0154], ['D', 'C', 2600, 0.335], ['E', 'D', 77.4, 7.2e-3]],
};

// local arithmetic, so that a reference value never goes through a module under test
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: V3) => Math.hypot(a.x, a.y, a.z);
const dist = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** The angle between two vectors, atan2(|a × b|, a · b). */
const angle = (a: V3, b: V3) => Math.atan2(norm(cross(a, b)), dot(a, b));
const state = (s: number[]): State => ({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } });
/** The small rotation between two row-major matrices: half the antisymmetric part of M·Eᵀ. */
const rotation = (M: readonly number[], E: readonly number[]) => {
  const D = (i: number, j: number) => M[3 * i] * E[3 * j] + M[3 * i + 1] * E[3 * j + 1] + M[3 * i + 2] * E[3 * j + 2];
  return Math.hypot(D(2, 1) - D(1, 2), D(0, 2) - D(2, 0), D(1, 0) - D(0, 1)) / 2;
};
const DEG = Math.PI / 180;

describe('astro trajectories (PF-16)', () => {
  it('two-body: the reference is a Kepler orbit', () => {
    for (const o of ORBITS) {
      const A = o.levels.A.states, s0 = state(A[0]);
      A.forEach((s, k) => {
        const want = keplerUniversal(s0, k * o.step, GM), got = state(s);
        expect(dist(got.r, want.r), `${o.name} at ${k} h, position`).toBeLessThanOrEqual(1e-3);
        expect(dist(got.v, want.v), `${o.name} at ${k} h, velocity`).toBeLessThanOrEqual(1e-6);
      });
    }
  });

  it("the field: Orekit's acceleration equals the base's", () => {
    const f = ties.field;
    expect(f.points).toHaveLength(200);
    expect(f.gm).toBe(EGM2008_20.gm);
    expect(f.radius).toBe(EGM2008_20.radius);
    for (const p of f.points) {
      const a = fieldAcceleration(EGM2008_20, p.r);
      expect(dist(a, p.a) / norm(p.a), JSON.stringify(p.r)).toBeLessThanOrEqual(1e-10);
    }
  });

  it("the frames: Orekit's Earth-fixed frame against the base's", () => {
    const I = ties.frames.instants;
    expect(I).toHaveLength(73);
    for (const s of I) {
      const E = framesAt(s.utc, { dut1: s.dut1, xp: s.xp, yp: s.yp }).gcrfToItrf;
      expect(rotation(s.gcrfToItrf, E), `${s.utc.a} + ${s.utc.b}`).toBeLessThanOrEqual(9.7e-9);
    }
  });

  it("the Sun and the Moon: Orekit's against the base's", () => {
    const I = ties.sunMoon.instants;
    expect(I).toHaveLength(73);
    for (const s of I) {
      const what = `${s.tt.a} + ${s.tt.b}`;
      const sun = sunState(s.tt).r, moon = moonState(s.tt).r;
      expect(angle(sun, s.sun), `${what} Sun direction`).toBeLessThanOrEqual(0.01 * DEG);
      expect(angle(moon, s.moon), `${what} Moon direction`).toBeLessThanOrEqual(0.01 * DEG);
      expect(Math.abs(norm(sun) / norm(s.sun) - 1), `${what} Sun distance`).toBeLessThanOrEqual(1e-3);
      expect(Math.abs(norm(moon) / norm(s.moon) - 1), `${what} Moon distance`).toBeLessThanOrEqual(5e-4);
    }
  });

  it('the reference is steady', () => {
    let n = 0;
    for (const o of ORBITS)
      for (const [label, level] of Object.entries(o.levels)) {
        if (label === 'G') continue; // held below, under the limit of A to D: it has no radiation pressure
        const bound = label === 'E' || label === 'F' ? 0.5 : 1e-3;
        expect(level.noise.position, `${o.name} ${label}`).toBeLessThanOrEqual(bound);
        n++;
      }
    expect(n).toBe(32);
    let g = 0;
    for (const o of ORBITS) {
      if (!('G' in o.levels)) continue;
      // 1e-3 m, not the 0.5 m of E and F: level F stored under the name G (0.047 m on station) must fail here
      expect(o.levels.G.noise.position, `${o.name} G`).toBeLessThanOrEqual(1e-3);
      g++;
    }
    expect(g).toBe(2);
  });

  it('each level adds the term the plan measured', () => {
    const last = (o: Trajectory, label: string) => state(o.levels[label].states[o.levels[label].states.length - 1]);
    let n = 0;
    for (const o of ORBITS)
      for (const [hi, lo, dr, dv] of TERMS[o.name]) {
        const a = last(o, hi), b = last(o, lo), what = `${o.name} ${hi} − ${lo}`;
        expect(Math.abs(dist(a.r, b.r) / dr - 1), `${what} position`).toBeLessThanOrEqual(0.01);
        expect(Math.abs(dist(a.v, b.v) / dv - 1), `${what} velocity`).toBeLessThanOrEqual(0.01);
        n += 2;
      }
    expect(n).toBe(52);
    // level G is D with drag alone: what it adds to D is within 1 % of what drag adds to E
    for (const o of ORBITS.filter((x) => WITH_DRAG.includes(x.name))) {
      const d = last(o, 'D'), e = last(o, 'E'), f = last(o, 'F'), g = last(o, 'G');
      expect(Math.abs(dist(g.r, d.r) / dist(f.r, e.r) - 1), `${o.name} G − D against F − E, position`).toBeLessThanOrEqual(0.01);
      expect(Math.abs(dist(g.v, d.v) / dist(f.v, e.v) - 1), `${o.name} G − D against F − E, velocity`).toBeLessThanOrEqual(0.01);
    }
  });

  it('the node moves as J2 says', () => {
    const t = TABLE.station, B = station.levels.B.states;
    const end = state(B[B.length - 1]);
    const h = cross(end.r, end.v);
    const node = Math.atan2(h.x, -h.y); // n = ẑ × h = (−h_y, h_x, 0)
    let moved = node - t.raan * DEG;
    moved -= 2 * Math.PI * Math.round(moved / (2 * Math.PI));
    const F = EGM2008_20, J2 = -Math.sqrt(5) * F.c[3]; // C̄(2,0) at index n(n+1)/2 + m = 3
    const a = t.a, e = t.e, i = t.i * DEG, p = a * (1 - e * e);
    const want = -1.5 * Math.sqrt(F.gm / a ** 3) * J2 * (F.radius / p) ** 2 * Math.cos(i) * 86400;
    expect(Math.abs(moved / want - 1)).toBeLessThanOrEqual(0.01);
  });

  it('the files are whole', () => {
    expect(ORBITS.map((o) => o.name)).toEqual(Object.keys(TABLE));
    for (const o of ORBITS) {
      const t = TABLE[o.name];
      expect(o.versions.orekit).toBe('13.1.9');
      expect(o.versions.orekit_jpype).toBe('13.1.9.0');
      expect(o.versions.jpype1).toBe('1.7.1');
      expect(o.data.commit).toBe(COMMIT);
      for (const k of ['a', 'e', 'i', 'raan', 'argp', 'nu'] as const) expect(o.elements[k], `${o.name} ${k}`).toBe(t[k]);
      expect(o.spanDays).toBe(t.days);
      expect(o.step).toBe(3600);
      expect(o.gm).toBe(GM);
      expect(o.epoch.utc).toBe('2024-03-20T12:00:00Z');
      expect(o.epoch.utcJd.a).toBe(2460389.5);
      expect(o.epoch.utcJd.b).toBe(0.5);
      expect('G' in o.levels, `${o.name} G`).toBe(WITH_DRAG.includes(o.name));
      expect(Object.keys(o.levels).filter((k) => k !== 'G')).toEqual(WITH_DRAG.includes(o.name) ? ['A', 'B', 'C', 'D', 'E', 'F'] : ['A', 'B', 'C', 'D', 'E']);
      for (const [label, level] of Object.entries(o.levels)) {
        expect(level.states, `${o.name} ${label}`).toHaveLength((t.days * 86400) / 3600 + 1);
        for (const s of level.states) {
          expect(s).toHaveLength(6);
          for (const x of s) expect(Number.isFinite(x), `${o.name} ${label}`).toBe(true);
        }
        expect(Number.isFinite(level.noise.position) && Number.isFinite(level.noise.velocity)).toBe(true);
      }
    }
    expect(ties.versions.orekit).toBe('13.1.9');
    expect(ties.data.commit).toBe(COMMIT);
  });
});

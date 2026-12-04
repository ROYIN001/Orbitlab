/**
 * The long-term propagator (roadmap P07): each force against what it must
 * reproduce, the two methods against each other, and the guarantee that the
 * flight does not use it. The drag's average over an eccentric revolution
 * (P2.5) is held to a fine even sampling of it.
 */
import { describe, expect, it } from 'vitest';
import { parseSync } from 'vite';
import { ALL_FORCES, ECSS_LEVELS, airDensity, dragRates, elementsOf, propagate, stateAt, type EcssLevel, type ForceModel } from '../src/astro/propagate';
import { moonPosition, sunPosition, AU, type V3 } from '../src/physics/ephemeris-series';
import { jd2 } from '../src/astro/base/time';
import { J2_EARTH, MU_EARTH, OMEGA_EARTH, R_EARTH } from '../src/physics/constants';

const DEG = Math.PI / 180;
const JD = 2461310.5; // 2026-09-25
const NONE: ForceModel = { j2: false, j3j4: false, drag: false, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate };

function circular(alt: number, incDeg: number): { r: V3; v: V3 } {
  const r = R_EARTH + alt, v = Math.sqrt(MU_EARTH / r), i = incDeg * DEG;
  return { r: [r, 0, 0], v: [0, v * Math.cos(i), v * Math.sin(i)] };
}

describe('forces (P07)', () => {
  it('places the Sun and the Moon', () => {
    expect(Math.hypot(...sunPosition(2451545)) / AU).toBeCloseTo(0.9833, 3);
    // Meeus, Astronomical Algorithms, example 47.a: 1992 April 12, 0h TD, 368 409.7 km
    expect(Math.hypot(...moonPosition(2448724.5)) / 1000).toBeCloseTo(368410, -3);
    for (let d = 0; d < 30; d++) {
      const m = Math.hypot(...moonPosition(JD + d)) / 1000;
      expect(m).toBeGreaterThan(355000);
      expect(m).toBeLessThan(407500);
    }
  });

  // Retired in W-O with the functions they tested (`gravityAcceleration`, `inShadow`, `acceleration`), which the core
  // replaces: the gravity against a potential by rows B to D of `cowell: PF-16 levels A to D`, the shadow by
  // `cowell: the shadow is the reference's`, and the drag by rows G of `cowell: PF-16 levels E and G`
  // (tests/astro-propagate-cowell.test.ts).

  it('averages the drag over an eccentric revolution as a fine even sampling does', () => {
    // a geostationary transfer orbit, perigee 200 km: the air is met over a few degrees about the perigee
    const rp = R_EARTH + 200e3, ra = R_EARTH + 35786e3, a = (rp + ra) / 2, e = (ra - rp) / (ra + rp);
    const sc = { mass: 3000, area: 15, cd: 2.2, cr: 1.3 };
    const f = { ...NONE, drag: true };
    for (const el of [{ a, e, i: 27 * DEG, raan: 1, argp: 2, M: 0 }, { a: R_EARTH + 400e3, e: 0.001, i: 51.6 * DEG, raan: 1, argp: 2, M: 0 }]) {
      const got = dragRates(el, jd2(JD), f, sc);
      // the same Gauss equation by 20 000 even points of eccentric anomaly
      let da = 0;
      const N = 20000;
      for (let k = 0; k < N; k++) {
        const E = (2 * Math.PI * (k + 0.5)) / N;
        const { r, v } = stateAt(el, E);
        const rho = airDensity(r, jd2(JD), ECSS_LEVELS.moderate);
        const vr: V3 = [v[0] + OMEGA_EARTH * r[1], v[1] - OMEGA_EARTH * r[0], v[2]];
        const kd = -0.5 * rho * sc.cd * (sc.area / sc.mass) * Math.hypot(...vr);
        da += (Math.hypot(...r) / el.a / N) * ((2 * el.a * el.a) / MU_EARTH) * kd * (v[0] * vr[0] + v[1] * vr[1] + v[2] * vr[2]);
      }
      expect(got.da / da, `e = ${el.e}`).toBeGreaterThan(0.97);
      expect(got.da / da, `e = ${el.e}`).toBeLessThan(1.03);
    }
  });
});

describe('propagation (P07)', () => {
  it('turns the plane at J2’s secular rate', () => {
    // State corrected and reference rewritten 2026-12-04 (PA-P, the mean-element fix of the S20 audit follow-up; the
    // owner's signature of docs/development/reports/PA-P-rerecord-2.md, row 38). The Kepler state of chosen elements
    // is a state of MEAN elements, so the mean run reads it as 'mean'. And the mean method now carries J2 at the
    // second order, so the rate it is held to is J2's secular node rate to that order, Brouwer (1959), "Solution of
    // the problem of artificial satellite theory without drag", Astron. J. 64, 378–397, eq. (41) without its J4 term:
    //   dΩ/dt = n { −3 γ2' θ + (3/8) γ2'² [(−5 + 12 η + 9 η²) θ + (−35 − 36 η − 5 η²) θ³] },
    // with γ2' = J2 R² / (2 a² η⁴), η = √(1 − e²) and θ = cos i. The first term is the first-order rate this test held
    // before, −(3/2) n J2 (R/p)² cos i; on this circle (η = 1) the second is 7.75e-4 of it, more than the bound.
    const { r, v } = circular(500e3, 51.6);
    const days = 10;
    const res = propagate(r, v, jd2(JD), { method: 'mean', state: 'mean', duration: days * 86400, forces: { ...NONE, j2: true }, spacecraft: { mass: 1, area: 0, cd: 0, cr: 0 } });
    const a = R_EARTH + 500e3, n = Math.sqrt(MU_EARTH / a ** 3);
    const theta = Math.cos(51.6 * DEG), eta = 1, gamma = (J2_EARTH * R_EARTH ** 2) / (2 * a * a * eta ** 4);
    const first = -3 * n * gamma * theta;
    const second = (3 / 8) * n * gamma * gamma * ((-5 + 12 * eta + 9 * eta * eta) * theta + (-35 - 36 * eta - 5 * eta * eta) * theta ** 3);
    const rate = first + second;
    const last = res.samples[res.samples.length - 1];
    const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
    expect(wrap(last.raan) / (rate * days * 86400)).toBeCloseTo(1, 3);
    // the first-order rate alone is out of that bound (5e-4): the second-order part is seen
    expect(Math.abs(wrap(last.raan) / (first * days * 86400) - 1)).toBeGreaterThan(5e-4);
    // and Cowell integrating the force agrees to a few hundredths of a degree a day. Both methods are handed the
    // state as 'mean' (corrected after the independent review of the re-record, 2026-12-04), so that both start from
    // the same mean orbit: the Cowell method converts it to the osculating state of that orbit before it integrates.
    // With the Cowell run left 'osculating' it flew the Kepler state itself, another orbit by J2's short-period terms,
    // and the two ended 0.162° apart; from the same orbit they end 0.017° apart, against the 0.5° held here.
    const cow = propagate(r, v, jd2(JD), { method: 'cowell', state: 'mean', duration: days * 86400, forces: { ...NONE, j2: true }, spacecraft: { mass: 1, area: 0, cd: 0, cr: 0 }, samples: 10 });
    const cl = cow.samples[cow.samples.length - 1];
    expect(Math.abs(wrap(cl.raan - last.raan)) / DEG).toBeLessThan(0.05 * days);
  });

  it('keeps a Kepler orbit exactly with every force off', () => {
    const { r, v } = circular(700e3, 98);
    const res = propagate(r, v, jd2(JD), { method: 'cowell', state: 'osculating', duration: 5 * 86400, forces: NONE, spacecraft: { mass: 1, area: 0, cd: 0, cr: 0 }, samples: 5 });
    const a0 = elementsOf(r, v).a;
    for (const s of res.samples) expect(Math.abs(s.a - a0)).toBeLessThan(1);
  });

  it('decays a space station by a few kilometres a month, and both methods agree', () => {
    const { r, v } = circular(420e3, 51.6);
    const sc = { mass: 420000, area: 1600, cd: 2.2, cr: 1.3 };
    const month = 30 * 86400;
    const mean = propagate(r, v, jd2(JD), { method: 'mean', state: 'osculating', duration: month, forces: { ...NONE, j2: true, drag: true }, spacecraft: sc });
    const meanLoss = (mean.samples[0].a - mean.samples[mean.samples.length - 1].a) / 1000;
    expect(meanLoss).toBeGreaterThan(1);
    expect(meanLoss).toBeLessThan(6);
    // Cowell, averaged over the first and the last day (sixteen revolutions)
    // so that J2's short-period swing of the osculating a averages out
    const cow = propagate(r, v, jd2(JD), { method: 'cowell', state: 'osculating', duration: month, forces: { ...NONE, j2: true, drag: true }, spacecraft: sc, samples: 30 * 96 });
    const avg = (from: number, to: number) => {
      const s = cow.samples.filter((x) => x.t >= from && x.t < to);
      return s.reduce((acc, x) => acc + x.a, 0) / s.length;
    };
    const cowLoss = (avg(0, 86400) - avg(month - 86400, month + 1)) / 1000;
    const meanOver29 = meanLoss * 29 / 30;
    expect(cowLoss / meanOver29).toBeGreaterThan(0.75);
    expect(cowLoss / meanOver29).toBeLessThan(1.25);
  }, 60_000);

  // R05: at ECSS's fixed levels; the measured Sun is tests/activity.test.ts's, against re-entries on record
  it('brings a CubeSat down from 400 km within months when the Sun is active, a few years when it is quiet', () => {
    const { r, v } = circular(400e3, 51.6);
    const life = (level: EcssLevel) => propagate(r, v, jd2(JD), {
      method: 'mean', state: 'mean', duration: 5 * 365 * 86400, forces: { ...ALL_FORCES, activity: ECSS_LEVELS[level] }, spacecraft: { mass: 1.33, area: 0.01, cd: 2.2, cr: 1.3 },
    }).lifetime! / 86400;
    const [lo, mid, hi] = [life('low'), life('moderate'), life('high')];
    expect(hi).toBeLessThan(mid);
    expect(mid).toBeLessThan(lo);
    expect(hi).toBeGreaterThan(30);
    expect(hi).toBeLessThan(365);
    expect(lo).toBeLessThan(4 * 365);
  });

  it('tilts a geostationary orbit by the Sun and the Moon at about 0.9° a year', () => {
    const { r, v } = circular(35786e3, 0);
    const res = propagate(r, v, jd2(JD), { method: 'cowell', state: 'osculating', duration: 120 * 86400, forces: { ...NONE, j2: true, sun: true, moon: true }, spacecraft: { mass: 3000, area: 30, cd: 2.2, cr: 1.3 }, samples: 4, tolerance: 1e-9 });
    const perYear = (res.samples[res.samples.length - 1].i / DEG) * (365 / 120);
    expect(perYear).toBeGreaterThan(0.6);
    expect(perYear).toBeLessThan(1.2);
  }, 60_000);

  it('lets sunlight pressure pump a light satellite’s eccentricity', () => {
    const { r, v } = circular(20000e3, 55);
    const run = (srp: boolean) => propagate(r, v, jd2(JD), { method: 'cowell', state: 'osculating', duration: 30 * 86400, forces: { ...NONE, srp }, spacecraft: { mass: 100, area: 10, cd: 2.2, cr: 1.5 }, samples: 1, tolerance: 1e-9 });
    const e0 = run(false).samples.at(-1)!.e, e1 = run(true).samples.at(-1)!.e;
    expect(e1 - e0).toBeGreaterThan(1e-5);
  }, 60_000);

  it('can be stopped', () => {
    const { r, v } = circular(500e3, 51.6);
    let calls = 0;
    const res = propagate(r, v, jd2(JD), { method: 'cowell', state: 'osculating', duration: 30 * 86400, forces: ALL_FORCES, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 }, onProgress: () => ++calls < 3 });
    expect(res.samples.at(-1)!.t).toBeLessThan(30 * 86400 * 0.1);
  });
});

/** The module `src/astro/propagate`, named with or without a trailing slash or file. */
const ASTRO_PROPAGATE = /(^|\/)astro\/propagate(\/|$)/;

/** Runtime module references, excluding TypeScript declarations erased at build time. */
function usesPropagatorAtRuntime(text: string): boolean {
  const parsed = parseSync('boundary.ts', text, { lang: 'ts' });
  expect(parsed.errors).toEqual([]);
  const visit = (value: unknown): boolean => {
    if (!value || typeof value !== 'object') return false;
    const node = value as Record<string, unknown>;
    if (node.type === 'ImportDeclaration' || node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration' || node.type === 'ImportExpression') {
      const source = node.source as { value?: unknown } | undefined;
      if (typeof source?.value === 'string' && ASTRO_PROPAGATE.test(source.value)) {
        if (node.importKind === 'type' || node.exportKind === 'type') return false;
        const specifiers = node.specifiers as { type: string; importKind?: string; exportKind?: string }[] | undefined;
        if (specifiers?.length && specifiers.every((s) => s.importKind === 'type' || s.exportKind === 'type')) return false;
        return true;
      }
    }
    return Object.values(node).some((child) => Array.isArray(child) ? child.some(visit) : visit(child));
  };
  return visit(parsed.program);
}

describe('the flight is untouched (P07)', () => {
  it.each([
    ['import type { Activity, DailyActivity } from "../astro/propagate/activity";', false],
    ['import { type Activity } from "../astro/propagate/activity";', false],
    ['export type { Activity } from "../astro/propagate/activity";', false],
    ['type Activity = import("../astro/propagate/activity").Activity;', false],
    ['// import { propagate } from "../astro/propagate/front";', false],
    ['import { propagate } from "../astro/propagate";', true],
    ['import { type Activity, ECSS_LEVELS } from "../astro/propagate/activity";', true],
    ['import "../astro/propagate/front";', true],
    ['export { propagate } from "../astro/propagate/front";', true],
    ['export * from "../astro/propagate/";', true],
    ['async function later() { return import("../astro/propagate/front"); }', true],
  ] as const)('classifies runtime dependency in %s', (text, expected) => {
    expect(usesPropagatorAtRuntime(text)).toBe(expected);
  });

  it('imports the propagator from nothing that flies the ascent or judges the orbit', () => {
    const src = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const users = Object.entries(src)
      .filter(([path, text]) => !path.includes('/astro/propagate/') && usesPropagatorAtRuntime(text))
      .map(([path]) => path.replace('../src/', ''));
    // the lifetime window, its worker, the app wiring that opens it, the Orbit section (S03), and the
    // worksheets from real cases, which predict a re-entry (P2.5)
    const allowed = (p: string) => p.startsWith('ui/') || p.startsWith('orbit/') || p === 'main.ts'
      || p === 'physics/lifetime.worker.ts' || p === 'physics/lifetime-job.ts' || p === 'worksheets/cases.ts';
    expect(users.filter((p) => !allowed(p))).toEqual([]);
    expect(users.some((p) => p.startsWith('physics/sim/') || p.startsWith('physics/rigid/') || p === 'physics/simulation.ts')).toBe(false);
  });
});

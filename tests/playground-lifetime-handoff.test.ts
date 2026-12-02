/**
 * What the playground hands the lifetime dialog (PA-P, Task 3; plan docs/development/plan/S20-audit-followup.md,
 * section 3.2, "The playground"), written before the change existed.
 *
 * The playground keeps how its orbit came in. An orbit from a preset, typed fields, the repeat tool, a design or a Thai
 * satellite's set is mean (its Kepler state is a container of elements). An orbit from a flight's end state or from the
 * sky is osculating at the instant it came in; for the lifetime dialog the playground converts that entry state once
 * with `meanFromOsc`, carries those mean elements to its own time by its own motion, and hands them over as mean.
 *
 * The function under test, in src/orbit/playground-model.ts (the signature is the one `openLifetime` has at hand):
 *
 *   lifetimeHandoff(orbit: Orbit, t: number, j2: boolean, entry: { r: Vec3; v: Vec3; jd: number } | null)
 *     : { r: Vec3; v: Vec3; jd: number; elements: 'mean' }
 *
 * `orbit` is the playground's orbit, `t` its time (s after `orbit.jd0`), `j2` its J2 flag, `entry` the kept entry state
 * (m and m/s, the simulator's frame, `Vec3` as `orbitFromState` takes it; `jd` the instant it came in, which is
 * `orbit.jd0` for an orbit made by `orbitFromState`), null for every other way in or once the orbit has been edited or
 * a plan adopted. The result is what `handoffFromState` takes beside the spacecraft and the label; `jd` is
 * `orbit.jd0 + t / 86400`. With `entry` null the state is today's, `stateAt(orbit, t, j2)`, and 'mean'.
 *
 * GM and J2 of the two sides. The playground's motion (src/orbit/kepler.ts `stateAt`, `secularRates`) uses
 * MU_EARTH = 3.986004418e14, J2_EARTH = 1.08262668e-3 and R_EARTH = 6378137 m; the conversion `meanFromOsc` uses the
 * field's (EGM2008_20: GM 3.986004415e14, radius 6378136.3 m, J2 from its C(2,0)). They differ by 7.5e-10 (GM) and
 * 1.1e-7 (radius) in relative terms. A Kepler state made with one GM and read with the other has a speed that differs by
 * 2.8e-6 m/s, so the expected states below are made with the playground's own GM (`stateFromElements`, MU_EARTH) and the
 * handed state is read back with the playground's `elementsFromState` (the same MU_EARTH); the 1e-6 m and 1e-9 m/s of
 * check (i) hold against that, and an implementation that built the handed state with the field's GM would fail them
 * on purpose: the plan says the playground's own motion. The J2 rates of check (ii) are the playground's own
 * (`secularRates` of kepler.ts, which `stateAt` applies), at the mean elements; their difference from the field's
 * J2 (5e-7 relative) is not hidden: it is the difference between the module's conversion and the playground's motion,
 * and no bound here is set from it, because the check is of the playground's use of the rate it has.
 *
 * Check (iii) is the independent one: the mean-method lifetime from the handed state is the same wherever on one
 * drag-free Cowell trajectory (J2 alone, the core's own motion) the entry state was taken.
 */
import { describe, expect, it } from 'vitest';
import { ECSS_LEVELS, meanFromOsc, oscFromMean, propagate, type V3 } from '../src/astro/propagate';
import { gcrfToTemeState, propagateCowell, temeToGcrfState, type Forces } from '../src/astro/propagate/core';
import { zeroEop } from '../src/astro/propagate/density';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { jd2, type Jd2 } from '../src/astro/base/time';
import { orbitFromState, secularRates, stateAt, type Orbit } from '../src/orbit/kepler';
import { lifetimeHandoff } from '../src/orbit/playground-model';
import { elementsFromState, meanFromTrue, stateFromElements, trueFromMean } from '../src/physics/orbital';
import { MU_EARTH } from '../src/physics/constants';

const DEG = Math.PI / 180;
const wrapPi = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x));
const v3 = (a: V3): { x: number; y: number; z: number } => ({ x: a[0], y: a[1], z: a[2] });
const arr = (p: { x: number; y: number; z: number }): V3 => [p.x, p.y, p.z];
const dist = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }): number => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);

/** The mean elements of a 400 km, 51.6 degree orbit with a little eccentricity, at its node (perigee at the node, mean anomaly 0). */
const MEAN = { a: 6778137, e: 0.001, i: 51.6 * DEG, raan: 0.7, argp: 0, M: 0 };
const JD0 = 2460390.0;
const EPOCH: Jd2 = { a: 2460389.5, b: 0.5 };
/** The osculating state of those mean elements at that instant: what a flight's end state or the sky would give. */
const OSC = oscFromMean(MEAN);
const entryOf = (state: { r: V3; v: V3 }, jd = JD0) => ({ r: v3(state.r), v: v3(state.v), jd });
const ENTRY = entryOf(OSC);
/** The orbit the playground holds after loading that entry state (`handoffOrbit`: osculating elements taken as the mean ones). */
const orbitOf = (e: { r: { x: number; y: number; z: number }; v: { x: number; y: number; z: number }; jd: number }): Orbit => orbitFromState(e.r, e.v, e.jd);

describe('C(i) with an entry state at time 0: the Kepler state of its mean elements', () => {
  const h = lifetimeHandoff(orbitOf(ENTRY), 0, true, ENTRY);
  const mean = meanFromOsc(arr(ENTRY.r), arr(ENTRY.v));
  const expected = stateFromElements(mean.a, mean.e, mean.i, mean.raan, mean.argp, trueFromMean(mean.M, mean.e));

  it('is the Kepler state of meanFromOsc(entry), to 1e-6 m and 1e-9 m/s, handed over as mean', () => {
    expect(dist(h.r, expected.r), 'position, m').toBeLessThan(1e-6);
    expect(dist(h.v, expected.v), 'velocity, m/s').toBeLessThan(1e-9);
    expect(h.elements).toBe('mean');
    expect(Math.abs(h.jd - JD0)).toBeLessThan(1e-8);
  });

  it('differs from the entry state by the short-period amount: the semi-major axis by more than 1 km (Brouwer: about 6 km at the node of a 400 km, 51.6 degree orbit)', () => {
    const a = elementsFromState(h.r, h.v).a, aEntry = elementsFromState(ENTRY.r, ENTRY.v).a;
    expect(Math.abs(a - aEntry), `handed a ${a.toFixed(1)} m, entry a ${aEntry.toFixed(1)} m`).toBeGreaterThan(1000);
    // and the construction's own mean a is what came back, to a metre (the inverse of the conversion that made the entry)
    expect(Math.abs(a - MEAN.a)).toBeLessThan(1);
    // Brouwer's 6 km in a is about 3.4 m/s in the speed at 400 km (v dv = mu da / 2 a^2)
    expect(dist(h.v, ENTRY.v), 'the velocity moved, m/s').toBeGreaterThan(1);
  });
});

describe('C(ii) with an entry state and a later time: the mean elements carried by the playground\'s own motion', () => {
  const DAY = 86400;
  const mean = meanFromOsc(arr(ENTRY.r), arr(ENTRY.v));
  const o = orbitOf(ENTRY);

  /** the handed state's elements as the playground reads them (MU_EARTH): a, e, i, node, perigee and the mean anomaly */
  const read = (h: { r: { x: number; y: number; z: number }; v: { x: number; y: number; z: number } }) => {
    const el = elementsFromState(h.r, h.v);
    return { a: el.a, e: el.e, i: el.i, raan: el.raan, argp: el.argp, M: meanFromTrue(el.nu, el.e) };
  };

  it('J2 on: a, e and i are the mean elements\' (1e-6 relative), the node, the perigee and the mean anomaly have moved by the playground\'s secular rates (1e-9 rad)', () => {
    const h = lifetimeHandoff(o, DAY, true, ENTRY);
    const got = read(h);
    expect(Math.abs(got.a / mean.a - 1), 'a').toBeLessThan(1e-6);
    expect(Math.abs(got.e / mean.e - 1), 'e').toBeLessThan(1e-6);
    expect(Math.abs(got.i / mean.i - 1), 'i').toBeLessThan(1e-6);
    // the playground's own rates (kepler.ts secularRates, the ones its stateAt applies) at the mean elements
    const rates = secularRates({ a: mean.a, e: mean.e, i: mean.i }, true);
    expect(Math.abs(wrapPi(got.raan - (mean.raan + rates.raanDot * DAY))), 'node, rad').toBeLessThan(1e-9);
    expect(Math.abs(wrapPi(got.argp - (mean.argp + rates.argpDot * DAY))), 'perigee, rad').toBeLessThan(1e-9);
    expect(Math.abs(wrapPi(got.M - (mean.M + rates.meanMotion * DAY))), 'mean anomaly, rad').toBeLessThan(1e-8);
    expect(h.elements).toBe('mean');
    expect(Math.abs(h.jd - (JD0 + 1))).toBeLessThan(1e-8);
  });

  it('J2 on: the node has turned by J2\'s known rate (about -5.0 degrees in a day at 400 km and 51.6 degrees), so the rate was applied at all', () => {
    // -1.5 n J2 (R/p)^2 cos i, written here with the textbook constants and the mean elements of the construction
    const n = Math.sqrt(MU_EARTH / MEAN.a ** 3), p = MEAN.a * (1 - MEAN.e ** 2);
    const rate = -1.5 * n * 1.08262668e-3 * (6378137 / p) ** 2 * Math.cos(MEAN.i);
    const turned = wrapPi(read(lifetimeHandoff(o, DAY, true, ENTRY)).raan - mean.raan);
    expect(turned / DEG, 'degrees in a day').toBeLessThan(-4.9);
    expect(turned / DEG).toBeGreaterThan(-5.1);
    // the independent rate to 0.5 %: the mean a it is taken at differs from the construction's by under a metre
    expect(Math.abs(turned / (rate * DAY) - 1)).toBeLessThan(0.005);
  });

  it('J2 off: the node and the perigee stay where the mean elements put them, the mean anomaly advances at the two-body rate', () => {
    const h = lifetimeHandoff(o, DAY, false, ENTRY);
    const got = read(h);
    expect(Math.abs(got.a / mean.a - 1)).toBeLessThan(1e-6);
    expect(Math.abs(got.e / mean.e - 1)).toBeLessThan(1e-6);
    expect(Math.abs(got.i / mean.i - 1)).toBeLessThan(1e-6);
    expect(Math.abs(wrapPi(got.raan - mean.raan)), 'node, rad').toBeLessThan(1e-9);
    expect(Math.abs(wrapPi(got.argp - mean.argp)), 'perigee, rad').toBeLessThan(1e-9);
    expect(Math.abs(wrapPi(got.M - (mean.M + Math.sqrt(MU_EARTH / mean.a ** 3) * DAY))), 'mean anomaly, rad').toBeLessThan(1e-8);
    expect(h.elements).toBe('mean');
  });

  it('is not the entry state carried: its semi-major axis is the mean one a day on as well', () => {
    const got = read(lifetimeHandoff(o, DAY, true, ENTRY));
    const carried = elementsFromState(stateAt(o, DAY, true).r, stateAt(o, DAY, true).v);
    // the playground's own picture of the orbit (osculating elements taken as mean) keeps the entry's a; the hand-off must not
    expect(Math.abs(carried.a - mean.a), 'the entry\'s a differs from the mean one').toBeGreaterThan(1000);
    expect(Math.abs(got.a - mean.a)).toBeLessThan(1);
  });
});

describe('C(iii) the lifetime from the handed state does not depend on where on the revolution the entry state was taken', () => {
  const SC = { mass: 100, area: 1, cd: 2.2, cr: 1.3 };
  const DURATION = 400 * 86400;
  const FORCES = { j2: true, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate };
  const J2_ONLY: Forces = { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null };
  const NO_BODY = { mass: 1, srpArea: 0, cr: 0, dragArea: 0, cd: 0 };

  /** the core's drag-free J2 trajectory from the entry state, TEME of each instant (as tests/astro-propagate-short-period.test.ts does it) */
  function cowellAt(s: { r: V3; v: V3 }, t: number): { r: V3; v: V3 } {
    const start = temeToGcrfState({ r: v3(s.r), v: v3(s.v) }, EPOCH, zeroEop);
    let out: { r: V3; v: V3 } | null = null;
    propagateCowell(start.r, start.v, EPOCH, {
      forces: J2_ONLY, body: NO_BODY, eop: zeroEop, times: [0, t], recordShadow: false,
      onState: (k, g) => {
        if (k !== 1) return undefined;
        const x = gcrfToTemeState(g, { a: EPOCH.a, b: EPOCH.b + t / 86400 }, zeroEop);
        out = { r: arr(x.r), v: arr(x.v) };
        return undefined;
      },
    });
    return out!;
  }

  const quarter = (2 * Math.PI * Math.sqrt(MEAN.a ** 3 / EGM2008_20.gm)) / 4;
  const later = cowellAt(OSC, quarter);
  const entries = [ENTRY, entryOf(later, JD0 + quarter / 86400)];

  const lifetimeFrom = (r: V3, v: V3, jd: number, state: 'mean' | 'osculating'): number => {
    const res = propagate(r, v, jd2(jd), { method: 'mean', state, duration: DURATION, forces: FORCES, spacecraft: { ...SC }, samples: 60 });
    expect(res.lifetime, 'the orbit comes down inside 400 days').not.toBeNull();
    return res.lifetime!;
  };
  const spread = (a: number, b: number): number => Math.abs(a - b) / ((a + b) / 2);

  it('the two entry states are one trajectory, a quarter revolution apart: their short-period terms differ by many kilometres in a', () => {
    const a0 = elementsFromState(entries[0].r, entries[0].v).a, a1 = elementsFromState(entries[1].r, entries[1].v).a;
    // Brouwer: +6 km at the node, -6 km at the quarter; the fixture is built to be sensitive
    expect(Math.abs(a0 - a1)).toBeGreaterThan(5000);
  });

  it('the fixture sees the defect: taking the entry state as mean (today\'s) gives lifetimes more than 5 % apart', () => {
    // a priori: 12 km between the two a's is about 0.2 scale heights of the density at 400 km, so about 20 % of the lifetime
    const naive = entries.map((e) => lifetimeFrom(arr(e.r), arr(e.v), e.jd, 'mean'));
    console.log(`C(iii) today's spread ${(100 * spread(naive[0], naive[1])).toFixed(2)} %`);
    expect(spread(naive[0], naive[1]), `today: ${(naive[0] / 86400).toFixed(2)} d and ${(naive[1] / 86400).toFixed(2)} d`).toBeGreaterThan(0.05);
  });

  it('what the playground hands over gives the same mean-method lifetime from either entry state, within 1.0 %', () => {
    const lifetimes = entries.map((e) => {
      const h = lifetimeHandoff(orbitOf(e), 0, true, e);
      expect(h.elements).toBe('mean');
      return lifetimeFrom(arr(h.r), arr(h.v), h.jd, h.elements);
    });
    const s = spread(lifetimes[0], lifetimes[1]);
    console.log(`C(iii) spread ${(100 * s).toFixed(3)} %: ${lifetimes.map((l) => (l / 86400).toFixed(3)).join(' d, ')} d`);
    expect(s, `${(lifetimes[0] / 86400).toFixed(3)} d from the node, ${(lifetimes[1] / 86400).toFixed(3)} d a quarter revolution later`).toBeLessThan(0.01);
  });
});

describe('C(iv) with no entry state: today\'s state, as mean', () => {
  const PRESET: Orbit = { a: 7_000_000, e: 0.01, i: 63.4 * DEG, raan: 1.1, argp: 0.9, m0: 0.4, jd0: JD0 };

  it.each([[0, true], [5000, true], [5000, false], [86400, true]] as const)('t = %d s, J2 %s: the Kepler state of the orbit at the time, to the bit, and mean', (t, j2) => {
    const h = lifetimeHandoff(PRESET, t, j2, null);
    const s = stateAt(PRESET, t, j2);
    expect(h.r).toEqual(s.r);
    expect(h.v).toEqual(s.v);
    expect(h.elements).toBe('mean');
    expect(Math.abs(h.jd - (PRESET.jd0 + t / 86400))).toBeLessThan(1e-8);
  });

  it('a kept entry state changes the answer, so the null case is not the entry case by accident', () => {
    const o = orbitOf(ENTRY);
    expect(dist(lifetimeHandoff(o, 0, true, ENTRY).v, lifetimeHandoff(o, 0, true, null).v), 'm/s').toBeGreaterThan(1);
  });
});

describe('D. an entry state that cannot be converted', () => {
  it('a non-finite component gives NaN in every number of the state, not the unconverted state', () => {
    const bad = { ...ENTRY, v: { ...ENTRY.v, y: NaN } };
    const h = lifetimeHandoff(orbitOf(ENTRY), 0, true, bad);
    for (const x of [h.r.x, h.r.y, h.r.z, h.v.x, h.v.y, h.v.z]) expect(Number.isNaN(x)).toBe(true);
    expect(h.elements).toBe('mean');
  });
});

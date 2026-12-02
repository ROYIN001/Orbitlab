/**
 * The first-order J2 theory of the mean-element fix (`src/astro/propagate/short-period.ts`), checks P1, P2, P3, the
 * second half of P7, P9 and P11 of docs/development/plan/S20-audit-followup.md, section 3.3 (as amended at 50a2bb0 on
 * claude/s20-af-plan), written before the module
 * existed (PA-P, Task 1). The interface they are written against:
 *
 *   oscFromMean(el: Elements, j2?: number): { r: V3; v: V3 }  first-order Brouwer mean elements (M the mean
 *       anomaly) to the osculating state, m and m/s, in the frame of the elements (z the Earth's axis);
 *   meanFromOsc(r: V3, v: V3, j2?: number): Elements           its inverse;
 *   radiusShortPeriod(el: Elements, E: number, j2?: number): number  the first-order short-period term of the radius
 *       at eccentric anomaly E of the mean ellipse;
 *   j2 defaults to the field's (−C̄(2,0)·√5 of EGM2008_20), with the field's GM and radius.
 *
 * The reference is the app's Cowell core (`propagateCowell`), which shares no code with the module, and plain
 * numerics on its output. Nothing here derives an expected value from the mean method or from a theory of its own,
 * except P1's secular rates, which the plan asks the test to write out (below, with their source).
 *
 * - P1 (`oscFromMean` against one drag-free revolution of the core under J2 alone): STOPPED, written and skipped.
 *   Measured with the reference alone, a first-order theory carried by first-order secular rates leaves, after one
 *   revolution, an along-track difference of up to 9 % of J2·R²/p near the equator and 5 % at 28.5°: a second-order
 *   effect that no first-order theory removes (for the exactly circular equatorial orbit it is 14.6 J2² (R/a)⁴ of the
 *   mean motion, in closed form). The plan's bound, the larger of 2 % and five times the reference's own spread, is
 *   then ill-posed for those orbits. docs/development/reports/PA-P-propagator.md, "P1", has the measurement and the
 *   per-orbit bounds; the orchestrating session rules before this case is switched on.
 * - P2: the state round trip oscFromMean(meanFromOsc(r, v)) on P1's grid, four mean anomalies per orbit: 2e-3 m,
 *   2e-6 m/s.
 * - P3 (`meanFromOsc` at eight instants of one drag-free revolution under the field to degree 20, on the 400 km circle
 *   at 0.5°, 51.6° and 98° and the e = 0.02 orbit with perigee 350 km and ω 90°): STOPPED, written and skipped. The
 *   field's terms other than J2 move the osculating semi-major axis by 109 to 279 m (spread at the eight instants,
 *   measured with the core alone against its own J2-only run) on those circles, which no J2 theory can take out; the
 *   bound is 50 m. Same report, "P3".
 * - P11: `radiusShortPeriod(el, E)` against |oscFromMean(el at the mean anomaly of E).r| − a(1 − e cos E), P1's grid
 *   at eight anomalies: 2 % of J2·R²/p.
 * - P7, second half: with J2 = 0, `oscFromMean` is the Kepler state of its elements and `meanFromOsc` the elements of
 *   its state (1e-6 m, 1e-9 m/s); `radiusShortPeriod` is then 0 to 1e-6 m.
 * - P9: a non-finite number at any argument position gives NaN in every number returned, and nothing throws.
 * - The index (src/astro/propagate/index.ts) exports the two conversions.
 *
 * Metres, metres per second, seconds, radians. The epoch is the pre-check's, JD 2460389.5 + 0.5 (UTC), with no Earth
 * orientation; states are TEME of their own instant, whose z axis is the axis the field turns about.
 */
import { describe, expect, it } from 'vitest';
import { meanFromOsc, oscFromMean, radiusShortPeriod } from '../src/astro/propagate/short-period';
import { meanFromOsc as meanFromOscIndex, oscFromMean as oscFromMeanIndex } from '../src/astro/propagate';
import { elementsOf, stateAt, type Elements, type V3 } from '../src/astro/propagate/front';
import { gcrfToTemeState, propagateCowell, temeToGcrfState, type Forces } from '../src/astro/propagate/core';
import { zeroEop } from '../src/astro/propagate/density';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import type { Jd2 } from '../src/astro/base/time';
import nature from './fixtures/astro/propagate/nature.json';

const GM = EGM2008_20.gm, RF = EGM2008_20.radius, J2 = -EGM2008_20.c[3] * Math.sqrt(5);
const DEG = Math.PI / 180, TWO_PI = 2 * Math.PI;
/** Heights are a radius less this (the front's convention). */
const R_HEIGHT = 6378137;
const EPOCH: Jd2 = { a: 2460389.5, b: 0.5 };
const NO_BODY = { mass: 1, srpArea: 0, cr: 0, dragArea: 0, cd: 0 };
const fieldOnly = (degree: number, order: number): Forces => ({ field: { degree, order }, sun: false, moon: false, radiation: false, drag: null });
const wrap = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x));
const dist = (p: V3, q: V3): number => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const frac = (x: number): number => x - Math.floor(x);

/** Kepler's equation by Newton's method, to the last bit that matters. */
function eccentricAnomaly(M: number, e: number): number {
  let E = e < 0.8 ? M : Math.PI;
  for (let k = 0; k < 60; k++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-16) break;
  }
  return E;
}
/** The Kepler state of elements with the field's GM (the front's `stateAt` at the eccentric anomaly of M). */
const keplerState = (el: Elements): { r: V3; v: V3 } => stateAt(el, eccentricAnomaly(el.M, el.e));

/**
 * The core's states at `times` (s after `epoch`) from a TEME state of `epoch`, each turned to TEME of its own instant.
 * No Earth orientation, no drag, no Sun or Moon: the field as asked.
 */
function cowellStates(r0: V3, v0: V3, epoch: Jd2, times: number[], forces: Forces): { r: V3; v: V3 }[] {
  const start = temeToGcrfState({ r: { x: r0[0], y: r0[1], z: r0[2] }, v: { x: v0[0], y: v0[1], z: v0[2] } }, epoch, zeroEop);
  const out: { r: V3; v: V3 }[] = [];
  propagateCowell(start.r, start.v, epoch, {
    forces, body: NO_BODY, eop: zeroEop, times, recordShadow: false,
    onState: (k, s) => {
      const t = gcrfToTemeState(s, { a: epoch.a, b: epoch.b + times[k] / 86400 }, zeroEop);
      out.push({ r: [t.r.x, t.r.y, t.r.z], v: [t.v.x, t.v.y, t.v.z] });
      return undefined;
    },
  });
  return out;
}

// ─── P1's grid and the reference's own spread ───────────────────────────────

/** The plan's grid: a 6,600 to 8,000 km and 26,560 km; six eccentricities; six inclinations; three perigee arguments; perigee above 150 km. */
const A_KM = [6600, 7000, 7500, 8000, 26560];
const E_GRID = [0, 0.001, 0.02, 0.1, 0.3, 0.7];
const I_DEG = [0.01, 28.5, 63.4, 90, 98, 179];
const W_DEG = [0, 90, 200];
/** Node and mean anomaly are not part of the grid; each orbit takes its own from a golden-ratio sequence, so that none is zero by construction. */
const GRID: Elements[] = (() => {
  const out: Elements[] = [];
  let k = 0;
  for (const aKm of A_KM) for (const e of E_GRID) for (const iDeg of I_DEG) for (const wDeg of W_DEG) {
    const a = aKm * 1e3;
    if (a * (1 - e) - R_HEIGHT <= 150e3) continue;
    k++;
    out.push({ a, e, i: iDeg * DEG, raan: TWO_PI * frac(k * 0.6180339887498949), argp: wDeg * DEG, M: TWO_PI * frac(k * 0.7548776662466927) });
  }
  return out;
})();
const label = (el: Elements): string => `a ${(el.a / 1e3).toFixed(0)} km, e ${el.e}, i ${(el.i / DEG).toFixed(2)}°, ω ${(el.argp / DEG).toFixed(0)}°`;

/**
 * Elements averaged over one revolution of the core under J2 alone from (r, v) at `epoch`: 96 instants of a
 * revolution, a second pass with the period of the first pass's mean a (as the pre-check's `numericMean`). The
 * eccentricity is the length of the averaged eccentricity vector, taken in TEME of each instant so that a wobbling
 * node of a near-equatorial orbit does not enter it.
 */
function averaged(r0: V3, v0: V3, epoch: Jd2): { a: number; e: number; i: number } {
  let a = elementsOf(r0, v0).a, out = { a, e: 0, i: 0 };
  for (let pass = 0; pass < 2; pass++) {
    const T = TWO_PI * Math.sqrt(a ** 3 / GM), N = 96;
    const states = cowellStates(r0, v0, epoch, Array.from({ length: N + 1 }, (_, k) => (k * T) / N), fieldOnly(2, 0)).slice(0, N);
    let sa = 0, si = 0;
    const se = [0, 0, 0];
    for (const { r, v } of states) {
      const el = elementsOf(r, v);
      sa += el.a; si += el.i;
      const rn = Math.hypot(...r), v2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, rv = r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
      for (let j = 0; j < 3; j++) se[j] += ((v2 - GM / rn) * r[j] - rv * v[j]) / GM;
    }
    out = { a: sa / N, e: Math.hypot(se[0], se[1], se[2]) / N, i: si / N };
    a = out.a;
  }
  return out;
}

/** The first-order term's own size at an orbit, m: J2·R²/p. */
const termSize = (el: Elements): number => (J2 * RF * RF) / (el.a * (1 - el.e * el.e));

/**
 * What the reference leaves by itself on an orbit, as a share of the term (the plan's rule for P1): the elements
 * averaged numerically over one revolution from eight starting points of one drag-free revolution under J2 alone,
 * and their spread (largest less smallest) in a, in a·e and in a·i, each over J2·R²/p; the largest of the three. The
 * orbit is started at the Kepler state of the mean elements, since the module that would give the osculating state
 * does not exist when the bound is fixed.
 */
function referenceSpread(el: Elements): { a: number; e: number; i: number; share: number } {
  const s0 = keplerState(el);
  const T = TWO_PI * Math.sqrt(el.a ** 3 / GM);
  const times = Array.from({ length: 9 }, (_, k) => (k * T) / 8);
  const starts = cowellStates(s0.r, s0.v, EPOCH, times, fieldOnly(2, 0)).slice(0, 8);
  const means = starts.map((s, k) => averaged(s.r, s.v, { a: EPOCH.a, b: EPOCH.b + times[k] / 86400 }));
  const spread = (f: (m: { a: number; e: number; i: number }) => number) => Math.max(...means.map(f)) - Math.min(...means.map(f));
  const term = termSize(el);
  const a = spread((m) => m.a) / term, e = (el.a * spread((m) => m.e)) / term, i = (el.a * spread((m) => m.i)) / term;
  return { a, e, i, share: Math.max(a, e, i) };
}

/** P1's bound as a share of the term: the larger of 2 % and five times the reference's spread; above 10 % the orbit is left out. */
const p1Share = (spread: number): number => Math.max(0.02, 5 * spread);

/**
 * The first-order secular rates of J2, rad/s, written out here as the plan asks: Brouwer, D. (1959), "Solution of the
 * problem of artificial satellite theory without drag", Astron. J. 64, 378–397, the first-order secular parts of
 * l'', g'' and h''; the same in Vallado, D. A. (2013), Fundamentals of Astrodynamics and Applications, 4th ed.,
 * section 9.6. With n = √(GM/a³), p = a(1 − e²), η = √(1 − e²), k = J2 (R/p)²:
 *   node     Ω̇ = −(3/2) n k cos i
 *   perigee  ω̇ =  (3/4) n k (5 cos² i − 1)
 *   anomaly  Ṁ = n [1 + (3/4) k η (3 cos² i − 1)]
 * a, e, i the mean elements; R and GM the field's.
 */
function secularRates(el: Elements): { node: number; perigee: number; anomaly: number } {
  const n = Math.sqrt(GM / el.a ** 3), p = el.a * (1 - el.e * el.e), eta = Math.sqrt(1 - el.e * el.e), c = Math.cos(el.i);
  const k = J2 * (RF / p) ** 2;
  return { node: -1.5 * n * k * c, perigee: 0.75 * n * k * (5 * c * c - 1), anomaly: n * (1 + 0.75 * k * eta * (3 * c * c - 1)) };
}

/** P1 on one orbit: the largest distance at the 24 instants between the core's position and the theory's, m. */
function p1Miss(el: Elements): number {
  const start = oscFromMean(el);
  const rates = secularRates(el);
  const T = TWO_PI / rates.anomaly;
  const times = Array.from({ length: 25 }, (_, k) => (k * T) / 24);
  const states = cowellStates(start.r, start.v, EPOCH, times, fieldOnly(2, 0));
  let worst = 0;
  for (let k = 1; k <= 24; k++) {
    const t = times[k];
    const theory = oscFromMean({ ...el, raan: el.raan + rates.node * t, argp: el.argp + rates.perigee * t, M: el.M + rates.anomaly * t });
    worst = Math.max(worst, dist(states[k].r, theory.r));
  }
  return worst;
}

describe('the first-order J2 theory of the mean-element fix (S20 audit follow-up §3.3, PA-P)', () => {
  it('the grid of P1 and P2 has the plan\'s boundaries', () => {
    const has = (f: (el: Elements) => boolean) => GRID.some(f);
    expect(has((el) => el.e === 0)).toBe(true);
    expect(has((el) => el.e === 0.7)).toBe(true);
    for (const iDeg of [0.01, 63.4, 179]) expect(has((el) => Math.abs(el.i - iDeg * DEG) < 1e-12), `i ${iDeg}°`).toBe(true);
    expect(GRID.every((el) => el.a * (1 - el.e) - R_HEIGHT > 150e3)).toBe(true);
    expect(GRID).toHaveLength(342);
  });

  // STOPPED: ill-posed as written (see the header and PA-P-propagator.md, "P1"). Switched on only by the orchestrating session's ruling.
  it.skip('P1: oscFromMean against one drag-free revolution of the Cowell core under J2 alone', { timeout: 1_800_000 }, () => {
    const left: string[] = [];
    let worstShare = 0;
    for (const el of GRID) {
      const spread = referenceSpread(el);
      const share = p1Share(spread.share);
      const term = termSize(el);
      if (share > 0.1) { left.push(`${label(el)}: share ${(100 * share).toFixed(1)} %`); continue; }
      const miss = p1Miss(el);
      worstShare = Math.max(worstShare, miss / term);
      console.log(`P1 ${label(el)}: reference spread a ${(100 * spread.a).toFixed(3)} %, e ${(100 * spread.e).toFixed(3)} %, i ${(100 * spread.i).toFixed(3)} %; bound ${(100 * share).toFixed(2)} % of ${term.toFixed(0)} m = ${(share * term).toFixed(1)} m; miss ${miss.toFixed(1)} m (${(100 * miss / term).toFixed(2)} %)`);
      expect(miss, `P1 ${label(el)}`).toBeLessThanOrEqual(share * term);
    }
    console.log(`P1: worst ${(100 * worstShare).toFixed(2)} % of the term; left out (share above 10 %): ${left.length ? left.join('; ') : 'none'}`);
  });

  it('P2: oscFromMean(meanFromOsc(r, v)) returns the state', { timeout: 300_000 }, () => {
    let worst = { r: 0, v: 0 };
    for (const el0 of GRID) {
      for (let k = 0; k < 4; k++) {
        // the state: the Kepler state of the grid's elements at four mean anomalies a quarter turn apart
        const el = { ...el0, M: wrap(el0.M + (k * Math.PI) / 2) };
        const { r, v } = keplerState(el);
        const back = oscFromMean(meanFromOsc(r, v));
        const d = { r: dist(back.r, r), v: dist(back.v, v) };
        worst = { r: Math.max(worst.r, d.r), v: Math.max(worst.v, d.v) };
        const what = `P2 ${label(el)}, M ${el.M.toFixed(3)}`;
        expect(d.r, `${what}: position, m`).toBeLessThanOrEqual(2e-3);
        expect(d.v, `${what}: velocity, m/s`).toBeLessThanOrEqual(2e-6);
      }
    }
    console.log(`P2 worst over ${4 * GRID.length} states: ${worst.r.toExponential(2)} m, ${worst.v.toExponential(2)} m/s`);
  });

  it('P11: radiusShortPeriod(el, E) against the radius of oscFromMean at the same mean anomaly less a(1 − e cos E), within 2 % of J2·R²/p', { timeout: 300_000 }, () => {
    let worstShare = 0;
    for (const el0 of GRID) {
      const term = termSize(el0);
      for (let k = 0; k < 8; k++) {
        const E = wrap(el0.M + (k * Math.PI) / 4);
        const el = { ...el0, M: E - el0.e * Math.sin(E) };
        const theirs = Math.hypot(...oscFromMean(el).r) - el.a * (1 - el.e * Math.cos(E));
        const miss = Math.abs(radiusShortPeriod(el, E) - theirs);
        worstShare = Math.max(worstShare, miss / term);
        expect(miss, `P11 ${label(el)}, E ${E.toFixed(3)}`).toBeLessThanOrEqual(0.02 * term);
      }
    }
    console.log(`P11 worst over ${8 * GRID.length} points: ${(100 * worstShare).toFixed(3)} % of J2·R²/p`);
  });

  // STOPPED: ill-posed as written (see the header and PA-P-propagator.md, "P3"). Switched on only by the orchestrating session's ruling.
  it.skip('P3: meanFromOsc at eight instants of one drag-free revolution under the field to degree 20', { timeout: 300_000 }, () => {
    // the plan's four: the 400 km circle at 0.5°, 51.6° and 98°, and the e = 0.02 orbit of §3.1 (perigee 350 km, ω 90°)
    const orbits = ['c400-i0.5', 'c400-i51.6', 'c400-i98', 'e0.02-hp350-w90'].map((id) => nature.orbits.find((o) => o.id === id)!);
    expect(orbits.every(Boolean)).toBe(true);
    for (const o of orbits) {
      const el = o.elements as Elements;
      const T = TWO_PI * Math.sqrt(el.a ** 3 / GM);
      const times = Array.from({ length: 9 }, (_, k) => (k * T) / 8);
      const states = cowellStates(o.r0 as V3, o.v0 as V3, o.epoch, times, fieldOnly(20, 20)).slice(0, 8);
      const means = states.map((s) => meanFromOsc(s.r, s.v));
      const as = means.map((m) => m.a), ev = means.map((m) => [m.e * Math.cos(m.argp), m.e * Math.sin(m.argp)]);
      const spreadA = Math.max(...as) - Math.min(...as);
      let spreadE = 0;
      for (const p of ev) for (const q of ev) spreadE = Math.max(spreadE, Math.hypot(p[0] - q[0], p[1] - q[1]));
      console.log(`P3 ${o.id}: mean a spreads ${spreadA.toFixed(2)} m, mean eccentricity vector ${spreadE.toExponential(2)}`);
      expect(spreadA, `P3 ${o.id}: mean a, m`).toBeLessThanOrEqual(50);
      expect(spreadE, `P3 ${o.id}: mean eccentricity vector`).toBeLessThanOrEqual(2e-5);
    }
  });

  it('P7, second half: with J2 = 0 the conversions are the Kepler state and its elements, and the radial term is 0', () => {
    let worst = { r: 0, v: 0, rBack: 0, vBack: 0, radius: 0 };
    for (const el of GRID) {
      const kepler = keplerState(el);
      const osc = oscFromMean(el, 0);
      const back = meanFromOsc(kepler.r, kepler.v, 0);
      const again = keplerState(back);
      const E = eccentricAnomaly(el.M, el.e);
      const d = { r: dist(osc.r, kepler.r), v: dist(osc.v, kepler.v), rBack: dist(again.r, kepler.r), vBack: dist(again.v, kepler.v), radius: Math.abs(radiusShortPeriod(el, E, 0)) };
      worst = { r: Math.max(worst.r, d.r), v: Math.max(worst.v, d.v), rBack: Math.max(worst.rBack, d.rBack), vBack: Math.max(worst.vBack, d.vBack), radius: Math.max(worst.radius, d.radius) };
      expect(d.r, `P7 ${label(el)}: oscFromMean(el, 0), position`).toBeLessThanOrEqual(1e-6);
      expect(d.v, `P7 ${label(el)}: oscFromMean(el, 0), velocity`).toBeLessThanOrEqual(1e-9);
      expect(d.rBack, `P7 ${label(el)}: meanFromOsc(r, v, 0), the state of the elements, position`).toBeLessThanOrEqual(1e-6);
      expect(d.vBack, `P7 ${label(el)}: meanFromOsc(r, v, 0), the state of the elements, velocity`).toBeLessThanOrEqual(1e-9);
      expect(d.radius, `P7 ${label(el)}: radiusShortPeriod(el, E, 0)`).toBeLessThanOrEqual(1e-6);
    }
    console.log(`P7 (J2 = 0) worst over ${GRID.length} orbits: oscFromMean ${worst.r.toExponential(2)} m, ${worst.v.toExponential(2)} m/s; meanFromOsc ${worst.rBack.toExponential(2)} m, ${worst.vBack.toExponential(2)} m/s; radius ${worst.radius.toExponential(2)} m`);
  });

  it('P9: a non-finite number at any argument position gives NaN in every number returned, and nothing throws', () => {
    const el: Elements = { a: 6778137, e: 0.01, i: 51.6 * DEG, raan: 1, argp: 2, M: 3 };
    const { r, v } = keplerState(el);
    const E = eccentricAnomaly(el.M, el.e);
    const bad = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    const allNaN = (xs: number[]) => xs.length > 0 && xs.every((x) => Number.isNaN(x));
    const elNumbers = (x: Elements) => [x.a, x.e, x.i, x.raan, x.argp, x.M];
    const stateNumbers = (s: { r: V3; v: V3 }) => [...s.r, ...s.v];
    const keys: (keyof Elements)[] = ['a', 'e', 'i', 'raan', 'argp', 'M'];
    let walked = 0;
    for (const x of bad) {
      const what = String(x);
      // oscFromMean(el, j2)
      for (const k of keys) {
        expect(allNaN(stateNumbers(oscFromMean({ ...el, [k]: x }))), `oscFromMean el.${k} = ${what}`).toBe(true);
        walked++;
      }
      expect(allNaN(stateNumbers(oscFromMean(el, x))), `oscFromMean j2 = ${what}`).toBe(true);
      walked++;
      // meanFromOsc(r, v, j2)
      for (let j = 0; j < 3; j++) {
        const rr = [...r] as V3, vv = [...v] as V3;
        rr[j] = x;
        expect(allNaN(elNumbers(meanFromOsc(rr, v))), `meanFromOsc r[${j}] = ${what}`).toBe(true);
        vv[j] = x;
        expect(allNaN(elNumbers(meanFromOsc(r, vv))), `meanFromOsc v[${j}] = ${what}`).toBe(true);
        walked += 2;
      }
      expect(allNaN(elNumbers(meanFromOsc(r, v, x))), `meanFromOsc j2 = ${what}`).toBe(true);
      walked++;
      // radiusShortPeriod(el, E, j2)
      for (const k of keys) {
        expect(Number.isNaN(radiusShortPeriod({ ...el, [k]: x }, E)), `radiusShortPeriod el.${k} = ${what}`).toBe(true);
        walked++;
      }
      expect(Number.isNaN(radiusShortPeriod(el, x)), `radiusShortPeriod E = ${what}`).toBe(true);
      expect(Number.isNaN(radiusShortPeriod(el, E, x)), `radiusShortPeriod j2 = ${what}`).toBe(true);
      walked += 2;
    }
    // every position, three non-finite values each: 7 + 7 + 8 positions
    expect(walked).toBe(3 * 22);
    // and the finite case gives finite numbers, so that NaN above is the input's doing
    expect(stateNumbers(oscFromMean(el)).every(Number.isFinite)).toBe(true);
    expect(elNumbers(meanFromOsc(r, v)).every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(radiusShortPeriod(el, E))).toBe(true);
  });

  it('the index exports the two conversions', () => {
    expect(oscFromMeanIndex).toBe(oscFromMean);
    expect(meanFromOscIndex).toBe(meanFromOsc);
  });
});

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
 * - P1 (`oscFromMean` against one drag-free revolution of the core under J2 alone, 24 instants), as amended on
 *   2026-12-02: the difference in the reference orbit's own frame; radial and cross-track as they are, along-track less
 *   a drift c·t fitted by least squares through zero at the start, each within the per-orbit bound (the larger of 2 %
 *   and five times the reference's own spread, of J2·R²/p; table in docs/development/reports/PA-P-propagator.md). The
 *   drift is the second-order along-track error that first-order secular rates leave whatever the short-period map (up
 *   to 9.3 % of the term after one revolution near the equator; 14.6 J2² (R/a)⁴ of the mean motion in closed form).
 *   By the orchestrating session's ruling of 2026-12-02, a part is judged on an orbit only where an ideal first-order
 *   theory (the core's own positions turned by the measured errors of the first-order rates; p1-ideal.json, made by
 *   make_p1_ideal.mjs with the core alone) leaves at most half the bound; the radial part must be judged on every orbit.
 *   By a further ruling of the same day the bound is local: at instant k it is the orbit's share × J2·R²/p ×
 *   max(1, (p / r_k)³), r_k the core's distance from the centre (the first-order term grows as (a/r)³ near the perigee
 *   of an eccentric orbit); the leave-out rule uses the same local bound, instant by instant.
 * - P2: the state round trip oscFromMean(meanFromOsc(r, v)) on P1's grid, four mean anomalies per orbit: 2e-3 m,
 *   2e-6 m/s.
 * - P3 (`meanFromOsc` at eight instants of one drag-free revolution, on the 400 km circle at 0.5°, 51.6° and 98° and
 *   the e = 0.02 orbit with perigee 350 km and ω 90°), as amended: (a) under J2 alone, the mean a within 50 m and the
 *   mean eccentricity vector, turned back by the first-order perigee rate, within 2e-5; (b) under the field to degree
 *   20, the mean a within max(50 m, 1.5 S), S the spread of a(degree 20) − a(J2) measured here with the core.
 * - P11: `radiusShortPeriod(el, E)` against |oscFromMean(el at the mean anomaly of E).r| − a(1 − e cos E), P1's grid
 *   at eight anomalies: 2 % of J2·R²/p × max(1, (p / r)³), r = a(1 − e cos E) (the ruling of 2026-12-02).
 * - P7, second half: with J2 = 0, `oscFromMean` is the Kepler state of its elements and `meanFromOsc` the elements of
 *   its state (1e-6 m, 1e-9 m/s); `radiusShortPeriod` is then 0 to 1e-6 m.
 * - P9: a non-finite number at any argument position gives NaN in every number returned, and nothing throws.
 * - The index (src/astro/propagate/index.ts) exports the two conversions.
 *
 * Metres, metres per second, seconds, radians. The epoch is the pre-check's, JD 2460389.5 + 0.5 (UTC), with no Earth
 * orientation; states are TEME of their own instant, whose z axis is the axis the field turns about.
 */
import { describe, expect, it } from 'vitest';
import { elementsOfState, meanFromOsc, oscFromMean, radiusShortPeriod } from '../src/astro/propagate/short-period';
import { ECSS_LEVELS, meanFromOsc as meanFromOscIndex, oscFromMean as oscFromMeanIndex, propagate } from '../src/astro/propagate';
import { elementsOf, stateAt, type Elements, type V3 } from '../src/astro/propagate/front';
import { gcrfToTemeState, propagateCowell, temeToGcrfState, type Forces } from '../src/astro/propagate/core';
import { zeroEop } from '../src/astro/propagate/density';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { fieldAcceleration, type GravityField } from '../src/astro/base/gravity';
import { zonalRates } from '../src/astro/propagate/zonal-rates';
import type { Jd2 } from '../src/astro/base/time';
import nature from './fixtures/astro/propagate/nature.json';
import p1Ideal from './fixtures/astro/propagate/p1-ideal.json';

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
/**
 * What an ideal first-order theory leaves in each of P1's parts on each orbit of the grid (p1-ideal.json, made by
 * make_p1_ideal.mjs with the core alone, before the module): the orchestrating session's ruling of 2026-12-02.
 */
interface Parts { radial: number; cross: number; along: number }
interface IdealParts extends Parts { drift: number; local: Parts }
const IDEAL = (p1Ideal as unknown as { orbits: { elements: Elements; ideal: IdealParts }[] }).orbits;
const idealOf = (el: Elements): IdealParts => {
  const o = IDEAL.find((x) => (['a', 'e', 'i', 'raan', 'argp', 'M'] as const).every((k) => x.elements[k] === el[k]));
  if (!o) throw new Error(`p1-ideal.json has no orbit ${JSON.stringify(el)}`);
  return o.ideal;
};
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

const cross3 = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const dot3 = (p: V3, q: V3): number => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const unit = (p: V3): V3 => { const n = Math.hypot(...p); return [p[0] / n, p[1] / n, p[2] / n]; };

/**
 * The amended P1's measure (S20-audit-followup §3.3, "Amendment of 2026-12-02", a): the theory's position less the
 * reference's at each instant t_k, in the reference orbit's own frame there (radial r/|r|, cross-track the angular
 * momentum's direction, along-track the third); the along-track part less c·t_k, with c fitted by least squares
 * through zero at the start over the instants (c = Σ along_k t_k / Σ t_k²). Returns the largest |radial|, |cross-track|
 * and |along-track − c t| over the instants, m; c·T (the drift removed over the span), m; and `local`, the largest of
 * each part divided by the local scale of the term at that instant, max(1, (p / r_k)³), r_k the reference's distance
 * from the centre (the orchestrating session's ruling of 2026-12-02: the bound at instant k is share · J2·R²/p · that
 * scale, so a part meets its bound at every instant exactly when its `local` is within share · J2·R²/p).
 */
const localScale = (p: number, r: number): number => Math.max(1, (p / r) ** 3);
function decompose(ref: { r: V3; v: V3 }[], theory: V3[], times: number[], p: number): Parts & { drift: number; local: Parts } {
  const parts = ref.map((s, k) => {
    const rh = unit(s.r), hh = unit(cross3(s.r, s.v)), th = cross3(hh, rh);
    const d: V3 = [theory[k][0] - s.r[0], theory[k][1] - s.r[1], theory[k][2] - s.r[2]];
    return { radial: dot3(d, rh), cross: dot3(d, hh), along: dot3(d, th), t: times[k], scale: localScale(p, Math.hypot(...s.r)) };
  });
  let st = 0, tt = 0;
  for (const q of parts) { st += q.along * q.t; tt += q.t * q.t; }
  const c = st / tt;
  let radial = 0, cross = 0, along = 0;
  const local: Parts = { radial: 0, cross: 0, along: 0 };
  for (const q of parts) {
    const ra = Math.abs(q.radial), cx = Math.abs(q.cross), al = Math.abs(q.along - c * q.t);
    radial = Math.max(radial, ra); cross = Math.max(cross, cx); along = Math.max(along, al);
    local.radial = Math.max(local.radial, ra / q.scale); local.cross = Math.max(local.cross, cx / q.scale); local.along = Math.max(local.along, al / q.scale);
  }
  return { radial, cross, along, drift: c * times[times.length - 1], local };
}

/** P1 on one orbit: one revolution of the core from oscFromMean(el), the theory carried by the first-order rates, at the 24 instants k T / 24, k = 1 to 24. */
function p1Miss(el: Elements): Parts & { drift: number; local: Parts } {
  const start = oscFromMean(el);
  const rates = secularRates(el);
  const T = TWO_PI / rates.anomaly;
  const times = Array.from({ length: 25 }, (_, k) => (k * T) / 24);
  const states = cowellStates(start.r, start.v, EPOCH, times, fieldOnly(2, 0));
  const theory = times.map((t) => oscFromMean({ ...el, raan: el.raan + rates.node * t, argp: el.argp + rates.perigee * t, M: el.M + rates.anomaly * t }).r);
  return decompose(states.slice(1), theory.slice(1), times.slice(1), el.a * (1 - el.e * el.e));
}

/** Z6's and Z10's own quadrature of the zonals' averaged rates (Gauss's equations, the field's own evaluator). */
const at = (n: number, m: number) => (n * (n + 1)) / 2 + m;
const zonalSet = (from: number, to: number): GravityField => {
  const c = EGM2008_20.c.map(() => 0);
  c[0] = 1;
  for (let n = from; n <= to; n++) c[at(n, 0)] = EGM2008_20.c[at(n, 0)];
  return { ...EGM2008_20, c, s: EGM2008_20.s.map(() => 0) };
};
const CENTRAL = zonalSet(1, 0);
type Rates = { fx: number; fy: number; di: number; sNode: number };
const quadrature = (el: Elements, f: GravityField, N: number): Rates => {
  const { a, e, i, raan, argp } = el;
  const eta = Math.sqrt(1 - e * e), n = Math.sqrt(GM / a ** 3), p = a * eta * eta;
  const cO = Math.cos(raan), sO = Math.sin(raan), cw = Math.cos(argp), sw = Math.sin(argp), ci = Math.cos(i), si = Math.sin(i);
  const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si], Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  const H = [sO * si, -cO * si, ci];
  const out = { fx: 0, fy: 0, di: 0, sNode: 0 };
  for (let k = 0; k < N; k++) {
    const E = (2 * Math.PI * (k + 0.5)) / N, cE = Math.cos(E), sE = Math.sin(E), r = a * (1 - e * cE);
    const xp = a * (cE - e), yp = a * eta * sE;
    const pos = [0, 1, 2].map((j) => xp * P[j] + yp * Q[j]);
    const g = fieldAcceleration(f, { x: pos[0], y: pos[1], z: pos[2] }), g0 = fieldAcceleration(CENTRAL, { x: pos[0], y: pos[1], z: pos[2] });
    const acc = [g.x - g0.x, g.y - g0.y, g.z - g0.z];
    const rh = pos.map((x) => x / r), th = [H[1] * rh[2] - H[2] * rh[1], H[2] * rh[0] - H[0] * rh[2], H[0] * rh[1] - H[1] * rh[0]];
    const Rr = acc[0] * rh[0] + acc[1] * rh[1] + acc[2] * rh[2], S = acc[0] * th[0] + acc[1] * th[1] + acc[2] * th[2], W = acc[0] * H[0] + acc[1] * H[1] + acc[2] * H[2];
    const nu = Math.atan2(eta * sE, cE - e), u = argp + nu, cnu = Math.cos(nu), snu = Math.sin(nu);
    const w = (1 - e * cE) / N, k1 = eta / (n * a);
    out.fx += w * k1 * (Rr * Math.sin(u) + S * (cw * (cnu + cE) - sw * (1 + r / p) * snu));
    out.fy += w * k1 * (-Rr * Math.cos(u) + S * (sw * (cnu + cE) + cw * (1 + r / p) * snu));
    out.di += (w * r * Math.cos(u) * W) / (n * a * a * eta);
    out.sNode += (w * r * Math.sin(u) * W) / (n * a * a * eta);
  }
  return out;
};
describe('the first-order J2 theory of the mean-element fix (S20 audit follow-up §3.3, PA-P)', () => {
  it('the grid of P1 and P2 has the plan\'s boundaries', () => {
    const has = (f: (el: Elements) => boolean) => GRID.some(f);
    expect(has((el) => el.e === 0)).toBe(true);
    expect(has((el) => el.e === 0.7)).toBe(true);
    for (const iDeg of [0.01, 63.4, 179]) expect(has((el) => Math.abs(el.i - iDeg * DEG) < 1e-12), `i ${iDeg}°`).toBe(true);
    expect(GRID.every((el) => el.a * (1 - el.e) - R_HEIGHT > 150e3)).toBe(true);
    expect(GRID).toHaveLength(342);
    // p1-ideal.json holds the same orbits, in the same order, bit for bit
    expect(IDEAL.map((o) => o.elements)).toEqual(GRID);
  });

  it('P1: oscFromMean against one drag-free revolution of the Cowell core under J2 alone (radial, cross-track, along-track less a fitted drift)', { timeout: 1_800_000 }, () => {
    const left: string[] = [];
    const notJudged: string[] = [];
    let worstShare = 0, counted = 0;
    for (const el of GRID) {
      const spread = referenceSpread(el);
      const share = p1Share(spread.share);
      const term = termSize(el);
      if (share > 0.1) { left.push(`${label(el)}: share ${(100 * share).toFixed(1)} %`); continue; }
      // the rulings of 2026-12-02: the bound at instant k is share · J2·R²/p · max(1, (p / r_k)³) (`local` divides each part
      // by that scale, so it is held to share · J2·R²/p); a part is judged only where an ideal first-order theory leaves at
      // most half that local bound at every instant (p1-ideal.json, made with the core alone); the radial part on every orbit
      const ideal = idealOf(el).local;
      const bound = share * term;
      expect(ideal.radial, `P1 ${label(el)}: the radial part must stay judged`).toBeLessThanOrEqual(0.5 * bound);
      const judged = { radial: true, cross: ideal.cross <= 0.5 * bound, along: ideal.along <= 0.5 * bound };
      for (const part of ['cross', 'along'] as const) if (!judged[part]) notJudged.push(`${label(el)}: ${part} (ideal ${(100 * ideal[part] / bound).toFixed(1)} % of the local bound)`);
      counted += 1 + Number(judged.cross) + Number(judged.along);
      const m = p1Miss(el);
      worstShare = Math.max(worstShare, m.local.radial / term, judged.cross ? m.local.cross / term : 0, judged.along ? m.local.along / term : 0);
      const pc = (x: number) => `${x.toFixed(1)} m (${(100 * x / term).toFixed(2)} %)`;
      console.log(`P1 ${label(el)}: reference spread a ${(100 * spread.a).toFixed(3)} %, e ${(100 * spread.e).toFixed(3)} %, i ${(100 * spread.i).toFixed(3)} %; bound ${(100 * share).toFixed(2)} % of ${term.toFixed(0)} m = ${bound.toFixed(1)} m; radial ${pc(m.radial)}, cross-track ${pc(m.cross)}${judged.cross ? '' : ' (not judged)'}, along-track less the drift ${pc(m.along)}${judged.along ? '' : ' (not judged)'}; drift removed over the revolution ${pc(Math.abs(m.drift))}; over the local scale: radial ${pc(m.local.radial)}, cross-track ${pc(m.local.cross)}, along-track ${pc(m.local.along)}`);
      expect(m.local.radial, `P1 ${label(el)}: radial over the local scale`).toBeLessThanOrEqual(bound);
      if (judged.cross) expect(m.local.cross, `P1 ${label(el)}: cross-track over the local scale`).toBeLessThanOrEqual(bound);
      if (judged.along) expect(m.local.along, `P1 ${label(el)}: along-track less the fitted drift, over the local scale`).toBeLessThanOrEqual(bound);
    }
    console.log(`P1: ${counted} orbit-parts judged of ${3 * GRID.length}; not judged: ${notJudged.length ? notJudged.join('; ') : 'none'}`);
    expect(counted + notJudged.length + 3 * left.length).toBe(3 * GRID.length);
    console.log(`P1: worst ${(100 * worstShare).toFixed(2)} % of the local term; left out (share above 10 %): ${left.length ? left.join('; ') : 'none'}`);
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

  it('P11: radiusShortPeriod(el, E) against the radius of oscFromMean at the same mean anomaly less a(1 − e cos E), within 2 % of J2·R²/p · max(1, (p / r)³)', { timeout: 300_000 }, () => {
    let worstShare = 0;
    for (const el0 of GRID) {
      const term = termSize(el0);
      for (let k = 0; k < 8; k++) {
        const E = wrap(el0.M + (k * Math.PI) / 4);
        const el = { ...el0, M: E - el0.e * Math.sin(E) };
        const theirs = Math.hypot(...oscFromMean(el).r) - el.a * (1 - el.e * Math.cos(E));
        const miss = Math.abs(radiusShortPeriod(el, E) - theirs);
        // the ruling of 2026-12-02: the term's local size, r = a(1 − e cos E) on the mean ellipse
        const local = term * localScale(el.a * (1 - el.e * el.e), el.a * (1 - el.e * Math.cos(E)));
        worstShare = Math.max(worstShare, miss / local);
        expect(miss, `P11 ${label(el)}, E ${E.toFixed(3)}`).toBeLessThanOrEqual(0.02 * local);
      }
    }
    console.log(`P11 worst over ${8 * GRID.length} points: ${(100 * worstShare).toFixed(3)} % of J2·R²/p · max(1, (p / r)³)`);
  });

  it('P3: meanFromOsc at eight instants of one drag-free revolution, (a) under J2 alone, (b) under the field to degree 20', { timeout: 300_000 }, () => {
    // the plan's four: the 400 km circle at 0.5°, 51.6° and 98°, and the e = 0.02 orbit of §3.1 (perigee 350 km, ω 90°)
    const orbits = ['c400-i0.5', 'c400-i51.6', 'c400-i98', 'e0.02-hp350-w90'].map((id) => nature.orbits.find((o) => o.id === id)!);
    expect(orbits.every(Boolean)).toBe(true);
    const spreadOf = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
    for (const o of orbits) {
      const el = o.elements as Elements;
      const T = TWO_PI * Math.sqrt(el.a ** 3 / GM);
      const times = Array.from({ length: 9 }, (_, k) => (k * T) / 8);
      const j2Run = cowellStates(o.r0 as V3, o.v0 as V3, o.epoch, times, fieldOnly(2, 0)).slice(0, 8);
      const fullRun = cowellStates(o.r0 as V3, o.v0 as V3, o.epoch, times, fieldOnly(20, 20)).slice(0, 8);

      // (a) under J2 alone: a within 50 m; the mean eccentricity vector, as its components along the mean node line and
      // at right angles to it in the orbit plane (e cos ω, e sin ω of the returned mean elements: the module's mean node
      // is smooth, so this is safe at 0.5°), each turned back to the first instant by the first-order secular rate of the
      // perigee (secularRates above, of the first instant's mean elements), within 2e-5
      const means = j2Run.map((s) => meanFromOsc(s.r, s.v));
      const wdot = secularRates(means[0]).perigee;
      const ev = means.map((m, k) => [m.e * Math.cos(m.argp - wdot * times[k]), m.e * Math.sin(m.argp - wdot * times[k])]);
      let spreadE = 0;
      for (const p of ev) for (const q of ev) spreadE = Math.max(spreadE, Math.hypot(p[0] - q[0], p[1] - q[1]));
      const spreadA = spreadOf(means.map((m) => m.a));

      // (b) under the field to degree 20: a within max(50 m, 1.5 S), S the spread at the same instants of the osculating
      // a of the degree-20 run less that of the J2 run from the same state (what the field beyond J2 puts there)
      const S = spreadOf(fullRun.map((s, k) => elementsOf(s.r, s.v).a - elementsOf(j2Run[k].r, j2Run[k].v).a));
      const boundB = Math.max(50, 1.5 * S);
      const spreadB = spreadOf(fullRun.map((s) => meanFromOsc(s.r, s.v).a));

      console.log(`P3 ${o.id}: (a) mean a spreads ${spreadA.toFixed(2)} m, the eccentricity vector turned back ${spreadE.toExponential(2)}; (b) S ${S.toFixed(1)} m, bound ${boundB.toFixed(1)} m, mean a spreads ${spreadB.toFixed(2)} m`);
      expect(spreadA, `P3 (a) ${o.id}: mean a, m`).toBeLessThanOrEqual(50);
      expect(spreadE, `P3 (a) ${o.id}: mean eccentricity vector turned back by the perigee's rate`).toBeLessThanOrEqual(2e-5);
      expect(spreadB, `P3 (b) ${o.id}: mean a, m`).toBeLessThanOrEqual(boundB);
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
      // elementsOfState(r, v) (added after the first review)
      for (let j = 0; j < 3; j++) {
        const rr = [...r] as V3, vv = [...v] as V3;
        rr[j] = x;
        expect(allNaN(elNumbers(elementsOfState(rr, v))), `elementsOfState r[${j}] = ${what}`).toBe(true);
        vv[j] = x;
        expect(allNaN(elNumbers(elementsOfState(r, vv))), `elementsOfState v[${j}] = ${what}`).toBe(true);
        walked += 2;
      }
    }
    // every position, three non-finite values each: 7 + 7 + 8 + 6 positions
    expect(walked).toBe(3 * 28);
    // and the finite case gives finite numbers, so that NaN above is the input's doing
    expect(stateNumbers(oscFromMean(el)).every(Number.isFinite)).toBe(true);
    expect(elNumbers(meanFromOsc(r, v)).every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(radiusShortPeriod(el, E))).toBe(true);
    expect(elNumbers(elementsOfState(r, v)).every(Number.isFinite)).toBe(true);
  });

  // ─── after the first review: the j2 argument read away from 0 ───────────────
  // A module that ignored `j2` except at 0 passed every case before (the reviewer's break). On a subset of P1's grid
  // (every eighth orbit, 43), at half the field's J2:
  // - P2's round trip at j2/2, within P2's bounds (2e-3 m, 2e-6 m/s), four anomalies;
  // - P11 at j2/2, within half of P11's local bound (2 % × J2·R²/p × max(1, (p/r)³) × 0.5), eight anomalies;
  // - the short-period term proportional to j2 to first order: with d(j) = oscFromMean(el, j).r − the Kepler position,
  //   |d(J2/2) − d(J2)/2| within 2 · J2 · (J2·R²/p) · s², s = max(1, (p/r)³) at the mean ellipse's radius r there (a
  //   second-order remainder: J2 times the local term, s² for its growth near the perigee; written before the run,
  //   docs/development/reports/PA-P-propagator.md, "After the first review"). Ignoring j2 misses by half the term.
  it('the j2 argument: P2 and P11 at half the field\'s J2, and the term proportional to j2', { timeout: 300_000 }, () => {
    const half = J2 / 2;
    const SUBSET = GRID.filter((_, k) => k % 8 === 0);
    expect(SUBSET).toHaveLength(43);
    let worst = { r: 0, v: 0, p11: 0, lin: 0 };
    for (const el0 of SUBSET) {
      const term = termSize(el0), p = el0.a * (1 - el0.e * el0.e);
      for (let k = 0; k < 4; k++) {
        const { r, v } = keplerState({ ...el0, M: wrap(el0.M + (k * Math.PI) / 2) });
        const back = oscFromMean(meanFromOsc(r, v, half), half);
        const d = { r: dist(back.r, r), v: dist(back.v, v) };
        worst = { ...worst, r: Math.max(worst.r, d.r), v: Math.max(worst.v, d.v) };
        expect(d.r, `P2 at J2/2 ${label(el0)}, k ${k}: position, m`).toBeLessThanOrEqual(2e-3);
        expect(d.v, `P2 at J2/2 ${label(el0)}, k ${k}: velocity, m/s`).toBeLessThanOrEqual(2e-6);
      }
      for (let k = 0; k < 8; k++) {
        const E = wrap(el0.M + (k * Math.PI) / 4);
        const el = { ...el0, M: E - el0.e * Math.sin(E) };
        const rMean = el.a * (1 - el.e * Math.cos(E));
        const s = localScale(p, rMean);
        const theirs = Math.hypot(...oscFromMean(el, half).r) - rMean;
        const miss11 = Math.abs(radiusShortPeriod(el, E, half) - theirs);
        worst.p11 = Math.max(worst.p11, miss11 / (0.5 * term * s));
        expect(miss11, `P11 at J2/2 ${label(el)}, E ${E.toFixed(3)}`).toBeLessThanOrEqual(0.02 * 0.5 * term * s);
        const kep = keplerState(el).r, full = oscFromMean(el).r, halfR = oscFromMean(el, half).r;
        const lin = Math.hypot(...([0, 1, 2].map((j) => (halfR[j] - kep[j]) - (full[j] - kep[j]) / 2)));
        const bound = 2 * J2 * term * s * s;
        worst.lin = Math.max(worst.lin, lin / bound);
        expect(lin, `j2 proportional ${label(el)}, E ${E.toFixed(3)}`).toBeLessThanOrEqual(bound);
      }
    }
    console.log(`j2 at half over ${SUBSET.length} orbits: P2 ${worst.r.toExponential(2)} m, ${worst.v.toExponential(2)} m/s; P11 ${(100 * worst.p11).toFixed(3)} % of the halved local term; proportionality ${(100 * worst.lin).toFixed(1)} % of its bound`);
  });

  // ─── Task 6: the zonal rates pinned directly (Z6) ─────────────────────────────
  // `zonalRates(el)` of src/astro/propagate/zonal-rates.ts (read: its signature and doc comment only) against a quadrature
  // written here: Gauss's equations averaged over one revolution in 1,440 equal steps of the eccentric anomaly, weighted
  // by dM = (1 − e cos E) dE, with the acceleration of the field's own evaluator (`fieldAcceleration`) on a coefficient
  // set holding only the zonals of degree 3 to 20, less the same evaluator's central term. The rates, as the doc comment
  // defines them: fx, fy the forcing of (e cos ω, e sin ω) without the node's share of the perigee's turn, di = dI/dt,
  // sNode = sin I dΩ/dt. Bound, written before the run (PA-P-propagator.md, "Task 6"): each rate within 1e-6 of the
  // largest rate of the case. The quadrature converges to 5e-12 of it (1,440 against 2,880 points, measured without the
  // module); 24 points leave 3.6e-4 to 1e-3 (the implementer's probe) and degrees 17 to 20 dropped move the rates by
  // 2.3e-3 to 2.8e-2 (measured here, in the case), so both of the reviewer's silent breaks are caught. The function takes
  // no coefficient set, so a case with only degree 19 or only degree 20 cannot be made; instead each case asserts that
  // its own orbit sees degrees 17 to 20 at more than 100 times the bound.
  it('Z6: zonalRates against an independent quadrature of Gauss\'s equations, within 1e-6 of the largest rate', () => {
    const R = 6378137;
    const cases: [string, Elements][] = [
      ['Z2 (a): perigee 350 km, e 0.02, 51.6°, ω 90°', { a: (R + 350e3) / 0.98, e: 0.02, i: 51.6 * DEG, raan: 0, argp: 90 * DEG, M: 0 }],
      ['Z2 (b): perigee 300 km, e 0.05, 63.4°, ω 45°', { a: (R + 300e3) / 0.95, e: 0.05, i: 63.4 * DEG, raan: 0, argp: 45 * DEG, M: 0 }],
      ['Z2 (c): a = R + 700 km, e 0.001, 98.19°, ω 90°', { a: R + 700e3, e: 0.001, i: 98.19 * DEG, raan: 0, argp: 90 * DEG, M: 0 }],
      ['perigee 300 km, e 0.3, 40°, ω 30°', { a: (R + 300e3) / 0.7, e: 0.3, i: 40 * DEG, raan: 0.5, argp: 30 * DEG, M: 0 }],
      ['perigee 300 km, e 0.7, 63.4°, ω 120°', { a: (R + 300e3) / 0.3, e: 0.7, i: 63.4 * DEG, raan: 0.5, argp: 120 * DEG, M: 0 }],
    ];
    const keys = ['fx', 'fy', 'di', 'sNode'] as const;
    for (const [what, el] of cases) {
      const ref = quadrature(el, zonalSet(3, 20), 1440);
      const big = Math.max(...keys.map((k) => Math.abs(ref[k])));
      const cut = quadrature(el, zonalSet(3, 16), 1440);
      const seen = Math.max(...keys.map((k) => Math.abs(cut[k] - ref[k]))) / big;
      expect(seen, `Z6 ${what}: degrees 17 to 20 move the rates by more than 100 times the bound`).toBeGreaterThan(1e-4);
      const got = zonalRates(el);
      const worst = Math.max(...keys.map((k) => Math.abs(got[k] - ref[k]))) / big;
      console.log(`Z6 ${what}: largest rate ${big.toExponential(3)}; degrees 17-20 ${seen.toExponential(2)}; zonalRates off by ${worst.toExponential(2)} of it`);
      for (const k of keys) expect(Math.abs(got[k] - ref[k]) / big, `Z6 ${what}: ${k}`).toBeLessThanOrEqual(1e-6);
    }
  });

  // ─── Task 7: Z10, the j2-off path (the reviewer's break "the term applied with forces.j2 off") ────────────────
  // (a) With j2 off, j3j4 off and no drag the mean method's elements do not change at all over 30 days: a, e, i, the
  // node and the perigee argument of its last sample equal its first exactly. (b) With j2 off, j3j4 on and no drag they
  // follow the zonals alone: the last sample's e cos ω, e sin ω, i and node against this file's own quadrature
  // (`quadrature`, 720 points; Z6 holds `zonalRates` to it within 4e-12 of the largest rate) integrated over the same
  // 30 days by a classical Runge–Kutta step of half a day, with the node's share of the perigee's turn
  // (d(e cos ω)/dt = fx + e sin ω · cos I · dΩ/dt, d(e sin ω)/dt = fy − e cos ω · cos I · dΩ/dt, dΩ/dt = sNode / sin I).
  // Bound, written before the run: each change within 1e-3 of the largest of the four changes. Z6's agreement leaves
  // the method's own step (second order, up to five days, on rates that move by about a tenth over the span) as the
  // only difference, estimated at 2e-4 of the change. With j2 off there is no conversion: the first sample is the
  // Kepler elements of the state, asserted exactly.
  it('Z10: with forces.j2 off, the mean method has no J2 term: no change at all without the zonals, and the zonals alone with them', { timeout: 300_000 }, () => {
    const R = 6378137;
    const cases: [string, Elements][] = [
      ['perigee 350 km, e 0.02, 51.6°, ω 90°', { a: (R + 350e3) / 0.98, e: 0.02, i: 51.6 * DEG, raan: 0.3, argp: 90 * DEG, M: 0 }],
      ['perigee 300 km, e 0.05, 63.4°, ω 45°', { a: (R + 300e3) / 0.95, e: 0.05, i: 63.4 * DEG, raan: 0.3, argp: 45 * DEG, M: 0 }],
    ];
    const END = 30 * 86400;
    for (const [what, el] of cases) {
      const { r, v } = keplerState(el);
      const kepler = elementsOf(r, v);
      const runOff = (j3j4: boolean) => propagate(r, v, EPOCH, {
        method: 'mean', state: 'osculating', duration: END, samples: 30, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 },
        forces: { j2: false, j3j4, drag: false, sun: false, moon: false, srp: false, activity: ECSS_LEVELS.moderate },
      });
      // (a)
      const still = runOff(false), s0 = still.samples[0], s1 = still.samples[still.samples.length - 1];
      expect(s1.t, `Z10 ${what}: the last sample is at 30 days`).toBe(END);
      // no conversion: the first sample is the state's Kepler elements (to rounding: 1e-6 m, 1e-12 in e and rad)
      expect(Math.abs(s0.a - kepler.a), `Z10 ${what}: j2 off, no conversion (a)`).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(s0.e - kepler.e), `Z10 ${what}: j2 off, no conversion (e)`).toBeLessThanOrEqual(1e-12);
      for (const k of ['i', 'raan', 'argp'] as const) expect(Math.abs(wrap(s0[k] - kepler[k])), `Z10 ${what}: j2 off, no conversion (${k})`).toBeLessThanOrEqual(1e-12);
      for (const k of ['a', 'e', 'i', 'raan', 'argp'] as const) expect(s1[k], `Z10 ${what}: j2 and j3j4 off, ${k} unchanged`).toBe(s0[k]);
      // (b)
      const zon = runOff(true), z0 = zon.samples[0], z1 = zon.samples[zon.samples.length - 1];
      expect(z1.t, `Z10 ${what}: the last sample is at 30 days`).toBe(END);
      const full = zonalSet(3, 20);
      type Y = [number, number, number, number]; // e cos ω, e sin ω, i, node
      const deriv = (y: Y): Y => {
        const e = Math.hypot(y[0], y[1]), argp = Math.atan2(y[1], y[0]);
        const q = quadrature({ a: z0.a, e, i: y[2], raan: y[3], argp, M: 0 }, full, 720);
        const nodeRate = q.sNode / Math.sin(y[2]), share = Math.cos(y[2]) * nodeRate;
        return [q.fx + y[1] * share, q.fy - y[0] * share, q.di, nodeRate];
      };
      let y: Y = [z0.e * Math.cos(z0.argp), z0.e * Math.sin(z0.argp), z0.i, z0.raan];
      const y0 = [...y];
      const h = 43200;
      for (let t = 0; t < END - 1; t += h) {
        const k1 = deriv(y), k2 = deriv(y.map((x, j) => x + (h / 2) * k1[j]) as Y), k3 = deriv(y.map((x, j) => x + (h / 2) * k2[j]) as Y), k4 = deriv(y.map((x, j) => x + h * k3[j]) as Y);
        y = y.map((x, j) => x + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])) as Y;
      }
      const ref = y.map((x, j) => x - y0[j]);
      const got = [z1.e * Math.cos(z1.argp) - y0[0], z1.e * Math.sin(z1.argp) - y0[1], z1.i - y0[2], wrap(z1.raan - y0[3])];
      const big = Math.max(...ref.map(Math.abs));
      const names = ['e cos ω', 'e sin ω', 'i', 'node'];
      console.log(`Z10 j2 off, ${what}: changes over 30 days, quadrature ${ref.map((x) => x.toExponential(4)).join(', ')}; mean method ${got.map((x) => x.toExponential(4)).join(', ')}; worst ${(Math.max(...ref.map((x, j) => Math.abs(got[j] - x))) / big).toExponential(2)} of the largest`);
      ref.forEach((x, j) => expect(Math.abs(got[j] - x), `Z10 ${what}: j2 off, j3j4 on, ${names[j]}`).toBeLessThanOrEqual(1e-3 * big));
    }
  });

  it('the index exports the two conversions', () => {
    expect(oscFromMeanIndex).toBe(oscFromMean);
    expect(meanFromOscIndex).toBe(meanFromOsc);
  });
});

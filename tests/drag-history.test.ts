/**
 * OE-9 lifetime half, step A: an object's drag from its own element sets (docs/development/plan/S20-3B-OE9.md,
 * section 11), rows H1 to H4 of its acceptance set, written by the reference author from the text alone. The bounds
 * are the text's and fixed before the engine; none is to be loosened.
 *
 * - H1: M between two sets of the development half against the reference author's own quadrature of the drag in
 *   time (tests/fixtures/orbit/drag-history/make_h1_fixture.mjs, h1-quadrature.json), 20 pairs, within 2 %.
 * - H2: histories of 360 days made by the app's propagator (made.ts): the Sun as measured from 1995-01-01 and from
 *   2000-01-01, B 0.01 and 0.03, 450 km and 600 km circular at 97.4°, 500 km perigee with e 0.05 at 51.6°, a set
 *   every 10, 30 and 90 days; the cases that fall more than 40 km or less than 500 m left out; B within 5 % (10 and
 *   30 days), 10 % (90).
 * - H3: H2's cases that fall 5 km or more, a set every 10 days, one set in eight (never two neighbours) moved by 1 km
 *   up or down, ten draws each: none refused, B within 5 % of the unmoved history's.
 * - H4: the refusals; H2's histories that fall 1 km or more, scattered by 30 m, a set every day and three a day,
 *   answered with B within 6 % and refused with 5 km added or taken off at mid-year; the order of the sets and sets
 *   given twice; the ends of the window; a cancelled run.
 *
 * Cases named "the reference author's own" are not rows of the text: they pin what a row's bound cannot tell apart
 * (M as the text's sum step for step, B and sigma as the text's fit of the points, the edges of `noise`, `raised`
 * and `changed`), each from a sentence of section 11.
 *
 * Readings coded where the text leaves a choice (the README of the hand-over lists them): a pair of H1 is two sets
 * of one lead handed in alone; "moved by 1 km" moves a; a burn of H4 is a change of the mean a between two runs of
 * the propagator at mid-year; "held by a reboost a month" is a saw of the amplitude given; a scatter of 30 m is a
 * seeded normal draw added to each set's a.
 */
import { describe, expect, it } from 'vitest';
import h1 from './fixtures/orbit/drag-history/h1-quadrature.json';
import HISTORY from '../src/data/solar-daily.json';
import { dragOfHistory, lifeOfHistory, sumOfHistory, type DragOfHistory, type SunSides } from '../src/orbit/drag-history';
import { measuredActivity, type SolarDaily } from '../src/orbit/solar-series';
import { ECSS_LEVELS, type Activity } from '../src/astro/base/activity';
import { dragRates, propagate } from '../src/astro/propagate';
import { secularRates } from '../src/astro/propagate/core';
import { jd2 } from '../src/astro/base/time';
import { craftOfB } from '../src/orbit/ballistic';
import { tableEop } from '../src/orbit/eop-table';
import { meanStart } from '../src/orbit/mean-state';
import { parseTle, type ElementSet } from '../src/orbit/tle';
import { DEG, JD_1995, JD_2000, R_HEIGHT, aOf, madeAt, madeFrom, madeHistory, madeWithEngine, normal, pointOf, seeded, setOf, withRate } from './fixtures/orbit/drag-history/made';

const LONG = 240_000;
const measured = measuredActivity(HISTORY as SolarDaily, null).series;
const epochOf = (el: ElementSet): number => el.jdEpoch + el.jdEpochFrac;
const read = (s: { line1: string; line2: string }): ElementSet => {
  const r = parseTle(s.line1, s.line2);
  if (!r.elements) throw new Error(`unreadable ${s.line1}`);
  return r.elements;
};
const okB = (d: DragOfHistory): number => {
  if (!d.ok) throw new Error(`refused: ${d.reason}`);
  return d.b;
};

// ─── H1 ─────────────────────────────────────────────────────────────────────

describe('H1: M between two sets against the reference author\'s quadrature, within 2 %', () => {
  it('the fixture holds 20 pairs, 2 to 90 days apart, e under 0.09', () => {
    expect(h1.pairs).toHaveLength(20);
    for (const p of h1.pairs) {
      expect(p.gapDays).toBeGreaterThanOrEqual(2);
      expect(p.gapDays).toBeLessThanOrEqual(90);
      expect(p.e).toBeLessThan(0.09);
    }
    // the pairs reach over the heights and the gaps
    expect(Math.min(...h1.pairs.map((p) => p.perigeeKm))).toBeLessThan(280);
    expect(Math.max(...h1.pairs.map((p) => p.perigeeKm))).toBeGreaterThan(600);
    expect(Math.min(...h1.pairs.map((p) => p.gapDays))).toBeLessThan(3);
    expect(Math.max(...h1.pairs.map((p) => p.gapDays))).toBeGreaterThan(85);
  });
  for (const p of h1.pairs) {
    it(`${p.norad} ${p.name} (${p.lead}): ${p.gapDays.toFixed(1)} days, perigee ${p.perigeeKm.toFixed(0)} km, e ${p.e.toFixed(4)}`, () => {
      const sets = p.sets.map(read);
      const { points, m } = sumOfHistory(sets, measured);
      expect(points).toHaveLength(2);
      expect(m).toHaveLength(2);
      expect(m[0]).toBe(0);
      expect(Math.abs(points[0].t - epochOf(sets[0]))).toBeLessThan(1e-8);
      expect(Math.abs(points[1].t - epochOf(sets[1]))).toBeLessThan(1e-8);
      expect(Math.abs(points[0].a / aOf(sets[0]) - 1)).toBeLessThan(1e-12);
      expect(points[1].e).toBe(sets[1].ecco);
      expect(points[1].i).toBe(sets[1].inclo);
      expect(points[1].raan).toBe(sets[1].nodeo);
      expect(points[1].argp).toBe(sets[1].argpo);
      const rel = m[1] / p.m - 1;
      expect(Math.abs(rel), `M ${m[1]} against ${p.m}`).toBeLessThanOrEqual(0.02);
      // handed in the other way round they are the same points
      expect(sumOfHistory([sets[1], sets[0]], measured).m).toEqual(m);
    }, LONG);
  }
});

/**
 * M as section 11 forms it, step by step: the span cut into the fewest equal steps of 0.7 of a day or less; at the
 * middle of each, a, e and i on the line between the sets, the node and the perigee at the mean of the two sets'
 * first-order J2 rates with what is left at the second set shared out in proportion to time; `dragRates(…).da` for
 * B = 1 (J2 and drag, `tableEop`, the indices it reads itself). The reference author's, to pin the recipe that H1's
 * 2 % cannot tell apart from its neighbours (one-day steps, the start of each step, the share left out).
 */
function recipeM(p: { t: number; a: number; e: number; i: number; raan: number; argp: number }, q: typeof p): number {
  const span = q.t - p.t, n = Math.ceil(span / 0.7), h = span / n;
  const rp = secularRates(p.a, p.e, p.i), rq = secularRates(q.a, q.e, q.i);
  const node = (rp.node + rq.node) / 2, perigee = (rp.perigee + rq.perigee) / 2;
  const wrap = (x: number): number => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
  const restNode = wrap(q.raan - p.raan - node * span * 86400), restArgp = wrap(q.argp - p.argp - perigee * span * 86400);
  const forces = { j2: true, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity: measured };
  let m = 0;
  for (let j = 0; j < n; j++) {
    const w = (j + 0.5) / n, s = (j + 0.5) * h * 86400;
    const el = {
      a: p.a + w * (q.a - p.a), e: p.e + w * (q.e - p.e), i: p.i + w * (q.i - p.i),
      raan: p.raan + node * s + w * restNode, argp: p.argp + perigee * s + w * restArgp, M: 0,
    };
    m -= dragRates(el, jd2(p.t + (j + 0.5) * h), forces, { ...craftOfB(1), cr: 1 }, undefined, tableEop).da * h * 86400;
  }
  return m;
}

describe('H1, the reference author\'s own: M is the text\'s sum, step for step', () => {
  for (const p of h1.pairs.filter((_, k) => k % 4 === 0)) {
    it(`${p.norad} (${p.lead}), ${p.gapDays.toFixed(1)} days: within 1e-6 of the recipe`, () => {
      const sets = p.sets.map(read);
      const { m } = sumOfHistory(sets, measured);
      const want = recipeM(pointOf(sets[0]), pointOf(sets[1]));
      expect(Math.abs(m[1] / want - 1), `${m[1]} against ${want}`).toBeLessThan(1e-6);
    }, LONG);
  }
});

// ─── H2 and H3 ──────────────────────────────────────────────────────────────

interface Case { label: string; start: number; b: number; height: number; e: number; i: number }
const CASES: Case[] = [];
for (const [start, year] of [[JD_1995, '1995'], [JD_2000, '2000']] as const) {
  for (const b of [0.01, 0.03]) {
    CASES.push({ label: `${year}, B ${b}, 450 km circular at 97.4°`, start, b, height: 450e3, e: 0, i: 97.4 * DEG });
    CASES.push({ label: `${year}, B ${b}, 600 km circular at 97.4°`, start, b, height: 600e3, e: 0, i: 97.4 * DEG });
    CASES.push({ label: `${year}, B ${b}, 500 km perigee, e 0.05 at 51.6°`, start, b, height: 500e3, e: 0.05, i: 51.6 * DEG });
  }
}
const fallOf = (sets: readonly ElementSet[]): number => aOf(sets[0]) - aOf(sets[sets.length - 1]);
const kept = (sets: readonly ElementSet[]): boolean => fallOf(sets) <= 40e3 && fallOf(sets) >= 500;
const made = new Map<string, ElementSet[]>();
const history = (c: Case, every: number): ElementSet[] => {
  const key = `${c.label} ${every}`;
  if (!made.has(key)) made.set(key, madeHistory({ start: c.start, height: c.height, e: c.e, i: c.i }, c.b, measured, 360, every));
  return made.get(key)!;
};

describe('H2: B of a made history within 5 % (a set every 10 and 30 days) and 10 % (90 days)', () => {
  it('leaves out only the cases that fall more than 40 km or less than 500 m', () => {
    const out = CASES.filter((c) => !kept(history(c, 10))).map((c) => c.label);
    // made by the app's propagator: the 450 km orbit of 2000 falls 53 km with B 0.01 and comes down with B 0.03; at
    // B 0.01 in 1995 the 600 km orbit and the eccentric one fall about 400 m
    expect(out).toEqual([
      '1995, B 0.01, 600 km circular at 97.4°', '1995, B 0.01, 500 km perigee, e 0.05 at 51.6°',
      '2000, B 0.01, 450 km circular at 97.4°', '2000, B 0.03, 450 km circular at 97.4°',
    ]);
    // a set every 30 or 90 days leaves out the same cases
    for (const every of [30, 90]) expect(CASES.filter((c) => !kept(history(c, every))).map((c) => c.label)).toEqual(out);
  }, LONG);
  for (const c of CASES) {
    for (const every of [10, 30, 90]) {
      it(`${c.label}, a set every ${every} days`, () => {
        const sets = history(c, every);
        if (!kept(sets)) return;
        expect(sets.length).toBe(Math.round(360 / every) + 1);
        const d = dragOfHistory(sets, measured);
        expect(d.ok, d.ok ? '' : d.reason).toBe(true);
        const rel = okB(d) / c.b - 1;
        expect(Math.abs(rel), `B ${okB(d)}`).toBeLessThanOrEqual(every === 90 ? 0.1 : 0.05);
        if (d.ok) {
          expect(d.used).toBe(sets.length);
          expect(Math.abs(d.from - epochOf(sets[0]))).toBeLessThan(1e-8);
          expect(Math.abs(d.to - epochOf(sets[sets.length - 1]))).toBeLessThan(1e-8);
          expect(Math.abs(d.fall - (aOf(sets[0]) - aOf(sets[sets.length - 1])))).toBeLessThan(1e-6);
          expect(d.sigma).toBeGreaterThan(0);
        }
      }, LONG);
    }
  }
});

/** one set in eight, never two neighbours, moved by 1 km up or down */
function moved(sets: readonly ElementSet[], rnd: () => number): ElementSet[] {
  const n = sets.length, k = Math.floor(n / 8), picked = new Set<number>();
  while (picked.size < k) {
    const j = Math.floor(rnd() * n);
    if (!picked.has(j) && !picked.has(j - 1) && !picked.has(j + 1)) picked.add(j);
  }
  return sets.map((s, j) => {
    if (!picked.has(j)) return s;
    const p = pointOf(s);
    return setOf({ ...p, a: p.a + (rnd() < 0.5 ? -1000 : 1000) });
  });
}

describe('H3: one set in eight moved by 1 km: none refused, B within 5 % of the unmoved history\'s', () => {
  const falling = CASES.filter((c) => {
    const f = fallOf(history(c, 10));
    return f >= 5e3 && f <= 40e3;
  });
  it('takes the five cases of H2 that fall 5 to 40 km', () => {
    expect(falling).toHaveLength(5);
  }, LONG);
  for (const c of falling) {
    it(`${c.label}: ten draws`, () => {
      const sets = history(c, 10);
      const base = okB(dragOfHistory(sets, measured));
      const rnd = seeded(Math.round(c.start + c.b * 1e4 + c.height));
      for (let draw = 0; draw < 10; draw++) {
        const d = dragOfHistory(moved(sets, rnd), measured);
        expect(d.ok, `draw ${draw}: ${d.ok ? '' : d.reason}`).toBe(true);
        expect(Math.abs(okB(d) / base - 1), `draw ${draw}`).toBeLessThanOrEqual(0.05);
      }
    }, LONG);
  }
});

/**
 * The fit as section 11 forms it from the points and their M_k: B, c, s of the last pass, sigma; with the epochs, u,
 * s″ and the bound of `latest` too.
 */
function recipeFit(a: readonly number[], M: readonly number[], t?: readonly number[]): { b: number; c: number; s: number; sigma: number; r: number[]; u: number; spp: number; latestBound: number } {
  const n = a.length, y = a.map((x) => a[0] - x);
  const median = (xs: number[]): number => {
    const v = [...xs].sort((p, q) => p - q), k = v.length;
    return k % 2 ? v[(k - 1) / 2] : (v[k / 2 - 1] + v[k / 2]) / 2;
  };
  const wls = (w: number[]): { c: number; b: number } => {
    let sw = 0, sx = 0, sy = 0;
    for (let k = 0; k < n; k++) { sw += w[k]; sx += w[k] * M[k]; sy += w[k] * y[k]; }
    let sxx = 0, sxy = 0;
    for (let k = 0; k < n; k++) { sxx += w[k] * (M[k] - sx / sw) ** 2; sxy += w[k] * (M[k] - sx / sw) * (y[k] - sy / sw); }
    return { b: sxy / sxx, c: sy / sw - (sxy / sxx) * (sx / sw) };
  };
  let fit = wls(M.map(() => 1)), s = 0;
  for (let pass = 0; pass < 30; pass++) {
    const r = M.map((x, k) => y[k] - fit.c - fit.b * x);
    s = 1.4826 * median(r.map(Math.abs));
    fit = wls(r.map((rk) => (Math.abs(rk) <= 1.5 * s ? 1 : (1.5 * s) / Math.abs(rk))));
  }
  const mean = M.reduce((q, x) => q + x, 0) / n;
  const sd = Math.sqrt(M.reduce((q, x) => q + (x - mean) ** 2, 0) / n);
  const r = M.map((x, k) => y[k] - fit.c - fit.b * x);
  let u = NaN;
  if (t) {
    const dev: number[] = [];
    for (let k = 1; k < n - 1; k++) {
      const x = (t[k] - t[k - 1]) / (t[k + 1] - t[k - 1]);
      dev.push(Math.abs(r[k] - (1 - x) * r[k - 1] - x * r[k + 1]) / Math.sqrt(1 + x * x + (1 - x) ** 2));
    }
    u = n < 3 ? 0 : 1.4826 * median(dev);
  }
  const spp = Math.max(Math.min(s, u), 30);
  return {
    b: fit.b, c: fit.c, s, sigma: Math.max(s, 30) / (fit.b * Math.sqrt(Math.min(n, 38)) * sd), r, u, spp,
    latestBound: Math.max(1500, 10 * spp, 0.1 * fit.b * M[n - 1]),
  };
}

describe('H2 and H3, the reference author\'s own: B and sigma are the text\'s fit of the points', () => {
  it('on H3\'s first draw of each case, and on the unmoved histories', () => {
    const rnd = seeded(7);
    let checked = 0;
    for (const c of CASES) {
      const sets = history(c, 10);
      if (!kept(sets)) continue;
      for (const hist of [sets, moved(sets, rnd)]) {
        const d = dragOfHistory(hist, measured);
        if (!d.ok) continue;
        const { points, m } = sumOfHistory(hist, measured);
        const want = recipeFit(points.map((p) => p.a), m);
        // Huber's weights hold the fit to rounding only where no residual sits on 1.5 s; the text's sums are this
        // close in every case here
        expect(Math.abs(d.b / want.b - 1), `${c.label}: B`).toBeLessThan(1e-9);
        expect(Math.abs(d.sigma / want.sigma - 1), `${c.label}: sigma`).toBeLessThan(1e-6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(10);
  }, LONG);
});

// ─── H4 ─────────────────────────────────────────────────────────────────────

const reasonOf = (d: DragOfHistory): string => (d.ok ? 'ok' : d.reason);
/** a made run of synthetic sets: a set every `every` days for `days` days, a by the function given */
const synthetic = (p: { t: number; e: number; i: number }, aAt: (day: number) => number, days = 360, every = 10): ElementSet[] =>
  Array.from({ length: Math.round(days / every) + 1 }, (_, k) => setOf({ t: p.t + k * every, a: aAt(k * every), e: p.e, i: p.i, raan: 0.3 + 0.01 * k, argp: 1 }));

describe('H4: the refusals', () => {
  const base = (): ElementSet[] => history(CASES[0], 10); // 1995, B 0.01, 450 km circular

  it('few: one set, and two within a day', () => {
    const sets = base();
    expect(reasonOf(dragOfHistory([sets[5]], measured))).toBe('few');
    const p = pointOf(sets[5]);
    const near = setOf({ ...p, t: p.t + 0.9, a: p.a - 20 });
    expect(reasonOf(dragOfHistory([sets[5], near], measured))).toBe('few');
    // none at all, and the same set twice (one point)
    expect(reasonOf(dragOfHistory([], measured))).toBe('few');
    expect(reasonOf(dragOfHistory([sets[5], sets[5]], measured))).toBe('few');
    // a day and a bit is enough
    const far = setOf({ ...p, t: p.t + 1.1, a: p.a - 20 });
    expect(reasonOf(dragOfHistory([sets[5], far], measured))).not.toBe('few');
  }, LONG);

  it('eccentric: e 0.1 and 0.73 at the latest set', () => {
    for (const [a, e] of [[7_500e3, 0.1], [24_400e3, 0.73]]) {
      const sets = synthetic({ t: JD_1995, e, i: 28.5 * DEG }, (d) => a - 5 * d);
      expect(reasonOf(dragOfHistory(sets, measured)), `e ${e}`).toBe('eccentric');
    }
    // the latest set's e decides: 0.1 there with 0.09 before it is refused, 0.0999 there with 0.1 before it is not
    const sets = synthetic({ t: JD_1995, e: 0.09, i: 28.5 * DEG }, (d) => 7_500e3 - 5 * d);
    const last = pointOf(sets[sets.length - 1]);
    expect(reasonOf(dragOfHistory([...sets.slice(0, -1), setOf({ ...last, e: 0.1 })], measured))).toBe('eccentric');
    const before = sets.slice(0, -1).map((s) => setOf({ ...pointOf(s), e: 0.1 }));
    expect(reasonOf(dragOfHistory([...before, setOf({ ...last, e: 0.0999 })], measured))).not.toBe('eccentric');
  }, LONG);

  it('raised: an orbit raised by 100 km over the year', () => {
    const sets = synthetic({ t: JD_1995, e: 0.001, i: 51.6 * DEG }, (d) => R_HEIGHT + 400e3 + (100e3 * d) / 360);
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('raised');
  }, LONG);

  it('raised or noise: held within 200 m and within 2 km by a reboost a month, and a geostationary orbit', () => {
    for (const amp of [200, 2000]) {
      // the saw: down by `amp` over each month, back up at its end
      const sets = synthetic({ t: JD_1995, e: 0.0005, i: 51.6 * DEG }, (d) => R_HEIGHT + 400e3 - (amp * ((d + 15) % 30)) / 30);
      expect(['raised', 'noise'], `${amp} m`).toContain(reasonOf(dragOfHistory(sets, measured)));
      // a set every 3 days sees the saw itself
      const dense = synthetic({ t: JD_1995, e: 0.0005, i: 51.6 * DEG }, (d) => R_HEIGHT + 400e3 - (amp * ((d + 15) % 30)) / 30, 360, 3);
      expect(['raised', 'noise'], `${amp} m, every 3 days`).toContain(reasonOf(dragOfHistory(dense, measured)));
    }
    const geo = synthetic({ t: JD_1995, e: 0.0002, i: 0.05 * DEG }, (d) => 42_164_170 + (d % 20 === 0 ? 30 : -30));
    expect(['raised', 'noise']).toContain(reasonOf(dragOfHistory(geo, measured)));
    const still = synthetic({ t: JD_1995, e: 0.0002, i: 0.05 * DEG }, () => 42_164_170);
    expect(['raised', 'noise']).toContain(reasonOf(dragOfHistory(still, measured)));
  }, LONG);

  it('changed and raised: H2\'s 450 km history of 1995 (B 0.01, a set every 10 days) with 10 km taken off at mid-year, and with 5 km added', () => {
    const c = CASES[0];
    expect(c.label).toBe('1995, B 0.01, 450 km circular at 97.4°');
    const first = madeHistory({ start: c.start, height: c.height, e: c.e, i: c.i }, c.b, measured, 180, 10);
    const mid = pointOf(first[first.length - 1]);
    expect(mid.t - c.start).toBeCloseTo(180, 6);
    for (const [dv, reason] of [[-10e3, 'changed'], [5e3, 'raised']] as const) {
      const second = madeFrom({ ...mid, a: mid.a + dv }, c.b, measured, 180, 10);
      const sets = [...first.slice(0, -1), ...second];
      expect(sets).toHaveLength(37);
      expect(reasonOf(dragOfHistory(sets, measured)), `${dv / 1e3} km`).toBe(reason);
    }
  }, LONG);

  it('changed: a B½ below zero, an orbit dropped by 900 m every 120 days and rising slowly between', () => {
    // a straight line in M fits the whole (sigma 0.07); of the eight parts' neighbours, the five that hold no drop
    // rise (by some 70 m each), and they carry most of the M
    const sets: ElementSet[] = [];
    for (let k = 0; k <= 72; k++) {
      const d = 5 * k, a = R_HEIGHT + 900e3 - 900 * Math.floor((d + 60) / 120) + 1.875 * ((d + 60) % 120);
      sets.push(setOf({ t: JD_1995 + d, a, e: 0.001, i: 51.6 * DEG, raan: 0.3 + 0.01 * k, argp: 1 }));
    }
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('changed');
  }, LONG);

  it('noise, the reference author\'s own: sigma 0.11 by the 30 m floor (five sets a year, 361 m of fall)', () => {
    const sets = history(CASES[2], 90); // 1995, B 0.01, 500 km perigee, e 0.05, a set every 90 days
    expect(sets).toHaveLength(5);
    expect(fallOf(sets)).toBeGreaterThan(300);
    expect(fallOf(sets)).toBeLessThan(500);
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('noise');
  }, LONG);

  it('not raised, the reference author\'s own: rises as large as the falls but none over 100 m', () => {
    // a high orbit that swings ±40 m over 120 days: between the parts' sets the rises add up to the falls, none over
    // some 75 m
    const sets = synthetic({ t: JD_1995, e: 0.001, i: 51.6 * DEG }, (d) => R_HEIGHT + 900e3 + 40 * Math.sin((2 * Math.PI * d) / 120));
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('noise');
  }, LONG);

  it('ok, the reference author\'s own: one set 1 km high on a slow decay does not stand for its part', () => {
    const slow = history(CASES[4], 10); // 1995, B 0.03, 600 km circular: falls 1.3 km
    expect(fallOf(slow)).toBeLessThan(2e3);
    const p = pointOf(slow[18]);
    const wrong = [...slow.slice(0, 18), setOf({ ...p, a: p.a + 1000 }), ...slow.slice(19)];
    const d = dragOfHistory(wrong, measured);
    expect(reasonOf(d)).toBe('ok');
    expect(Math.abs(okB(d) / okB(dragOfHistory(slow, measured)) - 1)).toBeLessThan(0.05);
  }, LONG);

  it('changed, the reference author\'s own: 1.5 km taken off at mid-year (|ln(B / B½)| about 0.35)', () => {
    const c = CASES[0];
    const first = madeHistory({ start: c.start, height: c.height, e: c.e, i: c.i }, c.b, measured, 180, 10);
    const mid = pointOf(first[first.length - 1]);
    const sets = [...first.slice(0, -1), ...madeFrom({ ...mid, a: mid.a - 1500 }, c.b, measured, 180, 10)];
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('changed');
  }, LONG);

  it('ok, the reference author\'s own: a set an hour after each, 20 m high, weighs little in B½', () => {
    // each extra set's interval carries almost no M, so the ratios of those intervals hardly count
    const base = history(CASES[3], 10); // 1995, B 0.03, 450 km circular
    const dense = base.flatMap((s, k) => (k === base.length - 1 ? [s] : [s, setOf({ ...pointOf(s), t: epochOf(s) + 0.05, a: aOf(s) + 20 })]));
    const d = dragOfHistory(dense, measured);
    expect(reasonOf(d)).toBe('ok');
    expect(Math.abs(okB(d) / okB(dragOfHistory(base, measured)) - 1)).toBeLessThan(0.01);
  }, LONG);

  it('raised, the reference author\'s own: 800 m added at mid-year to a decay of 1.3 km, more than half its falls', () => {
    const c = CASES[4]; // 1995, B 0.03, 600 km circular
    const first = madeHistory({ start: c.start, height: c.height, e: c.e, i: c.i }, c.b, measured, 180, 10);
    const mid = pointOf(first[first.length - 1]);
    const sets = [...first.slice(0, -1), ...madeFrom({ ...mid, a: mid.a + 800 }, c.b, measured, 180, 10)];
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('raised');
  }, LONG);

  it('raised (i), the reference author\'s own: 80 m added after each set from day 120 to 230, under (ii)\'s 100 m, more than half the falls of the parts', () => {
    const c = CASES[4]; // 1995, B 0.03, 600 km circular
    const days = Array.from({ length: 37 }, (_, k) => k * 10);
    const sets = madeWithEngine({ t: c.start, a: R_HEIGHT + c.height, e: 0, i: c.i, raan: 0, argp: 0 }, c.b, measured, days, (k) => (days[k] >= 120 && days[k] < 240 ? 80 : 0));
    let step = 0;
    for (let k = 1; k < sets.length; k++) step = Math.max(step, aOf(sets[k]) - aOf(sets[k - 1]));
    expect(step).toBeLessThan(100);
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('raised');
  }, LONG);

  it('changed, the reference author\'s own: B 0.01 for half a year and 0.03 after, from 1997-07-02 at 450 km', () => {
    // the second half falls faster in a rising Sun and carries most of the M: B½, counted by M, is its B
    const first = madeFrom({ t: 2450631.5, a: R_HEIGHT + 450e3, e: 0.001, i: 51.6 * DEG, raan: 0, argp: 0 }, 0.01, measured, 180, 10);
    const mid = pointOf(first[first.length - 1]);
    const sets = [...first.slice(0, -1), ...madeFrom(mid, 0.03, measured, 180, 10)];
    expect(fallOf(sets)).toBeLessThan(40e3);
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('changed');
  }, LONG);

  it('ok, the reference author\'s own: B 0.01 for half a year and 0.02 after, from 1995-01-01 at 400 km (B½ counted by M)', () => {
    const first = madeFrom({ t: JD_1995, a: R_HEIGHT + 400e3, e: 0.001, i: 51.6 * DEG, raan: 0, argp: 0 }, 0.01, measured, 180, 10);
    const mid = pointOf(first[first.length - 1]);
    const sets = [...first.slice(0, -1), ...madeFrom(mid, 0.02, measured, 180, 10)];
    expect(fallOf(sets)).toBeLessThan(40e3);
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('ok');
  }, LONG);

  it('changed, the reference author\'s own: 1.5 km taken off at mid-year with 100 m of scatter, where the parts decide (which set stands, where a part begins)', () => {
    // two draws at the edge: the text's parts give `changed`; the upper of the middle two, the first set of a part,
    // or parts counted from fixed marks answer them
    for (const [start, b, height, seed] of [[JD_2000, 0.01, 600e3, 5006], [JD_1995, 0.01, 450e3, 5002]] as const) {
      const p = { t: start, a: R_HEIGHT + height, e: 0, i: 97.4 * DEG, raan: 0, argp: 0 };
      const days = Array.from({ length: 37 }, (_, k) => k * 10);
      const plain = madeAt(p, b, measured, days);
      const mid = pointOf(plain[18]);
      const sets = [...plain.slice(0, 18), ...madeAt({ ...mid, a: mid.a - 1500 }, b, measured, days.slice(18).map((d) => d - 180))];
      const rnd = seeded(seed);
      const scattered = sets.map((el) => setOf({ ...pointOf(el), a: aOf(el) + 100 * normal(rnd) }));
      expect(reasonOf(dragOfHistory(scattered, measured)), `${start} B ${b} ${height / 1e3} km`).toBe('changed');
    }
  }, LONG);

  it('the reference author\'s own: an engine that raises the orbit by a fixed step, scattered, where u, s″ and (ii)\'s sums decide', () => {
    // each: start, B, height, days between sets, the step (m), every how many days, the scatter (m), the seed, the answer
    const rows = [
      [JD_1995, 0.01, 450e3, 1, 400, 60, 60, 6001, 'raised'],
      [JD_1995, 0.01, 450e3, 10, 400, 60, 30, 6002, 'changed'],
      [JD_2000, 0.01, 600e3, 10, 400, 30, 60, 6001, 'noise'],
    ] as const;
    for (const [start, b, height, every, step, period, scatter, seed, want] of rows) {
      const days = Array.from({ length: Math.round(360 / every) + 1 }, (_, k) => k * every);
      const sets = madeWithEngine({ t: start, a: R_HEIGHT + height, e: 0, i: 97.4 * DEG, raan: 0, argp: 0 }, b, measured, days, (k) => (k > 0 && days[k] % period === 0 ? step : 0));
      const rnd = seeded(seed);
      const scattered = sets.map((el) => setOf({ ...pointOf(el), a: aOf(el) + scatter * normal(rnd) }));
      expect(reasonOf(dragOfHistory(scattered, measured)), `${start} ${height / 1e3} km, a set every ${every} d, ${step} m every ${period} d, ${scatter} m`).toBe(want);
    }
  }, LONG);

  it('ok, the reference author\'s own: (iii) hears the rates only when more than half of the used sets give a B, and takes their median', () => {
    const c = CASES[0]; // 1995, B 0.01, 450 km circular
    const sets = history(c, 10);
    const none = dragOfHistory(sets, measured);
    expect(reasonOf(none)).toBe('ok');
    // five sets in 37 tell of B 0.5, the rest of the case's own B: the median is heard and agrees, the mean would not
    const fewHigh = sets.map((el, k) => withRate(el, k % 7 === 3 ? 0.5 : c.b, measured));
    expect(reasonOf(dragOfHistory(fewHigh, measured))).toBe('ok');
    // a third of the sets tell of a B four times the fit's: too few to be heard
    const third = sets.map((el, k) => (k % 3 === 0 ? withRate(el, 4 * okB(none), measured) : el));
    expect(JSON.stringify(dragOfHistory(third, measured))).toBe(JSON.stringify(none));
    // all of them: raised
    expect(reasonOf(dragOfHistory(sets.map((el) => withRate(el, 4 * okB(none), measured)), measured))).toBe('raised');
  }, LONG);

  it('ok, the reference author\'s own: rates that tell of half the fit\'s B are not a rise (iii is one-sided)', () => {
    const c = CASES[10]; // 2000, B 0.03, 600 km circular: falls about 17 km
    const sets = history(c, 10);
    const none = dragOfHistory(sets, measured);
    const { m } = sumOfHistory(sets, measured);
    expect(0.5 * okB(none) * m[m.length - 1]).toBeGreaterThan(5e3);
    expect(JSON.stringify(dragOfHistory(sets.map((el) => withRate(el, 0.5 * okB(none), measured)), measured))).toBe(JSON.stringify(none));
  }, LONG);

  it('ok, the reference author\'s own: with 250 m of scatter the bound of latest is 10 s″, over 1.5 km', () => {
    const c = CASES[7]; // 2000, B 0.01, 600 km circular: falls about 5 km
    const sets = history(c, 10);
    const rnd = seeded(8001);
    const scattered = sets.map((el) => setOf({ ...pointOf(el), a: aOf(el) + 250 * normal(rnd) }));
    expect(reasonOf(dragOfHistory(scattered, measured))).toBe('ok');
    const { points, m } = sumOfHistory(scattered, measured);
    const f = recipeFit(points.map((p) => p.a), m, points.map((p) => p.t));
    expect(10 * f.spp).toBeGreaterThan(1.2 * Math.max(1500, 0.1 * f.b * m[m.length - 1]));
    const last = scattered[scattered.length - 1];
    // the latest set lowered to 0.9 of the bound from where the fit puts it
    const moved = setOf({ ...pointOf(last), a: aOf(last) - (0.9 * f.latestBound - f.r[f.r.length - 1]) });
    expect(reasonOf(dragOfHistory([...scattered.slice(0, -1), moved], measured))).toBe('ok');
  }, LONG);

  it('latest, the reference author\'s own: the 1.5 km floor, on a history whose other two bounds lie under it', () => {
    const c = CASES[0]; // 1995, B 0.01, 450 km circular: falls about 5 km
    const sets = history(c, 10);
    const { points, m } = sumOfHistory(sets, measured);
    const f = recipeFit(points.map((p) => p.a), m, points.map((p) => p.t));
    expect(Math.max(10 * f.spp, 0.1 * f.b * m[m.length - 1])).toBeLessThan(1000);
    const last = sets[sets.length - 1];
    const at = (down: number): string => reasonOf(dragOfHistory([...sets.slice(0, -1), setOf({ ...pointOf(last), a: aOf(last) - down })], measured));
    expect(at(1200)).toBe('ok');
    expect(at(1900)).toBe('latest');
  }, LONG);

  it('range: B of 2', () => {
    const sets = madeHistory({ start: JD_1995, height: 800e3, e: 0, i: 97.4 * DEG }, 2, measured, 360, 10);
    expect(fallOf(sets)).toBeLessThan(40e3);
    expect(reasonOf(dragOfHistory(sets, measured))).toBe('range');
    // and B of 0.5 is not
    expect(reasonOf(dragOfHistory(madeHistory({ start: JD_1995, height: 800e3, e: 0, i: 97.4 * DEG }, 0.5, measured, 360, 10), measured))).toBe('ok');
  }, LONG);
  it('latest before range, the reference author\'s own: B of 2 with the latest set 20 km low is `latest`', () => {
    const sets = madeHistory({ start: JD_1995, height: 800e3, e: 0, i: 97.4 * DEG }, 2, measured, 360, 10);
    const last = sets[sets.length - 1];
    expect(reasonOf(dragOfHistory([...sets.slice(0, -1), setOf({ ...pointOf(last), a: aOf(last) - 20e3 })], measured))).toBe('latest');
  }, LONG);
});

describe('H4: H2\'s histories that fall 1 km or more, scattered by 30 m, a set every day and three a day', () => {
  const cases = CASES.filter((c) => kept(history(c, 10)) && fallOf(history(c, 10)) >= 1e3);
  /** the case's made history with a set every `every` days, its a scattered by 30 m (one standard deviation), and `burn` m added at mid-year */
  const scattered = (c: Case, every: number, burn: number, seed: number): ElementSet[] => {
    const start = { t: c.start, a: (R_HEIGHT + c.height) / (1 - c.e), e: c.e, i: c.i, raan: 0, argp: 0 };
    const steps = Math.round(360 / every), half = steps / 2;
    const days = Array.from({ length: steps + 1 }, (_, k) => k * every);
    let sets = madeAt(start, c.b, measured, days);
    if (burn !== 0) {
      const mid = pointOf(sets[half]);
      sets = [...sets.slice(0, half), ...madeAt({ ...mid, a: mid.a + burn }, c.b, measured, days.slice(half).map((d) => d - days[half]))];
    }
    const rnd = seeded(seed);
    return sets.map((el) => setOf({ ...pointOf(el), a: aOf(el) + 30 * normal(rnd) }));
  };
  it('takes the eight cases of H2 that fall 1 to 40 km', () => {
    expect(cases).toHaveLength(8);
  }, LONG);
  for (const [k, c] of cases.entries()) {
    for (const every of [1, 1 / 3]) {
      const label = every === 1 ? 'a set every day' : 'three a day';
      it(`${c.label}, ${label}: answered, B within 6 %; refused with 5 km added or taken off at mid-year`, () => {
        const seed = 1000 + 10 * k + (every === 1 ? 1 : 3);
        const sets = scattered(c, every, 0, seed);
        expect(sets).toHaveLength(Math.round(360 / every) + 1);
        const d = dragOfHistory(sets, measured);
        expect(reasonOf(d)).toBe('ok');
        expect(Math.abs(okB(d) / c.b - 1), `B ${okB(d)}`).toBeLessThanOrEqual(0.06);
        for (const burn of [5e3, -5e3]) {
          const r = reasonOf(dragOfHistory(scattered(c, every, burn, seed), measured));
          expect(['changed', 'raised', 'noise'], `${burn / 1e3} km: ${r}`).toContain(r);
        }
      }, LONG);
    }
  }
});

describe('H4: an engine that gives back 0.6, 0.8 and all of the fall every 30 days, a set a day scattered by 30 m', () => {
  const cases = CASES.filter((c) => c.height === 450e3);
  const days = Array.from({ length: 361 }, (_, k) => k);
  it('takes the four 450 km histories of H2', () => {
    expect(cases.map((c) => c.label)).toEqual(['1995, B 0.01, 450 km circular at 97.4°', '1995, B 0.03, 450 km circular at 97.4°', '2000, B 0.01, 450 km circular at 97.4°', '2000, B 0.03, 450 km circular at 97.4°']);
  }, LONG);
  for (const [k, c] of cases.entries()) {
    it(`${c.label}: raised or noise, never answered, with the sets' decay terms zero and as the drag gives them`, () => {
      const start = { t: c.start, a: R_HEIGHT + c.height, e: 0, i: c.i, raan: 0, argp: 0 };
      for (const [q, share] of [0.6, 0.8, 1].entries()) {
        // after the set of every 30th day the orbit is raised by the share of what it lost since the last raise
        const sets = madeWithEngine(start, c.b, measured, days, (j, a, aFrom) => (j > 0 && j % 30 === 0 ? share * (aFrom - a) : 0));
        expect(sets).toHaveLength(361);
        const rnd = seeded(2000 + 3 * k + q);
        const scattered = sets.map((el) => setOf({ ...pointOf(el), a: aOf(el) + 30 * normal(rnd) }));
        for (const [what, use] of [['no decay terms', scattered], ['the drag\'s decay terms', scattered.map((el) => withRate(el, c.b, measured))]] as const) {
          const r = reasonOf(dragOfHistory(use, measured));
          expect(['raised', 'noise'], `${share} given back, ${what}: ${r}`).toContain(r);
        }
      }
    }, LONG);
  }
});

describe('H4: half the fall given back evenly at every set (a set every 10 days and every day)', () => {
  // H3's five: the histories of H2 that fall 5 to 40 km
  const cases = CASES.filter((c) => kept(history(c, 10)) && fallOf(history(c, 10)) >= 5e3);
  const engined = new Map<string, { sets: ElementSet[]; fall: number }>();
  const made = (c: Case, every: number) => {
    const key = `${c.label} ${every}`;
    if (!engined.has(key)) {
      const start = { t: c.start, a: (R_HEIGHT + c.height) / (1 - c.e), e: c.e, i: c.i, raan: 0, argp: 0 };
      const days = Array.from({ length: Math.round(360 / every) + 1 }, (_, k) => k * every);
      const plain = madeAt(start, c.b, measured, days);
      const fall = fallOf(plain), lift = (0.5 * fall) / (days.length - 1);
      engined.set(key, { sets: madeWithEngine(start, c.b, measured, days, () => lift), fall });
    }
    return engined.get(key)!;
  };
  it('takes the five cases of H2 that fall 5 to 40 km', () => {
    expect(cases).toHaveLength(5);
  }, LONG);
  for (const c of cases) {
    for (const every of [10, 1]) {
      it(`${c.label}, a set every ${every === 1 ? 'day' : '10 days'}: raised with the decay terms of the drag; with terms that agree with the fit, answered to the bit as with none`, () => {
        const { sets } = made(c, every);
        expect(sets).toHaveLength(Math.round(360 / every) + 1);
        const none = dragOfHistory(sets, measured);
        expect(reasonOf(none)).toBe('ok');
        // the sets carry the decay of the whole fall: B_r is the made history's B
        const tellsOf = c.b * sumOfHistory(sets, measured).m[sets.length - 1];
        const r = reasonOf(dragOfHistory(sets.map((el) => withRate(el, c.b, measured)), measured));
        if (tellsOf >= 5e3) expect(r, `B_r M_last ${tellsOf.toFixed(0)} m`).toBe('raised');
        else {
          // the reference author's own: rates that tell of less than 5 km in the year are not heard (iii)
          expect(c.label).toBe('1995, B 0.01, 450 km circular at 97.4°');
          expect(r).toBe('ok');
        }
        const agree = dragOfHistory(sets.map((el) => withRate(el, okB(none), measured)), measured);
        expect(JSON.stringify(agree)).toBe(JSON.stringify(none));
      }, LONG);
    }
  }
});

describe('H4: H3\'s five histories unmoved but for the latest set', () => {
  const falling = CASES.filter((c) => kept(history(c, 10)) && fallOf(history(c, 10)) >= 5e3);
  it('takes the five cases of H2 that fall 5 to 40 km', () => {
    expect(falling).toHaveLength(5);
  }, LONG);
  for (const c of falling) {
    it(`${c.label}: moved by three times the most of latest's three, refused (downward as latest); by half of it, answered`, () => {
      const sets = history(c, 10);
      const { points, m } = sumOfHistory(sets, measured);
      // the bound of the unmoved history, by the text's recipe
      const { latestBound } = recipeFit(points.map((p) => p.a), m, points.map((p) => p.t));
      const last = sets[sets.length - 1];
      const at = (f: number): string => reasonOf(dragOfHistory([...sets.slice(0, -1), setOf({ ...pointOf(last), a: aOf(last) + f * latestBound })], measured));
      expect(at(-3), `down by ${(3 * latestBound).toFixed(0)} m`).toBe('latest');
      expect(at(3), `up by ${(3 * latestBound).toFixed(0)} m`).not.toBe('ok');
      expect(at(-0.5), `down by ${(0.5 * latestBound).toFixed(0)} m`).toBe('ok');
      expect(at(0.5), `up by ${(0.5 * latestBound).toFixed(0)} m`).toBe('ok');
    }, LONG);
  }
  it('the reference author\'s own: the bound is the text\'s, the unmoved latest set\'s |r| under it', () => {
    for (const c of falling) {
      const sets = history(c, 10);
      const { points, m } = sumOfHistory(sets, measured);
      const f = recipeFit(points.map((p) => p.a), m, points.map((p) => p.t));
      expect(Math.abs(f.r[f.r.length - 1]), c.label).toBeLessThan(f.latestBound);
      expect(f.latestBound, c.label).toBeGreaterThanOrEqual(1500);
    }
  }, LONG);
});

describe('H4: made objects at 1,400 km with 5 m of scatter and no fall', () => {
  it('ten of them, a set every 10 days: noise, not raised', () => {
    const days = Array.from({ length: 37 }, (_, k) => k * 10);
    const out: string[] = [];
    for (let k = 0; k < 10; k++) {
      const start = { t: k % 2 ? JD_2000 : JD_1995, a: R_HEIGHT + 1_400e3, e: 0.001, i: (52 + 5 * k) * DEG, raan: 0.3 * k, argp: 0 };
      // B 0.001: the year's fall is under the 5 m of scatter
      const sets = madeAt(start, 0.001, measured, days);
      expect(Math.abs(fallOf(sets)), `object ${k}: the fall`).toBeLessThan(5);
      const rnd = seeded(3000 + k);
      out.push(reasonOf(dragOfHistory(sets.map((el) => setOf({ ...pointOf(el), a: aOf(el) + 5 * normal(rnd) })), measured)));
    }
    expect(out).toEqual(Array(10).fill('noise'));
  }, LONG);
});

describe('H4: neither the order of the sets nor a set given twice changes a bit', () => {
  const sets = history(CASES[2], 10); // 1995, B 0.01, 500 km perigee, e 0.05
  const same = (x: unknown, y: unknown): void => {
    expect(JSON.stringify(x, (_, v) => (typeof v === 'number' ? (Object.is(v, -0) ? '-0' : v.toString()) : v)))
      .toBe(JSON.stringify(y, (_, v) => (typeof v === 'number' ? (Object.is(v, -0) ? '-0' : v.toString()) : v)));
  };
  it('shuffled, reversed, with a set twice', () => {
    const d = dragOfHistory(sets, measured);
    const pts = sumOfHistory(sets, measured);
    expect(d.ok).toBe(true);
    expect(sumOfHistory([], measured)).toEqual({ points: [], m: [] });
    const rnd = seeded(11);
    const shuffled = [...sets].map((s) => ({ s, k: rnd() })).sort((p, q) => p.k - q.k).map((x) => x.s);
    for (const order of [shuffled, [...sets].reverse(), [...sets, sets[7]], [sets[20], ...sets], [...shuffled, sets[0], sets[36]]]) {
      same(dragOfHistory(order, measured), d);
      same(sumOfHistory(order, measured), pts);
    }
  }, LONG);
  it('of two sets with one epoch the larger element-set number stays, then the larger n, in either order', () => {
    const p = pointOf(sets[10]);
    const hi = setOf({ ...p, a: p.a + 300, elnum: 900 }), lo = setOf({ ...p, a: p.a - 300, elnum: 100 });
    for (const both of [[hi, lo], [lo, hi]]) {
      const { points } = sumOfHistory([...sets.slice(0, 10), ...both, ...sets.slice(11)], measured);
      expect(points).toHaveLength(37);
      expect(Math.abs(points[10].a - aOf(hi))).toBeLessThan(1e-3);
    }
    // one element-set number: the larger mean motion (the lower orbit) stays
    const up = setOf({ ...p, a: p.a + 300, elnum: 500 }), down = setOf({ ...p, a: p.a - 300, elnum: 500 });
    for (const both of [[up, down], [down, up]]) {
      const { points } = sumOfHistory([...sets.slice(0, 10), ...both, ...sets.slice(11)], measured);
      expect(Math.abs(points[10].a - aOf(down))).toBeLessThan(1e-3);
    }
  }, LONG);
  it('a set more than 365 days before the latest is left out; one 365 days before is kept', () => {
    const last = epochOf(sets[sets.length - 1]);
    const p = pointOf(sets[0]);
    const old = setOf({ ...p, t: last - 365.5, a: p.a + 2000 });
    same(dragOfHistory([old, ...sets], measured), dragOfHistory(sets, measured));
    const edge = setOf({ ...p, t: last - 365, a: p.a + 200 });
    const d = dragOfHistory([edge, ...sets], measured);
    expect(d.ok && d.used).toBe(sets.length + 1);
  }, LONG);
});

// ─── H4: the window ─────────────────────────────────────────────────────────

describe('H4: the ends of the window, a cancelled run', () => {
  // a low orbit, B 0.01, and three constant Suns
  const latest = setOf({ t: JD_1995, a: R_HEIGHT + 300e3, e: 0.001, i: 51.6 * DEG, raan: 1, argp: 2 });
  const b = 0.01;
  const sun: SunSides = { expected: ECSS_LEVELS.moderate, high: ECSS_LEVELS.high, low: ECSS_LEVELS.low };
  /** the propagator's re-entry with the text's forces, days, or null within `days` */
  const T = (activity: Activity, days: number): number | null => {
    const s = meanStart(latest);
    const res = propagate(s.r, s.v, jd2(s.jd), {
      method: 'mean', state: 'mean', duration: days * 86400,
      forces: { j2: true, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity },
      spacecraft: { ...craftOfB(b), cr: 1 }, eop: tableEop,
    });
    return res.lifetime === null ? null : res.lifetime / 86400;
  };
  const t = T(sun.expected, 2000)!, th = T(sun.high, 2000)!, tl = T(sun.low, 2000)!;
  const early = (x: number): number => x * Math.exp(-Math.sqrt(Math.log(th / x) ** 2 + 0.24 ** 2));
  const late = tl > 0 ? t * Math.exp(Math.sqrt(Math.log(tl / t) ** 2 + 0.24 ** 2)) : NaN;
  const close = (x: number | null, y: number): void => {
    expect(x).not.toBeNull();
    expect(Math.abs(x! / y - 1), `${x} against ${y}`).toBeLessThan(1e-9);
  };

  it('the three runs: high Sun first, low Sun last', () => {
    expect(th).toBeLessThan(t);
    expect(t).toBeLessThan(tl);
    expect(late).toBeGreaterThan(tl);
  }, LONG);
  it('all inside the horizon: T, and the two ends as the text forms them', () => {
    const w = lifeOfHistory(latest, { b }, sun, Math.ceil(late) + 10)!;
    close(w.expected, t);
    close(w.early, early(t));
    close(w.late, late);
  }, LONG);
  it('the late end past the horizon is null', () => {
    const w = lifeOfHistory(latest, { b }, sun, (t + late) / 2)!;
    close(w.expected, t);
    close(w.early, early(t));
    expect(w.late).toBeNull();
  }, LONG);
  it('T past the horizon but inside the run (1.28 of it): expected null, early from T', () => {
    const h = t / 1.1;
    expect(early(t)).toBeLessThan(h);
    const w = lifeOfHistory(latest, { b }, sun, h)!;
    expect(w.expected).toBeNull();
    close(w.early, early(t));
    expect(w.late).toBeNull();
  }, LONG);
  it('T past the run but T_h not: early with T at the end of the run', () => {
    const h = (th + t) / 2 / 1.28;
    expect(1.28 * h).toBeLessThan(t);
    expect(th).toBeLessThan(1.28 * h);
    const w = lifeOfHistory(latest, { b }, sun, h)!;
    expect(w.expected).toBeNull();
    expect(w.late).toBeNull();
    const e = early(1.28 * h);
    if (e <= h) close(w.early, e);
    else expect(w.early).toBeNull();
  }, LONG);
  it('T_h past the run too: nothing', () => {
    const w = lifeOfHistory(latest, { b }, sun, th / 1.28 / 1.5)!;
    expect(w).toEqual({ expected: null, early: null, late: null });
  }, LONG);
  // d = to - from, the days B was fitted over: w = 2 √(0.12² + (0.14 (1 − d/365))²), the run to 1.28 exp(w − 0.24)
  const wOf = (d: number): number => 2 * Math.sqrt(0.12 ** 2 + (0.14 * (1 - d / 365)) ** 2);
  const early30 = (x: number): number => x * Math.exp(-Math.sqrt(Math.log(th / x) ** 2 + wOf(30) ** 2));
  const late30 = t * Math.exp(Math.sqrt(Math.log(tl / t) ** 2 + wOf(30) ** 2));
  it('d of 365, and of more, is the window without from and to', () => {
    expect(wOf(365)).toBe(0.24);
    const h = Math.ceil(late) + 10;
    const none = lifeOfHistory(latest, { b }, sun, h);
    expect(lifeOfHistory(latest, { b, from: JD_1995 - 365, to: JD_1995 }, sun, h)).toEqual(none);
    expect(lifeOfHistory(latest, { b, from: JD_1995 - 400, to: JD_1995 }, sun, h)).toEqual(none);
  }, LONG);
  it('d of 30: the two ends with w of 30 days, all inside the horizon', () => {
    const w = lifeOfHistory(latest, { b, from: JD_1995 - 30, to: JD_1995 }, sun, Math.ceil(late30) + 10)!;
    close(w.expected, t);
    close(w.early, early30(t));
    close(w.late, late30);
  }, LONG);
  it('d of 30: T past the run of 1.28 exp(w − 0.24) of the horizon but T_h not, early with T at its end', () => {
    const k = 1.28 * Math.exp(wOf(30) - 0.24);
    const h = (th + t) / 2 / k;
    expect(k * h).toBeLessThan(t);
    expect(th).toBeLessThan(k * h);
    // a year's run would reach T: the longer run of 30 days must not
    expect(1.28 * h).toBeLessThan(t);
    const w = lifeOfHistory(latest, { b, from: JD_1995 - 30, to: JD_1995 }, sun, h)!;
    expect(w.expected).toBeNull();
    expect(w.late).toBeNull();
    const e = early30(k * h);
    if (e <= h) close(w.early, e);
    else expect(w.early).toBeNull();
  }, LONG);
  it('d of 30: T inside the longer run but past a year\'s, expected null and early from T', () => {
    const k = 1.28 * Math.exp(wOf(30) - 0.24);
    const h = t / ((1.28 + k) / 2);
    expect(1.28 * h).toBeLessThan(t);
    expect(t).toBeLessThan(k * h);
    const w = lifeOfHistory(latest, { b, from: JD_1995 - 30, to: JD_1995 }, sun, h)!;
    expect(w.expected).toBeNull();
    const e = early30(t);
    if (e <= h) close(w.early, e);
    else expect(w.early).toBeNull();
    expect(w.late).toBeNull();
  }, LONG);
  it('progress runs over the three as thirds; false cancels the answer', () => {
    const seen: number[] = [];
    const w = lifeOfHistory(latest, { b }, sun, Math.ceil(late) + 10, (f) => { seen.push(f); });
    expect(w).not.toBeNull();
    expect(seen.length).toBeGreaterThan(3);
    for (let k = 1; k < seen.length; k++) expect(seen[k]).toBeGreaterThanOrEqual(seen[k - 1]);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...seen)).toBeLessThanOrEqual(1);
    expect(seen.some((f) => f < 1 / 3)).toBe(true);
    expect(seen.some((f) => f > 1 / 3 && f < 2 / 3)).toBe(true);
    expect(seen.some((f) => f > 2 / 3)).toBe(true);
    for (const stopAt of [0, 0.5, Math.max(...seen)]) {
      expect(lifeOfHistory(latest, { b }, sun, Math.ceil(late) + 10, (f) => (f >= stopAt ? false : undefined)), `${stopAt}`).toBeNull();
    }
  }, LONG);
  it('an orbit of e 0.1 or more throws a RangeError', () => {
    const ecc = setOf({ t: JD_1995, a: 7_500e3, e: 0.1, i: 28.5 * DEG, raan: 1, argp: 2 });
    expect(() => lifeOfHistory(ecc, { b }, sun, 100)).toThrow(RangeError);
    expect(() => lifeOfHistory({ ...latest, ecco: NaN }, { b }, sun, 100)).toThrow(RangeError);
  }, LONG);
  it('a B that is not finite and positive throws a RangeError', () => {
    for (const x of [0, -0.01, NaN, Infinity, -Infinity]) expect(() => lifeOfHistory(latest, { b: x }, sun, 100), `${x}`).toThrow(RangeError);
  }, LONG);
  it('a mean size not above the Earth\'s radius throws a RangeError', () => {
    const low = setOf({ t: JD_1995, a: R_HEIGHT - 20e3, e: 0.001, i: 51.6 * DEG, raan: 1, argp: 2 });
    expect(meanStart(low).a).toBeLessThanOrEqual(R_HEIGHT);
    expect(() => lifeOfHistory(low, { b }, sun, 100)).toThrow(RangeError);
  }, LONG);
});

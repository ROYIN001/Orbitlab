/**
 * The averaged rates of the zonal field (OE-9 step 2; docs/development/plan/S20-3B-OE9.md, section 9): `driftRates`
 * and `sunSyncByDrift` of src/astro/tools/drift.ts, and the constants moved to src/astro/base/sun-rate.ts. Rows R1,
 * R2, R3 and R7 of the step's acceptance set, and the parts of R8 that ask the module; the rows that go through
 * src/orbit/kepler.ts and the playground are tests/oe9.test.ts.
 *
 * R1's reference is tests/fixtures/astro/tools/drift/hp-rates.json, made by make_drift_fixture.py beside it at 40
 * digits and coded without the section's closed formulas: the first order of every even zonal from 2 to 20 by
 * quadrature of the field's own potential over the mean anomaly and the perigee's turn, put through Lagrange's
 * equations by numerical derivatives; J2's second order by numerical derivatives of Brouwer's averaged function F2*
 * as src/astro/propagate/j2-second.ts prints it. The generator's docstring gives its checks (Orekit's
 * Brouwer-Lyddane propagator cut to J2 and J4 among them). Every row's perigee is above R, where the limit x of the
 * higher terms does not act.
 *
 * R2 flies the eleven orbits of the section with section 8's forces (the zonals to degree 20, nothing else) and reads
 * them back with `meanFromOsc`.
 *
 * Readings coded where the text allows two: the flight's instants are counted from the epoch in UTC as
 * `propagateCowell` counts them; "the means of the recovered a, e and i" are the plain means over the states; "along
 * the track" is the slope of argp + M less driftRates' perigee + anomaly, times the mean a, over a day; R3's
 * altitudes are above 6,378,137 m; R8's "e 1, −0.1, NaN" is asked of both functions, and a refused a is a NaN or a
 * negative one (the text does not say what a of 0 gives). R7 takes 1 µm to either side of both radii, as the OE
 * thread ruled on 2026-12-22 (at 1 mm the zonals' slope alone moved rate/n by 3.3e-11 at e 0.7); with the limit
 * x = min(y, 1/(1 + e)) of the same day the kink is at a(1 − e) = R, and a(1 − e²) = R holds smoothness only.
 * This file's own checks besides the rows: below a(1 − e) = R the rates over n less J2's first order do not change
 * with a (x is held there), and a sun-synchronous root of 179.5° is found ([90°, 180°] is searched to its end).
 * Where this file was written (on a stand-in coded from the text) it took about 2 s.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/drift/hp-rates.json';
import { driftRates, sunSyncByDrift, type DriftRates } from '../src/astro/tools/drift';
import { PRECESSION_RATE, SUN_RATE } from '../src/astro/base/sun-rate';
import * as sunsync from '../src/astro/tools/sunsync';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import { framesAt, matVec } from '../src/astro/base/frames';
import { type Jd2 } from '../src/astro/base/time';
import { type EopAt, propagateCowell, temeToGcrfState } from '../src/astro/propagate/core';
import { meanFromOsc, oscFromMean } from '../src/astro/propagate/short-period';

const LONG = 120_000;
const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;
const R0 = 6378137;
const EPOCH: Jd2 = { a: 2460676.5, b: 0 };
const ZERO: EopAt = () => ({ dut1: 0, xp: 0, yp: 0 });
const KEYS = ['node', 'perigee', 'anomaly'] as const;

interface Row { a: number; e: number; deg: number; i: number; n: number; node: number; perigee: number; anomaly: number }
const F = fixture as unknown as { meta: { gm: number; radius: number }; rows: Row[] };

function slope(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((p, q) => p + q, 0) / n, my = ys.reduce((p, q) => p + q, 0) / n;
  let sxy = 0, sxx = 0;
  for (let k = 0; k < n; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += (xs[k] - mx) ** 2; }
  return sxy / sxx;
}
const unwrap = (xs: number[]): number[] => {
  const out = [xs[0]];
  for (let k = 1; k < xs.length; k++) {
    const d = xs[k] - xs[k - 1];
    out.push(out[k - 1] + d - TAU * Math.round(d / TAU));
  }
  return out;
};
const isNaNs = (d: DriftRates) => Number.isNaN(d.node) && Number.isNaN(d.perigee) && Number.isNaN(d.anomaly);

describe('constants', () => {
  it('SUN_RATE and PRECESSION_RATE are those of section 8, which sunsync.ts re-exports', () => {
    expect(SUN_RATE).toBe(TAU / (365.2422 * 86400));
    expect(PRECESSION_RATE).toBe((5028.796195 / 3600) * DEG / (36525 * 86400));
    expect(sunsync.SUN_RATE).toBe(SUN_RATE);
    expect(sunsync.PRECESSION_RATE).toBe(PRECESSION_RATE);
  });
});

describe('R1: driftRates against the reference coding, 1e-10 n in each rate', () => {
  it('the fixture is of the field the module reads', () => {
    expect(F.meta.gm).toBe(EGM2008_20.gm);
    expect(F.meta.radius).toBe(EGM2008_20.radius);
    expect(F.rows.length).toBe(960);
    // the grid reaches both ends of each axis the row names
    expect(Math.min(...F.rows.map((r) => r.a))).toBe(6.7e6);
    expect(Math.max(...F.rows.map((r) => r.a))).toBe(4.2e7);
    expect(Math.max(...F.rows.map((r) => r.e))).toBe(0.8);
    expect(F.rows.some((r) => r.i === 0) && F.rows.some((r) => r.i === Math.PI)).toBe(true);
    expect(F.rows.every((r) => r.a * (1 - r.e) > EGM2008_20.radius)).toBe(true);
  });
  for (const key of KEYS) {
    it(`${key}`, () => {
      let worst = 0;
      const bad: string[] = [];
      for (const r of F.rows) {
        const d = Math.abs(driftRates(r.a, r.e, r.i)[key] - r[key]) / r.n;
        if (!(d <= 1e-10)) bad.push(`a ${r.a} e ${r.e} i ${r.deg}°: ${d}`);
        if (d > worst || Number.isNaN(d)) worst = Number.isNaN(d) ? Infinity : d;
      }
      expect(bad).toEqual([]);
      expect(worst).toBeLessThanOrEqual(1e-10);
    });
  }
});

describe('R2: the rates against eleven flown orbits', () => {
  const ORBITS: [number, number, number][] = [
    [6878.137, 0.001, 5], [6878.137, 0.001, 28.5], [6878.137, 0.001, 63.4], [6798.137, 0.001, 51.64],
    [7378.137, 0.001, 90], [6978.137, 0.001, 97.811], [7178.137, 0.001, 120], [6678.137, 0.001, 97],
    [7600, 0.05, 60], [24396.137, 0.7283, 28.5], [26553.137, 0.7372, 63.4],
  ];
  const toTeme = framesAt(EPOCH, ZERO(EPOCH)).gcrfToTeme;
  for (const [akm, e, ideg] of ORBITS) {
    it(`${akm} km, e ${e}, ${ideg}°: node within 1e-3 °/day, along the track within 3 km a day`, () => {
      const s = oscFromMean({ a: akm * 1e3, e, i: ideg * DEG, raan: 1, argp: 1, M: 0.3 });
      const g = temeToGcrfState({ r: { x: s.r[0], y: s.r[1], z: s.r[2] }, v: { x: s.v[0], y: s.v[1], z: s.v[2] } }, EPOCH, ZERO);
      const days = e > 0.5 ? 5 : 1;
      const times = Array.from({ length: (days * 86400) / 120 + 1 }, (_, k) => 120 * k);
      const run = propagateCowell(g.r, g.v, EPOCH, {
        forces: { field: { degree: 20, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
        body: { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 }, eop: ZERO, times,
      });
      expect(run.states).toHaveLength(times.length);
      const mean = run.states.map((x) => {
        const r = matVec(toTeme, x.r), v = matVec(toTeme, x.v);
        return meanFromOsc([r.x, r.y, r.z], [v.x, v.y, v.z]);
      });
      const avg = (f: (m: (typeof mean)[number]) => number) => mean.reduce((p, m) => p + f(m), 0) / mean.length;
      const a = avg((m) => m.a), em = avg((m) => m.e), im = avg((m) => m.i);
      const d = driftRates(a, em, im);
      const node = slope(times, unwrap(mean.map((m) => m.raan)));
      const along = slope(times, unwrap(mean.map((m) => m.argp + m.M)));
      expect(Math.abs(node - d.node) / DEG * 86400).toBeLessThanOrEqual(1e-3);
      expect(Math.abs(along - (d.perigee + d.anomaly)) * a * 86400 / 1e3).toBeLessThanOrEqual(3);
    }, LONG);
  }
});

describe('R3: sunSyncByDrift(a, 0) against section 8\'s sunSyncInclination(a, 0), 200 to 5,000 km, 1e-9°', () => {
  it('every 50 km and at both ends', () => {
    let worst = 0;
    const bad: string[] = [];
    for (let h = 200; h <= 5000; h += 50) {
      const a = R0 + h * 1e3, ours = sunSyncByDrift(a, 0), theirs = sunsync.sunSyncInclination(a, 0);
      expect(theirs).not.toBeNull();
      const d = ours === null || theirs === null ? Infinity : Math.abs(ours - theirs.i) / DEG;
      if (!(d <= 1e-9)) bad.push(`${h} km: ${d}°`);
      worst = Math.max(worst, d);
    }
    expect(bad).toEqual([]);
    expect(worst).toBeLessThanOrEqual(1e-9);
  });
  it('its answer keeps the Sun\'s rate against the equinox of date and lies in [90°, 180°]', () => {
    for (const h of [200, 705, 2000, 5000]) {
      const a = R0 + h * 1e3, i = sunSyncByDrift(a)!;
      expect(i).toBeGreaterThanOrEqual(Math.PI / 2);
      expect(i).toBeLessThanOrEqual(Math.PI);
      expect(sunSyncByDrift(a)).toBe(sunSyncByDrift(a, 0));
      expect(Math.abs(driftRates(a, 0, i).node + PRECESSION_RATE - SUN_RATE) / SUN_RATE).toBeLessThanOrEqual(1e-9);
    }
  });
  it('a root near 180° is found: [90°, 180°] is searched to its end (this file\'s own check)', () => {
    // the a whose sun-synchronous inclination is 179.5°, by halving between 5,000 and 6,100 km
    const f = (a: number) => driftRates(a, 0, 179.5 * DEG).node + PRECESSION_RATE - SUN_RATE;
    let lo = R0 + 5000e3, hi = R0 + 6100e3;
    expect(f(lo) > 0 && f(hi) < 0).toBe(true);
    for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    const i = sunSyncByDrift((lo + hi) / 2);
    expect(i).not.toBeNull();
    expect(Math.abs(i! / DEG - 179.5)).toBeLessThanOrEqual(1e-9);
  });
  it('with an eccentricity it solves the same sum at that e', () => {
    const a = R0 + 800e3, e = 0.01, i = sunSyncByDrift(a, e)!;
    expect(Math.abs(driftRates(a, e, i).node + PRECESSION_RATE - SUN_RATE) / SUN_RATE).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(i - sunSyncByDrift(a, 0)!)).toBeGreaterThan(1e-7);
  });
});

describe('R7: continuity of each rate over the n of its own a, 1e-11 (1 µm either side of the radii)', () => {
  const ECC = [0, 0.01, 0.3, 0.7], INC = [0, 30, 63, 98, 180];
  const R = EGM2008_20.radius;
  const over = (a: number, e: number, i: number) => {
    const d = driftRates(a, e, i), n = Math.sqrt(EGM2008_20.gm / a ** 3);
    return KEYS.map((k) => d[k] / n);
  };
  const jump = (p: number[], q: number[]) => Math.max(...p.map((x, k) => Math.abs(x - q[k])));
  for (const [name, at] of [['a(1 − e) = R', (e: number) => R / (1 - e)], ['a(1 − e²) = R', (e: number) => R / (1 - e * e)]] as const) {
    it(`1 µm to either side of ${name}`, () => {
      let worst = 0;
      for (const e of ECC) for (const ideg of INC) {
        const a = at(e), i = ideg === 180 ? Math.PI : ideg * DEG;
        const lo = over(a - 1e-6, e, i), hi = over(a + 1e-6, e, i);
        expect([...lo, ...hi].every(Number.isFinite)).toBe(true);
        worst = Math.max(worst, jump(lo, hi));
      }
      expect(worst).toBeLessThanOrEqual(1e-11);
    });
  }
  it('x stops at 1/(1 + e): where a(1 − e) is below R, rate/n less J2\'s first order does not change with a (this file\'s own check)', () => {
    const J2 = -EGM2008_20.c[3] * Math.sqrt(5);
    const rest = (a: number, e: number, i: number) => {
      const eta2 = 1 - e * e, eta = Math.sqrt(eta2), th = Math.cos(i), k = 0.75 * J2 * (R / (a * eta2)) ** 2;
      const first = [-2 * k * th, k * (5 * th * th - 1), 1 + k * eta * (3 * th * th - 1)];
      return over(a, e, i).map((x, j) => x - first[j]);
    };
    let worst = 0;
    for (const e of [0, 0.01, 0.3, 0.7]) for (const ideg of INC) {
      const i = ideg === 180 ? Math.PI : ideg * DEG, top = R / (1 - e);
      const ref = rest(top * (1 - 1e-6), e, i);
      for (const f of [0.99, 0.9, 0.7]) worst = Math.max(worst, jump(rest(top * f, e, i), ref));
    }
    expect(worst).toBeLessThanOrEqual(1e-13);
  });
  it('at e 0 and 1e-9, and at i 0 and 1e-9, π − 1e-9 and π', () => {
    let worst = 0;
    for (const a of [R0 + 200e3, R0 + 800e3, 2.6e7, 4.2164e7]) {
      for (const ideg of INC) {
        const i = ideg === 180 ? Math.PI : ideg * DEG;
        worst = Math.max(worst, jump(over(a, 0, i), over(a, 1e-9, i)));
      }
      for (const e of ECC) {
        worst = Math.max(worst, jump(over(a, e, 0), over(a, e, 1e-9)));
        worst = Math.max(worst, jump(over(a, e, Math.PI - 1e-9), over(a, e, Math.PI)));
      }
    }
    expect(worst).toBeLessThanOrEqual(1e-11);
  });
});

describe('R8: refusals of drift.ts, and nothing throws', () => {
  it('no sun-synchronous orbit at 6,100 km', () => {
    expect(sunSyncByDrift(R0 + 6100e3)).toBeNull();
    expect(sunSyncByDrift(R0 + 6100e3, 0)).toBeNull();
  });
  it('driftRates gives NaN in all three for e 1, −0.1 and NaN, a NaN or negative, i outside [0, π] or NaN', () => {
    const a = R0 + 700e3;
    for (const e of [1, -0.1, NaN, 1.5, Infinity]) expect(isNaNs(driftRates(a, e, 1))).toBe(true);
    for (const x of [NaN, -7e6]) expect(isNaNs(driftRates(x, 0.001, 1))).toBe(true);
    for (const i of [-1e-9, Math.PI + 1e-9, NaN, -1, 4]) expect(isNaNs(driftRates(a, 0.001, i))).toBe(true);
    // the edges of the domain are inside it
    for (const d of [driftRates(a, 0, 0), driftRates(a, 0, Math.PI), driftRates(a, 1 - 1e-12, 1)]) {
      expect(KEYS.every((k) => Number.isFinite(d[k]))).toBe(true);
    }
  });
  it('sunSyncByDrift is null for e 1, −0.1 and NaN, and for a NaN or negative', () => {
    const a = R0 + 700e3;
    for (const e of [1, -0.1, NaN]) expect(sunSyncByDrift(a, e)).toBeNull();
    for (const x of [NaN, -7e6]) expect(sunSyncByDrift(x)).toBeNull();
  });
  it('nothing throws on any of the inputs above', () => {
    const odd = [NaN, -7e6, 0, -0.1, 1, 1.5, Infinity, -Infinity, R0 + 700e3, 4.2e7];
    expect(() => {
      for (const a of odd) for (const e of odd.concat([0, 0.5])) {
        sunSyncByDrift(a, e);
        for (const i of [NaN, -1, 0, 1, Math.PI, 4]) driftRates(a, e, i);
      }
    }).not.toThrow();
  });
});

/**
 * OE-8 Task 3 (docs/development/plan/S20-3B-OE8.md, section 8), the heavy share of reference (a): D1 at the full model
 * on every data set, and D2's 200 draws with J2. About 25 minutes; `npm run test:heavy` or the Sunday schedule of
 * heavy.yml. The unit share is tests/astro-tools-determine.test.ts; the cases are
 * tests/fixtures/astro/tools/determine/cases.ts.
 */
import { describe, expect, it } from 'vitest';
import { determine, type Determined } from '../../src/astro/tools/determine';
import {
  D1_SETS, D2_SETS, FIELD, FULL, J2, SITES, distances, errorOf, gaussian, mahalanobis, makeSet, noisy, type Made,
} from '../fixtures/astro/tools/determine/cases';

const SLOW = 3_000_000;
const DRAWS = 200;

describe('D1 at the full model: (a) with no noise, the state against the truth within 1e-4 m and 1e-7 m/s, 1e-5 of each formal sigma', () => {
  for (const s of D1_SETS) {
    it(`the full model: ${s.name}`, () => {
      const m = makeSet(s, FULL);
      const d = determine(m.epoch, m.guess, SITES, m.observations, { flight: FULL, field: FIELD });
      const e = errorOf(d.fit.x, m.truth), [dr, dv] = distances(e);
      const label = `${s.name}: ${d.fit.why} in ${d.fit.steps} steps, ${dr.toExponential(2)} m, ${dv.toExponential(2)} m/s`;
      expect(['converged', 'floor'], label).toContain(d.fit.why);
      expect(dr, label).toBeLessThanOrEqual(1e-4);
      expect(dv, label).toBeLessThanOrEqual(1e-7);
      const worst = Math.max(...e.map((x, i) => Math.abs(x) / d.fit.sigmas[i]));
      expect(worst, `${label}: ${worst.toExponential(2)} of a formal sigma`).toBeLessThanOrEqual(1e-5);
      expect(d.flights, label).toBe(25 * d.fit.partials + (d.fit.evaluations - d.fit.partials));
    }, SLOW);
  }
});

describe('D2: (a), J2, 200 draws of noise: the mean of e^T P^-1 e / 6 in 0.85 to 1.15, the mean RMS of the residuals over sigma within 0.1 of sqrt(1 - 6 / m)', () => {
  D2_SETS.forEach((s, n) => {
    it(`J2, 200 draws: ${s.name}`, () => {
      const m: Made = makeSet(s, J2);
      const count = m.observations.reduce((k, o) => k + o.value.length, 0);
      const draw = gaussian(20261300 + n);
      let q = 0, rms = 0;
      const ends: Record<string, number> = {};
      for (let k = 0; k < DRAWS; k++) {
        const obs = noisy(m.observations, draw);
        const d: Determined = determine(m.epoch, m.guess, SITES, obs, { flight: J2, field: FIELD });
        // every draw counts, whatever its end (the row asks only for the means); the ends are named in the messages
        ends[d.fit.why] = (ends[d.fit.why] ?? 0) + 1;
        q += mahalanobis(errorOf(d.fit.x, m.truth), d.covariance) / 6;
        let sum = 0;
        obs.forEach((o, i) => o.value.forEach((_, j) => { sum += (d.residuals[i][j] / o.sigma[j]) ** 2; }));
        rms += Math.sqrt(sum / count);
      }
      q /= DRAWS; rms /= DRAWS;
      const expected = Math.sqrt(1 - 6 / count);
      const how = Object.entries(ends).map(([w, k]) => `${k} ${w}`).join(', ');
      expect(q, `${s.name}: the mean of e^T P^-1 e / 6 (${how})`).toBeGreaterThanOrEqual(0.85);
      expect(q, `${s.name}: the mean of e^T P^-1 e / 6 (${how})`).toBeLessThanOrEqual(1.15);
      expect(Math.abs(rms - expected), `${s.name}: the mean RMS ${rms.toFixed(4)} against ${expected.toFixed(4)} (${count} residuals; ${how})`).toBeLessThanOrEqual(0.1);
    }, SLOW);
  });
});

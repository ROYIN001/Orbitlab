/**
 * OE-8 Task 3 (docs/development/plan/S20-3B-OE8.md, section 8), the heavy share of reference (b): D3 and D4 on every
 * data set and every draw of tests/fixtures/astro/tools/determine/orekit-determine.json (126 fits at PF-16's level D).
 * `npm run test:heavy` or the Sunday schedule of heavy.yml. The unit share is tests/astro-tools-determine.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { determine } from '../../src/astro/tools/determine';
import { LEVEL_D, OREKIT, OREKIT_SETS, OREKIT_SITES, distances, errorOf, orekitCase } from '../fixtures/astro/tools/determine/cases';

const SLOW = 3_000_000;

describe('the fixture', () => {
  it('orekit-determine.json: six data sets, 20 draws, 126 estimates', () => {
    expect(OREKIT_SETS).toEqual(['angles', 'range', 'range rate', 'all three', 'two-way', 'positions']);
    expect(OREKIT.meta.noise.draws).toBe(20);
    expect(OREKIT.draws.length).toBe(20);
    for (const d of OREKIT.draws) expect(d.length).toBe(OREKIT.measurements.length);
    expect(OREKIT.estimates.length).toBe(126);
    for (const name of OREKIT_SETS) for (let k = 0; k <= 20; k++) expect(OREKIT.estimates.filter((e) => e.set === name && e.draw === k).length, `${name}, ${k}`).toBe(1);
  });
});

describe('D3: (b) with no noise, the state against the reference\'s truth within 1 m and 1e-3 m/s', () => {
  for (const name of OREKIT_SETS) {
    it(`D3: ${name}`, () => {
      const c = orekitCase(name, 0);
      const d = determine(c.epoch, c.guess, OREKIT_SITES, c.observations, { flight: LEVEL_D, field: OREKIT.field });
      const [dr, dv] = distances(errorOf(d.fit.x, c.truth));
      const label = `${name}: ${d.fit.why} in ${d.fit.steps} steps, ${dr.toExponential(2)} m, ${dv.toExponential(2)} m/s`;
      expect(['converged', 'floor'], label).toContain(d.fit.why);
      expect(dr, label).toBeLessThanOrEqual(1);
      expect(dv, label).toBeLessThanOrEqual(1e-3);
    }, SLOW);
  }
});

describe('D4: (b), each draw and data set: the state within 0.1 of the reference estimator\'s formal sigmas of its state, the formal sigmas within 1e-2 of its', () => {
  for (const name of OREKIT_SETS) {
    it(`D4: ${name}, the 20 draws and no noise`, () => {
      for (let k = 0; k <= 20; k++) {
        const c = orekitCase(name, k);
        const d = determine(c.epoch, c.guess, OREKIT_SITES, c.observations, { flight: LEVEL_D, field: OREKIT.field });
        const off = Math.max(...d.fit.x.map((x, i) => Math.abs(x - c.estimate.state[i]) / c.estimate.sigmas[i]));
        const sig = Math.max(...d.fit.sigmas.map((s, i) => Math.abs(s / c.estimate.sigmas[i] - 1)));
        const label = `${name}, draw ${k}: ${d.fit.why}, ${off.toExponential(2)} sigma, sigmas ${sig.toExponential(2)} of themselves`;
        expect(['converged', 'floor'], label).toContain(d.fit.why);
        expect(off, label).toBeLessThanOrEqual(0.1);
        expect(sig, label).toBeLessThanOrEqual(1e-2);
      }
    }, SLOW);
  }
});

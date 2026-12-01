/**
 * W-O's propagator, its Cowell core (`propagateCowellWithCost` of src/astro/propagate/core.ts): the step control's
 * reject branch (`err > 1`: the step is shortened and tried again) gives the right answer.
 *
 * The old bitwise test of the long-term propagator (tests/eo-phy-6/propagator.test.ts) had a case meant to force
 * rejected steps, `leo400-tol1e-12-1d`; on the new core it rejects none (0 of 860 steps), so no test reached the
 * branch. The case here does, and asserts that it does, so it keeps testing what it is for:
 *
 * - a transfer orbit, perigee 200 km, apogee 35,786 km above 6,378,137 m (e ≈ 0.73, period ≈ 10.5 h), the central
 *   term only (field degree 0, no Sun, Moon, radiation or drag), three orbits. The steps grow towards apogee and
 *   are too long for the next perigee pass, so trials fail there: measured, 9 of 256 trials at a tolerance of
 *   1e-12, 70 of 263 at 1e-11 (at the default 1e-13 only 1 of 329, too few to rely on);
 * - the reference is the base's `keplerUniversal` with the field's GM (`EGM2008_20.gm`, the GM the core takes for
 *   degree 0), so the two solve the same problem. Its own error is rounding: measured, one call agrees with eight
 *   chained calls over the same time to 6e-6 m at every sample, under 1e-3 of the bounds below, and is neglected;
 * - the position is compared 40 times an orbit, at every perigee and apogee among them.
 *
 * The bound. An accepted step has err ≤ 1, err the scaled error of the step with the position's scale tol·|r|; the
 * position error a step leaves is taken as at most tol·|r| ≤ tol·r_apogee, and the errors of the accepted steps as
 * adding with no cancellation: bound = steps × tol × r_apogee. No growth of an early error is allowed for: over three
 * orbits there is none to see (at 1e-12 the error at the three perigees is 2.3, 2.1 and 0.8 mm), while from five
 * orbits on the along-track drift of the period's error does take over and the sum is exceeded, which is why the run
 * is three orbits long. Measured (worst over the samples, at a perigee): 1e-12, 247 steps, bound 1.04e-2 m, worst
 * 2.35e-3 m (0.23 of the bound); 1e-11, 193 steps, bound 8.14e-2 m, worst 1.97e-2 m (0.24 of the bound).
 *
 * Metres, metres per second, seconds; dates in two parts (UTC).
 */
import { describe, expect, it } from 'vitest';
import { propagateCowellWithCost, type CowellOptions } from '../src/astro/propagate/core';
import { keplerUniversal } from '../src/astro/base/kepler';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import type { State } from '../src/astro/base/frames';
import { jd2 } from '../src/astro/base/time';

const GM = EGM2008_20.gm, DATUM = 6378137;
const RP = DATUM + 200e3, RA = DATUM + 35786e3, A = (RP + RA) / 2;
const PERIOD = 2 * Math.PI * Math.sqrt(A ** 3 / GM);
const ORBITS = 3, PER_ORBIT = 40;

/** At perigee on the x axis, the plane inclined 0.5 rad about it. */
const VP = Math.sqrt(GM * (2 / RP - 1 / A));
const S0: State = { r: { x: RP, y: 0, z: 0 }, v: { x: 0, y: VP * Math.cos(0.5), z: VP * Math.sin(0.5) } };
const TIMES = Array.from({ length: ORBITS * PER_ORBIT + 1 }, (_, k) => (k * PERIOD) / PER_ORBIT);

function run(tolerance: number) {
  const o: CowellOptions = {
    forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1000, srpArea: 10, cr: 1.3, dragArea: 10, cd: 2.2 },
    eop: () => ({ dut1: 0, xp: 0, yp: 0 }),
    times: TIMES,
    tolerance,
  };
  const r = propagateCowellWithCost(S0.r, S0.v, jd2(2461041.5), o);
  expect(r.states, 'one state for each time').toHaveLength(TIMES.length);
  let worst = 0, at = 0;
  TIMES.forEach((t, k) => {
    const want = keplerUniversal(S0, t, GM).r, got = r.states[k].r;
    const d = Math.hypot(got.x - want.x, got.y - want.y, got.z - want.z);
    if (d > worst) { worst = d; at = t / PERIOD; }
  });
  const bound = r.steps * tolerance * RA;
  console.log(`transfer orbit, tol ${tolerance.toExponential(0)}: ${r.steps} steps, ${r.cost.rejected} of ${r.cost.attempted} trials rejected; worst ${worst.toExponential(3)} m at ${at.toFixed(3)} orbits, bound ${bound.toExponential(3)} m (ratio ${(worst / bound).toFixed(2)})`);
  return { rejected: r.cost.rejected, worst, bound };
}

describe('W-O propagator, rejected steps', () => {
  it('cowell: a run with rejected steps is Kepler (tol 1e-12)', () => {
    const { rejected, worst, bound } = run(1e-12);
    // measured: 9 of 256 trials rejected
    expect(rejected, 'the case rejects steps').toBeGreaterThan(0);
    // measured: 2.35e-3 m against 1.04e-2 m
    expect(worst).toBeLessThanOrEqual(bound);
  });

  it('cowell: a run with rejected steps is Kepler (tol 1e-11)', () => {
    const { rejected, worst, bound } = run(1e-11);
    // measured: 70 of 263 trials rejected
    expect(rejected, 'the case rejects steps').toBeGreaterThan(0);
    // measured: 1.97e-2 m against 8.14e-2 m
    expect(worst).toBeLessThanOrEqual(bound);
  });
});

/**
 * W-O's propagator, its Cowell core (`propagateCowellWithCost` of src/astro/propagate/core.ts): the step control's
 * reject branch (`err > 1`: the trial is not taken, and is tried again with a shorter step) is reached, works as a
 * reject branch, and gives the right answer.
 *
 * The old bitwise test of the long-term propagator (tests/eo-phy-6/propagator.test.ts) had a case meant to force
 * rejected steps, `leo400-tol1e-12-1d`; on the new core it rejects none (0 of 860 trials, 798 accepted steps), so no
 * test reached the branch. The case here does, and asserts that it does, so it keeps testing what it is for:
 *
 * - a transfer orbit, perigee 200 km, apogee 35,786 km above 6,378,137 m (e ≈ 0.730, period ≈ 10.52 h), the
 *   central term only (field degree 0, no Sun, Moon, radiation or drag, no stop), three orbits: three passes of the
 *   apogee, where the step grows long, and of the descent to perigee, where it must shrink again. Measured: 9 of 256
 *   trials rejected at a tolerance of 1e-12 (three each orbit, after apogee and at about 0.96 of the orbit), 70 of
 *   263 at 1e-11 (along the whole descent); at the default 1e-13 only 1 of 329, too few to rely on.
 *
 * What the cases assert, and why each part:
 *
 * - **rejections happen**: `cost.rejected > 0`.
 * - **a rejected trial is not taken**: `cost.attempted === steps + cost.rejected`. In this case every trial is either
 *   taken or rejected (no shadow or re-entry edge, so no trial is set aside to cut to one). This is what tells a
 *   working reject branch from one that counts a failed trial and takes it anyway: the trials fail by little (the
 *   scaled error measured 1.0 to 1.8), and the order-8 solution of such a trial is still far better than its
 *   estimate, so taking it costs no accuracy the comparison below can see. With the core changed that way the
 *   accuracy checks still pass (1e-12: 2.33e-3 m, 1e-11: 3.94e-2 m) but this one fails (1e-12: 246 trials, 246
 *   steps, 15 counted rejected).
 * - **a rejected trial is retried shorter**: not asserted directly (the core does not expose its step sizes); a
 *   retry at the same step repeats the same trial for ever, so the run does not return. A hang inside one synchronous
 *   call is not stopped by the runner's timeout; to see it, run the file alone under a time limit:
 *   `timeout 120 npx vitest run tests/astro-propagate-rejection.test.ts`.
 * - **the answer is right**: the position against the base's `keplerUniversal` with the field's GM
 *   (`EGM2008_20.gm`, the GM the core takes for degree 0), so the two solve the same problem, 40 times an orbit, at
 *   every perigee and apogee among them. The reference's own error is rounding: one call agrees with eight chained
 *   calls over the same time to 6e-6 m at every sample, under 1e-3 of the bounds below, and is neglected.
 *
 * The bound is an engineering bound, checked by measurement, not a proven one. The step control takes a step when
 * err ≤ 1, err being Hairer's combination of the order-5 and order-3 error estimates scaled by tol·|r| for the
 * position components and tol·|v| for the velocity ones (dop853.ts, `dop853ErrorNorm`), a root mean square over the
 * six components. Read as a size, err ≤ 1 lets the position's estimated local error reach √6·tol·|r| ≤
 * √6·tol·r_apogee in one step. Adding that over the accepted steps, with no cancellation: bound = √6 × steps × tol ×
 * r_apogee. It is an estimate of the local error, not a bound on it, and the sum has no term for the growth of an
 * early error along the track. Over three orbits that growth does not show (at 1e-12 the error at the three perigees
 * is 2.3, 2.1 and 0.8 mm); over longer runs it does, and this bound does not hold there (measured at ten orbits:
 * 1e-12, 9.4e-2 m against 8.5e-2 m; 1e-11, 1.05 m against 0.66 m). It is a bound for a run of a few orbits, which
 * this one is because three perigee passes give repeated rejections at little cost (about 30 ms).
 * Measured (worst over the samples, at the first perigee): 1e-12, 247 steps, bound 2.55e-2 m, worst 2.35e-3 m (0.09
 * of the bound); 1e-11, 193 steps, bound 1.99e-1 m, worst 1.97e-2 m (0.10 of the bound).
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
  const bound = Math.sqrt(6) * r.steps * tolerance * RA;
  const { attempted, rejected } = r.cost;
  console.log(`transfer orbit, tol ${tolerance.toExponential(0)}: ${attempted} trials, ${r.steps} steps, ${rejected} rejected; worst ${worst.toExponential(3)} m at ${at.toFixed(3)} orbits, bound ${bound.toExponential(3)} m (ratio ${(worst / bound).toFixed(2)})`);
  return { steps: r.steps, attempted, rejected, worst, bound };
}

describe('W-O propagator, rejected steps', () => {
  it('cowell: a run with rejected steps is Kepler (tol 1e-12)', () => {
    const { steps, attempted, rejected, worst, bound } = run(1e-12);
    // measured: 9 of 256 trials rejected, 247 steps
    expect(rejected, 'the case rejects steps').toBeGreaterThan(0);
    expect(attempted, 'a rejected trial is not taken').toBe(steps + rejected);
    // measured: 2.35e-3 m against 2.55e-2 m
    expect(worst).toBeLessThanOrEqual(bound);
  });

  it('cowell: a run with rejected steps is Kepler (tol 1e-11)', () => {
    const { steps, attempted, rejected, worst, bound } = run(1e-11);
    // measured: 70 of 263 trials rejected, 193 steps
    expect(rejected, 'the case rejects steps').toBeGreaterThan(0);
    expect(attempted, 'a rejected trial is not taken').toBe(steps + rejected);
    // measured: 1.97e-2 m against 1.99e-1 m
    expect(worst).toBeLessThanOrEqual(bound);
  });
});

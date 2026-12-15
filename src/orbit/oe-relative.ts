/** OE-6 comparison, evaluated in the shared Orbit worker. */
import { absoluteState, cwMatrix, relativeKepler, yaMatrix, type Rel6 } from '../astro/tools/relative';
import { DEG, MU_EARTH } from '../physics/constants';
import { elementsFromState, stateFromElements } from '../physics/orbital';
import { reference, six, STEPS, validInput, type RelativeRequest, type RelativeResult, type Sample } from './oe-relative-data';

export type { RelativeRequest, RelativeResult } from './oe-relative-data';

// E-2 supplies row-major transition matrices. Apply each to the original
// rotating-frame state, even many turns after the previous sample.
function apply(matrix: number[], start: Rel6): Rel6 {
  const row = (i: number) => start.reduce((sum, x, j) => sum + x * matrix[i + j], 0);
  return [row(0), row(6), row(12), row(18), row(24), row(30)];
}

export function compareRelative(p: RelativeRequest): RelativeResult {
  if (!validInput(p)) return { status: 'invalid' };
  const { initial, e } = p;
  const { a, n, period } = reference(p);
  // A common rotation changes none of the R/S/W results. Fix the orbit
  // plane to XY and the perigee direction to +X.
  const target = stateFromElements(a, e, 0, 0, 0, p.anomaly * DEG);
  const chaser = absoluteState(target, initial);
  const orbit = elementsFromState(chaser.r, chaser.v);
  if (!(orbit.e < 1) || !Number.isFinite(orbit.periapsisAlt)) return { status: 'failed' };
  if (orbit.periapsisAlt < 120000) return { status: 'low' };

  const rows: Sample[] = [{ t: 0, exact: initial, cw: initial, ya: initial }];
  for (let i = 1; i <= STEPS * p.turns; i++) {
    const t = i / STEPS * period;
    const exact = relativeKepler(target, initial, t, MU_EARTH);
    // At e > 0 CW describes a different, circular target of equal period.
    const cw = apply(cwMatrix(n, t), initial);
    const ya = e ? apply(yaMatrix(target, t, MU_EARTH), initial) : cw;
    if (!six(exact) || !six(cw) || !six(ya)) return { status: 'failed' };
    rows.push({ t, exact, cw, ya });
  }
  return { status: 'ok', perigee: p.perigee, e, anomaly: p.anomaly, period, rows };
}

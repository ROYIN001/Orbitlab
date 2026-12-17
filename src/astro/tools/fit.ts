/**
 * The weighted batch fit, as arithmetic (OE-8 Task 1, E-6; docs/development/plan/S20-3B-OE8.md, section 6): the
 * search for the parameters that make a sum of squared, weighted residuals least, with the formal covariance of the
 * answer and a plain word for why the search ended. The caller gives the model, a function that returns the weighted
 * residuals at a point and, when asked, their partial derivatives. Nothing here knows about an orbit, a propagator, a
 * measurement, a page or a unit.
 *
 * - A point is an x with the model's residuals r (m numbers) and partials A (m rows, n columns) there. d[j] is the
 *   length of column j of A, the root of the plain sum of its squares in doubles, so a column whose squares all
 *   underflow is a zero column; d[j] is 1 where the column is zero. B is A with each column over its d[j]; s[j], u[j],
 *   v[j] are the singular values and vectors of B, and g[j] = u[j] . r.
 * - The step with damping L >= 0 is step[i] = (sum over j of v[j][i] s[j] g[j] / (s[j]^2 + L)) / d[i]. At L = 0 it is
 *   the Gauss-Newton step. It is added to x: the partials are of the computed values, and the residuals are observed
 *   less computed.
 * - The covariance is C[i][k] = (sum over j of v[j][i] v[j][k] / s[j]^2) / (d[i] d[k]), the inverse of A^T A; the
 *   sigmas are the roots of its diagonal; the condition is the largest s over the smallest, which is the condition of
 *   the fit's correlation matrix to its root; the size is the largest |Gauss-Newton step i| / sigma i; the cost is
 *   the sum of r^2.
 * - An s[j] at or under m x 2^-52 times the largest is rounding and is 0 in every formula. Where a column of A is
 *   zero or an s[j] is 0, the covariance and the sigmas are NaN in every number and the condition and the size are
 *   Infinity; the step is still formed from the terms that are left, and the step of a parameter whose column is zero
 *   is 0 exactly. Where neither is so and a number of the covariance is still not finite in doubles (a column of
 *   length 1e-160), the covariance and the sigmas are NaN and the size is Infinity, and the condition stays.
 * - A^T A is never formed, because a covariance from it loses the square of the condition. B is brought to a triangle
 *   by Householder reflections, the residuals with it, and the triangle's singular values and vectors come from
 *   one-sided Jacobi rotations of its columns.
 * - The search. The damping is 0 or a whole power of ten from 1e-9 to 1e12, kept as its exponent; it starts at 0. The
 *   start is a point. A step is begun while fewer than `steps` have been: the size of the point is formed, `onStep` is
 *   called, and then one of three things happens.
 *   (1) Size at or under `tolerance`: the model is asked at x + the Gauss-Newton step, without partials. Its answer
 *   is the result's x, residuals and cost when its cost is not above the point's. The search ends 'converged' either
 *   way.
 *   (2) Size at or under 1e-3: when the step before was also of this kind and the size is not under the size then,
 *   the search ends 'floor'. Otherwise the model is asked at x + the Gauss-Newton step with partials: no answer ends
 *   the search 'floor', and an answer is the next point whatever its cost, with the damping back at 0. A cost in
 *   doubles cannot confirm a step this small, so it is taken on its own word until such steps stop shrinking.
 *   (3) Otherwise: the model is asked at x + the damped step, without partials. A cost under the point's makes that
 *   the next point: the model is asked there again with partials (no answer ends the search 'model'), and a damping
 *   that is not 0 falls by a ten, to 0 from 1e-9. No answer, or a cost not under the point's, leaves the point and
 *   raises the damping, from 0 to 1e-3 and otherwise by a ten; past 1e12 the search ends 'stalled'.
 *   A step that has not ended the search when the count has reached `steps` ends it 'steps'.
 * - A usable answer has as many residuals as the start's answer had, every one finite and the sum of their squares
 *   finite, and, where partials were asked, that count times n finite partials with the sum of the squares of each
 *   column finite. An answer that is not usable is no answer. Partials that were not asked are not read. A trial
 *   point holding a number that is not finite is not put to the model: it is no answer, and no call is counted.
 * - Refused, before the model is asked, 'input': `start` empty or holding a non-finite number, `tolerance` given and
 *   not a finite number above 0, `steps` given and not a whole number of 1 or more (an option that is undefined is not
 *   given). Refused at the start, 'model': no answer there. Refused at the start, 'few': fewer residuals than
 *   parameters, looked for after 'model'. A refusal has `x` a copy of `start`, `covariance` and `sigmas` NaN,
 *   `residuals` empty, `cost`, `condition` and `size` NaN, `steps` 0, and `evaluations` and `partials` 0 for 'input'
 *   and 1 otherwise.
 * - Every other end holds the last point: its x, residuals and cost (or the answer of the last small step, in
 *   'converged'), its covariance, sigmas and condition, and the last size formed.
 * - The weights are the model's. There is no sigma here, the covariance is not scaled by the cost, no observation is
 *   set aside and there is no prior: a caller that has one adds it as residuals.
 * - Nothing throws and nothing is kept between calls. A model that throws is the caller's and is not caught. `start`
 *   and what the model returns are not changed, and each call returns fresh arrays.
 */

/** What a model gives at one point. */
export interface FitPoint {
  /** (observed - computed) / sigma, one number an observation, always in the same order and of the same count. */
  residuals: number[];
  /** Only when asked: d(computed) / d(x[j]) / sigma, row-major, residuals.length rows of x.length numbers. */
  partials?: number[];
}
/** `partials` says whether the partial derivatives are wanted at this point. null: the model has nothing to give there. */
export type FitModel = (x: number[], partials: boolean) => FitPoint | null;

export interface FitOptions {
  /** The search ends 'converged' when the Gauss-Newton step is at or under this many formal sigmas in every parameter. Default 1e-6. */
  tolerance?: number;
  /** The most steps begun. Default 30. */
  steps?: number;
  /** Called once a step, when it is begun and before the model is asked; returning false (=== false) ends the search 'stopped'. */
  onStep?: (at: { step: number; size: number; cost: number; condition: number; damping: number }) => boolean | void;
}
export type FitEnd = 'converged' | 'floor' | 'stalled' | 'steps' | 'stopped' | 'model' | 'few' | 'input';

export interface Fit {
  why: FitEnd;
  /** The parameters at the end. */
  x: number[];
  /** Row-major, x.length squared: the inverse of (partials^T partials) at the last point (the header says which that is at each end). */
  covariance: number[];
  /** The roots of the covariance's diagonal. */
  sigmas: number[];
  /** The model's residuals at `x`, and the sum of their squares. */
  residuals: number[];
  cost: number;
  /** The largest singular value of the partials with columns of unit length over the smallest, at the same point as the covariance. */
  condition: number;
  /** The size of the last step examined: the last one formed, which after a success at the last step is the old point's. */
  size: number;
  /** Steps begun, calls of the model, and calls that asked for partials. */
  steps: number;
  evaluations: number;
  partials: number;
}

const TOLERANCE = 1e-6;
const STEPS = 30;
/** A Gauss-Newton step at or under this many sigmas is taken on its own word. */
const SMALL = 1e-3;
/** The dampings that are not 0: TENS[k + 9] is ten to the k, k from -9 to 12. A first failure sets k to -3. */
const TENS = [1e-9, 1e-8, 1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12];
const LEAST = -9, MOST = 12, FIRST = -3;
/** A singular value at or under the count of residuals times this, times the largest, is rounding. */
const ROUNDING = 2 ** -52;
/**
 * The most times the rotations go over every pair of columns. A triangle that needed more would be left with columns
 * not at right angles, and the covariance would be quietly wrong: the review's hardest matrices (n to 200, equal and
 * nearly parallel columns, conditions to 1e14) took 26 sweeps at the most.
 */
const SWEEPS = 60;

/** A usable answer of the model. `squares` is the sum of the squares of each column of the partials, where asked. */
interface Answer {
  residuals: number[];
  cost: number;
  /** The model's own array, not a copy: it is read once more, in `pointOf`, before the model is called again. */
  partials: readonly number[] | null;
  squares: number[];
}

/** A point of the search: where it is, the model's residuals there, and the quantities of its partials. */
interface Point {
  x: number[];
  residuals: number[];
  cost: number;
  /** d: the length of each column of the partials, 1 where the column is zero. */
  lengths: number[];
  /** Whether each column of the partials is zero. */
  zero: boolean[];
  /** s, with 0 for one that is rounding. */
  values: number[];
  /** v: n rows of n numbers, v[j][i] at i * n + j. */
  vectors: number[];
  /** g, with 0 where s is 0. */
  projections: number[];
  covariance: number[];
  sigmas: number[];
  condition: number;
}

const nans = (count: number): number[] => new Array<number>(count).fill(NaN);

function refused(why: FitEnd, start: readonly number[], asked: number): Fit {
  const n = start.length;
  return {
    why, x: start.slice(), covariance: nans(n * n), sigmas: nans(n), residuals: [],
    cost: NaN, condition: NaN, size: NaN, steps: 0, evaluations: asked, partials: asked,
  };
}

/**
 * What the model gave, when it is usable, and null when it is not. `count` is how many residuals there must be, or
 * null at the start, where any count is taken. The partials are read only where they were `asked`. The residuals are
 * copied and the partials are not.
 */
function answerOf(given: FitPoint | null, count: number | null, n: number, asked: boolean): Answer | null {
  if (!given || !Array.isArray(given.residuals)) return null;
  const m = given.residuals.length;
  if (count !== null && m !== count) return null;
  const residuals = new Array<number>(m);
  let cost = 0;
  for (let i = 0; i < m; i++) {
    const r = given.residuals[i];
    if (!Number.isFinite(r)) return null;
    residuals[i] = r;
    cost += r * r;
  }
  if (!Number.isFinite(cost)) return null;
  if (!asked) return { residuals, cost, partials: null, squares: [] };

  const a = given.partials;
  if (!Array.isArray(a) || a.length !== m * n) return null;
  const squares = new Array<number>(n).fill(0);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      const v = a[i * n + j];
      if (!Number.isFinite(v)) return null;
      squares[j] += v * v;
    }
  }
  return squares.every(Number.isFinite) ? { residuals, cost, partials: a, squares } : null;
}

/**
 * B = Q R, with Q^T r beside it: the partials `a` with each column over its length are brought to the triangle R (n
 * rows of n, row-major, zeros under the diagonal) by Householder reflections, and the same reflections are applied to
 * the residuals `r`, of which the first n numbers are returned as `turned`. A reflection takes the part of a column
 * from the diagonal down to one number on the diagonal; the length of that part is formed over its largest number, so
 * that a part far under the columns' unit length is still reflected exactly.
 */
function reduced(a: readonly number[], lengths: readonly number[], r: readonly number[], m: number, n: number): { triangle: number[]; turned: number[] } {
  // m rows of n + 1 numbers: B, and the residuals as one more column
  const width = n + 1, work = new Array<number>(m * width);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) work[i * width + j] = a[i * n + j] / lengths[j];
    work[i * width + n] = r[i];
  }
  for (let k = 0; k < n; k++) {
    let largest = 0;
    for (let i = k; i < m; i++) largest = Math.max(largest, Math.abs(work[i * width + k]));
    if (largest === 0) continue;
    let square = 0;
    for (let i = k; i < m; i++) square += (work[i * width + k] / largest) ** 2;
    // the reflection is I - factor w w^T, with w the part of the column less its image, over its first number
    const head = work[k * width + k], norm = largest * Math.sqrt(square);
    const diagonal = head > 0 ? -norm : norm, first = head - diagonal, factor = -first / diagonal;
    for (let i = k + 1; i < m; i++) work[i * width + k] /= first;
    for (let j = k + 1; j <= n; j++) {
      let dot = work[k * width + j];
      for (let i = k + 1; i < m; i++) dot += work[i * width + k] * work[i * width + j];
      dot *= factor;
      work[k * width + j] -= dot;
      for (let i = k + 1; i < m; i++) work[i * width + j] -= dot * work[i * width + k];
    }
    work[k * width + k] = diagonal;
  }
  const triangle = new Array<number>(n * n).fill(0), turned = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) triangle[i * n + j] = work[i * width + j];
    turned[i] = work[i * width + n];
  }
  return { triangle, turned };
}

/**
 * One-sided Jacobi rotations of the columns of `w` (n rows of n, row-major), which is changed: two columns at a time
 * are turned in their own plane until every pair is at right angles to rounding. With R what `w` held, it then holds
 * R V, whose columns are the singular values times the left vectors, and V is returned (n rows of n, row-major, its
 * columns the right vectors).
 */
function rotated(w: number[], n: number): number[] {
  const v = new Array<number>(n * n).fill(0);
  for (let i = 0; i < n; i++) v[i * n + i] = 1;
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    let turned = false;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        let alpha = 0, beta = 0, gamma = 0;
        for (let i = 0; i < n; i++) {
          const a = w[i * n + p], b = w[i * n + q];
          alpha += a * a;
          beta += b * b;
          gamma += a * b;
        }
        if (Math.abs(gamma) <= n * ROUNDING * Math.sqrt(alpha) * Math.sqrt(beta)) continue;
        // the smaller of the two angles that bring the pair to right angles
        const zeta = (beta - alpha) / (2 * gamma);
        const t = (zeta < 0 ? -1 : 1) / (Math.abs(zeta) + Math.sqrt(1 + zeta * zeta));
        if (t === 0) continue;
        const c = 1 / Math.sqrt(1 + t * t), s = c * t;
        for (let i = 0; i < n; i++) {
          const a = w[i * n + p], b = w[i * n + q];
          w[i * n + p] = c * a - s * b;
          w[i * n + q] = s * a + c * b;
        }
        for (let i = 0; i < n; i++) {
          const a = v[i * n + p], b = v[i * n + q];
          v[i * n + p] = c * a - s * b;
          v[i * n + q] = s * a + c * b;
        }
        turned = true;
      }
    }
    if (!turned) break;
  }
  return v;
}

/** The point at `x`, from a usable answer there that has its partials. */
function pointOf(x: number[], answer: Answer, n: number): Point {
  const { residuals, cost, squares } = answer, m = residuals.length;
  const zero = squares.map((v) => v === 0), lengths = squares.map((v) => (v === 0 ? 1 : Math.sqrt(v)));
  const { triangle, turned } = reduced(answer.partials as readonly number[], lengths, residuals, m, n);
  const vectors = rotated(triangle, n);

  // a column of the turned triangle is s[j] u[j], in the frame the reflections left
  const values = new Array<number>(n), projections = new Array<number>(n);
  let largest = 0;
  for (let j = 0; j < n; j++) {
    let square = 0, dot = 0;
    for (let i = 0; i < n; i++) {
      square += triangle[i * n + j] ** 2;
      dot += triangle[i * n + j] * turned[i];
    }
    values[j] = Math.sqrt(square);
    projections[j] = dot;
    largest = Math.max(largest, values[j]);
  }
  let smallest = largest, whole = !zero.includes(true);
  for (let j = 0; j < n; j++) {
    if (values[j] <= m * ROUNDING * largest) {
      values[j] = 0;
      projections[j] = 0;
      whole = false;
    } else {
      projections[j] /= values[j];
      smallest = Math.min(smallest, values[j]);
    }
  }

  const covariance = nans(n * n), sigmas = nans(n);
  if (whole) {
    for (let i = 0; i < n; i++) {
      for (let k = i; k < n; k++) {
        let sum = 0;
        for (let j = 0; j < n; j++) sum += (vectors[i * n + j] / values[j]) * (vectors[k * n + j] / values[j]);
        covariance[i * n + k] = sum / lengths[i] / lengths[k];
        covariance[k * n + i] = covariance[i * n + k];
      }
    }
    if (covariance.every(Number.isFinite)) for (let i = 0; i < n; i++) sigmas[i] = Math.sqrt(covariance[i * n + i]);
    else covariance.fill(NaN);
  }
  return { x, residuals, cost, lengths, zero, values, vectors, projections, covariance, sigmas, condition: whole ? largest / smallest : Infinity };
}

/** The step from a point with a damping of 0 or more: at 0, the Gauss-Newton step. */
function stepOf(point: Point, damping: number): number[] {
  const { lengths, zero, values, vectors, projections } = point, n = lengths.length;
  const step = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    // a zero column's parameter does not move, whatever rounding the vectors hold in its row
    if (zero[i]) continue;
    let sum = 0;
    for (let j = 0; j < n; j++) {
      if (values[j] !== 0) sum += vectors[i * n + j] * values[j] * projections[j] / (values[j] * values[j] + damping);
    }
    step[i] = sum / lengths[i];
  }
  return step;
}

/** The size of a point, from its Gauss-Newton step: Infinity where a parameter has no sigma to measure its step by. */
function sizeOf(point: Point, step: readonly number[]): number {
  let size = 0;
  for (let i = 0; i < step.length; i++) {
    const ratio = Math.abs(step[i]) / point.sigmas[i];
    if (Number.isNaN(ratio)) return Infinity;
    if (ratio > size) size = ratio;
  }
  return size;
}

/** x + step, or null where a number of it is not finite. */
function moved(x: readonly number[], step: readonly number[]): number[] | null {
  const to = x.map((v, i) => v + step[i]);
  return to.every(Number.isFinite) ? to : null;
}

/**
 * The fit of `model` from `start`. See the head of the file for the quantities, the search, what is refused and what
 * each end holds. `options.tolerance` is in formal sigmas (default 1e-6), `options.steps` is the most steps begun
 * (default 30), and `options.onStep` is called once a step with the count, the point's size, cost and condition, and
 * the damping a step of the third kind would use; it ends the search 'stopped' by returning false.
 */
export function fit(model: FitModel, start: number[], options?: FitOptions): Fit {
  const { tolerance = TOLERANCE, steps = STEPS, onStep } = options ?? {};
  const n = start.length;
  let sound = n > 0 && Number.isFinite(tolerance) && tolerance > 0 && Number.isInteger(steps) && steps >= 1;
  for (let i = 0; i < n; i++) sound = sound && Number.isFinite(start[i]);
  if (!sound) return refused('input', start, 0);

  let evaluations = 0, withPartials = 0, residualCount: number | null = null;
  /** The model's usable answer at `x`; null for none, and for an `x` that is null, which is not put to the model. */
  const ask = (x: readonly number[] | null, partials: boolean): Answer | null => {
    if (!x) return null;
    evaluations++;
    if (partials) withPartials++;
    return answerOf(model(x.slice(), partials), residualCount, n, partials);
  };

  const first = ask(start, true);
  if (!first) return refused('model', start, 1);
  if (first.residuals.length < n) return refused('few', start, 1);
  residualCount = first.residuals.length;

  let point = pointOf(start.slice(), first, n);
  /** The damping's power of ten, or null for a damping of 0. */
  let power: number | null = null;
  /** The size at the step before, when that step was of the second kind. */
  let small: number | null = null;
  let count = 0, size = NaN;
  const end = (why: FitEnd, at: { x: number[]; residuals: number[]; cost: number } = point): Fit => ({
    why, x: at.x, covariance: point.covariance, sigmas: point.sigmas, residuals: at.residuals, cost: at.cost,
    condition: point.condition, size, steps: count, evaluations, partials: withPartials,
  });

  while (count < steps) {
    count++;
    const whole = stepOf(point, 0), damping = power === null ? 0 : TENS[power - LEAST];
    size = sizeOf(point, whole);
    if (onStep && onStep({ step: count, size, cost: point.cost, condition: point.condition, damping }) === false) return end('stopped');

    if (size <= tolerance) {
      const x = moved(point.x, whole), answer = ask(x, false);
      return x && answer && answer.cost <= point.cost ? end('converged', { x, residuals: answer.residuals, cost: answer.cost }) : end('converged');
    }

    if (size <= SMALL) {
      if (small !== null && !(size < small)) return end('floor');
      const x = moved(point.x, whole), answer = ask(x, true);
      if (!x || !answer) return end('floor');
      point = pointOf(x, answer, n);
      power = null;
      small = size;
      continue;
    }

    small = null;
    const x = moved(point.x, power === null ? whole : stepOf(point, damping)), trial = ask(x, false);
    if (x && trial && trial.cost < point.cost) {
      const answer = ask(x, true);
      if (!answer) return end('model');
      point = pointOf(x, answer, n);
      if (power !== null) power = power > LEAST ? power - 1 : null;
    } else if (power === null) power = FIRST;
    else if (power < MOST) power++;
    else return end('stalled');
  }
  return end('steps');
}

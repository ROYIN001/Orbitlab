/**
 * The weighted batch fit as arithmetic (OE-8 Task 1; docs/development/plan/S20-3B-OE8.md, section 6): `fit` of
 * src/astro/tools/fit.ts against answers in many digits that share nothing with it. The fixture is
 * tests/fixtures/astro/tools/fit/exact-fit.json, beside its generator (mpmath at 80 digits).
 *
 * - 48 linear problems, stored whole (`A` row-major, `b`), with the least-squares answer of the stored doubles, its
 *   covariance (the upper triangle), its sigmas, the condition of `A` with unit columns and the least cost. The model
 *   is residuals = b - A x, partials = A; the start is zeros. The row problem (n 6, m 18, a condition asked of 1e3)
 *   is stored twice more, its fourth column zero and equal to its third.
 * - Closed forms, coded here from the task's table: Rosenbrock, Powell singular, Bard, Kowalik and Osborne, the
 *   helical valley, Osborne 1, Meyer and Brown's badly scaled problem (Moré, Garbow and Hillstrom 1981), and the
 *   task's own range to a circular orbit, stored five times with its observations. The fixture holds the answer at
 *   the least cost of each but Powell singular and Meyer.
 *
 * The measures. x: the largest |x[i] - reference| over the reference's sigma i. Sigma: the largest
 * |sigma i / reference - 1|. Covariance: the largest |C[i][k] - reference| over the product of the reference's
 * sigmas i and k. Condition: |value / reference - 1|. Cost: |value - reference| over the larger of the reference
 * and 1.
 *
 * Rows F1 to F21 of the task's acceptance set. A case marked "from the text" pins a sentence of the task's text
 * that no row names; most of them drive the search with a model that answers from a script, one residual and one
 * parameter with a partial of 1, so that the size of a point is the residual itself and no rounding is in it.
 */
import { describe, expect, it } from 'vitest';
import fixture from './fixtures/astro/tools/fit/exact-fit.json';
import { fit, type Fit, type FitEnd, type FitModel, type FitOptions, type FitPoint } from '../src/astro/tools/fit';

interface Answer { x: number[]; covariance: number[]; sigmas: number[]; condition: number; cost: number }
interface Linear extends Answer { n: number; m: number; asked: number; noise: boolean; A: number[]; b: number[] }
interface Closed extends Answer { name: string; form?: string; sigma?: number; noise?: boolean; starts: number[][]; observations?: number[] }
interface Fixture {
  meta: {
    made: { digits: number; seed: number };
    counts: { linear: number; closed: number; changed: number };
    rowProblem: number;
    selfChecks: {
      oneMoreStep: { linear: { bound: number; worst: number }; closed: { bound: number; worst: number } };
      conditionOverAsked: { bounds: number[]; least: number; most: number };
      literature: Record<string, { cost: number; literature: number; within: number; off: number }>;
    };
  };
  linear: Linear[];
  changed: { what: string; A: number[]; cost: number }[];
  closed: Closed[];
}
const FIXTURE = fixture as unknown as Fixture;
const SOURCE = import.meta.glob('../src/astro/tools/fit.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// --- the problems ---

const linearModel = (A: readonly number[], b: readonly number[], n: number): FitModel => (x, partials) => {
  const out: FitPoint = { residuals: b.map((v, i) => { let s = 0; for (let j = 0; j < n; j++) s += A[i * n + j] * x[j]; return v - s; }) };
  if (partials) out.partials = A.slice();
  return out;
};
const modelOf = (p: Linear): FitModel => linearModel(p.A, p.b, p.n);
const zeros = (n: number): number[] => new Array<number>(n).fill(0);

/** The computed values of a closed form at x and their partials, or null where it has none. */
type Form = (x: number[]) => { c: number[]; J: number[][] } | null;
const closedModel = (form: Form, y: readonly number[], sigma = 1): FitModel => (x, partials) => {
  const at = form(x);
  if (!at) return null;
  const out: FitPoint = { residuals: at.c.map((c, i) => (y[i] - c) / sigma) };
  if (partials) out.partials = at.J.flatMap((row) => row.map((v) => v / sigma));
  return out;
};

const BARD_Y = [0.14, 0.18, 0.22, 0.25, 0.29, 0.32, 0.35, 0.39, 0.37, 0.58, 0.73, 0.96, 1.34, 2.10, 4.39];
const KOWALIK_Y = [0.1957, 0.1947, 0.1735, 0.1600, 0.0844, 0.0627, 0.0456, 0.0342, 0.0323, 0.0235, 0.0246];
const KOWALIK_U = [4, 2, 1, 0.5, 0.25, 0.167, 0.125, 0.1, 0.0833, 0.0714, 0.0625];
const OSBORNE_Y = [0.844, 0.908, 0.932, 0.936, 0.925, 0.908, 0.881, 0.850, 0.818, 0.784, 0.751, 0.718, 0.685, 0.658, 0.628, 0.603,
  0.580, 0.558, 0.538, 0.522, 0.506, 0.490, 0.478, 0.467, 0.457, 0.448, 0.438, 0.431, 0.424, 0.420, 0.414, 0.411, 0.406];
const MEYER_Y = [34780, 28610, 23650, 19630, 16370, 13720, 11540, 9744, 8261, 7030, 6005, 5147, 4427, 3820, 3307, 2872];

const rosenbrock: Form = (x) => ({ c: [10 * (x[1] - x[0] * x[0]), x[0]], J: [[-20 * x[0], 10], [1, 0]] });
const powell: Form = (x) => ({
  c: [x[0] + 10 * x[1], Math.sqrt(5) * (x[2] - x[3]), (x[1] - 2 * x[2]) ** 2, Math.sqrt(10) * (x[0] - x[3]) ** 2],
  J: [[1, 10, 0, 0], [0, 0, Math.sqrt(5), -Math.sqrt(5)], [0, 2 * (x[1] - 2 * x[2]), -4 * (x[1] - 2 * x[2]), 0],
    [2 * Math.sqrt(10) * (x[0] - x[3]), 0, 0, -2 * Math.sqrt(10) * (x[0] - x[3])]],
});
const bard: Form = (x) => {
  const c: number[] = [], J: number[][] = [];
  for (let i = 1; i <= 15; i++) {
    const u = i, v = 16 - i, w = Math.min(u, v), den = v * x[1] + w * x[2];
    c.push(x[0] + u / den);
    J.push([1, -u * v / (den * den), -u * w / (den * den)]);
  }
  return { c, J };
};
const kowalik: Form = (x) => {
  const c: number[] = [], J: number[][] = [];
  for (const u of KOWALIK_U) {
    const num = u * u + u * x[1], den = u * u + u * x[2] + x[3];
    c.push(x[0] * num / den);
    J.push([num / den, x[0] * u / den, -x[0] * num * u / (den * den), -x[0] * num / (den * den)]);
  }
  return { c, J };
};
const helical: Form = (x) => {
  if (x[0] === 0) return null;
  const theta = Math.atan(x[1] / x[0]) / (2 * Math.PI) + (x[0] < 0 ? 0.5 : 0);
  const rho2 = x[0] * x[0] + x[1] * x[1], rho = Math.sqrt(rho2);
  const t1 = -x[1] / (2 * Math.PI * rho2), t2 = x[0] / (2 * Math.PI * rho2);
  return { c: [10 * (x[2] - 10 * theta), 10 * (rho - 1), x[2]], J: [[-100 * t1, -100 * t2, 10], [10 * x[0] / rho, 10 * x[1] / rho, 0], [0, 0, 1]] };
};
const osborne: Form = (x) => {
  const c: number[] = [], J: number[][] = [];
  for (let i = 0; i < 33; i++) {
    const t = 10 * i, e4 = Math.exp(-t * x[3]), e5 = Math.exp(-t * x[4]);
    c.push(x[0] + x[1] * e4 + x[2] * e5);
    J.push([1, e4, e5, -t * x[1] * e4, -t * x[2] * e5]);
  }
  return { c, J };
};
const meyer: Form = (x) => {
  const c: number[] = [], J: number[][] = [];
  for (let i = 1; i <= 16; i++) {
    const t = 45 + 5 * i, e = Math.exp(x[1] / (t + x[2]));
    c.push(x[0] * e);
    J.push([e, x[0] * e / (t + x[2]), -x[0] * x[1] * e / ((t + x[2]) * (t + x[2]))]);
  }
  return { c, J };
};
const brown: Form = (x) => ({ c: [x[0], x[1], x[0] * x[1]], J: [[1, 0], [0, 1], [x[1], x[0]]] });
/** The range to a circular orbit from a point on the turning Earth's equator, with a bias: x = (a, phi, beta). */
const circle: Form = (x) => {
  const R = 6378137, GM = 3.986004418e14, omega = 7.292115e-5;
  const [a, phi, beta] = x;
  const rate = Math.sqrt(GM / (a * a * a));
  const c: number[] = [], J: number[][] = [];
  for (let k = 0; k <= 90; k++) {
    const t = 60 * k, angle = phi + (rate - omega) * t;
    const rho = Math.sqrt(a * a + R * R - 2 * a * R * Math.cos(angle));
    c.push(rho + beta);
    J.push([(a - R * Math.cos(angle) + a * R * Math.sin(angle) * (-1.5 * rate * t / a)) / rho, a * R * Math.sin(angle) / rho, 1]);
  }
  return { c, J };
};

const closedOf = (name: string, form?: string): Closed => {
  const c = FIXTURE.closed.find((x) => x.name === name && x.form === form);
  if (!c) throw new Error(`no closed form ${name} ${form ?? ''}`);
  return c;
};
const BARD = closedOf('Bard');
const bardModel = (): FitModel => closedModel(bard, BARD_Y);
const circleModel = (c: Closed): FitModel => closedModel(circle, c.observations as number[], c.sigma);
const ROW = FIXTURE.linear[FIXTURE.meta.rowProblem];

// --- the measures ---

/** A measure that is NaN when any of its parts is, so that no bound passes it. */
const worstOf = (parts: number[]): number => parts.reduce((w, x) => (Number.isNaN(w) || Number.isNaN(x) ? NaN : Math.max(w, x)), 0);
const xMeasure = (x: readonly number[], ref: Answer): number => worstOf(ref.x.map((v, i) => Math.abs(x[i] - v) / ref.sigmas[i]));
const sigmaMeasure = (sigmas: readonly number[], ref: Answer): number => worstOf(ref.sigmas.map((v, i) => Math.abs(sigmas[i] / v - 1)));
function covarianceMeasure(c: readonly number[], ref: Answer): number {
  const n = ref.x.length, parts: number[] = [];
  let at = 0;
  for (let i = 0; i < n; i++) for (let k = i; k < n; k++) {
    const scale = ref.sigmas[i] * ref.sigmas[k];
    parts.push(Math.abs(c[i * n + k] - ref.covariance[at]) / scale, Math.abs(c[k * n + i] - ref.covariance[at]) / scale);
    at++;
  }
  return worstOf(parts);
}
const conditionMeasure = (v: number, ref: Answer): number => Math.abs(v / ref.condition - 1);
const costMeasure = (v: number, ref: number): number => Math.abs(v - ref) / Math.max(ref, 1);

// --- running the function ---

interface Call { x: number[]; partials: boolean; answer: FitPoint | null; residuals: number[] | null; given: number[] | null }
interface Run { result: Fit; calls: Call[]; start: number[] }
const everyNumber = (f: Fit): number[] => [...f.x, ...f.covariance, ...f.sigmas, ...f.residuals, f.cost, f.condition, f.size, f.steps, f.evaluations, f.partials];
/** How many numbers of two arrays are not the same number (`Object.is`), a difference in length counting too. */
const unlike = (a: readonly number[], b: readonly number[]): number =>
  Math.abs(a.length - b.length) + a.slice(0, Math.min(a.length, b.length)).filter((x, k) => !Object.is(x, b[k])).length;
const sumOfSquares = (r: readonly number[]): number => r.reduce((s, v) => s + v * v, 0);

/**
 * One call of `fit`, the model's calls recorded, with what the text says of every call: the result's arrays have
 * their lengths, `evaluations` and `partials` are the counts of the model's calls, the model is never handed a
 * number that is not finite, and neither `start` nor what the model returned is changed.
 */
function run(model: FitModel, start: number[], options?: FitOptions): Run {
  const calls: Call[] = [];
  const recording: FitModel = (x, partials) => {
    const handed = x.slice();
    const answer = model(x, partials);
    calls.push({ x: handed, partials, answer, residuals: answer ? answer.residuals.slice() : null, given: answer && answer.partials ? answer.partials.slice() : null });
    return answer;
  };
  const before = start.slice();
  const result = options === undefined ? fit(recording, start) : fit(recording, start, options);
  const n = start.length;
  expect(unlike(start, before), 'start is not changed').toBe(0);
  expect(result.x, 'x is an array of its own').not.toBe(start);
  expect([result.x.length, result.covariance.length, result.sigmas.length], 'the lengths of x, covariance and sigmas').toEqual([n, n * n, n]);
  expect(result.evaluations, 'evaluations is the count of the model\'s calls').toBe(calls.length);
  expect(result.partials, 'partials is the count of the calls that asked for them').toBe(calls.filter((c) => c.partials).length);
  for (const c of calls) {
    expect(c.x.length === n && c.x.every((v) => Number.isFinite(v)), 'the model is handed n finite numbers').toBe(true);
    if (c.answer) {
      expect(unlike(c.answer.residuals, c.residuals as number[]), 'the model\'s residuals are not changed').toBe(0);
      if (c.answer.partials) expect(unlike(c.answer.partials, c.given as number[]), 'the model\'s partials are not changed').toBe(0);
    }
  }
  return { result, calls, start };
}
const finite = (a: readonly number[]): boolean => a.every((v) => Number.isFinite(v));
const allNaN = (a: readonly number[]): boolean => a.every((v) => Number.isNaN(v));
const labelOf = (p: Linear): string => `n ${p.n}, m ${p.m}, a condition asked of ${p.asked}`;

/** A refusal as the text writes it, number for number. */
function expectRefusal(r: Run, why: FitEnd, asked: number, label: string): void {
  const n = r.start.length, f = r.result;
  expect(f.why, label).toBe(why);
  expect(unlike(f.x, r.start), `${label}: x is a copy of start`).toBe(0);
  expect(f.covariance.length === n * n && allNaN(f.covariance), `${label}: covariance`).toBe(true);
  expect(f.sigmas.length === n && allNaN(f.sigmas), `${label}: sigmas`).toBe(true);
  expect(f.residuals, `${label}: residuals`).toEqual([]);
  expect([f.cost, f.condition, f.size], `${label}: cost, condition, size`).toEqual([NaN, NaN, NaN]);
  expect([f.steps, f.evaluations, f.partials], `${label}: steps, evaluations, partials`).toEqual([0, asked, asked]);
  expect(r.calls.length, `${label}: the model's calls`).toBe(asked);
}

/**
 * A model of one parameter that answers from a script: at its k-th call the residuals are script[k] (null: no
 * answer), and the partials are 1 for the first residual and 0 for any other. The size of a point is then the
 * magnitude of its first residual and its Gauss-Newton step is that residual, with no rounding in either.
 */
function scripted(script: (number[] | null)[]): FitModel {
  let k = 0;
  return (_x, partials) => {
    const r = k < script.length ? script[k] : script[script.length - 1];
    k++;
    if (r === null) return null;
    const out: FitPoint = { residuals: r.slice() };
    if (partials) out.partials = r.map((_, i) => (i === 0 ? 1 : 0));
    return out;
  };
}
/** The dampings and sizes `onStep` saw. */
function watched(model: FitModel, start: number[], options: FitOptions = {}): Run & { dampings: number[]; sizes: number[]; asked: number[] } {
  const dampings: number[] = [], sizes: number[] = [], asked: number[] = [];
  let calls = 0;
  const counting: FitModel = (x, p) => { calls++; return model(x, p); };
  const r = run(counting, start, { ...options, onStep: (at) => { dampings.push(at.damping); sizes.push(at.size); asked.push(calls); } });
  return { ...r, dampings, sizes, asked };
}
/** Whether a damping is 0 or the power of ten 10^k, to rounding. */
const isTen = (v: number, k: number): boolean => Math.abs(v / 10 ** k - 1) < 1e-12;

describe('the fixture is the one the task names', () => {
  it('48 linear problems, each combination once, eleven closed answers and the row problem\'s two changed forms; the self-checks inside their bounds', () => {
    expect(FIXTURE.meta.counts).toEqual({ linear: 48, closed: 11, changed: 2 });
    expect(FIXTURE.meta.made.digits).toBe(80);
    const combos = [6, 7, 8].flatMap((n) => [n, n + 1, 18, 40].flatMap((m) => [1, 1e3, 1e6, 1e8].map((asked) => [n, m, asked])));
    expect(FIXTURE.linear.map((p) => [p.n, p.m, p.asked])).toEqual(combos);
    for (const p of FIXTURE.linear) {
      expect([p.A.length, p.b.length, p.x.length, p.covariance.length, p.sigmas.length], labelOf(p)).toEqual([p.m * p.n, p.m, p.n, p.n * (p.n + 1) / 2, p.n]);
      expect(finite([...p.A, ...p.b, ...p.x, ...p.covariance, ...p.sigmas, p.condition, p.cost]), labelOf(p)).toBe(true);
      expect(p.noise, labelOf(p)).toBe(p.m === p.n + 1 || p.m === 18);
      expect(p.condition / p.asked, labelOf(p)).toBeGreaterThanOrEqual(0.05);
      expect(p.condition / p.asked, labelOf(p)).toBeLessThanOrEqual(2);
    }
    expect([ROW.n, ROW.m, ROW.asked]).toEqual([6, 18, 1e3]);
    expect(FIXTURE.changed.map((c) => c.A.length)).toEqual([108, 108]);
    for (let i = 0; i < 18; i++) {
      for (let j = 0; j < 6; j++) {
        expect(FIXTURE.changed[0].A[i * 6 + j]).toBe(j === 3 ? 0 : ROW.A[i * 6 + j]);
        expect(FIXTURE.changed[1].A[i * 6 + j]).toBe(ROW.A[i * 6 + (j === 3 ? 2 : j)]);
      }
    }
    expect(FIXTURE.changed[0].cost).toBe(FIXTURE.changed[1].cost);
    expect(FIXTURE.closed.map((c) => c.name + (c.form ? ` ${c.form}` : ''))).toEqual(['Rosenbrock', 'Bard', 'Kowalik and Osborne', 'Helical valley',
      'Osborne 1', 'Brown, badly scaled', 'Circle range i', 'Circle range ii', 'Circle range iii', 'Circle range iv', 'Circle range v']);
    const s = FIXTURE.meta.selfChecks;
    expect(s.oneMoreStep.linear.worst).toBeLessThanOrEqual(1e-60);
    expect(s.oneMoreStep.closed.worst).toBeLessThanOrEqual(1e-30);
    expect(s.conditionOverAsked.least).toBeGreaterThanOrEqual(0.05);
    expect(s.conditionOverAsked.most).toBeLessThanOrEqual(2);
    expect(Math.abs(closedOf('Bard').cost - 8.21487e-3)).toBeLessThanOrEqual(1e-8);
    expect(Math.abs(closedOf('Kowalik and Osborne').cost - 3.07505e-4)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(closedOf('Osborne 1').cost - 5.46489e-5)).toBeLessThanOrEqual(1e-10);
  });

  it('the circle range\'s five forms: 91 observations each, the third with the first\'s, and the starts of the task\'s table', () => {
    const forms = ['i', 'ii', 'iii', 'iv', 'v'].map((f) => closedOf('Circle range', f));
    expect(forms.map((c) => [c.sigma, c.noise, (c.observations as number[]).length])).toEqual([[10, true, 91], [10, false, 91], [10, true, 91], [1e-3, true, 91], [1e-6, true, 91]]);
    expect(forms[2].observations).toEqual(forms[0].observations);
    expect(forms.map((c) => c.starts)).toEqual([[[7.001e6, 0.3001, 0]], [[7.001e6, 0.3001, 0]], [[7.05e6, 0.31, 0]], [[7.001e6, 0.3001, 0]], [[7.001e6, 0.3001, 0]]]);
    // without noise the observations are the computed values at the truth, to the rounding of doubles
    const truth = (circle([7e6, 0.3, 25]) as { c: number[] }).c;
    (forms[1].observations as number[]).forEach((y, k) => expect(Math.abs(y - truth[k]), `observation ${k}`).toBeLessThan(1e-6));
    expect(closedOf('Bard').starts).toEqual([[1, 1, 1], [10, 10, 10]]);
  });
});

describe('fit on the linear problems', () => {
  const runs = (): { p: Linear; r: Run }[] => FIXTURE.linear.map((p) => ({ p, r: run(modelOf(p), zeros(p.n)) }));

  it('F1: the 48 end \'converged\' with x within 5e-7 sigma of the many-digit answer', () => {
    for (const { p, r } of runs()) {
      expect(r.result.why, labelOf(p)).toBe('converged');
      expect(xMeasure(r.result.x, p), labelOf(p)).toBeLessThanOrEqual(5e-7);
    }
  });

  it('F2, F3, F4: the sigmas within 1e-13 + 1e-15 of the condition, the covariance within twice that, the condition within 1e-13 + 1e-15 of itself', () => {
    for (const { p, r } of runs()) {
      expect(sigmaMeasure(r.result.sigmas, p), `${labelOf(p)}: sigma`).toBeLessThanOrEqual(1e-13 + 1e-15 * p.condition);
      expect(covarianceMeasure(r.result.covariance, p), `${labelOf(p)}: covariance`).toBeLessThanOrEqual(2e-13 + 2e-15 * p.condition);
      expect(conditionMeasure(r.result.condition, p), `${labelOf(p)}: condition`).toBeLessThanOrEqual(1e-13 + 1e-15 * p.condition);
    }
  });

  it('F5: the cost within 1e-7, and the residuals are the model\'s at the result\'s x, number for number', () => {
    for (const { p, r } of runs()) {
      expect(costMeasure(r.result.cost, p.cost), labelOf(p)).toBeLessThanOrEqual(1e-7);
      const at = modelOf(p)(r.result.x, false) as FitPoint;
      expect(unlike(r.result.residuals, at.residuals), labelOf(p)).toBe(0);
      expect(costMeasure(r.result.cost, sumOfSquares(r.result.residuals)), `${labelOf(p)}: the cost is the sum of the squares`).toBeLessThanOrEqual(1e-12);
    }
  });

  it('F6: 2 or 3 steps, at most 6 calls of the model and 3 with partials; at a condition asked of 1, 2 steps and the calls with, without, with, without', () => {
    for (const { p, r } of runs()) {
      expect([2, 3], labelOf(p)).toContain(r.result.steps);
      expect(r.result.evaluations, labelOf(p)).toBeLessThanOrEqual(6);
      expect(r.result.partials, labelOf(p)).toBeLessThanOrEqual(3);
      if (p.asked === 1) {
        expect(r.result.steps, labelOf(p)).toBe(2);
        expect(r.calls.map((c) => c.partials), labelOf(p)).toEqual([true, false, true, false]);
      }
    }
  });
});

describe('fit on the closed forms', () => {
  it('F7: Bard from (1, 1, 1) and the circle range (i), (ii), (iii) converge in 12 steps at the most: x 1e-6, sigma 1e-4, covariance 2e-4, condition 1e-4, cost 1e-9', () => {
    const cases: [string, Closed, FitModel][] = [['Bard', BARD, bardModel()],
      ...['i', 'ii', 'iii'].map((f): [string, Closed, FitModel] => [`circle range (${f})`, closedOf('Circle range', f), circleModel(closedOf('Circle range', f))])];
    for (const [name, ref, model] of cases) {
      const f = run(model, ref.starts[0].slice()).result;
      expect(f.why, name).toBe('converged');
      expect(xMeasure(f.x, ref), `${name}: x`).toBeLessThanOrEqual(1e-6);
      expect(sigmaMeasure(f.sigmas, ref), `${name}: sigma`).toBeLessThanOrEqual(1e-4);
      expect(covarianceMeasure(f.covariance, ref), `${name}: covariance`).toBeLessThanOrEqual(2e-4);
      expect(conditionMeasure(f.condition, ref), `${name}: condition`).toBeLessThanOrEqual(1e-4);
      expect(costMeasure(f.cost, ref.cost), `${name}: cost`).toBeLessThanOrEqual(1e-9);
      expect(f.steps, `${name}: steps`).toBeLessThanOrEqual(12);
    }
  });

  it('F8: Rosenbrock, the helical valley, Brown and Osborne 1 converge within 120 steps, in 90, 25, 35 and 110 at the most: x 1e-6, sigma 1e-4', () => {
    const cases: [Closed, FitModel, number][] = [
      [closedOf('Rosenbrock'), closedModel(rosenbrock, [0, 1]), 90], [closedOf('Helical valley'), closedModel(helical, [0, 0, 0]), 25],
      [closedOf('Brown, badly scaled'), closedModel(brown, [1e6, 2e-6, 2]), 35], [closedOf('Osborne 1'), closedModel(osborne, OSBORNE_Y), 110]];
    for (const [ref, model, most] of cases) {
      const f = run(model, ref.starts[0].slice(), { steps: 120 }).result;
      expect(f.why, ref.name).toBe('converged');
      expect(xMeasure(f.x, ref), `${ref.name}: x`).toBeLessThanOrEqual(1e-6);
      expect(sigmaMeasure(f.sigmas, ref), `${ref.name}: sigma`).toBeLessThanOrEqual(1e-4);
      expect(f.steps, `${ref.name}: steps`).toBeLessThanOrEqual(most);
    }
  });

  it('F9: Kowalik and Osborne converges within 120 steps, in 45 at the most: x 5e-6, sigma 1e-3', () => {
    const ref = closedOf('Kowalik and Osborne');
    const f = run(closedModel(kowalik, KOWALIK_Y), ref.starts[0].slice(), { steps: 120 }).result;
    expect(f.why).toBe('converged');
    expect(xMeasure(f.x, ref)).toBeLessThanOrEqual(5e-6);
    expect(sigmaMeasure(f.sigmas, ref)).toBeLessThanOrEqual(1e-3);
    expect(f.steps).toBeLessThanOrEqual(45);
  });

  it('F10: Powell singular converges in 26 steps at the most, to a cost under 1e-10, every number of the result finite', () => {
    const f = run(closedModel(powell, [0, 0, 0, 0]), [3, -1, 0, 1]).result;
    expect(f.why).toBe('converged');
    expect(f.cost).toBeLessThan(1e-10);
    expect(finite(everyNumber(f))).toBe(true);
    expect(f.steps).toBeLessThanOrEqual(26);
  });

  it('F11: Meyer ends \'steps\' at 30, every number finite, the cost under a thousandth of the start\'s', () => {
    const model = closedModel(meyer, MEYER_Y);
    const first = sumOfSquares((model([0.02, 4000, 250], false) as FitPoint).residuals);
    const f = run(model, [0.02, 4000, 250]).result;
    expect(f.why).toBe('steps');
    expect(f.steps).toBe(30);
    expect(finite(everyNumber(f))).toBe(true);
    expect(f.cost).toBeLessThan(first / 1000);
  });

  it('F12: Bard from (10, 10, 10) ends \'stalled\' or \'steps\' with a cost under 17.5; the covariance and the sigmas all NaN or all finite, the size Infinity where they are NaN', () => {
    const f = run(bardModel(), BARD.starts[1].slice()).result;
    expect(['stalled', 'steps']).toContain(f.why);
    expect(f.cost).toBeLessThan(17.5);
    const both = [...f.covariance, ...f.sigmas];
    expect(allNaN(both) || finite(both)).toBe(true);
    if (allNaN(both)) expect(f.size).toBe(Infinity);
  });

  it('F13: the circle range at 1 mm ends \'floor\' or \'converged\' within 1e-3 sigma; at a micrometre it does not end \'converged\' and is within 0.1; sigma 1e-12', () => {
    const iv = closedOf('Circle range', 'iv');
    const f = run(circleModel(iv), iv.starts[0].slice()).result;
    expect(['floor', 'converged']).toContain(f.why);
    expect(xMeasure(f.x, iv), '(iv): x').toBeLessThanOrEqual(1e-3);
    expect(f.size, '(iv): size').toBeLessThanOrEqual(1e-3);
    expect(sigmaMeasure(f.sigmas, iv), '(iv): sigma').toBeLessThanOrEqual(1e-12);
    const v = closedOf('Circle range', 'v');
    const g = run(circleModel(v), v.starts[0].slice()).result;
    expect(g.why, '(v)').not.toBe('converged');
    expect(xMeasure(g.x, v), '(v): x').toBeLessThanOrEqual(0.1);
    expect(g.size, '(v): size').toBeLessThanOrEqual(0.1);
    expect(sigmaMeasure(g.sigmas, v), '(v): sigma').toBeLessThanOrEqual(1e-12);
  });
});

describe('fit where the partials have no inverse', () => {
  it('F14: the row problem with its fourth column zero, and equal to its third: \'stalled\' or \'steps\', no covariance, the least cost of the problem without it', () => {
    for (const [k, changed] of FIXTURE.changed.entries()) {
      const f = run(linearModel(changed.A, ROW.b, 6), zeros(6)).result;
      expect(['stalled', 'steps'], changed.what).toContain(f.why);
      expect(allNaN(f.covariance) && allNaN(f.sigmas), `${changed.what}: covariance and sigmas`).toBe(true);
      expect([f.condition, f.size], `${changed.what}: condition and size`).toEqual([Infinity, Infinity]);
      expect(finite(f.x), `${changed.what}: x`).toBe(true);
      expect(costMeasure(f.cost, changed.cost), `${changed.what}: cost`).toBeLessThanOrEqual(1e-9);
      if (k === 0) expect(Object.is(f.x[3], 0), `${changed.what}: the fourth parameter is ${f.x[3]}`).toBe(true);
      else {
        expect(Math.abs(f.x[2] - f.x[3]), changed.what).toBeLessThanOrEqual(1e-9 * Math.min(Math.abs(f.x[2]), Math.abs(f.x[3])));
        expect(Math.abs(f.x[2]), changed.what).toBeGreaterThan(0);
      }
    }
  });

  it('from the text: a column whose squares all underflow is a zero column, and one whose length has no inverse square in doubles leaves the condition', () => {
    // two parameters, two residuals that no step changes: the search fails every trial and ends 'stalled'
    const fixed = (first: number): FitModel => (_x, partials) => (partials ? { residuals: [1, 1], partials: [first, 0, 0, 1] } : { residuals: [1, 1] });
    // 1e-170: its square is 0 in doubles, so the column is zero
    const zero = watched(fixed(1e-170), [0, 0]);
    expect(zero.result.why).toBe('stalled');
    expect(allNaN([...zero.result.covariance, ...zero.result.sigmas])).toBe(true);
    expect([zero.result.condition, zero.result.size]).toEqual([Infinity, Infinity]);
    // 1e-160: its square is a number and its length is not zero, but 1e320 is not a number in doubles
    expect(1e-160 * 1e-160).toBeGreaterThan(0);
    const small = watched(fixed(1e-160), [0, 0]);
    expect(small.result.why).toBe('stalled');
    expect(allNaN([...small.result.covariance, ...small.result.sigmas])).toBe(true);
    expect(small.result.size).toBe(Infinity);
    expect(Number.isFinite(small.result.condition)).toBe(true);
    expect(Math.abs(small.result.condition - 1)).toBeLessThan(1e-2);
    // 1e-150: everything is a number
    const sound = watched(fixed(1e-150), [0, 0]);
    expect(finite(everyNumber(sound.result))).toBe(true);
    expect(Math.abs(sound.result.sigmas[0] / 1e150 - 1)).toBeLessThan(1e-12);
  });

  it('from the text: the step of a parameter whose column is zero is 0 exactly, at every damping', () => {
    // the second parameter has no partial; the first is found, the second never moves from a start that is not zero
    const model: FitModel = (x, partials) => {
      const out: FitPoint = { residuals: [3 - x[0], 4 - 2 * x[0], 1] };
      if (partials) out.partials = [1, 0, 2, 0, 0, 0];
      return out;
    };
    const r = run(model, [0, 0.1]);
    expect(r.calls.every((c) => Object.is(c.x[1], 0.1))).toBe(true);
    expect(Object.is(r.result.x[1], 0.1)).toBe(true);
    expect(Math.abs(r.result.x[0] - 2.2)).toBeLessThan(1e-9);
    expect([r.result.condition, r.result.size]).toEqual([Infinity, Infinity]);
    expect(['stalled', 'steps']).toContain(r.result.why);
    // the term whose singular value is 0 is left out at a damping of 0 and the step is formed from the one that is left:
    // the first trial is asked, without partials, at the least-squares answer of (1, 2) x = (3, 4), which is 11 / 5
    expect(r.calls[1].partials).toBe(false);
    expect(Math.abs(r.calls[1].x[0] - 2.2)).toBeLessThanOrEqual(1e-12);
    // every size here is Infinity, so every step is of the third kind: one trial a step, and one more call at a success.
    // A trial that was not a number would have been left out of the count.
    expect(r.result.evaluations).toBe(r.result.steps + r.result.partials);
    expect(r.result.partials).toBeGreaterThanOrEqual(2);
  });

  it('from the text: the step of a zero column is 0 whatever the vectors hold: a column whose squares underflow beside two equal columns', () => {
    // the third column's squares are 0 in doubles, so it is a zero column, though its numbers are not 0 and the columns
    // of unit length still hold them; the first two columns are equal, so a singular value is 0 as well
    const A = [-3, -3, 1e-163, 3, 3, -1e-163, -3, -3, 0], b = [1, -1, 3];
    expect(1e-163 * 1e-163 + 1e-163 * 1e-163).toBe(0);
    const r = run(linearModel(A, b, 3), zeros(3));
    expect(r.calls.length).toBeGreaterThan(1);
    r.calls.forEach((c, i) => expect(Object.is(c.x[2], 0), `the third parameter at call ${i + 1} is ${c.x[2]}`).toBe(true));
    expect(Object.is(r.result.x[2], 0)).toBe(true);
    expect(allNaN([...r.result.covariance, ...r.result.sigmas])).toBe(true);
    expect([r.result.condition, r.result.size]).toEqual([Infinity, Infinity]);
    expect(finite(r.result.x)).toBe(true);
    expect(['stalled', 'steps']).toContain(r.result.why);
  });
});

describe('fit: the quantities at a point, from the text', () => {
  it('from the text: the size is the largest step over its sigma among the parameters, not a sum over them', () => {
    // two parameters, two residuals, partials the identity: the step is the residuals and each sigma is 1
    const script = [[8e-4, 8e-4], [2 ** -21, 6e-4], [0, 0]];
    let k = 0;
    const model: FitModel = (_x, partials) => {
      const r = script[Math.min(k++, script.length - 1)];
      return partials ? { residuals: r.slice(), partials: [1, 0, 0, 1] } : { residuals: r.slice() };
    };
    const w = watched(model, [0, 0]);
    // 8e-4 is at or under 1e-3 (the root of the sum of squares is not): asked with partials at once. Then 6e-4 in the second
    // parameter, with the first under the tolerance: another such step. Then 0: the last small step, and 'converged'.
    expect(w.sizes.length).toBe(3);
    [8e-4, 6e-4, 0].forEach((size, i) => expect(Math.abs(w.sizes[i] - size), `the size at step ${i + 1} is ${w.sizes[i]}`).toBeLessThanOrEqual(1e-12 * size));
    expect(w.calls.map((c) => c.partials)).toEqual([true, true, true, false]);
    expect([w.result.why, w.result.steps]).toEqual(['converged', 3]);
    expect(w.dampings.every((d) => d === 0)).toBe(true);
  });

  it('from the text: the damped step is formed on the columns of unit length, each number then over its column\'s length', () => {
    // A = [[10, 6e-4], [0, 8e-4]]: the columns' lengths are 10 and 1e-3, B = [[1, 0.6], [0, 0.8]], B^T B = [[1, 0.6], [0.6, 1]]
    // and B^T r = (3, 5.8) for residuals of (3, 5) that never change: every trial fails, and the trial of a step is the
    // step itself from a start of zeros: (B^T B + damping)^-1 B^T r, each number over its column's length
    const model: FitModel = (_x, partials) => (partials ? { residuals: [3, 5], partials: [10, 6e-4, 0, 8e-4] } : { residuals: [3, 5] });
    const w = watched(model, [0, 0]);
    expect([w.result.why, w.result.steps, w.result.evaluations, w.result.partials]).toEqual(['stalled', 17, 18, 1]);
    for (let i = 0; i < 17; i++) {
      const damping = i === 0 ? 0 : 10 ** (i - 4);
      const det = (1 + damping) * (1 + damping) - 0.36;
      const step = [((1 + damping) * 3 - 0.6 * 5.8) / det / 10, ((1 + damping) * 5.8 - 0.6 * 3) / det / 1e-3];
      const asked = w.calls[1 + i];
      expect(asked.partials).toBe(false);
      step.forEach((v, j) => expect(Math.abs(asked.x[j] / v - 1), `step ${i + 1}, parameter ${j + 1}: ${asked.x[j]} for ${v}`).toBeLessThanOrEqual(1e-11));
    }
    // (B^T B)^-1 = [[1, -0.6], [-0.6, 1]] / 0.64: the sigmas are 1 / (0.8 * 10) and 1 / (0.8 * 1e-3), and the condition is
    // the root of 1.6 / 0.4
    expect(Math.abs(w.result.sigmas[0] / 0.125 - 1)).toBeLessThanOrEqual(1e-13);
    expect(Math.abs(w.result.sigmas[1] / 1250 - 1)).toBeLessThanOrEqual(1e-13);
    expect(Math.abs(w.result.condition / 2 - 1)).toBeLessThanOrEqual(1e-13);
    // the size is the largest of |-0.075| / 0.125 and 6250 / 1250
    expect(Math.abs(w.result.size / 5 - 1)).toBeLessThanOrEqual(1e-11);
  });

  it('from the text: a singular value at or under m x 2^-52 of the largest is 0, and one above it is not: both sides at m of 2, 8 and 32', () => {
    // A = [[1, 1], [0, e]] and rows of zeros to m rows. For these e the length of the second column is 1 in doubles, so the
    // columns of unit length are A itself, and its smallest singular value over its largest is e / 2: in 60 digits (the
    // roots of the eigenvalues of [[1, 1], [1, 1 + e^2]], e the double below) the ratios set here are 1.5, 0.66666666666666663
    // and 0.80000000000000004 times m x 2^-52.
    const padded = (e: number, m: number): FitModel => (x, partials) => {
      const out: FitPoint = { residuals: [2 - x[0] - x[1], e - e * x[1], ...zeros(m - 2)] };
      if (partials) out.partials = [1, 1, 0, e, ...zeros(2 * (m - 2))];
      return out;
    };
    for (const m of [2, 8, 32]) {
      const unit = m * 2 ** -52;
      // a ratio of 1.5 times the threshold: sound
      const above = run(padded(2 * 1.5 * unit, m), [0, 0]).result;
      expect(Math.sqrt(1 + (3 * unit) ** 2), `m ${m}`).toBe(1);
      expect(finite([...above.covariance, ...above.sigmas]), `m ${m}, 1.5 times the threshold: the covariance is finite`).toBe(true);
      expect(Number.isFinite(above.condition) && Number.isFinite(above.size), `m ${m}, 1.5 times the threshold: ${above.condition}, ${above.size}`).toBe(true);
      // the threshold over 1.5: 0
      const under = run(padded(2 * unit / 1.5, m), [0, 0]).result;
      expect(allNaN([...under.covariance, ...under.sigmas]), `m ${m}, the threshold over 1.5: no covariance`).toBe(true);
      expect([under.condition, under.size], `m ${m}, the threshold over 1.5`).toEqual([Infinity, Infinity]);
      expect(finite(under.x), `m ${m}, the threshold over 1.5: x`).toBe(true);
    }
    // 0.8 of the threshold at m of 8: the smallest singular value itself, 1.13 x 8 x 2^-52, is above 8 x 2^-52, and it is
    // 0 all the same, because the threshold is a part of the largest, the root of 2
    const against = run(padded(2 * 0.8 * 8 * 2 ** -52, 8), [0, 0]).result;
    expect(allNaN([...against.covariance, ...against.sigmas])).toBe(true);
    expect([against.condition, against.size]).toEqual([Infinity, Infinity]);
  });

  it('from the text: a singular value far above the rounding is not 0: partials of a condition of 2^37 have their covariance', () => {
    // A = [[1, 1], [0, e]], e = 2^-36: (A^T A)^-1 = [[1 + e^2, -1], [-1, 1]] / e^2, so the sigmas are 1 / e to 1e-22, and the
    // singular values of the columns of unit length are the roots of 1 +- 1 / sqrt(1 + e^2): the condition is 2 / e to 1e-22.
    // Held as rows F2 and F4 hold the fixture's problems: 1e-13 + 1e-15 of the condition.
    const e = 2 ** -36, kappa = 2 ** 37;
    const model: FitModel = (x, partials) => {
      const out: FitPoint = { residuals: [2 - x[0] - x[1], e - e * x[1]] };
      if (partials) out.partials = [1, 1, 0, e];
      return out;
    };
    const r = run(model, [0, 0]).result;
    expect(finite(everyNumber(r))).toBe(true);
    const bound = 1e-13 + 1e-15 * kappa;
    expect(Math.abs(r.condition / kappa - 1)).toBeLessThanOrEqual(bound);
    expect(Math.abs(r.sigmas[0] * e - 1)).toBeLessThanOrEqual(bound);
    expect(Math.abs(r.sigmas[1] * e - 1)).toBeLessThanOrEqual(bound);
  });
});

describe('fit: what it refuses, and a model that does not answer', () => {
  it('F15: \'input\' for a start or an option that cannot be: the result as written, and the model never asked', () => {
    const model = modelOf(ROW);
    for (const bad of [NaN, Infinity, -Infinity]) for (const at of [0, 3, 5]) {
      const start = zeros(6);
      start[at] = bad;
      expectRefusal(run(model, start), 'input', 0, `start[${at}] = ${bad}`);
    }
    expectRefusal(run(model, []), 'input', 0, 'an empty start');
    for (const tolerance of [0, -1, NaN, Infinity, -Infinity, -0]) expectRefusal(run(model, zeros(6), { tolerance }), 'input', 0, `tolerance ${tolerance}`);
    for (const steps of [0, 1.5, NaN, Infinity, -1, -Infinity]) expectRefusal(run(model, zeros(6), { steps }), 'input', 0, `steps ${steps}`);
    // a bad option beside a good one, and a bad start beside good options
    expectRefusal(run(model, zeros(6), { tolerance: 1e-6, steps: 0 }), 'input', 0, 'steps 0 beside a tolerance');
    expectRefusal(run(model, [0, NaN, 0, 0, 0, 0], { tolerance: 1e-6, steps: 30 }), 'input', 0, 'a NaN beside good options');
  });

  it('F15: \'model\' for no answer at the start or one that is not usable, \'few\' for five residuals for six parameters; one call, with partials', () => {
    const good = modelOf(ROW);
    const answering = (change: (p: FitPoint) => FitPoint | null): FitModel => (x, partials) => change(good(x, partials) as FitPoint);
    expectRefusal(run(() => null, zeros(6)), 'model', 1, 'null at the start');
    expectRefusal(run(answering((p) => ({ ...p, residuals: p.residuals.map((v, i) => (i === 7 ? NaN : v)) })), zeros(6)), 'model', 1, 'a NaN among the residuals');
    expectRefusal(run(answering((p) => ({ ...p, partials: (p.partials as number[]).slice(0, -1) })), zeros(6)), 'model', 1, 'partials one number short');
    expectRefusal(run(answering((p) => ({ residuals: p.residuals.slice(0, 5), partials: (p.partials as number[]).slice(0, 30) })), zeros(6)), 'few', 1, 'five residuals for six parameters');
    for (const r of [run(() => null, zeros(6)), run(answering((p) => ({ residuals: p.residuals.slice(0, 5), partials: (p.partials as number[]).slice(0, 30) })), zeros(6))]) {
      expect(r.calls.map((c) => c.partials)).toEqual([true]);
    }
  });

  it('from the text: what is not usable at the start, each \'model\'; \'model\' is looked for before \'few\'; no residual at all is \'few\'', () => {
    const good = modelOf(ROW);
    const answering = (change: (p: FitPoint) => FitPoint | null): FitModel => (x, partials) => change(good(x, partials) as FitPoint);
    const partialsOf = (p: FitPoint): number[] => p.partials as number[];
    const cases: [string, (p: FitPoint) => FitPoint][] = [
      ['an Infinity among the residuals', (p) => ({ ...p, residuals: p.residuals.map((v, i) => (i === 0 ? Infinity : v)) })],
      ['residuals whose squares do not sum', (p) => ({ ...p, residuals: p.residuals.map(() => 1e200) })],
      ['no partials where they were asked', (p) => ({ residuals: p.residuals })],
      ['partials one number long', (p) => ({ ...p, partials: [...partialsOf(p), 0] })],
      ['a NaN among the partials', (p) => ({ ...p, partials: partialsOf(p).map((v, i) => (i === 40 ? NaN : v)) })],
      ['an Infinity among the partials', (p) => ({ ...p, partials: partialsOf(p).map((v, i) => (i === 40 ? -Infinity : v)) })],
      ['a column whose squares do not sum', (p) => ({ ...p, partials: partialsOf(p).map((v, i) => (i % 6 === 2 ? 1e200 : v)) })],
      // fewer residuals than parameters and not usable: 'model' comes first
      ['five residuals, one of them NaN', (p) => ({ residuals: [1, 2, NaN, 4, 5], partials: partialsOf(p).slice(0, 30) })],
      ['five residuals, partials one short', (p) => ({ residuals: [1, 2, 3, 4, 5], partials: partialsOf(p).slice(0, 29) })],
    ];
    for (const [name, change] of cases) expectRefusal(run(answering(change), zeros(6)), 'model', 1, name);
    expectRefusal(run(() => ({ residuals: [], partials: [] }), zeros(6)), 'few', 1, 'no residual at all');
    expectRefusal(run(() => ({ residuals: [1], partials: [1, 0] }), [0, 0]), 'few', 1, 'one residual for two parameters');
    // an option that is undefined is not given
    const plain = run(good, zeros(6)).result;
    expect(unlike(everyNumber(run(good, zeros(6), { tolerance: undefined, steps: undefined, onStep: undefined }).result), everyNumber(plain))).toBe(0);
    expect(unlike(everyNumber(run(good, zeros(6), {}).result), everyNumber(plain))).toBe(0);
    expect(unlike(everyNumber(run(good, zeros(6), { tolerance: 1e-6, steps: 30 }).result), everyNumber(plain))).toBe(0);
  });

  it('F16: the row problem with no answer at the second call only converges within 2e-6 in 16 steps at the most', () => {
    const good = modelOf(ROW);
    let k = 0;
    const r = run((x, partials) => (++k === 2 ? null : good(x, partials)), zeros(6));
    expect(r.result.why).toBe('converged');
    expect(xMeasure(r.result.x, ROW)).toBeLessThanOrEqual(2e-6);
    expect(r.result.steps).toBeLessThanOrEqual(16);
  });

  it('F16: with no answer at the third call only, the partials at an accepted point: \'model\' after 1 step, 3 calls, 2 with partials, and the start as the last point', () => {
    const good = modelOf(ROW);
    let k = 0;
    const r = run((x, partials) => (++k === 3 ? null : good(x, partials)), zeros(6));
    const f = r.result;
    expect(f.why).toBe('model');
    expect([f.steps, f.evaluations, f.partials]).toEqual([1, 3, 2]);
    expect(r.calls.map((c) => c.partials)).toEqual([true, false, true]);
    expect(unlike(f.x, zeros(6))).toBe(0);
    expect(unlike(f.residuals, (good(zeros(6), false) as FitPoint).residuals)).toBe(0);
    expect(finite(f.covariance) && finite(f.sigmas)).toBe(true);
    expect(costMeasure(f.cost, sumOfSquares(ROW.b))).toBeLessThanOrEqual(1e-12);
    expect(Number.isFinite(f.condition) && Number.isFinite(f.size)).toBe(true);
    // the covariance is the start's, which on a linear problem is the answer's
    expect(sigmaMeasure(f.sigmas, ROW)).toBeLessThanOrEqual(1e-13 + 1e-15 * ROW.condition);
  });

  it('from the text: an answer that is not usable is treated as null, whatever is wrong with it', () => {
    const good = modelOf(ROW);
    const second = (broken: (p: FitPoint) => FitPoint | null): Fit => {
      let k = 0;
      return run((x, partials) => (++k === 2 ? broken(good(x, partials) as FitPoint) : good(x, partials)), zeros(6)).result;
    };
    const none = second(() => null);
    const cases: [string, (p: FitPoint) => FitPoint][] = [
      ['a NaN among the residuals', (p) => ({ residuals: p.residuals.map((v, i) => (i === 3 ? NaN : v)) })],
      ['an Infinity among the residuals', (p) => ({ residuals: p.residuals.map((v, i) => (i === 3 ? Infinity : v)) })],
      ['one residual fewer', (p) => ({ residuals: p.residuals.slice(1) })],
      ['one residual more', (p) => ({ residuals: [...p.residuals, 0] })],
      ['residuals whose squares do not sum', (p) => ({ residuals: p.residuals.map(() => 1e200) })],
    ];
    for (const [name, broken] of cases) expect(unlike(everyNumber(second(broken)), everyNumber(none)), name).toBe(0);
    // and at the third call, where the partials were asked
    const third = (broken: (p: FitPoint) => FitPoint | null): Fit => {
      let k = 0;
      return run((x, partials) => (++k === 3 ? broken(good(x, partials) as FitPoint) : good(x, partials)), zeros(6)).result;
    };
    const noThird = third(() => null);
    expect(noThird.why).toBe('model');
    for (const [name, broken] of [
      ['no partials', (p: FitPoint) => ({ residuals: p.residuals })],
      ['partials one short', (p: FitPoint) => ({ ...p, partials: (p.partials as number[]).slice(1) })],
      ['a NaN among the partials', (p: FitPoint) => ({ ...p, partials: (p.partials as number[]).map((v, i) => (i === 9 ? NaN : v)) })],
      ['a column whose squares do not sum', (p: FitPoint) => ({ ...p, partials: (p.partials as number[]).map((v, i) => (i % 6 === 0 ? 1e200 : v)) })],
    ] as [string, (p: FitPoint) => FitPoint][]) {
      const f = third(broken);
      expect(f.why, name).toBe('model');
      expect(unlike(everyNumber(f), everyNumber(noThird)), name).toBe(0);
    }
  });

  it('from the text: a trial point that holds a number that is not finite is not put to the model, and no call is counted', () => {
    // one parameter with a partial of 1e-153 (its square is a number, and so is the covariance, 1e306), started at 1.79e308
    // with a residual of 1e153: the Gauss-Newton step is 1e306 and the sum is past the largest double
    const START = 1.79e308;
    const c = START * 1e-153 + 1e153;
    const model: FitModel = (x, partials) => (partials ? { residuals: [c - 1e-153 * x[0]], partials: [1e-153] } : { residuals: [c - 1e-153 * x[0]] });
    expect(START + 1e306).toBe(Infinity);
    expect(START + 1e306 / 1.1).toBe(Infinity);                 // at a damping of 0.1
    expect(Number.isFinite(START + 1e306 / 2)).toBe(true);      // at a damping of 1
    // steps 1 to 4 (dampings 0, 1e-3, 1e-2, 1e-1) have a trial that is not a number: the model is not asked, the damping rises
    const four = watched(model, [START], { steps: 4 });
    expect(four.asked).toEqual([1, 1, 1, 1]);
    expect(four.dampings[0]).toBe(0);
    [-3, -2, -1].forEach((k, i) => expect(isTen(four.dampings[1 + i], k), `the damping at step ${i + 2}`).toBe(true));
    expect([four.result.why, four.result.steps, four.result.evaluations, four.result.partials]).toEqual(['steps', 4, 1, 1]);
    expect(four.result.x).toEqual([START]);
    // step 5, at a damping of 1, has a trial that is a number: it is asked, lowers the cost and is taken
    const five = watched(model, [START], { steps: 5 });
    expect(five.asked).toEqual([1, 1, 1, 1, 1]);
    expect(isTen(five.dampings[4], 0)).toBe(true);
    expect([five.result.why, five.result.steps, five.result.evaluations, five.result.partials]).toEqual(['steps', 5, 3, 2]);
    expect(finite(five.result.x)).toBe(true);
    expect(five.result.x[0]).toBeGreaterThan(START);
    expect(five.result.cost).toBeLessThan(1e306);
    expect(five.calls.every((call) => finite(call.x))).toBe(true);
  });

  it('from the text: a last small step that is not finite is not put to the model either', () => {
    // the same model with a tolerance above its size of 1e153: the first step is of the first kind, its point is past the
    // largest double, and the search ends 'converged' at the start with the one call that made it
    const START = 1.79e308;
    const c = START * 1e-153 + 1e153;
    const model: FitModel = (x, partials) => (partials ? { residuals: [c - 1e-153 * x[0]], partials: [1e-153] } : { residuals: [c - 1e-153 * x[0]] });
    const w = watched(model, [START], { tolerance: 1e200 });
    expect(w.sizes.length).toBe(1);
    expect(Math.abs(w.sizes[0] / 1e153 - 1)).toBeLessThanOrEqual(1e-9);
    expect([w.result.why, w.result.steps, w.result.evaluations, w.result.partials]).toEqual(['converged', 1, 1, 1]);
    expect(w.result.x).toEqual([START]);
    expect(unlike(w.result.residuals, w.calls[0].residuals as number[])).toBe(0);
    expect(w.calls.every((call) => finite(call.x))).toBe(true);
  });

  it('from the text: partials are read only where they were asked', () => {
    const good = modelOf(ROW);
    const plain = run(good, zeros(6)).result;
    expect(plain.why).toBe('converged');
    for (const [name, extra] of [['a NaN', [NaN]], ['none of the count', []], ['numbers whose squares do not sum', new Array<number>(108).fill(1e200)]] as [string, number[]][]) {
      const more: FitModel = (x, partials) => {
        const out = good(x, partials) as FitPoint;
        return partials ? out : { residuals: out.residuals, partials: extra };
      };
      expect(unlike(everyNumber(run(more, zeros(6)).result), everyNumber(plain)), name).toBe(0);
    }
  });

  it('from the text: a model that throws is not caught, and nothing of that call is kept', () => {
    const good = modelOf(ROW);
    const plain = run(good, zeros(6)).result;
    expect(plain.why).toBe('converged');
    for (const at of [1, 2, 3]) {
      let k = 0;
      const throwing: FitModel = (x, partials) => {
        if (++k === at) throw new Error('the model\'s own');
        return good(x, partials);
      };
      expect(() => fit(throwing, zeros(6)), `thrown at call ${at}`).toThrow('the model\'s own');
      expect(unlike(everyNumber(run(good, zeros(6)).result), everyNumber(plain)), `the call after a throw at call ${at}`).toBe(0);
    }
  });
});

describe('fit: the options', () => {
  const plain = (): Fit => run(bardModel(), [1, 1, 1]).result;

  it('F17: Bard with a tolerance of 1e-2 and of 1e-4 converges within 1e-3 and 1e-5 in fewer steps than at the default', () => {
    const usual = plain();
    expect(usual.why).toBe('converged');
    for (const [tolerance, bound] of [[1e-2, 1e-3], [1e-4, 1e-5]]) {
      const f = run(bardModel(), [1, 1, 1], { tolerance }).result;
      expect(f.why, `tolerance ${tolerance}`).toBe('converged');
      expect(xMeasure(f.x, BARD), `tolerance ${tolerance}`).toBeLessThanOrEqual(bound);
      expect(f.steps, `tolerance ${tolerance}`).toBeLessThan(usual.steps);
    }
  });

  it('F17: Bard with 1 step and with 3 ends \'steps\' after 3 and 7 calls of the model', () => {
    for (const [steps, calls] of [[1, 3], [3, 7]]) {
      const f = run(bardModel(), [1, 1, 1], { steps }).result;
      expect(f.why, `steps ${steps}`).toBe('steps');
      expect([f.steps, f.evaluations], `steps ${steps}`).toEqual([steps, calls]);
    }
  });

  it('F18: onStep is called once a step with the count, the point\'s figures and a damping of 0 on Bard; its last size is the result\'s', () => {
    const seen: { step: number; size: number; cost: number; condition: number; damping: number }[] = [];
    const r = run(bardModel(), [1, 1, 1], { onStep: (at) => { seen.push({ ...at }); } });
    expect(r.result.why).toBe('converged');
    expect(seen.map((s) => s.step)).toEqual(Array.from({ length: r.result.steps }, (_, k) => k + 1));
    expect(Object.is(seen[seen.length - 1].size, r.result.size)).toBe(true);
    expect(seen.every((s) => Object.is(s.damping, 0))).toBe(true);
    // the first call has the start's figures; the last has the last point's
    const first = sumOfSquares((bardModel()([1, 1, 1], false) as FitPoint).residuals);
    expect(Math.abs(seen[0].cost / first - 1)).toBeLessThan(1e-12);
    expect(Object.is(seen[seen.length - 1].condition, r.result.condition)).toBe(true);
    expect(seen.every((s) => Number.isFinite(s.size) && Number.isFinite(s.cost) && Number.isFinite(s.condition))).toBe(true);
    for (let k = 1; k < seen.length; k++) expect(seen[k].cost, `the cost at step ${k + 1}`).toBeLessThan(seen[k - 1].cost);
    // what onStep returns does not matter unless it is false, and the search is the same with it as without
    expect(unlike(everyNumber(r.result), everyNumber(plain()))).toBe(0);
    for (const answer of [true, undefined, null, 0, '', NaN]) {
      const other = run(bardModel(), [1, 1, 1], { onStep: () => answer as unknown as boolean }).result;
      expect(unlike(everyNumber(other), everyNumber(r.result)), `onStep returning ${String(answer)}`).toBe(0);
      expect(other.why).toBe('converged');
    }
  });

  it('F18: onStep returning false at its third call ends \'stopped\' with 3 steps and the third point', () => {
    let calls = 0;
    const asked: number[] = [];
    const counted: FitModel = (x, partials) => { calls++; return bardModel()(x, partials); };
    let k = 0;
    const r = run(counted, [1, 1, 1], { onStep: () => { asked.push(calls); return ++k < 3; } });
    const f = r.result;
    expect(f.why).toBe('stopped');
    expect(f.steps).toBe(3);
    expect(k).toBe(3);
    // onStep is called before the model is asked in its step: once at the start, then twice a step on this problem
    expect(asked).toEqual([1, 3, 5]);
    expect(f.evaluations).toBe(5);
    // the third point is where the partials were asked the third time
    const points = r.calls.filter((c) => c.partials);
    expect(points.length).toBe(3);
    expect(unlike(f.x, points[2].x)).toBe(0);
    expect(unlike(f.residuals, points[2].residuals as number[])).toBe(0);
    expect(finite(f.covariance) && finite(f.sigmas)).toBe(true);
    // stopped at the first call: the start, with its covariance, and the model asked once
    const once = run(bardModel(), [1, 1, 1], { onStep: () => false });
    expect(once.result.why).toBe('stopped');
    expect([once.result.steps, once.result.evaluations, once.result.partials]).toEqual([1, 1, 1]);
    expect(unlike(once.result.x, [1, 1, 1])).toBe(0);
    expect(finite(everyNumber(once.result))).toBe(true);
  });
});

describe('fit: units, weights and hygiene', () => {
  /** A model with parameter j in other units: the parameter multiplied by f, its partials divided. */
  const inUnits = (model: FitModel, j: number, f: number, n: number): FitModel => (x, partials) => {
    const out = model(x.map((v, i) => (i === j ? v / f : v)), partials);
    if (!out || !out.partials) return out;
    return { residuals: out.residuals, partials: out.partials.map((v, i) => (i % n === j ? v / f : v)) };
  };

  it('F19: one parameter in other units, by 1e-6, 1e6 and 3: x divided back within 5e-9 sigma, the sigmas within 1e-11, the same steps', () => {
    const cases: [string, FitModel, number[], number][] = [['the row problem', modelOf(ROW), zeros(6), 2], ['Bard', bardModel(), [1, 1, 1], 1]];
    for (const [name, model, start, j] of cases) {
      const n = start.length;
      const base = run(model, start.slice()).result;
      expect(base.why, name).toBe('converged');
      for (const f of [1e-6, 1e6, 3]) {
        const label = `${name}, parameter ${j + 1} times ${f}`;
        const r = run(inUnits(model, j, f, n), start.map((v, i) => (i === j ? v * f : v))).result;
        expect(r.why, label).toBe('converged');
        const back = (a: readonly number[]): number[] => a.map((v, i) => (i === j ? v / f : v));
        expect(worstOf(back(r.x).map((v, i) => Math.abs(v - base.x[i]) / base.sigmas[i])), `${label}: x`).toBeLessThanOrEqual(5e-9);
        expect(worstOf(back(r.sigmas).map((v, i) => Math.abs(v / base.sigmas[i] - 1))), `${label}: sigma`).toBeLessThanOrEqual(1e-11);
        expect(r.steps, `${label}: steps`).toBe(base.steps);
      }
    }
  });

  it('F20: the row problem with every residual and partial halved: the same x, every sigma doubled, a quarter of the cost, each exactly', () => {
    const good = modelOf(ROW);
    const halved: FitModel = (x, partials) => {
      const out = good(x, partials) as FitPoint;
      return { residuals: out.residuals.map((v) => v / 2), ...(out.partials ? { partials: out.partials.map((v) => v / 2) } : {}) };
    };
    const a = run(good, zeros(6)).result, b = run(halved, zeros(6)).result;
    expect([a.why, b.why]).toEqual(['converged', 'converged']);
    expect(unlike(b.x, a.x)).toBe(0);
    expect(unlike(b.sigmas, a.sigmas.map((v) => 2 * v))).toBe(0);
    expect(Object.is(b.cost, a.cost / 4)).toBe(true);
    expect(unlike(b.covariance, a.covariance.map((v) => 4 * v))).toBe(0);
    expect(unlike(b.residuals, a.residuals.map((v) => v / 2))).toBe(0);
    // from the text: halving is exact in doubles, so the columns of unit length, the condition and the Gauss-Newton step are
    // the same numbers, and the size, a step over a sigma, is exactly a half
    expect([b.steps, b.evaluations, b.partials, b.condition]).toEqual([a.steps, a.evaluations, a.partials, a.condition]);
    expect(Object.is(b.size, a.size / 2)).toBe(true);
  });

  it('F21: the module imports nothing', () => {
    const texts = Object.values(SOURCE);
    expect(texts.length).toBe(1);
    const code = texts[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(/^\s*import\s/m.test(code)).toBe(false);
    expect(/\bfrom\s+['"]/.test(code)).toBe(false);
    expect(/\brequire\s*\(/.test(code)).toBe(false);
    expect(/\bimport\s*\(/.test(code)).toBe(false);
  });

  it('F21: start and the model\'s arrays are not changed, frozen or not, and two calls with the same arguments give the same result, number for number', () => {
    // `run` holds every call of this file to the first half; here the same arrays are handed back at every call, frozen
    const A = Object.freeze(ROW.A.slice()), frozenStart = Object.freeze(zeros(6)) as number[];
    const frozen: FitModel = (x, partials) => {
      const out = modelOf(ROW)(x, partials) as FitPoint;
      Object.freeze(out.residuals);
      return Object.freeze(partials ? { residuals: out.residuals, partials: A as number[] } : { residuals: out.residuals }) as FitPoint;
    };
    const a = fit(frozen, frozenStart), b = fit(frozen, frozenStart);
    const plain = run(modelOf(ROW), zeros(6)).result;
    expect(a.why).toBe('converged');
    expect(unlike(everyNumber(a), everyNumber(plain))).toBe(0);
    expect(unlike(everyNumber(b), everyNumber(a))).toBe(0);
    expect(unlike(A, ROW.A)).toBe(0);
    for (const key of ['x', 'covariance', 'sigmas', 'residuals'] as const) expect(a[key], key).not.toBe(b[key]);
    // nothing is kept between calls: another problem in between changes nothing
    const again = (): Fit[] => [run(bardModel(), [1, 1, 1]).result, run(modelOf(ROW), zeros(6)).result, run(bardModel(), [1, 1, 1]).result];
    const [first, , third] = again();
    expect(first.why).toBe(third.why);
    expect(unlike(everyNumber(first), everyNumber(third))).toBe(0);
    // the options object is not changed either
    const options = Object.freeze({ tolerance: 1e-4, steps: 20 });
    expect(unlike(everyNumber(fit(bardModel(), [1, 1, 1], options)), everyNumber(fit(bardModel(), [1, 1, 1], { tolerance: 1e-4, steps: 20 })))).toBe(0);
  });

  it('from the text: the model is handed an array of its own: one that writes into it changes neither start nor the search', () => {
    // `run` holds `start` unchanged at every call of this file, and here as well
    const writing = (model: FitModel, value: number): FitModel => (x, partials) => {
      const out = model(x, partials);
      x.fill(value);
      return out;
    };
    const cases: [string, () => FitModel, number[], FitOptions | undefined][] = [
      ['the row problem', () => modelOf(ROW), zeros(6), undefined], ['Bard', bardModel, [1, 1, 1], undefined],
      ['Kowalik and Osborne', () => closedModel(kowalik, KOWALIK_Y), [0.25, 0.39, 0.415, 0.39], { steps: 120 }],
      ['the row problem, its fourth column zero', () => linearModel(FIXTURE.changed[0].A, ROW.b, 6), zeros(6), undefined]];
    for (const [name, model, start, options] of cases) {
      const plain = run(model(), start.slice(), options).result;
      for (const value of [NaN, 0, 1e300]) {
        const written = run(writing(model(), value), start.slice(), options).result;
        expect(written.why, `${name}, ${value} written`).toBe(plain.why);
        expect(unlike(everyNumber(written), everyNumber(plain)), `${name}, ${value} written`).toBe(0);
      }
    }
    expect(run(bardModel(), [1, 1, 1]).result.why).toBe('converged');
  });
});

describe('fit: the search, step by step, from the text', () => {
  it('from the text: a cost that never falls: the damping goes 0, 1e-3, then up a ten a step to 1e12, and the seventeenth step ends \'stalled\'', () => {
    const w = watched(scripted([[1]]), [5]);
    expect(w.result.why).toBe('stalled');
    expect(w.result.steps).toBe(17);
    expect([w.result.evaluations, w.result.partials]).toEqual([18, 1]);
    expect(w.dampings.length).toBe(17);
    expect(w.dampings[0]).toBe(0);
    w.dampings.slice(1).forEach((d, i) => expect(isTen(d, i - 3), `the damping at step ${i + 2} is ${d}`).toBe(true));
    expect(unlike(w.result.x, [5])).toBe(0);
    expect(w.sizes.every((s) => s === 1)).toBe(true);
    expect([w.result.size, w.result.cost, w.result.condition, w.result.sigmas[0], w.result.covariance[0]]).toEqual([1, 1, 1, 1, 1]);
    // a cost equal to the point's is not under it; and with no answer the same happens
    const none = watched(scripted([[1], null]), [5]);
    expect(none.result.why).toBe('stalled');
    expect(unlike(none.dampings, w.dampings)).toBe(0);
    expect([none.result.steps, none.result.evaluations, none.result.partials]).toEqual([17, 18, 1]);
  });

  it('from the text: an end inside the last step is that end, and \'steps\' is what is left when the count is reached', () => {
    expect(run(scripted([[1]]), [5], { steps: 17 }).result.why).toBe('stalled');
    const short = run(scripted([[1]]), [5], { steps: 16 }).result;
    expect([short.why, short.steps, short.evaluations]).toEqual(['steps', 16, 17]);
    const one = run(scripted([[1]]), [5], { steps: 1 }).result;
    expect([one.why, one.steps, one.evaluations]).toEqual(['steps', 1, 2]);
    // a converged last step is 'converged'
    const last = run(scripted([[2 ** -30], [0]]), [5], { steps: 1 }).result;
    expect([last.why, last.steps]).toEqual(['converged', 1]);
    // a success at the last step: the result holds the new point, and its size is the last one formed, the old point's
    const moved = run(scripted([[100], [50], [50]]), [0], { steps: 1 }).result;
    expect([moved.why, moved.steps, moved.evaluations, moved.partials]).toEqual(['steps', 1, 3, 2]);
    expect(moved.size).toBe(100);
    expect(unlike(moved.x, [100])).toBe(0);
    expect(unlike(moved.residuals, [50])).toBe(0);
    expect(moved.cost).toBe(2500);
  });

  it('from the text: after a failure the damping falls a ten at every success, to 0 after 1e-9, and rises a ten at a failure', () => {
    // start 100; a trial that is worse; then successes 90, 80, ... each asked twice (without, then with partials)
    const twice = (values: number[]): number[][] => values.flatMap((v) => [[v], [v]]);
    const w = watched(scripted([[100], [200], ...twice([90, 80, 70, 60, 50, 40, 30]), [20], [20], [25], [15], [15], [16]]), [0], { steps: 13 });
    // steps:   1 fail | 2..8 succeed at 1e-3 down to 1e-9 | 9 at 0 succeeds | 10 at 0 fails | 11 at 1e-3 succeeds | 12 at 1e-4 fails | 13 at 1e-3
    expect(w.dampings[0]).toBe(0);
    [-3, -4, -5, -6, -7, -8, -9].forEach((k, i) => expect(isTen(w.dampings[1 + i], k), `the damping at step ${i + 2} is ${w.dampings[1 + i]}`).toBe(true));
    expect(w.dampings[8]).toBe(0);
    expect(w.dampings[9]).toBe(0);
    expect(isTen(w.dampings[10], -3)).toBe(true);
    expect(isTen(w.dampings[11], -4)).toBe(true);
    expect(isTen(w.dampings[12], -3)).toBe(true);
    expect(w.sizes.slice(0, 12)).toEqual([100, 100, 90, 80, 70, 60, 50, 40, 30, 20, 20, 15]);
    // the damped step is the Gauss-Newton step over 1 + damping: at step 2 the model is asked at 100 / 1.001
    expect(Math.abs(w.calls[2].x[0] / (100 / 1.001) - 1)).toBeLessThan(1e-14);
    expect(w.calls[2].partials).toBe(false);
    expect(w.calls[3].partials).toBe(true);
    expect(Object.is(w.calls[3].x[0], w.calls[2].x[0])).toBe(true);
  });

  it('from the text: at or under the tolerance the search ends \'converged\' whatever the last small step does, and takes it only when its cost is not above', () => {
    const tiny = 2 ** -20;   // under 1e-6
    // the answer's cost is under: taken
    const under = run(scripted([[tiny, 3], [0, 2]]), [7]);
    expect([under.result.why, under.result.steps, under.result.evaluations, under.result.partials]).toEqual(['converged', 1, 2, 1]);
    expect(under.calls[1].partials).toBe(false);
    expect(unlike(under.result.x, [7 + tiny])).toBe(0);
    expect(unlike(under.result.residuals, [0, 2])).toBe(0);
    expect(under.result.cost).toBe(4);
    expect(under.result.size).toBe(tiny);
    // equal: taken
    const equal = run(scripted([[tiny, 3], [-tiny, 3]]), [7]).result;
    expect([equal.why, equal.x[0], equal.residuals[0]]).toEqual(['converged', 7 + tiny, -tiny]);
    // above: not taken, and the result is the point
    const above = run(scripted([[tiny, 3], [0, 4]]), [7]).result;
    expect([above.why, above.steps, above.evaluations]).toEqual(['converged', 1, 2]);
    expect(unlike(above.x, [7])).toBe(0);
    expect(unlike(above.residuals, [tiny, 3])).toBe(0);
    expect(above.cost).toBe(tiny * tiny + 9);
    // no answer: not taken
    const none = run(scripted([[tiny, 3], null]), [7]).result;
    expect([none.why, none.steps, none.evaluations, none.x[0]]).toEqual(['converged', 1, 2, 7]);
    // a size equal to the tolerance is at it
    const at = run(scripted([[tiny, 3], [0, 2]]), [7], { tolerance: tiny }).result;
    expect([at.why, at.steps]).toEqual(['converged', 1]);
    // a size of 0 is under any tolerance
    const zero = run(scripted([[0, 3], [0, 3]]), [7]).result;
    expect([zero.why, zero.steps, zero.size]).toEqual(['converged', 1, 0]);
  });

  it('from the text: the last small step\'s cost is held against the point\'s cost, not the start\'s', () => {
    // start: size 100, cost 1e4. The first trial succeeds (a cost of 9 and a little) and is the second point, size 2^-21.
    // The last small step answers with a cost of 25: above the point's 9, under the start's 1e4. It is not taken.
    const tiny = 2 ** -21;
    const r = run(scripted([[100, 0], [tiny, 3], [tiny, 3], [0, 5]]), [0]);
    expect([r.result.why, r.result.steps, r.result.evaluations, r.result.partials]).toEqual(['converged', 2, 4, 2]);
    expect(r.calls.map((c) => c.partials)).toEqual([true, false, true, false]);
    expect(unlike(r.result.x, [100])).toBe(0);
    expect(unlike(r.result.residuals, [tiny, 3])).toBe(0);
    expect(r.result.cost).toBe(tiny * tiny + 9);
    expect(r.result.size).toBe(tiny);
    // the model was asked for that last step, at the point plus the step
    expect(unlike(r.calls[3].x, [100 + tiny])).toBe(0);
    // and with a cost between the two the other way (under the point's), it is taken
    const taken = run(scripted([[100, 0], [tiny, 3], [tiny, 3], [0, 2]]), [0]).result;
    expect([taken.why, taken.steps, taken.cost]).toEqual(['converged', 2, 4]);
    expect(unlike(taken.x, [100 + tiny])).toBe(0);
  });

  it('from the text: a step at or under 1e-3 sigma is taken on its own word, whatever its cost, and the search ends \'floor\' when two such steps in a row do not shrink', () => {
    // sizes 5e-4, 4e-4, 4e-4: the third step ends it. The costs rise all the way.
    const w = watched(scripted([[5e-4, 0], [4e-4, 10], [4e-4, 20]]), [0]);
    expect(w.result.why).toBe('floor');
    expect([w.result.steps, w.result.evaluations, w.result.partials]).toEqual([3, 3, 3]);
    expect(w.calls.map((c) => c.partials)).toEqual([true, true, true]);
    expect(w.sizes).toEqual([5e-4, 4e-4, 4e-4]);
    expect(w.result.size).toBe(4e-4);
    expect(unlike(w.result.x, [5e-4 + 4e-4])).toBe(0);
    expect(unlike(w.result.residuals, [4e-4, 20])).toBe(0);
    expect(w.dampings.every((d) => d === 0)).toBe(true);
    // a size that grows ends it as well, and one that shrinks does not
    expect(run(scripted([[5e-4], [6e-4]]), [0]).result.steps).toBe(2);
    expect(run(scripted([[5e-4], [6e-4]]), [0]).result.why).toBe('floor');
    const shrinking = run(scripted([[8e-4], [4e-4], [2e-4], [1e-4], [2 ** -21], [0]]), [0]).result;
    expect([shrinking.why, shrinking.steps, shrinking.evaluations, shrinking.partials]).toEqual(['converged', 5, 6, 5]);
    // no answer to such a step ends 'floor' at the point
    const none = run(scripted([[5e-4, 1], null]), [3]).result;
    expect([none.why, none.steps, none.evaluations, none.partials]).toEqual(['floor', 1, 2, 2]);
    expect(unlike(none.x, [3])).toBe(0);
    // a size of 1e-3 itself is of this kind: the model is asked with partials at once
    const edge = run(scripted([[1e-3], [1e-3]]), [0]);
    expect(edge.result.why).toBe('floor');
    expect(edge.calls.map((c) => c.partials)).toEqual([true, true]);
    // and a tolerance above 1e-3 leaves no such step
    const wide = run(scripted([[5e-4], [0]]), [0], { tolerance: 1e-2 });
    expect([wide.result.why, wide.result.steps]).toEqual(['converged', 1]);
    expect(wide.calls.map((c) => c.partials)).toEqual([true, false]);
  });

  it('from the text: \'floor\' needs the step before to be of the same kind, and a small step sets the damping to 0', () => {
    // 5e-4 (small) -> 0.5 (large: fails once, then succeeds at 1e-3) -> 9e-4 (small, larger than the first small one) -> 2^-21 -> done
    const w = watched(scripted([[5e-4], [0.5], [0.6], [0.4], [9e-4], [2 ** -21], [0]]), [0]);
    //            calls:      start  small  fail   succeed (asked twice: 0.4 without, 9e-4 with)
    expect(w.result.why).toBe('converged');
    expect(w.sizes).toEqual([5e-4, 0.5, 0.5, 9e-4, 2 ** -21]);
    expect(w.dampings[0]).toBe(0);
    expect(w.dampings[1]).toBe(0);
    expect(isTen(w.dampings[2], -3)).toBe(true);
    // after the success the damping is 1e-4; the small step that follows is taken at 0 and leaves 0
    expect(isTen(w.dampings[3], -4)).toBe(true);
    expect(w.dampings[4]).toBe(0);
    expect(w.calls.map((c) => c.partials)).toEqual([true, true, false, false, true, true, false]);
  });
});

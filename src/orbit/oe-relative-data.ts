/** OE-6 wire format. Times are SI seconds. All six components are in the
 * reference craft's rotating R/S/W basis, in metres and metres per second. */
import type { Rel6 } from '../astro/tools/relative';
import { MU_EARTH, R_EARTH, TWO_PI } from '../physics/constants';

export interface RelativeRequest {
  kind: 'relative';
  perigee: number; // radial height in km
  e: number;
  anomaly: number; // degrees from perigee
  turns: number;
  initial: Rel6;
}
export interface Sample {
  t: number;
  exact: Rel6;
  cw: Rel6;
  ya: Rel6;
}
export type History = Pick<RelativeRequest, 'perigee' | 'e' | 'anomaly'> & {
  status: 'ok'; period: number; rows: Sample[];
};
export type RelativeResult = History | { status: 'low' | 'invalid' | 'failed' };

export const STEPS = 720;
export const limits = {
  perigee: [200, 35786], e: [0, .7], anomaly: [0, 360], turns: [.25, 5],
  position: [-10000, 10000], rate: [-10, 10],
} as const;

export function reference({ perigee, e }: RelativeRequest) {
  const a = (R_EARTH + perigee * 1000) / (1 - e);
  const n = Math.sqrt(MU_EARTH / (a * a * a));
  return { a, n, period: TWO_PI / n };
}

export function six(v: unknown): v is Rel6 {
  if (!Array.isArray(v) || v.length !== 6) return false;
  // Require finite values that can be rounded to the table's millimetres
  // and micrometres per second. This also keeps downstream norms finite.
  for (let i=0; i<6; i++) {
    if (!Number.isFinite(v[i]) || !Number.isSafeInteger(Math.round(v[i] * (i < 3 ? 1e3 : 1e6)))) return false;
  }
  return true;
}

export function validInput(p: RelativeRequest) {
  const inside = (x: number, [lo, hi]: readonly number[]) => Number.isFinite(x) && x >= lo && x <= hi;
  return p?.kind === 'relative' && inside(p.perigee, limits.perigee) && inside(p.e, limits.e)
    && inside(p.anomaly, limits.anomaly) && inside(p.turns, limits.turns) && Number.isInteger(p.turns * 4)
    && six(p.initial) && p.initial.every((v,i) => inside(v, i < 3 ? limits.position : limits.rate));
}

const same = (v: Rel6, w: Rel6) => v.every((x,j) => x === w[j]);

/** Validate the grid and the states before drawing. Never fill gaps by
 * interpolation or trust a precomputed error or maximum from the worker. */
export function validRelative(value: unknown, p: RelativeRequest): value is RelativeResult {
  const r = value as RelativeResult;
  if (r?.status !== 'ok') return r?.status === 'low' || r?.status === 'invalid' || r?.status === 'failed';
  if (!validInput(p) || r.perigee !== p.perigee || r.e !== p.e || r.anomaly !== p.anomaly ||
      r.period !== reference(p).period ||
      !Array.isArray(r.rows) || r.rows.length !== STEPS * p.turns + 1) return false;
  for (const [i, row] of r.rows.entries()) {
    if (row?.t !== i / STEPS * r.period || !six(row.exact) || !six(row.cw) || !six(row.ya)) return false;
    if (!i && ![row.exact, row.cw, row.ya].every(v => same(v,p.initial))) return false;
    if (!p.e && !same(row.cw, row.ya)) return false;
  }
  return true;
}

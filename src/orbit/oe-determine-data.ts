/**
 * The words OE-8's job answers with (docs/development/plan/S20-3B-OE8.md, section 9), apart from the job so that the
 * page's check of a reply and the panel's texts hold them without the engines.
 */
import type { FitEnd } from '../astro/tools/fit';

/** Why a table or a set gave no fit: all but the last two name a line of the table, 'empty' and 'sgp4' line 0. */
export const REASONS = ['site', 'site-twice', 'time', 'year', 'number', 'values', 'unknown-site', 'kind', 'alone', 'empty', 'sgp4'] as const;
export type Reason = typeof REASONS[number];

/** A residual's kind: a position, angles, a range or a range rate, with '2' for a two-way value. */
export const RESIDUAL_KINDS = ['pos', 'azel', 'range', 'range2', 'rate', 'rate2'] as const;

/** E-6's words for the end of a fit (src/astro/tools/fit.ts, `FitEnd`). */
export const FIT_ENDS = ['converged', 'floor', 'stalled', 'steps', 'stopped', 'model', 'few', 'input'] as const satisfies readonly FitEnd[];

/** The ends whose numbers may be NaN: the fit had nothing to answer with. */
export const REFUSED_ENDS = ['model', 'few', 'input'] as const;

/** The kinds an example can write, in the order it writes them. */
export const EXAMPLE_KINDS = ['azel', 'range', 'rate'] as const;

/** The largest formal position sigma, m, at or under which an answer is an orbit at all. */
export const ORBIT_SIGMA = 1e5;
/** A root mean square of the residuals over their sigmas above this is a misfit: the data and the model do not agree to the 1σ given. */
export const MISFIT_RMS = 2;
/** A fitted drag is told by the data when it is above this many of its own formal sigmas. */
export const DRAG_SIGMAS = 2;
export const dragTold = (drag: { b: number; sigma: number }): boolean => drag.b > DRAG_SIGMAS * drag.sigma;

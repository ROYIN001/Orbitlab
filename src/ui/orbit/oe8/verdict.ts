/**
 * The words for OE-8's answer (docs/development/plan/S20-3B-OE8.md, section 9, "The words for the answer"). Apart from
 * the page so that a test holds them; the panel computes no rule of its own. The tone is the text's own: turning ''
 * into 'weak' for one pass or a misfit is the panel's.
 */
import type { Determination } from '../../../orbit/oe-determine';
import { MISFIT_RMS, ORBIT_SIGMA, dragTold } from '../../../orbit/oe-determine-data';

type Done = Extract<Determination, { status: 'done' }>;

export type VerdictKey = 'ok' | 'small' | 'unsettled' | 'notOrbit' | 'model' | 'few' | 'input';
export type Tone = '' | 'weak' | 'bad';

/** The last step's size, in sigmas of the state, at or under which a fit that stalled or ran out of steps is usable. */
export const SMALL_STEP = 0.1;
/** One pass: one site and data spanning less than this, s. */
export const PASS_SPAN = 1800;

/** The key of the text for the fit's end, and its tone. */
export function verdictOf(d: Done): { key: VerdictKey; tone: Tone } {
  if (d.why === 'model' || d.why === 'few' || d.why === 'input') return { key: d.why, tone: 'bad' };
  // The largest of the three axes' sigmas: NaN or Infinity is not an orbit either.
  if (!(Math.max(d.sigmas[0], d.sigmas[1], d.sigmas[2]) <= ORBIT_SIGMA)) return { key: 'notOrbit', tone: 'bad' };
  if (d.why === 'converged' || d.why === 'floor') return { key: 'ok', tone: '' };
  if ((d.why === 'stalled' || d.why === 'steps') && d.size <= SMALL_STEP) return { key: 'small', tone: '' };
  return { key: 'unsettled', tone: 'weak' };
}

/** The data come from one pass of one site: the answer holds near that pass only. */
export const onePass = (d: Done): boolean => d.sites === 1 && d.span < PASS_SPAN;

/** The residuals are much larger than the sigmas given, on an answer that is not refused. */
export const misfit = (d: Done): boolean => verdictOf(d).tone !== 'bad' && d.rms > MISFIT_RMS;

/** The key of the answer's title: the verdict's, except that an answer the data do not agree with is not called usable. */
export function titleOf(d: Done): VerdictKey | 'mismatch' {
  const { key } = verdictOf(d);
  return (key === 'ok' || key === 'small') && misfit(d) ? 'mismatch' : key;
}

/** How many numbers the fit looks for: the six of an orbit, and the drag where it was asked. */
export const unknowns = (d: Done): number => d.carry?.drag ? 7 : 6;

/** The drag was fitted, and the data do not tell it. */
export const dragUntold = (d: Done): boolean => verdictOf(d).tone !== 'bad' && !!d.carry?.drag && !dragTold(d.carry.drag);

/** As many measured values as the fit looks for, and a fit that passes through them: nothing is left to check it by. */
export const exact = (d: Done): boolean => d.rms <= MISFIT_RMS && d.residuals.reduce((n, r) => n + r.values.length, 0) === unknowns(d);

/** The tone the panel shows: the verdict's, with '' made 'weak' when the data are one pass, the residuals a misfit or the drag not told. */
export function shownTone(d: Done): Tone {
  const tone = verdictOf(d).tone;
  return tone || (onePass(d) || misfit(d) || dragUntold(d) ? 'weak' : '');
}

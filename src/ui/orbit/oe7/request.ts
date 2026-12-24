/**
 * What OE-7's panel asks the job, from the choices on the form (docs/development/plan/S20-3B-OE7.md, section 9,
 * "The panel"). Apart from the page so that the panel's test can hold it without a document.
 */
import type { FittedStart, MessageGiven, UncertaintyRequest } from '../../../orbit/oe-uncertainty';
import { HOURS } from '../../../orbit/oe-uncertainty-data';

/** The windows of the history, in the order of the form: 7, 14 or 30 days, or every set. */
export const WINDOWS = [7, 14, 30, null] as const;
/** The gravity choices, in the order of the form: central, J₂, J₂ to J₄, 20 × 20. */
export const DEGREES = [0, 2, 4, 20] as const;
/** The areas per unit mass offered, m²/kg, as the form writes them. */
export const RATIOS = ['0.005', '0.010', '0.020', '0.050'] as const;

/**
 * The index into RATIOS nearest, by ratio, to an object's own C_D·A/m, given the C_D of 2.2 the job flies with; the
 * second, a middling satellite's, where the element set tells of no drag.
 */
export function ratioNear(b: number | null): number {
  if (b === null) return 1;
  const off = RATIOS.map(r => Math.abs(Math.log(Number(r) * 2.2 / b)));
  return off.indexOf(Math.min(...off));
}

/** A history needs the newest set and three earlier ones at least: two sets have one difference and no scatter. */
export const enough = (sets: readonly unknown[]): boolean => sets.length >= 4;

export interface Choices {
  /** Indices into HOURS, DEGREES, RATIOS and WINDOWS. */
  span: number; gravity: number; ratio: number; window: number;
  sun: boolean; moon: boolean; radiation: boolean; drag: boolean;
  /** The history is the chosen source. */
  history: boolean;
  /** An orbit OE-8 found or a message's object, where that is the chosen source. */
  start?: { fit: FittedStart } | { message: MessageGiven };
  /** The three typed sigmas and the growth, as the inputs read them. */
  typed: number[];
}

/**
 * The request, or null when typed figures are chosen and one of them is not a number above 0. The figures go as
 * typed: the worker completes them to a covariance at the state it flies from.
 */
export function requestOf(reading: { jd: number; elements: UncertaintyRequest['el']; table: UncertaintyRequest['table']; sets: UncertaintyRequest['el'][] },
  c: Choices): UncertaintyRequest | null {
  if (!c.start && !c.history && !(c.typed.length === 4 && c.typed.every(x => Number.isFinite(x) && x > 0))) return null;
  return {
    kind: 'uncertainty', jd: reading.jd, el: reading.elements, table: reading.table, hours: HOURS[c.span],
    degree: DEGREES[c.gravity], sun: c.sun, moon: c.moon, radiation: c.radiation, drag: c.drag, ratio: Number(RATIOS[c.ratio]),
    first: c.start ?? (c.history ? { sets: reading.sets, windowDays: WINDOWS[c.window] } : { sigmas: c.typed.slice(0, 3), growth: c.typed[3] }),
  };
}

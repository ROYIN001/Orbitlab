/**
 * The last usable orbit OE-8 found for each object, for OE-7 to start from (docs/development/plan/S20-3B-followup.md,
 * section 2). Kept while the page is open and nowhere else.
 */
import type { Determination } from '../../../orbit/oe-determine';
import type { FittedStart } from '../../../orbit/oe-uncertainty';
import type { ElementSet } from '../../../orbit/tle';
import { dragTold } from '../../../orbit/oe-determine-data';
import { titleOf } from './verdict';

export interface Answer extends FittedStart { epoch: string }

/** An object without a catalogue number yet goes by its designator or its name. */
export const idOf = ({ satnum, intldesg, name }: ElementSet): string | number => satnum || intldesg || name || '';

/** What of an answer OE-7 may start from: an orbit found, with no misfit, and a drag that the data tell where it was fitted. */
export function usable(d: Extract<Determination, { status: 'done' }>): Answer | null {
  const { carry } = d;
  if (!carry || !['ok', 'small'].includes(titleOf(d)) || !carry.covariance.every(Number.isFinite)) return null;
  if (carry.drag && !dragTold(carry.drag)) return null;
  return { ...carry, r: d.r, v: d.v, epoch: d.epoch };
}

export const answers = new Map<string | number, Answer>();

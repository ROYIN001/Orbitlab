/**
 * How much each catalogued object's own element sets scattered (S20 Phase 5,
 * topic 7) as a dataset: the factors of src/orbit/set-scatter.ts, by
 * catalogue number, worked out by the scheduled build from the element sets
 * that earlier builds of the site carried (scripts/refresh-scatter.ts). A
 * browser has only today's sets, so this lives in its snapshot whatever the
 * data mode. Only the factors are published, no history of element sets.
 *
 * Self-contained on purpose, as src/provider/earth-orientation.ts is.
 */
export interface SetScatter {
  /** the epoch of the last element set looked at, ISO, and the days of an object's sets, up to its own last one, that were compared */
  to: string;
  days: number;
  /** catalogue number: the factors on the usual growth of the error, radial, along-track, cross-track */
  factors: Record<string, readonly [number, number, number]>;
}

/** An element set more than this many days from the snapshot's last epoch is not judged by it. */
export const SCATTER_VALID_DAYS = 45;

/** Fewer factors than this are not a catalogue's (a build whose catalogue came short): the file before them stays. */
export const FEWEST_FACTORS = 100;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function validSetScatter(v: unknown): v is SetScatter {
  return isObj(v) && typeof v.to === 'string' && Number.isFinite(Date.parse(v.to)) && typeof v.days === 'number' && v.days > 0 && isObj(v.factors)
    && Object.entries(v.factors).every(([num, f]) => /^\d+$/.test(num) && Array.isArray(f) && f.length === 3 && f.every((x) => typeof x === 'number' && x >= 0.1 && x <= 10));
}

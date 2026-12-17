/** OE-7: what the page and the worker share. Nothing here flies an orbit or forms a covariance. */

/** The spans the tool offers, hours. */
export const HOURS = [6, 24, 72, 168] as const;
/** The seconds between two rows of a span: 300 to 6 h, 600 to 24 h, 1,800 to 72 h, 3,600 beyond. */
export const intervalOf = (hours: number) => hours <= 6 ? 300 : hours <= 24 ? 600 : hours <= 72 ? 1800 : 3600;

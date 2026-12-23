/**
 * Two rates that turn a node read against an equinox held still into one that keeps pace with the Sun (OE-9;
 * docs/development/plan/S20-3B-OE9.md, sections 8 and 9). A node whose rate against the held equinox plus
 * `PRECESSION_RATE` equals `SUN_RATE` keeps the Sun's rate against the equinox of date, and with it the local time
 * at which the satellite crosses the equator. They stand apart from the solvers of src/astro/tools/ so that a caller
 * of the closed rates (drift.ts) does not load the propagator that sunsync.ts flies.
 */
const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const DAY = 86400;

/** 2π in 365.2422 days, rad/s: the mean Sun's rate against the equinox of date. */
export const SUN_RATE = TAU / (365.2422 * DAY);
/** The general precession in longitude, 5028.796195″ per Julian century (IAU 2006), rad/s. */
export const PRECESSION_RATE = (5028.796195 / 3600) * DEG / (36525 * DAY);

# E-0: state views and calendar (draft interface for a new module src/astro/tools/views.ts)

Imports only the base: `Jd2` and the time functions of src/astro/base/time.ts; `State`, `Frames`, `framesAt`, `gcrfToItrfState`,
`itrfToGcrfState`, `matVec`, `matT`, `rswBasis` of frames.ts; `V3`, `Geodetic`, `geodeticFromEcef` of geodesy.ts.

```ts
export interface Calendar { year: number; month: number; day: number; hour: number; minute: number; second: number }

/** The proleptic Gregorian date and the time of day of a two-part Julian date, in a scale whose days all have 86,400 s
 *  (the base's UTC, UT1, TAI and TT all are: the base's UTC has no 23:59:60). The time of day is rounded to `decimals`
 *  places of a second (an integer 0 to 9) and carried, so `second` < 60 always and 23:59:59.9996 at 3 places is 0 h of the
 *  next day. The Jd2 may be split in any way. */
export function calendarOf(t: Jd2, decimals: number): Calendar;
/** The inverse: a = the Julian date of 0 h of that day (it ends in .5), b = (60 * (60 * hour + minute) + second) / 86400,
 *  formed in that order. Month 1..12, day 1..the month's length, hour 0..23, minute 0..59, 0 <= second < 60; anything else,
 *  or a non-integer year, month, day, hour or minute, gives NaN in both parts. */
export function jd2OfCalendar(c: Calendar): Jd2;
/** 'YYYY-MM-DDThh:mm:ss' with `decimals` digits after a point when decimals > 0. */
export function isoOf(t: Jd2, decimals: number): string;
/** Reads 'YYYY-MM-DDThh:mm:ss[.d...]' and the day-of-year form 'YYYY-DDDThh:mm:ss[.d...]', each with an optional final 'Z'.
 *  Anything else, a field out of range, or seconds of 60 or more, gives NaN in both parts. */
export function parseIso(text: string): Jd2;

export interface TimeViews { utc: Jd2; ut1: Jd2; tai: Jd2; tt: Jd2; taiMinusUtc: number; dut1: number; tdbMinusTt: number }
/** One instant in the base's scales: utcToUt1, utcToTai, utcToTt, taiMinusUtc and tdbMinusTt of the base, nothing else. */
export function timeViews(utc: Jd2, dut1: number): TimeViews;

export type FrameName = 'gcrf' | 'eme2000' | 'teme' | 'itrf';
/** A GCRF state seen in another frame of the same instant. `f` is framesAt(utc, eop). eme2000: f.gcrfToEme2000 applied to
 *  r and to v. teme: f.gcrfToTeme applied to r and to v (TEME taken as inertial, as the base's gcrfToTemeState does).
 *  itrf: gcrfToItrfState(f, s), whose velocity is the one seen from the turning Earth. gcrf: a copy. */
export function fromGcrf(frame: FrameName, s: State, f: Frames): State;
/** The inverse of fromGcrf (transposes; itrfToGcrfState for itrf). */
export function toGcrf(frame: FrameName, s: State, f: Frames): State;
export interface StateViews { gcrf: State; eme2000: State; teme: State; itrf: State; geodetic: Geodetic }
/** All of them at once; geodetic is geodeticFromEcef(itrf.r). */
export function stateViews(gcrf: State, f: Frames): StateViews;
/** The components of a vector d along the radial, along-track and cross-track axes of a reference state (rswBasis). */
export function rswComponents(reference: State, d: V3): { r: number; s: number; w: number };
```

Bad input: a non-finite number anywhere gives NaN in every number returned (strings: isoOf returns the text 'NaN'), nothing throws.
An unknown frame name gives NaN in every number.

Claims in this text that are to be checked like bounds:
1. "calendarOf and jd2OfCalendar agree with ERFA's `d2dtf` and `dtf2d` used with the scale name 'TAI' (which applies no leap
   second), field for field and bit for bit in the two parts" over 1900 to 2100, any split of the Jd2, decimals 0 to 9.
2. "A round trip parseIso(isoOf(t, 9)) returns the instant within 1e-9 s; a round trip isoOf(parseIso(text), n) returns the text
   for any text with n decimals, n <= 6" (is that true for n up to 9? where does it stop?).
3. "toGcrf(fromGcrf(...)) returns the state within 1e-8 m and 1e-11 m/s at 7,000 km, and within 1e-7 m at 42,164 km" (PF-11
   measured 8.5e-9 m on ERFA's own matrices at 7,000 km for GCRF -> ITRF -> GCRF).
4. "Against Orekit's own frames (GCRF -> EME2000, TEME, ITRF with IERS 2010 conventions and its Earth orientation, and its
   geodetic point on the same ellipsoid) the views agree to the difference of the two tools' chains": measure it. PF-16
   measured 0.52 mas between the two Earth-fixed frames. What do EME2000 and TEME differ by, in position and in velocity?
   What does the ITRF velocity differ by? Which Earth orientation must be handed to the base for the comparison (PF-16
   stored Orekit's dut1, xp, yp hourly in tests/fixtures/astro/trajectories/orekit-ties.json: use Orekit's own values)?

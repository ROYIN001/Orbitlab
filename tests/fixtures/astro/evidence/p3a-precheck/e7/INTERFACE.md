# E-7: orbit data messages, OPM and OEM, in KVN (draft interface for a new module src/astro/tools/odm.ts)

The standard is CCSDS 502.0-B-3, Orbit Data Messages (version 3 of the ODM; version 2 is 502.0-B-2). This module reads and
writes two of its messages, the Orbit Parameter Message (one state at one epoch) and the Orbit Ephemeris Message (a table
of states), in the keyword = value notation (KVN) only. XML is not read or written by this module.
It imports only the base and E-0's calendar functions (`parseIso`, `isoOf`: see ../e0/INTERFACE.md for their definition).

```ts
export interface OdmHeader { version: string; comments: string[]; creationDate: string; originator: string; classification?: string; messageId?: string }
export interface OdmMetadata {
  comments: string[];
  objectName: string; objectId: string; centerName: string;
  refFrame: string;            // as written in the file, e.g. 'GCRF', 'EME2000', 'TEME', 'ITRF2014'
  refFrameEpoch?: string;      // as written
  timeSystem: string;          // as written, e.g. 'UTC', 'TAI', 'TT', 'GPS'
}
export interface Opm {
  header: OdmHeader; metadata: OdmMetadata;
  comments: string[];
  /** the epoch in the file's own time system, as a two-part date */
  epoch: Jd2;
  /** metres and m/s (the file holds km and km/s) */
  state: State;
  spacecraft?: { mass?: number; solarRadArea?: number; solarRadCoeff?: number; dragArea?: number; dragCoeff?: number };
  /** every other well-formed keyword of the message, in order, kept as text so that nothing is silently dropped */
  other: { key: string; value: string }[];
}
export interface OemSegment {
  metadata: OdmMetadata & { startTime: Jd2; stopTime: Jd2; useableStartTime?: Jd2; useableStopTime?: Jd2; interpolation?: string; interpolationDegree?: number };
  comments: string[];
  /** metres, m/s and, where the file has them, m/s^2 */
  states: { t: Jd2; r: V3; v: V3; a?: V3 }[];
  /** covariance blocks are kept as their text lines, not interpreted */
  covarianceText: string[];
}
export interface Oem { header: OdmHeader; segments: OemSegment[] }

export interface OdmError { line: number; code: OdmErrorCode; text: string }
export type OdmErrorCode = 'not-an-odm' | 'unsupported-version' | 'missing-keyword' | 'keyword-out-of-place' | 'bad-number'
  | 'bad-epoch' | 'bad-unit' | 'bad-line' | 'empty-segment' | 'not-ascending' | 'outside-segment-span' | 'not-finite';
export type OdmResult<T> = { ok: true; value: T } | { ok: false; error: OdmError };

export function parseOpm(text: string): OdmResult<Opm>;
export function parseOem(text: string): OdmResult<Oem>;
/** Version 3.0, KVN. A non-finite number in the message gives { ok: false, code: 'not-finite' } instead of a file. */
export function writeOpm(m: Opm): OdmResult<string>;
export function writeOem(m: Oem): OdmResult<string>;
```

Proposed rules, each to be checked against the reference reader (Orekit 13.1.9's `ParserBuilder().buildOpmParser()` and
`buildOemParser()`, as tests/fixtures/astro/evidence/p3-precheck/ccsds.py uses them) and against the standard's text where
you can reach it:
1. Which keywords are mandatory, which optional, and in which order, in the header, the metadata and the data of an OPM and
   of an OEM, in version 3.0 and in version 2.0. Hand back the complete table. Show each "mandatory" by removing it and
   recording what the reference reader does. Show the order rule by swapping two keywords.
2. Line forms: `KEY = value`, optional units in square brackets after the value, `COMMENT text` lines and where they are
   allowed, blank lines, `META_START` / `META_STOP`, `COVARIANCE_START` / `COVARIANCE_STOP`, upper-case keys, spaces and
   tabs, CR LF line ends, a byte-order mark, trailing spaces. What the reference accepts and rejects of each.
3. NUMBERS BIT FOR BIT. A state is held in metres as doubles and written in km. Proposed: write each number by taking the
   shortest decimal text that reads back as the same double (what JavaScript's Number-to-string and Python's repr produce)
   of the METRE value and moving its decimal point three places to the left, as text; read by moving the point three
   places to the right as text and then converting once. Then write-then-read returns the same double for every finite
   double, with no multiplication by 1000. Check this on 1,000,000 seeded doubles of orbital size and on edge forms
   (exponent notation such as 1e-7, 1.5e21, negative zero, subnormals, integers, values below 1 mm). Compare with the
   naive way (value / 1000 written, value * 1000 on reading): how many of 1,000,000 fail to come back, and by how much.
   Then the other direction: a file written by the reference (it writes km with up to 17 digits, see
   raw/ccsds.txt of the p3-precheck folder) read by the proposed rule gives which metre doubles, against the reference's own
   reading of the same file (Orekit converts km to m itself): equal bit for bit, or one unit in the last place apart, and how often?
   This decides what the test can demand ("bit for bit" or "within one unit in the last place") for files from another tool.
4. EPOCHS. The forms the standard allows (calendar YYYY-MM-DDThh:mm:ss[.d*][Z] and day-of-year YYYY-DDDThh:mm:ss[.d*][Z]);
   how many decimals the reference writes and reads; what the reference does with a seconds field of 60 (a leap second) in
   UTC and in TAI; the proposed rule is that this module rejects a seconds field of 60 or more with 'bad-epoch' (the
   base's UTC has no 23:59:60). How many decimals does the writer need so that write-then-read returns the same two-part
   date bit for bit (b is a fraction of a day; one step of a double near 0.5 day is 1e-11 s)? If no fixed count does, say
   what a test can demand (within how many seconds).
5. FRAMES AND TIME SYSTEMS. Which names the reference accepts in REF_FRAME and TIME_SYSTEM and how it treats an unknown one.
   Proposed: this module keeps the names as text and does not judge them; a caller (the tool) decides which it can use.
6. A MOCK WRITER. Write, in Python, a writer that follows the proposed rules exactly (it stands in for the future
   TypeScript one), produce an OPM and an OEM (two segments, with and without accelerations, with comments), and have the
   reference read them: every number bit for bit, every epoch exact. Then have the reference write the same content and
   your mock READER (same rules) read it. Keep the four files as samples.
7. ERRORS. For each OdmErrorCode above give one minimal broken file and what the reference reader does with it (so that
   the classification is real, not invented). Propose codes to add or drop.
8. TERMS. Whether the standard's own example files (its annexes) may be copied into a repository: find the CCSDS terms of
   use if you can reach them (public.ccsds.org); if you cannot, say so. The plan will not copy them without the terms.
9. OEM specifics: several segments; states must ascend in time within a segment and lie inside START_TIME..STOP_TIME: what
   the reference enforces; the optional acceleration columns; the line's separators.
10. Size: roughly how many lines of TypeScript this module is likely to need (reader and writer of both messages), from
    the size of your Python mock: the plan keeps a package near 400 changed source lines.

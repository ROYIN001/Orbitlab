/**
 * The one Earth-orientation table of every page, worker and test (PA-P, Task 3; docs/development/plan/S20-audit-followup.md,
 * section 3.2, "Earth orientation"). The propagator's callers all pass `tableEop`, so that one answer holds wherever it is
 * asked: the table is imported here from the committed snapshot (refreshed with each deploy), not loaded, so it is the same
 * in the main thread, in each worker and in a test. The Sky panel keeps its own loading (src/orbit/earth-orientation.ts).
 */
import { eopAt, type EopTable, type Jd2 } from '../astro/base/time';
import type { EopAt } from '../astro/propagate';
import FILE from '../../public/data/earth-orientation.json';

/** The snapshot's daily values from 2019-01-01 at 0 h UTC: UT1 - UTC in s, the pole in arcseconds. */
export const EOP_TABLE: EopTable = FILE.data;
/** The snapshot's date, as its file gives it (outside its `data`): what a flight records it flew (S20-WL, `DataRecord`). */
export const EOP_AS_OF: string = FILE.asOf;

/** JD of the table's first day, 2019-01-01T00:00Z. */
const FIRST_JD = 2458484.5;
const ZERO = { dut1: 0, xp: 0, yp: 0 };

/**
 * Earth orientation for the propagator: `eopAt` on the table from its first day on (the last values held after its last
 * day), none before it (UT1 = UTC, the pole at the origin: the flight's rule, S20-WL). A non-finite instant gives what
 * `eopAt` gives for it; the rule before the first day is for finite instants only.
 */
export const tableEop: EopAt = (utc: Jd2) => {
  const jd = utc.a + utc.b;
  return Number.isFinite(jd) && jd < FIRST_JD ? { ...ZERO } : eopAt(EOP_TABLE, utc);
};

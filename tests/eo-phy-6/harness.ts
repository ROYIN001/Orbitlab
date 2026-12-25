/**
 * EO-PHY-6, the bitwise characterisation harness of R0.4 step 4
 * (M-PHYSICS-002; plan S07 §07.4 step 4 and §07.5). It writes down what the
 * physics computes today, bit for bit, so that an identical-output change
 * (EQ-9 Cowell allocations, EQ-10/EQ-11 throughput) can show it changes
 * nothing:
 *
 * - (a) `propagate()` cases, every number as its Float64 bit pattern in hex
 *   (tests/eo-phy-6/propagator.test.ts);
 * - (b) Apollo 11 point-mass from the TLI ignition to the entry interface:
 *   SHA-256 of `[t, r, v]` every second and of the event log, and the
 *   targeting results bit for bit (tests/eo-phy-6/apollo11.test.ts);
 * - (c) the number of `deriv` calls each propagator case makes — a measure
 *   for KPI-11, never an equality gate;
 * - (d) NRLMSISE-00 gives the same density for the same input whatever was
 *   called before it (tests/eo-phy-6/msis-order.test.ts).
 *
 * RECORDED on the CO-6 frozen base 5f9aa2e with Node 22.23.3, in a worktree
 * of that commit with this directory copied in (`EO_PHY_6_RECORD=1`, below),
 * and unchanged on main 007b039 (src/physics differs there only in
 * monte-carlo.ts's CSV helper, #123). Report:
 * docs/development/reports/R0.4-s4-physics-harness.md. Re-recording is not
 * an EQ change's to make: only R4.5's one validated re-baseline may (§07.5,
 * EO-PHY-6 row), and a re-record says why in this header, as D01's does.
 *
 * RE-RECORDED 2026-11-30 by W-O (the S20 track's re-baseline of the Orbit
 * propagator, on the owner's signature of its re-record table,
 * docs/development/reports/W-O-rerecord.md, "3.ก" in docs/DECISIONS.md):
 * ref/msis.json's four `airDensity` values from inertial points, because the
 * Earth-fixed point now comes from the base's frames (relative changes of
 * 1e-12 to 1e-11; the `gtd7` and `gtd7d` records are unchanged).
 *
 * RE-RECORDED 2026-12-01 by W-O, on the same signature (row 1 of the table):
 * ref/propagator.json, every case, because the core is now DOP853 at 1e-13
 * with the base's field, Sun, Moon and frames (for example `leo400-all-30d`
 * 78,649 → 31,192 steps). The old core's `derivCalls` counts are dropped
 * with it, and so are the file's `acceleration` and `forceByForce` sections,
 * whose readers went with the old functions (group (c) of W-O-task3.md); the
 * forced-rejection check the counts held moved to
 * tests/astro-propagate-rejection.test.ts (the owner's "2.ก" of 2026-12-01,
 * docs/DECISIONS.md, "Decided 2026-12-01").
 *
 * RE-RECORDED 2026-12-04 by PA-P (the mean-element fix of the S20 audit
 * follow-up), on the owner's signature of row 19 of its re-record table
 * (docs/development/reports/PA-P-rerecord-2.md, measured on the frozen source
 * `8fbfc50`): ref/propagator.json, the one case `mean-leo300-drag-2y`, written
 * with this file's own record mode, because the mean-element method now
 * carries the short-period theory, the midpoint step, the zonals to degree
 * 20, J2 at second order and drag's rates of the plane, and ends at the
 * re-entry line (lifetime 30.33 → 29.44 d, 542 → 547 steps, 26 samples as
 * before). The nine Cowell cases came out of the same recording bit for bit
 * as they were.
 *
 * RE-RECORDED by W-L (S20, PR #304) on 8669c5c, in this harness's record
 * mode. The shared physics base changes the Apollo 11 state, event and
 * targeting records (31,010 samples and 45 events). Only apollo11.json
 * changes. The measures remain diagnostic.
 *
 * RE-RECORDED 2026-12-24 with the ascent plan (PR #367; docs/PHYSICS.md
 * §5.1), in this harness's record mode: Saturn V's closed loop flies one plan
 * over every stage still to burn, so Apollo 11 is 8.9 km from where it was
 * at the translunar ignition (T+9,856.2 s in both), and the targeting that
 * follows answers for that: the entry interface comes 0.1 s earlier, at
 * T+702,185.8 s (31,017 samples, 45 events). Only apollo11.json changes.
 *
 * Hex, not decimal: it tells +0 from −0 (as `Object.is` does) and never
 * rounds. NaN is written `NaN`, by position, because its payload is not
 * specified (§07.4 step 4(a)).
 */

/** A Float64 as 16 hex digits of its bit pattern (big-endian); NaN as `NaN`. */
export function hex(x: number): string {
  if (Number.isNaN(x)) return 'NaN';
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  return view.getBigUint64(0).toString(16).padStart(16, '0');
}

/** Every number in `value`, however deep, as `hex`; strings, booleans and null as they are. */
export function hexDeep(value: unknown): unknown {
  if (typeof value === 'number') return hex(value);
  if (Array.isArray(value)) return value.map(hexDeep);
  if (value instanceof Float64Array) return [...value].map(hex);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, hexDeep(v)]));
  }
  return value;
}

/** SHA-256 of a text, 64 hex digits. */
export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Record mode: `EO_PHY_6_RECORD=1` writes the reference instead of comparing with it. */
export const RECORDING = import.meta.env.EO_PHY_6_RECORD === '1';

/** Writes a reference file (record mode only); node:fs by a dynamic import, since tsconfig types only vite/client. */
export async function writeReference(name: string, data: unknown): Promise<void> {
  const fs = (await import(/* @vite-ignore */ 'node:fs' as string)) as { writeFileSync(path: string, text: string): void };
  const path = new URL(`./ref/${name}`, import.meta.url);
  fs.writeFileSync(path.pathname, `${JSON.stringify(data, null, 1)}\n`);
}

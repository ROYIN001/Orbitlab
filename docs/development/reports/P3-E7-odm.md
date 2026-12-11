# P3-E7: orbit data messages, OPM and OEM

The work package is Task 4 of [S20-phase3-3A.md](../plan/S20-phase3-3A.md). The reference author's commit `7884dbbb` holds the reference side (the generator `make_odm_fixture.py`, the fixtures under `tests/fixtures/astro/tools/odm/` and the failing test `tests/astro-tools-odm.test.ts`); this report covers the implementation (Steps 3 to 6). The package did not stop: the test passed on the first full run of the module, 15 of 15, and no test, fixture or generator was edited by the implementer.

## What was built

- `src/astro/tools/odm.ts` (452 lines): `parseOpm`, `parseOem`, `writeOpm`, `writeOem`, `numberText` and `numberOf`, with the types of the task's interface. It imports the types `Jd2`, `State` and `V3` of `../base/time`, `../base/frames` and `../base/geodesy`, and `parseIso`, `isoOf` of `./calendar`. No file of the app imports it (`grep -rn "astro/tools/odm" src/ | grep -v "^src/astro/tools"` prints nothing).
- It was written from the task's text alone, with its list "Settled on 2026-12-10". The standard was not consulted, neither evidence folder was opened, and the generator was not read. The fixture files that the test reads (`base.*`, `written.*`, `reference.*`, `broken/*`, `odm.json`) were read as a user of the module sees them; no code names a file or a value of them.

How it works:

- **Numbers.** `numberText` takes the digit string of `Math.abs(x).toExponential()` (the shortest that converts back) and the exponent, moves the point by the shift, and lays the text out by the task's step 5. `numberOf` matches the text against the standard's form, appends the shifted exponent to the digits and converts once with `Number()`. No arithmetic touches a value. The exponent is clamped to plus or minus 1e9 so that a very long exponent text cannot make the conversion text unreadable; the clamp changes no finite answer.
- **Lines.** A generator `rowsOf` gives the non-blank lines one at a time, so that the first fault in reading order is the one reported: a TAB or a character outside printable ASCII is a fault where its line is reached, and each line is one of a COMMENT, one of the four words, `KEY = value` with an upper-case key, or anything else.
- **The OPM.** One table gives every keyword its block and its rank. The reader goes by rank inside a block, closes the blocks when a keyword of a later one arrives or the text ends (a mandatory keyword or a part of an all-or-none group missing is `'missing-keyword'`), holds the COMMENT lines until the next keyword shows which block they belong to (a comment before a keyword of a block already begun is out of place, at the comment's line), and reads a maneuver as seven keywords one after another, the eighth opening a new one. Units are looked at only on the state and the spacecraft block's keywords.
- **The OEM.** A small machine of phases (header, metadata, states, covariance, after the covariance). A data line is judged in the task's order: field count, epoch, numbers left to right, order, span. `'time-system-changes'` is reported at the TIME_SYSTEM line.
- **The writer.** It builds the lines of version 3.0 in the tables' order, checks each line for printable ASCII and 254 characters, and reads the text back with its own reader before returning it, so that it refuses what the reader would. A number or a part of a date that is not finite is `'not-finite'`, a finite date outside the years 1 to 9999 is `'bad-epoch'`. Every fault is raised inside the module as a small value of a private class and turned into a result at the four public functions, which also turn anything unexpected (a message not of the interface's shape) into an error with line 0; nothing leaves as an exception.

## Authorization

The four packages of the 3A plan were authorized by the owner on 2026-12-10, in answer to the question "2. การอนุญาตตาม D-65" put with lettered options, verbatim "2.ก" (part of the one message "1.ก 2.ก 3.ก") ([DECISIONS.md](../../DECISIONS.md), "Decided 2026-12-10, later (the S20 track: stage 3A's orchestrating session, its merging rule, its authorization and its first task; chat)"). The merging rule of the plan's global constraint 13 (files added only, the D-64 hash equal to main's, W-L's session told at the merge) is the owner's answer to question 2 of S20-phase3 section 6, option ก. Up to 17 digits in a number's text is the owner's answer to question 14 of S20-phase3 section 6, "ข้อ 14 เอา 17 หลักครับ" ([DECISIONS.md](../../DECISIONS.md), "Decided 2026-12-10").

## Measured results per row of the case table

Measured by a throwaway script over the fixture, the module bundled by rolldown and run on Node; the script was not committed.

| Case | Assertion | Measured |
|---|---|---|
| the fixture is whole | the counts; the two base messages equal their content | passes |
| a number's text | `numberText` equals the fixture's text, shifts 3 and 0 | 4,088 of 4,088 texts equal (2,044 numbers) |
| a number comes back | `numberOf` of the text is the number, `Object.is` | 4,088 of 4,088 through the module's own text, and 4,088 of 4,088 from the fixture's text; the zeros, the subnormals, 1.5e21 and the 44 edge values among them |
| the writer's text | `writeOpm` and `writeOem` equal `written.*` | character for character, both |
| the reader's content | `parseOpm(written.opm)` and `parseOem(written.oem)` equal the content | equal, every number `Object.is`, every part of every date |
| a file from another tool | the correctly rounded value; within 2 steps of Orekit's reading | 656 of 656 numbers at the correctly rounded value (11 of the OPM, 645 of the OEM). Steps from Orekit's own reading: 498 at 0, 158 at 1, none at 2 or more (24.1 % one step off; the plan's pre-check had 17 to 18 %, and the 11 and 645 numbers are few, and the OEM's states are close to each other) |
| an epoch's text and back | the two parts of 300 texts; the writer's EPOCH is the canonical text | 300 of 300 and 300 of 300 |
| any date and back | within 7e-10 s, three splits of 200 dates | 600 of 600; worst 4.99e-10 s (pre-check 5.18e-10); 2 of the 600 come back with the same two parts, the rest are split at 0 h as the text says |
| the day-of-year form | the same two parts | equal for both pairs |
| each broken file | the code, and the line where the table pins one | 41 of 41 codes; every pinned line equal (the tables below: the first 26, then the 15 added in the review round) |
| the writer refuses | 180 changes, each its code | 180 of 180 |
| the longest line | 254 characters, and read back | 254 |
| forms | version 2.0, CR LF, CR, a byte-order mark, blank lines, padded keys, a TAB, a lower-case key, MEAN_ANOMALY, INTERPOLATION without its degree, a maneuver without MASS | passes |
| number forms | `.5`, `5.`, `0x10`, the empty text, `Infinity`, `1,5`, ` 1`, `1D3` are NaN; `1e999` is infinite; NaN and the infinities have no text | passes |
| nothing throws | an empty text, 10,000 bytes of noise, every fixture file cut at every tenth character | a result every time |

The longest line over the four text files of the fixture is 204 characters, in `written.oem` (Orekit's longest, in `reference.oem`, is 203); the 254 of the test is its own constructed line.

The first 26 broken files, as the module answers them (the lines the table leaves free are the line where the module found the thing missing):

| File | Code | Line |
|---|---|---|
| `not-an-odm.opm` | `not-an-odm` | 1 |
| `unsupported-version.opm` | `unsupported-version` | 1 |
| `missing-keyword.opm` | `missing-keyword` | 15 (the MASS line, where the state block ends) |
| `missing-keyword-header.opm` | `missing-keyword` | 3 (OBJECT_NAME, where the header ends) |
| `missing-keyword.oem` | `missing-keyword` | 11 (META_STOP) |
| `missing-keyword-group.opm` | `missing-keyword` | 18 (MASS, where the Keplerian block ends) |
| `keyword-out-of-place.opm` | `keyword-out-of-place` | 11 |
| `keyword-out-of-place-twice.opm` | `keyword-out-of-place` | 6 |
| `keyword-out-of-place-comment.oem` | `keyword-out-of-place` | 14 |
| `unknown-keyword.opm` | `unknown-keyword` | 9 |
| `bad-number.opm` | `bad-number` | 10 |
| `bad-number.oem` | `bad-number` | 13 |
| `bad-epoch.opm` | `bad-epoch` | 9 |
| `bad-epoch-leap.opm` | `bad-epoch` | 9 |
| `bad-epoch.oem` | `bad-epoch` | 14 |
| `bad-unit.opm` | `bad-unit` | 10 |
| `bad-unit-mass.opm` | `bad-unit` | 16 |
| `bad-line.opm` | `bad-line` | 4 |
| `bad-line.oem` | `bad-line` | 14 |
| `empty-segment.oem` | `empty-segment` | 13 (the end of the text) |
| `not-ascending.oem` | `not-ascending` | 14 |
| `not-ascending-twice.oem` | `not-ascending` | 14 |
| `outside-segment-span.oem` | `outside-segment-span` | 15 |
| `outside-segment-span-start.oem` | `outside-segment-span` | 13 |
| `not-finite.opm` | `not-finite` | 10 |
| `time-system-changes.oem` | `time-system-changes` | 21 |

The 15 broken files added in the review round (module's answer; a line the table leaves free is where the module found the thing missing):

| File | Code | Line |
|---|---|---|
| `bad-number-unit-glued.opm` | `bad-number` | 10 |
| `missing-keyword-maneuver-member.opm` | `missing-keyword` | 19 |
| `missing-keyword-maneuver-cut.opm` | `missing-keyword` | 24 (the end of the text) |
| `missing-keyword-covariance.opm` | `missing-keyword` | 39 |
| `keyword-out-of-place-comment.opm` | `keyword-out-of-place` | 10 |
| `keyword-out-of-place-comment-metadata.oem` | `keyword-out-of-place` | 6 |
| `missing-keyword-metadata.opm` | `missing-keyword` | 8 |
| `missing-keyword-metadata.oem` | `missing-keyword` | 11 |
| `bad-epoch-ref-frame.opm` | `bad-epoch` | 8 |
| `bad-unit-coeff.opm` | `bad-unit` | 17 |
| `bad-number-degree.oem` | `bad-number` | 13 |
| `keyword-out-of-place-meta.oem` | `keyword-out-of-place` | 4 |
| `unknown-keyword-data.oem` | `unknown-keyword` | 14 |
| `bad-line-after-covariance.oem` | `bad-line` | 19 |
| `missing-keyword-version.opm` | `missing-keyword` | 1 |

## The deliberate breaks

Each made once on the module in the tree with a one-line change, the test file run, then restored (the saved copy compared with `diff`: no difference; the file then passes 15 of 15).

1. **Km read as metres** (the shift left out of the exponent in `numberOf`): 6 of 15 failed: `the fixture is whole`, `a number comes back` (first: number 0, -973.3458519711148 against -973345.8519711148), `the reader's content`, `a file from another tool` (first: 1935.684328945994 against 1935684.328945994), `the longest line` and `forms`. The writer's text and the number's text still pass, as they should.
2. **Numbers written with 15 significant digits** (`toExponential(14)` in `numberText`, the same 15 digits as `toPrecision(15)`): 4 of 15 failed: `a number's text` (first: -973.345851971115 against -973.3458519711148), `a number comes back` (-973345.851971115 against -973345.8519711148), `the writer's text` and `the longest line` (236 characters, not 254). The reading cases pass, since they read the fixture's texts.
3. **States accepted out of order** (the check of the order of states left out): 2 of 15 failed: `each broken file` (first: `not-ascending.oem` is not refused) and `the writer refuses` (first: `oem states out of order` is not refused). The two files `not-ascending*.oem` and the one refusal are the only cases that hold the rule; the counts of failed assertions inside a case are not given by the runner, which stops a case at its first.

## Runs

- `npx vitest run tests/astro-tools-odm.test.ts`: 1 file, 15 of 15 pass.
- `npm run -s typecheck`: clean.
- `select-checks.mjs` for the 38 files this branch adds against `origin/main` (the module, the test, the generator, the 34 fixture files, this report and the fragment) lists 26 unit files. Run on exactly those files: 256 of 256 pass (26 files, 344 s). The run was made with the module, the report with its placeholder and the fragment in the tree.
- `npx vite build && node scripts/bundle-budget.mjs`, each in its own git worktree with `node_modules` linked (removed afterwards): the head (`c3d9175e`) and `origin/main` (`0b8d35d6`). `bundle budget: ok` on both, every group's raw and gzip size equal (for example `index-*.js` 2116.5 kB of the budget, `other chunks` 2363.2, `precache` 12426.6, `precache code` 11307.8, `initial load` 3909.5). The only differences are in the brotli column, by 0.1 to 0.3 kB in six rows (`index-*.js` 509.5 against 509.3, `other chunks` 634.3 against 634.2, `precache` 6112.4 against 6112.1, `precache code` 5979.5 against 5979.2, `initial load` 987.3 against 987.1), and in the manifest hash: the build stamps the commit's short SHA into the bundle.
- `grep -rn "astro/tools/odm" src/ | grep -v "^src/astro/tools"`: prints nothing.
- D-64 hash: `node scripts/verification/d64-hash.mjs HEAD` on `c3d9175e` (the commit of the module, before this line was added in a second commit that changes only this report, which the script does not reach) f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2; `node scripts/verification/d64-hash.mjs origin/main` on `0b8d35d6` f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2. Equal (336 files on both).

## Size

`node_modules/.bin/rolldown src/astro/tools/odm.ts --format esm --minify -d <dir>` (rolldown 1.2.8, from the repository root): 25,695 bytes of source, 14,816 bytes minified (5,916 gzip -9). The module imports only the calendar of the tools and types, so the bundle holds the module and `calendar.ts`. Nothing in `src` imports it, so the app's bundle cannot change.

The module is 452 lines where the plan allows about 400, and passes it for the reason the plan states, a reader and a writer of two messages. By section: the header comment, imports and the interface's types with their doc comments, lines 1 to 57; the two number functions, 27; the faults, the line reader, the version, the number, epoch and unit reading and the keyword tables that both readers share, 90; the OPM reader, 89; the OEM reader, 97; the writer, 92. The two readers differ in their block logic (the OPM holds a COMMENT until the next keyword shows its block; the OEM has explicit markers), and what they share is shared.

## Review round

The reviewer (a seat that wrote none of it) found no defect in `odm.ts`. It regenerated every fixture byte for byte (35 files) and checked the 645 numbers of `reference.oem` both ways. It made 23 named breaks and 35 more of its own; 4 named and 18 of its own passed every test. All of those are rules the text settles but no case held (units glued to a number; the writer's version; USER_DEFINED order; the 255-character line; maneuver and covariance completeness; COMMENT placement in an OPM; mandatory metadata; REF_FRAME_EPOCH; a coefficient's bracket; a degree that is not an integer's text) or places where the text was open. Probes of 12,000 numbers, 50 random messages, 400 single mutations and 60,000 multi-edit fuzz cases gave no exception and no wrong value; a 259,201-state OEM was read in 1.29 s and written back identical in 2.26 s. The reference author then added fifteen broken files and the cases (commit `8e152465`: 41 broken files, 180 writer refusals, the test still 15 cases), with six rulings of the orchestrating session where the text was open. The module needed no change: `npx vitest run tests/astro-tools-odm.test.ts` passes 15 of 15 with them.

## Open choices

Where the text left a choice, the module's reading and whether the text settled it:

- A COMMENT after the last keyword of an OPM is `'keyword-out-of-place'`: settled by the text (a COMMENT anywhere but before the first keyword of its block).
- An empty text is `'not-an-odm'` at line 1: settled ("the first line that is not blank").
- A bare META_START in an OPM is `'unknown-keyword'`: ruling R5.
- A bracketed unit and a bad number on one line: `'bad-unit'` first. Open; the generator agrees.
- A covariance section left open at the end of an OEM is `'missing-keyword'`. Open; the generator agrees.
- A message not of the interface's shape given to a writer is `'missing-keyword'` at line 0. Open.
- The writer reports a line over 254 characters at line 0, though the line is known: allowed by the text ("the tests do not pin it").
- R1: a COMMENT before the first USER_DEFINED_x is read into `other`. R2: an empty comment is written `COMMENT`. R3: a version line with an empty value is `'missing-keyword'`. R4: an OEM metadata keyword before its META_START is `'keyword-out-of-place'`. R5: a keyword the message does not have is `'unknown-keyword'` wherever it stands. R6: a data line after COVARIANCE_STOP is `'bad-line'`.

## Limits

- **17 digits.** A number's text may carry 17 significant digits, one more than the letter of the standard's 7.5.6 and 7.5.7 (16 or fewer); the tool that exports such a file says so to its user (3B). The owner chose it on 2026-12-10 (question 14).
- **A leap second is refused.** A seconds field of 60 or more is `'bad-epoch'`: the standard and the reference tool allow one, and this base's UTC cannot hold one.
- **Two rules of this module's own.** In a segment each state is later than the one before it, and none is before START_TIME or after STOP_TIME. The standard's text for the ephemeris lines and the reference tool require neither; the reference reader accepts files that break them.
- **Epochs.** A date that came from a text of at most nine decimals comes back as its canonical text and the same two parts; any other date comes back as the same instant within 7e-10 s (4.99e-10 measured), split at 0 h. No count of decimals returns every fraction of a day bit for bit.
- **XML is not read or written.** The CSV with inputs and sources of OE-3, and the files kept per profile, are 3B.
- **A reader that multiplies by 1,000**, as Orekit does, returns the neighbouring double for about 18 % of the numbers this writer makes; a file from such a tool, read here, is the correctly rounded value of its text, one step from Orekit's own reading in 24 % of the 656 numbers measured and never more.
- **Lines of an OPM or OEM that the module does not interpret** (the Keplerian, covariance, maneuver and user-defined values, the lines of a covariance section) are kept as text; their values are not looked into.
- **A COMMENT after the last keyword of a message** is `'keyword-out-of-place'`, as the task says of a COMMENT anywhere but before the first keyword of its block; a file from another tool that ends with a comment is refused.

## Not checked

- The standard's own example files (none is in the repository; none was copied).
- Any engine but this Node's V8 (Node 22).
- Files of the size the pre-check measured (259,201 states): none was read here; the test's files are a few hundred lines.
- The telling of W-L's session, which is made at the merge. (Added by the orchestrating session: the pull request is #313; CI run 48777905925 on `d14ccbd1`, attempt 1, every job green; the D-64 hash of that head is `f7502372ceca0ca04dbb355d560e808ddb38990ab734d40dbb49edb51027f9d2`, main's.)
- The default, heavy, fleet and browser suites (not selected).

## Added at the gate (the orchestrating session)

- A second look at the fix round found every finding addressed and nothing broken by it; the ten breaks the review had found passing every test (units glued to a number, the writer's version, USER_DEFINED order, the 255-character line, a maneuver member skipped, a COMMENT anywhere in an OPM, OBJECT_ID missing in each message, REF_FRAME_EPOCH not checked, a bracket after SOLAR_RAD_COEFF) and ruling R1 refused are each caught now.
- The gate's held-out set, from samplers of its own: 599,850 number texts (bit patterns and orbital sizes, both shifts) written and read back, every one `Object.is`, the longest 24 characters; 2,000 epoch texts of 0 to 9 decimals over the years 1 to 9999 in both forms, with and without Z, their two parts equal to ERFA `dtf2d`'s and their written text the canonical one, every one; an OEM of 3,000 states with accelerations at nine-decimal epochs written (3,013 lines, the longest 223 characters) and read back, all 30,000 numbers and 3,000 epochs `Object.is`. odm.ts did not change across the fix round, so these stand for the head.

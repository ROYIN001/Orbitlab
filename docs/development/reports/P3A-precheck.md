# Phase 3, stage 3A: the bounds of the first four engines, pre-checked

> **What this is.** The pre-check of every bound that [S20-phase3-3A](../plan/S20-phase3-3A.md) writes for its four tasks, made before any implementation exists ([HANDOVER-S20](../HANDOVER-S20.md) §5, rule 1), on 2026-12-09 and 2026-12-10 at main `ef375870`, on the owner's answer "ก." ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-09", third row). Nothing of the app changed: no file under `src`, no test, no fixture. For each task a correct implementation was written as a measuring device, in plain Python floats or in JavaScript on the base's own functions, and held to a reference (many-digit arithmetic, ERFA, Orekit, Skyfield); deliberately wrong versions were run against each proposed bound.
>
> **Who made what.** Four helpers with no part in the plan, one per task, each given the draft interface, the reference tools and the rule; their briefs and the drafts they were given are kept beside their scripts (`BRIEF.md`, `e*/INTERFACE.md`). Each handed back measurements and corrections to the draft, and the plan was written from them. The author then coded each closed form that the plan prints a second time, from the printed text and sharing no code with the helper's, and ran it (`author/`). Every script and its output: [`tests/fixtures/astro/evidence/p3a-precheck/`](../../../tests/fixtures/astro/evidence/p3a-precheck/).
>
> **Tools.** Python 3.13.18 with pyerfa 2.0.1.5, numpy 2.5.5, mpmath 1.4.1, Skyfield 1.55 and Orekit 13.1.9 (orekit_jpype 13.1.9.0, Java 21.0.13.1); Node v22.23.5 with the repository's rolldown to bundle the base. The standard's two issues were fetched from ccsds.org for reading and are not kept.

## Summary

| Task | The reference | What a correct implementation in doubles leaves | What the draft had wrong |
|---|---|---|---|
| 1, calendar | ERFA `d2dtf` and `dtf2d` | nothing: 0 of 12,000,000 comparisons differ, in any field or bit | "rounded" needed ERFA's own rule; `second` needed its formula; a round-trip bound of 1e-9 s would pass a version that truncates |
| 1, views | the base's own functions; Orekit; Skyfield for TEME | round trips 1.3e-15 relative; EME2000 3e-8 m from Orekit; ITRF 0.52 mas and 1.5e-4 m/s | the round-trip bound in metres was not met at 7,000 km; TEME cannot be held to Orekit (another definition, 31 mas away) |
| 2, Lambert | a many-digit solution judged by an exact Kepler step | arrival up to 0.26 m and velocities up to 3e-5 m/s on correct answers, by conditioning | a fixed bound in metres; the rule for the least radius on an arc (wrong on 60 of 480 arcs); a contradiction about `branch` |
| 3, relative motion | the exact linearization in 140 digits | 3.8e-15 (circular) and 3.5e-13 (elliptic) in the scaled form | the form of the bound ("each block against its largest entry" is noise over noise where a block is zero) |
| 4, OPM and OEM | the standard's text; Orekit's reader and writer | numbers and epochs of at most nine decimals come back bit for bit | "the reference reads them bit for bit" (it multiplies by 1,000: one step off in 18 %); the standard allows 16 digits and 37 % of doubles need 17 |

## 1. Task 1: the calendar and the views (`e0/`)

**The calendar.** The plan's steps are ERFA's `jd2cal`, `d2tf`, `d2dtf`, `cal2jd` and `dtf2d`, operation for operation, for a scale without leap seconds.

- In plain Python floats: 200,000 seeded instants over 1900 to 2100 in six splits of the two-part date, decimals 0 to 9: 12,000,000 comparisons, no field differing from `d2dtf('TAI')` and no bit from `dtf2d('TAI')`. In JavaScript on Node: 603,840 comparisons and 50,000 texts, none differing. The day algorithm alone against Python's `datetime` for every day of the years 1 to 9999.
- Three things the draft did not say and the last bit depends on: the fraction of a day must be split from (a, b) by ERFA's compensated sum (forming a + b first fails 45 % of comparisons); `second` is (s·10ⁿ + f) / 10ⁿ (s + f / 10ⁿ differs in the last bit in 0.94 %); the fraction of a day is (60·(60·hour + minute) + second) / 86400 in that order (hour/24 + minute/1440 + second/86400 differs in 27 to 37 %).
- "Rounded" is ERFA's rounding of a double that is within 0.015 of a unit of the exact value at nine decimals: 471 of 200,000 instants round differently from exact arithmetic. Expected values come from ERFA.
- The text and back, `isoOf(parseIso(text), n)`: exact for n = 0 to 10 (0 of 2,019,200 texts at 0 to 9), failing from 11. The instant and back at nine decimals: 5.18e-10 s, half a unit of the last decimal plus rounding. The draft's 1e-9 s holds and would pass a truncating version on 99.5 % of instants; 7e-10 s fails it on 22 %.
- Wrong variants, of 3,840 hand comparisons: 1900 as a leap year fails 960; truncation, a carry that stops at the minute, and a date that does not advance fail 1,344 each.

**The views.** Composed from the bundled base in a stand-in, as the interface text defines them.

| Case | Measured worst | Bound in the plan | What a wrong version gives |
|---|---|---|---|
| there and back, EME2000, TEME, ITRF (2,600 seeded states, 6,600 to 45,000 km) | 1.18e-15 of \|r\|, 1.34e-15 of \|v\| | 1.5e-14 | frame bias not undone 4.6e-9; no ω × r 57 m/s |
| EME2000 against Orekit (294 states) | 3.0e-8 m, 5.5e-12 m/s | 5e-7 m, 1e-10 m/s | no bias 0.164 m; transposed 0.33 m |
| ITRF position against Orekit | 0.524 mas | 2 mas (9.7e-9 of \|r\|) | transposed 7e5 mas |
| ITRF velocity against Orekit | 1.51e-4 m/s | 1.5e-3 m/s | no ω × r 72 m/s |
| geodetic point against Orekit | 2.5e-9 rad, 5.2e-5 m | 9.7e-9 rad, 5e-4 m | point taken before the pole 318 mas |
| TEME against Skyfield (the existing fixture) | 2.14e-2 m | 0.2 m | sidereal time of 2000: 0.98 m or more |
| components along the orbit's axes against Orekit's QSW | 5.3e-16 of \|d\| (3.8e-16 against 50 digits) | 1e-14 | along the velocity: 1e-3 to 1 of \|d\| |

- The round trip's 1.2e-15 is the base's matrices, which are orthogonal to 1.3e-15 (shown in exact rational arithmetic), plus rounding. The draft's bound in metres (1e-8 m and 1e-11 m/s at 7,000 km) was missed in velocity by TEME.
- ITRF: the 0.52 mas is PF-16's, the two tools' precession and nutation; Orekit also applies the celestial pole offsets, which the base does not take. The velocity differs because Orekit carries the rate of precession and nutation and the length of day, and the base's `gcrfToItrfState` carries neither.
- **TEME: Orekit's is another frame.** It is within 0.005 mas of the 1976/1980 true equator without corrections; the base's is within 0.39 mas of Skyfield's and of a construction from ERFA's 2006/2000A functions. They differ by 30.8 mas, 6.3 m at geostationary radius. Against Orekit a TEME built with the sidereal time of 2000 is 3.5 to 72 mas off, so no bound has both a margin and teeth. The plan holds TEME to Skyfield.

**The author's check** (`author/check_e0.py`): the plan's steps 1 to 10, 13 and 14 coded again from its text (not the texts of steps 11 and 15 to 17, nor the refusals of step 12): 2,000,000 comparisons with ERFA over 1900 to 2100 in five splits at decimals 0, 3, 6 and 9, none differing.

**Not checked:** a TypeScript implementation (none exists); ERFA built other than as the x86-64 pyerfa wheel; times of day outside 1900 to 2100; the second tool's agreement at instants other than the 73 hours from 2024-03-20; the NaN guards of the views beyond a few cases.

## 2. Task 2: Lambert (`e1/`)

**The measuring device.** A solver in plain Python floats by Izzo's formulation, in four configurations (Householder iterations or bisection; a plain or an exact cross product); "correct" below is the worst of the four. Its answers were flown by the many-digit Kepler step and by the base's own `keplerUniversal` in Node.

**The sets.** The first pre-check's catalogue, regenerated byte for byte (416 answers that the interface can ask); 6 heliocentric problems; 5 geometries at 23 times round a minimum time; and a seeded sample of 360 problems (806 answers) that no bound was fitted to. In all 1,354 answers. The many-digit answers miss r2 by 3.7e-37 m at most under the independent Kepler step.

**Arrival.** The draft's idea of one sensitivity times a step of a double did not survive the sample (one slot needed 34.9 of it). The cause is in the doubles: the time equation is matched to a few steps, in which the craft moves |v2|·dt of a step. And `keplerUniversal` loses about max(r)/|a| digits on a hyperbola. With sd as the plan defines it:

| Quantity | Worst over the 1,354 |
|---|---|
| the best double there is (the many-digit v1 rounded), flown exactly: its miss | 2.4e-2 m (0.75 mm in the catalogue) |
| a correct answer flown by `keplerUniversal` | 0.26 m (6.9 mm in the catalogue), 4.82·sd |
| the bound, 64·sd | from 4.2e-8 m to 48 m, median 6.7e-5 m |
| a fixed 1 mm | fails 143 of the 1,354 |

**Velocities.** A few steps of a double away from 0°, 180° and a minimum time; near a minimum time the error grows as about 3/√(dt/minimumTime − 1), to 2e8 steps at one step from it; near 180° with a plain cross product, as 1/sin of the angle. With the stored condition numbers the scale u·(|v| + cond) holds every one of the 1,354 at 1.85 or less, with nothing left out; the bound is 32 of it.

**The rest.**

| Case | Measured worst | Bound |
|---|---|---|
| the least time of a revolution count (2,582 pairs) | 3.07 steps, relative | 64 steps |
| status and count, more than 1e-13 from a minimum time (748 problem-ways) | equal to the many-digit ones | equal |
| the same within one step of it | differs in 5 of 81; the status differs only within 0.63 of a step; 8 answers `'ok'` where none exists, each arriving within 2.3e-7 m | either status, with three consistency rules; no violation in 2,212 calls |
| the closed form for x (2,450 answers, many digits) | 4.7e-40; `'left'` smaller in all 778 pairs | strict order |
| the same in doubles, angles of 0.01° or more | 8.6e-9 against a smallest gap of 1.63e-3 | strict order |
| the least radius on the arc, from the fixture's velocities, where it is 0.001 of min(\|r1\|, \|r2\|) or more | 1.1e-14 relative | 1e-12 |
| the audit's 64 rows above the surface, flown by `keplerUniversal` | 215 times inside 1 m and 1 mm/s | S14's 1 m and 1 mm/s |

- **The draft's rule for the least radius was wrong.** "The arc passes periapsis when the radial velocity is negative at r1 and positive at r2" misses the arcs that pass both apsides: 60 of 480 zero-revolution arcs, 8 of the audit's 48 null rows among them. The corrected rule is in the plan.
- **The audit's rows.** 12 have a cross product of exactly zero (the rows at 0°). The 12 written as 180° do not (r2.y is 8.67e-10 m): they are solved, 8 above the surface and 4 below. Of the 108 rows with an answer, 44 pass below 6,378,137 m, 16 of which the app's solver answers today.
- **Four rows are not held by S14's fixed check:** 60 s the long way at 1e-6° to 1°, arcs within 0.3 m of the centre, where `keplerUniversal`'s own error is 1.4e-4 m/s (the same v1 under the many-digit step: 9e-11 m/s), 6.9 times inside 1 mm/s.

**Wrong variants** (answers failing, all sets):

| Variant | Arrival | Velocities | Minimum time | Count or status |
|---|---|---|---|---|
| the two branches swapped | 0 | 820 | 0 | 0 |
| the way ignored | 0 | 561 | 1,050 | 23, 22 |
| a fixed Earth mu | 1,136 | 1,102 | 2,582 | 94, 264 |
| v2's radial sign flipped | 0 | 1,342 (v2) | 0 | 0 |
| the minimum time of N for N + 1 | 0 | 0 | 2,582 | 580, 620 |
| one or more revolutions answered with the zero-revolution orbit | 0 | 874 | 0 | 0 |

Arrival alone catches one of the six. A fixture of the audit's rows alone would pass a fixed mu: they use the app's value.

**The author's check** (`author/check_e1.py`): the closed form for x against the catalogue, 820 answers, 4.9e-39; the corrected rule for passing periapsis against the time from periapsis by the classical anomalies in many digits, 348 arcs, differing on none.

**Not checked:** a TypeScript implementation (`Math` functions may differ from Python's in the last bit); velocities for more than three revolutions; centres other than the Earth, the Sun and the Moon; the 1 + q factor of sd is measured over 148 hyperbolic answers, not derived; speed and iteration counts.

## 3. Task 3: relative motion (`e2/`)

**The reference.** The exact linearization: central differences of two exact Kepler steps at 140 to 150 digits, displaced by 1e-40 m and 1e-43 m/s. A step 1e5 times larger moves it by 5.4e-75; the inertial matrix behind it is symplectic to 9.2e-78; the group property holds to 9e-84; the Kepler step by two methods agrees to 8.6e-142.

**The closed forms.** Clohessy–Wiltshire as the plan prints it: all 36 entries, 3.3e-87 over 32 cases. The eccentric form: Yamanaka and Ankersen's solution as the helper recalled it (the paper was not consulted) equals the reference to 1.3e-83 over 1,320 cases; the form the plan prints is the same solution with its two periodic parts turned by the start anomaly, so that it needs e cos θ0 and e sin θ0 only, computes no anomaly and divides by nothing that vanishes on a circle; it also equals the reference to 1.3e-83, and a second literal coding of the printed formulas to 3.7e-83. For e = 0 it is Clohessy–Wiltshire term by term.

**In doubles** (Python floats, and JavaScript on the base's `keplerUniversal` and `rswBasis`; 1,650 elliptic and 48 circular cases, n·dt from 1e-6 to 10π, e to 0.9, the Earth and the Moon):

| Case | Measured worst | Bound |
|---|---|---|
| Clohessy–Wiltshire, form S | 3.8e-15 | 1e-13 |
| the eccentric matrix, e ≤ 0.728312, form S | 3.5e-13 | 1e-11 |
| the same at e = 0.9 | 1.17e-11 (the base's Kepler step: the target 4.5e-5 m off after five revolutions) | 5e-10 |
| the eccentric matrix against Clohessy–Wiltshire, a circular target from a state | 9.3e-14 | 1e-12 |
| `relativeState` against many digits | 3.6e-16 of the separation | 4e-15 |
| `absoluteState`, and the round trips | 1.26 and 1.57 steps of a double | 16 steps |
| `relativeKepler`, e ≤ 0.1 / e = 0.728312, to five revolutions | 1.6e-6 m / 5.1e-5 m | 2e-5 m / 5e-4 m |

- **The draft's form of bound was ill-posed.** For a circular target after whole revolutions the block that gives rates from positions is exactly zero, and "against the block's largest entry" divides noise by noise (ratios up to 19); for n·dt = 1e-6 entries cancel and the ratio is 2.65e-8 for a correct matrix. Form S (time in units of 1/n; each block against the larger of 1 and its largest entry) has neither fault.
- The eccentric matrix against Clohessy–Wiltshire differs by about 6·n·dt·e for a small e (1.9e-6 at e = 1e-8 after five revolutions): the case holds for a circular target and says nothing about a nearly circular one.
- Accuracy falls towards e = 1: 9e-10 at 0.99 and 7e-7 at 0.999 after five revolutions (a small sample).

**Wrong variants** under the matrix bounds: the frame turned the other way, rates taken as the inertial difference, and the radial and along-track axes swapped each fail all 1,698 cases, by 1e-7 or more; the two `2s` entries flipped fails all but whole revolutions of a near-circular target (40 of 48 and 1,602 of 1,650); mean motion in place of the true-anomaly rate fails every case with e ≥ 0.01 except one span; a fixed Earth mu fails every Moon case (24 and 800). A round trip of the coordinates catches none of the three convention errors, at 4e-9 m: the conventions are held by fixture values.

**What the linear model leaves out** (many digits; position, metres; a start at perigee; after a quarter, one and five revolutions):

| Target | Start state | The eccentric matrix | Clohessy–Wiltshire |
|---|---|---|---|
| circular, 6,778 km | 10 m radial | 1.6e-4, 0.011, 0.26 | the same |
| | 1 km radial | 1.6, 110, 2,600 | the same |
| | 1 km along-track | 0.34, 2.8, 14 | the same |
| | 50 km cross-track | 620, 3,500, 17,000 | the same |
| e = 0.1, perigee 6,778 km | 10 m radial | 2.4e-4, 0.020, 0.49 | 15, 160, 820 |
| | 1 km radial | 2.4, 200, 4,900 | 1,500, 16,000, 82,000 |
| e = 0.728312, perigee 6,778 km | 10 m radial | 6.1e-3, 13, 330 | 670, 17,000, 86,000 |
| circular, 42,164 km | 10 m radial | 2.6e-5, 1.8e-3, 0.042 | the same |

The whole table (360 rows, with a start at 135° as well) is `e2/raw/c5_table.txt`. `relativeKepler` in doubles reproduces it within 1.6 % at 10 m and 1e-6 at 1 km: its noise is 1.5e-6 m or less for a circular target at 42,164 km and 5.1e-5 m at worst (e = 0.728312, five revolutions), because the two Kepler steps err alike. Below about 1 mm a tool should print "under 1 mm".

**On the fixture's own cases** (`e2/fixture_cases.py`, `e2/fixture_measure.mjs`; made after a reader found slots of the plan's fixture that the grid above did not hold). The 680 cases of the plan's Step 1 were built from its text; formulas (1) to (10) equal the exact linearization at every one of the 368 matrix cases to 1e-82. JavaScript on the base, against them:

| Row of the plan's table | Measured worst | Bound | Inside by |
|---|---|---|---|
| Clohessy–Wiltshire (48) | 3.8e-15 | 1e-13 | 26 |
| the eccentric matrix, e ≤ 0.728312 (312) / e = 0.9 (48) / backwards (8) | 4.9e-13 / 8.3e-12 / 2.2e-15 | 1e-11 / 5e-10 / 1e-11 | 20 / 60 / 4,500 |
| the eccentric matrix against Clohessy–Wiltshire (48) | 1.15e-13 | 2e-12 (was 1e-12: 8.7) | 17 |
| `relativeState`, position and rate (120) | 3.0e-16, 2.6e-16 | 4e-15 | 13, 16 |
| `absoluteState`, position / velocity, steps | 0.50 / 2.23 | 16 / 64 (was 16: 7.2) | 32 / 29 |
| round trips, position / velocity or rate, steps | 1.50 / 3.40 | 16 / 64 (was 16: 4.7) | 11 / 19 |
| `relativeKepler`, position, e ≤ 0.1 / e = 0.728312, four families (144) | 8.1e-7 m / 9.5e-7 m | 2e-5 m / 5e-4 m | 25 / 530 |
| `relativeKepler`, rate, the same | 1.35e-10 m/s / 9.0e-11 m/s | 2e-9 m/s / 2e-7 m/s (new) | 15 / 2,200 |

The velocity figures over 2 steps are the Moon's cases at a separation of 1,000 km, whose rate of 1 km/s is of the size of the target's own speed. Wrong versions on these cases: a fixed Earth mu inside `relativeKepler` alone fails all 72 Moon cases, by 150 m or more, and passes the 72 Earth ones; the rate of `relativeKepler` formed as the inertial difference passes every position assertion (the first text's only one) and fails all 144 rate assertions; the two `2s` entries flipped fails 32 of 48, passing at n·dt of π, 2π, 4π and 10π; mean motion in J fails every case with e ≥ 0.01 (264) and none with e ≤ 1e-8; `cwMatrix` without a branch for a zero span gives −0 at [1][3], [4][0], [4][3] and [5][2].

**The author's check** (`author/check_e2.py`): formulas (1) to (10) and the Clohessy–Wiltshire matrix coded again from the plan's text, against an exact linearization also coded again: 432 cases (three centres and sizes, six eccentricities to 0.9, four start anomalies, five spans forward and one backward), 9.0e-74 and 4.7e-74.

**Not checked:** the paper itself; spans beyond five revolutions; bounds above e = 0.9; hyperbolic targets in doubles; the table for the Moon.

## 4. Task 4: OPM and OEM (`e7/`)

**The standard and the reference.** CCSDS 502.0-B-3 (and 502.0-B-2 for version 2) for the keywords, their order and the forms of a line, a number and an epoch; Orekit 13.1.9's reader for what another tool accepts, keyword by keyword (each removed, repeated and moved; tables in `e7/raw/keywords.txt`). The reference reader is lax: it accepts a missing CREATION_DATE or ORIGINATOR, keywords in any order within a block, a repeated keyword, version 4.0, states out of order or outside the segment's span, a seconds field of 60, `[m]` for `[km]` (converted), `Infinity`. It is stricter in four places: MASS with any spacecraft keyword; an unknown TIME_SYSTEM; a byte-order mark; two segments in different time systems. So most error codes rest on the standard's text, and two (`'not-ascending'`, `'outside-segment-span'`) on neither: they are this module's own.

**Numbers.**

| What | Result |
|---|---|
| the plan's rule, written and read: 1,000,000 seeded doubles and 44 edge forms, shifts 3 and 0, in Python and in Node | 0 differ; the two languages write the same text |
| the dividing way (x / 1000 written, × 1000 read) | 18,187 of 1,000,000 do not come back (1.58 % of orbital-size values, one step) |
| 15 significant digits / 16 | 839,606 / 36.75 % do not come back |
| how Orekit forms metres from a file's km | the text's double times 1,000, in 335,529 of 335,529 numbers |
| Orekit reading this rule's files | the written double in 82 %; one step off in 17.9 % |
| Orekit reading its own files | one step off in 1.6 % |
| this rule reading Orekit's files | the correctly rounded value in 335,529 of 335,529; one step from Orekit's own reading in 17 to 18 %, never more |

- The draft said the reference would read this module's files bit for bit. It cannot: it multiplies. The dividing way would agree with Orekit more often (98.4 %) and with itself less; the plan takes the exact round trip, knowingly.
- **The standard's 7.5.6 and 7.5.7 allow 16 digits.** 36.7 % of doubles need 17 for the shortest text that reads back, and Orekit writes 17. This was question 14 for the owner, who chose 17 digits on 2026-12-10 ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-10").
- The longest text of the rule is 24 characters, so an OEM line with nine numbers and a nine-decimal epoch is 254 characters at most, the standard's limit (7.3.2). A tenth decimal would pass it.

**Epochs.** Texts of at most nine decimals (and ten) come back as the same text and the same two parts: 0 of 300,000 differ. No count of decimals returns every fraction of a day: 16.47 % of the doubles in [0, 1) are produced by no seconds-of-day double. Any other two-part date comes back within 5.18e-10 s. Orekit keeps a seconds field of 60 on 2016-12-31 in UTC; this module refuses one.

**The mock** is 242 lines of code in Python, about 426 of TypeScript at the repository's density. All 24 broken files get their code from it; all eight wrong variants fail a case (km as metres, columns swapped, the day of the year off by one, 15 digits, states accepted out of order, units taken as part of a number in two ways, the dividing way).

**Large files.** 259,201 states (30 days at 10 s): 34.5 MB, the longest line 141 characters; per-line work in Node 0.87 s with 115 MB of heap; Orekit 1.7 s.

**Terms.** ccsds.org carries, on its pages, "reasonable reuse of materials published in CCSDS documents is permitted with attribution, and reprint permission can be provided in writing for those organizations that require formal permission statements". The standard's PDF carries no statement. No example of the standard was copied; every sample was made here.

**The author's check** (`author/check_e7.mjs`): the plan's number steps coded again from its text in JavaScript: 1,999,558 texts written and read at shifts 3 and 0, none differing; the longest 24 characters; the dividing way fails 1.69 % of 500,000.

**Not checked:** XML; a keyword table for version 1.0; any JavaScript engine but V8 (`toExponential` gives the shortest digits there in 1,000,044 cases; ECMAScript recommends, and does not require, the closest shortest string); the calendar functions of Task 1 themselves (mocked, and held to ERFA on 200,000 cases); Orekit's strict-compliance setting beyond three cases.

## 5. What could make this wrong

- **The measuring devices are not the product.** Each bound is what a correct implementation in another language leaves. V8's `sin`, `cos` and `acos` may differ from Python's in the last bit; the margins (ten times or more, except where a result is exact) are there for that.
- **One machine, one run each,** except Task 3's chain and Task 2's, which were run twice with identical output.
- **The helpers' work was read, not re-derived.** What the author checked independently is each closed form the plan prints; the measurements themselves (the tables above) are the helpers'.
- **The plan's fixtures are smaller than the sets measured** (so that no fixture passes 1 MB). For Tasks 1, 2 and 4 each bound was measured on a superset of the fixture's kind of case, not on the fixture's own cases, which do not exist yet; for Task 3 the fixture's own cases were then built and measured (§3), after a reader found slots the grid had not held, and three bounds moved. A reference author who meets a slot outside a bound stops and reports.
- **No reader with no context has read this report.** Four tried the plan's tasks, one each; what they found (48 points, nine that blocked) and how it was answered is in the plan's status. Two of their findings corrected figures of this report (the components against Orekit; which steps the author's calendar check covers).

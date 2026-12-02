# S20 audit follow-up (packages PA-T, PA-R, PA-P, PA-D). Work plan

> **Status: written 2026-12-02 by the follow-up session (`session_01JPSDq8ApGACz8QhZyrvusX`); authorized by the owner the same day** ("1.ใช่ 2.ใช่ 3.ทำ"; [DECISIONS](../../DECISIONS.md), "Decided 2026-12-02"). It carries the findings of [physics-audit-2026-12-02.md](../reports/physics-audit-2026-12-02.md) that are not W-L's. It is run as [HANDOVER-S20](../HANDOVER-S20.md) §4 says (seats, pre-checks, gate) under [S20](S20-physics-foundation.md) §7, §8 and Appendix A. Where this text and code or GitHub disagree, code and GitHub are right; where it and DECISIONS disagree, DECISIONS is right.

## สรุปสำหรับเจ้าของ

- **สี่ชุดงาน:** PA-T (เทสต์และกฎ ไม่ขยับตัวเลขบนเว็บ), PA-R (ค่าอ้างอิงอิสระของแรงต้านอากาศ NRLMSISE-00 และอายุวงโคจร), PA-P (แก้ตัวคำนวณวิถี: C1 และ I4 ชุดเดียวที่ขยับตัวเลขบนเว็บ ต้อง merge ก่อน W-L เริ่ม), PA-D (เอกสารและสรุปให้เจ้าของ)
- **ผลตรวจล่วงหน้าของ C1 (§3):** การแปลง osculating→mean อย่างเดียวไม่พอ วิธี mean-element ยังคิดแรงต้านบนวงรีเฉลี่ยซึ่งอยู่คนละความสูงกับวงโคจรจริงถึง 10 กม. (ขึ้นกับความเอียง) และก้าวเวลาเป็นอันดับหนึ่ง เมื่อแก้ทั้งสามจุด วิธี mean ห่างจาก Cowell 0.3 ถึง 1.3 % ที่สี่ความเอียง (วันนี้ 12 ถึง 25 %) และไม่ขึ้นกับตำแหน่งในวงโคจรอีก
- **ตัวเลขที่จะเปลี่ยนบนเว็บ (PA-P):** อายุวงโคจรแบบ mean ทุกกรณี (สั้นลงราว 17 ถึง 20 % ที่ความเอียงต่ำ ถึงยาวขึ้นราว 8 % ที่ sun-synchronous สำหรับวงโคจรออกแบบ), ผลทำนาย re-entry, ค่า ballistic ที่ fit ได้, ค่า drag make-up และค่าตรวจซ้ำของงานออกแบบที่บันทึกไว้ก่อนหน้า คุณจะได้ตารางก่อน/หลังหนึ่งตารางเพื่อเซ็น
- **ตาราง Earth orientation:** ตามคำตอบของคุณ ที่ระดับวิศวกรเครื่องมือทุกตัวของ Orbit และ Build ที่เรียกตัวคำนวณวิถีจะใช้ตาราง ส่วนเฉลยของบทเรียนและการตรวจซ้ำคงค่าศูนย์ไว้เพื่อให้ได้เลขเดียวกันทุกเครื่อง (การอ่านนี้จะถามคุณอีกครั้งพร้อมตาราง)
- **สิ่งที่จะมาถึงคุณพร้อมตาราง:** เพดานขนาด (เหลือที่ว่าง 0.6 kB จึงต้องขอเพิ่มแน่นอน), ถ้อยคำของช่อง `life.f.j3j4` (M2), และงานออกแบบที่บันทึกไว้เดิมจะตรวจซ้ำแล้วขึ้น "differs" ที่อายุวงโคจร

---

## 1. Scope

| Package | Findings | Moves a number on the site | Moves main's D-64 hash | Branch |
|---|---|---|---|---|
| PA-T | I1, I7 (the standard atmosphere), M1, M4 (the test and the stated limit), M7 (the test) | no | no (to be confirmed with the script in its pull request) | `claude/s20-pa-t-s1` |
| PA-R | I2, I3; the independent lifetimes PA-P is judged on | no | no (same) | `claude/s20-pa-r-s1` |
| PA-P | C1, I4, M7's stale comments, M5 and M6 as statements; M2 and M8 as figures and a proposal for the owner | yes: one re-baseline under S20 Appendix A | yes | `claude/s20-pa-p-s1` |
| PA-D | I5, I6 (a one-page summary for the owner), I8 | no | no | with PA-P's records |

Not in scope: everything [the audit record](../reports/physics-audit-2026-12-02.md) §4 gives to W-L or OE-4; M3 (flags in `src/astro/base/time.ts`) and any change of code for M4, which wait until W-L has merged because W-L's plan cites that file line by line and no result on the site depends on them; the duplicated constants of M7, which S20-WL leaves for later ("the constants that have two values today").

**Order.** PA-T and PA-R touch tests only and run beside each other. PA-P's Task 1 (its checks) starts at once; its merge is the one W-L waits for. After PA-P has merged the owner is told plainly, and W-L's session is told that `src/astro/propagate/front.ts`, `lifetimes.json` and `tests/eo-phy-6/ref/propagator.json` have new content on main. The investigation of what is left of the lifetime bias and the re-entry default (the audit record's §3) starts after PA-P and PA-R, on their numbers; what of it would change a hashed file after W-L is released waits for W-L's merge.

## 2. PA-T: tests and rules (reference author: middle tier; reviewer: large tier)

No file under `src` changes. A case that fails on today's code is a finding: it is not loosened and not made to pass; it is pinned by name as a known miss with the measured figure (S20 Appendix A, step 5) and reported.

| Item | File | What |
|---|---|---|
| I1 | `tests/integrator-convergence.test.ts`, the case "the eighth-order pair (DOP853) answers to its tolerance" only | The speed is set with the field's GM (`EGM2008_20.gm` of `src/astro/base/egm2008-20.ts`), which is the propagator's. The run is `propagateCowell` of `src/astro/propagate/core.ts` with a field of degree 0, over 43,200 s from a = 7,000 km, i = 0.9 rad, at tolerances 1e-8, 1e-10, 1e-12 and the default; the end state is compared in **position and velocity** with `keplerUniversal` of `src/astro/base/kepler.ts` at the same GM (exact to 2e-6 m a day against 90 digits, PF-15). Bounds: each tolerance's position and velocity error at no more than three times the value the author measures once, rounded up to one digit, the measured values written beside them; the errors strictly falling from 1e-8 to 1e-12; error(1e-8) / error(1e-10) at least 10. The semi-major axis stays asserted, at three times its measured error. The audit measured 5.02e-2, 2.81e-4 and 1.61e-6 m in the semi-major axis; if the author's figures are not of that size it stops and reports |
| I7 | new `tests/atmosphere-standard.test.ts`; `tests/fixtures/atmosphere/make_ussa76.py`, `ussa76.json` | `atmosphere(h)` of `src/physics/atmosphere.ts` against the US Standard Atmosphere 1976 from 0 to 86 km: every kilometre of geometric height and the seven layer bases. The fixture is written by a Python script that evaluates the standard's defining equations (NOAA-S/T 76-1562: the layer table in geopotential height, g0 = 9.80665, r0 = 6,356,766 m, R* = 8,314.32, M0 = 28.9644) without reading the app's code, and that checks itself against the standard's own printed layer-base temperatures and pressures before it writes. Bounds, fixed before the app is run: temperature 0.01 K, pressure and density 1e-4 relative. Python's standard library is enough; no package is installed |
| M1 | `scripts/verification/change-map.json`, `tests/verification/change-map.test.mjs` | The `orbit` and `astro-propagate` rules gain the unit files that run the propagator and are not selected today: `tests/case-worksheets.test.ts`, `tests/case-lessons.test.ts`, `tests/design-lesson-example.test.ts`, `tests/design-authoring.test.ts`, `tests/instructor-mode.test.ts`, `tests/structure-handoff.test.ts`, `tests/workspace-legacy-readers.test.ts` ([PA-callers](../reports/PA-callers.md) §5); the two lists stay equal. A new case follows the imports of every file under `src/astro/propagate` into `src/astro/base` and holds the rule's hand-listed base files equal to that closure |
| M4 | `tests/astro-frames.test.ts` | A case for the velocity of `gcrfToItrfState` at 42,164 km beside the one at 7,000 km, against the centred difference of the fixture's own chain, with the bound written as 1.5e-11 s⁻¹ times the radius (the audit measured 7.3e-5 m/s at 7,000 km and 4.4e-4 m/s at 42,164 km, which is 1.04e-11 s⁻¹). The limit is stated in `docs/PHYSICS.md` by PA-P; no code changes |
| M7 | `tests/astro-time.test.ts` | `taiMinusUtc` at eight instants (two in the drift years, two each side of the leap seconds of 2015-07-01 and 2017-01-01, two ordinary days), each given in five splits of the same date (`{jd, 0}`, `{0, jd}`, `{2400000.5, mjd}`, `{floor + 0.5, rest}`, an odd split such as `{jd − 1234.56789, 1234.56789}`): equal to ERFA's value of the fixture `tests/fixtures/astro/time/` within what the split can carry (1e-9 s; an instant closer to a step than a split can resolve is not used) |

Hand-off: the changed test files run once each, `npm run typecheck`, `node --test tests/verification/change-map.test.mjs`, and `node scripts/verification/d64-hash.mjs` printed beside main's. The report is `docs/development/reports/PA-T-tests.md`; the fragment `changes/claude-s20-pa-t-s1.md`.

**Review focus.** Could a wrong integrator, atmosphere or leap-second table pass each new case: the reviewer breaks one DOP853 coefficient in its eighth digit, one layer's lapse rate by 1 %, and one leap-second row, one at a time, and says which cases fail.

## 3. PA-P: the propagator batch

### 3.1 What the pre-check found (2026-12-02, main `4f8c52f7`)

Script and output: `tests/fixtures/astro/evidence/af-c1/` (`c1_precheck.test.ts.txt`, `c1_precheck.out.txt`). A 400 km circular orbit (100 kg, 1 m², C_D 2.2, ECSS moderate, the field to degree 20 and drag), lifetimes in days; the comparison's truth is the app's Cowell run from the same state.

| Inclination | Cowell | Mean today | B: mean from averaged elements | C: B with the short-period radius in the drag | C with a midpoint step |
|---|---|---|---|---|---|
| 0.5° | 135.2 | 168.2 (+24.5 %) | 167.4 (+23.8 %) | 137.1 (+1.4 %) | 135.6 (+0.3 %) |
| 28.5° | 144.8 | 174.5 (+20.6 %) | 167.1 (+15.5 %) | 146.9 (+1.5 %) | 145.6 (+0.6 %) |
| 51.6° | 160.0 | 183.7 (+14.8 %) | 164.7 (+2.9 %) | 162.5 (+1.6 %) | 161.1 (+0.7 %) |
| 98° | 154.0 | 171.8 (+11.6 %) | 142.4 (−7.5 %) | 157.1 (+2.0 %) | 156.0 (+1.3 %) |

At 51.6°, C from five points of one revolution is 162.5 days at each (today: 145 to 184). Three defects, not one:

1. **The state's nature** (C1 as the audit found it). The mean method takes the given state's osculating elements as mean: up to ±6 km in the semi-major axis at 400 km.
2. **The mean ellipse is not where the orbit is.** The drag is sampled on the Kepler ellipse of the mean elements. Under J2 the orbit's radius differs from that ellipse by first-order short-period terms whose average is not zero: for a near-circular orbit −(3/4)·J2·(R²/a)·(3cos²i − 1), which is −9.7 km at the equator, −0.8 km at 51.6° and +4.6 km at 98° for a = 6,778 km, plus (1/4)·J2·(R²/a)·sin²i·cos 2u. One scale height is about 60 km there. This holds for every caller of the mean method, mean states included.
3. **The step is first order** in the decay: +0.9 % at 51.6°. A midpoint step removes it at the same loss per step.

### 3.2 The design

- **`PropagationOptions.state: 'osculating' | 'mean'`, required.** `'osculating'`: `r0`, `v0` are a physical state. `'mean'`: they are a Kepler state that only carries mean elements (first-order Brouwer mean elements under the field's J2). The mean method converts an osculating state to mean elements before it starts; the Cowell method converts a mean state to the osculating state of the same instant before it starts. The matching pairs run as today.
- **One first-order J2 theory** in a new module `src/astro/propagate/short-period.ts`, with the field's GM, radius and J2: `oscFromMean(el)` (mean elements to the osculating state at the same mean anomaly, Brouwer's first-order short-period terms in a form without the small-eccentricity and small-inclination singularities, for every e < 1), `meanFromOsc(r, v)` (its inverse by fixed-point iteration to 1e-3 m), and `radiusShortPeriod(el, E)` (the radial term alone). Each takes the J2 it uses as a last argument that defaults to the field's, which the checks need. The implementer derives it from Brouwer (1959) or Lyddane (1963) and cites the equations; nothing is copied from a library.
- **`dragRates` samples the density where the orbit is:** each point of the quadrature is moved along its radius by `radiusShortPeriod`. Its other terms are unchanged.
- **The mean method's step is a midpoint step.** The step's loss fraction is then chosen by a rule fixed here: the largest of 0.5 %, 1 % and 2 % for which every lifetime of the acceptance set is within 0.1 % of the value at a quarter of that fraction.
- **Each caller says what it hands over** ([PA-callers](../reports/PA-callers.md) §1, §2). Mean: `meanStart` (near-circular re-entry, the ballistic fit), `lifetimeAt`, the design request (`designLifetimeRequest`, `lifetimeNow`), `dragMakeupPerYear`. Osculating: SGP4's output (eccentric re-entry), a flight's end state. `LifetimeRequest` gains `state`, required. `OrbitHandoff` gains `elements?: 'mean' | 'osculating'`, optional so that a stored hand-off without it still reads; one function gives the nature of a hand-off without the field: osculating when it names a mission or a vehicle (a flight), mean otherwise. The format version does not change (a reader that does not know the field ignores it); if the implementer finds that it must, it stops.
- **The playground** carries how its orbit came in. An orbit from a preset, typed fields, the repeat tool, a design or a Thai satellite's set is mean. An orbit from a flight's end state or from the sky is osculating at the instant it came in: for the lifetime dialog the playground converts that entry state once with `meanFromOsc`, carries those mean elements to the playground's time by its own motion, and hands them over as mean. Editing the elements or adopting a manoeuvre plan makes the orbit mean, as typed. What the playground itself shows does not change.
- **Earth orientation (I4; the owner's "3.ทำ", and of the same day "ถ้าเป็นระดับวิศกรมห้ใช้ทุกที่เพราะว่าจะให้ค่าที่ใกล้เคียงของจริงมากที่สุดครับ").** At the Engineer level every Orbit and Build tool that runs the propagator or its drag passes the table when the page holds one, and loads it through the page's data provider first where it has one: the re-entry prediction and its ballistic fit (`reentry.ts`, `reentry-job.ts`, `ballistic.ts`), the lifetime dialog, the lifetime-to-altitude search, the satellite bench's lifetime and the drag make-up (`dragMakeupPerYear` gains the table as a parameter). The table's plain data crosses to a worker in the request and is wrapped there by `eopAt` of `src/astro/base/time.ts`. Below the Engineer level the same tools run as today. **The lesson key, the worksheets' stored numbers and the re-check keep zero orientation at every level**, stated as a convention in `docs/PHYSICS.md`: they fix their date and activity so as to give the same number on every machine, and the table is refreshed with each deploy; the table moves a lifetime by at most 6.8e-3 %. Task 3's implementer first reports, before it changes anything, how each of those call sites learns the level (the inventory did not establish it); a site that cannot learn it without a change outside this plan's files is reported and left at zero. This reading goes to the owner with the re-record table.
- **Documents in the same pull request** (Appendix A, step 9): `docs/PHYSICS.md` (the mean method's theory and its measured agreement with Cowell; M4's limit and date range; M5: the field is tide-free and no tide is modelled, with the size; M6: the three height definitions), `docs/VALIDATION.md` (rows for PF-16 and the lifetimes, I8), the stale comments of M7.

### 3.3 Acceptance, fixed before any implementation

The reference is the app's Cowell core, which shares no code with the mean method or the new module; PA-R ties that core's drag to an independent implementation.

| # | Case | Bound | Today |
|---|---|---|---|
| P1 | `oscFromMean` against one drag-free revolution of the Cowell core under J2 alone (a field of degree 2, order 0), started at the osculating state the module gives for the mean elements: the position at 24 instants, where the theory's side is `oscFromMean` of the mean elements carried to each instant by the first-order secular rates of the mean anomaly, the perigee and the node, which the test writes out itself. Orbits: a from 6,600 to 8,000 km and 26,560 km; e 0, 0.001, 0.02, 0.1, 0.3, 0.7; i 0.01°, 28.5°, 63.4°, 90°, 98°, 179°; perigee arguments 0°, 90°, 200°; perigee above 150 km | per orbit, a share of the first-order term's own size there (J2·R²/p): the larger of 2 % and five times what the reference leaves by itself, which the reference author measures before any module exists as the spread of the elements averaged numerically over one revolution from eight starting points of the same orbit (the pre-check's spread at 400 km was 0.15 % of the term in a and 0.45 % in e). An orbit whose share would pass 10 % is left out of P1 and named with its figure. Leaving a whole term out is 30 to 100 % | no module |
| P2 | `meanFromOsc(oscFromMean(el))` returns `el` | 1e-3 m in a; 1e-10 in e·cos ω, e·sin ω; 1e-10 rad in i, the node and the argument of latitude | no module |
| P3 | `meanFromOsc` at eight instants of one drag-free revolution of the Cowell core (the field to degree 20): the spread of the mean semi-major axis, and of the mean eccentricity vector | 50 m; 2e-5 (the pre-check's numerical averages spread 9 m and 4e-6; the defect is 12 km) | 12 km |
| P4 | Lifetime, mean method from an osculating state, against the Cowell method from the same state: 400 km at 0.5°, 28.5°, 51.6°, 98° (the pre-check's), 300 km and 550 km at 51.6° with the area chosen for 60 to 200 days, and one orbit of e = 0.02 | 3 % each (pre-check 0.3 to 1.3 %) | 12 to 25 % |
| P5 | The same from eight instants of the first revolution of the Cowell run with drag, each lifetime counted from the first instant: the spread | 0.5 % | 24 % |
| P6 | Lifetime, Cowell from a mean state against the mean method from the same mean state, the orbits of P4 | 3 % | 12 to 25 % |
| P7 | The Cowell method from an osculating state gives today's numbers bit for bit (the nineteen requests of `lifetimes.json` that use it, and PF-16's rows). With J2 = 0 passed, `oscFromMean` is the Kepler state of its elements and `meanFromOsc` the elements of its state | exact; 1e-6 m and 1e-9 m/s | holds |
| P8 | PA-R's independent lifetimes: the mean method from each stored osculating state | 3 % plus PA-R's bound for the Cowell method on that orbit | not run |
| P9 | Non-finite input: every argument position of the three new functions gives NaN in every number returned and nothing throws (HANDOVER-S20 §5, rule 3) | exact | no module |

A bound that cannot be met stops the package; it is not loosened.

### 3.4 Pre-registration of the re-baseline (S20 Appendix A, step 1)

- **Base commit:** main at the commit PA-P's branch starts from; its D-64 hash by the script. The base's heavy evidence is the run that stands for that hash.
- **Predicted to move,** each predicted before the run by the pre-check's formula (the radial offset over the density's scale height at the orbit, and −0.9 % for the step), written into the package report case by case before the implementation is run on them: the sixteen mean lifetimes and M08's end state in `tests/fixtures/astro/propagate/lifetimes.json` (design orbits: by inclination, from about −20 % near the equator to about +8 % at sun-synchronous inclinations); the one mean case of `tests/eo-phy-6/ref/propagator.json`; M17's ballistic coefficient and every fitted coefficient (the fit takes up most of the change, so re-entry dates are predicted to move by less than 2 % of the time left); `CZ5B_STORM_DAYS`; `dragMakeupPerYear` and what is built from it; `sat.lifetime` of the stored design in `tests/fixtures/recheck/expected.json`, which then re-checks as "differs"; the counts of `tests/ballistic.test.ts` and `tests/heavy/reentry-agencies.test.ts` (direction not predicted: counted once, a finding either way); the spheres' bias in `tests/activity.test.ts`.
- **Must not move:** every Cowell answer from an osculating state without the table (C01 and C02 move only by the table, at most 6.8e-3 %, since eccentric re-entry now passes it; stated separately); every flight fingerprint; passes, eclipses, the sky; what the playground shows; PF-16's rows; SGP4.
- **Held out:** PA-R's independent lifetimes (P8), which no one who chooses anything in PA-P sees before the implementation is frozen, and the seven reference spheres, opened once after it.
- **Runs:** the default suite in CI. One dispatch of the heavy workflow for the three heavy files the change selects (`reentry-agencies`, `custom-satellite-sixdof`, `screening-filter`), needed because `reentry-agencies` pins counts the batch moves and runs nowhere else; no fleet run, because no file the fleet reaches changes (to be confirmed with `d64-hash.mjs --why` on each changed file before the dispatch).
- **For the owner, with the re-record table:** the size ceilings (0.6 kB is free under `precache code`; the batch is expected to add 3 to 6 kB), the mean method's time before and after on the lifetime search and the ballistic fit (M8), the wording of `life.f.j3j4` (M2), the reading of "3.ทำ" above, and the stored designs' "differs".

### 3.5 Tasks

| Task | Seat | What |
|---|---|---|
| 1 | reference author, large tier | The checks P1 to P7 and P9 as failing tests (`tests/astro-propagate-short-period.test.ts`, `tests/astro-propagate-nature.test.ts`) with their fixtures made by a script on the Cowell core where a fixture is needed; the Richardson measurement of P1; the predictions of §3.4 written into `docs/development/reports/PA-P-propagator.md` |
| 2 | implementer, large tier | `short-period.ts`, the front, `dragRates`, the midpoint step and its loss fraction by the rule; one deliberate break per check |
| 3 | implementer, middle tier | the callers, the request types, the hand-off, the playground, the table's path; the time and size measurements |
| 4 | orchestrating session, then the owner | the gate, the one measurement of everything predicted, the heavy dispatch, the re-record table, two reviewers (a re-baseline batch has two) |

## 4. PA-R: an independent reference for the drag (reference author and reviewer: large tier)

Tests and fixtures only. The rule for every bound is PF-16's: three times the sum of each ingredient's measured relative difference times the size of the term, plus the bound of the level it is built on; written into `docs/development/reports/PA-R-drag-reference.md` and committed before the app's code is compared with anything.

1. **Density.** NRLMSISE-00's total mass density at 400 seeded points (120 to 1,000 km, every latitude, longitude, day and hour; the three ECSS levels and two sets with F10.7 ≠ its average) from two implementations that share no code with the app's port: the NRL Fortran through `pymsis` (version 0 of the model) and the C version through the `nrlmsise00` package, each given the app's convention (local solar time = UT + longitude / 15; the daily Ap). The bound for the app's `msisDensity` is three times the two references' own difference, and at least 1e-9. The fixture names both packages' versions.
2. **Trajectories, level H.** PF-16's `station` and `transfer` orbits for one day with level D's forces and NRLMSISE-00 drag at ECSS moderate activity, from Orekit 13.1.9 with the same data set as PF-16, at an epoch where the equation of time is under one minute. The budget's density ingredient is measured with reference tools only: Orekit's density along the reference orbit against item 1's at the same points.
3. **Lifetimes.** Five objects that come down in 20 to 60 days: near-circular at 5°, 28.5°, 51.6° and 98°, and one of e = 0.02; each from an osculating state, to the instant the distance from the centre less 6,378,137 m falls below 60 km (the Cowell core's own stop). The fixture stores the state, the lifetime and eight states of the first revolution.
4. **The test** `tests/astro-propagate-drag.test.ts`: the app's density, the Cowell core on level H, the Cowell method's five lifetimes, each inside its budget row. C01 and C02 gain an assertion against the app's own recorded values at 1e-4 relative, as a regression pin named as such.

**Tools (2026-12-02).** The owner allowed the install ("อนุญาตให้ติดตั้งได้ครับ"). One environment outside the repository holds `tests/fixtures/astro/trajectories/requirements-orekit.txt`, `pymsis` 0.13.0 and `nrlmsise00` 0.1.2; at one point (400 km, ECSS moderate) the Fortran and the C densities differ by 1.3e-5 relative, the size of the Fortran's single precision. The two packages' pins go into a requirements file beside PA-R's generator.

## 5. PA-D: documents

- I5: a section in PA-P's report that says, step by step, what W-O's re-baseline did and did not do against Appendix A, with no change to W-O's records.
- I6: one page for the owner, row by row from [W-O-rerecord](../reports/W-O-rerecord.md): what was signed, what changed after, what each answer of 2026-12-01 was read to cover. The owner decides whether any row is reopened.
- I8: `docs/VALIDATION.md` rows (with PA-P); the changelog line of W-O corrected when it is folded.

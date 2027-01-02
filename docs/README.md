# Orbitlab documentation

Read in this order. Each document assumes the ones before it.

| # | Document | What it is |
|---|---|---|
| 1 | [USER-GUIDE.md](USER-GUIDE.md) | Flying a mission: the four modes, what each flight phase means, how to read the telemetry, the replay, the keyboard. |
| 2 | [PHYSICS.md](PHYSICS.md) | The model: frames, forces, atmosphere, propulsion (including engine start-up and tail-off), guidance, mission sequencing, launch geometry, fleet acceptance, assumptions and limitations, and a glossary in English, Russian and Thai. |
| 3 | [SIXDOF-VEHICLE-DATA.md](SIXDOF-VEHICLE-DATA.md) | The rigid-body (six-DOF) data for Falcon 9 and Soyuz-2.1a: masses, centres of gravity, inertias, engines and actuators, with sources and uncertainty. |
| 4 | [SIXDOF-ACCEPTANCE.md](SIXDOF-ACCEPTANCE.md) | The gates the six-DOF model was accepted against and the results, dated. |
| 5 | [SIXDOF-BROWSER-QA.md](SIXDOF-BROWSER-QA.md) | Browser checks of the six-DOF build: what was verified by hand, performance and memory limits. |
| 6 | [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md) | Where the app stands now: what is done, what is experimental, its known limitations, and how it is tested. Where the work stands against the plan is in [development/PROGRESS.md](development/PROGRESS.md) and the hand-overs (below). |
| 7 | [VALIDATION.md](VALIDATION.md) | The simulator against real flight data: Falcon 9 webcast telemetry of five flights and published timelines of twelve more vehicles, the tolerances, where it disagrees and why, and the data changes it led to. |
| 8 | [FLIGHT-PROFILE-METHOD.md](FLIGHT-PROFILE-METHOD.md) | How a vehicle is brought onto its real flight: data closed against the published masses, propulsion and events checked first, the guidance's structure from a source, the fewest fitted numbers, held-out checks; Soyuz-2.1a as the worked example and which vehicles can go through it next. |
| 9 | [ROADMAP-PART2-3.md](ROADMAP-PART2-3.md) | What comes after the launch simulator: the Orbit and Build sections, the section × level structure, online and offline data, the Moon, and the order they are built in. |

The repository's own [README](../README.md) covers installing, running and the source layout.

## Development: plan, decisions and working method

| Document | What it is |
|---|---|
| [development/plan/README.md](development/plan/README.md) | Plan v2.0 index (Thai sections): every section S00–S19 with its status. The sections the owner approved for waves K0–K1 on 2026-10-05 (S01, S05, S06, S08 set A, S18) and those adopted for wave K2 on 2026-10-28T02:54:22Z (S04, S07, S08 set C, S09, S10, S11, S13, S16, S17; "รับรองและอนุญาต K2") are in [development/plan/](development/plan/) with the plan's tables in `plan/data/`; the others are drafts on the plan branch. |
| [development/PLAN.md](development/PLAN.md) | The development plan version 1.2 (Thai), with a pointer to the v2.0 index at its top; it stays the record for anything v2.0 has not yet replaced. |
| [development/registry.tsv](development/registry.tsv) | Machine-readable register of the plan's 445 items (429 at the 2026-10-04 refresh, 16 placed since): item → package → status (the plan's item status as of the refresh, or as placed). |
| [DECISIONS.md](DECISIONS.md) | Every owner decision, dated, with the owner's words. Where it and another document disagree, it is right. |
| [development/SESSION-PROTOCOL.md](development/SESSION-PROTOCOL.md) | How a work session opens, tracks, merges and records its work, including the owner's Merge Desk. |
| [development/PROGRESS.md](development/PROGRESS.md) | Status of every work package: merged, published, live, with SHAs and runs. |
| [development/HANDOVER-K1.md](development/HANDOVER-K1.md) | The hand-over of the K1 integration session (2026-10-05 → 2026-10-08), with a summary in Thai. |
| [development/HANDOVER-K2.md](development/HANDOVER-K2.md) | The hand-over from K1's close and gate GK1 to wave K2 (from 2026-10-26), with dated updates: open pull requests, the owner's answers, K2's work, the gate dates and the steps to finish GK1. |
| [development/VERIFICATION.md](development/VERIFICATION.md) | What CI and Pages check and what a passing run proves. |
| [development/reports/](development/reports/) | One report per package: scope, checks run, results, limitations, hand-offs. |

Files that code or tests read (their format must not change): [ROADMAP-PART2-3.md](ROADMAP-PART2-3.md), [SIXDOF-VEHICLE-DATA.md](SIXDOF-VEHICLE-DATA.md), [history/phase4-2026-10-01/T03-CURRICULA-RESEARCH.md](history/phase4-2026-10-01/T03-CURRICULA-RESEARCH.md), [development/plan/S20-P5-satellite.md](development/plan/S20-P5-satellite.md), and the two verdicts of the solar array's examinations, [array-exam](../tests/fixtures/satellites/array-exam/verdict.md) and [array-exam-2](../tests/fixtures/satellites/array-exam-2/verdict.md).

## Records

[history/](history/) keeps the working records the project was built from. They are dated,
they describe the code as it was on that day, and where they disagree with the documents above,
the documents above are right. File names they mention without a folder are in `docs/`.

| Record | Date | What it is |
|---|---|---|
| [AUDIT-2026-09-16.md](history/AUDIT-2026-09-16.md) | 2026-09-16 | The code audit whose numbered items (B1, B26, …) the source comments cite. |
| [ARCHITECTURE-PLAN.md](history/ARCHITECTURE-PLAN.md) | 2026-09-16 | The plan the audit's fixes were organised into. |
| [HANDOFFS.md](history/HANDOFFS.md) | 2026-09-17 | Open items handed from the second work wave to the third. |
| [DELIVERY-2026-09-17.md](history/DELIVERY-2026-09-17.md) | 2026-09-17 | What the first delivery contained. |
| [RELEASE-REVIEW-2.md](history/RELEASE-REVIEW-2.md) | 2026-09-17 | The second release review. |
| [SIXDOF-UI-SOURCE-REVIEW.md](history/SIXDOF-UI-SOURCE-REVIEW.md) | 2026-09-19 | Source review of the six-DOF user interface. |
| [CONTINUE-PHASE-6.md](history/CONTINUE-PHASE-6.md) | 2026-09-19/20 | The hand-over note for resuming the six-DOF phase (Thai). |
| [CHECKPOINT-2026-09-20.md](history/CHECKPOINT-2026-09-20.md) | 2026-09-19/20 | The status file as it stood when the six-DOF phase was accepted. It was appended to over two days and contradicts itself; [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md) replaces it. |
| [audit-2026-09-27/](history/audit-2026-09-27/) | 2026-09-27 | The usage audit of the live site and its source (Thai), the three source reviews behind it, its event-log evidence and screenshots, and the fix plan of 2026-09-28 (Thai) with one prompt per session. |
| [review-2026-09-30/](history/review-2026-09-30/) | 2026-09-30 | Status inventory, the remaining-work audit of ten areas, the review of PR #41 and the next-level development plan (five angles, three judges, a twelve-week sequence) — all in Thai, with an index. |
| [audit-2026-10-01-flight-profile.md](history/audit-2026-10-01-flight-profile.md) | 2026-10-01 | The flight-profile method's audit of eight vehicles (steps 1–3: data, propulsion, events) and the critic's verdict on each proposal. |
| [USER-TEST-2026-10.md](USER-TEST-2026-10.md) | 2026-10 | The user-test protocol (Thai) to run after waves 1–2 of the 2026-09-28 plan: five timed tasks for 5–6 first-time users, the observer script, printable per-person forms, the PDPA rules and the wave 3 decisions the results must settle. |

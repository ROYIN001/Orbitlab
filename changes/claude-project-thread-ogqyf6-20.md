## CHANGELOG

- Docs (S20 3B, OE-9): the owner's three answers of 2026-12-21 in `docs/DECISIONS.md` (every caller of the sun-synchronous and repeat-track solver switches now, not with Phase 4; the drawn motion in Orbit moves with it; D-10: NRLMSIS 2.1 is ported under NRL's terms), and the brief `docs/development/plan/S20-3B-OE9.md` in its fourth issue: §9, step 2 as a draft with its first pre-check (`tests/fixtures/astro/evidence/oe9-step2-precheck/`), and §10, the lifetime half opened. No code of the app changes.

## PROGRESS

| S20 3B, OE-9 step 2 and the lifetime half: the owner's answers and the plan's draft | In review (PR #PRNUM) | Every caller moves to the new solver now and the drawn motion with it: the sun-synchronous inclination rises by 0.023° to 0.024°, a repeat orbit's height by about 9 m, and a repeat track drawn with the new rates closes within 0.8 km a 16-day cycle (today's drawing misses by about 4 km). NRLMSIS 2.1 replaces NRLMSISE-00 under NRL's terms; its plan follows. | [S20-3B-OE9.md](plan/S20-3B-OE9.md) §9, §10 |

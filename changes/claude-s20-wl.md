## CHANGELOG

- S20 W-L (in progress): the Launch side moves onto the new base; dispatched on 2026-12-06 (the owner's "29.ก"). Its first commits are `claude/pd-r41-s1`'s two (the six-DOF data assumptions no longer call slosh and flexibility omitted), rebased onto main `ef375870`.
- S20 W-L Task 2: the new modules, not yet flown: one definition of each identical constant and helper; the fast field routine (bit for bit); NRLMSISE-00 and the activity moved into the astro base; the Sun of date and one LTAN (`src/astro/base/ltan.ts`); the flight's Earth and its data (`src/physics/flight-earth.ts`, `flight-data.ts`); the nozzle law and data with Raptor 2's FAA exit area.
- S20 W-L Task 3 (a): one Earth angle with the table (`earth.angle`: UT1 and the pole, in place of `gmst0 + OMEGA_EARTH·t`, at every site the flight formed it); the flight's data (`FLIGHT_DATA`, imported by the flying workers and the page's inline flights, not by its start load) and its record: a lesson record keeps `data` (the table's and the indices' dates), the re-check says `recheck.dataDiffers` when they are not its build's (new wording in three languages, owner to sign).

## PROGRESS

| S20 W-L: the Launch side on the new base | In progress (PR #304) | Tasks 0 and 1 done: `claude/s20-wl` from main `ef375870`, `claude/pd-r41-s1` rebased; the checks (Task 1). Task 2's code (the new modules) passed its gate. Task 3 (a) in review: the flight has one Earth angle, `earth.angle`, and records the data it flew with | [S20-WL.md](plan/S20-WL.md) |

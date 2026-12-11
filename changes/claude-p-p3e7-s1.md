## CHANGELOG

- Astro (P3-E7): `src/astro/tools/odm.ts` reads and writes the CCSDS Orbit Parameter Message and Orbit Ephemeris Message in keyword = value notation (versions 2.0 and 3.0 read, 3.0 written): a state held in metres is written in kilometres and comes back bit for bit, a file from another tool is read to the correctly rounded value of its text, a fault is a code with its line and nothing throws. XML is not read. Files added only; nothing calls it.

## PROGRESS

| P3-E7 (Phase 3 stage 3A, task 4, D-65) | Merged, waiting for publish (PR #313, CI run 48777905925 on `d14ccbd1`) | `odm.ts` added under `src/astro/tools/`: 2,044 numbers at two shifts written and read back bit for bit (4,088 of 4,088), 656 numbers of Orekit-written files at the correctly rounded value (at most 1 step from Orekit's own reading), 300 epoch texts back as their canonical text, 600 dates within 5.0e-10 s (bound 7e-10), the 41 broken files each with the table's code and line; no file of the app imports it, the D-64 hash equals main's | [P3-E7-odm.md](reports/P3-E7-odm.md) |

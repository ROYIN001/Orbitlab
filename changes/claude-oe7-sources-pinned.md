## CHANGELOG

- Tests: the browser journey `oe7-sources` reads the station's element set and the time from a fixture. It took the catalogue's set, which is refreshed before the site is published, and Pages run 51656994343 (`ad3bfaa1`) failed on a day whose set does not tell the station's drag. No check is loosened and no code of the app changes.

## PROGRESS

| Pages: `oe7-sources` on the catalogue of the day | Merged, waiting for publish (PR of `claude/oe7-sources-pinned`) | With a catalogue whose station has almost no drag the old journey fails as on Pages (0.0026 ± 0.0025) and the new one passes, in the three languages. | [oe7-sources.mjs](../../tests/browser/journeys/oe7-sources.mjs) |

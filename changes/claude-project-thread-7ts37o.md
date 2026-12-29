## CHANGELOG

- Launch: Electron's searched ascent holds its path in air it was not searched in. Its design stores the pitch of its gravity turn by speed, as Falcon 9's does; on both the pitch-over ends at that turn's first speed at the latest, and the search flies in still air. All 180 dispersed flights flown (Monte Carlo, eleven missions) reach their target. Its nose goes back to the airflow before the first stage cuts off and no longer swings at staging, its second stage lights 3 s after the separation, and a heavy payload keeps 100 m/s to spare.
- Launch: a designed ascent's stored turn goes when the tuner or WebMCP gives it another pitch-over.
- Launch: planning a later burn no longer stops the flight with an error when the next revolution ends microseconds after its last sampled point.
- Launch: the note under a designed ascent says how it was found, and Falcon 9's gives the check of its present design (21 Starlink flights, 2 % in height and in speed).
- Records: the gate report after Phase 4 of the physics-foundation track, `docs/development/reports/S20-gate-phase-4.md`: what the four launcher families and the designed ascents gave the site, how near they come to real flights, what the plan asked for that is not reached, and the five last changes with what each makes better and worse.

## PROGRESS

| S20, the gate after Phase 4 | Merged, waiting for publish (PR #374, CI run N on `sha`) | The report, and one branch for the last five changes of the phase (#375, #376, #377, Proton-M's tank, Soyuz-2.1b's plans), run once and merged once. LV-1 to LV-4 read against the code; 87 real flights flown again; the published timelines and webcasts in both flight models. No family is above class C where class B was the aim, and Soyuz-2.1b is outside it in places. Electron's designed ascent is mended (S20-LV §19), after independent readers found 4 of 12 dispersed flights lost, a nose that swung by 28° at staging and a search that failed in a wind from behind | [S20-gate-phase-4](reports/S20-gate-phase-4.md) |

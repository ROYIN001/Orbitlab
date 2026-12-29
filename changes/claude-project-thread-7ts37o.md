## CHANGELOG

- Launch: in dispersed flights (Monte Carlo) Electron's searched ascent no longer breaks up or runs dry. Its design stores the pitch of its gravity turn by speed, as Falcon 9's does, and on both the pitch-over ends at that turn's first speed at the latest, though a head wind holds the velocity back.
- Launch: the note under a designed ascent says how it was found, and Falcon 9's gives the check of its present design (21 Starlink flights, 2 % in height and in speed).
- Records: the gate report after Phase 4 of the physics-foundation track, `docs/development/reports/S20-gate-phase-4.md`: what the four launcher families and the designed ascents gave the site, how near they come to real flights, what the plan asked for that is not reached, and the five last changes with what each makes better and worse.

## PROGRESS

| S20, the gate after Phase 4 | Merged, waiting for publish (PR #374, CI run N on `sha`) | The report, and one branch for the last five changes of the phase (#375, #376, #377, Proton-M's tank, Soyuz-2.1b's plans), run once and merged once. LV-1 to LV-4 read against the code; 87 real flights flown again; the published timelines and webcasts in both flight models. No family is above class C where class B was the aim, and Soyuz-2.1b is outside it in places. Electron's designed turn is stored by speed (S20-LV §19), after independent readers found 4 of 12 dispersed flights lost | [S20-gate-phase-4](reports/S20-gate-phase-4.md) |

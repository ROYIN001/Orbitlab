## CHANGELOG

- Launch: Falcon 9's searched ascent is made in still air and flown with its stored turn in the mission's wind, and its pitch-over ends at that turn's first speed at the latest. All 48 dispersed flights flown (Monte Carlo, two missions in two winds) reach their target.
- Launch: when Falcon 9 loses an engine on a searched ascent, the other eight make up the thrust its programme asks for, as far as they can. With that and the stored turn, 16.5 t with an engine lost at T+40 s reach their orbit, which they missed before.
- Launch: a designed ascent's stored turn goes when the tuner or WebMCP gives it another pitch-over.
- Launch: planning a later burn no longer stops the flight with an error when the next revolution ends microseconds after its last sampled point.
- Launch: the note under a designed ascent says how it was found, and Falcon 9's gives the check of its present design (21 Starlink flights, 2 % in height and in speed).
- Records: the gate report after Phase 4 of the physics-foundation track, `docs/development/reports/S20-gate-phase-4.md`: what the four launcher families and the designed ascents gave the site, how near they come to real flights, what the plan asked for that is not reached, which of the last five changes the owner took and which go on.

## PROGRESS

| S20, the gate after Phase 4 | Merged, waiting for publish (PR #374, heavy and fleet run 52499785222 on `ff9c64ea`, all 45 jobs; CI run 52486146233 on `8b6de77d`, comments and tests apart the same code) | The report, and three of the phase's last five changes (#375, #376, Soyuz-2.1b's plans), run once and merged once on the owner's word of 2026-12-29: "รับแค่ส่วนที่แก้ได้แล้ว ที่ยังมีปัญหา แก้ต่อ". Electron's climb (#377) and Proton-M's tank are held back and go on. LV-1 to LV-4 read against the code; 87 real flights flown again; the published timelines and webcasts in both flight models. No family is above class C where class B was the aim, and Electron and, in places, Soyuz-2.1b are outside it | [S20-gate-phase-4](reports/S20-gate-phase-4.md) |

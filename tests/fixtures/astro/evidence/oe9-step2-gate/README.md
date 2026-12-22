# OE-9 step 2: this session's gate on the built code

Made on 2026-12-22 by the session on `claude/project-thread-ogqyf6`, on the implementer's code after the review round (`src/astro/tools/drift.ts` and its callers), against main's code at `19a287a` (the app's code is that of `a51ed3bb`). No test reads this folder.

| File | What it is |
|---|---|
| `judge.ts.txt`, `gate.ts.txt`, `gate.txt` | 18 cycles, 16 of them in no row of the brief's tables, at 2025-01-01, 2027-06-15 and 2030-03-20 12:00 (with an Earth orientation that is not zero on the last two), flown in the zonal field by step 1's judge, main's answer and the new one; the span is 0.35 days longer than the cycle, because 0.1 is less than one retrograde nodal day needs |
| `launch.mjs.txt`, `launch.txt` | the 21 vehicles' `sso` flights with half the payload, point mass: how each ended, the last frame's apsides and inclination |
| `presets.mjs.txt` | the drawn drift rates and nodal period of Orbit's 11 presets, and how far the drawn place moves after 1 and 7 days |
| `inclination.mjs.txt` | the sun-synchronous inclination, new less main's, from 150 to 5,960 km, and the highest orbit with an answer |
| `grids.mjs.txt` | the J2-on rendezvous grids of the presets, cells lost and gained; the 99 J2-off default plans that move; the round trip of `orbitFromState` on 40,000 states |
| `orbit.txt` | the output of the last three |

The scripts read two bundles, `new.mjs` and `old.mjs`, made with the repository's rolldown from the modules they name.

**Results.**

- Sun-synchronous cycles up to 16 days: 0.17 km a cycle at most (main 0.48 to 3.9). The node turns with the Sun within 9.2 millionths.
- At a given inclination: 0.50 km at most, on 47 in 3 at 140° (main 5.5), 0.42 on 43 in 3 at 165° (main 16.1), 0.37 on 44 in 3 at 45° (main 1.5), 0.32 on 127 in 9 at 70° (main 3.9). These are more than R6's 0.25 km, which is asked of the cycles it names; the brief and VALIDATION now say 0.50.
- The drawn track closes within 3.9 m on every cycle.
- All 21 launches end as on main. Two orbits move by more than 5 km: Falcon Heavy 587 by 600 to 600 by 608 km, and Vega-C 591 by 611 to 600 by 607 km.
- The round trip of `orbitFromState` is 9.9 m off at worst, on an inclined orbit of e 1e-9: the arccosine of the perigee, as on main, recorded as open in VALIDATION.

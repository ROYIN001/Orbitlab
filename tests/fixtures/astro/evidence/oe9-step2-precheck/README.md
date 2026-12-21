# OE-9 step 2: first pre-check of the callers' switch (2026-12-21)

Made on main `19a287a` by the session on `claude/project-thread-ogqyf6`, for [S20-3B-OE9.md](../../../../../docs/development/plan/S20-3B-OE9.md) §9. No test reads this folder.

| File | What it measures | Output |
|---|---|---|
| `m.ts.txt` | today's sun-synchronous inclination (`src/physics/orbital.ts`) against `src/astro/tools/sunsync.ts`'s, 300 to 1,500 km and on the presets; today's repeat answers against the new frozen and circular ones, with their time; the count of cycles Build's trades ask for | `raw/m.txt` |
| `c.ts.txt` | the closed stage of §8 alone (coded again from the text) against the finished answer | `raw/c.txt` |
| `d.ts.txt` | the track of a finished answer drawn with today's rates, with the engine's closed rates, and with the finish's own period and node: the miss a cycle | `raw/d.txt` |
| `e.ts.txt` | the drawn node's and perigee's rates, today's against the new model's, on seven orbits | `raw/e.txt` |

To run: copy a `.ts.txt` to `.ts` in a folder five levels below the worktree's root (its imports read `../../../../../src/...`), bundle it with `node_modules/.bin/rolldown <file>.ts --format esm --file <file>.mjs`, and run it with Node 22. Each takes a few seconds.

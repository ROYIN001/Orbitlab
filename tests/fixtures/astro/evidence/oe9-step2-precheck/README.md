# OE-9 step 2: first pre-check of the callers' switch (2026-12-21)

Made on main `19a287a` by the session on `claude/project-thread-ogqyf6`, for [S20-3B-OE9.md](../../../../../docs/development/plan/S20-3B-OE9.md) §9. No test reads this folder.

| File | What it measures | Output |
|---|---|---|
| `m.ts.txt` | today's sun-synchronous inclination (`src/physics/orbital.ts`) against `src/astro/tools/sunsync.ts`'s, 300 to 1,500 km and on the presets; today's repeat answers against the new frozen and circular ones, with their time; the count of cycles Build's trades ask for | `raw/m.txt` |
| `c.ts.txt` | the closed stage of §8 alone (coded again from the text) against the finished answer | `raw/c.txt` |
| `d.ts.txt` | the track of a finished answer drawn with today's rates, with the engine's closed rates, and with the finish's own period and node: the miss a cycle | `raw/d.txt` |
| `e.ts.txt` | the drawn node's and perigee's rates, today's against the new model's, on seven orbits | `raw/e.txt` |

To run: copy a `.ts.txt` to `.ts` in a folder five levels below the worktree's root (its imports read `../../../../../src/...`), bundle it with `node_modules/.bin/rolldown <file>.ts --format esm --file <file>.mjs`, and run it with Node 22. Each takes a few seconds.

## `round3/`: the closed second-order rates (2026-12-21, on main `fd6afeb`)

The design §9 now has, tried as a local prototype of the callers' switch. `drift.ts.txt` is the prototype's module, `callers.diff.txt` its changes to `src/orbit/kepler.ts` and `src/physics/mission.ts`; neither is the app's code.

| File | What it measures | Output |
|---|---|---|
| `drift-quadrature.ts.txt`, `n.ts.txt` | the closed rates against the same rates by quadrature of the potential (this session's own second coding), and the time of a call | `raw/n.txt` |
| `g.ts.txt` | today's, the new and §8's finished circular repeat answers; how far the drawn track closes; the counts and times of Build's cycles | `raw/g.txt` |
| `w.ts.txt` | the miss a cycle of today's and the new answers, flown and judged as in §8 (`oe9-solver-precheck/judge.ts.txt`); the sun-synchronous inclination against §8's closed one | `raw/w.txt` |
| `v.ts.txt` | rows R4, R7, R8 and R9 of §9: the axis against the finished answer, the continuity, the refusals, the equatorial orbits | `raw/v.txt` |
| `s.ts.txt` | the rates against those of one-day Cowell runs, at the mean elements recovered from the run | `raw/s.txt` |
| `r.ts.txt` | the slopes of one orbit started at different points and shapes: what the first-order conversion does to the axis | `raw/r.txt` |
| `q.ts.txt` | an osculating state carried 1, 5 and 20 days by today's and the new rates, against Cowell | `raw/q.txt` |
| `o.ts.txt` | the playground's presets: rates, period, and the default plans with J2 off | `raw/o.txt` |
| `x.ts.txt` | every coprime cycle up to 60 days, today's answers against the new solver's: what is lost or gained and the largest change of the axis | `raw/x.txt` |
| `y.ts.txt` | the 99 default plans with J2 off, field by field, main against the prototype | `raw/y.txt` |
| `figs.mjs.txt`, `jd.py.txt` | every figure of Build's templates, the lesson packs and the recheck fixture that differs between main and the prototype | `raw/figs.txt` |

The scripts import the two worktrees by relative paths of this session's machine; to run one, point its imports at a checkout of main and at one with `drift.ts.txt` and the diff applied.

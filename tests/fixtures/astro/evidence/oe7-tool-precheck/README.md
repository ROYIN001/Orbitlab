# OE-7 Task 4: the pre-check of the tool's bounds

Made on 2026-12-17 by the session on `claude/project-thread-ogqyf6`, before any code of the task exists, for
`docs/development/plan/S20-3B-OE7.md` §9. Every script here is a measuring device. None is the engine
(`src/astro/tools/typed.ts`), the job or the reference author's generator. They run the engines that are on main
(Task 1's transition matrix, Task 2's covariance, the app's SGP4), bundled from a work tree by `job.mjs`.
Node 22 with the repository's `node_modules`; Python with mpmath and numpy for `exact.py`.

| Script | Output | What it measures |
|---|---|---|
| `job.mjs` | | The device: SGP4 at the instant, TEME to GCRF, the arc with its transition matrices, the covariance carried in the axes, in the order §9's job makes the calls. It takes the first covariance as 36 numbers, so either completion can be put through it |
| `typed-columns.mjs` | | The six columns of §9 in plain doubles: the completion the task builds |
| `prototype-typed.mjs` | | The completion of the prototype the owner saw, copied as plain JavaScript. It is here to show what was measured of it and is not built |
| `kepler.mjs` | `raw/kepler.txt` | The columns flown in the central field by Task 1's engine, on seven orbits from six places each, at one, two, about a day's and about three days' whole revolutions, against the closed form of §9 (row Y3, with the app's own flight in place of an exact one) |
| `exact.py` | `raw/exact.txt` | The columns in doubles against the same columns in 50 digits (rows Y1, Y2); the closed form with a Kepler flight and its transition matrix in 50 digits (the generator's self-check); and the same with the covariance, and then the matrix too, in doubles (rows Y3, Y4) |
| `j2term.mjs` | `raw/j2term.txt` | J2 in the columns or not, on arcs flown with degree 0, 2 and 20 (row W5), and how far the two covariances are apart at the start (row Y7) |
| `models.mjs` | `raw/models-columns.txt`, `raw/models-prototype.txt` | Either completion under each force model the panel offers, on the three stored histories' newest sets and a Molniya set (row W6; what the prototype's completion did) |
| `crossdrift.mjs` | `raw/crossdrift.txt` | The along-track sigma's gain under J2 with each typed sigma made small in turn: it follows the cross-track sigma |
| `eccentricity.mjs` | `raw/eccentricity-columns.txt`, `raw/eccentricity-prototype.txt` | Either completion against the eccentricity, 0.0007 to 0.4, perigee 500 km, flown with J2 for a day |

```
cd <this folder>
export REPO=<a work tree of main with node_modules>
node kepler.mjs; node j2term.mjs; node crossdrift.mjs
node eccentricity.mjs columns; node eccentricity.mjs prototype
node models.mjs columns; node models.mjs prototype       # about two minutes each
python exact.py                                          # about a minute
```

`job.mjs` writes `entry.ts` and `engines.mjs` beside itself (the bundle of main's engines); they are not kept.

## What to know when reading the outputs

- **"Wanted" along the track is √(typed sigma² + (growth × days)²).** That is the closed form at whole revolutions
  on a circle. Between whole revolutions, and on an eccentric orbit, the sigmas of a cloud of one period swing
  round the orbit, so "off by" in `models-*.txt` and `eccentricity-*.txt` holds two things at once: what the
  completion gets wrong, and what the measure cannot ask on that orbit. `kepler.txt` and `exact.txt` are the
  outputs that separate them: there the measure is the closed form with the start's own radial and transverse
  speeds, and it is exact on every orbit.
- **The prototype's completion was right on a circle and wrong off it.** Its second column gave the radial
  velocity n e along the radius, which carries energy wherever the flight is not level, and its along-track
  columns were the flight itself, which has a radial part there. `eccentricity-prototype.txt`: the start's sigmas
  18 % off at an eccentricity of 0.01 and the along-track sigma 40 % off after a day at 0.05.
  `models-prototype.txt`, Molniya: 308 m becomes 4,900 m in a day where 1,531 m was typed for.
- **The columns of §9 hold on every orbit.** `exact.txt`: the position block is the typed figures to 1e-16; in
  50 digits the closed form holds to 6e-28; with the covariance and the matrix in doubles to 1.3e-8 on ordinary
  figures, whose entries are within 7.4e-14 of the 50 digits'. `kepler.txt`: 1.1e-5 with Task 1's engine, which is that engine's accuracy over three days and not
  the columns'.
- **Near-circular orbits come out as the prototype's or nearer.** `models-columns.txt` beside
  `models-prototype.txt`: with 1,500 m a day the along-track sigma after a day is within 1.3 % of the wanted one
  (the prototype's 1.5 %); with 1 m a day the prototype's swung 4 to 23 % over the span and the columns' stays
  within 0.7 % on the sun-synchronous and navigation orbits.
- **With J2 a cross-track sigma brings an along-track growth of its own.** On the station's orbit with 1 m a day
  typed, the columns' along-track sigma is 1.1 % over 308 m after a day and 9 % after three. `crossdrift.txt`:
  the gain is 45 m a day at a cross-track sigma of 169 m, 91 m at 338 m and nothing at 1 m, whatever the radial
  sigma: an error of the inclination changes the time of a revolution in an oblate field. It is 0.27 m a day for
  each metre on the station's orbit and 0.07 m on the sun-synchronous one. The columns keep the energy, not the
  nodal period, and §9 says so.
- **J2 belongs in the columns exactly when the arc is flown with it.** `j2term.txt`: on the sun-synchronous orbit
  with 1 m a day, the rule gives 0.20 % (flown with J2) and 0.11 % (central field); the other way round gives
  8.3 % and 8.7 %.
- **Long thin clouds are where doubles end.** `exact.txt`, the two last typed figures: 1 mm by 100 km leaves
  entries 4e-8 of their sigmas off at the start; 10 km radial and cross-track by 1 m along the track comes back
  2 to 5 % off in its along-track sigma after whole revolutions. A covariance is the squares of its columns.
- `models-*.txt` gives seconds for each run on this session's machine: under a second to 6 s for a day.

## `reader/`: the fresh reader's second coding

A reader with no history of this work coded §9 from the text and main's code alone, before any seat was given
(the brief's paragraph "Read by a fresh reader"). The files are as it left them and are a record, not a tool:
their paths are those of its own work tree.

- `typed.mjs`: `typedFirst` from the text. `job.mjs`: the job's order of calls. `closed_engine.mjs`: the closed
  form at whole revolutions.
- `make_ref.py`: its own 50-digit reference and the fixture as §9 describes it (211 kB; the output is not kept).
- `rows_y.mjs`, `rows_y2.mjs`: rows Y1 to Y7 on its coding. `rows_w.mjs`, `rows_w2.mjs`: rows W5 and W6 and what
  it could run of the others. `claims.mjs`: the sentences of §9 that give a measured figure. `week.mjs`: the time
  of a week with every force on.
- `entry.txt`: the list of main's modules it bundled with rolldown into the `engines.mjs` its scripts import
  (the bundle, 233 kB, is not kept).

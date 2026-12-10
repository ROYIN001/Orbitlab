# W-L pre-check A: five "to be pre-checked" bounds of Task 1, against reference tools

> **What this is.** A pre-check of five bounds that W-L's plan ([S20-WL](../plan/S20-WL.md), Task 1's table) marks **to be pre-checked**: the Earth-fixed turn with the table; `tests/earth-orientation.test.ts:33-45` re-pointed at `framesAt`; the Sun of date in TEME and the cheap route; the LTAN's right ascension against Skyfield; the air's relative bound. Made on 2026-12-05 at main `c27b3754`, in a detached worktree in the scratchpad (`node_modules` linked, removed afterwards). Nothing in the repository or the `wl` checkout was changed. No W-L implementation exists. Where a case reads a W-L module (`flight-earth.ts`, `ltan.ts`), a **stand-in** was built from the base exactly as the plan's interface defines it (`standin.ts.txt`); it is a measuring device, not an implementation run. Bounds are proposed from the reference measurement and its uncertainty (HANDOVER rule 1).
>
> **Tools.** Node v22.23.5, tsx 4.23.15 (`npx tsx`); vitest 5.0.1 for the one test file of item 2. Python 3.13.18 with pyerfa 2.0.1.5, Skyfield 1.55 with JPL DE421 (loaded as `refs_4a.py` loads it), numpy 2.5.5, mpmath 1.4.1. Four cores, load under 0.5. All runs together took about a minute. Every script and its raw output is in [`tests/fixtures/astro/evidence/wl-precheck/a/`](../../../tests/fixtures/astro/evidence/wl-precheck/a/), whose `README.md` lists them with their commands (three large raw files are made again, not committed).
>
> **Shared choices.** The table is the committed `public/data/earth-orientation.json` through `src/orbit/eop-table.ts` (`tableEop`: zero orientation before 2019-01-01, the last values held after the last day, 2027-10-02). Seeded samples use mulberry32 with seed 20261205; Halton samples use bases 2, 3, 5, 7 from index 1. The plan's fixtures will hold their own seeds; where that matters, it is said.

---

## 1. `astro-wl: the Earth-fixed turn`, with the table

### Measured

- **Sample.** 20,000 instants seeded uniform in UTC from 2019-01-01 to 2028-01-01. Each in three date splits: `jd2(jd)`; the flight's `{ a: jd0, b: t / 86400 }` (a launch up to 3 days earlier, t the rest); and `{ a: jd, b: 0 }`. Orientation from `tableEop`.
- **The base.** `framesAt(utc, eop).temeToItrf` (the field is `temeToItrf`; `framesAt` forms it as `rxr(pole, rz(gmst82, ir()))`). The stand-in `earth.turn(t)` gives it bit for bit at 20,000 of 20,000 (by construction).
- **The reference.** pyerfa: UT1 formed as the base forms it, `(utc.a, utc.b + dut1 / 86400)`; `gmst82` of it; `rxr(pom00(xp, yp, sp), rz(gmst82, ir()))`. **s′ convention:** the base's `polarMotion(xp, yp)` is `pom00(xp, yp, 0)`: s′ = 0, the TIO locator left out. The reference was run with `sp = 0`, and, for information, with `sp = sp00(TT)`.

| Split | Largest per-element \|diff\| (sp = 0) | Bit for bit | Over 1e-14 | gmst82, base vs ERFA | With sp = sp00(TT) |
|---|---|---|---|---|---|
| `jd2(jd)` | 1.11e-16 | 18,716 of 20,000 | 0 | 0 | 6.37e-11 |
| flight's `{ jd0, t/86400 }` | 1.11e-16 | 18,707 of 20,000 | 0 | 0 | 6.37e-11 |
| `{ jd, 0 }` | 1.11e-16 | 18,699 of 20,000 | 0 | 0 | 6.37e-11 |

- The differences are in the four elements of the z rotation only (1 ulp, from V8's and C's `sin`/`cos`); the polar-motion row differs by at most 8.5e-22.
- **Against the formula's exact value** (mpmath, 60 digits, 2,000 instants of the flight split, on the same input doubles): the base and ERFA are both 7.2e-14 from it, per element. The argument of `gmst82` reaches about 180 rad before it is folded, so any double-precision coding of the formula carries a few 1e-14 of rounding. The double value of the constant `DS2R` alone moves the exact result by 1.0e-14.

### Proposed bound

**1e-14 per element, as written. It holds,** with a margin of about 90 over the measured 1.11e-16. The margin covers a one-ulp difference of `sin` and `cos` between engines, which is the only difference seen. Two conditions keep it true:

1. The reference must be ERFA's own `gmst82` and `pom00` on the two-part UT1 the base forms. Against an exact or independently coded GMST-82 (mpmath, Skyfield's `theta_GMST1982`), the base sits up to 7.2e-14 away, and 1e-14 would fail.
2. The reference must use `sp = 0`. With `sp00(TT)` the difference is 6.4e-11, and 1e-14 fails by a factor of 6,000.

### Not measured, and why

The five instants before 2019 with zero orientation: air §2 already measured 20,000 of 20,000. Whether the future `flight-earth.ts` equals `framesAt` bit for bit: that is an implementation check; the stand-in only shows that the interface's recipe gives it.

---

## 2. `tests/earth-orientation.test.ts:33-45` re-pointed at `framesAt`

### Measured

The test's own inputs (Vallado, Crawford, Hujsak and Kelso, AIAA 2006-6753, Appendix C): 2004-04-06 07:51:28.386 UTC as the test's `jdOf` makes it (JD 2453101.827411875); ΔUT1 = −0.439961 s; x_p = −0.140682″, y_p = 0.333309″; the TEME position in km. Through `framesAt(utc, eop).temeToItrf · teme`:

| Case (the test's line) | `framesAt` | Today's function (`orbit/earth-orientation.ts`) | The test's bound |
|---|---|---|---|
| the example's orientation (:33-34) | **0.0783 m** | 0.0714 m | < 1 m |
| zero orientation (:38-40) | 261.68 m | 261.68 m | 200 to 300 m |
| the base's `eopAt` on the test's one-day table (:44-45) | 0.0783 m | 0.0714 m | < 1 m |

- The three date splits (`jd2(jd)`, `{ jd, 0 }`, `{ 2453101.5, jd − 2453101.5 }`) give the same result to 1e-6 m. The base's `eopAt` reads the test's table as the example's values.
- The off-set is almost all in the PEF step (0.0783 m from the paper's PEF): a turn about z, in x and y (−0.0776 m and −0.0101 m; z −0.00005 m).
- **ERFA alone** (`dtf2d`, `utcut1`, `gmst82`, `pom00`) is 0.0847 m from the paper. The paper's PEF is turned 1.06e-8 rad (0.0022″, about 0.15 ms of UT1) from ERFA's. So the 8 cm is in the published values, not in the base. The 6 mm between the base and ERFA is the date: the test's `jdOf` is one double, so the instant is rounded to about 20 µs, about 1.5 cm at this radius.
- Today's test file passes unchanged (6 of 6).

### Proposed bound

**Unchanged: < 1 m, and 200 to 300 m for the zero case. It passes.** The margin is a factor of 12.8 for the 1 m bound (0.078 m measured), and 38 m below 300 m for the zero case. The reason for keeping it: the residual is the published example's own (ERFA leaves 0.085 m), so a tighter bound would test Vallado's rounding, not the code.

### Not measured, and why

`:46-48` (`earthAngle`, `gmst`): the plan puts `:46` in Task 4's Orbit side, not here.

---

## 3. `astro: the Sun of date`

### (a) `sunOfDate` against Skyfield's geometric Sun in Skyfield's TEME

#### Measured

- **Sample.** The 1,688 instants of refs 4a, made as `wl-refs/record.mjs` makes them (the seven named dates, the two sun-synchronous launches, and the 2,600-point grid before 2050). They equal the instants of that run's `sun.json` (checked). 566 of them are from 2019 on (the table); 1,122 are before (zero orientation).
- **The stand-in.** `framesAt(utc, eop).gcrfToTeme · sunState(utcToTt(utc)).r`, normalised; `utc` is `jd2(jd)`; `eop` is `tableEop(utc)`. (The fields are `gcrfToTeme` and `sunState(tt).r`.)
- **The reference.** Skyfield 1.55, DE421: the geometric Sun `(sun.at(t) − earth.at(t))`, turned by `skyfield.sgp4lib.TEME.rotation_at(t)`. Skyfield's instant two ways: (U) from the UTC instant, as `refs_4a.py` does; (T) at the base's own TT (`ts.tt_jd`).

| Quantity | Largest | rms | Largest / 0.0022° |
|---|---|---|---|
| `sunOfDate` vs geometric Sun, Skyfield TEME (U or T) | **0.002133°** (7.68″), 2013-08-15 23:20 | 0.000753° | 0.970 |
| the same in GCRS (`sunState` vs geometric, ICRS axes) | 0.002133° | 0.000753° | 0.970 |
| `sunOfDate` vs **apparent** Sun, Skyfield TEME | 0.007773° (27.98″) | 0.005884° | 3.53 |
| the two TEME frames alone (rotation angle between them) | 3.9e-7° (0.0014″) | 1.1e-7° | — |
| Skyfield's Sun at (U) vs at (T) | 1.07e-4° (0.38″), only before 1972 | — | — |

- By era (T): before 1972 at most 0.001266°; 1972 to 2018 0.002133°; from 2019 (the table) 0.002099°.
- **Between the instants** (information): at 100,000 instants spread evenly over 1957 to 2049, the largest is 0.002147° (2013-08-08), under 0.0022° everywhere; 50 instants exceed 0.00213°.
- The base's TEME matrix equals ERFA's `R3(gst00b − gmst82) · pnm00b` to 4.4e-16 per element.
- **The Earth orientation hardly matters in TEME:** at the 566 table instants, the table against zero orientation moves `sunOfDate` by 1.7e-12 rad; one more second of ΔUT1 by 1.0e-11 rad.

**Geometric and apparent; the two TEMEs.** The base's Sun is geometric (no light time, no aberration: `sun-moon.ts`), so the reference must be too. Skyfield's apparent Sun (`observe().apparent()`) adds about 20.5″ of annual aberration and lies 0.0078° from `sunOfDate`. The 0.00213° that remains against the geometric Sun is the base's own Sun model (`plan94` and `moon98`) against DE421. A rotation of both vectors does not change it, so TEME gives the GCRS figure to 4e-7°. Skyfield's TEME is `rot_z(θ_GMST82 − GAST) · M(t)` (its `rot_z` turns the vector, so this is R3(GAST − θ_GMST82) in ERFA's sense), the same construction as the base's `gcrfToTeme` (`R3(gst00b − gmst82)` on `pnm00b`). They differ only by the precession-nutation model (IAU 2000A with 2006 precession in Skyfield, 2000B in the base): at most 1.4 mas. Neither is the classical TEME of the IAU-76/FK5 equation of the equinoxes, and none was used. Before 1972 Skyfield's UTC and the base's differ by up to 9.06 s of TT, which moves the Sun by up to 0.38″. That only touches instants whose errors are at most 0.00137°.

#### Proposed bound

**0.0022°, as written. It holds,** with a margin of 3.0 % (6.7e-5°) over the measured 0.002133°. A margin this small is enough here, because the instants are fixed and the worst value is set by the base's Sun model, not by the frame. The identified uncertainties are: the frames, 3.9e-7°; Skyfield's instant before 1972, which does not touch the worst instant; and arithmetic, about 1e-14 rad. Together they are about 170 times smaller than the margin. Densely sampled the bound still holds (0.002147°, margin 2.4 %). Conditions: the reference is the **geometric** Sun, and Skyfield's TEME frame. Either way of taking Skyfield's instant (UTC or the base's TT) gives the same worst value. The base's TT is the cleaner choice.

### (b) `sunTrack(tableEop)` against `sunOfDate(·, tableEop(·))`

#### Measured

- **The stand-in.** As the interface: `sunOfDate` at whole UTC hours (hour k counted from 1970-01-01 0 h, node `{ a: 2440587.5 + ⌊k/24⌋, b: (k mod 24)/24 }`); a Catmull-Rom cubic Hermite per component on nodes k − 1 to k + 2; normalised; the four nodes kept.
- **10,000 instants** seeded uniform in 1990 to 2060: largest **7.31e-12 rad** (4.2e-10°), rms 4.3e-12 rad. Time order (the kept interval reused) gives the same.
- **200,000 instants:** away from leap seconds the largest is 7.6e-12 rad (the independent reviewer, with the 10 instants that straddle a step left out: 7.594e-12 rad). But one instant, **2015-06-30 23:47:51, gave 1.63e-7 rad**.
- **The leap seconds.** The app's UTC has no 23:59:60, so `sunOfDate(utc)` jumps at 0 h UTC after each leap second by the Sun's motion in one second (`utcToTt` steps there). The Hermite smooths across the jump. Scanned every second through the three hours around each of the 13 steps of 1990 to 2060 (1990-01-01 to 2017-01-01):

| Hour | Largest error |
|---|---|
| 22 h to 23 h before the step | 1.43e-8 to 1.53e-8 rad |
| 23 h to 24 h before the step | 1.93e-7 (July) to **2.060e-7 rad** (January), reached as the hour ends |
| 0 h to 1 h after the step | 1.43e-8 to 1.53e-8 rad |
| the same hours a day earlier | 4.9e-12 to 7.3e-12 rad |

- 37 of the 613,608 hours of 1990 to 2060 are affected (the two hours before 1990-01-01's step lie outside). A sample of 10,000 instants with another seed has about a 45 % chance of meeting one, and 18 % of meeting one of the 12 worst hours. The plan's fixture holds its own seed, so against a bound set from the quiet hours it would pass or fail almost by chance.
- **What the bound must catch.** At the same 10,000 instants, linear interpolation between the hours (or the Hermite with one-sided slopes, which is the same thing) gives 2.46e-9 rad.
- **Implementation latitude.** Nodes formed as one rounded Julian date (`jd2(2440587.5 + k/24)`) give 9.4e-12 rad.

#### Proposed bound

**Two parts**, since one number cannot both cover the leap seconds and catch a wrong route:

- **1e-10 rad** (5.7e-9°) wherever the four nodes k − 1 to k + 2 lie between the same two steps of TAI − UTC. That is 13 times the measured 7.6e-12 rad (the Sun's annual motion cubed, deterministic), and covers rounded node dates (9.4e-12). It still fails linear interpolation by a factor of 25.
- **3e-7 rad** (1.7e-5°) in the three hours around a leap second (the nodes straddle a step). That is 1.46 times the supremum 2.06e-7 rad, which is the Sun's largest motion in one second, at perihelion.

A single bound of 3e-7 rad would pass a linear route, so it is not proposed. If the plan prefers one number, the fixture's instants must avoid the 37 leap-second hours of the range, and the fixture must say so.

### Not measured, and why

`earth.sun(t) = sunOfDate(utc(t), eop(t))` bit for bit: an identity of the implementation, nothing for a reference to measure. After 2049: DE421 ends in 2050. The cost of `sunTrack`: the plan measures it in Task 3 (h).

---

## 4. `astro-wl: one LTAN` (ii): the Sun's right ascension

### Measured

At the 1,688 instants of section 3 (a): the stand-in's `raanForLtan(12, utc, tableEop(utc))` (`atan2(s.y, s.x)` of `sunOfDate`, wrapped to [0, 2π)) against `atan2(y, x)` of Skyfield's geometric Sun in Skyfield's TEME. δ is Skyfield's declination.

| Quantity | Largest | rms | Largest / 0.0022° |
|---|---|---|---|
| \|ΔRA\| · cos δ | **0.002065°** (7.43″), 2013-07-26 17:51 | 0.000716° | 0.939 |
| \|ΔRA\| alone | 0.002187° | 0.000747° | 0.994 |
| \|ΔRA\| · cos δ / the angle of 3 (a) | at most 1.000 | — | — |

- Skyfield's instant at UTC (U) or at the base's TT (T) gives the same figures.
- At 100,000 instants spread evenly (information): \|ΔRA\| · cos δ at most 0.002076°, none over 0.0022°.

### Proposed bound

**0.0022°/cos δ, as written. It holds,** with a margin of 6.5 % over 0.002065°. It is implied by section 3 (a)'s bound, since \|ΔRA\| cos δ cannot exceed the angle between the two directions to first order (the excess is of order Δα² sin²δ / 24, negligible here), and the measurement confirms that (ratio at most 1.000). The cos δ must stay: without it the largest \|ΔRA\| is 0.002187°, a margin of 0.6 %.

---

## 5. `astro-wl: the air`

### Measured

- **The stand-in `earth.density(t, r)`,** per the interface: `p = turn(t) · r` (the turn formed as `framesAt` forms `temeToItrf`); `h = geodeticFromEcef(p).h`; below 86 km `atmosphere(h).rho`; above 1,000 km 0; between, `msisDensity(msisInputEarthFixed(p, utc(t), indices(t), scratch))`.
- **The indices.** The interface's `FLIGHT_DATA.activity`, built from the committed files: `measuredActivity(src/data/solar-daily.json, public/data/space-weather.json's data, 'expected').series` (measuredTo 2026-09-25, recentTo 2026-09-26, space-weather asOf 2026-09-26T20:00Z). It is read by `indicesAt` at `utc(t).a + utc(t).b`, and both routes get the same object.
- **The base route.** `airDensity([r.x, r.y, r.z], utc(t), indices(t), tableEop)` (`density.ts:90`).
- **Sample.** 10,000 Halton states (bases 2, 3, 5, 7, indices 1 to 10,000): height 86 to 1,000 km above the ellipsoid; sin(geodetic latitude); longitude; UTC from 2019-01-01 0 h to the end of the table's last day (2027-10-02). r is the point's ITRF position turned back by `turn(t)ᵀ`, so r is TEME. Three flight clocks: (i) one `FlightEarth` from 2019-01-01 with t up to 2.8e8 s; (ii) one per state with t = 0; (iii) a launch up to 3 days earlier.

| Clock | Bit for bit | Largest relative difference | If `airDensity` were given the instant re-split by `jd2(a + b)` |
|---|---|---|---|
| (i) | 10,000 of 10,000 | 0 | 1.9e-12 |
| (ii) | 10,000 of 10,000 | 0 | 3.7e-13 |
| (iii) | 10,000 of 10,000 | 0 | 6.4e-10 |

- **Scale of rounding.** Moving each TEME component of r by one ulp changes `airDensity` by at most 5.2e-13 relative (mean 1.4e-14).
- **The bands.** Below 86 km (2,000 Halton states, −0.5 to 86 km), the stand-in returns `atmosphere(h).rho` at the ellipsoidal height `h = height(t, r)` exactly, 2,000 of 2,000. Above 1,000 km (2,000 states, 1,000 to 2,500 km) it returns 0, 2,000 of 2,000; `airDensity` there is non-zero (up to 9.5e-15 kg/m³; its own top is 2,500 km). A millimetre either side of each edge switches as stated: at 86 km, 6.958e-6 (table) against 6.564e-6 kg/m³ (NRLMSISE-00); at 1,000 km, 8.3e-16 against 0.
- **The edges in the sample.** The turned-back height differs from the sampled one by at most 4.7e-9 m. Halton from index 1 keeps every state at least 55.8 m from a band edge. Index 0 would put a state at exactly 86 km, where a rounding could send the two routes to different models (about 6 % apart).
- **Why air §1 saw differences.** There, route Ac turned by the flight's own angle, not by `framesAt`'s matrix. With the interface's turn, both routes call the same functions on the same doubles: `framesAt`'s rotations, the same matrix-vector sum, `msisInputEarthFixed`, `msisDensity`.

### Proposed bound

**Equal bit for bit (relative bound 0),** measured at 30,000 of 30,000. Nothing in the interface leaves room for a difference: the first case already holds the turn to `framesAt` bit for bit, and the rest is the same functions on the same inputs.

If the orchestrating session wants room for an equivalent order of arithmetic (a product summed differently, a kept turn), **1e-11 relative** is the alternative. That is 19 times the one-ulp-per-component effect (5.2e-13), and it still catches an instant re-split into one rounded Julian date (6.4e-10).

Conditions for the fixture: both routes get the same `utc(t)` Jd2 and the same indices object, and the Halton index starts at 1, or the heights are otherwise kept off 86 km and 1,000 km.

### Not measured, and why

The real `FLIGHT_DATA` module and `flightEarth`'s class: they do not exist yet; the indices were built as the interface defines them. The cost of the route: air §1 measured it.

---

## Summary

| Case | Plan's bound | Measured worst | Proposed | Holds as written |
|---|---|---|---|---|
| 1. the Earth-fixed turn, with the table | 1e-14 per element vs ERFA | 1.11e-16 (20,000 × 3 splits) | 1e-14 (ERFA reference, sp = 0) | yes |
| 2. `earth-orientation.test.ts:33-45` on `framesAt` | < 1 m; 200–300 m | 0.0783 m; 261.68 m | unchanged | yes |
| 3 (a). `sunOfDate` vs Skyfield TEME | 0.0022° | 0.002133° (dense 0.002147°) | 0.0022°, geometric Sun | yes (3.0 % margin) |
| 3 (b). `sunTrack` vs `sunOfDate` | "a bound" | 7.3e-12 rad; 2.06e-7 rad at leap seconds | 1e-10 rad; 3e-7 rad in the 3 h around a leap second | not set before (two parts needed) |
| 4. RA for LTAN | 0.0022°/cos δ | 0.002065° (\|ΔRA\| cos δ) | 0.0022°/cos δ | yes (6.5 % margin) |
| 5. the air | "a relative bound" | 0 (30,000 of 30,000 bit for bit) | bit for bit (or 1e-11 relative) | not set before |

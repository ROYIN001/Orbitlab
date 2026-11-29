# PF-16: reference trajectories from Orekit, tied to the base term by term

This report has parts that were written at different times. The first part, the error budget, was written and committed before any reference number existed: no trajectory, no tie and no noise figure had been produced when it was fixed. The later parts, which hold the reference's own numbers, are added by the reference author.

## The error budget

### The rule

The rule is fixed by Task 4 of [S20-wave2.md](../plan/S20-wave2.md). For each orbit and each level, the bound that a propagator on the new base must meet against the reference at the end of the span, in position and in velocity, is

    bound = 3 × ( allowance for the two integrations + sum over the terms the level holds of [ relative error of the term × size of the term on that orbit ] )

- **Sizes.** The position sizes (in metres) are used for the position bound and the velocity sizes (in m/s) for the velocity bound. They are the ones in the task's table "The size of each term and the reference's noise", with km converted to m. The noise columns of that table are not used here.
- **Allowance for the two integrations.** 1e-3 m and 1e-6 m/s at levels A to D. At levels E and F it is the larger of that and three times the trajectory's stored `noise`, that is `max(1e-3 m, 3 × noise)` in position and `max(1e-6 m/s, 3 × noise)` in velocity. This is the one figure that waits for the reference. It is filled in at Step 5 from the stored noise, and the rows of levels E and F below are therefore marked provisional. The propagator's own step error is W-O's to keep inside the allowance, shown by halving its tolerance.
- **J2 and the rest of the field.** Relative error 9.7e-9, the rotation by which the base's IAU 2000B chain may differ from the reference's Earth-fixed frame (2 mas, PF-11's bound). It applies to both the J2 size and the rest-of-the-field size from level B on. At level B only J2 is present. The constants and coefficients are the same on both sides and add nothing.
- **Sun and Moon.** Relative error 2.0e-4: the error of the Moon's direction in radians plus three times its relative error in distance (a tide-like term goes as 1/d³), from Task 2's measured accuracy (0.0051°, 0.0034 %). The Sun's is smaller. It applies to the one size "Sun and Moon" of the table.
- **Radiation pressure.** The Sun's distance error adds twice its relative size, 1.7e-5. The rest is the shadow: half the fraction of the span spent in the penumbra, and zero for an orbit that is not eclipsed. The derivation follows.
- **Drag.** 1e-5, an allowance for the height above the ellipsoid and the atmosphere's rotation, both the same construction on the two sides. It enters at level F only (`station` and `transfer`).
- Levels: A two-body; B adds J2; C swaps J2 for the whole field to degree and order 20 (so the terms held are J2 and the rest of the field); D adds Sun and Moon; E adds radiation pressure; F adds drag (`station` and `transfer` only). That is 32 rows. Level G (see below) adds two more, 34 in all.

### The relative error of the radiation pressure, derived

**What is being estimated.** The reference lowers the radiation force from full to nothing while the spacecraft crosses the Earth's penumbra. A shadow model that differs from it may misplace half of each crossing. So the relative error of the term is half the fraction of the span spent in the penumbra, plus 1.7e-5 for the Sun's distance. For an orbit that never meets the penumbra, only 1.7e-5 remains.

**The Sun at the epoch.** The March equinox of 2024 was at 03:06 UTC on 20 March. The epoch, 12:00 UTC, is 8.9 hours later, so the Sun's ecliptic longitude is about 0.37°, and its right ascension and declination about 0.34° and +0.15° counted from the equinox of date. The orbits are given in GCRF, which is close to the mean equator and equinox of J2000, and in that frame the Sun at the epoch is only about 0.03° in right ascension and 0.01° in declination from (1, 0, 0); the rest of the 0.37° is precession since 2000. I assume the Sun lies in the direction of the vernal equinox, **s = (1, 0, 0) in GCRF**. This is wrong by about 0.03° at the epoch, so the margins below, which start from 0.37°, are larger than needed (the Sun's offset would be about 1.0°, 2.0° and 3.0° at the ends of the three spans). The Sun then moves along the ecliptic at 0.986° per day (right ascension 0.99° per day, declination 0.39° per day at the equinox), so over the span it moves away from the assumed direction by 0.37° + 0.986° × days: 1.4° at the end of one day, 2.4° after two, 3.4° after three (rounded up). This matters in two ways. First, the angle β below, between the Sun and the orbit plane, changes by at most that angle; I carry it as a margin on every decision of "eclipsed or not", and for the eclipsed orbits I take β on the side that gives the larger fraction. Second, for `molniya` the margin is thin enough that the direction of the Sun's motion is used, not only its size.

**The Earth.** Its radius is taken as the equatorial 6,378,137 m (the reference's ellipsoid; the polar radius is 21 km smaller, and a larger Earth gives a larger shadow). The Sun's angular radius is δ = 0.267°. The secular J2 drift of each orbit's node and perigee over the span is left out of the hand arithmetic; for `station` (node 5° per day) it lowers β and so the fraction, for the others it is under 0.7° over the span, and the throwaway checks below include it.

**The geometry for a near-circular orbit.** Let h be the orbit's normal, h = (sin i sin Ω, −sin i cos Ω, cos i). The Sun's elevation above the orbit plane is β, with sin β = s · h = sin i sin Ω. The Earth's angular radius seen from the spacecraft at distance r is ρ = asin(R/r). Let θ be the angle between the direction to the Earth's centre and the direction to the Sun's centre. The spacecraft is in the penumbra while ρ − δ < θ < ρ + δ, and in the umbra for θ < ρ − δ. On a circular orbit cos θ = cos β cos ψ, where ψ is the angle in the orbit plane from the point opposite the Sun. The smallest θ is |β| (at ψ = 0), so the orbit meets the penumbra if and only if |β| < ρ + δ. A crossing of the penumbra is the stretch where θ goes from ρ + δ to ρ − δ, that is cos θ changes by cos(ρ − δ) − cos(ρ + δ) = 2 sin ρ sin δ. At the crossing cos β cos ψ = cos ρ, and cos θ changes at the rate cos β sin ψ per radian of ψ, so the crossing spans

    Δψ = 2 sin ρ sin δ / √( cos²β − cos²ρ )

in orbital angle, and takes t_c = Δψ / n at the mean motion n. There are two crossings per eclipsed revolution (one in, one out). With N crossings in the span T, the fraction is N × t_c / T. Where a simplification is needed it is made on the side of the larger fraction: the number of revolutions is rounded up to a whole number of shadow passes (so N counts a partial pass whole), and r, β and the durations are taken at the value that makes the fraction larger.

**`station`** (a = 6,778,137 m, e = 0.001, i = 51.6°, Ω = 20°, 1 day).
- sin β = sin 51.6° × sin 20° = 0.78369 × 0.34202 = 0.26804, so β = 15.55°. By the end of the day the Sun's motion may have moved this by up to 1.4°; larger β gives a larger Δψ, so I use β = 15.55° + 1.4° = 16.95°. (The node regresses 5° per day by J2, which lowers β, and is not used.)
- ρ = asin(6,378,137 / 6,778,137) = asin(0.94099) = 70.22°. For e = 0.001 the radius runs from 6,771,359 to 6,784,915 m and ρ from 70.38° to 70.06°; the fraction below changes by less than 0.01 %. |β| = 16.95° < ρ: the orbit is eclipsed, in the umbra for part of each revolution.
- cos²β = 0.91501, cos²ρ = 0.11454, so √(cos²β − cos²ρ) = 0.89469. Δψ = 2 × 0.94099 × 0.004660 / 0.89469 = 0.009802 rad = 0.5616°.
- n = √(GM/a³) = 1.131367e-3 rad/s (period 5553.6 s), so t_c = 0.009802 / 1.131367e-3 = 8.66 s per crossing.
- One day is 86,400 s = 15.56 revolutions, taken as 16 passes, so N = 32 crossings.
- Fraction = 32 × 8.66 s / 86,400 s = 3.2090e-3. Relative error = 0.5 × 3.2090e-3 + 1.7e-5 = 1.6215e-3, rounded up to **1.63e-3**.
- Check (a throwaway numerical run outside the repository: two-body motion, the secular J2 drift, a low-precision Sun, penumbra measured every second): 274 s of penumbra in the day, a fraction of 3.17e-3, under the 3.21e-3 used.

**`sun-synchronous`** (a = 7,078,137 m, e = 0.001, i = 98.19°, Ω = 80°, 1 day).
- sin β = sin 98.19° × sin 80° = 0.98983 × 0.98481 = 0.97479, so |β| = 77.10°. With the Sun's motion over the day (up to 1.4°) the orbit plane is no closer than 75.7° to the Sun.
- ρ is largest at perigee, r = a (1 − e) = 7,071,059 m: ρ = asin(0.90201) = 64.42°, and ρ + δ = 64.69°.
- 75.7° > 64.69°, by 11°: **not eclipsed** at any time of the day. (This is a dawn-dusk orbit, close to the terminator, which is why it stays in sunlight at the equinox.) Relative error = **1.7e-5**.

**`gps`** (a = 26,559,800 m, e = 0.01, i = 55°, Ω = 120°, 3 days).
- sin β = sin 55° × sin 120° = 0.81915 × 0.86603 = 0.70940, so β = 45.19°. With the Sun's motion over three days (up to 3.4°) the angle is no smaller than 41.8°.
- ρ at perigee, r = a (1 − e) = 26,294,202 m: ρ = asin(0.24257) = 14.04°, and ρ + δ = 14.31°.
- 41.8° > 14.31°, by 27°: **not eclipsed**. Relative error = **1.7e-5**.

**`geostationary`** (a = 42,164,170 m, e = 0.0003, i = 0.05°, Ω = 0°, ν = 200°, 3 days).
- The orbit plane is the equator within 0.05°, so β is the Sun's declination within 0.05°: sin β = sin 0.05° × sin 0° = 0 at the assumed Sun, and at most 0.15° + 0.39° × 3 + 0.05° = 1.4° over the span (the actual declination, not the 3.4° displacement angle, because the plane is the equator).
- ρ = asin(6,378,137 / 42,164,170) = asin(0.15126) = 8.70°. 1.4° < ρ: **eclipsed**, which is the equinox shadow season the task names.
- I take β = 1.4°, the larger Δψ: cos²β = 0.99940, cos²ρ = 0.97712, Δψ = 2 × 0.15127 × 0.004660 / √(0.99940 − 0.97712) = 0.009444 rad = 0.5411° (0.534° at β = 0).
- n = 7.29212e-5 rad/s (period 86164 s), so t_c = 129.5 s per crossing.
- Number of crossings: at the epoch the spacecraft is at argument of latitude u = ω + ν = 200°, and the point opposite the Sun is at 180°, so it stands 20° beyond it in the sense of motion and is out of the shadow (the shadow reaches ±8.7° about it). The centres of the three shadow passes are 340°, 700° and 1,060° of motion later: 22.6 h, 46.5 h and 70.5 h at 15.04° per hour. The last exit is about 0.6 h after its centre, 71.1 h, inside the 72 h span, and a fourth pass would come at 94 h. So three passes, N = 6 crossings. The Sun's own motion of 3° moves each pass by about 0.2 h and leaves this count unchanged.
- Fraction = 6 × 129.5 s / 259,200 s = 2.9979e-3. Relative error = 0.5 × 2.9979e-3 + 1.7e-5 = 1.5160e-3, rounded up to **1.52e-3**.
- Check (same throwaway run): 768 s of penumbra in three days, 2.96e-3, six crossings of 128 s.

**The two eccentric orbits.** The circular formula does not hold, because r, the angular speed and ρ change along the orbit. Where the shadow is crossed, with p = a (1 − e²), h = √(GM p), I use the two-body motion: the angular rate ψ̇ = h / r², the radial speed ṙ = (GM / h) e sin ν, and the Earth's angular radius changing as ρ̇ = −(tan ρ / r) ṙ. With g = θ − ρ, the crossing starts at g = +δ and ends at g = −δ, so

    t_c = 2 δ / |ġ|,    ġ = θ̇ − ρ̇,    θ̇ = ± cos β sin ψ ψ̇ / sin θ

(θ̇ is positive when the spacecraft is moving away from the point opposite the Sun, negative when it is approaching it). The duration is the longer of the two crossings.

**`transfer`** (a = 24,396,137 m, e = 0.728312, i = 27°, Ω = 10°, ω = 178°, ν = 0°, 2 days).
- Perigee radius a (1 − e) = 6,628,138 m, apogee 42,164,136 m, p = 11,455,490 m, period 37,922 s.
- Sun: sin β = sin 27° × sin 10° = 0.45399 × 0.17365 = 0.07884, β = 4.52°, so the Sun lies close to the orbit plane. With P = (cos Ω, sin Ω, 0) the direction of the node and Q = (−cos i sin Ω, cos i cos Ω, sin i): s · P = 0.98481 and s · Q = −0.15472, so the Sun is at u = −8.93° in the plane and the point opposite it is at u = 171.07°. Perigee (u = ω = 178°) is 6.9° past that point: the spacecraft starts deep in the shadow, with g = θ − ρ = −66° (ρ = 74.2° at perigee).
- Where the shadow is left and entered: g changes sign between ν = 40° and 50° (g = −13.1° and +2.2°) and between ν = −60° and −50° (g = +3.8° and −11.6°). Solving, the exit is at ν = 48.55°, the entry at ν = −57.5°. So the shadow is crossed on the near-perigee stretch, at r = 7,729 km and 8,234 km, and the orbit is **eclipsed**, with a penumbra crossing each time.
- Exit, ν = 48.55°: r = 7,729 km, θ = ρ = 55.60°, ψ = 55.48°, ψ̇ = h/r² = 1.1311e-3 rad/s, ṙ = 3,220 m/s. θ̇ = +cos β sin ψ ψ̇ / sin θ = +1.1260e-3 rad/s, ρ̇ = −(tan 55.60° / 7.729e6) × 3,220 = −6.087e-4 rad/s, ġ = 1.7346e-3 rad/s, t_c = 2 × 0.004660 / 1.7346e-3 = 5.37 s.
- Entry, ν = −57.5°: r = 8,234 km, θ = ρ = 50.7°, ψ̇ = 9.968e-4 rad/s, ṙ = −3,623 m/s. θ̇ = −9.916e-4 rad/s, ρ̇ = +5.391e-4 rad/s, ġ = −1.5307e-3 rad/s, t_c = 6.09 s.
- The Sun's motion, the J2 drift of node and perigee and the e = 0.728312 shape change these; in the throwaway run with a moving Sun the nine crossings took 5.25 to 6.25 s. I use **t_c = 6.5 s**, the largest, rounded up.
- Crossings: the span is 2 days = 172,800 s = 4.56 revolutions. The shadow stretch lies around perigee, which is passed at t = 0 (already inside, so the first crossing is an exit), P, 2P, 3P and 4P = 151,688 s; the fifth would come at 189,610 s, and its entry 1,270 s earlier, after the span ends. That is 9 crossings; I count 5 passes × 2 = **N = 10**.
- Fraction = 10 × 6.5 s / 172,800 s = 3.7616e-4. Relative error = 0.5 × 3.7616e-4 + 1.7e-5 = 2.0508e-4, rounded up to **2.06e-4**.

**`molniya`** (a = 26,554,000 m, e = 0.72, i = 63.4°, Ω = 250°, ω = 270°, ν = 180°, 2 days).
- Perigee radius a (1 − e) = 7,435,120 m (ρ = asin(0.85784) = 59.07°), apogee 45,672,880 m, p = 12,788,406 m, period 43,063 s (4.0 revolutions in the span).
- Sun: sin β = sin 63.4° × sin 250° = 0.89415 × (−0.93969) = −0.84022, so |β| = 57.16° (cos β = 0.5422). s · P = cos 250° = −0.34202 and s · Q = −cos 63.4° sin 250° = +0.42076, so the point opposite the Sun is at u = 309.1°, which is ν = 39.1° (u = ω + ν).
- For a point on the orbit to be in shadow, θ must come below ρ + δ. θ is smallest, as seen against ρ, near the point opposite the Sun, but r is large there (8,201 km, ρ = 51.05° against θ = 57.2°). The gap g = θ − ρ along the orbit, at the assumed Sun: ν = −10°: 10.7°; 0° (perigee): 6.04°; 10°: 3.25°; **20°: 2.44°**; 30°: 3.56°; 40°: 6.47°; 60°: 16.9°; and larger everywhere else (the far side, ν from 90° to 270°, is more than 40°). The smallest gap is **2.43°**, at ν about 20°, r = 7,628 km (θ = 59.18°, ρ = 56.74°). Eclipse needs g < δ = 0.267°.
- The Sun's motion closes this gap. The Sun moves along the ecliptic in the direction t = (0, 0.917, 0.398); the spacecraft's direction at ν = 20° (u = 290°) is r̂ = (−0.512, −0.177, −0.840), so r̂ · t = −0.497 and dθ/dλ = r̂ · t / sin θ = −0.497 / 0.859 = −0.58. Over the 2.34° the Sun is displaced from the assumed direction (0.37° at the epoch, 1.97° in two days), θ falls by 0.58 × 2.34° = 1.35°, leaving g = 1.08°. A throwaway run with a moving Sun and the secular drift of node and perigee gave a smallest gap of 1.19° over the two days. The short-period motion of the radius is of the order of 10 km, which moves ρ by 0.1° to 0.2°.
- The remaining margin, 1.08° − 0.27° = 0.8°, is larger than anything left out: **not eclipsed**. (Had it been under about 0.3°, I would have treated the orbit as eclipsed and used the crossing duration of the perigee stretch.) Relative error = **1.7e-5**.

**The six relative errors of the radiation pressure.**

| Orbit | Eclipsed | Crossings N | Crossing t_c | Fraction of the span | Relative error |
|---|---|---|---|---|---|
| `station` | yes | 32 | 8.66 s | 3.209e-3 | 1.63e-3 |
| `sun-synchronous` | no | 0 | | 0 | 1.7e-5 |
| `gps` | no | 0 | | 0 | 1.7e-5 |
| `geostationary` | yes | 6 | 129.5 s | 2.998e-3 | 1.52e-3 |
| `transfer` | yes | 10 | 6.5 s | 3.762e-4 | 2.06e-4 |
| `molniya` | no (margin 1.08°) | 0 | | 0 | 1.7e-5 |

The three eclipsed values are rounded up to three significant figures and are taken as given inputs of the table below.

### The bounds

Level G was added on 2026-11-28, after the independent review, for `station` and `transfer` only: it is level D's force model with drag added and no radiation pressure. The review found that both drag rows of level F are too noisy to use, because they inherit the shadow-edge noise of the radiation term; level G isolates drag. Its two rows were written from the rule and the task's size table alone, before any reference trajectory for level G existed. The drag size used is the table's, which was measured as the difference of levels F and E. The allowance is the symbol `max(1e-3 m, 3 × noise)` (`max(1e-6 m/s, 3 × noise)`), with a provisional value for 1e-3 m (1e-6 m/s), to be filled in by the reference author. The table has 34 rows.

Each row gives the arithmetic term by term: the allowance, then one product of relative error and size for each term the level holds, all inside 3 × ( ... ). Sizes are in m for the position column and m/s for the velocity column; the relative errors are 9.7e-9 (J2, rest of field), 2.0e-4 (Sun and Moon), the radiation value of the table above, and 1e-5 (drag). Nothing is rounded before the sum; each bound is given to three significant figures. At levels E and F the allowance is the symbol `max(1e-3 m, 3 × noise)` (`max(1e-6 m/s, 3 × noise)` in velocity), which is filled in at Step 5 from the stored noise. The value shown for those rows is **provisional**: it is the bound if the allowance were 1e-3 m (1e-6 m/s). The final bound is at least that.

| Orbit | Level | Terms the level holds | Position bound: arithmetic (m) | Position bound (m) | Velocity bound: arithmetic (m/s) | Velocity bound (m/s) |
|---|---|---|---|---|---|---|
| `station` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `station` | B | J2 | 3 × (1e-3 + 9.7e-9 × 307700) | 0.0120 | 3 × (1e-6 + 9.7e-9 × 618) | 2.10e-5 |
| `station` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 307700 + 9.7e-9 × 13420) | 0.0123 | 3 × (1e-6 + 9.7e-9 × 618 + 9.7e-9 × 14.6) | 2.14e-5 |
| `station` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 307700 + 9.7e-9 × 13420 + 2.0e-4 × 100.1) | 0.0724 | 3 × (1e-6 + 9.7e-9 × 618 + 9.7e-9 × 14.6 + 2.0e-4 × 0.11) | 8.74e-5 |
| `station` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × 0.1427) = 0.4282 + 9.7e-9 × 307700 + 9.7e-9 × 13420 + 2.0e-4 × 100.1 + 1.63e-3 × 5.13) | 1.38 (allowance 0.4282 m, filled in at Step 5; provisional value was 0.0975) | 3 × (max(1e-6, 3 × 1.6158e-4) = 4.8475e-4 + 9.7e-9 × 618 + 9.7e-9 × 14.6 + 2.0e-4 × 0.11 + 1.63e-3 × 5.8e-3) | 1.57e-3 (allowance 4.8475e-4 m/s, filled in at Step 5; provisional value was 1.16e-4) |
| `station` | F | J2, rest of field, Sun and Moon, radiation, drag | 3 × (max(1e-3, 3 × 0.0469) = 0.1407 + 9.7e-9 × 307700 + 9.7e-9 × 13420 + 2.0e-4 × 100.1 + 1.63e-3 × 5.13 + 1e-5 × 17390) | 1.04 (allowance 0.1407 m, filled in at Step 5; provisional value was 0.619) | 3 × (max(1e-6, 3 × 5.3146e-5) = 1.5944e-4 + 9.7e-9 × 618 + 9.7e-9 × 14.6 + 2.0e-4 × 0.11 + 1.63e-3 × 5.8e-3 + 1e-5 × 19.6) | 1.18e-3 (allowance 1.5944e-4 m/s, filled in at Step 5; provisional value was 7.04e-4) |
| `station` | G | J2, rest of field, Sun and Moon, drag (no radiation) | 3 × (max(1e-3, 3 × 2.1918e-5) = 1e-3 + 9.7e-9 × 307700 + 9.7e-9 × 13420 + 2.0e-4 × 100.1 + 1e-5 × 17390) | 0.594 (allowance 1e-3 m, filled in by the reference author; provisional value was 0.594) | 3 × (max(1e-6, 3 × 2.474e-8) = 1e-6 + 9.7e-9 × 618 + 9.7e-9 × 14.6 + 2.0e-4 × 0.11 + 1e-5 × 19.6) | 6.75e-4 (allowance 1e-6 m/s, filled in by the reference author; provisional value was 6.75e-4) |
| `sun-synchronous` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `sun-synchronous` | B | J2 | 3 × (1e-3 + 9.7e-9 × 2066000) | 0.0631 | 3 × (1e-6 + 9.7e-9 × 2180) | 6.64e-5 |
| `sun-synchronous` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 2066000 + 9.7e-9 × 15300) | 0.0636 | 3 × (1e-6 + 9.7e-9 × 2180 + 9.7e-9 × 15.6) | 6.69e-5 |
| `sun-synchronous` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 2066000 + 9.7e-9 × 15300 + 2.0e-4 × 67.2) | 0.104 | 3 × (1e-6 + 9.7e-9 × 2180 + 9.7e-9 × 15.6 + 2.0e-4 × 0.066) | 1.06e-4 |
| `sun-synchronous` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × 1.3281e-5) = 1e-3 + 9.7e-9 × 2066000 + 9.7e-9 × 15300 + 2.0e-4 × 67.2 + 1.7e-5 × 1.93) | 0.104 (allowance 1e-3 m, filled in at Step 5; provisional value was 0.104) | 3 × (max(1e-6, 3 × 1.4166e-8) = 1e-6 + 9.7e-9 × 2180 + 9.7e-9 × 15.6 + 2.0e-4 × 0.066 + 1.7e-5 × 2.5e-3) | 1.07e-4 (allowance 1e-6 m/s, filled in at Step 5; provisional value was 1.07e-4) |
| `gps` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `gps` | B | J2 | 3 × (1e-3 + 9.7e-9 × 59950) | 4.74e-3 | 3 × (1e-6 + 9.7e-9 × 8.14) | 3.24e-6 |
| `gps` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 59950 + 9.7e-9 × 1701) | 4.79e-3 | 3 × (1e-6 + 9.7e-9 × 8.14 + 9.7e-9 × 0.236) | 3.24e-6 |
| `gps` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 59950 + 9.7e-9 × 1701 + 2.0e-4 × 8541) | 5.13 | 3 × (1e-6 + 9.7e-9 × 8.14 + 9.7e-9 × 0.236 + 2.0e-4 × 1.32) | 7.95e-4 |
| `gps` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × 4.6959e-6) = 1e-3 + 9.7e-9 × 59950 + 9.7e-9 × 1701 + 2.0e-4 × 8541 + 1.7e-5 × 505) | 5.16 (allowance 1e-3 m, filled in at Step 5; provisional value was 5.16) | 3 × (max(1e-6, 3 × 6.7922e-10) = 1e-6 + 9.7e-9 × 8.14 + 9.7e-9 × 0.236 + 2.0e-4 × 1.32 + 1.7e-5 × 0.056) | 7.98e-4 (allowance 1e-6 m/s, filled in at Step 5; provisional value was 7.98e-4) |
| `geostationary` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `geostationary` | B | J2 | 3 × (1e-3 + 9.7e-9 × 59040) | 4.72e-3 | 3 × (1e-6 + 9.7e-9 × 4.31) | 3.13e-6 |
| `geostationary` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 59040 + 9.7e-9 × 5599) | 4.88e-3 | 3 × (1e-6 + 9.7e-9 × 4.31 + 9.7e-9 × 0.407) | 3.14e-6 |
| `geostationary` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 59040 + 9.7e-9 × 5599 + 2.0e-4 × 20840) | 12.5 | 3 × (1e-6 + 9.7e-9 × 4.31 + 9.7e-9 × 0.407 + 2.0e-4 × 1.58) | 9.51e-4 |
| `geostationary` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × 7.0451e-5) = 1e-3 + 9.7e-9 × 59040 + 9.7e-9 × 5599 + 2.0e-4 × 20840 + 1.52e-3 × 1382) | 18.8 (allowance 1e-3 m, filled in at Step 5; provisional value was 18.8) | 3 × (max(1e-6, 3 × 5.5846e-9) = 1e-6 + 9.7e-9 × 4.31 + 9.7e-9 × 0.407 + 2.0e-4 × 1.58 + 1.52e-3 × 0.077) | 1.30e-3 (allowance 1e-6 m/s, filled in at Step 5; provisional value was 1.30e-3) |
| `transfer` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `transfer` | B | J2 | 3 × (1e-3 + 9.7e-9 × 2075000) | 0.0634 | 3 × (1e-6 + 9.7e-9 × 238) | 9.93e-6 |
| `transfer` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 2075000 + 9.7e-9 × 10890) | 0.0637 | 3 × (1e-6 + 9.7e-9 × 238 + 9.7e-9 × 1.46) | 9.97e-6 |
| `transfer` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 2075000 + 9.7e-9 × 10890 + 2.0e-4 × 6284) | 3.83 | 3 × (1e-6 + 9.7e-9 × 238 + 9.7e-9 × 1.46 + 2.0e-4 × 0.944) | 5.76e-4 |
| `transfer` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × 0.05316) = 0.1595 + 9.7e-9 × 2075000 + 9.7e-9 × 10890 + 2.0e-4 × 6284 + 2.06e-4 × 91.8) | 4.37 (allowance 0.1595 m, filled in at Step 5; provisional value was 3.89) | 3 × (max(1e-6, 3 × 6.5054e-6) = 1.9516e-5 + 9.7e-9 × 238 + 9.7e-9 × 1.46 + 2.0e-4 × 0.944 + 2.06e-4 × 0.022) | 6.46e-4 (allowance 1.9516e-5 m/s, filled in at Step 5; provisional value was 5.90e-4) |
| `transfer` | F | J2, rest of field, Sun and Moon, radiation, drag | 3 × (max(1e-3, 3 × 0.06747) = 0.2024 + 9.7e-9 × 2075000 + 9.7e-9 × 10890 + 2.0e-4 × 6284 + 2.06e-4 × 91.8 + 1e-5 × 13080) | 4.89 (allowance 0.2024 m, filled in at Step 5; provisional value was 4.28) | 3 × (max(1e-6, 3 × 8.3179e-6) = 2.4954e-5 + 9.7e-9 × 238 + 9.7e-9 × 1.46 + 2.0e-4 × 0.944 + 2.06e-4 × 0.022 + 1e-5 × 1.65) | 7.11e-4 (allowance 2.4954e-5 m/s, filled in at Step 5; provisional value was 6.39e-4) |
| `transfer` | G | J2, rest of field, Sun and Moon, drag (no radiation) | 3 × (max(1e-3, 3 × 2.5832e-5) = 1e-3 + 9.7e-9 × 2075000 + 9.7e-9 × 10890 + 2.0e-4 × 6284 + 1e-5 × 13080) | 4.23 (allowance 1e-3 m, filled in by the reference author; provisional value was 4.23) | 3 × (max(1e-6, 3 × 2.1933e-9) = 1e-6 + 9.7e-9 × 238 + 9.7e-9 × 1.46 + 2.0e-4 × 0.944 + 1e-5 × 1.65) | 6.26e-4 (allowance 1e-6 m/s, filled in by the reference author; provisional value was 6.26e-4) |
| `molniya` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `molniya` | B | J2 | 3 × (1e-3 + 9.7e-9 × 100600) | 5.93e-3 | 3 × (1e-6 + 9.7e-9 × 7.53) | 3.22e-6 |
| `molniya` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 100600 + 9.7e-9 × 1393) | 5.97e-3 | 3 × (1e-6 + 9.7e-9 × 7.53 + 9.7e-9 × 0.0154) | 3.22e-6 |
| `molniya` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 100600 + 9.7e-9 × 1393 + 2.0e-4 × 2600) | 1.57 | 3 × (1e-6 + 9.7e-9 × 7.53 + 9.7e-9 × 0.0154 + 2.0e-4 × 0.335) | 2.04e-4 |
| `molniya` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × 9.1439e-6) = 1e-3 + 9.7e-9 × 100600 + 9.7e-9 × 1393 + 2.0e-4 × 2600 + 1.7e-5 × 77.4) | 1.57 (allowance 1e-3 m, filled in at Step 5; provisional value was 1.57) | 3 × (max(1e-6, 3 × 9.4821e-10) = 1e-6 + 9.7e-9 × 7.53 + 9.7e-9 × 0.0154 + 2.0e-4 × 0.335 + 1.7e-5 × 7.2e-3) | 2.05e-4 (allowance 1e-6 m/s, filled in at Step 5; provisional value was 2.05e-4) |

### Assumed of the propagator

- The propagator is given the reference's own GM of the Sun and of the Moon, and its radiation pressure at one astronomical unit, which the fixture carries. Where W-O chooses another constant for the app (D-41), the difference is a known offset that W-O computes; it is not part of this budget.
- The field, its constants and coefficients, the spacecraft (mass, areas, coefficients), the Earth ellipsoid and the exponential atmosphere are the same on both sides and add nothing, as the rule states.
- The propagator's own step error is W-O's to keep inside the allowance for the two integrations, shown by halving its tolerance.

## The reference (added by the reference author, after the budget was committed)

Everything below was produced after the budget above was committed (commit `edda7a0`). The only change made to the budget is the one its rule leaves open: the allowance for the two integrations of the eight E and F rows, and their bounds, are filled in from the stored noise; each of those cells keeps the provisional value it replaced.

### What was built

- **Generator:** `tests/fixtures/astro/trajectories/make_trajectories.py <orekit-data zip> <scratch folder>`, with `requirements-orekit.txt` (pins `orekit_jpype==13.1.9.0` and `jpype1==1.7.1`, and includes `../requirements.txt`) and a `README.md` on the environment, the data set and how it is checked.
- **Versions** (read from the running environment and written into every fixture): Orekit 13.1.9 (the jar the classes were loaded from), Hipparchus 4.0.3, `orekit_jpype` 13.1.9.0, `jpype1` 1.7.1, Java 21.0.13.1, pyerfa 2.0.1.5; Python 3.13.18.
- **The data set:** `orekit-data` at commit `2d6edc9118983d95c51303df05db16ada90b7ee2`, fetched with plain `curl -L` as the archive of that commit. The generator reads the archive's comment and stops unless it is the commit id (it is). The archive fetched on 2026-11-28 has 21,179,832 bytes and SHA-256 `70c5b18fd33ac5f7131fd9442863910efb28056ab0b00c7633847e4a474a108c`, not the plan's 21,153,768 bytes and `a61e1384…`. The difference is the packing, not the content as far as the sizes show: the plan's archive was `orekit-data-main.zip`, whose top folder `orekit-data-main` is 36 characters shorter than `orekit-data-<commit>`, and 36 characters × 2 headers × 362 entries = 26,064 bytes, exactly the difference. Because the archive's bytes depend on how the host packs it, the fixtures also carry `contentSha256`, a hash of the files with the top folder removed (`4c509a3c…22e5e2`, 352 files), which any later archive of the same commit should reproduce.
- **The field:** PF-13's excerpt `tests/fixtures/astro/gravity/EGM2008-to-20.gfc` (checked by its SHA-256) is copied to the scratch folder with `max_degree` rewritten to 20, under a name no file of the data set has (`pf16-egm2008-to-20.gfc`); the potential readers are cleared and `ICGEMFormatReader('pf16-egm2008-to-20.gfc', False)` added. Both providers (degree 20 order 20, and degree 2 order 0) report GM 398600441500000.0, radius 6378136.3 and `TIDE_FREE`, asserted.
- **The trajectories:** for each orbit and level, a `NumericalPropagator` with `DormandPrince853Integrator(1e-3, 300, …)`, `NumericalPropagator.tolerances(1e-9, orbit, CARTESIAN)`, Cartesian orbit type, `mu` the field's GM, mass 1,000 kg. The hourly states are written by a fixed-step handler (every 3,600 s, from the integrator's own interpolation) on the run at 1e-9 m; its last state is asserted equal to the state `propagate` returns. The same level is run again at 1e-7 m and `noise` is the distance between the two end states, in position and in velocity.
- **The fixtures**, in bytes (after the review round, with level G): `orekit-station.json` 31,743; `orekit-sun-synchronous.json` 23,340; `orekit-gps.json` 62,346; `orekit-geostationary.json` 62,351; `orekit-transfer.json` 58,633; `orekit-molniya.json` 42,593; `orekit-ties.json` 103,099. Together 384,105 bytes (371,802 before level G). The limit of about 1.5 MB at which this package was to stop and report was set in the orchestrating session's brief to this seat, from the repository's rule that no tracked file outside `public/` passes 1 MB; the task and the plan give no limit of their own.
- **Reproducible:** the generator was run twice on the final script; the seven JSON files were byte-identical between the runs, and so was everything it prints. Nothing in it is random or depends on the clock. Three fields depend on the machine or the fetch rather than on the reference: `versions.java` (the Java runtime's version string) and the archive's `data.archive.bytes` and `data.archive.sha256` (the host packs archives on request). A rebuild elsewhere can therefore differ in those bytes with every number of the trajectories and ties the same; the test pins none of the three.
- **The test:** `tests/astro-trajectories.test.ts`, the seven cases of Step 3, and since the review round an eighth, `each level adds the term the plan measured`.

### The constants of item iv

| Constant | Value | Read from |
|---|---|---|
| GM of the Sun | 1.3271244004127946e20 m³/s² | the object: `CelestialBodyFactory.getSun().getGM()` (DE-440 file of the data set) |
| GM of the Moon | 4.902800118457551e12 m³/s² | the object: `CelestialBodyFactory.getMoon().getGM()` |
| Reference distance | 149,597,870,000 m (700 m short of the astronomical unit) | the class: `SolarRadiationPressure.D_REF`, a private static field read by reflection |
| Reference pressure | 4.56e-6 N/m² at that distance | the class: `SolarRadiationPressure.P_REF`, read by reflection |
| kRef = P_REF·D_REF² | 1.0205062355092827e17 N | the force object's field `kRef`; also measured from the acceleration on a sunlit state, 1.0205062355092829e17 (2e-16 apart) |
| Sun radius used for the shadow | 695,700,000 m | the force object's occultation engine, `getOccultedRadius()` |
| Occulting body | the ellipsoid 6,378,137 m, flattening 1/298.257223563 | the force object's occultation engine, `getOcculting()` |
| Shadow model | conical, umbra and penumbra, the Earth the only occulting body; the lighting ratio is 1 minus the overlap of the Earth's and the Sun's apparent discs over the Sun's disc, with the Earth's limb taken on the ellipsoid | quoted from the documentation and source of the pinned version (`SolarRadiationPressure.java`, `OccultationEngine.java` at the tag 13.1.9 on gitlab.orekit.org), not from an object |

### The ties against their bounds

| Case | Bound | Worst measured |
|---|---|---|
| two-body: the reference is a Kepler orbit (level A, every stored time, against `keplerUniversal` with GM 3.986004415e14) | 1e-3 m, 1e-6 m/s | 9.02e-6 m (`molniya`), 8.57e-9 m/s (`station`) |
| the field: Orekit's acceleration equals the base's (200 points) | 1e-10 relative | 3.92e-16 |
| the frames: Orekit's Earth-fixed frame against the base's (73 instants) | 9.7e-9 rad (2 mas) | 2.54e-9 rad (0.524 mas) |
| the Sun and the Moon: direction (73 instants) | 0.01° each | Sun 0.00128°, Moon 0.000628° |
| the Sun and the Moon: distance | 0.1 % Sun, 0.05 % Moon | Sun 8.0e-5 %, Moon 9.3e-4 % |
| the reference is steady | 1e-3 m at A to D and at G, 0.5 m at E and F | 3.64e-5 m (`transfer` D); 0.143 m (`station` E) |
| the node moves as J2 says (`station`, level B, one day) | within 1 % of the secular rate | −5.01396° against −5.00233°, +0.233 % |
| the files are whole | exact | all fields as the table; 25, 73 or 49 states of six finite numbers in every level |
| each level adds the term the plan measured (review round; 52 figures: J2, rest of field, Sun and Moon, radiation, drag on every orbit that has them) | 1 % of the task's size | 0.243 % in position (`sun-synchronous` radiation, 1.9247 m against 1.92), 0.82 % in velocity (`transfer` radiation, 0.02182 m/s against 0.022, which the task prints to two figures) |
| the same case, level G: \|G − D\| against \|F − E\| | 1 % | 4.1e-5 in position and 4.2e-5 in velocity (`transfer`); 1.8e-6 and 1.0e-6 (`station`) |

Level A worst per orbit, position and velocity: `station` 7.48e-6 m, 8.57e-9 m/s; `sun-synchronous` 9.10e-7 m, 8.91e-10 m/s; `gps` 2.27e-6 m, 3.32e-10 m/s; `geostationary` 6.47e-6 m, 4.65e-10 m/s; `transfer` 2.40e-6 m, 2.25e-9 m/s; `molniya` 9.02e-6 m, 6.09e-9 m/s. These include the error of the integrator's interpolation at the hourly states.

### The noise of each trajectory

The distance between the end states at 1e-7 m and at 1e-9 m, as stored in `noise`.

| Orbit | Level | Noise in position (m) | Noise in velocity (m/s) |
|---|---|---|---|
| `station` | A | 3.442e-6 | 3.934e-9 |
| `station` | B | 2.960e-6 | 3.441e-9 |
| `station` | C | 3.240e-5 | 3.663e-8 |
| `station` | D | 2.199e-5 | 2.477e-8 |
| `station` | E | 1.427e-1 | 1.616e-4 |
| `station` | F | 4.690e-2 | 5.315e-5 |
| `station` | G | 2.192e-5 | 2.474e-8 |
| `sun-synchronous` | A | 1.473e-6 | 1.494e-9 |
| `sun-synchronous` | B | 2.491e-6 | 2.846e-9 |
| `sun-synchronous` | C | 1.173e-5 | 1.250e-8 |
| `sun-synchronous` | D | 2.954e-6 | 3.285e-9 |
| `sun-synchronous` | E | 1.328e-5 | 1.417e-8 |
| `gps` | A | 2.833e-6 | 4.357e-10 |
| `gps` | B | 1.606e-6 | 2.624e-10 |
| `gps` | C | 3.757e-6 | 5.589e-10 |
| `gps` | D | 4.627e-6 | 6.849e-10 |
| `gps` | E | 4.696e-6 | 6.792e-10 |
| `geostationary` | A | 4.587e-6 | 3.336e-10 |
| `geostationary` | B | 1.511e-6 | 1.052e-10 |
| `geostationary` | C | 2.060e-7 | 7.308e-12 |
| `geostationary` | D | 1.733e-6 | 1.398e-10 |
| `geostationary` | E | 7.045e-5 | 5.585e-9 |
| `transfer` | A | 2.832e-5 | 2.537e-9 |
| `transfer` | B | 3.210e-5 | 2.978e-9 |
| `transfer` | C | 2.681e-5 | 2.292e-9 |
| `transfer` | D | 3.641e-5 | 3.576e-9 |
| `transfer` | E | 5.316e-2 | 6.505e-6 |
| `transfer` | F | 6.747e-2 | 8.318e-6 |
| `transfer` | G | 2.583e-5 | 2.193e-9 |
| `molniya` | A | 1.359e-5 | 1.467e-9 |
| `molniya` | B | 8.621e-6 | 8.958e-10 |
| `molniya` | C | 1.359e-5 | 1.495e-9 |
| `molniya` | D | 1.337e-5 | 1.455e-9 |
| `molniya` | E | 9.144e-6 | 9.482e-10 |

The largest noise at levels A to D is 3.64e-5 m (`transfer` D); at E and F it is 0.143 m and 1.62e-4 m/s (`station` E), then 0.0675 m (`transfer` F), 0.0532 m (`transfer` E) and 0.0469 m (`station` F). The other four orbits stay under 7.1e-5 m with radiation pressure on: they are either not eclipsed or, for `geostationary`, cross the penumbra slowly.

### The integration allowance of the E, F and G rows

By the budget's rule, `max(1e-3 m, 3 × noise)` in position and `max(1e-6 m/s, 3 × noise)` in velocity, with the stored noise; the bound is then the budget's arithmetic with that allowance. The table of bounds above now carries these figures. The two G rows, added to the budget by its author after the review and before level G was run, are filled in the same way; for both the allowance stays at its floor, so their final bounds are the provisional ones. Every bound of this report is the three-figure value as printed in the budget's table, some rounded to the nearest figure rather than up (tighter by less than 0.1 %), and none was changed, in either direction, after the reference existed.

| Orbit | Level | Allowance, position (m) | Final position bound (m) | Allowance, velocity (m/s) | Final velocity bound (m/s) |
|---|---|---|---|---|---|
| `station` | E | 3 × 0.1427 = 0.4282 | 1.38 (provisional 0.0975) | 3 × 1.6158e-4 = 4.8475e-4 | 1.57e-3 (provisional 1.16e-4) |
| `station` | F | 3 × 0.0469 = 0.1407 | 1.04 (provisional 0.619) | 3 × 5.3146e-5 = 1.5944e-4 | 1.18e-3 (provisional 7.04e-4) |
| `station` | G | 1e-3 (3 × noise is 6.58e-5) | 0.594 | 1e-6 (3 × noise is 7.42e-8) | 6.75e-4 |
| `sun-synchronous` | E | 1e-3 (3 × noise is 3.98e-5) | 0.104 | 1e-6 | 1.07e-4 |
| `gps` | E | 1e-3 (3 × noise is 1.41e-5) | 5.16 | 1e-6 | 7.98e-4 |
| `geostationary` | E | 1e-3 (3 × noise is 2.11e-4) | 18.8 | 1e-6 | 1.30e-3 |
| `transfer` | E | 3 × 0.05316 = 0.1595 | 4.37 (provisional 3.89) | 3 × 6.5054e-6 = 1.9516e-5 | 6.46e-4 (provisional 5.90e-4) |
| `transfer` | F | 3 × 0.06747 = 0.2024 | 4.89 (provisional 4.28) | 3 × 8.3179e-6 = 2.4954e-5 | 7.11e-4 (provisional 6.39e-4) |
| `transfer` | G | 1e-3 (3 × noise is 7.75e-5) | 4.23 | 1e-6 (3 × noise is 6.58e-9) | 6.26e-4 |
| `molniya` | E | 1e-3 (3 × noise is 2.74e-5) | 1.57 | 1e-6 | 2.05e-4 |

### Is the stored noise under a hundredth of the row's bound?

The test is on the position bound, as Step 5 asks; the velocity ratio is given beside it for information and gives the same answer on every row.

| Orbit | Level | Position bound (m) | Noise / bound | Under a hundredth? | Velocity bound (m/s) | Noise / bound (velocity, for information) |
|---|---|---|---|---|---|---|
| `station` | A | 0.003 | 1.15e-3 | yes | 3e-6 | 1.31e-3 |
| `station` | B | 0.012 | 2.48e-4 | yes | 2.1e-5 | 1.64e-4 |
| `station` | C | 0.0123 | 2.62e-3 | yes | 2.14e-5 | 1.71e-3 |
| `station` | D | 0.0724 | 3.04e-4 | yes | 8.74e-5 | 2.83e-4 |
| `station` | E | 1.38 | 1.03e-1 | **no: not usable as it stands** (0.1427 m against a hundredth of 1.38 m, 0.0138 m) | 0.00157 | 1.03e-1 |
| `station` | F | 1.04 | 4.52e-2 | **no: not usable as it stands** (0.0469 m against a hundredth of 1.04 m, 0.0104 m) | 0.00118 | 4.51e-2 |
| `station` | G | 0.594 | 3.69e-5 | yes | 0.000675 | 3.66e-5 |
| `sun-synchronous` | A | 0.003 | 4.91e-4 | yes | 3e-6 | 4.98e-4 |
| `sun-synchronous` | B | 0.0631 | 3.95e-5 | yes | 6.64e-5 | 4.28e-5 |
| `sun-synchronous` | C | 0.0636 | 1.84e-4 | yes | 6.69e-5 | 1.87e-4 |
| `sun-synchronous` | D | 0.104 | 2.84e-5 | yes | 0.000106 | 3.08e-5 |
| `sun-synchronous` | E | 0.104 | 1.28e-4 | yes | 0.000107 | 1.33e-4 |
| `gps` | A | 0.003 | 9.44e-4 | yes | 3e-6 | 1.45e-4 |
| `gps` | B | 0.00474 | 3.39e-4 | yes | 3.24e-6 | 8.11e-5 |
| `gps` | C | 0.00479 | 7.84e-4 | yes | 3.24e-6 | 1.72e-4 |
| `gps` | D | 5.13 | 9.02e-7 | yes | 0.000795 | 8.61e-7 |
| `gps` | E | 5.16 | 9.11e-7 | yes | 0.000798 | 8.51e-7 |
| `geostationary` | A | 0.003 | 1.53e-3 | yes | 3e-6 | 1.11e-4 |
| `geostationary` | B | 0.00472 | 3.20e-4 | yes | 3.13e-6 | 3.37e-5 |
| `geostationary` | C | 0.00488 | 4.22e-5 | yes | 3.14e-6 | 2.33e-6 |
| `geostationary` | D | 12.5 | 1.39e-7 | yes | 0.000951 | 1.47e-7 |
| `geostationary` | E | 18.8 | 3.75e-6 | yes | 0.0013 | 4.29e-6 |
| `transfer` | A | 0.003 | 9.44e-3 | yes | 3e-6 | 8.46e-4 |
| `transfer` | B | 0.0634 | 5.06e-4 | yes | 9.93e-6 | 3.00e-4 |
| `transfer` | C | 0.0637 | 4.21e-4 | yes | 9.97e-6 | 2.30e-4 |
| `transfer` | D | 3.83 | 9.50e-6 | yes | 0.000576 | 6.20e-6 |
| `transfer` | E | 4.37 | 1.22e-2 | **no: not usable as it stands** (0.05316 m against a hundredth of 4.37 m, 0.0437 m) | 0.000646 | 1.01e-2 |
| `transfer` | F | 4.89 | 1.38e-2 | **no: not usable as it stands** (0.06747 m against a hundredth of 4.89 m, 0.0489 m) | 0.000711 | 1.17e-2 |
| `transfer` | G | 4.23 | 6.11e-6 | yes | 0.000626 | 3.50e-6 |
| `molniya` | A | 0.003 | 4.53e-3 | yes | 3e-6 | 4.89e-4 |
| `molniya` | B | 0.00593 | 1.45e-3 | yes | 3.22e-6 | 2.78e-4 |
| `molniya` | C | 0.00597 | 2.28e-3 | yes | 3.22e-6 | 4.64e-4 |
| `molniya` | D | 1.57 | 8.54e-6 | yes | 0.000204 | 7.12e-6 |
| `molniya` | E | 1.57 | 5.82e-6 | yes | 0.000205 | 4.63e-6 |

Four rows are **not usable as it stands**: `station` E (the noise is 10.3 % of the bound), `station` F (4.5 %), `transfer` E (1.22 %) and `transfer` F (1.38 %). They are the two low-perigee orbits with radiation pressure on, which the pre-check had already named: the force switches at the edge of the Earth's shadow and the integrator's error there depends on where its steps fall. Under the rule, once the allowance is 3 × noise, a row passes only if the sum of its other terms is more than about 10 times the allowance (noise < 3 × (3 × noise + T) / 100 needs T > 30.3 × noise); on `transfer` that sum is 8.1 (E) and 7.1 (F) times the allowance, on `station` 0.07 (E) and 1.5 (F) times. What would make these rows usable (event detection of the shadow edges in the reference, or a tighter tolerance at levels E and F) is a change to the task's integration settings and is not made here. The other 28 rows of A to F are under a hundredth, the largest ratio being 9.4e-3 (`transfer` A).

**Level G is usable** on both orbits: `station` G's noise is 2.19e-5 m and 2.47e-8 m/s against final bounds of 0.594 m and 6.75e-4 m/s (3.7e-5 of the bound), `transfer` G's 2.58e-5 m and 2.19e-9 m/s against 4.23 m and 6.26e-4 m/s (6.1e-6). Without radiation pressure there is no shadow edge, and the noise falls back to the level of D (2.20e-5 m and 3.64e-5 m).

### The shadow: does the reference agree with the budget's geometry?

The generator runs level E once more for each orbit with two `EclipseDetector`s (penumbra and umbra, Orekit's `OccultationEngine` with the Sun's radius 695,700 km and the same ellipsoid, a check every 10 s) and prints the result. This run is separate from the stored one, because event detection changes the integrator's steps.

| Orbit | Budget (geometry alone) | Orekit along level E | Agrees |
|---|---|---|---|
| `station` | eclipsed; 32 crossings of the penumbra of 8.66 s; fraction 3.209e-3 | eclipsed; 32 penumbra crossings, 273.5 s in penumbra (8.5 s each), 34,099.5 s in umbra; fraction 3.165e-3 | yes |
| `sun-synchronous` | not eclipsed (11° of margin) | no event in the day | yes |
| `gps` | not eclipsed (27° of margin) | no event in the three days | yes |
| `geostationary` | eclipsed; 6 crossings of 129.5 s; fraction 2.998e-3 | eclipsed; 6 crossings, 774.1 s in penumbra (129 s each), 12,086.5 s in umbra; fraction 2.987e-3 | yes |
| `transfer` | eclipsed, starting in the shadow; 9 crossings in the span, counted as 10 of 6.5 s; fraction 3.762e-4 | eclipsed, in the shadow at the epoch; 9 crossings, 51.3 s in penumbra (5.7 s each), 6,072.2 s in umbra; fraction 2.966e-4 | yes |
| `molniya` | not eclipsed (smallest gap 1.08° against 0.267°) | no event in the two days | yes |

On every orbit the reference agrees with the budget on whether the orbit is eclipsed, and on the eclipsed ones the budget's fraction is at or above Orekit's, as its rounding meant it to be.

### The two deliberate breaks

Both were made on the test's own inputs, run, recorded and undone; `git diff` shows no trace of them.

1. **UT1 − UTC = 0 in the frames tie** (`framesAt(s.utc, { dut1: 0, … })`): the case "the frames: Orekit's Earth-fixed frame against the base's" failed, first at the epoch with 6.76e-7 rad against 9.7e-9; all 73 instants exceed the bound, the worst by 7.70e-7 rad (159 mas). Orekit's UT1 − UTC is −0.0093 s there. The other six cases passed.
2. **The field tie given a field with the app's `R_EARTH`** (`{ ...EGM2008_20, radius: 6378137 }`, `R_EARTH` imported from `src/physics/constants`): the case "the field: Orekit's acceleration equals the base's" failed, first at point 1 with 2.25e-10 against 1e-10; 82 of the 200 points exceed the bound, the worst by 5.6e-10. The other six cases passed. This break is the weaker of the two: a radius 0.7 m larger scales each degree-n term by (1 + 1.10e-7)ⁿ, and the non-central terms are about a thousandth of the total, so the total moves by a few times 1e-10; it fails, but by a factor of 5.6 at worst.

### What holds levels C to F (and G) to the task

Only level A is tied to an independent computation: the base's own Kepler step. Level B is tied only through the node rate of one orbit (`station`) within 1 %. For levels C, D, E, F and G nothing independent holds the stored states to the task. What there is: the generator, read against the task's text by the reviewer and found to match; the reviewer's order-of-magnitude figures (drag about 22 km along-track for `station` in a day against the 17.4 km stored; radiation on `geostationary` about 1.4 km against the 1,382 m stored); Orekit's own eclipse geometry, which agrees with the budget's; and the new case `each level adds the term the plan measured`. That case holds what each level adds to the task's table within 1 %, but the table came from a pre-check made with the same library and the same constructors, line for line, so the agreement shows that the generator does what the pre-check did, not that either is right. It does catch a level that is missing or replaced by its neighbour: the reviewer's break below fails it. It does not catch every exchange of two labels by itself: the second reviewer stored level F under the name G and G under F on `station`, and this case still passed, because drag with and without radiation pressure differs by 5 m in 17 km. That exchange is caught by the limit on level G's noise instead, which the gate lowered from 0.5 m to the 1e-3 m of levels A to D for that reason (see "The second review and the gate").

What would still pass unseen: a wrong epoch used consistently on both sides; a wrong body frame given to the field model (for example a frame without polar motion), which would change the field term by far less than 1 %; a wrong mass, area or coefficient, or a wrong atmosphere constant, of a size the term-size case's 1 % cannot see (a 0.5 % error in the drag coefficient, say); and anything common to Orekit and the pre-check.

### What the four not-usable rows mean for W-O

Levels E and F of `station` and `transfer` cannot judge a propagator as they stand: their bounds are set by the reference's own noise at the shadow edge, not by the physics. `station` E's bound, 1.38 m, is 27 % of the 5.13 m that radiation pressure adds, so it cannot tell a propagator with the term from a propagator with a quarter of it missing; `station` F's bound (1.04 m) is smaller than E's only because F's noise happens to be lower (0.047 m against 0.143 m). Drag is judged on level G, which is usable on both orbits. Radiation pressure across a low-orbit shadow edge has no usable row: the usable radiation rows are `sun-synchronous`, `gps` and `molniya`, which are not eclipsed, and `geostationary`, whose penumbra is crossed slowly (129 s a crossing). The remedy is the one named above: event detection of the shadow edges in the reference, or a tighter tolerance at levels E and F; neither is made here, because both change the task's integration settings.

### The runs

- The generator: two runs of the final script, byte-identical outputs (seven files) and identical printed summaries; each about 20 s.
- `npx vitest run tests/astro-trajectories.test.ts`: 7 of 7 passed.
- Before hand-off (first round), once: `npm run -s typecheck` passed; `git diff --name-only origin/main...HEAD` with the uncommitted files, through `node scripts/verification/select-checks.mjs --stdin`, listed the commands typecheck, `npx vite build` and `node scripts/bundle-budget.mjs`, and nine unit files. The build passed and `bundle budget: ok`. The nine unit files (`architecture`, `astro-frames`, `astro-geodesy`, `astro-gravity`, `astro-kepler`, `astro-sun-moon`, `astro-time`, `astro-trajectories`, `repo-hygiene`): 95 of 95 tests passed. No browser, heavy or fleet check was selected.

- Review round, once more: the generator twice on the final script, the seven files byte-identical between the runs and the printed summaries identical; `npx vitest run tests/astro-trajectories.test.ts` 8 of 8; `npm run -s typecheck` passed; `select-checks.mjs` listed the same three commands and nine unit files; the build passed, `bundle budget: ok`, and the nine unit files passed 96 of 96. No browser, heavy or fleet check was selected.

### Not checked

- **Item iv, which constants came from where.** The two GMs, the reference distance and pressure, kRef, the Sun's radius and the occulting ellipsoid were read from the objects (two of them, `D_REF` and `P_REF`, by reflection on private static fields of the class). The description of the shadow model is quoted from the source and its documentation comments at the tag 13.1.9, not from an object; the masking-ratio function itself is private and was not called. The two GMs were not compared by me with JPL's published DE440 constants.
- **The archive.** The archive the plan describes (`orekit-data-main.zip`, 21,153,768 bytes, `a61e1384…`) was not fetched; the one used is the per-commit archive, checked by its comment. That the two hold the same files is inferred from the size difference alone, which matches the renamed top folder exactly; no hash of the plan's archive's contents exists to compare with.
- **The Earth-orientation data** Orekit read were not compared with the IERS files directly; the frames tie compares only the rotation given Orekit's own UT1 − UTC and pole.
- **The hourly states** come from the integrator's interpolation, not from steps that land on the hour. Its error is not measured on its own; at level A it is inside the 9.0e-6 m the Kepler tie measured.
- **`molniya`'s margin to the shadow** was not measured on Orekit's side: only that no eclipse event happened in the two days. The `EclipseDetector`s check every 10 s, so a grazing passage of the penumbra shorter than that could have been missed; with the budget's margin of 1.08° none is expected, but the gap was not measured.
- **The noise as a measure of the reference's error.** The noise is the difference between two tolerances, as the task defines it; whether the 1e-9 m run is itself within that difference of the exact solution of the model was not tested apart, except at level A against Kepler.
- **Velocity in the usable check.** The rule names the position bound; the velocity ratios are given and agree, but no rule applies to them.

## Review round

The independent review of the first commit passed it with fixes and found nothing critical. What it found and what changed:

- **Levels C to F were held by nothing in the test** (Important 1). The reviewer replaced C's states by B's and E's and F's by D's in all six files and the test still passed 7 of 7. A case was added, `each level adds the term the plan measured`: for each of the 52 figures of the task's table of term sizes, what the level adds at the end of the span (B − A, C − B, D − C, E − D, F − E) is within 1 % of the table's size, in position and in velocity, with `sun-synchronous` radiation at 1.92 m (the task's 1.93 was a double rounding). Worst 0.243 % in position and 0.82 % in velocity (`transfer` radiation, 0.02182 m/s against the two-figure 0.022; the reviewer's 0.28 % was against 1.93 m in position). The reviewer's break, reproduced on `station`'s file alone (C ← B, E ← D, F ← D) and then undone (the file compared byte for byte with the generator's output), failed this case and only this one, 7 of 8 passing: C − B, E − D and F − E became zero (ratio 1), D − C became 134 times its size, and G − D against an F − E of zero cannot hold. The limit of what this shows is written above under "What holds levels C to F (and G) to the task".
- **Drag had no usable row** (Important 2). Level G was added for `station` and `transfer`: level D's forces with the drag of level F and no radiation pressure, same integrator, tolerances, stored times and noise. Its two budget rows were written by the budget author before it was run; the reference author filled in their allowance (1e-3 m and 1e-6 m/s on both, the floor) and their final bounds (0.594 m and 6.75e-4 m/s; 4.23 m and 6.26e-4 m/s). G's noise is 2.19e-5 m and 2.58e-5 m, so both rows are usable. The same case checks that |G − D| is within 1 % of |F − E| (a bound set from an estimate before G existed): measured 1.8e-6 and 1.0e-6 (`station`), 4.1e-5 and 4.2e-5 (`transfer`), in position and velocity. `the reference is steady` gains G under the 0.5 m of E and F, and `the files are whole` gains G's presence on exactly the two orbits, its count of states, and the epoch (`2024-03-20T12:00:00Z`, UTC date 2460389.5 + 0.5). No existing assertion was changed or removed: the count of 32 levels and the list of levels A to F are checked as before, on the levels other than G. The section on what the not-usable rows mean for W-O was added.
- **Levels A to F did not move.** After the regeneration with G, `sun-synchronous`, `gps`, `geostationary`, `molniya` and the ties file are byte-identical to the first commit. For `station` and `transfer`, the new file was read, its level G removed, and the rest written again by the generator's own writer: the result is byte-identical to the committed file, and `git diff` of the two files shows insertions only.
- **Minor findings.** The `sun-synchronous` radiation size (Minor 3) is corrected in the plan by the orchestrating session; the test uses 1.92 m. The budget's sentence on the Sun's position at the epoch (Minor 4) was corrected by the budget author, with no number changed. The bounds are the three-figure values as printed, and none was changed after the reference existed (Minor 5). The README now says seven JSON files and names Python 3.13 (Minor 6, 9). The 1.5 MB limit is now attributed to the brief that set it (Minor 7). The "Reproducible" line names all three fields that depend on the machine or the fetch (Minor 9). The PROGRESS row's status stays "In review" for the orchestrating session to fill in when the pull request exists (Minor 8).
- **Counts now:** 34 trajectories; 8 cases in `tests/astro-trajectories.test.ts`, all passing; 96 of 96 in the nine selected unit files; seven fixture files, 384,105 bytes.

## The second review and the gate

**The second review** (a reviewer that wrote none of the work, on the two commits of the review round) found every finding of the first addressed, no existing assertion or bound changed, removed or loosened, levels A to F of the two changed files identical to the first commit and the other five files untouched. It measured the 52 figures of the new case itself (worst 0.243 % in position, 0.818 % in velocity) and added two things.

- *What the 1 % means.* For eight of the 52 figures the rounding of the plan's printed figure alone can take more than half of the 1 %: the radiation term in velocity on `transfer` (0.022 m/s, half-width 2.3 %, measured 0.82 %), `sun-synchronous` (2.5e-3, 2.0 %, 0.59 %), `gps` (0.056, 0.89 %, 0.51 %), `station` (5.8e-3, 0.86 %, 0.69 %), `molniya` (7.2e-3, 0.69 %, 0.32 %) and `geostationary` (0.077, 0.65 %, 0.21 %); the Sun and Moon term in velocity on `sun-synchronous` (0.066, 0.76 %, 0.66 %); and the Sun and Moon term in position on `molniya` if "2,600 m" is read as two figures. For these the case shows that the term is there and of the right size; it does not show 1 %. The bound was set when only the position figures had been measured and is left as it is: it passes, and changing it now would be changing a bound after the result is known.
- *A label exchanged.* With level F stored under the name G and G under F on `station`, all eight cases passed. On `transfer` the same exchange fails (1.11 % in velocity).

**What the gate changed** (the orchestrating session, after the one fix round; nothing else in the test was touched):

- The limit on level G's noise in `the reference is steady` is 1e-3 m, the limit of levels A to D, where the review round had given it the 0.5 m of levels E and F. Level G has no radiation pressure, so it belongs with A to D; its noise is 2.19e-5 m and 2.58e-5 m. With F and G exchanged on `station` the case now fails (0.0469 m against 1e-3 m): run once, the file restored from a copy and `git status` clean of it.
- Three sentences: the results row of that case, the sentence on what the term-size case catches, and the fragment's figure for G against F − E (4.2e-5).

**The gate's own check: the levels integrated without Orekit.** Until now nothing but Orekit itself had reproduced any level beyond the two-body one. `tests/fixtures/astro/evidence/pf16_gate_integration.mjs` integrates the equations of motion with the base's own modules: an order-10 collocation method written for the purpose, the field evaluated in the Earth-fixed frame of `framesAt` (fed Orekit's UT1 − UTC and pole, interpolated between the hourly values), `sunState` and `moonState` with Orekit's GM for the two bodies, and for level G an exponential atmosphere turning with the Earth over the ellipsoid of `geodeticFromEcef`. It starts from each level's stored state at the epoch and is compared with the stored state at the end of the span. The script was written by a seat that had no part in the package and saw only the fixtures, the generator and the base; the orchestrating session ran it again and got the same figures. No constant, sign or convention was adjusted after the first run.

| Orbit, level | Position, end of span | Velocity | The row's bound | Step h against h/2 |
|---|---|---|---|---|
| `station` A | 8.99e-6 m | 1.02e-8 m/s | 3.00e-3 m, 3.00e-6 m/s | 3.1e-6 m |
| `station` B | 6.69e-3 m | 7.54e-6 m/s | 0.0120 m, 2.10e-5 m/s | 1.3e-5 m |
| `station` C | 6.67e-3 m | 7.52e-6 m/s | 0.0123 m, 2.14e-5 m/s | 3.4e-6 m |
| `station` D | 6.16e-3 m | 7.13e-6 m/s | 0.0724 m, 8.74e-5 m/s | 1.8e-6 m |
| `station` G | 5.93e-3 m | 6.87e-6 m/s | 0.594 m, 6.75e-4 m/s | 1.7e-5 m |
| `gps` A | 6.14e-6 m | 9.15e-10 m/s | 3.00e-3 m, 3.00e-6 m/s | 6.7e-6 m |
| `gps` B | 4.15e-4 m | 6.22e-8 m/s | 4.74e-3 m, 3.24e-6 m/s | 1.5e-5 m |
| `gps` C | 4.12e-4 m | 6.18e-8 m/s | 4.79e-3 m, 3.24e-6 m/s | 1.4e-5 m |
| `gps` D | 0.105 m | 1.51e-5 m/s | 5.13 m, 7.95e-4 m/s | 6.3e-6 m |

All nine are inside their rows. What this shows: on a low orbit for one day and a high one for three, the field to degree 20, the Sun and the Moon and the drag of the reference are reproduced by an independent integration through the base's own frame chain, field and series, within the budget. What it shares with the reference: the initial states, the Earth-orientation values, the GM of the Sun and the Moon and the field's coefficients. What it does not cover: levels E and F (radiation pressure), and the other four orbits.

Two further runs say where the differences come from. With Orekit's own Sun and Moon positions `gps` D falls from 0.105 m to 4.1e-4 m, so that row's difference is the base's series, as the budget supposed. With Orekit's own frame matrices the `station` rows fall to 3.7e-5 m (B), 4.5e-5 m (C), 3.1e-5 m (D) and 2.3e-4 m (G), so the 6.7 mm of the low orbit is the frame.

**A finding about the budget's frame term.** The two Earth-fixed frames differ by 0.524 mas at most over the 73 hours, which is 2.5e-9 rad. The budget's rule takes the frame's effect as that angle times the size of the field's terms; for `station` B that is 2.5e-9 × 307.7 km = 0.8 mm. The measured effect is 6.7 mm, a ratio of 2.2e-8, about nine times that estimate: a tilt of the field's axis moves a low orbit by more than its own angle times the term's size, because the displacement accumulates along the track. The rule budgets the frame at 9.7e-9 (2 mas), which gives 3.0 mm, and the bound of 12 mm has room for the 6.7 mm measured. But the rule would not hold a frame that used its whole allowance: at 2 mas the same sensitivity gives about 26 mm, above the 12 mm of the row. So on `station`, rows B and C leave a propagator on the base's frames about 5 mm for everything else, and they pass only because the frames agree four times better than PF-11's bound. No bound is changed for this. It is recorded for W-O (S20 amendment 19 e): if rows B and C of the low orbits prove too tight there, that is a question for the plan and the owner with these numbers, not a reason to move a bound in a package.

**Runs at the gate** (once, after the changes above): `npm run -s typecheck`; the list `scripts/verification/select-checks.mjs` gives for the package's files (the build, the bundle budget, the unit files); the counts are in the change fragment and the pull request. The held-out set of PF-13's gate and its checker join the evidence folder with this package, run once from there: 373 points, acceleration within 5.9e-16 relative (bound 1e-10) and potential 2.2e-16 (bound 1e-12).

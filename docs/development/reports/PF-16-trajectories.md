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
- Levels: A two-body; B adds J2; C swaps J2 for the whole field to degree and order 20 (so the terms held are J2 and the rest of the field); D adds Sun and Moon; E adds radiation pressure; F adds drag (`station` and `transfer` only). That is 32 rows.

### The relative error of the radiation pressure, derived

**What is being estimated.** The reference lowers the radiation force from full to nothing while the spacecraft crosses the Earth's penumbra. A shadow model that differs from it may misplace half of each crossing. So the relative error of the term is half the fraction of the span spent in the penumbra, plus 1.7e-5 for the Sun's distance. For an orbit that never meets the penumbra, only 1.7e-5 remains.

**The Sun at the epoch.** The March equinox of 2024 was at 03:06 UTC on 20 March. The epoch, 12:00 UTC, is 8.9 hours later, so the Sun's ecliptic longitude is about 0.37°, its right ascension about 0.34° and its declination about +0.15°. I assume the Sun lies in the direction of the vernal equinox, **s = (1, 0, 0) in GCRF**. This is wrong by 0.37° at the epoch. The Sun then moves along the ecliptic at 0.986° per day (right ascension 0.99° per day, declination 0.39° per day at the equinox), so over the span it moves away from the assumed direction by 0.37° + 0.986° × days: 1.4° at the end of one day, 2.4° after two, 3.4° after three (rounded up). This matters in two ways. First, the angle β below, between the Sun and the orbit plane, changes by at most that angle; I carry it as a margin on every decision of "eclipsed or not", and for the eclipsed orbits I take β on the side that gives the larger fraction. Second, for `molniya` the margin is thin enough that the direction of the Sun's motion is used, not only its size.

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

Each row gives the arithmetic term by term: the allowance, then one product of relative error and size for each term the level holds, all inside 3 × ( ... ). Sizes are in m for the position column and m/s for the velocity column; the relative errors are 9.7e-9 (J2, rest of field), 2.0e-4 (Sun and Moon), the radiation value of the table above, and 1e-5 (drag). Nothing is rounded before the sum; each bound is given to three significant figures. At levels E and F the allowance is the symbol `max(1e-3 m, 3 × noise)` (`max(1e-6 m/s, 3 × noise)` in velocity), which is filled in at Step 5 from the stored noise. The value shown for those rows is **provisional**: it is the bound if the allowance were 1e-3 m (1e-6 m/s). The final bound is at least that.

| Orbit | Level | Terms the level holds | Position bound: arithmetic (m) | Position bound (m) | Velocity bound: arithmetic (m/s) | Velocity bound (m/s) |
|---|---|---|---|---|---|---|
| `station` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `station` | B | J2 | 3 × (1e-3 + 9.7e-9 × 307700) | 0.0120 | 3 × (1e-6 + 9.7e-9 × 618) | 2.10e-5 |
| `station` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 307700 + 9.7e-9 × 13420) | 0.0123 | 3 × (1e-6 + 9.7e-9 × 618 + 9.7e-9 × 14.6) | 2.14e-5 |
| `station` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 307700 + 9.7e-9 × 13420 + 2.0e-4 × 100.1) | 0.0724 | 3 × (1e-6 + 9.7e-9 × 618 + 9.7e-9 × 14.6 + 2.0e-4 × 0.11) | 8.74e-5 |
| `station` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 307700 + 9.7e-9 × 13420 + 2.0e-4 × 100.1 + 1.63e-3 × 5.13) | provisional 0.0975 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 618 + 9.7e-9 × 14.6 + 2.0e-4 × 0.11 + 1.63e-3 × 5.8e-3) | provisional 1.16e-4 (allowance taken as 1e-6 m/s) |
| `station` | F | J2, rest of field, Sun and Moon, radiation, drag | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 307700 + 9.7e-9 × 13420 + 2.0e-4 × 100.1 + 1.63e-3 × 5.13 + 1e-5 × 17390) | provisional 0.619 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 618 + 9.7e-9 × 14.6 + 2.0e-4 × 0.11 + 1.63e-3 × 5.8e-3 + 1e-5 × 19.6) | provisional 7.04e-4 (allowance taken as 1e-6 m/s) |
| `sun-synchronous` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `sun-synchronous` | B | J2 | 3 × (1e-3 + 9.7e-9 × 2066000) | 0.0631 | 3 × (1e-6 + 9.7e-9 × 2180) | 6.64e-5 |
| `sun-synchronous` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 2066000 + 9.7e-9 × 15300) | 0.0636 | 3 × (1e-6 + 9.7e-9 × 2180 + 9.7e-9 × 15.6) | 6.69e-5 |
| `sun-synchronous` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 2066000 + 9.7e-9 × 15300 + 2.0e-4 × 67.2) | 0.104 | 3 × (1e-6 + 9.7e-9 × 2180 + 9.7e-9 × 15.6 + 2.0e-4 × 0.066) | 1.06e-4 |
| `sun-synchronous` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 2066000 + 9.7e-9 × 15300 + 2.0e-4 × 67.2 + 1.7e-5 × 1.93) | provisional 0.104 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 2180 + 9.7e-9 × 15.6 + 2.0e-4 × 0.066 + 1.7e-5 × 2.5e-3) | provisional 1.07e-4 (allowance taken as 1e-6 m/s) |
| `gps` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `gps` | B | J2 | 3 × (1e-3 + 9.7e-9 × 59950) | 4.74e-3 | 3 × (1e-6 + 9.7e-9 × 8.14) | 3.24e-6 |
| `gps` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 59950 + 9.7e-9 × 1701) | 4.79e-3 | 3 × (1e-6 + 9.7e-9 × 8.14 + 9.7e-9 × 0.236) | 3.24e-6 |
| `gps` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 59950 + 9.7e-9 × 1701 + 2.0e-4 × 8541) | 5.13 | 3 × (1e-6 + 9.7e-9 × 8.14 + 9.7e-9 × 0.236 + 2.0e-4 × 1.32) | 7.95e-4 |
| `gps` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 59950 + 9.7e-9 × 1701 + 2.0e-4 × 8541 + 1.7e-5 × 505) | provisional 5.16 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 8.14 + 9.7e-9 × 0.236 + 2.0e-4 × 1.32 + 1.7e-5 × 0.056) | provisional 7.98e-4 (allowance taken as 1e-6 m/s) |
| `geostationary` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `geostationary` | B | J2 | 3 × (1e-3 + 9.7e-9 × 59040) | 4.72e-3 | 3 × (1e-6 + 9.7e-9 × 4.31) | 3.13e-6 |
| `geostationary` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 59040 + 9.7e-9 × 5599) | 4.88e-3 | 3 × (1e-6 + 9.7e-9 × 4.31 + 9.7e-9 × 0.407) | 3.14e-6 |
| `geostationary` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 59040 + 9.7e-9 × 5599 + 2.0e-4 × 20840) | 12.5 | 3 × (1e-6 + 9.7e-9 × 4.31 + 9.7e-9 × 0.407 + 2.0e-4 × 1.58) | 9.51e-4 |
| `geostationary` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 59040 + 9.7e-9 × 5599 + 2.0e-4 × 20840 + 1.52e-3 × 1382) | provisional 18.8 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 4.31 + 9.7e-9 × 0.407 + 2.0e-4 × 1.58 + 1.52e-3 × 0.077) | provisional 1.30e-3 (allowance taken as 1e-6 m/s) |
| `transfer` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `transfer` | B | J2 | 3 × (1e-3 + 9.7e-9 × 2075000) | 0.0634 | 3 × (1e-6 + 9.7e-9 × 238) | 9.93e-6 |
| `transfer` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 2075000 + 9.7e-9 × 10890) | 0.0637 | 3 × (1e-6 + 9.7e-9 × 238 + 9.7e-9 × 1.46) | 9.97e-6 |
| `transfer` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 2075000 + 9.7e-9 × 10890 + 2.0e-4 × 6284) | 3.83 | 3 × (1e-6 + 9.7e-9 × 238 + 9.7e-9 × 1.46 + 2.0e-4 × 0.944) | 5.76e-4 |
| `transfer` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 2075000 + 9.7e-9 × 10890 + 2.0e-4 × 6284 + 2.06e-4 × 91.8) | provisional 3.89 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 238 + 9.7e-9 × 1.46 + 2.0e-4 × 0.944 + 2.06e-4 × 0.022) | provisional 5.90e-4 (allowance taken as 1e-6 m/s) |
| `transfer` | F | J2, rest of field, Sun and Moon, radiation, drag | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 2075000 + 9.7e-9 × 10890 + 2.0e-4 × 6284 + 2.06e-4 × 91.8 + 1e-5 × 13080) | provisional 4.28 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 238 + 9.7e-9 × 1.46 + 2.0e-4 × 0.944 + 2.06e-4 × 0.022 + 1e-5 × 1.65) | provisional 6.39e-4 (allowance taken as 1e-6 m/s) |
| `molniya` | A | two-body only | 3 × (1e-3) | 3.00e-3 | 3 × (1e-6) | 3.00e-6 |
| `molniya` | B | J2 | 3 × (1e-3 + 9.7e-9 × 100600) | 5.93e-3 | 3 × (1e-6 + 9.7e-9 × 7.53) | 3.22e-6 |
| `molniya` | C | J2, rest of field | 3 × (1e-3 + 9.7e-9 × 100600 + 9.7e-9 × 1393) | 5.97e-3 | 3 × (1e-6 + 9.7e-9 × 7.53 + 9.7e-9 × 0.0154) | 3.22e-6 |
| `molniya` | D | J2, rest of field, Sun and Moon | 3 × (1e-3 + 9.7e-9 × 100600 + 9.7e-9 × 1393 + 2.0e-4 × 2600) | 1.57 | 3 × (1e-6 + 9.7e-9 × 7.53 + 9.7e-9 × 0.0154 + 2.0e-4 × 0.335) | 2.04e-4 |
| `molniya` | E | J2, rest of field, Sun and Moon, radiation | 3 × (max(1e-3, 3 × noise) + 9.7e-9 × 100600 + 9.7e-9 × 1393 + 2.0e-4 × 2600 + 1.7e-5 × 77.4) | provisional 1.57 (allowance taken as 1e-3 m) | 3 × (max(1e-6, 3 × noise) + 9.7e-9 × 7.53 + 9.7e-9 × 0.0154 + 2.0e-4 × 0.335 + 1.7e-5 × 7.2e-3) | provisional 2.05e-4 (allowance taken as 1e-6 m/s) |

### Assumed of the propagator

- The propagator is given the reference's own GM of the Sun and of the Moon, and its radiation pressure at one astronomical unit, which the fixture carries. Where W-O chooses another constant for the app (D-41), the difference is a known offset that W-O computes; it is not part of this budget.
- The field, its constants and coefficients, the spacecraft (mass, areas, coefficients), the Earth ellipsoid and the exponential atmosphere are the same on both sides and add nothing, as the rule states.
- The propagator's own step error is W-O's to keep inside the allowance for the two integrations, shown by halving its tolerance.

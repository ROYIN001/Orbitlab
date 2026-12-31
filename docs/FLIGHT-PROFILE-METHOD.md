# Making a vehicle fly its real flight: the method

How Soyuz-2.1a was brought onto its flown profile (2026-10-01, [VALIDATION.md](VALIDATION.md)
§3, "Soyuz-2.1a flies its stored pitch programme"), written down so the same steps can be applied
to the other vehicles. The order matters. Each step can only be judged once the steps before it
are settled. A trajectory fitted on wrong propulsion data hides the data error inside the fit.

## The rules

- **Data come from sources, never from the clock.** A load, a thrust or a throttle is never
  adjusted to make an event come out on time. Soyuz-2.1a used to carry 87 000 kg in its core,
  held to the published clock. That hid an RD-108A vacuum thrust 7 % low. With the published
  engine, the published load burns in the published time.
  One named exception: the thrust at ignition of PSLV's S139 and PSOM-XL motors. Their published
  peaks carry no time in the burn; taken at ignition they put C54 and C61 1.2 km too high at
  T+25 s, so the fleet's default ratio, 1.2, stands in until a thrust curve is found
  (2026-12-23, [S20-LV](development/plan/S20-LV.md)).
  A throttle that no document prints may be read from what flights show second by second, their speed and
  height together, never from an event's time: Falcon 9's first stage (S20-LV §13 and §18), and both of Electron's
  (2026-12-30, [VALIDATION.md](VALIDATION.md) §3). It is *fitted* then, on flights
  named beforehand, and judged on others. The load left in a first stage at its cut-off is a second such figure, and it does come from an
  event's time: with the throttle read off the flights, the stage has that much left at the moment theirs cut off (`RECOVERY_LEFT` and, for Electron, `CORE_LEFT`, `src/data/insertion-practice.ts`). It is fitted too.
- **Every number has one role.** It is one of:
  - an *input* (published, used as given);
  - *derived* (computed from inputs by stated arithmetic);
  - an *estimate* (no source, a stated guess);
  - *construction* (an input chosen so an event lands on a published time);
  - *fitted* (solved for against a target).

  A source used as a fit target cannot also be a held-out check. Each source gets one role in a
  ledger (VALIDATION.md, "Fitted and derived values").
- **Never fly an attitude the real vehicle cannot fly.** The angle in dense air, q·α, the turn
  rate and the aerodynamic table bound every candidate. A fit that has to break a bound is
  rejected and recorded, not accepted.
- **New mechanisms are off by default.** Every other vehicle stays bit-identical in its
  fingerprints, unless the change is meant to be fleet-wide. A fleet-wide change is measured on
  every vehicle it touches.
- **Disagreements are pinned by name**, with their cause, in the tests' disagreement lists and in
  VALIDATION.md. They are never tuned away after the fact.

## The steps

### 1. Data, closed against the published gross mass

Enter the published stage and engine data with their basis, and make the mass budget close.

For Soyuz (Arianespace CSG User's Manual, Fig. 1.5.1a):

| part | gross | split |
| --- | --- | --- |
| strap-on | 44 413 kg | 3 784 dry + 257 N₂ (dry) + 39 160 LOX/kerosene + 1 212 H₂O₂ |
| core | 99 765 kg | 6 545 dry + 520 N₂ + 90 100 + 2 600 H₂O₂ |

The published Isp covers the whole flow, H₂O₂ included.

Where two readings of a source are possible, decide between them with a third source and record
the losing reading as a sensitivity. Soyuz had two: H₂O₂ as propellant, or as extra flow. The
CSG acceleration trace decided it: about 1 600 kg/s for the whole first stage, against 1 622 and
1 672 kg/s on the two readings.

### 2. Propulsion, checked before any trajectory work

Compare the thrust and flow with any published acceleration trace, as ratios, since the upper
composite may differ. Then settle how each stage stops: on a command or at depletion. A
commanded cut-off is an input. The propellant left at it is then a *prediction*, and a negative
reserve is a finding.

For Soyuz:

- The strap-ons step to 81 % at T+112.0 s, taken from the CSG trace (3.981 → 3.367 g in a
  quarter of a second). They are cut off by command, never run dry (Andrienko 2013:
  "full propellant depletion on stage I is inadmissible").
- The core is cut off by command at T+286.40 s on the cargo flight (the Progress MS-19
  cyclogram) and T+286.68 s on a crewed one (derived from its separation). It used to be
  SoyCOM's GK-2 at T+285.05 s, which belongs to the Soyuz-U.
- The engines run for about 20 s on the pad at intermediate levels (CSG §A5), worth 2 s of full
  flow.

The predictions came out inside their bands: about 1 t left in each strap-on, about 1 % in the
core, 306.8 t and 1.39 g at liftoff.

Check the drag with a trace before fitting anything to heights. Soyuz-2.1b's longitudinal
acceleration, with the commercial flights' 4.11 m fairing and the model's generic drag
coefficient, follows Arianespace's Fig. 3.2.1a within 1 % through max Q (1.839 / 1.833 /
1.855 g at T+45 / 50 / 55 s against 1.828 / 1.841 / 1.869 g). So the drag is not a knob.

### 3. Events

Timed commands are inputs: the tower, the fairing, the skirt, the cut-offs. Name the structural
gaps instead of hiding them, and build the mechanism when a source describes it. Soyuz's hot
staging was a pinned gap (the core separated 2.65 s early) until it was built
(`StageSpec.hotStage`):

- Blok I lights 0.24 s before the core's cut-off, while still attached;
- both stages thrust together, and the core tails off attached;
- the core separates 1.02 s after its cut-off, from a timed cyclogram (Progress MS-19:
  286.159 / 286.399 / 287.419 s);
- the stored programme holds the attitude to the separation.

Starsem's and Arianespace's "about 2 s before the core's shutdown" is in prose; no timed sequence
bears it out, so the cyclogram won.

One vehicle can fly more than one cyclogram. Soyuz-2.1a flies a crewed and a cargo one: different
payload sections, fairing times, cut-offs and programmes. The vehicle carries the cargo payload
section and cyclogram; a crewed launch flies its `crewedProfile` and a Progress MS its
`cargoShipProfile` instead. Do not average two missions into one profile, and do not hand one
mission's fitted programme to every other payload. Progress's left Blok I short of other orbits, and
the crew's made it lift the nose by 21.5° under 90 % of the rated payload; the other payloads now fly the
strap-on phase alone and the ascent plan after it.

A gate that decides an event must not depend on a fitted quantity. Soyuz's fairing altitude
floor was set below the published 79 km, so that the published time decides when the fairing
goes.

### 4. Frames

Declare the frames before comparing anything:

- the height datum (heights above ground in model altitude), for orbits too. The Russian figures quoted here, a Soyuz MS's
  200 × 242 km and a Progress MS's 193 × 240 km, are above the surface, and the model's orbits are above the equatorial
  radius, 13 km apart at 51.6°. This is not a general rule: Arianespace's Soyuz manual counts its altitudes from "an Earth
  radius of 6378 km" (CSG User's Manual, Issue 2.1). A published period tells which;
- the speed frame (Earth-relative or inertial; ungraded where the source does not say);
- the pitch frame (above the local horizon, on the launch azimuth over the ground);
- the pad's coordinates.

Settle a figure's frame with the figure itself. Fly its own acceleration along its own pitch in each reading, and
compare with its own height and speed curves. Starsem's pitch, read above the local horizon, missed the
figure's height by 5 km at the core's separation; read from the horizon at liftoff, as its footnote says, by 1.6 km.
The same check found its pitch curve drawn 8.9 s late and its altitude curve 3.4 s. Read the footnotes before a curve is set aside as wrong.

Soyuz's pitch was also tried in a plane fixed in inertial space. It left the pad's eastward
speed across the plane: 0.8° of RAAN off an ISS target and up to 9° of yaw on Blok I. The local
azimuth was kept.

### 5. Guidance structure from a source

Take the structure of the guidance from a source. The R-7 flies its first two stages on a pitch
programme stored before flight (Khorolsky 2011; the Soyuz Crew Operations Manual), not on a
free gravity turn, and its third stage closed-loop.

The model's `GuidanceParams.pitchProgram` is that mechanism: a table of pitch against time,
handed to the closed loop at its last point. If an operator edits a pitch-over field, the stored
programme gives way to the operator's pitch-over.

A vehicle with no such source keeps the generic kick and gravity turn, labelled as generic. It
never borrows another vehicle's fitted numbers, except for shared hardware: Soyuz-2.1b's strap-ons fly
2.1a's programme. Its core did as well until 2026-12-25; that part is fitted to a crew's heights, and the
ascent plan flies it now ([VALIDATION.md](VALIDATION.md) §10).

### 6. Shape from a source, scalars fitted, as few as there are targets

- **Shape.** Soyuz's programme is Starsem's typical Soyuz programme (User's Manual 2001,
  Fig. 2-4), turned to the local horizon and 8.9 s earlier (step 4), the core's part as printed but for the rule below.
- **Fitted scalar.** The departure from the vertical in the strap-on phase is scaled to put the core's separation at its
  published height: 1.15 for a crew (157 km), 1.218 for a Progress (143 km).
- **Chosen rule.** The core's pitch never goes above the pitch at which the strap-ons left it: 28.8° for a crew, 25.2° for a
  Progress. The scale turns only the strap-on phase, so that phase ends below the 31.3° at which Starsem's core is at T+130 s,
  and the core as printed would bring the nose back up by 2.2° and 5.6° within 14 s. The figure's own pitch falls all
  the way to T+280 s, and the rule keeps that. No source states it, so it is a second choice beside the scale. It holds the pitch
  level from T+118 s to about T+149 s for a crew and T+184 s for a Progress, and lowers the core's separation from 158.0 to
  157.0 km and from 147.9 to 143.1 km (six-DOF). The scales were fitted with it: without it a Progress needs 1.24
  ([VALIDATION.md](VALIDATION.md) §3).
- **By hand.** No number. Until 2026-12-25 a 10 s advance, 5° below the path as the strap-ons tail off and a 7° pitch-down
  after them were set by hand, and the core's two pitches were shifted 4 to 5° to hold a second height. That shift
  took the climb out of the core and made Blok I lift the nose by 24°. When a fit needs a source's own curve bent, look for
  what is wrong elsewhere first; and look at what the next stage has to do, not only at the two heights.

The fit is run by script (scalar in, table out) in six-DOF and its residuals are recorded: 157.0 and 143.1 km, 154.0 and
138.7 km in the point mass, from one table for both models.

Then the bounds, in calm air, in the reference crosswind and shear, at three payloads and on the
other sites (the figures of 2026-10-01; today's are in [VALIDATION.md](VALIDATION.md) §3):

| bound | measured |
| --- | --- |
| max Q | 35.7 kPa at T+63 s (under the R-7's 36.3 kPa, SoyCOM) |
| angle in high q | under 1.4° |
| q·α | under 47 kPa·deg |
| body rate | under 1.1 °/s |
| aerodynamic table | left only under 10 Pa |

### 7. Held-out checks

Fix the checks before the fit: references, tolerances, datum, frames and roles. Judge them after
the fit, and do not refit to pass them. The first programme's, of 2026-10-01:

| check | model | reference |
| --- | --- | --- |
| speed at strap-on separation | 1.70 km/s | 1.64–1.75 km/s |
| speed at the fairing | 1.92 km/s | 1.90–1.93 km/s |
| strap-on impacts | ~340 km | ~350 km |
| fairing impact | 490 km | ~500 km |
| max Q | T+63 s, 11.0 km | SoyCOM: T+65 s, 11.1 km |
| SECO | T+526.4 s | T+525.9 s |
| insertion | 199.9 × 239.6 km | 200 ± 2 × 242 ± 5 km |
| rating payload, 7 430 kg | 200.0 × 237.5 km | to 200 × 240 km |

Disagreements, each with its cause:

- the core falls 1 376 km out against about 1 550 km (1 520 since 2026-12-25);
- Blok I's closed loop lifts its nose to 35° above the horizon, against Starsem's smooth descent
  from 12° (by 3.4°, to 19.6°, since then: both came from the core's pitch, step 6);
- the abort apogees: MS-10 108 km against 93 km, 18a 167 km against 192 km. The 18a gap comes
  from 1975's different rocket and a failure mode the model does not fly.

### 8. Record

Record all of the following:

- the register and the ledger;
- the before and after tables in both flight models;
- every moved pin, each with its reason;
- the method's checks in a fast test: `tests/r7-sequence.test.ts` for the sequence and
  `tests/rigid-soyuz-programme.test.ts` for the flyability and the fit targets.

Re-check every generated table whenever the data change. A refit is a new registered fit.

## Which vehicles can go through it

The tiers depend on what each vehicle has published.

- **Tier A (a fit is allowed).** These have state points along the ascent (heights or speeds at
  two or more events per fitted phase) and three or more independent checks: Falcon 9 (its kick,
  VALIDATION.md §2), Electron (its throttle and its path at T+140 s, 2026-12-30), Soyuz-2.1a (done) and Saturn V (done 2026-10-01: its published tilt programme
  is an input, so nothing was fitted, and its S-IC and S-II loads, held to the clock, took the flight
  evaluation report's).
  - PSLV-XL, H3 and Ariane 64 need a second flight's data first.
- **Tier B (times only).** These get the propulsion and event steps (1–3), with no trajectory
  fit: Atlas V, H-IIA, Vega-C, Proton-M, Falcon Heavy, Angara-A5 and Soyuz-2.1b.
  - Soyuz-2.1b is a transfer case: it shares Soyuz-2.1a's first two stages and flies their
    programme to the strap-ons' separation, the ascent plan after it. Arianespace's 2.1b profile (CSG Fig. 2.3.1c) and the planned times
    of two flights (Starsem's launch kits of ST27 and ST29, VALIDATION.md F22) were checks, not targets. Since 2026-12-29 the manual's cut-off of the
    third stage and its Fregat times, and the kits' fairing times, are inputs, and the third stage's mass at the cut-off is set on four other flights; what is left
    to check against is the Fregat's first cut-off and the orbit after it.
- **Tier C (nothing flight-specific).** These keep the generic guidance, labelled as such:
  Long March 2D, 3B and 5, Vulcan and Starship.

The first audit of steps 1–3 across eight vehicles (2026-10-01: Saturn V, Vostok-K, Falcon 9,
Atlas V 551, Proton-M, Ariane 64, Electron, H-IIA 202) found the same faults Soyuz had:
loads and thrusts held to a clock (Saturn V's S-IC and S-II, a 2.5 % low F-1 flow),
source strings missing where a manufacturer's user's guide gives the figure, cut-offs modelled
as depletion where the vehicle commands them, and one rocket held in two inconsistent data sets
(Vostok-K). Its reports, and the critic's verdict on each proposal, are in
[history/audit-2026-10-01-flight-profile.md](history/audit-2026-10-01-flight-profile.md).

**A designed profile is a fourth label, not a fourth tier** (2026-12-23, [PHYSICS.md](PHYSICS.md)
§5.3). For seven vehicles the app searches for the ascent of a mission nobody has flown. The ascent itself is fitted
to no flight, so it is called "designed", never "flown" or "fitted", and it does not raise the
vehicle's tier. What it is searched with can be fitted: on Falcon 9 and Electron the throttle, the load left and, on Falcon 9, the nose's angle and the
thrust per mass are read from flights (the register in [VALIDATION.md](VALIDATION.md) §1 names them). How near such ascents come to real ones is measured on flights kept closed until the
method was frozen ([S20-LV](development/plan/S20-LV.md) §6).

Once three or more vehicles have been through the method, a fleet rule cross-validated by
leaving one vehicle out can give an error bar to the vehicles with no profile of their own.

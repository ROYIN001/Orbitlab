# Orbitlab physics model

This document describes what the simulator computes. Symbols follow the usual astrodynamics
conventions; SI units throughout. For a student-facing walkthrough of flying and reading a
mission instead, see [docs/USER-GUIDE.md](USER-GUIDE.md).

## 1. Reference frame and state

The flight carries position **r** and velocity **v** in TEME of date. Its Earth-fixed frame is
ITRF. At flight time *t* in SI seconds from launch, `src/physics/flight-earth.ts` forms UTC as
the two parts (launch Julian date, *t*/86400). The turn to ITRF uses GMST-82 on UT1 followed by
polar motion. The flight uses UT1 = UTC and zero pole offsets before 2019-01-01. Beyond the
Earth-orientation table it holds the last values.

The site's catalogue latitude and longitude are geodetic and its height is above the WGS-84
ellipsoid. The inverse turn takes its Earth-fixed position into TEME. The initial velocity
ω⊕ ẑ × **r**ₛ gives the Earth-rotation credit (up to 465 m/s at the equator). The planner uses
the geocentric latitude of that position for the launch plane. A radius less the equatorial
radius R⊕ = 6 378 137 m, as used in orbit elements, can differ from height above the ellipsoid.

## 2. Equations of motion

The point-mass ascent integrates

```
d²r/dt² = g(t,r) + (T/m) û_T − ½ ρ |v_air| C_D(M) A v_air / m
```

- Both flight models evaluate the EGM2008 field through degree and order 20 in ITRF and turn
  the resulting acceleration back to TEME. Flown coasts use this field too.
- **v**_air = **v** − ω⊕ ẑ × **r** is the velocity relative to the co-rotating atmosphere.
  The density uses the standard atmosphere below 86 km and NRLMSISE-00 from 86 km up to
  1 000 km, with zero drag above that. The speed of sound still comes from the atmosphere table.
- The powered point-mass flight uses classical fourth-order Runge–Kutta (RK4). Guidance,
  throttle and switching decisions are sampled at the flight step. Within the step the
  direction, thrust and mass flow are held, and mass varies linearly.

### Decision cadence and integration accuracy

Two checks vary different clocks. In [the step-halving test](../tests/integrator-convergence.test.ts)
each call takes the suggested step divided by 1, 2 or 4, stopping at the same elapsed time.
A shorter step lets the controls respond more often. The measured position
and velocity differences include the timing of those decisions. On the W-L Falcon 9 flight to the
ISS plane, the position differences at 500 s grow from 1,464.05 m to 1,557.77 m on the second
halving. This is a failure of monotone convergence of the flight schedule. [VALIDATION §10](VALIDATION.md#10-re-running)
gives the four checkpoints.

[The sub-step test](../tests/astro-wl-steps.test.ts) keeps the flight's usual decision schedule
and divides just the point-mass RK4 step. `pointMassSubsteps` defaults to 1. It leaves the
separate descent, coast, orbit and six-DOF integrators alone. At 120, 300 and 500 s the test
compares 1 and 8 sub-steps to 64 on Falcon 9, Ariane 64 and Vega-C, with position limits of
5 cm and 2 mm respectively. The 64-sub-step trajectory is a numerical reference. These limits
describe integration under held decisions and say nothing about the error against a real flight.
The default step may reuse the NRLMSISE-00 density at its start. The subdivided case samples
density at each RK4 stage, so the first comparison also includes that approximation.

## 2a. Six-DOF flight

In the app, every vehicle flies by default as a **rigid body** (a `Simulation` without `dynamics`, and a Build hand-over without six-DOF ticked, fly point mass): the state adds a quaternion attitude and
three body rotation rates to **r** and **v**, and the thrust no longer points where guidance
asks — guidance asks an autopilot, and the autopilot moves real actuators. Each chamber of each
engine sits where its bell is drawn and swings within its own travel (two planes, or one plane
tangential to the stage for the Soyuz, Proton and Long March patterns) at a finite rate and lag;
verniers and attitude thrusters add their own forces; a stage that cannot roll with its engines
rolls with thrusters. Mass, centre of gravity and the full inertia tensor are rebuilt from the
stages' structure, tanks and grains as the propellant drains, and the aerodynamic forces and
moments come from per-configuration tables (§3). The data and their sources are in
[SIXDOF-VEHICLE-DATA.md](SIXDOF-VEHICLE-DATA.md), the acceptance gates and results in
[SIXDOF-ACCEPTANCE.md](SIXDOF-ACCEPTANCE.md).

The autopilot runs a fixed 0.01 s control clock; the rigid body is integrated with RK4 inside
it. Two rules keep that affordable and honest over a mission that lasts a day:

- **Held coast.** In vacuum, engines off, the autopilot settled on its prograde target and
  turning with it, nothing disturbs the body and the turn costs no gas: the stretch is flown in
  the coast's own long steps, the attitude carried round with the velocity direction at the lag
  the autopilot keeps. Control ticks resume for an engine, air, a manual command, a rate off the
  target's, and 30 s before a burn's pre-orientation.
- **Steering the thrusters can live with.** Above the atmosphere the ascent command swings no
  faster than 1 °/s, and in the last 4 s of an orbital burn it is held: the direction of a
  vanishing Δv swings, and a gimballed stage that followed it cut off turning faster than its
  attitude thrusters could stop before the next burn. A burn waits for its attitude as long as
  those thrusters need, not a fixed four minutes.

In both models the osculating ellipse can change appreciably over a single revolution.
For a bound trajectory with osculating perigee at least 120 km, the flight judges the
**physical apsides** when the forecast is available. It finds the minimum and maximum
radius over the next revolution in the flight's gravity field and subtracts R⊕. This
forecast omits drag. A path outside the forecast limits keeps its osculating values.
[VALIDATION §10](VALIDATION.md#10-re-running) gives both pairs for Vostok-1.

The planner aims at the same orbit. A coast that arrives below the target raises its apex
before circularising there. One that arrives above the band the orbit is judged on is
circularised first, when that is the last burn and one aimed impulse can fly it, with its lowest
altitude shot to the target perigee, and its apex is brought down at the perigee at the end: the
stage turns retrograde once instead of there and back, which a Fregat's attitude gas does not
last for (VALIDATION.md §3). Otherwise, and for an apex above the planner's band but inside the
judged one, the apex comes down first. The last circularisation to a circular target, when no plane change
is left, is shot so that the middle of that revolution's lowest and highest altitude is the
target. In the earlier J2 comparison, Electron's 600 km sun-synchronous orbit ran 599–624 km
after a conic circularisation and 595–602 km after an aimed one. A mission about to end with
its physical apsides outside the band flies up to two such corrections. An aimed burn is flown
along the velocity direction at the point it is centred on, held still through the burn.

The point-mass model below remains selectable in the setup, and the fleet acceptance matrix
(§6b) of the regular test suite flies it; the same matrix flown in six-DOF is recorded in
[SIXDOF-ACCEPTANCE.md](SIXDOF-ACCEPTANCE.md).

## 2b. The flexible vehicle: slosh, bending and the bending filter (roadmap P05)

Three options of the six-DOF model, each off by default, set in the Engineer mode's setup (and
`configure_mission`'s `flex` object): **propellant slosh**, the **first bending mode** with the
shell loads it carries, and the **bending filter** — a notch on the autopilot's pitch and yaw
torque with an autopilot held below the bending frequency. Off, the flight is the rigid one bit
for bit (tests/rigid-flex-golden.test.ts hashes three flights recorded before the options
existed). The code is src/physics/rigid/slosh.ts, bending.ts, notch.ts and flex.ts.

**Slosh.** Each liquid tank of the mass model (§2a: a solid cylinder of radius a = 0.9 R filled
to depth h, settled at the bottom of its tank) has its first lateral mode as the spring-mass
analogue of NASA SP-106 (Abramson, 1966, ch. 6) and Dodge (SwRI, 2000, ch. 3):

    ω₁² = (ξ₁ g / a) tanh(ξ₁ h / a)            ξ₁ = 1.8412, the first zero of J₁′
    m₁  = m_L · 2 tanh(ξ₁ h / a) / (ξ₁ (ξ₁² − 1) h / a)
    H₁  = h − (2a / ξ₁) tanh(ξ₁ h / 2a)         (height of m₁ above the tank bottom)

g here is the axial acceleration under thrust. m₁ moves across the tank on a spring k₁ = m₁ω₁²
and a damper (ζ = 3 %, a tank with ring baffles, whose damping NASA SP-8031 puts at a few per
cent), and rides along it with the tank on a constraint force; the rest of the liquid stays with the tank where it keeps the liquid's centre
of mass. H₁ follows from the potential-flow pressure on the wall and the bottom of a tank moved
sideways: the moment about the bottom is

    M = −m_L Ẍ (h/2 + a²/4h) − Σₙ mₙ ẍₙ [h − a (1 − 2 sech(ξₙh/a)) / (ξₙ tanh(ξₙh/a))]

and a spring-mass whose axial carrying force acts where the mass is reproduces it when each
mass sits at Hₙ; that axial force at a displaced mass turns the tank exactly as the equivalent
pendulum (length g/ω₁², hinged H₁ + g/ω₁² above the bottom) does. The Ẍ term checks the whole
construction: a liquid held at lateral acceleration tilts its surface by Ẍ/g and moves its
centre by a²/4h per unit tilt, and Σₙ mₙLₙ = m_L a²/4h because Σ 2/(ξₙ²(ξₙ² − 1)) = 1/4 — the
first mode carries 98.7 % of it (tests/rigid-flex.test.ts). The liquid sloshes only under at
least 1 m/s² of thrust; in a coast it is carried with its tank (liquid in weightlessness is
beyond the model) and a new burn starts it from rest. A solid grain does not slosh, and a film
shallower than a twentieth of the radius is carried with its tank.

**Coupling.** The body frame's origin stays the stack's centre of mass with every liquid at
rest, the point the rigid model flies. With the slosh masses taken out, the rest of the stack is
a rigid body B (mass m_B, centre b, inertia I_B about b), and with a the non-gravitational
acceleration of the origin and α = ω̇:

    B:  m_B(a + α×b + ω×(ω×b)) = F − Σ(fᵢ + Nᵢeᵢ)
        I_B α + ω×I_Bω = M − b×F − Σ(ρᵢ − b)×(fᵢ + Nᵢeᵢ)
    mᵢ: mᵢ(a + α×ρᵢ + ω×(ω×ρᵢ) + 2ω×ṡᵢ + s̈ᵢ + φ(xᵢ)η̈) = fᵢ + Nᵢeᵢ

where fᵢ is the spring and damper, eᵢ the tank's axis and Nᵢ its carrying force. The axial row of
each tank's equation gives Nᵢ linear in (a, α), and the body's six equations are solved exactly
every time the integrator evaluates them: the exchange of momentum between the liquid and the
stack is exact within the analogue (the test holds momentum, angular momentum and energy of a
free stage to 10⁻⁷, and the frequency of a slosh mass against the free stage to the
reduced-mass formula to nine digits). Gravity acts alike on every part and drops out.

**Bending.** The first lateral mode of the attached stack, in both planes, from a free-free
Euler–Bernoulli beam of 40 cubic elements built on the mass model itself. Every component is a
uniform line mass (a cylinder, a shell and a grain annulus all satisfy L² = 12(I_t − I_x/2)/m,
which gives each one's length from its inertia); the sloshing part of each liquid is left out,
since it moves on its own. Stiffness is the stage and fairing shells, EI = E π r³ t with the
wall thickness t of a shell carrying the stage's whole structural mass at the specific modulus
of aluminium alloys and steel, E/ρ ≈ 26 MN·m/kg (70 GPa, 2 700 kg/m³; the two differ by under
5 %); strap-ons add their own EI, a payload is stiff, and a gap between shells takes its
neighbour's EI. These are estimates (E), not modal surveys: at liftoff they give 1.1 Hz for
Starship, 1.6 Hz for Falcon 9, 3.2 Hz for Soyuz-2.1a and 7.5 Hz for Electron (the table is in
[SIXDOF-VEHICLE-DATA.md](SIXDOF-VEHICLE-DATA.md)), the band where large launchers' first modes
are reported (1–3 Hz; NASA SP-8036). The mode is recomputed every 0.5 s of flight and at every
separation, normalised to a largest deflection of 1, and couples through the three standard
paths (SP-8036; Greensite, *Analysis and Design of Space Vehicle Flight Control Systems*, 1970):

- *generalised force*: Q = Σ φ(xₖ) F_k,lat from every engine, attitude thruster, the aerodynamic
  normal force at its centre of pressure and the slosh reactions at their tanks;
- *the thrust follows the structure*: each chamber's thrust turns with the local slope φ′(x)η at
  its mount, and each tank's axis with the slope at the tank. Together with the axial
  compression each section carries (the mass forward of it, accelerated: a geometric softening
  a_x ∫ m_fwd φ′² dx) the follower thrust nearly cancels — Beal (AIAA J. 3(3), 1965) — and the
  mode's frequency under thrust stays within 1 % of the structure's for every vehicle;
- *the IMU reads the bent structure*: θ = θ_rigid + φ′(x_s)η and ω = ω_rigid + φ′(x_s)η̇ at its
  station x_s, and the autopilot steers by those readings. The IMU sits in the instrument bay at
  the forward end of the uppermost launcher stage (as Saturn V's Instrument Unit and Soyuz's
  приборный отсек do); the Engineer mode can move it anywhere along the stack.

A mode faster than 1/h of the integration step (16 Hz at 0.01 s) is carried quasi-statically,
η = Q/K: RK4 cannot follow it (its stability limit is 2.8) and nothing the 100 Hz autopilot and
its 0.1 s actuators do reaches it. The short upper stacks (Blok I with Fregat, 45 Hz; H3's
second stage, 75 Hz) are such modes. Structural damping is 0.5 %, SP-8036's design value.

**Shell loads.** With bending, every control step sums the loads aft of each section — every
point force, and the inertia of every element, rigid and elastic — into the axial force N and
the bending moment M it carries, and the stress |N|/A + |M|/Z against an effective allowable of
250 MPa for the shell's wall area A and section modulus Z (from the same wall). The stack breaks
up (`evt.bendingFailure`) where that ratio passes 1. The allowable is an estimate between the
buckling of an unpressurised shell with its knock-down factor and the strength of aluminium-
lithium alloys; nominal flights load their shells to 5–35 % of it.

**The bending filter.** Falcon 9's rigid autopilot crosses over near 0.5 Hz, a third of its
first bending mode; with the IMU in the instrument bay the bending path's loop gain is about one
even off resonance, and at resonance it is some 40 times the structure's own damping. Flown
without a filter the mode diverges (an effective damping ratio of −0.22) and the stack breaks up
seven seconds after liftoff. The filter is the classical pair:

- a second-order **notch** on the pitch and yaw torque the autopilot asks for,
  H(s) = (s² + 2ζ_z ω_n s + ω_n²)/(s² + 2ζ_p ω_n s + ω_n²), ζ_z = 0.02 and ζ_p = 0.3 (23 dB deep),
  centred on the mode's frequency under the current thrust — what the flight software predicts,
  as real launchers schedule their filters on time of flight — and discretised by the Tustin
  transform prewarped at ω_n on the 100 Hz control clock (Franklin, Powell & Workman, *Digital
  Control of Dynamic Systems*, §6.3); it steps aside above 80 % of the Nyquist frequency;
- an **autopilot held below the mode**: the rate gain at most ω_b/6 and the attitude gain half
  that, so the loop gain stays below one where the notch does not reach. Classical launchers
  crossed over five to ten times below their first mode (Saturn V near 0.15–0.2 Hz); the rigid
  autopilot here, tuned without flexibility, runs three times faster.

The aerodynamic feed-forward of the autopilot is not filtered. With the filter on, Falcon 9's
bending peaks at 6 cm in the liftoff transient and is no larger through max-q; every vehicle
reaches its orbit with its shells under half their allowable ([SIXDOF-ACCEPTANCE.md](SIXDOF-ACCEPTANCE.md)). The Engineer mode tunes all of
it: the notch's depth, width and centre (detuned, it no longer stabilises the mode), the
bandwidth ratio, the two damping ratios and the IMU station.

**What the baffles are for.** Ariane 6's upper stage carries some 11 t of sloshing oxygen on a
26 t stack at 0.3 Hz, close to the autopilot's bandwidth. With the damping of a nearly bare tank
(1 %) the loop fights the liquid with its cold-gas thrusters until the 60 kg of gas is gone,
five minutes into the Vinci burn; the liquid's swirl then drags the stack into an 8 °/s roll
the single gimballed engine cannot stop, and the circularisation burn never aligns — the way
Falcon 1's second flight was lost in 2007 (a liquid-oxygen slosh the thrust vector control
fed, then a roll past its roll thrusters). At 3 % the same flight reaches its orbit with the
liquid within 25 cm. The Engineer mode's slosh damping reproduces either.

**Not modelled.** Higher bending modes, torsion and longitudinal modes (POGO); aeroelastic
coupling of the bending with the airflow; the inertia of a gimballing engine ("tail wags dog");
slosh in weightlessness, rotary slosh and higher slosh modes; the reduced pitch inertia of a
liquid (Dodge's I₀, under 0.2 % of a stack's); slosh and bending of a separated stage, and of
the vehicle during a held coast (the motion restarts from rest when control resumes). The 3-D
view draws the bending mode at 25 times its size.

## 2c. Notation: ISO 1151 and ГОСТ 20058-80 (roadmap U07)

The app writes flight-dynamics quantities in one of two notations: **ISO 1151** (parts 1 and 2,
with ISO 80000 for the Mach number) or **ГОСТ 20058-80**. By default the interface language
decides — Russian reads ГОСТ, English and Thai read ISO — and the Engineer mode's setup can fix
either. The notation decides symbols, body axes and signs everywhere the app shows a rate or an
angle: the telemetry card, the charts, the onboard view, the 6-DOF controls (their manual rate
commands too), the event log, the result screen, the CSV export's rate and angle columns, and the
table in *Physics and sources*. Code: src/ui/notation.ts.

**Body axes.** Both standards put x along the vehicle to the nose. ISO puts y to the right and z
to the belly (down in level flight); ГОСТ puts y in the plane of symmetry to the top and z to the
right. The simulator keeps its own axes: x the nose, and y, z the two lateral axes its attitude
reference holds — during ascent y lies in the trajectory plane towards the belly (downrange on
the pad) and z to the left of the heading. The standards' axes are fixed relabellings of those:

    ISO   (x, y, z) = (x,  −z,  y)       p = ωx,   q = −ωz,   r = ωy
    ГОСТ  (x, y, z) = (x,  −y,  −z)      ωx = ωx,  ωy = −ωy,  ωz = −ωz

so the pitch-over after liftoff is a negative (nose-down) q in ISO and a negative ωz in ГОСТ, and
a nose-right yaw is +r in ISO but −ωy in ГОСТ (tests/notation.test.ts flies Falcon 9 and checks
both, and that ISO y points to the right of the flight path and ГОСТ y above it).

| Quantity | ISO 1151 | ГОСТ 20058-80 | Definition and sign |
|---|---|---|---|
| Body axis x | x | x | Along the vehicle, to the nose |
| Body axis y | y | y | ISO: to the right; ГОСТ: in the plane of symmetry, to the top |
| Body axis z | z | z | ISO: to the belly; ГОСТ: to the right |
| Roll rate | p | ω<sub>x</sub> | About x; positive right side down |
| Pitch rate | q | ω<sub>z</sub> | Positive nose up |
| Yaw rate | r | ω<sub>y</sub> | ISO: about z, positive nose right; ГОСТ: about y, positive nose left |
| Angle of attack | α | α | In the plane of symmetry; positive with the air from below |
| Sideslip angle | β | β | Out of the plane of symmetry; positive with the air from the right |
| Pitch angle | Θ | ϑ | x above the horizontal plane positive |
| Roll angle | Φ | γ | Positive right side down |
| Yaw angle | Ψ | ψ | ISO: clockwise from north (nose right); ГОСТ: from x<sub>g</sub>, anticlockwise seen from above (nose left) |
| Flight-path angle | γ | θ | Velocity above the horizontal plane positive |
| Track angle | χ | Ψ | ISO: bearing of the velocity over the ground, clockwise from north; ГОСТ: from x<sub>g</sub>, anticlockwise seen from above |
| Altitude | h | H | |
| Airspeed | V | V | |
| Vertical speed | ḣ | V<sub>y</sub> | |
| Dynamic pressure | q̄ | q | ½ρV² |
| Mach number | Ma | M | V/a |
| Load factor | n | n | Non-gravitational acceleration over g₀ |
| Mass | m | m | |
| Thrust | F | P | |
| Rolling moment | L | M<sub>x</sub> | About x; positive rolls the right side down |
| Pitching moment | M | M<sub>z</sub> | Positive nose up |
| Yawing moment | N | M<sub>y</sub> | ISO: about z, positive nose right; ГОСТ: about y, positive nose left |

The same letter can mean different things across the two: γ is the flight-path angle in ISO
and the roll angle in ГОСТ, θ the pitch angle in ISO (Θ) and the flight-path angle in ГОСТ, q the
pitch rate in ISO and the dynamic pressure in ГОСТ.

**What stays in the simulator's axes.** The recorded six-DOF telemetry, the CSV's rigid columns
(`omega_body_*`, `command_roll/pitch/yaw_rad_s` = its x, y, z, and `angle_of_attack_rad` /
`sideslip_rad`, its angles in its x–z and x–y planes) and `read_flight_state`'s `rigid` object keep
the simulator's own axes, so a recording reads the same in any notation; the CSV adds
`iso_*` or `gost_*` columns, and `read_flight_state` a `flightDynamics` object with both. The
WebMCP `set_flight_control` takes its rates in ISO axes (p, q, r) whatever the interface shows,
and the `evt.controlCommand` event records them so.

Before U07 the 6-DOF controls called the simulator's y rate "pitch" and z rate "yaw", and the
event log's α was its x–z angle; with the stack's roll reference those are the yaw rate, the
pitch rate and the sideslip. They are now the standards'.

## 2d. The attitude loop and its inspector (roadmap G03)

The six-DOF autopilot (src/physics/rigid/control.ts, run by `RigidRuntime.step` at the 0.01 s
control clock) is a cascade, per body axis:

1. **Attitude error.** The target attitude — the guidance direction for the nose, with the roll
   reference — against the attitude the IMU reads, as a rotation vector **e** in body axes.
2. **Attitude loop.** ω_d = K_θ·e, but never faster than the rate from which the axis can still
   stop on the target: with the angular-acceleration limit a and the actuators' response delay
   τ, d = ω·τ + ω²/2a gives the **stopping-distance** rate; then the **rate limit** (8°/s in
   roll, 5°/s in pitch and yaw).
3. **Rate loop.** ε = K_ω·(ω_d − ω̂), limited to what the actuators can deliver: a **scheduled
   angular-acceleration limit**, 35 % of the authority left once the air's moment and the
   gyroscopic term are paid for, over the inertia (at most 5°/s² in roll, 3°/s² in pitch and
   yaw). K_θ = 1.5 s⁻¹ and K_ω = 3 s⁻¹ on every axis; with P05's bending filter K_ω ≤ ω_b/6 and
   K_θ half that. Ariane 5G flies its boosters on the same gains without the limits of steps 2 and 3
   (`STEERS_TO_THE_STOPS`, §13.15), unless the mission sets them; one it sets is flown as set, the default's own figure included.
4. **Moment.** M = I·ε + ω × Iω; with P05, through the notch.
5. **Actuators.** The gimbals are asked for M − M_aero; whatever they cannot give goes to the
   attitude thrusters; whatever the thrusters cannot give is left unmet (the telemetry's
   `saturated` flag, past 1 N·m and 5 % of M).

Upstream, the ascent's **load relief** turns the guidance direction towards the relative wind
when the angle to it would load the structure past its limit (above 500 Pa of dynamic
pressure). The limit is the largest angle of attack whose static moment the trim share of the
gimbals can hold, and from Mach 0.3 up never more than the 15° the aerodynamic table is trusted
to; below Mach 0.3 that 15° does not bind, because a wind there makes a large angle at a small
dynamic pressure that the torque can hold, and holding the nose within 15° of the air velocity
would turn the vehicle into the wind (owner's decision of 2026-12-16, `docs/DECISIONS.md`; the
measurements are in `docs/development/reports/kick-recovery-cause.md`, §5). It does not act between two stages, nor while the
next one starts up: there is no thrust to trim with, and a limit of nothing would leave the command on the airflow
(`VehicleModel.inThrust`; Vega-C, §5.3). Manual rates
(the 6-DOF panel) enter at step 3 with the rate limit.

Every control step of the flown vehicle records what the loop decided (`attitudeLoop` in the
six-DOF telemetry, src/physics/rigid/loop.ts): target, error, rate command, the rates the
controller read, angular acceleration, the moment asked for (and after the notch), the air's,
the engines' and the thrusters' moments, the gains and limits in force, which limiters held
which axis, gimbal travel and thruster duty used, and the load relief. It is a record only —
the loop never reads it — so a flight is the same bit for bit with or without it
(tests/attitude-loop.test.ts, and the P05 fingerprints with the record left out). The record
also checks the cascade's own arithmetic: wherever no limit acts, ω_d = K_θ·e and
ε = K_ω·(ω_d − ω̂) hold to 12 digits over a Falcon 9 ascent.

The Engineer mode's **attitude-loop inspector** (a button in the 6-DOF panel) draws the cascade
as a block diagram with the values of the step on screen, in the notation in force (§2c; the
moments are L, M, N in ISO and M<sub>x</sub>, M<sub>z</sub>, M<sub>y</sub> in ГОСТ), outlines a
block held by a limit, and charts the last 10, 30 or 120 s: attitude error; rate command,
measured and IMU-read rate; moment asked, delivered and the air's; gimbal and thruster use. It
reads the recording, so it works in replay as in live flight. The CSV adds the same record in
the notation's axes (`iso_loop_*` or `gost_loop_*`, `loop_limiters`), and `read_flight_state`
a summary in ISO axes (`flightDynamics.attitudeLoop`).

What it shows on Falcon 9 to LEO in the crosswind scenario:

- From T+20 s to T+85 s, max-q included, the attitude error stays under 0.25° while the gimbals
  carry the air's pitching moment (about 300 kN·m at T+60 s); the attitude thrusters are at
  full duty about half the time, filling in behind the gimbals' lag.
- From T+89 s guidance pitches the command away from the airflow (0.7° to 11° in four seconds)
  faster than the stack follows: the pitch error grows to 4.6° with the pitch rate held by its
  stopping distance, and the air's pitching moment reaches 2.4 MN·m at T+96 s.
- At T+133.5 s the dynamic pressure falls through 500 Pa and the load relief, which had been holding the command nearer
  the air than guidance asked, switched off in one step: the attitude error jumped by about 15° and the stack swung back
  at its 5°/s rate limit until T+137.2 s. (T+130.5 s before its fitted pitch programme, VALIDATION.md F5; before the
  published first-stage masses, T+127.3 s and 24°.) Since the ascent plan (§5.1) the command is let go at 1 °/s, and the
  gravity turn arrives there within 1° of what guidance asks.
- After staging the upper stage's roll authority is so small (an ε limit of 0.02°/s²) that its
  roll rate is held by the stopping distance.

## 2e. The live equations panel (roadmap E02)

The telemetry panel's **Equations** view writes out the equations the simulation is solving,
in the notation in force (§2c: F or P for thrust, D or X for drag, C_D or c_x, q̄ or q, Ma or M,
Λ for ГОСТ's attitude quaternion), with the values of the instant on screen substituted:

- **Explore and Engineer mode**: Newton's second law m**a** = **F** + **F**_A + m**g** (each
  force and the load factor); dynamic pressure and Mach number; drag and lift (in six-DOF the
  axial and normal coefficients of the vehicle's tables, split along and across the airflow);
  the rocket equation for the burning stage, with the Δv of every stage the HUD shows; the
  ascent's Δv budget, ideal less gravity, drag and steering losses against the speed gained
  since liftoff.
- **Engineer mode adds** thrust against ambient pressure, F = F_vac − p_a·A_e (the running
  engines at their levels, with A_e = (F_vac − F_SL)/p₀, which is how every engine's thrust is
  computed); vis-viva and the apsides; gravity with J2; α and β from the body-axis airflow in
  the standard's axes (ISO α = arctan(w/u), β = arcsin(v/V); ГОСТ α = −arctan(V_y/V_x),
  β = arcsin(V_z/V)); Euler's equations I·ω̇ + ω × Iω = M per axis; quaternion kinematics
  q̇ = ½ q ⊗ ω; and the attitude autopilot's two gains on the pitch axis (§2d).

**Where the numbers come from.** Each flight step records its equation terms
(`SimState.eom`, src/physics/eom.ts, carried into every recorded frame but not into the
telemetry): the specific forces of the engines (with the attitude thrusters), the air and
gravity at the step start — in six-DOF those the rigid body was integrated with, in the
point-mass model those of its force law — the step's mean acceleration (v_end − v_start)/Δt,
the running engines' vacuum thrust and exit area, the air data, the Δv book at the step end, and
in six-DOF the body rates and attitude at both ends. Every value is from one step, so a replayed
frame balances as a live one does. The record reads the flight and never feeds back: the P05
golden fingerprints are unchanged.

**The balance checks** compare an independent left-hand side with the right: the measured mean
acceleration with the sum of the forces over the mass; the speed gained since liftoff
(v_end − ω_E (R_E + h) cos φ of the pad) with the Δv book; I·ω̇ + ω × Iω with ω̇ measured over the
step against the moments of engines, thrusters and air (judged against the size of those
moments, which nearly cancel through max-q); the step's change of attitude with ½ q ⊗ ω at its
middle; the thrust flown with T_vac − p_a·A_e; gravity used with the formula; the rate command
with K_θ·e where no limiter holds it. A check passes under 1 %. Over a Falcon 9 ascent to LEO
(tests/equations.test.ts): Newton's law balances to 0.4 % at worst in six-DOF (the step's mean
against its start, worst through staging and the slews) and 0.14 % in point mass; the Δv book
within 0.1 % in six-DOF; the thrust formula exactly; Euler's equations to about 0.1–0.2 % of the
moments; quaternion kinematics to 10⁻⁴ or better.

## 2f. The loop, linearised: frequency response, margins and step response (roadmap G04)

Every half second the flown vehicle's runtime linearises its attitude loop about the state at
the start of that control step, one plane at a time (src/physics/rigid/linear.ts). The planes are roll (body x), pitch (the rotation about the
simulator's z, which swings the nose along +y) and yaw (about y); each plane's state is

- the rotation angle and rate about the axis;
- in pitch and yaw, the lateral drift velocity along the axis the rotation swings the nose to;
- with P05, each tank's slosh displacement and rate in that plane, and the first bending mode's
  coordinate and rate.

**The plant** is the flight's own equations of motion — the same derivative function the RK4
integrator calls, with the aerodynamics, gravity, thrust, slosh and bending — differentiated
numerically: one-sided differences about the step's state, the angle and rate perturbed by
10⁻⁴ rad and rad/s, the drift by 10⁻⁴ of the speed, slosh by 1 mm and bending by 10⁻⁴. The input
is the moment the actuators deliver about the axis: for engines, B comes from moving every
engine the way the gimbal allocation does for ±ΔM (so a gimbal's side force on the drift and its
excitation of the bending and slosh are in it); for the attitude thrusters, a pure moment. The
outputs are what the IMU reads (angle and rate, plus the bending slope at its station) and the
air's moment about the axis, which the autopilot feeds forward.

**The loop** is closed as the autopilot runs it: sampled every T = 0.01 s with the moment held
for the step (zero-order hold, exact through e^{AT}), the gimbals' first-order lag τ (the
slowest engine's time constant), the demand M_d = I·K_ω(K_θ(θ_c − θ̂) − ω̂) through P05's notch
(its biquad, exactly as flown) and the gimbals asked for M_d − (1 + x)·M_aero, where x is the
**feed-forward error** the inspector sets (0 is exact; −100 % is no feed-forward). The loop gain
L(e^{jωT}) is broken at the filtered demand, the feed-forward inside the plant; it is evaluated
on 240 logarithmic frequencies from 0.01 rad/s to the Nyquist frequency, each an O(n²) solve on
the plant in Hessenberg form.

**Margins.** The phase margin is 180° + ∠L at the first 0 dB crossover ω_c; the gain margin is
the smallest −|L| in dB where the phase crosses −180° above ω_c (at ω_g); the gain-reduction
margin is the same below ω_c (a conditionally stable loop: the aerodynamically unstable airframe
needs a minimum gain), within 40 dB. Stability is not read off the Bode plot but decided by the
closed loop's eigenvalues (balanced, Hessenberg, shifted QR after EISPACK's hqr): the loop is
stable when no mode grows faster than 0.001 s⁻¹. The lateral drift is neutral — nothing in the
attitude loop restores it; guidance steers it out — so a mode at exactly zero is not counted.
The loop's open-loop unstable poles are counted as well: with any, the Bode margins are read with
Nyquist's count. On Falcon 9 there are two, a slow drift oscillation (0.006 s⁻¹, a 170 s period)
left by the feed-forward's lag; they do not change the margins' meaning at the crossover.

**The step response** is the closed loop's response to a 1° attitude step over 10 s: body and
IMU angle, moment asked and delivered, rise time (10–90 %), overshoot, settling time (2 %).

**Left out** (the inspector says so): the rate, angular-acceleration and gimbal-travel limits (a
linear loop has none — a step large enough to meet them is slower in flight), the attitude
thrusters while the engines steer, coupling between the planes, the load relief and guidance
(the command is held), and what changes over the linearisation's second (mass, thrust, dynamic
pressure). The record is shared by the telemetry samples of that second — never copied, never
in a recorded frame — and leaves the golden fingerprints alone: every flight is the same bit
for bit with it.

**Checks** (tests/linear-loop.test.ts):

- A PD autopilot on a double integrator: the phase margin equals the textbook
  arctan(ω_c/K_θ) − arctan(τω_c) − ω_cT/2 to 0.3°, and the gain margin is where the closed loop's
  eigenvalues leave the unit circle (±3 %). Without the feed-forward, an unstable airframe
  (M_α/I = 0.5 s⁻²) goes unstable where the gain falls below M_α/(I·K_ωK_θ).
- On Falcon 9's own models, the Bode gain margin is where the eigenvalues cross (±5 %), and the
  Hessenberg loop gain equals a dense complex solve to 10⁻⁹.
- **Against the nonlinear flight.** Flown with P05's bending and no notch, the model at T+1 s
  says the loop is unstable at 7.70 rad/s, growing at 2.86 s⁻¹ (a damping ratio of −0.35). The
  flight's bending coordinate oscillates at 7.66 rad/s over T+1–2.5 s and its envelope grows at
  2.4 s⁻¹ from T+0.5 s to T+2 s, before the gimbals saturate (−0.30); the stack breaks up at
  T+7.1 s. (§2b's −0.22 was a first estimate from the loop gain at resonance.)

**What it shows on Falcon 9** (crosswind, T+62 s, max-q):

- Rigid, pitch: stable, phase margin 46° at 3.1 rad/s (0.49 Hz), gain margin 35.5 dB at
  41.6 rad/s; a 1° step rises in 0.84 s with 6 % overshoot and settles in 2.5 s.
- **The margins hardly move over the flight.** The feed-forward takes the air's moment out, and
  the controller's I·K_ω cancels the inertia, so the loop is the gains' double integrator behind
  the gimbals' lag and the hold: a phase margin of 46.2° at 3.1 rad/s on the gimbals from
  lift-off to orbit (the textbook value above, with τ = 0.1 s), 64.6° on the thrusters (roll after
  staging, no lag). Between main-engine cut-off and separation nothing steers the stack, and the
  inspector says there is no loop rather than an unstable one.
- **The feed-forward at max-q.** Falcon 9's aerodynamic instability, M_α/I ≈ 0.24 s⁻², is small
  against the loop's K_ωK_θ = 4.5 s⁻². Without the feed-forward (−100 %) the phase margin
  rises to 52° — the feed-forward also cancels the air's pitch damping — while a gain-reduction
  margin of −24.5 dB appears and the attitude settles off the command; at +50 % the phase margin
  falls to 43°.
- With all of P05 (slosh, bending, the notch and the slower flexible-vehicle gains): stable,
  phase margin 45° at 2.2 rad/s, but a gain margin of only 3.0 dB at 8.3 rad/s — between the
  slosh (4.8 rad/s, 0.76 Hz) and the notched bending mode (11.9 rad/s, 1.89 Hz at T+62 s) —
  against the customary 6 dB; a gain-reduction margin of −32 dB. A 1° step rises in 1.35 s with
  4–5 % overshoot, the IMU showing the bending.
- Bending without the notch: unstable from lift-off, as above, the phase margin −153°.

**Cost.** Linearising the three planes takes 17 evaluations of the equations of motion (37 with
P05's states) and the margins 720 loop-gain points and six small eigenvalue problems. Every half
second, with the G03 record, over the first 150 s: +6 % CPU on Falcon 9 and +27 % on Proton-M
with P05 (eight sloshing tanks, 21 states a plane); over a whole flight to orbit, within the
run-to-run noise on Falcon 9. A 25-minute Falcon 9 flight keeps some 940 models, 1.7 MB (4.2 MB
with P05); Proton-M with P05, 3.7 MB over its first 150 s.

## 2g. Tuning the autopilot, and flight tests (roadmap E04)

**What a mission can set** (`DynamicsConfig.control`, src/physics/rigid/control-config.ts; the
Engineer mode's *Attitude autopilot* section and `configure_mission.control`): for the roll
channel and for the pitch–yaw pair, K_θ and K_ω (1/s), the rate limit (°/s) and the ceiling of the
scheduled angular-acceleration limit (°/s², §2d); and the weight w of the aerodynamic
feed-forward, 0–1 — the gimbals are asked for M_d − w·M_aero. Nothing set, the runtime flies its
own defaults (K_θ = 1.5, K_ω = 3 s⁻¹, 8 and 5 °/s, 5 and 3 °/s², w = 1) bit for bit; the same
values set explicitly fly the same bits on a rigid vehicle. Pitch–yaw gains set by hand are flown
as set: P05's flexible-vehicle cap (K_ω ≤ ω_b/ratio, §2b) applies to the default gains only, so
that a tuning flies what its analysis showed. Debris keep the defaults.

**Trials on the linearised loop.** The plant G04 records (§2f) does not depend on the gains or
the feed-forward weight: its responses h_θ, h_ω and h_F per delivered moment are computed once
per model on the Bode grid, and a trial's loop gain is arithmetic on them,
L = I·K_ω(K_θ h_θ + h_ω)·N(z) / (1 + w(1 + x) h_F). The inspector's *Tuning* tab draws the
trial's |L|, 1° step and phase margin over the flight against the flown loop's, with both
margins and the closed loop's stability (its eigenvalues) at the instant on screen.

**Auto-tune** (src/physics/rigid/tuning.ts) searches K_ω over 0.2–20 s⁻¹ (36 steps) and the ratio
K_θ/K_ω over 0.25–0.5 — the rate loop at least twice as fast as the attitude loop, which gives the
rigid double integrator a damping ratio ζ = ½√(K_ω/K_θ) of 0.7 to 1 — for the highest K_θ (the
attitude loop's bandwidth) whose phase margin, gain margin and gain-reduction margin meet the
targets (45° and 6 dB by default) over the channel's planes of 16 models sampled from the flight
so far (or the one on screen), each candidate checked for closed-loop stability; then refines it.
The answer is checked on every model of the flight; a model that fails joins the sample and the
search runs again (a slosh resonance can sit at one instant only). When nothing meets the
targets it says so and gives the stable gains nearest to them.

What it finds on Falcon 9 (crosswind, over the first 55 s):

- Rigid: K_θ 1.61, K_ω 3.39 s⁻¹ — the default autopilot (1.5, 3) is already at the 45° target;
  the gimbals' 0.1 s lag sets the limit.
- With all of P05: PM ≥ 45° and GM ≥ 6 dB cannot both be met by the two gains over the flight.
  A slosh mode sits where lower gains lose gain margin and higher ones lose it at the bending
  mode. With Falcon 9's published first-stage masses (VALIDATION.md) the first bending mode is
  lower (1.61 Hz at T+25 s, where it was 1.72 Hz), and PM ≥ 40°, GM ≥ 4 dB can no longer be met
  either: over the gain grid the best is about 2.7 dB, limited from lift-off, and the tuner says
  so. The default flexible autopilot already comes within 0.1 dB of what two gains can do. With
  the six-DOF pitch programme fitted to webcast telemetry (VALIDATION.md, F5), gains tuned at
  PM ≥ 40°, GM ≥ 2.5 dB over the first 60 s (K_θ 0.82, K_ω 1.64 s⁻¹) leave a mode growing at
  about 0.003/s from T+64 s, outside the flight they were tuned on, and tuned over 90 s nothing
  at 2.5 dB is stable. At GM ≥ 2 dB it gives K_θ 0.88, K_ω 1.75 s⁻¹, and flown again to T+90 s
  the loop is stable with GM ≥ 2.15 dB and PM ≥ 45.6° (tests/control-tuning.test.ts). The lesson
  for the tuner is that it answers for the flight it was shown. With the earlier masses the tuner found K_θ 0.74,
  K_ω 1.49 s⁻¹ for GM ≥ 4 dB, and flown again they kept GM ≥ 4.1 dB and PM ≥ 48.8° (2.3 dB and
  40.3° with the defaults).
- Without the feed-forward (w = 0) or at half of it, the rigid Falcon 9 still reaches orbit; a
  1 °/s pitch–yaw rate limit doubles the largest attitude error of the ascent (4.9° to 11°).

**Flight tests** (src/physics/rigid/attitude-test.ts; the *Flight test* tab and
`run_attitude_test`): a step (held 0.2–20 s) or a doublet (each half as long) of 0.1–5° is added
to the autopilot's target about one body axis — the target is rotated about its own axis, so the
autopilot sees a change of command and guidance is untouched — in a live six-DOF flight under the
autopilot. Every control step records the offset, the attitude reached along the axis as the IMU
reads it (the offset less the error left to it, less the error before the test) and which
limiter held the axis; the loop linearised at the start predicts the same response. While the test
runs the telemetry carries a stub; the sample where it ends carries the record, once — a physics
worker (F02) sends every sample across. It changes the flight, and is logged as an event.

What the tests show on Falcon 9 at T+40 s:

- Roll, 1° step: the flight follows the linear model to 0.8 % RMS of the amplitude — nothing in
  roll limits it.
- Pitch, 1° step: rise 0.95 s against 0.84 s, overshoot 0.3 % against 6.3 %: the
  angular-acceleration limit holds the axis a tenth of the time, and guidance, which steers the
  nose along the velocity, follows the velocity the offset itself bends.
- Yaw, 3° step: rise 1.4 s against 0.84 s — the limiters the linear loop leaves out hold the
  axis for part of it (the tab gives each one's share). A 1° pitch doublet with 1 s halves falls
  well behind the model after the reversal, where the error to close is twice the amplitude.
- With P05: 1.4 s against 1.3 s, the IMU's bending ripple in both.

## 2h. Inertial navigation, GNSS and a star tracker (roadmap G02)

Off by default, and off, the flight knows its true state bit for bit as before. On
(`DynamicsConfig.navigation`, the Engineer mode's *Navigation* section, `configure_mission`),
the flown vehicle carries an inertial measurement unit and flies on what its navigation
believes (src/physics/nav/).

**The IMU** (sensors.ts). Per axis, gyros and accelerometers have a turn-on bias, drawn at
power-up and constant for the flight; on top of it an in-run bias that wanders as a first-order
Gauss–Markov process (the bias instability, τ = 300 s: drawn from its steady spread, it decays
with e^(−dt/τ) and is driven by the instability times √(1 − e^(−2dt/τ)), which keeps that
spread); a scale-factor error; and white noise (angle and velocity random walk) — all drawn from
the navigation's own seeded stream (it never moves the wind's), as Groves models them
(*Principles of GNSS, Inertial, and Multisensor Integrated Navigation Systems*, 2nd ed., ch. 4
and §14.2). So the bias keeps its turn-on size for the whole flight: a MEMS gyro's is
√(30² + 5²) = 30.4 °/h RMS at launch and an hour later (31.5 °/h over 200 draws at 3 600 s), and
only the 5 °/h of it wanders. Until 2026-10-17 the two were one Gauss–Markov process started at
their combined size, so the turn-on part faded with the 300 s (4.9 °/h left at 3 600 s). Three
grades, textbook orders of magnitude (Groves ch. 4), or custom figures:

| Grade | Gyro bias, turn-on / in-run | ARW | Accel. bias, turn-on / in-run | VRW | Scale factors | Pad alignment |
|---|---|---|---|---|---|---|
| Navigation (ring-laser) | 0.005 / 0.002 °/h | 0.002 °/√h | 30 / 10 µg | 0.01 m/s/√h | 5 / 50 ppm | 0.005° |
| Tactical (fibre-optic) | 1 / 0.3 °/h | 0.05 °/√h | 500 / 50 µg | 0.05 m/s/√h | 100 / 300 ppm | 0.05° |
| MEMS | 30 / 5 °/h | 0.3 °/√h | 5 / 0.2 mg | 0.2 m/s/√h | 1000 / 2000 ppm | 0.3° |

At every control step the IMU gives the increments since the last one: the rotation Δθ from the
attitude of its own case (with P05, the bent structure's at its station) and the specific-force
velocity Δv, the true velocity change less free fall from the last state, in body axes at
mid-step — each with its errors.

**The strapdown solution** (navigation.ts) integrates them in the Earth-centred inertial frame:
q̂ ← q̂ ⊗ exp(Δθ̂), then position and velocity as free fall under the same J2 gravity (RK4, steps of
at most 0.5 s, so a long held coast is carried exactly) plus the rotated Δv̂. With perfect sensors
it follows the truth to under a millimetre per second over two minutes of thrust.

**The filter** is an error-state extended Kalman filter of 27 errors — position, velocity,
attitude (an ECI rotation, C = (I + [φ×]) Ĉ), and for the gyros and the accelerometers the
turn-on biases, the in-run biases and the scale factors. The two parts of a bias are modelled as
they are made (Groves §14.2): the turn-on part a random constant (no dynamics, no process noise;
1σ at alignment the turn-on figure), the in-run part a Gauss–Markov process (−1/τ, process noise
2σ²/τ; 1σ the instability). It is propagated with Φ = I + F·dt at every step (F carries the
gravity gradient, −[f×], −Ĉ on both parts of each bias and −Ĉ·diag(f), −Ĉ·diag(ω) on the scale
factors) and the sensors' noise, plus a tuning margin of velocity noise of 10⁻⁴ of the specific
force per √s under thrust (vibration, the step's discretisation, misalignment). P ← Φ P Φᵀ + Q·dt
is formed over Φ's non-zero entries only (99 of its 729) with the upper triangle mirrored, which
is the dense product to 10⁻¹⁵ of √(P_ii P_jj) (60 random cases). Between fixes the estimate of a
turn-on bias is held and that of an in-run bias relaxes with the same 300 s, as the error model
assumes. It is corrected by scalar updates and the correction folded into the solution (each
part of a bias into its own estimate):

- **GNSS**: position and velocity fixes (5 m, 0.05 m/s, 1 Hz by default), with one outage to set;
- **star tracker**: attitude (10″, 1 Hz) above 150 km and below 1 °/s of body rate.

At a staging the centre of mass the flight is tracked by moves; the vehicle knows its own
geometry, so the solution moves with it.

**Who flies on it.** The autopilot reads the navigation's attitude and bias-corrected rate (the
average over the last step) instead of the truth; ascent guidance takes its position and
velocity; the ascent's and the burns' cut-offs judge the orbit it believes in (and its thrust
axis for the tail-off); a coast points prograde by it. Air data (the relative wind for the load
relief) stay true, as an air-data system would give them; planning and steering the in-orbit
burns (src/physics/sim/burns.ts, the other session's) still read the truth.

In orbit at 400 km (tests/navigation.test.ts) the filter's σ is the size of its errors through a
1 500 s coast without aiding (tactical, 200 draws: mean (error/σ)² per axis 0.78–1.20 for
position, velocity and attitude), and with GNSS and the star tracker it tells the two parts of a
bias apart: in 2 000 s its estimate of the turn-on part is within 0.17 °/h and 25 µg RMS of it
(of 1 °/h and 500 µg; 120 draws, of which the test flies 20), as its own σ of 0.16 °/h and 24.5 µg says ((error/σ)² 1.10
and 1.02). GNSS alone cannot see a gyro's bias in free fall, where the attitude does not reach
the velocity: after 2 000 s with GNSS only, the filter's σ of a tactical gyro's turn-on bias is
still 0.999 °/h of its 1 °/h.

**What it shows on Falcon 9 to LEO** (crosswind, seed 20260919; tests/navigation.test.ts flies
the first three). A flight is one draw of the sensors' errors. The ranges are of 100 more draws
flown through that flight's truth: the navigation alone, open loop, so a draw's errors are what
its sensors make of this trajectory (the flight's own draw, replayed so, gives its figures
exactly).

- Tactical grade with GNSS: position within ±3σ through staging (mean normalised error 1.23 per
  axis, no sample outside 3σ; over the draws 1.03 and 0.39 %), at most 3.1 m and 0.06 m/s; the
  orbit it believes in is the true one to 270 m in apoapsis and 5 m in periapsis. Its gyro noise
  (0.008 °/s per axis at 100 Hz) reaches the rate loop, and the jets' deadband below keeps it off
  them.
- A GNSS outage from T+60 s to T+200 s: the error grows to 42 m and 0.42 m/s in this flight
  (38–213 m and 0.59–3.5 m/s over the draws, 10–90 %; RMS 127 m and 2.1 m/s, as the filter's σ
  of 129 m and 2.1 m/s says), and is back to 0.6 m at T+225 s.
- MEMS without GNSS: guidance cuts off on an orbit the navigation believes is 197 × 490 km while
  the true one is 199 × 525 km. The star tracker, from its first fix above 150 km at T+248 s,
  brings the attitude error from 1.4° to 28″.
- Tactical without GNSS: the apoapsis 2.6 km off; navigation grade, 0.06 km.

| At SECO, without GNSS | This flight | 100 draws: median ± its standard error (10–90 %) | The same while the turn-on part faded (to 2026-10-17) |
|---|---|---|---|
| MEMS | 8.1 km, 29 m/s | 9.3 ± 0.8 km (4.7–14.3), 36 m/s | 7.4 ± 0.6 km (3.4–12.2), 25 m/s |
| Tactical | 1.0 km, 3.4 m/s | 0.98 ± 0.06 km (0.50–1.67), 3.9 m/s | 0.83 ± 0.06 km (0.45–1.53), 2.9 m/s |
| Navigation grade | 67 m, 0.29 m/s | 84 ± 4 m (36–179), 0.35 m/s | 76 ± 5 m (30–169), 0.30 m/s |

(The standard errors are the medians' bootstrap ones.) Held for the flight, the turn-on biases
make the unaided errors at SECO larger: the median position error by 27 % (MEMS), 18 %
(tactical) and 11 % (navigation grade), each give or take 9–14 %, and the velocity error by 46 %,
34 % and about 17 %. That is the direction a held bias gives: integrated twice, a held
accelerometer bias gives ½bt² and a fading one bτ²(t/τ − 1 + e^(−t/τ)), 0.63 of it at SECO. The
GNSS-aided figures and the outage are much as before (over the draws a mean normalised error of
1.03 against 0.97, an outage RMS of 127 against 126 m).

A limit: a MEMS unit with GNSS but without the star tracker, coasting at 400 km, drifts in
attitude at its gyros' 30 °/h. With the accelerometers' bias and noise set to zero that alone
gives 11.7° in 1 000 s and 37.9° in 3 000 s (medians of 20 draws), and the filter's σ stays the
size of the error (mean (error/σ)² per axis 0.75–1.04 and 0.78–0.99). With them the drift goes
further, to 12.1° and 52.2° (3.9° and 4.8° while the turn-on part faded), and the filter's
attitude σ falls below its error (mean (error/σ)² per axis 1.2–2.2 at 1 000 s, 20–32 at 3 000 s):
beyond the small-angle error model, the accelerometers' errors, read as specific force in −[f×]φ,
pass for attitude information, and the corrections the filter draws from them turn the attitude
further. With the star tracker, on by default above 150 km, the attitude is measured and the case
does not arise.

**The jets' rate deadband** (G05's finding). A gyro's white noise reads as rate: over a 10 ms
step, a tactical gyro's 0.05 °/√h is 1.45·10⁻⁴ rad/s per axis, and the rate loop (3 s⁻¹ times the
inertia) turns it into a moment demand of some hundreds of N·m on Falcon 9's second stage, half
its jets' authority. The nozzles only jitter on it; the jets, allocated in proportion to what the
nozzles leave, spent the stage's 30 kg of cold gas on it by T+250 s, and in orbit the stack could
not turn for its circularisation burn (`evt.burnAlignmentTimeout`, on every tactical and MEMS
flight). So, flying on a navigation, the jets fire on an axis only when the rate error the loop
reads there stands out of that noise: beyond 4σ of it (`JET_RATE_DEADBAND_SIGMA`; σ = ARW/√Δt of
the step the rate was read over, `NavigationSystem.rateNoise`), a rate deadband as a real
reaction control system has, with a false firing about once a minute. Within it the axis is left
to the nozzles, and in a coast to drift until the attitude error asks for more than the band:
the attitude holds to about 4σ/k_θ (0.02° tactical, 0.13° MEMS). A slew asks for a hundred times
the band and fires them as before. On the truth the loop reads no noise and nothing changes.
Falcon 9 to its reference orbit (500 km, 28.6°; tests/heavy/navigation-burns.test.ts; measured
2026-10-17 with the turn-on bias held):

| Grade | Loop samples with a jet at full duty, first minute | 2nd-stage gas to T+480 s | … to the end | Orbit |
|---|---|---|---|---|
| truth (no navigation) | 54 % | 7.0 kg | 18.8 kg | 500.7 × 509.6 km, 28.613° |
| navigation | 33 % | 6.9 kg | 19.3 kg | 500.4 × 509.7 km, 28.613° |
| tactical | 10 % | 4.8 kg | 18.4 kg | 500.7 × 509.9 km, 28.613° |
| MEMS | 4 % | 2.2 kg | 12.8 kg | 500.6 × 509.4 km, 28.613° |

Before it, the tactical and MEMS flights had used all 30 kg by T+250 s and ended off their target.

**Cost**: a navigation step takes about 16 µs (tactical, GNSS and the star tracker at 1 Hz, steps
of 10 ms; medians of 8 and 10 runs interleaved with the 21-state filter before 2026-10-17, which
took 24–26 µs), and a navigated Falcon 9 flight to T+120 s 8.2–8.4 s headless against 8.6–9.0 s
with the old filter.

## 2i. Failures of the control system, and the FDIR (roadmap G08)

Off by default, and off, nothing fails and every flight is the one it was, bit for bit. On
(`DynamicsConfig.controlFaults`, the Engineer mode's *Control-system failures* section,
`configure_mission`, or injected live with `inject_control_fault`), the flown vehicle's control
system carries up to eight failures, each striking at its mission time — and, if given, not
before its stage flies — and an FDIR (fault detection, isolation and recovery) that can be
switched on or off to compare (src/physics/rigid/faults.ts, fault-config.ts). Until the first
failure strikes, the layer hands the runtime back the very objects it was given, so the flight
is the one without it, bit for bit.

**Sensors.** Three redundant IMUs. Each reads the body rate — the IMU case's, with P05 the bent
structure's at its station — through its failures, and integrates its own attitude from what it
reads (a strapdown unit: e_u ← e_u + (ω_u − ω)·dt, a small rotation in body axes), so a gyro
that reads wrong drifts that unit's attitude too. Failures: the rate about an axis read with the
wrong sign (*rateInverted*), frozen (*gyroStuck*), a bias jump (*gyroBias*, °/s), noise
(*gyroNoise*, 1σ °/s), and a unit that flags itself failed and puts out its diagnostic word as
attitude — a fixed 34° error — and no rate (*imuFailure*); each on units 1–3 or on all three (a
common-mode failure). With G02's navigation on, the selected units' errors enter its gyro and
accelerometer increments instead, and three more apply: an accelerometer bias jump (mg), and the
loss of GNSS or the star tracker.

**Actuators.** A nozzle stuck where it stood (*gimbalStuck*); driven to its stop in pitch or yaw,
at its own rate, whatever it is commanded (*gimbalHardover*); its rate cut and its lag stretched
by a factor (*gimbalSlow*); or wired backwards, moving against its command — with its position
sensor read backwards too, so the computer believes it and the jets do not make up for it
(*actuatorPolarity*). An RCS jet stuck on, or dead. Targets are an engine (every chamber of it)
or a jet of the stage flying when the failure strikes, or all of them.

**The flight computer.** A hang (*computerHold*, s): the nozzles and jets keep the last commands
it sent. A gain loaded with the wrong sign (*gainSign*): the control moment about that axis is
reversed.

**The FDIR**, when on:

| Monitor | Detects | Recovery |
|---|---|---|
| IMU vote | a unit's flag; a unit whose rate (0.5 °/s), attitude (2°) or acceleration (5 mg) stays off the per-axis median of three for 0.1 s | isolate it; fly the median of three, the mean of two (a disagreement between two is reported, not resolved), the one left; with none, open the loop — the nozzles held central and no feed-forward |
| Gimbal monitor | a nozzle more than max(0.5°, 10 % of its travel) off a model of the healthy actuator, fed the same commands, for 0.3 s (the model reads the position sensor, so a miswired nozzle passes) | shut that engine down if its stage can spare it — another engine still steers, and at most a quarter of the stage's engines (at least one) are out — else fly on |
| Jet monitor | a jet firing at over half duty when asked for under 5 % for 0.2 s; or silent when asked for over 20 % for 0.3 s | close it off; leave it out of the allocation |
| Watchdog | a hung computer | the backup takes over after 0.2 s |

Off, the computer reads IMU 1 alone and watches nothing. An engine shut down goes the way of an
engine-out: its share of `engineFraction` (thrust and flow alike), with the engine the FDIR named
— not the lowest-numbered — the one that stops (`StageState.shutEngines`), so the others steer on.

**Break-up.** A launcher that loses control in the air is broken up by the air: on any six-DOF
ascent (with the failures layer or without it, since G05), the attached stack is lost when q·α —
the dynamic pressure times the total angle of attack — exceeds 300 kPa·°; the first Ariane 5 at 550, from the inquiry
into its first flight (§13.15). A re-entry, flown at a
large angle of attack on purpose, is not judged by it. The fleet's healthy ascents stay under 135 kPa·°
(Angara A5; calm and shear winds, measured over all eighteen vehicles; the first Ariane 5, §13.15, 114), much of it late in the
ascent where q is small and α large.

**The accidents re-created** (tests/control-faults.test.ts; calm wind, LEO):

- **Proton-M, 2 July 2013**: the yaw-channel angular-rate sensors installed upside down. The yaw
  rate read backwards in all three units from lift-off: the vehicle breaks up at T+12.7 s, FDIR or
  not — three sensors wrong the same way outvote nothing.
- **Ariane 501, 4 June 1996**: both inertial reference systems shut down on the same software
  exception and the on-board computer flew their diagnostic words. The inquiry board counts from H0,
  the main engine's ignition: the exception at H0+36.7 s and the break-up at about H0+39 s, 3.7 to
  4 km up. A flight here counts from lift-off, which was the boosters' ignition at H0+7.5 s, so all
  three IMUs of the first Ariane 5 (§13.15) fail at T+29.2 s (the board rounds it to "approx. 30 seconds
  after lift-off"): without the FDIR the computer steers by the false attitude, swings the nozzles of both boosters
  and of the main engine to their stops, as the board has it, and the vehicle breaks up at T+30.8 s, 3.65 km up
  (about T+31.5 s in flight, §13.15); with the FDIR the loop is opened and the
  vehicle — aerodynamically unstable — breaks up at T+38.0 s, 5.5 km up.
- **Vega VV17, 17 November 2020**: two cables of the AVUM's nozzle actuators swapped at
  integration. The AVUM+ nozzle wired backwards from stage 4: at its burn the stage tumbles (up
  to 168° off its attitude), and the orbit is 242 × 500 km instead of 500 × 500 km. The gimbal
  monitor sees nothing, FDIR or not.
- **A Falcon 9 nozzle hard-over** (hypothetical) at T+60 s: without the FDIR the other eight
  engines fight it — the angle of attack reaches 28° — and the orbit misses its apoapsis by
  12 km; with it the engine is shut down at T+60.3 s and the flight is nominal on
  eight.

**Other failures on Falcon 9** (tests/probe; the FDIR off / on):

| Failure | FDIR off | FDIR on |
|---|---|---|
| Gyro bias 2 °/s in pitch, IMU 1, T+30 s | breaks up at T+38.8 s: the vehicle drifts while the computer believes it on its attitude | IMU 1 isolated at T+30.1 s; nominal |
| IMU 1 fails, T+30 s | breaks up at T+33.6 s | isolated at once; nominal |
| The same bias on IMUs 1 and 2 | breaks up at T+38.8 s | the good IMU 3 is outvoted and isolated; breaks up at T+38.8 s |
| Computer hang of 3 s, T+50 s | survives | backup at T+50.2 s |
| Pitch gain of the wrong sign, T+50 s | breaks up at T+54.9 s | the same (the backup runs the same software) |
| Every nozzle stuck, T+20 s | breaks up at T+41.3 s | the same: no engine left to steer with, none shut down |
| RCS jet 1 stuck on, T+300 s | perigee 193 km, tumbling after the burn | jet closed off at T+300.2 s; nominal |
| Every RCS jet dead, T+300 s | nominal (the engine steers) | the same; each jet left out as it fails to fire |
| Gyro noise 0.5 °/s, all units | survives | survives; one unit falsely isolated at T+98 s |

## 2j. PEG and IGM ascent guidance (roadmap G01)

Off by default, and off, every flight is the one it was, bit for bit. On
(`DynamicsConfig.explicitGuidance`, the Engineer mode's *Ascent guidance* section,
`configure_mission`), the first stage still flies its pitch program; once a later stage is lit,
or the first stage is out of the atmosphere (under 100 Pa above 70 km) with no strap-on still
burning, an explicit law steers the rest of the ascent (src/physics/explicit-guidance.ts). Both
point-mass and six-DOF flights take it.

**The target** is the insertion orbit's perigee: the radius r_T = R + h_ins, the perigee speed
of the insertion ellipse v_T = √(μ(2/r_T − 2/(r_T + r_a))), a flight-path angle of zero, in the
plane of the mission's inclination through the vehicle's present position. Where the latitude
equals the inclination, which a minimum-inclination ascent passes, the two such planes meet and the
nearer one jumps from side to side by degrees; so the plane the laws are given turns toward it by at
most 0.025 °/s (`PLANE_TURN_RATE`), also while a law finds no solution. Where it turns more slowly the
flight is exactly what it was. The cut-off is still the
ascent's own (src/physics/sim/ascent.ts), on the orbit reached, so an elliptical insertion may be
cut when its apoapsis arrives and its periapsis is safe, before the law's own t_go runs out; the
burns that follow set the rest.

**The stages left** (`burnProfile`): walking the stages the ascent flies (the weak final stage
left out, where the plan of §5.1 counts it), each at vacuum thrust from its mass at ignition —
a(t) = a₀/(1 − t/τ), τ = v_e/a₀ — capped at the vehicle's acceleration ceiling (a constant
acceleration while throttled), with the staging gaps as coasts. Its thrust integrals, from
t = 0 to T, stage by stage:

L = ∫a dt = −v_e ln(1 − T/τ),  J = ∫t·a dt = τL − v_e T,  H = ∫t²·a dt = τJ − v_e T²/2,

S = ∫∫a = T·L − J,  Q = ∫∫t·a = T·J − H

(constant acceleration: L = aT, J = aT²/2, H = aT³/3; a coast adds time only). t_go is the time
the profile takes to give L = |v_go|; if all of it cannot, the law hands back.

**The steering law** of both is the linear tangent: the thrust direction
i_F(t) = unit(λ + λ̇·(t − t_λ)) with t_λ = J/L, which leaves the velocity gained along λ and
moves the cut-off point by λS + λ̇(Q − S·t_λ); the turn rate
λ̇ = (r_go − λS)/(Q − S·t_λ), with r_go the position still to gain across λ, is what the
terminal altitude and plane need (bounded so it never turns the thrust more than 1.2 rad off λ, 0.8 until
December 2026: a long burn on a weak last stage climbs steeply first and turns over late;
Q − S·t_λ is negative — thrust spent early moves the cut-off further than thrust spent late).

- **PEG** (the Space Shuttle's Powered Explicit Guidance, in the predictor–corrector form of
  its Unified Powered Flight Guidance; Jaggers, AIAA 77-1051, 1977) carries two things from cycle to
  cycle: the velocity to be gained v_go, less what the engines gave meanwhile, and the displacement κ, up
  and across λ, that the turn is asked for. λ = unit(v_go), t_go and the integrals follow from |v_go|, and
  λ̇ = κ/(Q − S·t_λ). The flight to cut-off is then **integrated** — J2 gravity and the thrust on the law,
  RK4 in steps of at most 2 s broken at the staging edges — and the predicted cut-off is held against the
  desired one, re-aimed at the point the prediction reaches (r_d = r_T·unit(r_p in the plane), v_d from
  r_d). The prediction flies the nose from where it is, swung to the law at the 1°/s the command may turn. That gives five misses: the velocity, the height and the distance from the plane. The five numbers are corrected together. The first
  solution measures how each moves each miss, and every prediction after it corrects those sensitivities (Broyden's method). On engaging it iterates up to
  twelve times, then three per cycle. With under 40 s to go (`PEG_POSITION_RELEASE_S`) the turn rate stays as it is and only the
  velocity is corrected, as the Shuttle released its position constraint; with under 8 s it flies its last
  solution.

  Until December 2026 each number was corrected by its own miss alone (v_go += v_d − v_p). That leaves out that a
  higher path is a slower one. With ten minutes to go on a weak last stage the corrections grew instead of dying
  out, and an Ariane 64 flew its core with the nose swinging 7° every 25 s.
- **IGM** (the Saturn V's Iterative Guidance Mode; Chandler & Smith, J. Spacecraft 4, 1967)
  solves in closed form in the terminal frame at the predicted cut-off point: the central angle
  to go from the mean horizontal speed and radius, gravity as the mean of its value now and at
  the target (−μ/r² along each radius), the velocity to be gained ΔV = V_T − v − ḡ·t_go iterated
  with t_go; the thrust along ΔV, turned by the same linear tangent terms (the Saturn's K₁…K₄)
  for the terminal altitude and plane. In its last 20 s it steers on the velocity alone (the
  "χ̃ mode"), in its last 3 s it holds.

A new solution is blended into the last one's law over a cycle (1 s by default, 0.1–4 s), and the
command passes a first-order filter of two cycles (shortened to t_go/20 as the cut-off nears,
where a lag would be flown uncorrected): steps of a few hundredths of a degree at every cycle had
kept the attitude thrusters of a Falcon 9 upper stage firing through the whole burn, and a Falcon
Heavy's spent half its gas on the ripple the blend left and could not point its last trim burn.

**The load relief, released**: as a rigid body the stack may not pass 15° of angle of attack above 500 Pa, and under
it the command starts from where the load relief held it and swings at most 1 °/s, whichever law steers (§5.1). Until
the ascent plan the standard flight released it all at once, and Falcon 9's attitude error jumped by about 15° (24°
before its six-DOF pitch programme was fitted to flight data; §2d, G03); a flight with PEG or IGM released it at 4 °/s
(the owner's choice for G01), because 1 °/s from so far off cost 93 m/s. The plan leaves little to release: under 1°
on Falcon 9.

**September 2026 measurements (G01).** The following results predate W-L.
The Falcon Heavy IGM flight now misses its target in the first group.
See [the W-L comparison](VALIDATION.md#explicit-flight-cases-g01).

**Recorded results** (calm air, LEO insertion 200 × 500 km; tests/explicit-guidance.test.ts and
tests/heavy/explicit-fleet-*.test.ts):

- In a vacuum ascent from 120 km at 2.5 km/s, a single stage lands in 199.6 × 200.7 km (PEG) and
  200.0 × 202.0 km (IGM) aimed at 200 × 200 km, and 399.8 × 401.1 / 399.9 × 401.7 km aimed at
  400 × 400 km, inclination within 0.002° (the test cuts off on the target's energy); IGM's own prediction of the cut-off is hundreds of
  kilometres off early in the burn and converges as it closes, PEG's is right from the start.
- Falcon 9, six-DOF: the standard flight inserts at 200 × 497 km with 5415 m/s left; PEG
  engages at T+135 s (the first stage out of the atmosphere) and inserts at 199 × 498 km with
  5440 m/s left; IGM at 200 × 497 km with 5432 m/s. The largest attitude error after the first
  minute falls from 37.5° to 5.5°.
- Falcon 9, point mass: 5458 m/s left (standard), 5463 (PEG), 5465 (IGM).
- The whole fleet on its reference missions, six-DOF in crosswind, on both laws
  (tests/heavy/explicit-fleet-*.test.ts): all 16 vehicles reach their target orbit on PEG and
  on IGM and pass the fleet's acceptance (32 of 32). On 14 the law takes over between T+95 s
  (PSLV-XL) and T+182 s (Long March 5) and flies to cut-off. On Proton-M and Angara A5, at their
  reference payloads, the stages left are short of the target when the law would take over
  (`evt.guidanceShort`, T+111 s and T+203 s), so the standard law keeps flying and still gets
  there. The Δv left at insertion differs by less than 30 m/s between the two laws on most
  vehicles and by 55 m/s on PSLV-XL (PEG ahead); on Soyuz-2.1b and Vulcan IGM leaves 260–270 m/s
  more. The flights are listed in docs/history/PARALLEL-GNC-2026-09.md, G01.

## 2k. Reference frames in 3-D (roadmap E01)

The Frames menu by the camera buttons draws the frames of flight dynamics on the vehicle, and
the angles between them as arcs with their values, in the notation in force (§2c). Four groups,
all off until chosen: the body and air-path axes with α and β; the normal Earth and flight-path
axes with pitch, yaw, roll, the flight-path angle and the track; the orbital axes R, S, W; ECI
and ECEF at the Earth's centre with the Greenwich sidereal angle between them. The frames carried
with the vehicle are drawn at a constant size on the screen, from its centre of mass, in the
exterior and space views. Code: src/physics/reference-frames.ts (the vectors and angles),
src/render/frames.ts (the drawing).

| Frame | ISO 1151 | ГОСТ 20058-80 | Velocity it is built on |
|---|---|---|---|
| Body (связанная) | x nose, y right, z belly | x nose, y top, z right | — |
| Air-path (скоростная) | x<sub>a</sub> along V, z<sub>a</sub> in the plane of symmetry towards the belly | x<sub>a</sub> along V, y<sub>a</sub> in the plane of symmetry towards the top | Relative to the air: the Earth's rotation and the wind taken out |
| Normal Earth (нормальная земная), carried with the vehicle | x<sub>g</sub> north, y<sub>g</sub> east, z<sub>g</sub> down | y<sub>g</sub> up, x<sub>g</sub> horizontal on the launch azimuth, z<sub>g</sub> to its right | — |
| Flight-path (траекторная) | x<sub>k</sub> along V<sub>k</sub>, z<sub>k</sub> in the vertical plane, down | x<sub>k</sub> along V<sub>k</sub>, y<sub>k</sub> in the vertical plane, up | Relative to the ground (the Earth's rotation taken out) |
| Orbital RSW | R radial, S along the track, W the orbit normal (LVLH: x = S, y = −W, z = −R) | same | Inertial |
| ECI, ECEF | X to the vernal equinox, Z to the pole; ECEF turned about Z by the sidereal angle θ<sub>G</sub> | same, the angle written S | — |

ГОСТ leaves the direction of x<sub>g</sub> to the task; a launch frame measures yaw from the firing
direction, so x<sub>g</sub> lies along the launch azimuth over the ground and ψ and Ψ read the
departure from it (positive to the left). ISO's heading and track read from north.

Pitch is the nose's elevation above the horizontal plane; yaw the bearing of its horizontal
projection; roll the turn about the nose from wings level (the right axis horizontal), positive
right side down. Within 0.5° of the vertical yaw and roll have no value (the Euler angles'
singularity) and are not drawn: on the pad and through the vertical rise only the pitch shows,
drawn from the side the vehicle will pitch over to. α and β are taken in the plane of symmetry
and out of it as in §2c, and agree with what the six-DOF body records to 10⁻⁶ rad, wind included
(tests/reference-frames.test.ts). A point-mass flight has no roll of its own: it is held wings
level on the launch azimuth's plane, as the 3-D stack is drawn, so its roll reads zero.

Reading them: early in an ascent, while the speed over the ground is still small, the heading
and the track read several degrees off the launch azimuth (a Falcon 9 ascent from Cape
Canaveral to LEO reads about 103° against 88° at T+60 s). The ascent is steered in the inertial
frame, and taking the Earth's eastward 408 m/s out of an inertial velocity that is itself not much
larger turns the velocity over the ground well away from it; the gap closes as the vehicle
gathers speed. Through the same stretch a six-DOF ascent reads a roll of 10–15°: its attitude
reference holds the belly in the inertial trajectory plane (§2c), not in the vertical plane
through the nose.

## 2l. Monte Carlo insertion accuracy (roadmap G05)

A tool, not a flight option: nothing in a single flight changes. The Engineer mode's
*Monte Carlo* window (and WebMCP's `run_monte_carlo`) flies the mission in the setup panel many
times in six-DOF (src/physics/monte-carlo.ts), each run to the end of its mission — its target
orbit, after every planned burn — and reads its orbit (perigee, apogee, inclination, and the Δv
the stack has left) at two points: **at the end of the mission**, against the target orbit, as
the apsides the next revolution flies under J2 (the fleet acceptance's measure, §2a) — the orbit
the payload is delivered to; and **at the ascent's cut-off**, the first moment the vehicle is
neither on the pad nor in the ascent and its engines' tail-off is over, against the insertion the
mission plans, osculating as the ascent's own cut-off judges it — the ascent guidance's own
accuracy. A mission whose upper stage finishes the insertion later (Electron's kick stage, with a payload near its limit) cuts
off short of it on purpose; only the first point says whether it got there.

**The dispersions** (src/physics/dispersion.ts). Per stage and per strap-on group (a group's
boosters share their draw): thrust, specific impulse, propellant loaded, dry mass; for the run:
the air's density (the whole standard atmosphere scaled), a steady wind added to the mission's,
east and north, with a new phase of its gusts, and — with the inertial navigation of G02 — a new
seed for the IMU's error model, a fresh realisation of the same grade. A thrust factor keeps the
Isp, so the flow ṁ = T/(g₀ I_sp) and the burn time follow the thrust; an Isp factor keeps the
thrust. Both also scale the settings a stage's programme gives its engine (`engineEvents`). The default 1σ is the minimal set agreed with the owner — thrust 1 %, Isp 0.3 %,
propellant and dry mass 0.5 %, density 5 %, wind 5 m/s per axis — every one editable, and
switchable off.

**The draws.** Run k of a set seeded S draws from its own mulberry32 stream (seeded by a 32-bit
mix of S and k), by Box–Muller, one standard normal number z per quantity, clipped at ±3σ (a
4σ engine is a failed engine, not a dispersed one), a factor 1 + σz. All the numbers are drawn,
always in the same order, whether their quantity is on or not: switching one off moves no other,
and the three guidance laws fly the same vehicles through the same air.

**Nominal plan, dispersed flight.** The mission is planned (`planMission`, the guidance
defaults, the fairing and max-Q placards) on the nominal vehicle; the vehicle model that flies
— `VehicleModel`, and the rigid body built from it — is the dispersed one, and what the flight
computer reads of it (thrust, mass, the stages left) it reads as its sensors would. The density
factor scales the air in the six-DOF aerodynamics and in the step's dynamic pressure (and in the
point-mass drag); the wind changes the six-DOF scenario. With nothing dispersed, a flight is the
nominal one bit for bit (tests/monte-carlo.test.ts), and so is one with the attitude-loop and
equation records off, which a run flies without.

**What is read.** Per law: the runs in orbit at the end (periapsis at or above the insertion
floor less 3 km), those whose mission reached its target orbit, those lost and why; and at each
point, over the runs read there (in orbit at the end; through the cut-off at the other), the
mean, σ, extremes and bias of each element; the 3σ
ellipse of (perigee, apogee) from their sample covariance (the eigenvectors, √λ scaled by 3);
the runs lost (the vehicle broken up, or short of orbit) and why. **Which dispersion drives
it**: each element is regressed, by least squares with an intercept, on the numbers the
switched-on quantities drew; a term's share of the element's variance is b²·var(z)/var(y),
summed over the stages for each quantity, and what the fit leaves (1 − Σ shares) is *other* —
the gusts' and the IMU's realisations, which are not numbers drawn, and whatever is not linear.
The shares are shown only with three runs per number drawn.

**The runs** fly in a pool of Web Workers (all the machine's cores but one, at most 16), every
law flying run k before any flies run k + 1, so a set stopped early still compares like with
like; a run the physics throws on is a lost run, not a lost set. A six-DOF run takes about a
minute of one core here to a LEO target (Falcon 9 64 s, 41 of them to the cut-off; Soyuz-2.1b
84 s), longer when the target is reached by a Hohmann transfer (Electron to 500 km, 2–3 min).

**September and October 2026 measurements (G05).** The later
[W-L navigation set](VALIDATION.md#dispersed-flights-g05) lost one run. Since 16 December 2026 it is
20 of 20 on target, the three 40-run Falcon 9 sets below are 40 of 40, with none lost, and
Soyuz-2.1b's is 29 of 30 (same section); the table and the list under it are the first record.

**Recorded results** (tests/heavy/monte-carlo-*.test.ts, seed 1: each vehicle's reference mission to
a 500 × 500 km orbit, six-DOF in crosswind, the minimal set; the whole record in
docs/history/PARALLEL-GNC-2026-09.md, G05). The runs that reached their target orbit, ± 3σ (bias):

| Set | In orbit | On target | Lost | Perigee, km | Apogee, km | Inclination, ° |
|---|---|---|---|---|---|---|
| Falcon 9, standard, 40 runs | 36 | 33 | 4 | 499.78 ± 1.11 (−0.22) | 501.37 ± 0.84 (+1.37) | 28.6138 ± 0.0006 (+0.0018) |
| Falcon 9, PEG, 40 | 36 | 33 | 4 | 499.80 ± 1.10 (−0.20) | 501.53 ± 0.83 (+1.53) | 28.6156 ± 0.0009 (+0.0036) |
| Falcon 9, IGM, 40 | 36 | 33 | 4 | 499.89 ± 1.07 (−0.11) | 501.44 ± 0.81 (+1.44) | 28.6133 ± 0.0001 (+0.0013) |
| Falcon 9, PEG, tactical navigation, 20 (turn-on bias held, 2026-10-17) | 20 | 19 | 0 | 499.65 ± 1.12 (−0.35) | 501.37 ± 0.82 (+1.37) | 28.6154 ± 0.0012 (+0.0034) |
| Soyuz-2.1b, standard, 30 | 24 | 24 | 6 | 494.79 ± 5.18 (−5.21) | 505.20 ± 5.20 (+5.20) | 51.6033 ± 0.0114 (+0.0033) |

Delivered, the orbit is good to a kilometre or so on Falcon 9 and five on Soyuz, whatever the
law; the three laws lose and miss the same runs: the losses come before an explicit law engages
(on Falcon 9 at T+135 s, §2j), and the runs that miss are already in the wrong plane at the
cut-off, whichever law flew the ascent. At the cut-off (the planned 200 × 500 km insertion)
Falcon 9 reaches 200.00 ± 0.00 × 497.86 ± 1.31 km
on the standard guidance (it cuts off on the perigee), 199.36 ± 0.64 × 497.62 ± 1.11 on PEG,
200.01 ± 0.02 × 497.82 ± 1.27 on IGM; Soyuz 195.86 ± 16.30 × 497.06 ± 0.07. What drives the
cut-off's apogee is the propellant and the thrust (standard 24 % and 14 %, IGM 34 % and 40 %);
its perigee on PEG and IGM, the wind and the Isp (the standard guidance cuts off on it); the
inclination's spread over all the runs in orbit (± 0.47°)
is the wind's (46 %), through the runs that stayed in the wrong plane.

**What it found wrong** — the runs not on target, the known issues of the G05 record:

1. *Falcon 9 breaks up on dynamic pressure* past its placard (46 kPa, 1.15 × 40 kPa) at T+68–88 s,
   in 4 runs of 40 on every law (runs 21, 23, 25, 34; the three examined with a dispersed wind of
   +6.7 to +9.6 m/s to the east). The load relief does not hold them under it.
2. *Soyuz-2.1b breaks up on q·α* (the 300 kPa·° of Q0) at T+34–62 s in 3 of 30 (runs 1, 20, 23;
   +6 to +13 m/s to the east, α 8–17°).
3. *Soyuz-2.1b runs out of propellant* in 3 of 30 (runs 12, 16, 25): run 12's third stage burns on
   after the core's cut-off to its last propellant at T+1493 s, on a path of 6400 km apogee and
   a perigee inside the Earth — the ascent never cuts off. Not yet understood.
4. *Falcon 9 stays in the wrong plane* in 3 of 40 on every law (runs 13, 35, 36; 1 of 20 with
   the navigation): in orbit at 29.1–29.3° against 28.61°, a plane they were in already at the
   ascent's cut-off, most still in the 200 × 500 km parking orbit; run 13 (a wind of −14.5 m/s to
   the north) timed out aligning for its burn (`evt.burnAlignmentTimeout`, then
   `evt.offTargetOrbit`). Not yet understood.
5. *With a tactical or MEMS navigation every flight missed its target*: the gyro noise had spent
   the second stage's gas before orbit. Fixed by the jets' rate deadband (§2h); the set now
   reaches its target 19 times in 20.
6. *Electron* (a probe of 3 runs, not a heavy set): one run's second stage cut off with no burn
   prediction (`evt.burnPredictionUnavailable`, a wind of −14.6 m/s to the east) and the flight
   ended suborbital, its kick stage unlit.

The heavy sets hold the tool to account (every run counted, every loss named by the failure
that caused it) and the flights to what they did when recorded (no more runs lost, no fewer on
target, the runs on target within bands); the losses themselves are left for the owner to
decide on.

## 2m. One dispersed flight (roadmap P08)

A Monte Carlo run can be flown on its own, as any other flight: watched, replayed, charted,
reported. The mission names it in its dynamics — `dispersion: { seed, run, settings? }`, the set's
seed, the run's index (0-based; the window and the panel count from 1) and, when they are not
the default ones, the set's dispersions — and the `Simulation` draws it with G05's own
`drawDispersion`: the same stream (`runSeed(seed, run)`), the same order of draws, the same
clipping at ±3σ. Run `n` flown alone is therefore run `n` of the set, to the bit: a test flies both
and compares the state (`tests/dispersed-flight.test.ts`). A mission without `dispersion` takes
the constructor's old path and flies exactly as before.

What a run disperses depends on the model. In six-DOF, everything G05 draws: every stage's and
strap-on group's thrust, specific impulse, propellant and dry mass, the air's density, a steady
wind added to the mission's, the gusts' phase and — with the inertial navigation — a fresh
realisation of the IMU. In point-mass the same draws are made in the same order, and the vehicle
and the density are flown with them; point-mass has no wind and no IMU, so those draws are not
flown. A run flown point-mass is thus a different flight from the set's six-DOF run with the same
number: the same vehicle and air, a different model of the flight.

Clicking a run on the Monte Carlo window's scatter puts it in the setup panel — the set's seed
and the run's number, its guidance law, six-DOF (as the set flew it) — ready to launch.

## 2n. The flight on screen is the headless flight (roadmap T02)

An instructor re-checks a student's flight by flying it again headless (T02), so the flight the
student watched has to *be* the headless flight: `sim.step(sim.suggestedDt())` from the pad, the
loop every test, the fleet fingerprints and the pre-flight probes fly. Six-DOF always was: it flies
whole 10 ms control ticks and carries what is left of an animation frame over. A point-mass flight
was not — each step was cut to what was left of the frame, so the step sequence, and every number
after it, depended on the frame rate and the warp. Measured on five fleet missions (Falcon 9 to
the ISS orbit, Electron to LEO, H3 to SSO, a crewed Soyuz-2.1a, Ariane 64 to GTO), the orbit at
each insertion event was up to 2.7 km from the headless one with random frames and warps, and up
to 2.4 km at a steady 60 frames a second at 10× (Ariane 64's GTO apogee). Electron moved most, and
most in the ordinary case of a steady frame rate at 1×: at 30, 60 and 120 frames a second its
suborbital SECO perigee was 15, 19 and 21 km from the headless one, its parking orbit 3.3–4.5 km,
and it reached its parking and target orbits (the ends of the Curie burns) 33–48 s earlier than
the headless flight (with random frames: 6.7 km, 1.5 km and 16 s). Those are the amounts by which
a live run now differs from the same run before this change.

Since the owner's decision of 2026-09-29 the live point-mass flight is flown in whole steps too
(`FlightRecorder.advance`). A point-mass step is 0.02–0.25 s in the ascent but up to 30 s in orbit
and 60 s in a high coast, so waiting for a whole step would freeze the picture; instead the
simulation runs up to one step *ahead* of the instant on screen, and the picture is drawn at that
instant between the two step boundaries around it — by the interpolation a replay seek uses:
Kepler from the earlier state on a coast or in orbit, a straight blend under thrust. Measured on
Falcon 9 and Ariane 64 flights, the drawn position half way through a 0.25 s ascent step is at most
0.26 m from the same step split in ten, and at a boundary the picture moves by at most 2 mm under
thrust, 8 cm on a coast and 5.9 m at the end of a 30 s orbit step (the J2 the Kepler arc leaves
out) — nothing a viewer can see. The recording — its frames and its events — ends at the instant
on screen, so nothing shown runs ahead of the picture. A command (the crew's abort, the TORU hand
controllers) is taken at the simulation's clock, the step boundary at or after the picture, and
the picture moves on to it (at most one step: 0.1 s in the lower atmosphere); that clock, not the
one on screen, is the time a journal of commands has to keep for a re-fly to be exact. The TORU
panel sends a command only when it changes: a key held at its limit repeats about 30 times a
second, and resending the same command moved the picture on by up to a 0.05 s step each time (the
clock ran 3.0 s in 2 s). Skip and the fast-forwards count from the frame on screen
(`RecordingSource.clock`), not from the simulation: in a high coast the simulation can already
have started the next burn, and Skip 23 s before an apogee burn went 84 s on, a minute into the
burn, instead of to 20 s before it. A lesson grades the flight as far as the picture shows it
(`gradeShown`, src/lessons/grader.ts): its events up to the instant on screen, as the event log
holds them. The docking that ends lesson 5.2 closes a 5 s step while the hooks close, and the
strip had marked "Docked to the station" and ended the flight 4.9–5.0 s of mission time before the
picture and the event log showed it (two- and four-orbit profiles, 1–10×). A flight that fails is
shown failed at once, and so is its grade. The orbit it grades is the orbit at the flight's end
for grading, not at the frame it grades on (T03 review, 2026-10-01): every event carries the state
the step that logged it left the flight in (`SimEvent.state`; a command's, logged between steps,
the state then), with the impulse a shut-down engine's tail-off still gives added along the
thrust axis — the prediction the cut-off itself is judged on, and the orbit the event log's
"Target orbit achieved" line reports — and the orbit measures and hooks read the end event's
(src/lessons/measures.ts). Under time warp the first frame that shows the end comes minutes late,
and by then a transfer orbit's osculating semi-major axis has risen by 9 km (135 s after
insertion) to 16.5 km (300 s): the planned 250 × 35 786 km answer to lesson 12.1 passed when
graded 145–710 s late. Read at the end it fails however late it is graded. The tail-off given at
once rather than over its 1.25 s leaves the end's a 0.55 km from the head's once the tail-off is
over on that orbit, and the speed 0.016 m/s from it on lesson 1.1's 500 km circle. The telemetry
could not say this — in orbit it is sampled every max(10 s, period/360), 135 s on a transfer
orbit — and the fleet fingerprints hash an event's key and time only, so no recorded flight
changed. Flown live with random
frames, warps, pauses and cut-short frames, Falcon 9, Electron, H3 and Ariane 64 now equal their
headless flights bit for bit, and so does the crewed Soyuz aborted by hand at T+60 s when re-flown
from the abort's time (`tests/live-stepping.test.ts`).

A six-DOF flight in a held coast (§2a) still steps 10 s at a time and waits for a whole step, so at
1× its picture stands still for ten seconds and then jumps (measured: 599 frames at 60 frames a
second without a change, on the six-DOF LEO quick start at 200 km); recorded, not yet changed.

## 3. Atmosphere and aerodynamics

0–86 km: US Standard Atmosphere 1976 (seven layers with linear lapse rates, hydrostatic
pressure, ideal-gas density, speed of sound √(γ R T)). 86–1000 km: piecewise exponential
density (Vallado table 8-4 from 90 km up), with the mesopause temperature held at 186.87 K to 91 km as
USSA-76 does before the thermosphere rises toward ~1000 K.

The 86 km row of the exponential table is the app's own; Vallado's table has no row at 86 km.
Its rows there start at 80 km (1.905e-5 kg/m³ with a 5.799 km scale height) and at 90 km
(3.396e-6 kg/m³, 5.382 km), as two works that reproduce the table give them; the printed book
was not at hand ([PF-03's report](development/reports/PF-03-documents.md), "Row 4, settled").
The 80 km row arrives at 90 km on 1.905e-5 × exp(−10/5.799) = 3.396e-6, so the published table
has no step there. The app hands over from USSA-76 at 86 km and so needs a row that starts
there. The row it first had, 6.6e-6 kg/m³ with a 5.5 km scale height (where it came from is not
recorded in this repository), was discontinuous at both ends of its interval: it was 5.1 % below the USSA-76
density the branch above hands over, and decayed to 3.189e-6 at 90 km where the next row
*starts* at 3.396e-6 — a density **inversion** in the middle of the decay band (6.5 % at the
node itself, 6.4 % measured a metre either side of it), which gave drag a discontinuous, wrong-signed
derivative. The row used now is base 6.95793e-6 (the USSA-76 value at 86 km) with H = 5.575 km;
4 km / ln(6.958e-6/3.396e-6) is 5.577 km, and with 5.575 the row reaches 3.3953e-6 at 90 km,
0.02 % under the next row. The rows from 90 km up are as published (all twenty equal the rows
of one of the two reproductions, and the seven to 150 km those of the other as well), and
every node among them is continuous to better than 0.04 %. The guard that missed this stepped 1000 m at a time, landing
on every table node and so stepping over a discontinuity *at* one; it now samples off-node and
a metre either side of every node.

Two drag laws, because the model flies two kinds of body:

- a **slender launcher** uses a generic Cd vs Mach curve (0.30 subsonic, 0.64 peak at M ≈ 1.2,
  0.22 hypersonic), with the frontal area of the attached stack including strap-on boosters, so
  the area drops at separation;
- a **blunt, tumbling body** — a jettisoned booster (1.2), a fairing half (1.5), a spent upper
  stage or a released spacecraft in free molecular flow (2.2) — uses its own coefficient with
  only a weak Mach dependence (a ~20 % transonic rise). Every piece of debris has carried that
  coefficient since the type was written and nothing read it, so boosters, stages and fairing
  halves all fell with the slender ascent curve: two to seven times too little drag, landing too
  fast and too far downrange.

In **six-DOF** flight the attitude matters, so the body also feels a normal force and a
moment, from a table built for each configuration of the vehicle (every vehicle;
`src/physics/rigid/aero-tables.ts`, data in [SIXDOF-VEHICLE-DATA.md](SIXDOF-VEHICLE-DATA.md)).
The normal force is slender-body lift — made where the cross-section grows going down from the
nose: the fairing, a boat-tail, each strap-on's nose cone — plus viscous crossflow drag on the
whole planform, which grows with sin²α and acts near its middle (Allen & Perkins; Jorgensen).
So the centre of pressure is not a fixed point: it moves aft as the angle of attack grows and,
on Falcon 9, once the flow is supersonic. The table covers every angle from nose first to
engines first, which is what a tumbling stage or a stage flown back for landing needs: broadside,
a spent stage now meets the crossflow on its whole side (about ten times the old estimate) and a
returning Falcon stage carries the lift of its grid fins at its top. The ascent command cone uses
the same table to find the largest angle of attack whose moment the engines can trim (capped at
the table's 15° from Mach 0.3 up; see the load relief in §2).

Dynamic pressure q = ½ ρ v_air² is tracked for the max-Q event, and the **structural placard** is
armed continuously from liftoff until payload separation: exceeding 1.15 × the vehicle's quoted
limit destroys it, on every step of powered or coasting flight rather than only at the detected
q peak. Below the placard, guidance applies **load relief** — the throttle-back every real
launcher flies when q approaches its limit — from 95 % of the placard down to 40 % throttle. A
healthy ascent peaks at 22–40 kPa against 35–70 kPa placards and never touches it.

## 4. Propulsion and mass

**W-L.** Flight and the test stand use [the shared nozzle model](../src/physics/nozzle.ts).
At level λ with attached flow, thrust is λ·F_vac − p·A_e. Mass flow is λ·F_vac/(g₀ Isp_vac).
The pressure term depends on exit area and ambient pressure, so delivered specific impulse
can change through a throttle or start-up transient. The model also accounts for separated
flow. Vacuum-only engines still have no rated sea-level operating point. For Raptor 2 the
catalogue now uses the FAA exit diameter, giving 2,364,166 N at full thrust at sea level.
[VALIDATION §8](VALIDATION.md#the-test-stand-the-wind-tunnel-and-the-readiness-review-d04)
records the comparison with the quoted specific impulses.

**Earlier pressure model (2026-10-17).** The following three paragraphs describe the model
before W-L and the sensitivity study that motivated its replacement.

For each engine, thrust varies linearly with ambient pressure between sea-level and vacuum
values, F(p) = F_vac − (F_vac − F_SL) p/p₀, and mass flow is ṁ = F_vac/(g₀ Isp_vac) at full
throttle. Mass flow is a property of the pump and the injector, not of the ambient pressure —
thrust is linear in pressure because the nozzle exit term is, while the propellant flow is
unchanged — so F_vac/(g₀ Isp_vac) and F_SL/(g₀ Isp_SL) are the *same* number, and a data pair
that says otherwise is over-determined. The model takes the vacuum pair as authoritative (it is
the pair every source quotes, and the only one a vacuum-only engine has) and **back-solves the
Isp at every pressure** from Isp(p) = F(p)/(ṁ g₀), so F = ṁ g₀ Isp holds exactly at every
altitude. The sea-level Isp a ground-lit engine of each vehicle's first stage and its boosters then delivers is within 8 % of the quoted `ispSL`, the bound `tests/physics-core.test.ts` asserts; it also holds that none is above 2 % since the sourced pairs of 2026-12-23 (the largest is Merlin 1D, 1.96 %).

A throttle level, a solid's thrust profile and the start-up and tail-off ramps scale the whole
pressure-blended thrust, F = λ·F(p), and the mass flow with it, so the Isp does not depend on the
level (the test stand says so). With the nozzle flowing full the pressure term would not scale:
F = λ·F_vac − (F_vac − F_SL)·p/p₀. The model's thrust is therefore high where an engine is
throttled deep in the air, and a regressive solid's is low at its peak: a Merlin 1D at 40 % at sea
level gives 338 kN against 297 kN (+14 %), Angara-A5's RD-191 core at 30 % +18 % at 2 km, and a
P120C at its liftoff peak −2 %. Flown the full-flowing way, a point-mass ascent would end with a few
metres a second less (Falcon 9 3 m/s, Falcon Heavy 8.5 m/s) or more (the solid-boosted Ariane 6, PSLV,
Vulcan, H-IIA and H3, 4.5–23 m/s), and Angara-A5 with 25 % of its LEO payload would break up at
T+202 s until its guidance was set again. Deep-throttle flow may separate in the nozzle, which raises the real thrust above the
full-flowing figure, so the truth lies between the two. The review of 2026-10-17 identified this change
as affecting every flight fingerprint.

An engine flagged `vacuumOnly` — every upper- and kick-stage engine that only ever ignites above
~100 km — has no sea-level operating point at all (an RL10 nozzle would not flow full at sea
level), and its `thrustSL`/`ispSL` fields are placeholders rather than data. The flag makes the
model return the vacuum figures at every pressure for those engines, so a future abort or
suborbital-hop scenario cannot silently fly invented numbers.

**Solid motors** quote a *mean* thrust in the data — grain mass divided by the published burn
time — and fly a regressive ramp on top of it, from a per-motor `peakFactor`: the
published lift-off thrust or thrust curve over the mean where there is one (P120C 1.289, SRB-A3
1.368), else the published peak (Zefiro 40 1.16, SRB-3 1.29), else the fleet default, 1.2. PSLV's
S139 and PSOM-XL take the default although their peaks are published, for no source says when in
the burn they come, and at ignition they put the vehicle 1.2 km too high at T+25 s. The ramp is normalised
so that it does not change the burn time. That is not the same as being symmetric about 1: the
profile is a function of the fraction *burned*, and

    t_burn = (m/ṁ) ∫₀¹ df / p(f)

so a 1.52 → 0.48 ramp burns 11 % longer, which moved Ariane 6's P120C separation from T+140 s
to T+153 s against a published 130–140 s. Instead p(f) = P(1 − cf) with c the root of
ln(1/(1−c)) = Pc, which makes that integral exactly 1 for any peak — 1.2 → 0.82, 1.52 → 0.60.
A thrust that rises before it falls has no such ramp: a motor with a published history
(`EngineSpec.thrustCurve`, points of time and thrust with straight lines between; only Ariane 5's P230,
§13.15) flies that instead, its level read at the fraction burned, which is the history's area so far
(`solidLevel`). Its mean over the burn is 1 by construction, so the burn time is again the grain's.
A solid **first stage** gets the same ignition factor as a solid **booster**; applying it only
to boosters made the same P120C count differently on Vega-C and on Ariane 6, and understated
Vega-C's liftoff thrust-to-weight by a third.

**Start-up and shutdown transients.** No engine goes from nothing to full thrust, or back, in
one integration step. A pump-fed liquid engine reaches rated chamber pressure about a second
after ignition, while its turbopump spins up; a solid motor's igniter pressurises the grain in a
few tenths of a second. After shutdown a liquid engine tails off over a few tenths of a second
as the lines and the pump run down, and a solid motor's burn-out is the last slivers of grain
burning away over a second or two. The model flies both:

| | start-up (0 → full) | tail-off time constant τ |
|---|---|---|
| liquid | 1.0 s, smoothstep rise | 0.25 s |
| solid | 0.3 s, smoothstep rise | 1.0 s |

(`EngineSpec.startupS` / `tailoffS` override the defaults per engine.) The tail-off is an
exponential from the level the engine was running at, cut after 5τ (0.7 % left). The mass flow
follows the thrust through both transients at the engine's own Isp, and each step uses the
**exact mean** of the transient over the step, in `thrust` and in `consume` alike — so the
impulse a step delivers and the propellant it burns are the same integral whatever the step
length (tests/engine-transients.test.ts holds impulse/propellant to g₀·Isp_vac to six digits at
10, 100 and 500 ms steps).

Three consequences had to be carried through the sequencer:

- **Running dry.** The depletion sensor shuts an engine down with its tail-off's propellant
  still aboard (ṁτ(1 − e⁻⁵)), and the tail-off then burns it — a stage that runs dry ends with
  empty tanks, not with a reserve stranded in them.
- **Cutting off on purpose.** An engine shut down now still adds (F/m)·τ(1 − e⁻⁵) along its
  axis: 7–12 m/s at the 3–5 g of a typical upper stage near its cut-off, **26 m/s** for Long
  March 2D's second stage at 10 g — kilometres to tens of kilometres of apoapsis. Every cut-off decision — the ascent gates, the single-shot residual, the
  burn completion tests, the six-DOF delivered-Δv count — is therefore taken on the orbit the
  tail-off will leave behind, exactly as real cut-off logic subtracts the tail-off impulse from
  its target. The flight is not `done` until the final tail-off is over, the next burn is planned
  from the orbit that tail-off actually leaves, and a payload separates only once the stage below
  it has stopped thrusting (releasing it in the middle handed Long March 2D's 26 m/s to the spent
  stage and put the payload 117 km below its planned apoapsis).
- **Start-up on the pad and in orbit.** Liquid first stages light at T−2.5 s and are at full
  thrust by T−1.5 s; a solid first stage lifts off a few hundredths of a second after T−0, when
  its rising thrust passes the stack's weight. An orbital burn that is lit and then held at zero
  throttle until the stack is aligned spins up when the valves actually open.
- **Attitude through a tail-off (six-DOF).** The gimbals of an engine that is tailing off still
  have authority while it fades, so the attitude loop holds the attitude the engine was shut
  down in rather than following a guidance command that no longer has thrust behind it —
  following it swung a Falcon 9 stack to 1.3 °/s between MECO and separation, more than the
  returning stage's cold gas could take out (SIXDOF-ACCEPTANCE.md).

What the transients do *not* do is remove the Soyuz-2.1a nose-down pitch after booster
separation in six-DOF flight. With the strap-ons now tailing off over a second instead of losing
3.3 MN in one 10 ms step, the peak pitch rate after separation is unchanged (4.46 → 4.43 °/s):
that dip is the closed-loop pitch command (a few degrees above the horizon while the vehicle is
at 32°) being released by the aerodynamic angle limit as the dynamic pressure falls, not a thrust
step. With the per-vehicle aerodynamic tables (§3) the less unstable Soyuz is released sooner:
the pitch-down now begins at about T+89 s, before the strap-ons separate, and takes the vehicle
from 60° to 33° over twenty seconds at up to 3 °/s while the command runs down to 7°.
That pitch-down is gone. Since 2026-10-01 Soyuz-2.1a flies the R-7's own stored pitch programme
through its strap-ons and core in both flight models (`GuidanceParams.pitchProgram`; VALIDATION.md
§3, "Soyuz-2.1a flies its stored pitch programme"), and the closed loop takes over only on Blok I,
in vacuum: at most 2.0° of angle while q > 2 kPa under a crew and 2.9° under a Progress, at most 1.1 °/s. Any payload but
those two flies the programme to the strap-ons' separation and the ascent plan (§5.1) after it, since 2026-12-25. Before the programme (audit PHY-01) the
six-DOF strap-ons flew a zero-lift turn from a 6° kick to a T+140 s hand-over, which is still what
an operator who edits the six-DOF pitch-over flies.

Throttle is limited by the engine's minimum throttle, an acceleration limit (e.g. 4.5 g), a
throttle bucket around max-Q for vehicles that fly one, and the load-relief law of §3. A stage may carry the programme its
engines are run by as well; of the catalogue only Angara-A5 has all of it (VALIDATION.md, F17). A core is taken down to
its level beside the strap-ons over `throttleWithBoostersRamp` s, held there until `delay` s after the last of them has gone and brought up
again over `ramp` s (`throttleUpAfterBoosters`). Before its cut-off an engine goes to a final thrust stage (`finalThrust`): down to `level` over `ramp` s,
then `hold` s there. No clock starts it but the tanks: it begins when what is left is just what the two burn, so on the ramp the level goes with the
square root of what is left of it. A stage may drop a tank it has emptied (`dropTank`, the Briz-M's ring tank, on Angara-A5 and Proton-M). The real one leaves between two
burns; the model lets it go on the step after it is empty, burning or not.

An engine may also have throttle settings on its stage's clock (`engineEvents` that keep the specific impulse), and the stage may drop spent
batteries (`jettisons`), as Electron's second does ([VALIDATION.md](VALIDATION.md), F7). The Δv left and the plans of the burn ahead count both, from the
stage's ignition (`VehicleModel.settingsAhead`), and a stage whose engine has died keeps its batteries. A vehicle whose first stage is throttled all the way up
has that throttle for its own guidance too (`VehicleSpec.boostThrottle`, seconds from lift-off and a share of the stage's thrust; Electron's, from its webcasts).
With an engine out the others make the share up, as far as full thrust. It is flown where no ascent is designed, and in Build's ratings; a remix keeps it, raised
as its first stage lifts more weight for its thrust, as far as full thrust.

What a stage is let go with counts as its dry mass: on Angara-A5, Proton-M and Soyuz-2.1b the propellant is what is burnt, and what is judged to stay in the tanks at a commanded cut-off is
in `dryMass` (VALIDATION.md, F17, F21, F22). An upper stage may be loaded for the mission: Soyuz-2.1b's Fregat has 2 500 of its 5 250 kg for an orbit up to 2 000 km that lies
no more than half a degree under the site's lowest inclination, and is full for any other (`VehicleSpec.lowOrbitLoad`, an estimate). In six-DOF the tanks are taken as made for
that load, full at the start: for the half-empty real ones the stage's own centre of mass is 0.12 m too high at the first ignition, and the liquid that sloshes 12 % too little. `openTopVehicle` gives a mission its vehicle, with that load and with the fairing's time from
that site, and the plan, the flight, the pre-flight verdict and the ratings all read that one.

Stages are burned serially; strap-on boosters burn in parallel with the core (the core may
throttle down while they are attached) and are jettisoned after a short delay. A hot-staged stage
(`StageSpec.hotStage`; Soyuz-2's Blok I) lights while still attached, a set lead before the stage
below is cut off by command, and fires through the open truss between them: both stages thrust
together, the stage below stays the active one, tails off attached, and separates `sepDelay` s
after its cut-off (Soyuz-2.1a: Blok I at T+286.16 s, the core cut off at 286.40 s and separated at
287.42 s, the Progress MS-19 cyclogram). The six-DOF body carries both stages' chambers then; the
attitude is held through it. Its jet's push on the core's dome is not modelled. Every other
hot-staging vehicle (Proton's second stage, Starship) still lights the next stage at separation.

**Fairing jettison** follows a thermal placard rather than a fixed altitude: the fairing is
released at the first moment the free-molecular heating rate q̇ = ½ρv³ falls below the vehicle's
placard *and* the dynamic pressure below 1.1 kPa, above an 80 km floor. On a normal ascent that
happens between about 95 and 125 km — Falcon 9 sheds its fairing around T+200 s instead of
waiting for a fixed 110 km that a lofted trajectory only reaches minutes later. The vehicle's
quoted `sepAltitude` + 40 km remains as a backstop for a trajectory that never satisfies the
placard.

The placard is an operator's choice, not a law of nature. 1135 W/m² (0.1 BTU/ft²·s) is the
common one, it is the **only** heating criterion in the model, and it puts Falcon 9's jettison
at T+211 s against a published ~210 s.

Four vehicles used to carry a per-vehicle `heatFluxLimit` instead: Ariane 64 900 W/m², Vega-C
75, Long March 2D 50 and H-IIA 202 **14**. Those were presented as published placards and they
were not. Three of them are 15×, 23× and 81× below the industry criterion — the H-IIA figure is
about 0.0012 BTU/ft²·s, which no operator flies a fairing to — and they had been back-solved
from the jettison times they were supposed to predict. Bending a physical criterion by eighty
times to reproduce a number is fitting, not modelling.

So the mechanism is modelled instead. Three of those four operators **publish a jettison time and fly
it**, and the field is now `FairingSpec.sepTime`: Ariane 64 191 s, Long March 2D
220 s, H-IIA 202 245 s (measured T+191.0, 220.0, 245.0 s; 200 and 250 s until 2026-12-23), Electron 184 s. Vega-C's 220 s had no
source and is a rule now (below). Soyuz-2.1a, Soyuz-2.1b and Long
March 3B/E carry the same field for the same reason — their operators publish a jettison time too
— Soyuz-2.1a at 183.2 s on a Progress MS and every other payload, at 153.3 s on a crewed
flight (its own fairing and profile, `VehicleSpec.crewedProfile`; the crewed flights since MS-21),
Soyuz-2.1b at 208.4 s and Long March 3B/E at 215 s (measured T+183.2, 153.3, 208.4 and 215.2 s).
A time may be another one from another site (`FairingSpec.sepTimeBySite`), whose drop zones lie elsewhere: Soyuz-2.1b's is 290 s from Baikonur, after the core's
separation, and 215 s from Vostochny (Starsem's launch kits of ST27 and ST29; VALIDATION.md, F22).
The 80 km altitude floor still applies to a timeline release (Soyuz-2.1a's is 70 km, below its
79 km and 91 km heights, so the time decides), so a trajectory that is still deep in the atmosphere
at its published time does not shed the fairing there. Proton-M, Angara-A5 and Vega-C carry a rule instead of a
time, `FairingSpec.sepAfterIgnition`. Avio's is "the earliest time for fairing jettisoning is 5 seconds after the Z9 ignition"
(Vega C User's Manual, Issue 1, 2025, §3.4.3.2; 4 to 5 s in its sequence and VV21's). Khrunichev drops the fairing ten to twelve seconds into third-stage
flight. ILS's Proton Mission Planner's Guide (Rev. 7, 2009) has the third stage lighting at 338 s
and "PLF jettison typically at 348 s", timed "so that fairing hardware will impact in designated
areas"; on Angara-A5 it goes "at the initial phase of Stage III operation" (ILS, 2014), twelve
seconds after the URM-2 lights in the plan of flight 2, which is flown. On the placard they had dropped it at T+175 s and
T+302 s against Telstar 14R's 347 s and Angara flight 2's 340 s; on the rule they drop it at
T+341.2 s and T+342.2 s (point mass; Angara's delay is flight 2's own, VALIDATION.md, F17). Carrying Proton's fairing that long uncovered a first
stage 8.9 t short of its published propellant load, now corrected (VALIDATION.md, F14). Everything else in the fleet — Falcon 9, H3, PSLV-XL, Long March 5, Atlas V, Vulcan — keeps the unmodified physical placard.

That placard is not what the operators who quote it evaluate. ULA jettisons Atlas V's fairing
"when the 3-sigma free molecular heat flux falls below 1,135 W/m²" (Atlas V Launch Services
User's Guide, Rev. 11, 2010, §2.3): the limit applies to a dispersed atmosphere and trajectory, so
the nominal heating at jettison is lower, and the model, which evaluates it on the nominal
atmosphere, drops the fairing early (VALIDATION.md, F14).

Soyuz-2.1a and Soyuz-2.1b fly the published callout directly instead of the heating
placard, which used to leave Soyuz-2.1a 19 s late (T+176 s against the ~157 s of the time): at the
published time the vehicle was at 90 km, above the 80 km floor, while the free-molecular heating
is still 11.9 kW/m² — ten times any sensible placard — so the fairing was never coming off there
on the physical criterion alone. As with the four vehicles above, that row now agrees by
construction and is a regression guard rather than evidence.

When first-stage recovery is selected, a fraction of first-stage propellant is reserved and the
spent stage flies itself down. The reserve is sized by the rocket equation for an 800 m/s
landing burn on the dry stage; everything above it may be spent on the entry burn, which fires
retrograde below 70 km until the airspeed is down to about 1.4 km/s (or the reserve is all that
is left). The landing burn then follows a constant-deceleration profile — bang-bang thrust
standing in for throttling — aimed at about 2 m/s at touchdown, on as many engines as give a
thrust/weight near three, decelerating at 60 % of the net acceleration available. That last
number is what makes it a hoverslam: a stage with margin falls further before it brakes, and one
with little thrust starts early and never asks for more than it has. Engine selection is
per-vehicle (at least three, more when three cannot give the empty stage 2.5 g), so the profile
is not tuned to one booster. Each burn raises its event as it lights, `evt.entryBurnStart` and
then `evt.landingBurnStart` (point-mass and six-DOF alike), as a targeted return's burns do, stamped
as the simulation step that lit it ends: in a coast step that can be up to the step's length after
the burn lit (8.5 s for a point-mass Falcon Heavy core, measured). The flight recorder pins the
frames of that step.

Ideal Δv per stage follows Tsiolkovsky, Δv = g₀ Isp ln(m₀/m₁). **Strap-on boosters are a
separate phase, not a bigger tank**: the remaining-Δv walk splits the active stage at booster
burnout, so the core consumes coreFlow/(coreFlow+boosterFlow) of the flow during the parallel
phase, the empty casings are dropped, and the core finishes alone. Lumping the two propellant
loads into one burn at a flow-weighted Isp made the core carry the casings until the *combined*
load was gone — on Ariane 64 that is 52 t of empty P120C dragged through the whole Vulcain burn,
worth 2 272 m/s of fiction. A core that throttles back beside its strap-ons (`throttleWithBoosters`: Angara-A5,
Falcon Heavy) is counted at the flow it is throttled to, and burns the rest after the casings are gone. The **fairing** is dropped too, at the first staging boundary the
walk crosses; it used to be carried to orbit. Together these were worth 5–19 % on every
booster-equipped launcher, and the figure feeds the HUD, the tuner's objective and the planner's
choice between a transfer ellipse and a parking orbit.

The telemetry panel reports the Δv actually delivered by thrust together with the losses:

- gravity loss ∫ g sin γ dt (γ = flight-path angle),
- drag loss ∫ (D/m)(v̂_air · v̂) dt,
- steering loss ∫ (T/m)(1 − cos α) dt (α = angle between thrust and the **inertial** velocity).

The identity that closes the budget, d|v|/dt = a_T·v̂ − (μ/r²)(r̂·v̂) − (D/m)(v̂_air·v̂), is
written in the inertial frame, so every term has to be projected on the inertial velocity.
Measuring the steering loss against the *air-relative* velocity below 100 km — which is what the
model used to do — mixes frames: early in flight v_air is nearly vertical while v is dominated
by the 320–465 m/s of eastward rotation velocity, so cos α reads ≈1 against v_air. A Soyuz
ascent reported 102 m/s of steering loss where the inertial figure is ~650 m/s, and 485 m/s of
the budget was simply missing. A test now asserts the budget closes to within 1 % of the
delivered thrust Δv; the residual is quadrature error (left-rectangle sums against an RK4
trajectory) plus the short unpowered gaps inside the ascent window.

Measured across the fleet (the nineteen 50 %-payload LEO flights that reach orbit, point mass, at insertion),
ascent losses are 1 340–2 200 m/s with a median of 1 590: gravity 770–1 100, steering 450–1 070, drag 10–160.
Before the ascent plan (§5.1) the median was 2 050.

## 5. Ascent guidance

1. **Vertical rise** until the pitch-over altitude.
2. **Pitch-over kick**: the attitude tilts by the kick angle toward the launch azimuth over a
   few seconds. In the six-DOF form the kick ends once its duration has passed and the ground velocity
   stands the kick angle downrange of the vertical, and at the latest at the update where the gravity
   turn hands over to the closed loop (owner's decision of 2026-12-16).
3. **Gravity turn**: thrust follows the air-relative velocity (zero angle of attack) so that
   aerodynamic loads stay small. Because the natural turn rate scales with cos γ / v, a
   low thrust-to-weight vehicle would turn over too early; a pitch-program limit caps the
   pitch-down rate (the "max pitch-program rate" parameter). Holding the nose above the
   velocity vector costs angle of attack, which is charged against the q·α budget below.
   A stack that has lost an engine gains speed more slowly and gravity turns it over faster. So the limit then falls, and
   a kick that has not begun yet is flown, at the share its climb has left (`climbShare`): the thrust there is over the weight, over the
   same with every engine. For a Falcon 9 with one of nine out just off the pad that is 0.6. Without it a Falcon 9 that lost an
   engine at T+3 or T+10 s was turned into the sea. An engine shut down as planned (the S-IC's fifth) does not count.
4. **Closed-loop steering**, blended in as the dynamic pressure falls below ~12 kPa and fully
   in charge below ~4 kPa. The horizontal direction is steered toward the plane of the target
   inclination through the current position (yaw feedback nulls the out-of-plane velocity, on the
   speed the burn ahead gives over the time to go). The pitch is the ascent plan's (§5.1).

### 5.1 The ascent plan

`src/physics/ascent-plan.ts`. The closed loop flies a plan of the **whole burn still ahead**: every
stage left, with its own thrust, mass flow, strap-on burn-outs, throttle, acceleration limit and staging
gaps (`burnAhead`). A core's way up after its strap-ons, a final thrust stage and a dropped tank count too, each ramp at its mean level. Through all of them the nose turns at one rate in inertial space. Its pitch above
the horizon of the moment the plan was made is

```
ψ(τ) = ψ₀ + (ψ₁ − ψ₀)·τ/T
```

near enough the linear tangent law PEG flies (§2j), and the horizon turns away under it as the stack goes
downrange. The two ends ψ₀ and ψ₁ are the ones that bring the stack to the insertion orbit's perigee
height and climb rate when its horizontal speed reaches the insertion speed. `planAscent` finds them by
flying the line ahead (`flyPlan`: the plane, a round Earth, steps of 6 s, or a 48th of a stretch that burns longer than 288 s) and
correcting them (damped Gauss–Newton on the height missed over 5 km and the climb rate missed over 6 m/s). The plan is
made anew every second of flight, from the one before it, and taken up over that second. It starts from where
the nose is and swings it to the line at the 1°/s the command may turn, so a stack that has to come round knows what
the way there costs.

A line belongs to no stage, so a staging does not move the nose. That is the point of it. The law it
replaced in December 2026 planned a vertical acceleration for the stage that was burning, as if it would
last to the orbit. A first stage near its cut-off pulls about four times what the next one starts with,
so the same climb asked for a nose near level before the stages part and at the pitch limit after them.
Over the fleet matrix (180 flights, each vehicle's own guidance, point mass) the nose fell by more than
7° around a separation, and rose again, on 162 flights, by 20° at the median and 40° at most; with the
plan on none, by 0.2° at the median and 5° at most.

What stands around it:

- **Several answers.** The same height and climb rate can be met by a level arc, by one that passes over
  the height and falls back to it, and on a stack that ends on a kick stage by two more. From the wrong
  side of them the corrections only stray. The first plan is therefore corrected from nine lines that run
  from limit to limit, and the one that arrives on the least propellant is kept; a plan that has gone
  astray (a miss of more than one of the units above) is looked for afresh, every 10 s at most. The plan knows no air, so for a stack that still climbs a line that arrives by sinking below 90 km (from the equatorial radius, as every height of the plan: about 17 km more above the ground at Plesetsk) is passed over: an Electron
  whose second stage just lacked its orbit was once put 15° nose down for a line that reached it by way of the ground (six-DOF, dispersed, 2026-12-31). A stack that sinks already is judged without this: H3 at 73 km with an engine out had no way on that did not go lower. With a plan in hand the nose is on
  its line already, so each line found then is charged for how far it would turn the nose from it, 3° at the weight of one unit of miss, as
  a correction is; the new one replaces the old if its miss and that charge together come to less than a quarter of the old one's miss. The least
  propellant alone once took a Vega-C with 1.5 t to a line 17° higher in the middle of its Zefiro 9's burn, for a plan 5 km off its height.
  After a sudden loss of more than a third of the thrust the line kept so can end 10 to 20 km high; that was seen in runs of the loop alone, without air, and in no flight.
- **A stage that no longer has the orbit alone.** When a stage falls just short, the plan comes to end on the next one, beyond the coast between them. For Vega-C's
  Zefiro 9 and AVUM+ that is 42 s of waiting and then 0.07 g. The line used to be stretched over the longer burn between its two ends: its nose stayed
  up for longer, the weak stage had more to put right, the line was stretched again, and the plan was lost for 10 to 60 s. One that goes astray with a coast before its end, or that a
  search does not find there, is now tried again with its turn rate kept as the burn gets longer. A flight whose plan is never lost there is not touched.
- **The tail-off of a solid stage.** A motor that has burnt out pushes on for a few seconds as it fades: the Zefiro 9 gives 45 m/s more to a Vega-C with 1.5 t. The plan counts what
  comes before the stage above parts, as a short burn at full thrust, and takes its time out of the coast. The Zefiro 9 and PSLV's third stage are let go late enough to give all or most of it, 45 of 45
  and 16.5 of 19 m/s; the P120C and PSLV's first give 19.5 of 30.6 and 19.4 of 30.4, because the app parts them after a second. While the motor still burns the plan counts it to its last
  kilogram and leaves the tail out, so the speed ahead drops at the burn-out by what goes with the empty stage: 11 m/s on those two first stages. A liquid engine's tail, a quarter as long, and a strap-on's
  are not counted.
- **Near the cut-off** no turn can mend a height. A correction is held to the plan before it (3° at the
  weight of one unit of miss), so the nose keeps its line instead of chasing the last hundred metres.
- **Pitch limits** (`pitchMin`, `pitchMax`) are inside the plan: it is flown within them from the start, so
  it counts on no pitch it will not be given.
- **An engine out** can leave the upper limit too low. The limit is chosen for the thrust of the whole stage: H3 with
  one of its two LE-9 left, at half its rated payload, has 0.74 g at T+101 s, and with the nose held at 35° it stopped
  climbing at 71 km and sank, 8.9 km/s of its propellant unused. The plan knows no air and may count on such a fall and a
  second climb out of it. While engines of the stage are out, the lowest point it falls back to is therefore read: where the q·α
  budget (below) would press the nose under the limit there, a second plan is made within the limit at which the engines left lift as
  much as all of them do at the vehicle's own, sin ψ = sin ψ_max ÷ (share left), and 60° at most, what a designed ascent and
  PEG may take (`pitchLimitOn`). It is taken if it gets to the orbit and stays above that air, and its limit is kept for the rest of
  the ascent. A flight with every engine running never makes one. It is no rule for H3 alone: of 529 flights with an engine out, tried on
  up to 15 vehicles, 41 more reach an orbit in the point mass and none is lost: H3, Long March 5, and one or two each of Vulcan and Long
  March 3B/E. The nose of a flight saved so has come down before the failure and rises again, by up to 30°.
- **q·α placard.** Whatever the guidance asks for, the commanded direction is limited to an
  angle of attack of q·α ≤ 2100 Pa·rad from the air-relative velocity (≈3° at 40 kPa, 12° at
  10 kPa, unrestricted below ~150 Pa). Guidance therefore has almost no authority in dense
  air: the shape of the first-stage trajectory is set by the kick angle and the pitch program,
  as it is on a real vehicle, and cannot be rescued with a large angle of attack.
- **Command rate.** Once the closed loop has a share in the command, the nose is swung no faster than
  1°/s, whichever of the laws steers: the plan, or PEG or IGM taking over from it (§2j).
- **Load relief.** Whatever the steering law asks for, the throttle is backed off once the
  dynamic pressure passes 95 % of the vehicle's structural placard (§3). This is the protection
  every real launcher has, and it only acts on a trajectory already heading for the placard.
- **Weak stages.** A Centaur, a Vinci or a kick stage that cannot hold its height has to be handed a
  climbing arc. The plan flies that stage's own burn, so the arc is part of the line. The parameters the old law
  needed for it, `loftAltitude` and `maxTimeToGo`, are still read from mission files and change nothing.

**How far a kick stage sinks** is what the mission plan says of such a stack before it flies (`kickStageSink`,
`MissionPlan.insertionSink`). While the stack is short of the
local circular speed by Δv the centrifugal term no longer balances gravity, so it falls at
g_eff = g[1 − (1 − Δv/v_c)²] ≈ 2gΔv/v_c. A kick stage closing the shortfall at a constant
acceleration a takes T = Δv/a, and the drop over the burn is

```
∫₀ᵀ (T − t) g_eff(t) dt = 2 g Δv³ / (3 v_c a²)
```

cubic in the shortfall and inverse square in the thrust: a stack twice as short sinks eight
times as far. The closed form is open loop — it assumes the stage thrusts horizontally
throughout — and a flown insertion pitches up as it sinks (the velocity-to-be-gained command
reaches 68° by the end of a Briz-M insertion), which cancels about half of it. The measured
correction is 236 km open loop against 104 km flown, and `SINK_FLOWN_FRACTION` is that
measurement.

### 5.2 Per-vehicle defaults

Each vehicle carries its own `guidanceDefaults` in `src/data/vehicles.ts`. The simulation
merges them into any parameter the operator left at the library default
(`applyVehicleGuidanceDefaults`), so the panel flies each launcher with its own pitch program
without the user having to tune anything; a value the operator changed is always kept.

That merge decides "did the operator touch this?" by comparing values, which it cannot really
know. Two consequences worth knowing about:

- **Anything that displays guidance numbers must display the merged set**, not
  `DEFAULT_GUIDANCE`. `guidanceForVehicle(spec)` in `src/physics/defaults.ts` returns exactly
  what `Simulation` will fly; a panel that shows the library baseline while the simulation
  flies the vehicle program is telling the user something untrue.
- **The auto-tuner measures what the caller will fly.** `runAscent` builds its candidate
  configuration the way the caller's own flight will be built (same `guidanceResolved` flag),
  and `TuneResult` reports the values that were actually flown, so writing a tuning result
  back into a configuration reproduces the trajectory that was measured. Forcing the candidate
  through unresolved used to make the tuner measure, say, a 2.5° kick that the flown mission
  then replaced with the vehicle's own 1.5°.

| vehicle | kick ° | taking s | pitch rate °/s | pitch max ° |
| --- | --- | --- | --- | --- |
| Soyuz-2.1a | stored programme: a crew's and a Progress's to the core's separation, the others' to T+118 s (3.0 if edited) | — (8) | — (0.30) | 35 |
| Soyuz-2.1b / Fregat-M | stored programme to T+118 s (1.5 if edited) | — (8) | — (0.30) | 35 |
| Proton-M / Briz-M | 14.0 | 18 | 0.60 | 25 |
| Angara-A5 / Briz-M | 3.5 | 8 | 0.18 to 0.41, by payload | 25 |
| Angara-A5 | 3.5 | 8 | 0.41 | 25 |
| Falcon 9 Block 5 | 3.2 | 8 | 0.60 | 35 |
| Falcon Heavy | 4.5 | 8 | 0.60 | 16 |
| Atlas V 551 | 24.0 | 24 | 0.60 | 25 |
| Vulcan Centaur VC4 | 4.0 | 8 | 0.60 | 40 |
| Ariane 64 | 18.0 | 18 | 0.80 | 35 |
| Vega-C | 15.0 | 15 | 0.50 | 35 |
| Long March 2D | 3.5 | 8 | 0.60 | 35 |
| Long March 3B/E | 8.0 | 8 | 0.60 | 25 |
| H-IIA 202 | 4.0 | 8 | 0.30 | 36 |
| Long March 5 | 3.0 | 8 | 0.60 | 35 |
| H3-22 | 8.0 | 8 | 0.60 | 35 |
| PSLV-XL | 24.0 | 24 | 0.60 | 35 |
| Electron | 12.0 | 28 | 0.60 | 35 |
| Starship (Super Heavy) | 4.0 | 8 | 0.60 | 35 |
| Sputnik (R-7 8K71PS) | 8.0 | 12 | 0.50 | 35 |
| Vostok-K (8K72K) | 8.0 | 12 | 0.60 | 35 |
| Saturn V | 2.0 | 8 | 0.40 | 35 |

The six-DOF flies the same numbers, but for Angara-A5 with and without its Briz-M (7°) and for Soyuz-2.1a with an edited programme (6° over 12 s at 0.50 °/s, from 50 m). Soyuz-2.1b with
an edited programme flies the table's 1.5° in both models. The two historical R-7s pitch over at 50 m, the others at
200 m.

A kick wider than 8° takes a second a degree, but for two. Proton-M's was 18°, and is 14° since its first stage has its published thrust (VALIDATION.md, F21). Electron's was 28°, and is 12° in the same 28 s since its first stage flies the throttle and the path of its webcasts (VALIDATION.md, §3). The kicks were chosen with the ascent plan (§5.1), over kicks of
1.5 to 32° and pitch rates of 0.3 to 1 °/s, and two things were asked of each:

- **The gravity turn arrives in thin air near the pitch the plan has there**, so that the closed loop has little to turn the nose
  by. The law before the plan was given kicks of 1.5 to 6° at 0.30 or 0.45 °/s, and those left most of the fleet climbing
  too steeply: the nose came down by 30 to 80° at up to 3 °/s as soon as the closed loop could push it. With these it comes down at 1 °/s at
  most; on H3, Long March 2D, Long March 5 and Proton-M the turn runs on into the plan by itself, and most of the others have 10 to 35° to come.
- **It loses no flight that the law before the plan flew.** Tried on each vehicle: 40 flights with the engines, the masses, the
  air and the wind of a Monte Carlo run (§2l) at 10 and at 50 % of its rated payload, and a first-stage engine out at T+3, 10, 30, 60 and 90 s
  with 25, 50 and 90 %. The widest kicks failed that: they dive into the dense air, where one engine less puts them into the sea. The
  share of the turn that a stack short of an engine flies (above) brought most of them back, and with it Falcon 9 and Long March 3B/E reach
  orbit in all fifteen engine-out cases. H3 with one of its two engines out at T+90 s and half its payload
  was lost with these kicks until the closed loop could hold the nose higher on the engine left (§5.1): with that H3 reaches orbit after a
  failure at T+60 or T+90 s, with 25, 50 and 90 % of its payload, in the point mass, and not after one at T+3, 10 or 30 s. As a rigid
  body it is still lost after one at T+60 to T+120 s: it turns over or sinks with one engine off its axis.

H-IIA stays at the 4° and 0.30 °/s it had, and its nose has 52° to come: a wider kick takes it within 1 kPa of its break-up (46 kPa), and with 20° a third of the
dispersed flights were lost. As a rigid body a stack may not pass 15° of angle of attack above 500 Pa: a kick that leaves the closed
loop asking for more than that sinks away from its plan, which is what bounds Vulcan's.

Angara-A5's pair is the one that was not chosen this way. With the published masses of its stages (VALIDATION.md, F17) the same two questions
gave 3.5° at 0.45 °/s, which on the launch its drop zones are published with drops the third stage 2,000 km past them.
Where the stages may fall says how fast a real launcher turns, so it decides here. It hangs on the payload: the zones are the same for every
launch, and the lighter the payload, the further the third stage flies on. So this launcher's rate goes by what it carries
(`VehicleSpec.turnRateByPayload`): 0.18 °/s with nothing on top, 0.41 °/s from 2,750 kg, and a straight line between, to a hundredth. That line is within
0.01 °/s of the fastest turn that drops the URM-2 inside its zone, end-on or tumbling, with the 1,112 kg of propellant left in it that the published launch keeps (the app burns them, and
its own URM-2 flies further); 0.33 °/s with the 1,830 kg that launch has beside the Briz-M, which is also what flies
where no payload is given. Above 2,750 kg the zone would let it turn faster, and 0.41 °/s is held: with 5.2 t on the way to a high transfer orbit none
of 100 point-mass flights with dispersed engines, masses and air density is lost on it, at 0.42 one falls back into the air and at 0.43 two break up there (of 300 flights one is lost at 0.41 and three at 0.42). It leaves the nose 34° to come down at
0.33 °/s and 20 to 24° above 2.5 t, at 1 °/s from T+105 to 118 s, and up to 50° with nothing on top. Of 40 such flights to 200 km none is lost at 10 % of the rated payload, and none at 20 %; at 25 %, close to the most it takes to orbit, three fall back,
seven end their insertion on a circle of 80 to 98 km, and sixteen still coast after 9,000 s. With a first-stage engine out it is lost every time, as before: each module has one engine. In six-DOF the kick is 7°,
by the same zones: the rigid stack turns over later than the point mass.
Without the Briz-M the URM-2 reaches orbit and has no zone to fall in, so Angara-A5 alone flies the 0.41 °/s at every payload, on the same kicks: none of 100 dispersed flights is lost with 10, 22 or 23 t (VALIDATION.md, F20).

Vega-C's 15° was looked at again on 2026-12-25, with the masses and the coasts of its manual (VALIDATION.md §10). At 0.5 °/s every kick from 8 to 28° takes 0.3 to 3 t to orbit,
and those from 12° lose none of the dispersed flights. The nose has 22° to come after 8°, 14° after 15° and 5° after 22°; from 28° the turn runs past the plan, and the nose swings back by up to 5.6°. The 15° stays.

**A stack changed in the vehicle builder** flies its origin's program with a smaller kick and a rate of 0.25 °/s at most (`gentler`,
`src/design/remix.ts`). The kick is the origin's times the share the new stack has of its climb off the pad (thrust over weight, less one,
with its origin's rated payload), at least half of it and at most 7°; a remix of a remix goes back to the catalogue vehicle behind both, so that
the same stack flies the same however it was made. The origin's own is chosen for its thrust and its mass: 28°, Electron's until 2026-12-30, ended in the ground
with a third more propellant, and so does 3.5° on a Long March 2D with its first stage 1.3 times as heavy. With the first stage stretched by 0.8 to 1.3, the second by 1.2, and strap-ons taken off, added or
stretched, at 25 and 50 % of the payload, no stack is lost that flew before the plan. A design whose guidance is its own and not its origin's keeps it; only its
kick goes with the climb, down to a half and up to twice, so that undoing a change brings it back. Angara-A5's turn by payload was
measured on the stack as it is, so a stack changed from it has one rate, and its published figures have moved what such a stack takes: at 25 % of the payload none reaches 500 km but the one with strap-ons 1.15 times as long.
At 20 % so do the ones with a longer core, at 15 % all but the one with its URM-2 1.2 times as long, and at 10 % that one too. The core without
strap-ons does not lift off.

**A booster that comes back bounds the kick too.** A wide kick lets the first stage go lower and further downrange than it
can fly back from. With 4.5° a Falcon 9 first stage came down 0.7 to 11 km short of LZ-1; with 9° Falcon Heavy's side
boosters came down 4 km short; with 6° Super Heavy ran dry in six-DOF. The three fly the widest kicks that bring their
boosters home in both flight models over the payloads tried (Falcon 9 1.3 to 13 t back to the pad and 5.5 to 15.6 t to the
drone ship, Falcon Heavy 4 to 30 t, Starship 15.6 t). Falcon Heavy's pitch limit is 16° for its core: the higher a light payload's core parts, the further out its drone ship
stands. With Arabsat-6A's payload that is 1,193 km in the point mass and 1,267 km in six-DOF, against the 967 km of the
real flight and the 930 km of the law before the plan; with 18° it is 1,235 km in the point mass. The limit has a price there: with the side
boosters back on land and the core on its ship, 26 t reach 500 km on 16° and 30 t on 17°, which puts the ship past 1,200 km. Until December 2026 Falcon 9 had a pair of
its own in six-DOF, 3.5° at 0.30 °/s, fitted to webcasts with the law before the plan (VALIDATION.md F5); with it the
returning flights swung the nose 8 to 17° in the coast after the stages part, where the table's pair swings it 3.3° at most.

The pattern is physical rather than arbitrary: launchers that leave the pad with a high
thrust-to-weight or on solids (Atlas V, Ariane 64, Vega-C, PSLV-XL) turn over
early and want a wide kick; the ones that climb slowly (Falcon 9, Starship, Long March 5, Saturn V) need a
narrow one or they never build the altitude. The two Soyuz-2 fly the R-7's stored pitch
programme instead (VALIDATION.md §3): a crew's and a Progress's 2.1a to its core's separation, every other flight to its strap-ons', from where the ascent plan
flies its core (VALIDATION.md §10); the kicks in the table are what an operator who edits the
pitch-over flies. Angara-A5 / Briz-M turns by its payload, for the zones its stages fall in. Electron leaves the pad on three quarters of its thrust, as its webcasts show it, and its
12°, taken over 28 s, are the kick that passes 58 to 62 km at T+140 s with 50 to 300 kg, where most of its flights pass 57 to 61 (28° at full thrust until 2026-12-30).
The library baseline itself was lowered from 6° / 0.7 °/s to 2.5° / 0.4 °/s: the old default
flew several vehicles into the ground.

`tests/fleet-defaults.test.ts` is the acceptance test for these defaults.

The **auto-tuner** remains available as an optional refinement: it flies the ascent headlessly
over a grid of eight kick angles and four pitch-program rates and keeps the combination with the
largest remaining Δv that respects max-Q. No mission requires it. A candidate whose parking
orbit lands far from the plan is screened out, and the best survivors are then flown to the
end; when the screen rejects *every* candidate for that reason, the best of them are flown to the end anyway and the
mission decides. These flights follow the stack alone (`Simulation`'s `stackOnly`): the stages, strap-ons and
fairing halves it lets go of are not flown on, since nothing of theirs acts on it, and its flight is the same
number for number (`tests/stack-only.test.ts`).

### 5.3 An ascent designed for its mission

For Falcon 9, Ariane 64, Vega-C, H-IIA 202, H3, PSLV-XL and Electron (`DESIGNED_VEHICLES`,
`src/config/designed-ascent.ts`) a flight nobody has flown gets its own ascent, found by flying it (`src/physics/ascent-design.ts`; the reasons and the figures are in
[S20-LV](development/plan/S20-LV.md)). On a computer or a tablet Launch searches first, on a phone
a button does. The search can design Falcon Heavy too, but Launch does not ask it to: no published
flight checks it. A search flies up to 40 ascents headlessly in the point mass (on Electron up to 40 for the last remainder it tries, below, and only the published path for those before it):

- **The published path** comes first. Ariane 64, Vega-C, H-IIA 202, H3 and PSLV-XL leave the
  atmosphere at one height at one time, whatever they carry (`BOOST_PATH`,
  `src/data/insertion-practice.ts`), and Electron at one time and a height set by what its second stage would have to spare. The pitch-over is the one that takes this payload through that
  point, within 100 m. The search below runs where that does not end on the target, and on the
  vehicles without such a path. What Electron has to spare (`ascentSpare`) is the ideal speed its first two stages have left on an ellipse from 200 km up to the target's height, as the plan counts it.
  With 520 to 1050 m/s of it the rocket passes 61 km at T+140 s, with 1140 and more 55.5 km, and to near-polar orbits 62 and 58.3 km, as its flights do; with less than 520, where none was read, the path comes down
  to 57 km at the limit, for the propellant it saves the kick stage. Falcon 9 has two paths, a steeper one when the booster flies back to the
  launch site; its design also carries the throttle read from its webcasts, with a bucket that comes later
  the heavier the payload is (`BOOST_THROTTLE`), holds 3.8 g at most (`BOOST_MAX_ACCEL`), leaves 7.6 % of the
  load for a landing on a drone ship (`RECOVERY_LEFT`; 15 % for one on land) and
  holds the nose 4° above the airflow once the dynamic pressure is below 12 kPa (`NOSE_UP`),
  back on the airflow at the cut-off, because no engine steers from there to the next ignition.
  Electron's is held 2.5° up, and 2° of it through the cut-off (`atStaging`): its second stage wants the nose higher still, one brought back to the airflow first falls and rises again, and one left 4° up the air
  lifts further in those seconds, by up to 13° with a light payload.
  This design and Electron's store the turn of their nominal flight, the pitch against the speed over the ground every 80 m/s
  (`STORED_TURN`, `AscentDesign.turnPitch`), and the first stage flies that: a free gravity turn makes every early departure larger,
  and in dispersed air Falcon 9 staged low and turned over, and Electron broke up or ran dry ([S20-LV](development/plan/S20-LV.md) §19). The pitch-over before it ends
  at the turn's first speed at the latest: into a head wind the velocity over the ground may not turn by its angle for a minute and more. Another pitch-over, set by hand, by the tuner or through WebMCP, drops the stored turn.
  Such an ascent (`STORED_TURN`) is searched in still air, whatever wind the mission has: it is a programme. It is then flown in that wind, and searched in it only where it misses the orbit.
  In the point mass the stored turn is also flown to the mission's end, and not kept where the mission misses its target on it.
  With more than 7 t Falcon 9’s second stage throttles down from T+445 to T+489 s of its climb, to 91 % with 10.2 t or more, and again from T+501 to T+513 s, to 87 %, as its webcasts show (`UPPER_THROTTLE`).
  Three kinds of payload fly in their own way (`PAYLOAD_PRACTICE`, `ONE_BURN_NOT_WITH`; [S20-LV](development/plan/S20-LV.md) §23). With a navigation satellite the bucket lasts to T+62 s, the path passes 35.8 km
  at T+117 s and 8.7 % of the load is left for the ship. With Crew Dragon the bucket lasts to T+68 s, the first stage holds 3.2 g, the second gives 97.0 % of its thrust, 12 % of the load is left for a landing on land, and on the
  way to a circle above 260 km the first burn ends at 200 km. Crew Dragon is the one crewed spacecraft an ascent is designed for. A rideshare dispenser always takes two burns.
  The first stage's throttle is a share of the whole stage's thrust: with an engine out the others make it up, as far as full thrust.
- **What the first stage leaves.** Electron's design carries the throttle read from its own webcasts: from 90 % of the nine engines' rated thrust on the pad down to 61 to 64 %. Of its three programmes the one that
  holds the thrust longest is for missions with little to spare, the one that comes down soonest for those with the most (`BOOST_THROTTLE`, `ascentSpare`). It cuts the first stage off with 4.5 % of its load left, as the speed it gains on them asks (`CORE_LEFT`). Where the mission does not end on its
  target so, has less than 100 m/s to spare after the burns it owes (three standard deviations of what drawn flights have), or needs the kick stage's engine to end the
  climb, the search is made again with 4, 3, 2, 1 and 0 %, and the one with the most to spare is kept where none has that much. The kick stage ended the climb on none of the
  flights read. Where its small engine cannot pay the burns from the plan's own insertion, the second stage goes to 300 km first, or to 350 or 400 where that is not enough, on
  an ellipse that touches the target's height, its first stage on a path through 64, 68 or 70.5 km at T+140 s, so that no engine has to lift the nose for it, and into the whole of one that reaches above 2000 km.
  The kick stage's burn at the apoapsis is planned while the spent stage below is still on, and is timed for the stage that flies it
  (`burnTimeFor`), so that half of it lies before the apoapsis; six-DOF plans it again once that stage is off.
- **The fairing** goes by the heating limit, but on Falcon 9 with Starlink satellites 21 s after the second stage lights,
  as SpaceX prints it for its own flights (`FAIRING_FOR_PAYLOAD`, `src/data/vehicles.ts`), whichever guidance flies.

- **Pitch-over**: 1.5 to 24° at no more than 1 °/s (2 °/s on PSLV-XL), then narrowed twice around the best; 32 and 42°
  only where none of those can be kept (a small rocket near its rated payload), and never over 45°.
- **Gravity turn** along the airflow; the ascent plan (§5.1) blended in as the dynamic pressure falls from 12 to 4 kPa,
  as on the vehicle's own guidance; and the explicit guidance (PEG, §2j), with a 4 s cycle, once a later stage is lit
  or the first is out of the atmosphere (under 100 Pa, above 70 km). Falcon 9
  alone flies its gravity turn, and the nose-up above, all the way to 500 Pa: its angle is fitted to its flights. The
  launch azimuth is the one the operator publishes, where there is one (`src/data/launch-azimuths.ts`).
- **A turn aside.** On such an azimuth the nose has up to 100° of heading to come round while it still points well above the
  horizon, and the shortest way between two such directions climbs above both: it lifted the nose of H-IIA and H3 by up to 20°
  halfway. A flight with a published azimuth therefore turns its elevation and its heading side by side (`turnLimited`,
  `src/physics/vec3.ts`), at the same 1 °/s and within the same q·α.
- **A plane nearer the equator than the pad.** An ascent from Mahia, 39.07° from the equator as seen from the Earth's centre, cannot end in a plane of 36° without turning on the way. Flights 36 and 37 turned: they left
  their second stages at 35.5° and their satellites at 32.7°. Electron's design turns by up to those 3.6° and leaves its kick stage the rest (`TURNS_IN`, `AscentDesign.planeDeg`). The turn takes 34.5 m/s times the square of its degrees from what the ascent has to spare, 447 m/s for the whole of it, and its programme and its path go by what is left. It leaves the pad on a heading 6.7° to
  the equator's side of east for each of them, and holds that heading through the gravity turn in both models: after a pitch-over of 2.7° a wind of 16 m/s would say more about it than the flight does. From the closed loop on
  it steers into that one plane. PEG takes the place and the speed across it away together by the end of the burn; the standard law, which flies where the stages fall short, leaves the last 0.15° and takes the speed alone (`planeAhead`).
- **How steep the plan may be.** On those flights, and on one that burns straight to its orbit, the closed loop holds the
  nose at up to 60° where the vehicle's own limit is 35 or 36°. That limit had pressed the nose down just before PEG,
  which may climb steeper, raised it: H-IIA with 5 t straight to 420 km waited at 35.5° for 25 s and then rose to 46°, and
  now holds 47° through its strap-ons' separation, with the same mass delivered. A flight with a coast between its burns (PSLV-XL) keeps the
  vehicle's limit: the plan does not know the coast and would climb steeper to do without it.
- **Insertion** at the target's own perigee, or at the low orbit of an operator that burns twice
  (`TWO_BURN_INSERTION`, `src/data/insertion-practice.ts`). A direct insertion whose perigee or apogee
  ends more than 60 km off is dropped. The low orbit is the plan's 200 km (§6), or the height the operator's flights show (`LOW_INSERTION`): 190 km on Electron
  (for every target above 200 km, an ellipse too, whose perigee its kick stage raises; a circle to whose plane the kick stage must turn by more than 5° is tried
  straight first, as F36 and F37 flew, on their first-stage path through 71 km), 160 on Falcon 9, 276 or 231 on Vega-C. On the way to some circles Electron's flights end that burn higher, and so does the design where the payload can pay
  for it with 100 m/s to spare (`higher`): at 285 km, on a first-stage path through 67 km, to 700 km and more, and at 250 km, through 61, to 510 km and more in a plane of 39.5 to 42.5°.
  They show no such height on the way anywhere else, and Rocket Lab does not say why there.
  An ellipse from 200 km or lower Electron's second stage enters straight. Where the field then moves the apogee out of the band, as it does by 13 to 17 km over the poles, the burn is flown
  again for an apogee as far to the other side (`AscentDesign.apogeeAim`). Straight to a circle the engine stops when the middle of the next
  revolution's lowest and highest points, on which the mission is judged, is at the target: a perfect 250 km
  circle on the conic of the instant is 238 × 250 km in the field where H-IIA ends its burn. PSLV-XL's fourth
  stage tries coasts of 3, 60 and 110 s.
- **One long burn** on Falcon 9 to a low polar circle, as it flies a light payload (`ONE_BURN_FIRST`): the
  last stage at full thrust to T+350 s and at 64 % after it, as two webcasts show (`throttleFrom`; [S20-LV](development/plan/S20-LV.md) §24). The
  plan and PEG count both stretches. Where that leaves under 2.7 % of the stage's propellant, or misses, two burns are tried as well and win when they reach the target.
- **A transfer orbit** on Falcon 9, Falcon Heavy, H-IIA 202 and H3 passes through a near-circular
  parking orbit first (`TRANSFER_PARKING`), cut off at the height their operators show
  (`parkingCutoff`: 160 km on the Falcons, 30 km above the target's perigee on H-IIA, 79 on H3).
  On the way to the Moon's distance no burn at the apogee mends the perigee that this leaves. Where the mission
  then misses, its parking orbit is a circle at the target's perigee.
  PSLV-XL enters a high ellipse in one burn that ends 5 to 25° past its perigee.
- **Launch time**: a flight that leaves on a published azimuth turns into its plane late and comes
  out up to 4° east of it. The design carries that angle (`nodeShiftDeg`), and its launch windows
  open as much earlier.
- **Load**: a flight may pass the vehicle's max-q placard by 2 %. Most placards are estimates, so
  where even the gentlest ascent passes one, that ascent's load is the limit instead.
- **Choice**: the most mass left once the burns still owed to the target are paid. The best four are
  flown to the mission's end, and the first that ends on its target is kept; if none does with a 4 s
  cycle they are flown again with 1 s.
- **Six-DOF**: a rigid vehicle lags its command, so the same pitch-over takes it along another path
  (Falcon 9 stages 7 km higher). It gets the pitch-over, 0.65 to 1.5 of the one found, that puts it at
  the same height where the gravity turn ends; where the two are within 2 % the figure stays. That
  ascent is flown to its insertion; if it fails, 1, 1.25 and 0.8 of the figure are tried, and then the
  other way in.

The result is stored in the mission as ordinary guidance figures with `guidance.design` beside them,
so a saved mission flies again without a search. Crewed flights, flights to a station, suborbital
flights, custom vehicles, vehicles with a stored programme and missions with guidance set by hand are
not designed. Where nothing is found the vehicle's own guidance flies and the setup says so.

**The nose around a staging.** On the seven designed vehicles' flights of the fleet matrix it falls and rises again by 5° at
most, but for PSLV-XL's (below), in six-DOF too (Vega-C 4.6° there, 4.5° in the point mass; 9 and 6° with the lighter stages it had until 2026-12-25, 13 and 10° without its coasts). Vega-C is held to the published height
at its first stage's separation, 63 km at T+145 s, and then has to climb to 276 km. Three things had lifted its nose beyond that:

- *The coasts.* The app lit each solid as soon as the last was out, and had 90 s less for the climb than the real one. Avio's manual has the
  Zefiro 40 stay on for 25 s after its burn and the Zefiro 9 light 8 s later, and the Zefiro 9 stay on for 38 s after its own (`vehicles.ts`); so does the
  app now. The plan (§5.1) and PEG count a coast as they did, from the delays of the stages ahead.
- *The load relief between two stages*, in six-DOF (§2). With no engine to trim with its limit was nothing, and it left the command on the airflow: the
  Zefiro 40 turned the nose from 35° down to 26° and brought it back at 1°/s.
- *The masses.* The stages carried the empty motors, without interstages, actuators and electronics, and the fairing 360 kg too little. The Zefiro 9 had the orbit after 93 to 114 s of the 120 it burns, and the stack
  met the published height only by way of a kick of 19 to 26° and a climb back from it. With the stages of the manual it takes 11 to 16°, and the Zefiro 9 burns for 104 to 119 s.

The heavier stages brought a fault of the plan to light. The Zefiro 9 now ends many flights a few metres a second short of the orbit or past it, the plan was lost between it and the AVUM+, and the nose swung by up to 35° (§5.1, mended).
What is left is PEG's: with 1.375 to 1.425 t to 600, 650 or 700 km Sun-synchronous it finds its first solution in the last minute of the AVUM+'s burn, and on five such flights the nose rises by 8 to 19° and sinks again before the cut-off (VALIDATION.md §10).
On PSLV-XL PEG is steering as the third stage burns out, and the nose swings there by 0 to 6.3°, with the payload and with where its 4 s cycle falls.

On Electron the nose goes back to the airflow before the first cut-off, and the second stage then lifts it as far as its own climb asks. With 150 kg to a Sun-synchronous orbit that was 10.6° on the flights' throttle while every payload
passed 60 km at T+140 s and the second stage's burn ended at 200 km. The heavy flights read pass 62 km and end at 190, and on that path it is 6.2° there (5.0° in six-DOF).
With the paths and burn ends of 31 December it is 6.9° at the most on the 50 flights read (F31, in six-DOF), and up to 13.1° with the last 2 to 6 kg that still reach a low orbit, where only a wider pitch-over arrives. At the kick stage's own separation it passes 7° too with some payloads of 188 to 208 kg to 800 to 1100 km, where that stage ends the climb in under a minute (9.4° at the most in six-DOF, 16.3° in the point mass; VALIDATION.md §3).

**How near it comes.** On 32 published ascents opened only after the method was frozen, the height was
off by 12.9 % on average and the speed by 8.4 %; the app before was off by 31.6 and 12.0 %. The bound
set beforehand was 10 % for each, so the height **fails** it over all four vehicles. The ten Falcon 9
flights are the cause (22.8 %, 20.4 % on its own guidance). A
third set, 23 Falcon 9 flights of 2025 and 2026, gave 14.6 and 6.1 % (20.5 and 9.2 % on its own
guidance), over the bound again. Mended from it (9.1 and 5.9 % on the same flights), the search met a
fourth set, 21 Starlink flights, at 8.8 and 4.1 % (16.9 and 11.6 % on its own guidance), inside every
bound; that speaks for heavy payloads to low circles only (S20-LV §13 and §14). A fifth set, 21 more Starlink flights, met the
design as it was frozen on 28 December at 2.0 and 2.0 %, with the broadcast's speed read 3 s late and its height 5.4 s late (7.2 and 3.0 % on its clock as it stands; S20-LV §18). On the FAA's propellant (30 December) three more sets, 73 Starlink flights in all, were off by 1.9 % in height
and 1.1 to 1.7 % in speed, with each webcast read on the clock of its date (the broadcast's height changed its delay twice in 2025). The speed is nearer than before by 0.5 points on each and the height is not;
each of the three missed at least one of its terms, the last by half a second in the second stage's cut-off (S20-LV §20 to §22). The
22 flights of H-IIA, H3 and PSLV-XL were off by 8.5 and 4.5 % (36.7 and 10.9 % before), a split made
after the results were seen. Vega-C and Ariane 64 were nearer than before on the flights that shaped
the method. Electron has been designed since 24 December 2026, because its own guidance fell short of orbit near its rated load
until the ascent plan (§5.1), and was compared with no flight before the 28th. Then its webcasts showed it 32 to 44 % off in height and 70 to
83 % in speed. On the thrust, the masses and the path read from 30 of them it met 19 more, kept closed until it was frozen, at 6.7 and 4.5 % (35.1 and 71.2 % before). One of
their 38 cut-offs missed its bound of 10 % ([VALIDATION.md](VALIDATION.md) §3). The profiles stay class C ([S20-LV](development/plan/S20-LV.md) §11 and §25).

## 6. Mission sequencing

- **Insertion orbit**: circular at the target perigee if it is at or below 300 km, otherwise a
  200 km parking orbit. On two kinds of flight Falcon 9 goes lower, as its real ones do (`OWN_LOW_INSERTION`, `src/data/insertion-heights.ts`,
  with the sources in `src/data/insertion-practice.ts`): 12 t or more to a circle of 260 to 300 km is cut off
  at 135 km and raised half a revolution later, which is how Starlink is flown, and an orbit
  with its perigee above 300 km and its apogee above 2000 km is reached through 160 km (140 and 165 km until 2026-12-28, and in the measurements below: the webcasts show
  the height above the ground, the app counts from the equatorial radius). The 12 t are the last whole tonne that the straight climb takes to every one of
  these circles that Falcon 9's own pads reach on a heading inside their corridor: with the booster kept for a drone ship, 12.2 t to 300 km at 112.4°, the end of Vandenberg's corridor, run the second stage dry, and so do 13.03 t to 285 × 293 km at
  97.6° ([VALIDATION.md](VALIDATION.md) §10). A remix with other stages keeps the plan's heights: the 12 t were measured on Falcon 9's own, and with a second stage 0.7 as long 19 t to 285 km
  go straight in and do not arrive through 140 km. The plan's heights stay with a crew, with a lighter payload (which stages higher and has
  to come down: in six-DOF 5 t to 43° swing the nose by 7.0° through 140 km and by 0.3° straight in), and with a first stage that flies back
  to its pad: from that steeper path the lower orbit points the nose further below the airflow, and a light second stage that coasts before it lights
  swung by 31° in six-DOF (3 t to 140 km) where it swings 3.6° straight in. A circle above 300 km keeps the 200 km parking orbit, although the
  flights of 2025 and 2026 cut off at 154 to 170 km on the way to one. With 165 km for all of them the 23 flights of the third set come a little nearer (15.8 % in height and 5.8 %
  in speed, from 16.8 and 6.0 %), but a Falcon 9 with an engine out then lifts the 23 t of lesson 3.1, which have to be too much for it, and the placement test's Falcon 9
  moves ([S20-LV](development/plan/S20-LV.md) §16). The searched ascents do go through 160 km. The ascent aims straight at a transfer ellipse whose apogee is the
  target (capped at 2000 km) **only when the stages that have to deliver its perigee speed can
  actually do so** — ideal Δv against perigee speed + `ASCENT_LOSS_ALLOWANCE` − the Earth-rotation
  credit + `ASCENT_MARGIN_REQUIRED`. Both constants live in `src/physics/mission.ts` and their
  values are not re-typed here, because the last time they were the allowance moved and the
  prose did not. That allowance was chosen at the low end of what the fleet spent in September 2026:
  measured across the sixteen 50 %-payload LEO rows that reach orbit, ascent losses ran
  1 684–2 633 m/s, median 1 970 (gravity 889–1 454, steering 658–1 363, drag 9–114). It was
  1 450 m/s until this wave — below the measured spread entirely — and was kept there because
  raising it was believed to cost accepted cases; re-measured after the guidance fixes below,
  1 450, 1 750 and 1 850 all give the same 149 of the 201 fleet rows the matrix held at the
  time (it became 195 when release review 2 corrected the `iss` gate, and is 222 today with
  three more vehicles, §6b), so the honest number
  is free. The ascent plan (§5.1) has brought the fleet's losses under it since, to a median of 1 590 m/s (§4). For a stack that carries a low-thrust kick stage (Fregat,
  Briz-M, Curie) the test is applied to the stages below it, which is the case the ellipse was
  introduced for. Aiming a stack at an ellipse it cannot reach is strictly worse than aiming
  it at the circular parking orbit it can: the ascent burns to depletion short of both and
  ends suborbital, where the parking orbit would have been reached and the following burns —
  or the spacecraft's own engine — would have raised it. Soyuz-2.1a with a crew ship to the
  ISS is exactly that case, and is covered by a test of its own.
- **Crewed launches** are flown into a low *circular* parking orbit rather than a transfer
  ellipse, because the crew's abort options depend on the orbit being one they can stay in.
  Soyuz MS inserts at 200 × 242 km above the surface (§9.2) and raises itself to the station over the following orbits.
  (Without this rule the corrected Δv accounting above, which lifts every booster-equipped
  launcher by 5–19 %, flips the R-7 onto a 200 × 417 km ellipse: more efficient on paper, and
  not a crewed profile.)
- **Single-shot stacks.** Before it chooses the insertion orbit the planner asks whether
  anything can light an engine *after* ascent cut-off (`canBurnAfterAscent`: the last stage
  restarts, a kick stage sits above it, or the payload has propulsion). When the answer is no —
  Soyuz-2.1a and Long March 2D with an inert payload — the orbit the stack is in at cut-off is
  final, so the ascent is aimed at the mission's own orbit, perigee *and* apogee, exactly as a
  real single-burn direct insertion is. `checkAscent` then has two stopping conditions of its
  own (`singleShotCutoff`), because everything else there assumes a later burn exists and is
  gated on `canReigniteAfterCutoff`: cut off when the orbit **already is** the mission's, or
  when the apsis residual has stopped improving and further thrust can only make it worse.
  Soyuz-2.1a with an inert payload aimed at 200 km circular cuts off at 198–200 × 202–203 km
  with propellant still in the Blok I; it used to burn on to 197 × 695 km.

  The first of those two conditions is asked at a **quarter** of the acceptance band, not at the
  whole of it. Asked at the whole band it shut the engine down the instant the still-climbing
  perigee crossed the low edge, which put the flagship case at 190.4 × 200.1 km — inside a 10 km
  band by 395 m, and quoted in four places as "198 × 201". The margin is now asserted in the
  test, not discovered later.

  The band this works in is a property of the trajectory, not of the planner: a continuous burn
  can only cut off circular at an altitude it *arrives* at with its horizontal speed still short
  of orbital, and past that point every further second of thrust raises the apoapsis instead of
  the vehicle. Measured, aiming each stack straight at a circular target:

  | target | Soyuz-2.1a + 1.755 t | + 3.51 t | + 6.318 t | Long March 2D + 325 kg |
  | --- | --- | --- | --- | --- |
  | 200 km | 198.3 × 201.9 ✓ | 200.0 × 202.8 ✓ | 199.2 × 202.1 ✓ | 195.6 × 224.3 |
  | 250 km | 249.2 × 252.7 ✓ | 248.4 × 252.2 ✓ | 250.0 × 253.0 ✓ | 202.0 × 265.4 |
  | 300 km | 298.6 × 302.8 ✓ | 299.9 × 303.3 ✓ | 298.9 × 302.6 ✓ | 201.4 × 313.5 |

  A check mark means that the physical apsides meet the target. Re-measured 2026-12-24 on the
  ascent plan (§5.1). Before it the 300 km cells ended at 146–148 × 891–918 km on Soyuz-2.1a
  and at 141 × 2 532 km on Long March 2D, which closed nowhere; it now does at 200 km with 650 kg and with 1.17 t. Soyuz-2.1a's
  were measured again 2026-12-25, when its core left a crew's stored programme for the plan (VALIDATION.md §3): with it the heaviest
  payload ended at 238.5 × 270.4 km for 250 km, and all three at 240–260 × 320 km for 300 km. The planning ceiling sets where the planner can try
  direct insertion. It does not guarantee success.

  The W-L [before and after table](development/reports/W-L-rerecord.md) records all
  eighteen cells as they were then, including the other two Long March 2D payloads. The test
  `the grid behind DIRECT_INSERTION_CEILING` in `tests/fleet-defaults.test.ts`
  checks each verdict and both apsides to ±3 km. The dates and reasons for earlier
  changes are recorded with the fixture.

  So `DIRECT_INSERTION_CEILING` stays at 300 km. Above it the launcher is aimed at the transfer
  orbit it can fly accurately (200 km × target), reaches it with propellant to spare and ends
  *off target* with the perigee low — which is what such a stack really does, and why the real
  vehicles fly a Fregat, a Briz-M or a second-stage vernier phase this model does not have.
- If a strong stage burns out with the apoapsis already at the insertion altitude and only a
  small shortfall, the vehicle coasts to apoapsis and circularises there.
- **Cut-off tests.** The ascent ends when the periapsis reaches the **cut-off gate** and the
  apoapsis the insertion apoapsis. The gate depends on the shape of the insertion plan:
  - a **transfer ellipse** (apoapsis above the insertion altitude) is cut off at a periapsis of
    min(insertion altitude, 140 km). What has to be right there is the apoapsis: the burn at
    apogee sets the perigee anyway, and waiting for the perigee to climb the whole way lets the
    apoapsis run 15–20 km past the target, outside the accuracy the mission is judged on. A
    perigee high enough to coast a revolution without decaying is enough;
  - a **circular** insertion orbit is cut off at its own altitude. It has no later burn of its
    own to raise the perigee with, so applying the 140 km floor there produces a "200 × 138 km
    parking orbit" — for a crewed R-7 that is not a parking orbit, it is a decaying ellipse.
    The real profile is 200 × 242 km above the surface, and the crewed flight is aimed at it (§9.2).
  - a **stall clause** lets a circular plan fall back to the 140 km floor when continuing
    cannot help: thrust at the periapsis raises the apoapsis, not the periapsis, so a stage
    that is sinking at its own periapsis with the apoapsis far above it, or whose apoapsis has
    already run past what the plan asked for, is cut off there instead of burning the orbit
    more eccentric. It only applies when a later burn can raise the perigee at apogee — where
    it is cheapest anyway — and `finishAscent` then re-plans from the orbit achieved.
- A periapsis-only test never fires on a lofted trajectory — the apoapsis runs away while the
  periapsis is still deep inside the Earth and the stage burns to depletion — so an
  **apoapsis guard** cuts the stage off when the osculating apoapsis overshoots the insertion
  apoapsis by more than max(25 km, 5 %) while the periapsis is still below the 140 km floor,
  and hands the flight to the coast-to-apoapsis + circularise machinery. The guard only fires
  when the vehicle can light an engine again afterwards (a restartable stage, or a later stage
  with propellant) and when the running stage still has more than 20 s of burn time: cutting
  off a Blok I, or a stage two seconds from depletion, would throw the mission away rather
  than save it. Nor does it fire when the circularisation at the apoapsis would be deeper
  than the 400 m/s (700 m/s for a stage that cannot hold altitude) `onCoreBurnout` allows
  before it trades a burn for a coast: a Centaur V under 19 t climbs past the apoapsis target
  on purpose, and cut off there it was handed a 3.4 km/s circularisation it could not fly.
- **Step size near cut-off.** A metre per second moves a nearly circular apoapsis by
  kilometres, so the integrator drops to 0.02 s steps for the last seconds of the ascent. "The
  last seconds" is measured as the *speed still to be gained* (within 250 m/s of the insertion
  speed — six to twelve seconds at the 20–40 m/s² of a nearly empty upper stage), not as a band
  on the osculating apoapsis: on a lofted ascent the apoapsis crosses the target minutes early,
  and an apoapsis band put 17 000 of the default mission's 19 000 steps on the fine step for no
  accuracy at all. The same flight now takes 4 400 steps, 427 of them fine, and inserts into
  the same orbit to the kilometre. A kick stage under 2 m/s² keeps the 0.25 s step: 250 m/s take it
  minutes, and it gains less in that step than those stages do in a fine one.
- **Acceptance.** `evt.targetOrbit` is now emitted only when the orbit achieved *is* the target
  (`orbitResiduals`), and `evt.offTargetOrbit` with the residuals otherwise. It used to be
  emitted unconditionally from four call sites, so the de-facto criterion was whatever the burn
  planner happened to think worth correcting — a one-sided, uncapped band that reported a 95 km
  high GTO perigee and a quarter of a degree of plane error on a geostationary mission as
  "target orbit achieved". The bands are max(10 km, 2 %) on each apsis, 0.3° on inclination, and
  max(15 km, 5 %) on the perigee of a *transfer* orbit (see "Insertion accuracy"). RAAN is
  reported always and graded only when the launch was made into a window that could reach the
  target plane: the plane an ascent reaches is fixed at liftoff and no burn in the plan rotates
  it, so grading it unconditionally would fail every off-window flight for something the vehicle
  was never asked to fix.

  The residuals are **numbers**, not prose. `orbitResiduals` used to build English sentences
  (`apogee 480 vs 420 km`, `inclination 0.42° off`) inside the physics module and
  `evt.offTargetOrbit` carried them as a `miss` parameter; no dictionary in en/ru/th declared
  that placeholder, so the clause was dead payload that would have rendered as an English
  fragment inside a Russian or Thai sentence the day one did. It now returns `OrbitMiss[]` —
  parameter id, achieved value, target value — and the event carries only the numbers it always
  did (`ap`, `pe`, `inc`, `raan`), which with `sim.plan.target` is everything a presentation
  layer needs to write that sentence in the reader's own language. Physics produces no
  user-visible strings.
- **Plane-change threshold.** `planBurns` schedules a plane change when the ascent inclination
  is more than `PLANE_PLAN_TOLERANCE` from the target, and the re-planner uses
  `PLANE_REPLAN_TOLERANCE`. Both are fractions of `INCLINATION_TOLERANCE` — two thirds (0.2°)
  and five sixths (0.25°) of the 0.3° acceptance band — rather than independent numbers, the
  same way `apsisPlanTolerance` is a fraction of `apsisTolerance`, so the band a correction is
  *planned* for cannot drift away from the band the mission is *graded* on. The planning
  threshold was 0.05° before this wave, a sixth of the acceptance band, which planned plane
  changes for errors no node burn can close.
- **Re-planning.** After every cut-off, every completed burn and every *paused* burn the
  remaining sequence is re-planned from the orbit actually achieved (`replanBurns`), instead of
  flying the sequence computed before liftoff. An ascent that ran 100 m/s short or 300 km high is
  then corrected by the following burns. The planner's tolerance is 80 % of the acceptance band,
  bounded above at 150 km, so a residual the mission is judged on is always corrected and one it
  is not is never chased round another revolution; the old max(8 km, 1.8 % of the target apogee)
  was simultaneously *tighter* than an apsis trim can deliver at 500 km and 644 km loose at GTO.
  The re-planner stops on the **residual**, not on a counter: the old hard `MAX_REPLANS` freeze
  left the outstanding burns in the plan and returned, so the caller scheduled the burn that had
  just failed to converge, again, forever — `vulcan/leo` at 50 % payload sat in `coast`
  indefinitely at 596 × 499 km. When two consecutive replans fail to improve the residual (or a
  generous backstop count is reached) the outstanding burns are dropped and the mission ends
  reporting what it actually achieved. With the plane still to be turned on a nearly round orbit (e up to 0.02) the rest is
  tried once more, at a node, if the stage has the Δv for it, with what the satellite's own engine adds in ten passes; and a trim of the orbit's top that has no solution in the
  field, when it is planned or when it is lit, is left out when a burn waits behind it, instead of ending the mission. A last burn whose orbit
  lies beside the target in the field gets a correction (`finalPhysicalCorrection`), at most two. For a circle it is aimed at the mean of the lowest and highest point; where that is inside the deadband below and the orbit still misses, out of round, the two start over once, the first of them taking the point that misses half way back into the band. A cut-off of the ascent that leaves
  no burn to plan, as to a circle of up to 300 km, gets the same correction where an engine is left that can light: the conic of that instant can be the target's, and the lowest point of the next revolution 10 to 23 km under it. Until 2026-12-31 only
  Soyuz-2.1b got it (VALIDATION.md, F22). It is flown at once where that puts the orbit on the target as well: a guidance that cut off by the real orbit would have let the engine run that moment longer, and the log shows it as a burn of a second or two on a strong upper stage, of some seconds on a kick stage, once the stage under it has gone. Where only the best point will do, and where the burn goes against the flight and the stack has to turn
  round for it, it waits for that point, up to a revolution. It costs 4 m/s (a median), and what a stage has left where that stage is let go first: up to 1.2 km/s on Ariane 5G and Vega-C, and up to 2.6 on Electron with 10 kg. An ellipse no longer than both bands together is corrected like a circle, at its mean height, also after a planned burn, and then at once too where that does it. The burn gets 1.2 times the time it should need, up to a fifth of a
  revolution (a satellite's own 22 N engine pushes for ten minutes), and one that this limit ends is judged and corrected again. An engine lost on the way to this burn or any other after the ascent, or a stage that lets go too early with it, hands the burn on: what is left is planned anew from the orbit as it is, for the next stage or the payload's own engine, and with neither the mission ends there at once. So does the ascent where its engine is lost, or its last stage lets go, or runs dry with an engine left above it, while the path is above 100 km all round; and from there on a crew's abort is not taken any more, since the capsule would stay up. An engine that is lost never lights, nor does a stage that has gone. An aimed burn that one engine begins and the next one finishes, or that the operator steers by hand for a while, has only the rest of it to fly: what is given by hand counts along the burn's direction. A rocket that burns once (Long March 2D, the first R-7s) still ends where its cut-off leaves it, unless the payload has an engine of its own, which then makes the
  correction with its own propellant. The search for an ascent of the mission's own (§5.3) takes one that needs no correction before one that does, and on Electron one that leaves something in the kick stage before one that runs it dry. The setup panel flies the ascent of every mission that leaves no burn to plan, the correction with it, before it speaks (VALIDATION.md §10, 2026-12-31).
- **Burn deadband.** A burn whose velocity-to-be-gained would not move the apsis it aims at by a
  fifth of the acceptance band is skipped: it would ignite and report `evt.burnComplete` inside
  a single integration step without moving anything, and be re-planned next revolution. The
  threshold is derived rather than picked — burning δv at radius r on an orbit of semi-major
  axis a moves the opposite apsis by δr = 4a²vδv/μ, so the impulse worth flying is
  δv = μ δr/(4a²v). At a 500 km circular target that is 0.55 m/s; at a geostationary transfer's
  apogee it is 0.21 m/s, which is exactly why a single fleet-wide "3 m/s" constant could not
  serve both. An apsis trim is also refused at a *meaningless* periapsis: below e ≈ 0.001 the
  eccentricity vector is numerical noise and the line of apsides is arbitrary, which is how a
  4 m/s "periapsis trim" came to be flown at the apoapsis and ratchet the periapsis down one
  kilometre per revolution. A burn that shapes the orbit *and* changes the plane is flown at a
  node instead; on a nearly round orbit (e up to 0.02) at the node beside its apoapsis, if one lies within 30° of it and the plane has further to turn than the orbit is out of round, and at the apoapsis itself otherwise (VALIDATION.md, F18).
- **Apogee raising** at perigee (or at the node when a plane change follows: from a round parking orbit, where the
  wait was missing until 2026-12-25, VALIDATION.md F18, and up to an eccentricity of 0.02, but not for a trim that leaves the orbit round; the node half a revolution on when the one ahead is too near to centre the burn on it) thrusting prograde; the same burn runs retrograde when the apoapsis overshot and has to come down,
  in which case it is always flown at the periapsis and the stack starts turning around up to
  four minutes ahead of ignition (the attitude slew rate is a few degrees per second, so a
  short trim would otherwise spend its whole burn pointing the wrong way). Long low-thrust
  burns are split across successive perigee passes (Briz-M/Fregat style).
- **Burns light only once the attitude is aligned** with the commanded direction (within 4°).
  The pre-orient above covers a burn scheduled minutes ahead, but several paths arm one for the
  next second — a re-planned trim, a remainder finished on the same pass — and there the first
  seconds of thrust used to go in at ninety degrees to the command. The gate is lifted below a
  120 km periapsis, where every second of thrust is worth more than its direction, and once lit
  a burn stays lit however the command swings as the remaining Δv goes to zero.
- **Apogee burn**: velocity-to-be-gained steering toward the velocity of the target orbit in
  the target plane (same line of nodes, new inclination) combines circularisation and
  plane change (GEO from Baikonur: 51.6° removed at apogee). Where that burn ends an insertion that fell short, on an orbit wholly below 200 km whose apoapsis has gone by less than 150 s ago,
  and which takes 300 s at the most, it is made at once and not a revolution later (`NO_WAIT_BELOW`). In six-DOF the separation plans the burns again and this no longer decides: on the way to a higher apogee (180 × 500 km) that apogee is raised first, some 17 minutes on, and for a circle the burn is made at once or a revolution later, as without it. A rocket's stage that only raises the perigee
  of an ellipse, its plane already right, is steered along the path for the speed that raises it
  (`perigeeRaise`), with at most a fifth of that across it for what is left of the plane: the whole velocity
  to be gained holds the radial speed too that a weak stage has minutes away from the apoapsis, and
  Electron's kick stage ran dry cancelling it. A satellite's own engine keeps the whole, but where it goes
  on with such a raise whose stage was lost.
- When the launcher is spent, the spacecraft separates and its own propulsion (apogee engine,
  crew-ship engine) completes the remaining burns, again split across passes when long.
- The resulting orbit is compared with the target; a stable orbit off target is reported as
  such, a suborbital trajectory as a failure.
- **The insertion floor.** `ORBIT_INSERTION_FLOOR` is 140 km, and it is the one number behind
  three rules that are really one rule: the ascent may cut off on a transfer ellipse at that
  perigee (above), nothing under it is reported as a parking orbit, and a stack that is still
  meant to reach orbit is never flown below it — no burn is commanded and no coast accepted
  whose perigee is under the floor while the vehicle is sinking back into measurable air. A plan that means to
  cut off lower, as Falcon 9's to a low circle does at 135 km, reports its parking orbit from there (`insertionFloor`, never under 135 km). The
  line for "measurable air" is the model's own fairing placard, 1.1 kPa, which is forty times
  below the softest structural placard in the fleet: every insertion in the matrix that works
  stays under 0.05 kPa, and the one that does not passes 1.1 kPa 86 s before it is destroyed.
  Reaching it means the insertion has failed, and the mission ends saying so
  (`evt.insertionAbandoned`, a suborbital trajectory) rather than flying on into a break-up.

  The defect that put it there is worth keeping, because both of its symptoms were the same
  bug. `onCoreBurnout`'s "coast to apoapsis and circularise" clause asks whether the apoapsis
  is at the insertion apoapsis and the periapsis below it, and never asked whether the orbit
  was one the vehicle could coast in. Proton-M/Briz-M with the 7.15 t crew ship cut its third
  stage off at 210 × −1 733 km — 690 m/s short of orbital — and the clause accepted it: SECO
  was announced, then a coast to apoapsis, then a `circularize` burn whose target is "make the
  radius I am at now circular", which follows the vehicle down. The Briz-M thrust for 666 s
  from 199 km to 45 km and the structural placard broke the stack up at 46 kPa, 668 s after
  its own reported insertion. With 1.4 t less payload the same path did not break up: it
  announced "parking orbit 94 × 94 km" and flew a 43-minute transfer with a 94 km perigee to a
  perfectly good 498 km orbit — the mission succeeded and the report of it was false. Two
  tests over the whole matrix pin both halves: `no flight breaks up after it has reported an
  insertion` and `no flight reports a parking orbit below the insertion floor`.

  The rule was first written for the stack after SECO, in `burn` and `coast`. With the fairing
  kept to the published T+339 s (§4) the same crew-ship flight never reached SECO: the Briz-M
  lit during the ascent and burned out short of orbit, and it broke up at T+1 448 s still in
  `ascent` (on the ascent plan of §5.1 it reaches the station's orbit, §6b). The floor now applies during the ascent too, once the first stage has separated; a
  first-stage failure is an ascent failure and is left to the placards.

## 6a. Reference timelines

Flown with `DEFAULT_GUIDANCE` merged with each vehicle's `guidanceDefaults`, no auto-tuning and
an inert payload unless the row says otherwise. "published" is the public figure the model is
calibrated against, "model" what the simulation produces; `tests/fleet-defaults.test.ts` asserts
each one inside the window in brackets.

**The "window" column is a regression band, not a fidelity claim.** It is drawn around the
*measured* value (±8 or ±10 s by convention, or the published band where that is wider), so any
change to the model shows up as a test failure. **Three milestones in this section, and six of
Vega-C's with one cause, fall outside their published callout**, and they are pinned by a test (`disagreements with the published
callout`) that fails if the set changes. A green table is evidence of self-consistency; the
`published` column is where fidelity is judged.

That test reported **two** until this wave, and the difference is how it was computed rather
than anything about the model: it compared the published callout with the ±8–10 s *regression*
band instead of with the measured value, and a band drawn around the measurement absorbs up to
10 s of real disagreement. Two rows whose own notes in this document said they were outside the
published window — Electron's max Q and its MECO, then — were counted as agreeing. The comparison is
now measured-value against published window, with a stated ±2 % (minimum ±5 s) allowance on a
point callout such as "~157 s", because a single rounded press-kit number is not a window. That
gave nine; two have since closed — Soyuz-2.1a's and Long March 3B/E's fairing jettison, both
still on the heating placard at the time — by flying their operators' published jettison time
instead (§4), the same fix already given to Ariane 64, Long March 2D and H-IIA 202; and
on 2026-10-01 Soyuz-2.1a's core cut-off, now commanded at its flown time with its published load
(VALIDATION.md §3); and on 2026-12-23 Ariane 64's core cut-off, T+457 s on the core's published
154 t (S20-LV); and on 2026-12-30 Electron's two, on the throttle its webcasts show. The three left, beside Vega-C's (its table below):

| mission | milestone | model | published |
| --- | --- | --- | --- |
| Falcon 9 | max Q | 55.4 s | 65–80 s |
| H3-22 | SRB-3 burnout | 104.1 s | 105–115 s |
| PSLV-XL | PS3 cut-off | 384.7 s | 400–600 s |

None of them is new behaviour; the ones that were not already named in this section are small
(0.9–15 s) and were simply below the resolution of the old comparison.

Two model-wide changes moved these numbers this wave and are worth reading before comparing
them with an earlier revision:

- **`evt.maxQ` is stamped at the peak**, not at the moment the peak is detected. The detector
  fires once q has fallen 3 % below the maximum, which on a vehicle flying a throttle bucket is
  tens of seconds later, and stamping it with the detection time used to put the marker close to
  the published callout *by accident* (Falcon 9: peak T+50 s, marker T+69 s, published T+72 s).
  Correcting the timestamp makes the remaining disagreement visible instead of cancelling it.
- **Solid motors fly a per-motor peak factor.** `thrustVac` is the mean thrust that reproduces
  the published burn time, and the regressive ramp on top of it is normalised so that it does
  not change that burn time whatever the peak is (see §4). The P120C's published 4 323/2 846 =
  1.52 now shows up as a 1.52 → 0.60 ramp, which moved Ariane 6's separation and Vega-C's
  burn-out onto their published times. Since 2026-12-23 the ramp starts at the published lift-off thrust, 1.289 of the
  mean.

**Falcon 9, Starlink-class 15.6 t to the ISS plane from Cape Canaveral**

Measured 2026-12-24 on the ascent plan (§5.1), with S20-LV's data (the published first-stage masses
since 2026-09-25; [VALIDATION.md](VALIDATION.md), "Data change applied"). The values of the day before,
on the closed loop of before, are in brackets.

| milestone | published | model | window |
| --- | --- | --- | --- |
| max Q | 65–80 s | 55.4 s, 22.6 kPa (46.9 s) | 44–58 |
| MECO | 150–165 s | 158.2 s (156.4 s) | 146–166 |
| stage separation | MECO + 3 s | 161.2 s (159.4 s) | 149–169 |
| MVac ignition | MECO + 7 s | 169.2 s (167.4 s) | 153–173 |
| fairing jettison | 190–230 s | 195.0 s (223.8 s) | 185–235 |
| SECO | 500–560 s | 519.0 s (531.4 s) | 495–565 |

Max Q is the one milestone in this table that disagrees with its published figure, and it is a
*data* disagreement rather than a guidance one: `maxQThrottle` starts Falcon 9's throttle bucket
at 22 kPa, which pins q there from about T+45 s onwards, while the real vehicle peaks nearer 33 kPa at
T+72 s. The marker is now in the right place on the modelled q curve; the curve itself is early
and low.

**Raising `qStart` does not close it, and was measured rather than assumed.** A review proposed
moving the bucket to the real ~33 kPa peak and expected the disagreement list to drop by one.
Flown with the published masses, the same mission with `qStart` at 26 / 30 / 33 kPa and with
the bucket removed entirely gave (September 2026, on the 1.5° kick and the closed loop of then; the
first measurement, with the earlier masses, in brackets):

| `qStart` | max Q | MECO (150–165) | fairing (190–230) |
| --- | --- | --- | --- |
| 22 kPa (shipped) | 49.4 s, 22.2 kPa (50.3 s) | 156.3 s (150.8 s) | 221.5 s (210.9 s) |
| 26 kPa | 47.6 s, 26.1 kPa (44.6 s) | 153.8 s (148.2 s) | 210.0 s (200.3 s) |
| 30 kPa | 54.0 s, 30.0 kPa (50.7 s) | 151.8 s (146.2 s) | 201.7 s (192.9 s) |
| 33 kPa | 61.3 s, 31.8 kPa (57.6 s) | 151.1 s (145.0 s) | 199.1 s (188.8 s) |
| no bucket | 61.3 s, 31.8 kPa (59.2 s) | 151.1 s (145.0 s) | 199.1 s (188.6 s) |

The peak *time* is not a bucket question. Even with no throttle-down at all the modelled q peaks
at T+61 s, four seconds short of the published window, because when q peaks is set by the ascent
profile (the speed the vehicle has at the altitude where density has fallen away) and not by
the bucket. With the earlier masses a vehicle that never throttled back also pushed MECO and
fairing jettison *out* of their windows; with the published masses both stay inside, so that
argument is gone. What keeps the shipped 22 kPa is the flight data: a later, deeper bucket moves
the early ascent further from five flights' webcast telemetry (VALIDATION.md: 42 of 66 rows in
tolerance against 49), and it still misses max Q. Closing it honestly means a lofter first-stage
profile (`guidanceDefaults`), which moves every other row in this table.

**Soyuz-2.1a, 7.15 t crew ship from Baikonur to the ISS** (the application's default mission)

| milestone | published | model | window |
| --- | --- | --- | --- |
| booster separation | ~118 s | 117.9 s | 112–128 |
| fairing jettison | ~153 s | 153.3 s | 148–185 |
| core cut-off | ~287 s | 286.7 s | 275–305 |
| third-stage cut-off (SECO) | ~528 s | 522.9 s | 500–570 |

Insertion is 187 × 227 km at T+523 s, the Soyuz MS insertion (§9.2), and the crew ship raises
itself to 412 × 427 km / 51.64° by T+3361 s. Since 2026-10-01 the strap-ons and the core are
cut off by command at their flown times and the vehicle flies the R-7's stored pitch programme
(VALIDATION.md §3), so the first three rows agree by construction; the propellant left at the
commands and the heights are the evidence. The fairing is flown on Soyuz's **published jettison
time** (`fairing.sepTime`, see §4), at 75 km on this trajectory; on the heating placard alone it
used to leave 19 s late (T+176 s, when the published time was taken as ~157 s).

**H3-22, 5 t to 500 km from Tanegashima**

| milestone | published | model | window |
| --- | --- | --- | --- |
| SRB-3 burnout | 105–115 s | 104.1 s | 100–118 |
| SRB-3 separation | 107–117 s | 110.1 s | 102–120 |
| MECO | 300–330 s | 319.5 s | 295–335 |

**Electron, 200 kg to sun-synchronous orbit from Mahia**

| milestone | published | model | window |
| --- | --- | --- | --- |
| max Q | 60–70 s | 67.8 s | 60–76 |
| MECO | 145–155 s | 154.8 s | 147–163 |
| fairing jettison | ~184 s | 184.0 s | 176–192 |

Both rows were early until 2026-12-30 (T+47.5 and 131.0 s): nine Rutherfords at the 24.9 kN of the maker's guide
burnt the first stage out in ~132 s, while the published ~152 s asks for in-flight throttling. Rocket Lab's webcasts show it, 58 to 80 % of that
thrust, and the vehicle's own guidance flies it now as the searched ascent does ([VALIDATION.md](VALIDATION.md) §3). The fairing is flown on the guide's T+184 s, so that row agrees by
construction.

The two reference missions flown to a sun-synchronous orbit (Electron from Mahia, PSLV-XL from
Sriharikota) are here for their published *clock*, which is what this section compares; PSLV-XL
to SSO is excluded from the fleet acceptance matrix because the azimuth it needs lies outside
Sriharikota's range-safety window — the real vehicle flies a dog-leg around Sri Lanka that
this model does not implement.

**PSLV-XL, 1.75 t to sun-synchronous orbit from Sriharikota**

| milestone | published | model | window |
| --- | --- | --- | --- |
| PS1 separation | ~110 s | 107.4 s | 100–122 |
| PS2 cut-off | ~260 s | 255.3 s | 240–285 |
| PS3 cut-off | 400–600 s | 384.7 s | 330–600 |

PS3 is a fixed-impulse solid: its burn time follows from the modelled grain and ends earlier
than the published window.

**Ariane 64, 5.75 t to GTO from Kourou**

| milestone | published | model | window |
| --- | --- | --- | --- |
| P120C separation | 130–140 s | 137.4 s | 130–145 |
| fairing jettison | ~191 s | 191.0 s | 184–200 |
| core cut-off | ~460 s | 457.0 s | 447–467 |

Both the separation and the fairing were 25–50 s early before the previous wave. The motor's
1.52 peak factor fixed the first; the fairing is now flown on Ariane 6's **published jettison
time** (`fairing.sepTime` = 191 s, see §4), so that row agrees by construction and is a
regression guard rather than evidence. Core cut-off was 444.6 s until 2026-12-23; the core's
published 154 t (145 t before) bring it to 457 s.

The ascent ends in a 250 × 1 997 km orbit at T+830 s, the Vinci lights again two seconds later and
raises the apogee, and a trim one revolution on closes the mission at 245 × 35 717 km and T+19 871 s:
a geostationary transfer takes a revolution, and the ticker shows five and a half hours.

**Vega-C, 1.65 t to 500 km from Kourou**

| milestone | published | model | window |
| --- | --- | --- | --- |
| P120C burn-out | 135.7 s | 135.1 s | 130–142 |
| P120C separation | 146 s | 136.1 s | 130–142 |
| Zefiro 40 cut-off | 239 s | 229.1 s | 222–236 |
| Zefiro 40 separation | 264 s | 254.1 s | 247–261 |
| Zefiro 9 ignition | 272 s | 262.1 s | 255–269 |
| fairing jettison | 277 s | 267.1 s | 260–274 |
| Zefiro 9 separation | 430 s | 411.3 s | 402–420 |

The published times are the manual's (Avio, Vega C User's Manual, Issue 1, 2025, Fig. 1.4.1.a and 2.3.1.a), and so are the
coasts between them (§5.3); the Zefiro 40's cut-off is its separation of the P120C and its 92.9 s of burn. Everything after the first stage comes 10 s ahead of it for one reason: the P120C's burn time ends at 135.7 s and it
separates at T+146 s, where the app drops it as it burns out. That is a modelling choice, not the manual's: a tail-off that long
is not modelled (§4 has a solid fade with a time constant of 1 s), and waiting those 10 s with the motor out, which brings the times within 2 s,
leaves a six-DOF stack without thrust to steer with, so that it tips up by 8 to 12° before the Zefiro 40 has it (3 to 4° now). The Zefiro 9 goes
earlier still, because the app cuts it off when this payload has its orbit, after 106 s of the 120 a solid burns.

AVUM+ is deliberately not in this table: the real Vega-C lights it 7 s to 11 minutes after the Zefiro 9's
separation, as the mission wants, while this model trims with it for a few seconds at T+411 s, at that separation, and
lights it again at the apogee, at ~T+51 min. That deviation
is pinned by a test of its own rather than dressed up as a milestone.

**Long March 2D, 1.3 t to sun-synchronous orbit from Jiuquan**

| milestone | published | model | window |
| --- | --- | --- | --- |
| first-stage cut-off | ~160 s | 155.5 s | 148–163 |
| stage separation | cut-off + ~1 s | 156.5 s | 149–164 |
| fairing jettison | ~220 s | 220.2 s | 209–225 |

**Long March 3B/E, 5.5 t to GTO from Xichang**

| milestone | published | model | window |
| --- | --- | --- | --- |
| booster separation | ~140 s | 141.6 s | 135–147 |
| first/second stage separation | ~158 s | 159.1 s | 153–165 |
| fairing jettison | ~215 s | 215.2 s | 215–231 |
| second-stage cut-off | ~345 s | 344.1 s | 336–350 |

Flown on the published timeline like Ariane 64 above (`fairing.sepTime` = 215 s, see
§4): measured T+215.2 s, against T+223.2 s on the heating placard it used to fly.

**H-IIA 202, 4.1 t to GTO from Tanegashima**

| milestone | published | model | window |
| --- | --- | --- | --- |
| SRB-A burnout | ~100 s | 97.1 s | 96–106 |
| SRB-A separation | ~108 s | 105.1 s | 104–114 |
| fairing jettison | ~250 s | 245.0 s | 242–258 |
| core cut-off (MECO) | ~396 s | 390.7 s | 383–397 |

The fairing was 87 s early on the physical placard, and the previous wave closed that by giving
H-IIA a `heatFluxLimit` of **14 W/m²** — 81× below the 1135 W/m² industry criterion, about
0.0012 BTU/ft²·s, back-solved from this very callout and then presented as a placard. It is now
flown on the published jettison time instead (§4), which is what the operator does.


## 6b. Fleet acceptance and reference payloads

`tests/fleet-defaults.test.ts` flies every vehicle from its first site to `leo`, `iss` (where
the site's range-safety **corridor contains** 51.64°), `sso` and `gto` (where a GTO figure is
published), at 25 %, 50 % and 90 % of the reference payload. For the 22 vehicles of the catalogue
that is **228 combinations**, of which 42 are not flyable from the site at all (range safety,
below), leaving **186**; of those **139 are acceptance cases, each of which must pass**, and 47
are excluded by one of the three tables below (17, 30 and none). These totals were counted from
the harness itself on 2026-12-28 (`allCases()` and its exclusion tables); no test pins them. With the published
figures of Angara-A5 one row left the 140 of the ascent plan, 6.1 t to the sun-synchronous orbit, and Angara-A5 without its
upper stage brought six that are excluded: its last stage burns once, and the presets lie above what one burn reaches. Before
the ascent plan (§5.1) 122 passed on the vehicles' own guidance: nine more had run their tanks dry
on the way, and nine needed the ascent the app designs (§5.3).
Every excluded combination is re-flown by a separate test, so an entry cannot quietly
stop being true. The matrix and the tables live in `tests/fleet-harness.ts`, so that the
acceptance test and the pre-flight verdict's own test can read the same lists.

It was 201 combinations until release review 2: the `iss` gate tested only the LOWER end of the
site's corridor (`site.minInclination <= 51.64`), which put Starship from Starbase and Long
March 3B/E from Xichang — corridors that reach 31.8° and 31° — into the matrix at a 51.64°
plane, three payload fractions each. All six flew and were accepted, and no range would have
licensed any of them. The gate is now `inclinationCorridor`, the same function `planMission`
and the setup panel's verdict use.

The number that measures the guidance is the last of those three tables, not the total, and it
is **none**. The history of that number is worth keeping straight, because two waves in a row
once reported it wrongly, and both mistakes were arithmetic on the table rather than
measurements of a flight:

- The wave before last reported "six down to three". None of the three it listed
  (`atlasv551/iss/50`, `vulcan/iss/50`, `h2a202/iss/90`) had ever been in it: six entries left
  the table, and three *different* rows, which passed the looser gate before, were broken by the
  same change and then filed as residual scope. The honest count was "six left, three
  introduced". All three regressions are now closed — see "Retrograde apsis trims" below.
- The last wave reported "six closed, table empty". **Four** were closed. The other two,
  `vulcan/leo/90` and `vulcan/iss/90`, were *moved* into `BEYOND_CAPABILITY`, and the note that
  moved them dropped the measured "+646/+743 m/s of margin" that had made them defects. They
  still break up with 2.7–2.9 km/s aboard. The honest count was "four closed, two reclassified",
  and the reclassification was wrong.

This wave stopped relying on the narrative: the `BEYOND_CAPABILITY` rule is now **enforced by a
test** (`every BEYOND_CAPABILITY entry satisfies the rule it is filed under`), which flies each
key and fails unless the flight ends out of propellant or the plan's own `ascentMargin` is below
`ASCENT_MARGIN_REQUIRED`. Four rows failed it — the two relabelled Vulcan rows plus
`ariane64/iss/90` and `pslvxl/iss/90` — and all four are back in `KNOWN_GUIDANCE_FAILURES`,
where they stood until their guidance was mended (below). The other two tables remain statements about
vehicles and payloads rather than about steering.

The acceptance gate itself is **independent of the simulation** (`tests/fleet-harness.ts`). It
checks that the simulation emitted `evt.targetOrbit`, and then re-derives the orbital elements
from the raw state vector and compares them with the target against bands defined in the test
file. An earlier revision imported the library's own `orbitResiduals` and its tolerances, which
made the fleet matrix verify only that the simulation agreed with itself; the bands are
numerically identical today, and that is the point — when they stop being, the gate says so.

What the fleet delivers, at the three payload fractions the acceptance test uses
(`+` = orbit reached inside the acceptance band, `-` = excluded as a capability or architecture
limit — no guidance defects are left, see "Guidance defects" below — `n/a` = range safety,
`—` = no such preset for this vehicle):

| vehicle | leo 25/50/90 % | iss 25/50/90 % | sso 25/50/90 % | gto 25/50/90 % |
| --- | --- | --- | --- | --- |
| Soyuz-2.1a | - - - | - - - | n/a | — |
| Soyuz-2.1b / Fregat-M | + + - | + + - | n/a | + + + |
| Proton-M / Briz-M | + - - | + - - | n/a | + + + |
| Angara-A5 / Briz-M | + - - | — | - - - | + + + |
| Angara-A5 | - - - | — | - - - | — |
| Falcon 9 Block 5 | + + + | + + + | n/a | + + + |
| Falcon Heavy | + + - | + + - | n/a | + + + |
| Atlas V 551 | + + + | + + + | n/a | + + + |
| Vulcan Centaur VC4 | + + + | + + + | n/a | + + + |
| Ariane 64 | + + + | + + + | + + + | + + + |
| Vega-C | + + + | + + + | + + + | — |
| Long March 2D | - - - | - - - | - - - | — |
| Long March 3B/E | + + + | — | n/a | + + + |
| H-IIA 202 (historical) | + + + | + + + | + + + | + + + |
| Long March 5 | + + + | + + + | n/a | + + + |
| H3-22 | + + + | + + + | + + + | + + + |
| PSLV-XL | + + + | + + + | n/a | + + - |
| Electron | + + + | + + + | + + + | — |
| Starship (Super Heavy) | + + + | — | n/a | + + + |
| Saturn V (historical) | + + + | + + + | — | — |
| Sputnik (8K71PS) | - - - | - - - | — | — |
| Vostok-K (8K72K) | - - - | - - - | — | — |

The largest payload the model delivers to each preset on the vehicles' own guidance, found by bisection, against the
published figure (point mass, measured on 2026-12-25 on the ascent plan, Soyuz-2.1b and Proton-M on 2026-12-29, Falcon Heavy on 2026-12-31; a `>` is the top of the search, 115 % of the
rating). Bisection assumes the passing region is contiguous in payload mass, which is not always true near the limit.

| vehicle | leo (500 km) | iss (420 km) | sso (600 km) | gto |
| --- | --- | --- | --- | --- |
| Soyuz-2.1a | — (no restart) | — | — | — |
| Soyuz-2.1b / Fregat | 7.0 t / 8.7 t | 7.1 t / 8.7 t | — | > 2.2 t / 1.9 t |
| Proton-M / Briz-M | 8.0 t / 23 t | 8.0 t / 23 t | — | > 8.0 t / 6.9 t |
| Angara-A5 / Briz-M | 6.4 t / 24.5 t | — | 3.5 t / 24.5 t | 6.4 t / 5.2 t |
| Angara-A5 | — (no restart; 23.7 t / 24.5 t to 200 km) | — | — | — |
| Falcon 9 | 23.2 t / 22.8 t | 22.3 t / 22.8 t | — | 9.2 t / 8.3 t |
| Falcon Heavy | 57.4 t / 63.8 t | 55.2 t / 63.8 t | — | 24.7 t / 26.7 t |
| Atlas V 551 | 21.2 t / 18.9 t | 20.5 t / 18.9 t | — | > 10.2 t / 8.9 t |
| Vulcan Centaur VC4 | 22.3 t / 21.4 t | 20.8 t / 21.4 t | — | > 13.3 t / 11.6 t |
| Ariane 64 | > 24.8 t / 21.6 t | 23.3 t / 21.6 t | > 17.3 t / 15.0 t | > 13.2 t / 11.5 t |
| Vega-C | > 3.8 t / 3.3 t | 3.5 t / 3.3 t | 2.6 t / 2.3 t | — |
| Long March 3B/E | > 13.2 t / 11.5 t | — | — | > 6.3 t / 5.5 t |
| H-IIA 202 | 10.0 t / 10.0 t | 9.6 t / 10.0 t | > 4.1 t / 3.6 t | 4.4 t / 4.1 t |
| Long March 5 | > 28.8 t / 25 t | > 28.8 t / 25 t | — | > 16.1 t / 14 t |
| H3-22 | > 11.5 t / 10.0 t | > 11.5 t / 10.0 t | > 4.6 t / 4.0 t | > 4.6 t / 4.0 t |
| PSLV-XL | 3.8 t / 3.8 t | 3.5 t / 3.8 t | — | 0.9 t / 1.4 t |
| Electron (2026-12-30) | 0.29 t / 0.30 t | 0.29 t / 0.30 t | 0.22 t / 0.20 t | — |
| Starship | > 115 t / 100 t | — | — | > 31 t / 27 t |
| Saturn V | 127 t / 118 t | 122 t / 118 t | — | — |

"The largest payload that passes the acceptance criteria" is not the same thing as "the largest
payload delivered": a flight can reach a perfectly good orbit and still miss the criteria on
apsis accuracy or on the mission clock.

### The kick-stage fleet on its real missions

The acceptance matrix flies percentages of a published rating with an inert dispenser, which
is the right instrument for a regression gate and the wrong one for the question "does the app
fly the mission a user would pick". This table is the second instrument: each launcher that
carries a kick stage, with the spacecraft it really launches, on the mission it really flies,
default guidance, no auto-tune. "verdict" is `missionVerdict`'s level for the same
configuration, and the column that matters is whether it agrees with the outcome.

| mission | outcome | final orbit | insertion | verdict |
| --- | --- | --- | --- | --- |
| Proton-M/Briz-M · crew 7.15 t → ISS, Baikonur | target orbit T+4 257 s | 420 × 427 km | T+1 365 s | warn ✓ |
| Proton-M/Briz-M · comsat 5.5 t → GTO, Baikonur | target orbit T+69 952 s | 250 × 35 715 km | T+1 113 s | warn ✓ |
| Angara-A5/Briz-M · crew 7.15 t → 500 km, Plesetsk | insertion given up T+1 400 s | — | T+747 s | fail ✓ |
| Angara-A5/Briz-M · comsat 5 t → GTO, Plesetsk | target orbit T+20 809 s | 251 × 35 769 km | T+747 s | warn ✓ |
| Soyuz-2.1b/Fregat · earth-obs 2.2 t → SSO, Vostochny | target orbit T+6 475 s | 574 × 600 km | T+549 s | ok ✓ |
| Soyuz-2.1b/Fregat · earth-obs 2.2 t → SSO, Plesetsk | target orbit T+6 345 s | 573 × 600 km | T+550 s | ok ✓ |
| Soyuz-2.1b/Fregat · crew 7.15 t → ISS, Baikonur | target orbit T+3 786 s | 412 × 424 km | T+979 s | warn ✓ |
| Long March 3B/E · comsat 5.5 t → GTO, Xichang | target orbit T+789 s | 256 × 35 849 km | T+639 s | warn ✓ |
| Ariane 64 · comsat 5.5 t → GTO, Kourou | target orbit T+19 867 s | 249 × 35 719 km | T+826 s | ok ✓ |
| Vega-C · cubesats 300 kg → 500 km, Kourou | target orbit T+3 124 s | 500 × 519 km | T+353 s | ok ✓ |
| PSLV-XL · earth-obs 1.75 t → 500 km, Sriharikota | target orbit T+3 304 s | 500 × 517 km | T+536 s | ok ✓ |

(Flown again on 2026-12-24, on the ascent plan, Vega-C on 2026-12-25, Soyuz-2.1b and Proton-M on 2026-12-29, Soyuz-2.1b's two sun-synchronous rows on 2026-12-31, when its Fregat's first burn began to be timed by its own engine; the orbits are the osculating ones of the mission's last instant.)

Two rows that belong to the sweep are not in the table because the launch would not be
licensed rather than not flown: Soyuz-2.1b to a sun-synchronous orbit **from Baikonur** and
PSLV-XL to one from Sriharikota need a heading 8.6° and 11.3° outside their site's
range-safety window — further than the 5° dogleg this model flies (§6b, range safety) — and the
verdict says so. The model will still fly the plane if asked — the geometry is reachable —
which is why Soyuz-2.1b's sun-synchronous mission is flown here from the two sites that can
licence it. Vega-C's sun-synchronous mission from Kourou is licensed with a 1.2° dogleg and is
flown in the fleet matrix (its `sso` rows) rather than here.

Two of the rows were failures until the ascent plan (§5.1), and capability limits as the document then had it:

- **Proton-M/Briz-M with the 7.15 t crew ship** is the case this section was written for. Its
  three stages carry a 22.3 t Briz-M as well as the payload and leave it several hundred m/s short of
  the 7 784 m/s a 200 km circular orbit needs, and a 19.6 kN Briz-M under 29.45 t (0.67 m/s²) takes the
  better part of twenty minutes to close that. The law before the plan handed the Briz-M over level, and the stack fell
  through the insertion floor: broken up at 46 kPa in the first version, abandoned at T+1 458 s in the
  last. The plan flies the Briz-M's burn as well and hands it a climbing arc, and 7.15 t reaches the
  station's orbit. The limit is measured from both sides: 8 t still gets there and 8.25 t does not (9 and 10 t before Proton-M's first stage had its published thrust, VALIDATION.md, F21).
- **Soyuz-2.1b/Fregat with the same crew ship** is the same shape one step down. The Blok I leaves the Fregat and 7.15 t
  short of an orbit, and the ascent used to sag and break up at T+962 s. It
  now ends on the Fregat's own burn at T+979 s, with nothing to spare in its 2 500 kg; at 7.8 t (`soyuz21b/leo/90`, `soyuz21b/iss/90`) the Fregat runs dry before it reaches one.

### Why a combination is excluded

Which table a case lands in follows a rule that is checked against the flight, not an opinion
about the vehicle. The margin quoted below is `MissionPlan.ascentMargin` — (ideal Δv of the
stages that fly the ascent) − (perigee speed of the mission's orbit + `ASCENT_LOSS_ALLOWANCE` of
losses − the Earth-rotation credit) — i.e. the same arithmetic `planMission` uses to decide what
to aim at, read off the plan rather than recomputed. *The numeric value of that constant is
deliberately not repeated in this section: it lives in `src/physics/mission.ts`, it has moved
once already (1 450 → 1 750) and left a page of shortfalls behind that had been measured against
the old one, and the figures below are only valid for the value that ships. If it moves again,
every margin in this section has to be re-measured with it.*

| table | rule | entries |
| --- | --- | --- |
| range safety (`SITE_GEOMETRY`) | no heading inside the site's window reaches the plane, nor one within the 5° a dogleg turns — the launch would not be licensed | 42 |
| `BEYOND_CAPABILITY` | the flight ends with the tanks empty, **or** the ascent stages' margin is below `ASCENT_MARGIN_REQUIRED` (+150 m/s) | 17 |
| `ARCHITECTURE` | propellant left, orbit reachable, but nothing in the stack can use it | 30 |
| `KNOWN_GUIDANCE_FAILURES` | **defects**: Δv available, a stage able to spend it, orbit still lost or missed | 0 |

The first and the last two rows of that table are enforced by tests, not by review:
`azimuthAllowedFor agrees with the planned azimuth` regenerates the range-safety table from the
site data, `every BEYOND_CAPABILITY entry satisfies the rule it is filed under` re-flies every
capability claim and checks it against the plan's own margin, and `known guidance failures still
fail` re-flies every defect so the list cannot rot in the other direction.

Several `BEYOND_CAPABILITY` flights end in a break-up rather than an empty tank, and that is
the classification working rather than failing: an underpowered stack flying a closed-loop
ascent flattens, sinks back into dense air and passes its max-Q placard. It cannot hold the
gravity turn, because the q·α placard leaves it only ~4° of steering authority at 27 kPa. The
model now throttles back on the structural placard (§3), which is what a real vehicle does
about it, but load relief does not turn a Δv shortfall into performance. The discriminator is
the margin, not the event that ends the flight.

**Range safety.** One rule, in `inclinationCorridor`: a site can fly an inclination when a
launch heading inside its azimuth window reaches it — the northbound solution or its southbound
mirror (180° − A), whichever the window holds — or when one of the two lies within 5° of the
window's edge, which the ascent then flies as a dogleg (§7); and the inclination is not below
the site's declared minimum. Vandenberg alone declares a second, lower one for flights with a
dogleg (below). Every edge carries the same 0.25° `CORRIDOR_SLACK`. The window's
direct reach is computed from the window in closed form (`corridorReach`), `azimuthAllowedFor`
is the boolean form of the same verdict, and `planMission` / `launchWindows` fly the heading
`launchDirection` chooses from it. Until this wave `azimuthAllowedFor` tested only the
northbound heading below 75°, so it rejected Tanegashima's own `leo`/`gto` presets and the ISS
plane from Wallops, Wenchang, Tanegashima, Jiuquan and Sriharikota (known bug F01) while the
corridor accepted them — and the planner flew that northbound heading, outside the window, in
48 fleet rows. They now leave south-east, as those ranges really do.

**Vandenberg's window** is 140–210°, the headings the U.S. Space Force says launch vehicles from
the base have generally used (draft *Supplemental Environmental Assessment, Falcon 9 Cadence Increase at VSFB*, March 2023,
appendix B, page 1). It is not one approval for every rocket: the safety manual of the Western
Range allows 153–301° (AFSPCMAN 91-710, as the same assessment and the FAA's 2020 assessment for
Firefly quote it), and below 153° the Space Force widened it to about 140° in 2021 for Falcon 9's
Starlink Group 4. The app's earlier window, 147–201°, had no source. The 140° edge reaches 56.4°,
so the `leo` preset aims at 56.5°. The 53° planes flown from there since 2021 need a heading of
135°: they leave on the edge and dogleg 4.9° (`SiteExtra.minInclinationDogleg`). No document gives the
heading such a flight really flew. A 43° plane needs
119° and stays out, though Starlink Group 5-7 went to one from there on 22 June 2023.

The `sso` preset needs a retrograde heading, roughly 341–349° or 191–199° depending on the
site's latitude. Plesetsk (330–90°), Vostochny (340–95°), Vandenberg (140–210°), Jiuquan
(90–200°), Taiyuan (144–200°) and Mahia (90–200°) have a window that contains one of the two.
Kourou and Tanegashima reach the plane with a dogleg of 1.2° and 1.9° off their corridor edge,
as their ranges really do. From Baikonur, Cape Canaveral, Wenchang, Starbase and Xichang both
headings point over populated land or another country, and Sriharikota's window stops 11° short
of the plane — further than a dogleg turns in this model. The table is generated from the site
data through `azimuthAllowedFor`, and a test asserts that the exclusions are exactly the sites
the function rules out, so the matrix cannot be shrunk by quietly dropping a case. Ariane 64,
Electron, H-IIA, H3 and Vega-C fly `sso` acceptance cases.

**Beyond capability.** Two systematic gaps explain most of it:

1. **Published LEO figures are quoted for a ~200 km reference orbit**, while the `leo` preset
   is 500 km and `sso` 600 km. The extra orbital energy costs 150–300 m/s, i.e. 4–8 % of the
   injected mass, so 90 % of the quoted figure is out of reach for the launchers whose margin
   is thin: on the ascent plan that leaves Falcon Heavy, whose upper stage runs dry at 477 × 500 km, and Long March 2D,
   which ends on 199 × 503 km with 61 m/s.
2. **Proton-M, Angara-A5 / Briz-M and Soyuz-2.1b always carry their kick stage in this model.** The
   published 23 t / 24.5 t / 8.2 t LEO figures are for the configuration without it; a Briz-M
   is 22 t of stage sitting on top, and the measured shortfalls are 599–1246 m/s (Proton-M),
   328–1403 m/s (Angara-A5) and 234–279 m/s (Soyuz-2.1b). Those flights do not end gracefully out
   of propellant: the ascent flattens and sinks back, and is given up at the insertion floor or
   breaks up on the max-Q placard, which is what an underpowered stack flying a closed-loop ascent does (Soyuz-2.1b, since its
   core flies the plan, runs out of propellant just short of orbit).
   The classification is the delta-v, not the event that ends the flight.

The earlier revision of this document called these "guidance failures". That was wrong, and the
measurement that settles it is a sweep: each of them was re-flown over kick angle 1.5–6°, turn
rate 0.25–0.4 °/s, loft 0 or 150 km and pitch limit 25 or 35° — 48 combinations each — and not
one of them reached orbit at any setting, while their ascent-stage margin is negative. What was
missing was propellant, not steering, by that sweep; the ascent plan reaches further than it (the crew ships
above), and these rows still do not fly on it.

**Architecture.** Soyuz-2.1a's Blok I fires once and the CubeSat dispenser has no propulsion,
so the orbit at cut-off is final. `planMission` now asks that question before it picks the
insertion orbit (`canBurnAfterAscent`), and for this stack the answer changes nothing above
300 km — aiming it straight at the target was measured at 497 × 2474 km (500 km target) and
417 × 441 km (420 km target). It therefore flies the transfer orbit it can fly accurately,
reaches 200 × 418–499 km with 0.3–2.8 km/s still in the Blok I, and ends `off target`. Its real
profile — insert at ~200 km and let the spacecraft raise itself — is the application's own
default mission and has a test of its own: Soyuz-2.1a + 7.15 t crew ship from Baikonur inserts
into 187 × 227 km at T+523 s and the crew ship raises itself to 412 × 427 km / 51.64° by
T+3 361 s.

**Guidance defects.** None left. There were five, all one family: a heavy upper stage lighting
at a fraction of a g under a near-maximum payload, a closed-loop ascent that could not hold the
loft it was given, and a break-up on the way back down — with the ideal Δv for the mission on
paper and kilometres per second still in the tanks.

| case | was | is (2026-12-24, on the ascent plan) |
| --- | --- | --- |
| Vulcan Centaur → 500 km, 90 % | break-up T+963 s, 2 657 m/s left | 500 × 513 km, SECO T+1 289 s |
| Vulcan Centaur → ISS plane, 90 % | break-up T+915 s, 2 860 m/s left | 406 × 426 km, SECO T+1 342 s |
| Ariane 64 → ISS plane, 90 % | break-up T+941 s, 1 704 m/s left | 419 × 419 km, SECO T+1 111 s |
| Ariane 64 → sun-synchronous, 90 % | tanks dry at 107 × 7 443 km | 582 × 610 km, SECO T+1 065 s |
| PSLV-XL → ISS plane, 90 % | break-up T+569 s, 968 m/s left | 420 × 429 km, SECO T+842 s, 82 m/s left |

Traced flight by flight, four things were wrong, three in the guidance law of the time and one in three
vehicles' programs. That law gave way to the ascent plan in December 2026 (§5.1), which has no pitch cap, no
apoapsis ceiling and no loft to get wrong; the figures below are the ones of 2026-09:

1. **The thrust-limited pitch cap charged the wrong sink.** It picks the pitch that leaves the
   stage highest when the horizontal speed reaches the insertion speed, and evaluated the fall
   with the effective gravity of the *present* speed held for the whole burn. At 4.7 km/s that
   is 5.4 m/s²; over a burn that ends at orbital speed, where the centrifugal term cancels
   gravity, the mean is about half of it. The cap now uses the mean over the burn (vh ramping
   linearly to vh + D, so ⟨vh²⟩ = (vh² + vh(vh+D) + (vh+D)²)/3). A strong stage still sits on
   `pitchMax`; a weak one is allowed to climb.
2. **The apoapsis guard cut a lofted stage off.** Centaur V climbing to 450 km on purpose was
   read as a runaway, shut down at 380 km and handed a "circularise at apoapsis" burn 3.4 km/s
   deep that it could not fly; the velocity-to-be-gained steering pointed it 15° below the
   horizon and it sank into the air. The guard now fires only when the circularisation at the
   apoapsis is within the same 400/700 m/s shortfall `onCoreBurnout` already requires before it
   trades a burn for a coast.
3. **The apoapsis ceiling dived a stage that was already descending**, and flattened one flying
   a lofted hand-off. Both have an osculating apoapsis above the insertion apoapsis for a
   reason — the first is past its apex and short of orbital speed, the second is handing over
   climbing — and neither is the runaway the ceiling exists for. It no longer applies while the
   vehicle is sinking more than 500 m/s short of the insertion speed, nor while a loft is flown.
4. **Three programs.** Vulcan was given 40° of pitch authority, a 150 km loft and a 3° kick
   (from 30°, 80 km, 1.5°); Ariane 64 no pitch below 10° (the closed loop used to command
   the stack level at 70 km while it could still see the P120Cs' thrust, leaving a 0.84 g core
   to climb back); PSLV-XL an 80 km loft, to hand its 0.2 g PS4 over climbing. Each was
   chosen from the middle of a region of its own guidance-parameter grid where every row of
   that vehicle passes, not at an edge.

PSLV-XL to the ISS plane and to 500 km at 90 % was still a capability limit after those four: it spent every
kilogram and ended suborbital, with +315 m/s of ideal margin against losses of about 2.3 km/s. The ascent plan
flies both, with 82 and 258 m/s left. Vulcan's insertions end 58–111 s inside the 1 400 s clock a 0.15–0.5 g
stage is given; that is what a Centaur V burning 54 t at 48 kg/s takes.

The three entries the table carried last wave — an apoapsis 16–2 650 km above a **circular**
target that the retrograde trim did not close, with propellant and a restartable stage
available — really are closed:

| case | was | is (2026-12-24) |
| --- | --- | --- |
| Atlas V 551 → ISS plane, 50 % | 420 × 480 km, three burns over 4.4 h, ends off target with 2.1 km/s left | 410 × 424 km, `evt.targetOrbit` at T+3 481 s |
| Vulcan Centaur → ISS plane, 50 % | 440 × 3 073 km, five burns, still in `coast` at the ten-hour horizon | 406 × 426 km, `evt.targetOrbit` at T+3 846 s |
| H-IIA 202 → ISS plane, 90 % | 421 × 436 km, three burns over 3.9 h, off target with 430 m/s left | 420 × 433 km, `evt.targetOrbit` at T+3 649 s |

### Retrograde apsis trims

All three had the same signature and the same single cause, and both are worth recording because
the symptom pointed somewhere else.

**Symptom.** A trim ignited, reported `evt.burnComplete` one second later, and the apsis it was
aimed at had not moved. The re-planner scheduled the same burn a revolution later, three to five
times, so the flight spent four hours of mission time — a hung coast, from the user's side —
flying manoeuvres that did nothing.

**Cause 1: the burn was flown at the wrong apsis.** `planBurns` marks a burn for a *circular*
target `atU: 'asap'`, meaning "any point on a circular parking orbit will do". That is true when
the apoapsis is being *raised* and false when it is being lowered, which has to happen at the
periapsis. `scheduleNextBurn` set `tGo = timeToPeriapsis` correctly and then an `'asap'`
override threw it away and re-armed the burn 30 s later — at the apoapsis the previous shaping
burn had just finished at. The slew guard below it added a whole period, which preserves the
orbital position, so the trim ignited at the apoapsis every time, dug the periapsis out instead
of lowering the apoapsis, and the "never dig the periapsis out" safety in `checkBurn` stopped it
on its first or second step.

**Cause 2: the stack was pointed at the wrong attitude.** The coast pre-orient evaluated
`desiredVelocity` at the vehicle's *current* position. For a shaping burn that function means
"make the radius I am at now the apoapsis", so minutes short of the apoapsis it describes a
different orbit and returns a nearly **radial** correction. Measured on Vulcan: 240 s out the
pre-orient asked for 166 m/s at 96° to the velocity vector and the stack turned there; at
ignition the burn wanted 9 m/s at 178°, which a 3 °/s slew cannot cover in the 0.7 s such a trim
lasts. The impulse went in almost radially and moved the periapsis 6 km instead of 25. The
pre-orient now propagates to the ignition point first — attitude is an inertial quantity, so the
direction computed there is the one to hold now.

The audit's suggested cause for this family — `desiredVelocity` clamping rP = min(rP, rm) and so
being unable to produce a retrograde target — was **not** it. That clamp only bites when the
target periapsis is above the current radius, which cannot happen at the point a lowering burn
is flown from; instrumented per step, `desiredVelocity` returned the correct retrograde target
throughout. The function is unchanged.

**And a stop, so this cannot cost hours again.** A burn that ignites and finishes inside two
seconds cannot have moved the apsis it was aimed at, so one of those now spends the whole
stall allowance in `replanRemainingBurns` rather than half of it, and the mission ends. A flat
"stop after one non-improving cycle" was tried and rejected with a measurement: the equatorial
GTO case in `tests/ascent.test.ts` needs one cycle that does not improve the summed residual and
then converges, and the flat rule leaves it at 28 754 × 35 667 km.

The four "perigee 60–126 km high" transfer-orbit entries that used to sit here are also gone:
the perigee test in `planBurns` is two-sided, so an insertion that overshoots is trimmed at
apogee instead of being declared on target (see "Insertion accuracy"). Vulcan's two 90 %
break-ups were moved to `BEYOND_CAPABILITY` at the same time; the measured Δv does **not** put
them there — `ascentMargin` is +1 865 and +1 701 m/s and they break up with 2.7–2.9 km/s aboard
— and they are back in the defect table, together with `ariane64/iss/90` and `pslvxl/iss/90`,
which the new enforcement test found in the same condition.

### Insertion accuracy

Circular targets are met to a few kilometres. On a transfer (GTO) target the apogee lands within
75 km of 35 786 km (Proton-M's with a quarter of its payload 50 km low) and the plane within 0.1°, and the perigee — which the
ascent does not control, because cut-off happens when the osculating apoapsis reaches its target
wherever the vehicle happens to be — lands within −1 … +13 km of the 250 km reference across
every GTO row of the matrix that is an acceptance case (2026-12-24).

The spread was once six times that, and the fix was to stop one-sided testing rather than to
tune anything. `planBurns` only ever planned a perigee burn when the perigee was *low*
(`target.perigee > hIns + tol`), so an insertion that overshot was never corrected and was then
declared on target by a band wide enough to contain it: perigees up to 95 km high. The test is
two-sided now — the same burn at apogee with a retrograde impulse, which `desiredVelocity` could
always fly — and the four "perigee 60–126 km high" entries that used to sit in the defect table
are gone.

The acceptance band for a transfer perigee is **max(15 km, 5 %), two-sided**: 2.7× tighter than
the max(40 km, 15 %) it replaces, which had been widened until the measurement fitted inside it.
It is still looser than reality — Arianespace and ULA both quote GTO perigee dispersions of a
few kilometres — so it is a recorded limitation of the model, not a target. It stays wider than
the circular band for a reason that is physical rather than statistical: a trim at a GTO apogee
moves the perigee by about a kilometre per 0.1 m/s, so correcting 12 km is a burn the stack can
easily make but costs a whole 10½-hour revolution to reach, and the planner's band is set so it
does not spend one on an error the mission does not care about.

A **single-shot** ascent, which has no later burn to correct anything, is held to a quarter of
the acceptance band rather than to the band itself. Asking "is the orbit already the mission's?"
at the full band shuts the engine down the first instant the orbit is barely legal: the perigee
is still climbing at cut-off, so it stops at the low edge. Measured, that put Soyuz-2.1a's
flagship 200 km direct insertion at 190.4 × 200.1 km — inside a 10 km band by 395 m, 4 % of the
tolerance, while four places in the tree quoted it as "198 × 201". At a quarter of the band the
same flight cuts off at 198–200 × 202–203 km (25, 50 and 90 % of the payload), and the test asserts the *margin* rather than leaving
it to be discovered.

Narrowing the apoapsis-ceiling band (from 8 % of the insertion apoapsis to 8 % of the insertion
altitude, which would squeeze the pitch down earlier on a 2000 km transfer) was tried and
rejected: it fixes nothing in the matrix and turns Vulcan to the ISS plane at 50 % from a clean
insertion into a break-up at 52 kPa.


## 7. Launch geometry and windows

Inertial launch azimuth from spherical trigonometry: sin β = cos i / cos φ (northbound or
southbound solution); the rotating-frame azimuth corrects for the Earth's velocity. A site
cannot reach inclinations below its latitude directly (nor below its range-safety minimum),
so the ascent uses the lowest reachable inclination and a plane change is scheduled at
apogee. An ascent searched for a mission of Electron turns toward such a plane on the way up
(§5.3, "A plane nearer the equator than the pad").

**Which solution is flown** is decided by the site's range-safety corridor
(`launchDirection` in `src/physics/mission.ts`), evaluated at a 300 km reference orbit like
the site data itself. The solution whose heading lies inside the corridor is flown; when both
do, the site's own preference is kept (the southbound solution above 75° where the site flies
polar orbits southbound, the northbound one otherwise). The choice used to ignore the corridor
and fly north of east for everything up to 75°, so an ISS-plane launch from Wallops, Wenchang,
Tanegashima, Jiuquan, Sriharikota or Mahia, and every prograde launch from Vandenberg and
Taiyuan, left the pad across the land its corridor avoids — 80 site/orbit combinations, 38 of
them accepted fleet rows — while the verdict said the mission was ready. They now leave south
of east (Wallops to the ISS on 130° instead of 50°), and the launch windows are computed for
the same solution.

**Dogleg.** When neither heading is inside the corridor but one is within `DOGLEG_LIMIT_DEG`
(5°) of its edge, the ascent leaves on that edge and the closed-loop guidance yaws it into the
target plane once it is out of the dense air — the dogleg real launches fly. It opens the
sun-synchronous plane from Kourou (1.2°, as Vega-C flies it) and Tanegashima (1.9°, as H-IIA
does) and polar planes from Wenchang and Sriharikota (3.3°); Baikonur to a sun-synchronous
plane (8.6°) and PSLV's swing around Sri Lanka (11°) remain beyond it. The planner reports the
turn as `doglegDeg`, the setup panel shows it, and the extra steering is paid for in the Δv
budget like any other.

**A retrograde-only site.** Palmachim (roadmap C04) launches only west, over the Mediterranean,
because every other direction crosses a neighbour: its 280–300° window reaches 136.4–146.6°,
and the Ofeq satellites fly 141.7–143.5°. Its declared floor, 141.5°, is therefore itself
retrograde, where every other site's is prograde, and the two rules that fold a retrograde plane
onto its prograde twin (i → 180° − i) — the corridor's floor check and the ascent's choice of
inclination — take it as it stands for such a site (`retrogradeOnly`, src/physics/mission.ts,
true only where the declared minimum exceeds 90°). A prograde plane, a polar one or a
sun-synchronous one from Palmachim is below its floor; its `site` preset is the 141.5° plane.
Nothing changes for any other site. Palmachim, Yasny, Kapustin Yar and Svobodny are in the site
table for vehicles to come (Dnepr from Yasny first); their windows are derived from the
inclinations each has flown, with the sources in src/data/sites.ts.

The ascent produces RAAN = λ_site + θ − Δλ with sin u = sin φ / sin i and
tan Δλ = sin u cos i / cos u, where λ_site is taken 200 s after liftoff rather than at liftoff:
the plane of the orbit is fixed by the velocity vector, and for the first minutes that vector is
mostly vertical, so the plane is only really set once the horizontal speed dominates — by which
time the site has rotated 0.84° east. Measured against this model, the RAAN actually reached
from Baikonur, the Cape, Vostochny and Mahia sat 0.63–0.94° east of the RAAN computed at the
liftoff longitude; with the offset the residual is under 0.11°. Launch windows solve θ(t) for
the time when this RAAN equals the target RAAN (and therefore open 200 s earlier): the ISS plane
(reference RAAN at an epoch plus J2 regression, about −5°/day, so windows come ~20 min earlier
each day) or a sun-synchronous local time of the ascending node
(RAAN = α_sun + 15°/h × (LTAN − 12 h)).

The sun-synchronous inclination for a given size and shape of orbit is the one between 90° and
180° at which the node's averaged rate equals the mean Sun's, 360° in 365.2422 days, against the
equinox of date (`sunSyncByDrift`, src/astro/tools/drift.ts). The rate is J2's to the second order
(Brouwer 1959) and the other even zonals' to degree 20, with EGM2008's constants, and the general
precession is added to it. Launch and the Orbit section take the inclination from this one
function. It is 97.811° at 600 km. Until OE-9 step 2 the rate was J2's to the first order, which
gave 0.023° to 0.024° less from 400 to 2 000 km, 0.025° less at 200 km, and more above some 4 200 km (0.05° at
5 000 km). The highest orbit with an answer is 5 982 km, where it was 5 974 km.

## 8. Failures and debris

Failure injection is deterministic. The `random` mode seeds a Mulberry32 PRNG from the launch
epoch and the vehicle id, so the same mission configuration always injects the same failure at
the same mission time and a recorded flight replays identically; no physics code calls
`Math.random`.

The **structural placard** is a separate mechanism and is tested on every ascent step: a
vehicle whose dynamic pressure exceeds 1.15 × its quoted max-Q limit breaks up
(`evt.structuralFailure`). The `evt.maxQ` event is informational — it fires at the first local
maximum of q, which on a vehicle that flies a throttle bucket is a plateau — and testing the
placard only there used to let a lost trajectory fly at sixty times its limit and simply hit
the ground instead of breaking up, which made the `maxQ` field in `src/data/vehicles.ts` inert
on exactly the trajectories it exists for.

Failure injection modifies the active stage: engine-out reduces thrust by one engine's share,
thrust loss shuts the stage down, premature separation drops it, a stuck fairing keeps its
mass, range safety terminates the flight. A vehicle falling back through 100 km without
propulsion triggers a range-safety termination. Three failures that crewed R-7s really met are
modes of their own (G06): a fire on the pad (`padFire`, at its time, down to T−10 s), a strap-on
striking the core as it separates (`boosterCollision`, the vehicle out of control 3 s later) and
a stage separation that half-fails (`stagingFailure`, at the separation of the chosen stage, out
of control 6 s later); on a crewed Soyuz each sets off the escape of §8.3, on anything else it
loses the vehicle. `launchAbort` fires a crewed Soyuz's escape at its time.

Separated boosters, stages and fairing halves are propagated individually with gravity and
drag until impact (reported with latitude/longitude) or, if they end up above a 120 km perigee,
kept as orbital debris. Each flies with its own blunt-body drag coefficient (§3), not the
slender ascent curve. Recovered boosters fly the entry and landing burns described above and
report a landing when they touch down below 12 m/s; a stage flown to a target flies the
boostback and burns of §8.1.

A body can also fly itself (`DebrisFlight`, src/physics/sim/debris.ts; C01: Vostok-1's, §13.6):
its own integrator and its own clock from the instant it was let go, stepped by the tracker before
the generic debris, its events stamped with their own times, and the bodies it lets go of on the
way queued and flown from their own instant once the list has been walked. On the ground it turns
with the Earth whatever came of it. *Burn-up* is one such flight, and opt-in
(src/physics/sim/entry-heating.ts): nothing else is heated. It is done as NASA's DAS and ORSAT
and ESA's DRAMA do it. The body breaks up at their conventional 78 km (a convention of the tools,
not a measurement). Each piece is then a lump of one material (aluminium, steel, titanium, roughly
as the tools' tables give them) that takes in a quarter of the stagnation-point flux over its
surface (an estimate: Lees's distribution over a sphere's front half). The flux is Sutton and
Graves's k√(ρ/rₙ)v³ (NASA TR R-376, 1971), capped by the free-molecular ½ρv³. The piece radiates
εσT⁴, warms to its melting point, and then melts away at its heat of fusion, keeping its shape so
that its surface goes as its mass to the 2/3 (the meteor-ablation rule). Below 0.5 kg it has
burned up; a piece that slows down first reaches the ground. Neither outcome raises
`evt.stageImpact`.

### 8.1 Flying a stage back to a target

A recovery plan (`MissionConfig.recoveryPlan`, `src/types.ts`) names where each recovered body
goes: a **landing zone** near the launch site (`src/data/landing-zones.ts`: Landing Zones 1 and 2
at Cape Canaveral, 86 m pads about 300 m apart, 9 km south of SLC-40 and 15 km south of LC-39A;
the Starbase launch tower, whose arms catch Super Heavy) or a **drone ship**; a body can also be
flown **downrange**, the original model above with no target, or **expended**. Without a plan
every recovered body is flown downrange, unchanged. A plan changes the propellant reserve too: a
body flown back to a landing zone keeps the vehicle's `returnReserve` (15 % for Falcon 9 and
Falcon Heavy; 13 % is the least that lands Bandwagon-1 on LZ-1 in the point-mass model, and 15 %
touches down with 9.6 t left; Arabsat-6A's side boosters need the 15 %: from LC-39A 14 % brings
them down 145 and 182 m from their pads and 13 % some 600 m), a downrange body keeps
`recoveryReserve`, a drone-ship body `recoveryReserve` or, a lone first stage, what its return
needs (`droneShipReserve`, §13.5; 7.6 % on an ascent searched for Falcon 9, `RECOVERY_LEFT`), and a body the plan expends, or leaves out, holds nothing back.

The plan is checked with the rest of the configuration (`validateConfigInput`): a landing zone has
to be one the flight's site can reach, a pad or a drone ship's deck needs a stage with legs, and
a tower's arms take only a stage without them (Super Heavy). The mission panel offers each
recoverable stage the choices its site and its hardware allow, and the WebMCP
`configure_mission` tool takes the same plan (`recoveryPlan`; `list_missions` lists the zones).

The guidance is one piece, `src/physics/sim/return-guidance.ts`, shared by both flight models:

- **Prediction.** Where the stage comes down is a point-mass integration from its present state:
  gravity (with J2 when the rigid body is flying, which has it), blunt-body drag in the rotating
  atmosphere, the entry burn the stage is going to fly, and the landing burn — the prediction
  ends where that burn has stopped the stage, because a retrograde landing burn brakes the
  horizontal velocity too and a purely ballistic point is hundreds of metres from where the
  stage really stops. The integration steps onto the entry burn's 70 km ceiling instead of
  across it and ends each burn on its target speed or on its 25 km floor, so the prediction does not jump from one
  evaluation to the next. Until 2026-12-25 a burn that reached the floor ended on the first whole step below it, up to 1 s late
  in the prediction and 0.5 s in the flight, and the landing point jumped by 500 m.
- **Boostback.** After separation the stage turns round and burns back. The burn's direction
  solves J·Δv = −miss, with J the 2 × 2 sensitivity of the landing point (east, north) to the
  stage's east and north velocity, by finite differences of the prediction, re-evaluated every
  half second and every tenth of a second in the final trim on the centre engine. The solve is
  deliberately horizontal: the full 2 × 3 minimum-norm answer also uses the vertical velocity,
  and the cheapest way to shorten a flight is then to thrust at the ground. Before the
  boostback is finished, the prediction assumes the propellant it will leave (the rocket
  equation on the velocity it still needs), not a full tank for the entry burn.
- **Entry burn.** A returning stage crosses 70 km slower than a downrange one, so its burn
  waits armed until the airspeed is over its target (550 m/s for a return to the launch site)
  and leans up to 15° off retrograde to trim the landing point, over the time left to its target speed or to its floor,
  whichever comes first. A stage bound for a drone ship
  (roadmap C01) spends what it carries above its landing reserve: the target is the airspeed at
  70 km (from the stage's energy at separation) less three quarters of that propellant's ideal
  Δv, held between 550 m/s and 1.4 km/s, and the ship is stationed on the descent that burn
  gives. The fixed 1.4 km/s it replaces left a lone Falcon 9 first stage off Demo-2's steep
  ascent (13 t to 51.6°) coming through 3 km at nearly 300 m/s sideways with 30 t unburnt, past
  what its landing burn could take off; it now lands on the deck at T+550 s in six-DOF (the real
  booster at T+9:22, 562 s; NASA Demo-2 launch timeline) with 6 t left. Falcon Heavy's core
  (Arabsat-6A) still lands (tests/heavy/falcon-heavy-returns.test.ts).
- **Landing burn.** A constant deceleration to 2 m/s at the pad, lit at the drag-aware braking
  height, with the zero-effort-miss divert of Ebrahimi, Bahrami and Roshanian (2008) in the
  horizontal plane, a = 6·Δr/t² − 4·v/t, leaning up to 20°, or as far as the stage's path lies off the vertical when the burn
  lights if that is more (`landingLean`): the prediction flies the burn straight back along the path.

The point-mass stage flies these directly: it turns at 10 °/s, burns three engines on the
boostback and one on its trim. The rigid stage (`src/physics/rigid/debris-runtime.ts`) flies
them with its own actuators:

- it **turns round on its centre engine's gimbal** at the lowest thrust: the model's cold-gas
  thrusters (an estimate, 200 N a nozzle) cannot turn a 60 t stage in the time a boostback has,
  and it keeps them for the coast, where its pointing is rationed to the gas left
  (`fuelAwareCoastRates`);
- a stage bound for a drone ship turns straight after separation to the attitude it will need
  at the top of its entry burn and coasts there; the ship is stationed on the trajectory that
  turn leaves it on. Falcon Heavy's core spends its cold gas on the ascent and could not turn
  during its coast at all;
- an entry burn that finds the stage pointing more than 15° off lights the centre engine alone
  to turn it before the other two;
- **the grid fins steer**. They are control surfaces (`src/physics/rigid/surfaces.ts`): each
  deflects ±20° at 30 °/s, and its deflection adds q·S·C_Nα·δ of lift at the top of the stage.
  The fixed fins of the detached aerodynamic table leave a base-first stage slightly unstable
  at zero angle of attack — it trims at about 3.4° — and that trim's lift carried a stage 600 m
  past its pad through the dense air. The steerable fins hold the angle, and the guidance leans
  the stage so that its own lift moves the landing point onto the target (the body is pushed
  against the side its top leans to);
- a landing burn that would not have time to divert a large miss lights early on three engines
  and hands over to the centre engine once one can carry it; the centre engine then finishes
  with the original terminal coast and single restart (`TERMINAL_RESTART`).

A touchdown within the pad's radius (43 m; a drone ship's deck, 30 m) is a landing on the
target (`evt.boosterLandedZone`, `evt.boosterLandedShip`); a soft touchdown off a pad is a
landing beside it, and off a ship's deck is the sea.

**The tower catch.** Super Heavy flies back to the Starbase launch tower, whose arms take it by
the catch pins below its grid fins. The catch point is the pad itself, over the launch mount,
with the booster's base 13 m above the launch mount it lifted off from — the level every
height at the pad is measured from, some 33 m over the ground — and the pins about 110 m over
the ground (an estimate — the catch height is not published). The landing burn stops on that height instead of the ground, aiming at 1 m/s, and
the arms close when the base reaches it within 4 m of the tower's catch point, falling at no
more than 3 m/s, sliding at no more than 2 m/s, and — in six-DOF — tilted no more than 5° and
turning no faster than 3 °/s (all estimates); caught, the booster stays in the arms
(`evt.boosterCaught`). Too fast, it hits them; outside the envelope it falls past them, and a
booster with no legs does not land on the ground. Two things the catch needed that a pad does
not:

- **A burn that can hover.** Super Heavy's three inner Raptors at their lowest thrust are
  heavier than the empty booster (2.76 MN against 2.45 MN), so the burn would coast blind to a
  single restart — the Falcon stage's answer — and drift out of the arms' envelope with no
  thrust to steer. It flies the end of the burn on as many of the three as the thrust asked for
  allows (two, then one), switching only when the lit set can no longer fly it.
- **An upright arrival.** The divert aims to be over the target three seconds before touchdown
  and its lean fades out over those seconds, and it is solved over no less than eight seconds:
  the zero-effort-miss gains grow as 1/t², and asked to finish in a second or two they outran the
  attitude loop that has to lean the stage, which then oscillated to 19° over the arms.

Super Heavy boosts back on its inner thirteen engines and turns on the inner three. Flown back
to the tower it keeps 11 % of its propellant (`returnReserve`): 8 % is the least the arms catch
it with in the point-mass model, and 11 % is caught with 33 t left. Measured (tests/recovery-return.test.ts,
tests/rigid-return.test.ts, tests/heavy/falcon-heavy-returns.test.ts):

| Flight | Model | Body | Miss |
|---|---|---|---|
| Falcon 9, Bandwagon-1 (1.3 t, 590 km, 45.4°) | point mass | first stage → LZ-1 | 3 m |
| | six-DOF | first stage → LZ-1 | 3 m |
| Falcon Heavy, Arabsat-6A (6.465 t, GTO) | point mass | side boosters → LZ-1, LZ-2 | 3 m, 2 m |
| | | core → drone ship, 1,193 km downrange | 5 m |
| | six-DOF | side boosters → LZ-1, LZ-2 | 3 m, 2 m |
| | | core → drone ship, 1,267 km downrange | 2 m |
| Starship (15.6 t, 500 km) | point mass | Super Heavy → tower | 1 m, caught |
| | six-DOF | Super Heavy → tower | 2 m, caught |

The rows were measured on 2026-12-24, on the ascents the whole-burn plan flies (§5.1), to the metre, and the core's in the point mass again on
2026-12-25. Falcon Heavy's are of 2026-12-31. Those before them, on the published first-stage masses (VALIDATION.md, F11), missed by 0.0 to 2.1 m.

These are flights in calm air. The prediction knows no wind, and in six-DOF the crosswind and the shear the app offers put most returns off their mark, before 2026-12-25
as after: Falcon 9 comes down 50 m from LZ-1 at 16 m/s in the shear and 32 m from the centre of its ship in the crosswind, one of Arabsat-6A's side boosters breaks
on its pad in the crosswind, and Falcon Heavy's core missed its ship by 95 to 286 m in all five flights tried.

The drone ship ends up 1,193 km downrange in the point mass, where Of Course I Still Love You was 967 km out for the
real flight: the core parts at 108 km and is thrown higher than flown. The ascents before the plan put it 930 km out.

A stage that has landed or been caught is no longer integrated, but it stays in the state: it
turns with the Earth from then on (position, velocity ω × r, and in six-DOF its attitude and
a body rate of exactly the Earth's), so the booster on its pad, on the drone ship's deck or in
the tower's arms stays where it came down for the rest of the flight instead of hanging in
inertial space while the ground rotates out from under it.

### 8.2 A suborbital target and the ship that flies itself home

Starship's test flights do not reach orbit. Flight 5 (13 October 2024) cut its ship off on a
213 × −15 km trajectory at 26.2° — the perigee is under the ground, so no deorbit burn is needed
— and the ship came back down belly first an hour later and splashed down in the Indian Ocean
off Western Australia. An orbit with `suborbital: true` (`OrbitSpec.suborbital`) asks for
exactly that (src/physics/mission.ts, src/physics/sim/ascent.ts, src/physics/sim/ship-descent.ts).
It is offered for a vehicle whose upper stage flies itself home — one with flaps, Starship —
with the perigee between −1000 and 0 km, and a test flight may carry no payload at all (the
mission panel's "Suborbital test flight" option, WebMCP's `suborbital`). A payload stays aboard
and comes down with the ship: the 30 t kept for landing still sets down a ship carrying 60 t in
the point-mass model, and 30 t in six-DOF, which then comes down further east (13°S 120°E). At
60 t the six-DOF ship is lost: its centre of mass further forward, the flaps hold a shallower
entry whose lift carries it back out of the air, and it comes in again half an hour later at
Mach 16 at 30 km, far too steep to fly home. There is no entry guidance that would steer the
lift down; the pre-flight verdict warns above 30 t (`SHIP_RETURN_VERIFIED_PAYLOAD`).

**Cut-off.** A suborbital target has no burns after the ascent. The ascent is aimed at
`SUBORBITAL_CUTOFF_ALTITUDE`, 150 km, where Starship's ship shuts down, and it is cut off still
climbing: in the last minute, or within 10 km of that height, the last stage holds the target
ellipse's flight-path angle at the height it is at, the climb rate growing with the horizontal
speed (`AscentGuidance`, `SuborbitalAim`). The cut-off comes when the periapsis — with the
tail-off counted — has risen to the target's, and the flight is judged there, on the osculating
apsides (`evt.suborbitalTarget`). Cutting off at the apogee instead puts the whole coast a
quarter of a revolution short, and Flight 5's splashdown in the Atlantic.

**The ship's return** is five phases, flown the same way in both models (`ShipDescent`):

1. *Coast.* The ship turns to its entry attitude — belly (+Z, the heat-shield side) to the flight
   path, nose 70° above it — on its cold-gas thrusters and holds it (six-DOF: held-coast steps,
   as an orbital coast). Thirty seconds after the cut-off it vents its main tanks and keeps
   30 t (`SHIP_LANDING_PROPELLANT`) in its header tanks, the liquid oxygen one in the nose.
2. *Entry*, from 120 km, belly first at an angle of attack easing from 70° hypersonic to 80° once
   subsonic, with the lift of the tilted belly pointed up.
3. *Belly flop*, subsonic, falling at about 85 m/s.
4. *Flip* at about a kilometre (`flipHeight`): the three sea-level Raptors light at their least
   and swing the ship upright in about eight seconds.
5. *Landing burn*: a constant deceleration that reaches the water at 1.5 m/s, on two or three
   of those engines, leaning up to 30° to take out the fifty-odd metres a second of sideways
   speed the flip's own thrust leaves, and upright for the last three seconds. One engine is lit
   alone only to settle the last metres: it sits off the axis, where its gimbal cannot pitch the
   ship without rolling it too, and two at their least still lift the ship.

A splashdown slower than 6 m/s down and 5 m/s across, leaning under 15°, is intact
(`evt.shipSplashdown`); anything else breaks the ship up (`evt.shipImpact`). Either way the flight
is `landed` and the clock runs on with the ship on the water.

**The six-DOF ship.** Belly first is what its aerodynamic table is built for
(`shipDescentAeroTable`): a 9 m tube under a 1.3-diameter ogive, the crossflow acting on the
planform (the tube and two thirds of the nose's side, centred a little behind the middle) and a
small slender-body lift on the ogive. At 70° that gives a lift of about a third of the drag. The
four flaps are control surfaces (`shipFlapSurfaces`): drag plates hinged along the hull 65° either
side of the belly, 18 m² forward and 32 m² aft, whose force grows with the square of the stream
meeting their face and is never negative — folded they make none, fully out their whole drag —
and the control works about a half-open trim. Fore against aft pitches the ship, one side
against the other rolls it, and the diagonal pairs yaw it with the outward part of their push.
With the landing propellant in the header tanks the centre of mass sits at 47 % of the length,
and the flaps hold 70° hypersonic at about 30° of their 34° either way; at the belly flop they
use 10°. The flip and the landing burn fly with twice the usual share of the gimbals' spare
authority (`ControlGains.authorityShare`), and with the roll left free.

Measured on Flight 5 (tests/ship-descent.test.ts, tests/heavy/starship-flight5.test.ts):

| | Point mass | Six-DOF | Flight 5 |
|---|---|---|---|
| Cut-off | T+7:52, 210 × −14 km | T+7:58, 211 × −15 km | ≈ T+8:30 |
| Entry interface (120 km) | T+41:25 | T+39:42 | ≈ T+47 |
| Peak dynamic pressure on entry | 9.6 kPa | 8.3 kPa | — |
| Flip | 1.12 km | 1.06 km | ≈ 1 km |
| Splashdown | T+61:00, 22.8°S 93.3°E, 1.5 m/s | T+59:00, 24.5°S 83.6°E, 1.6 m/s, 2° | T+1:05:40, off Western Australia |

The model comes down about six minutes early and 15–25° of longitude short of the real splashdown.
The trajectory is nearly tangent to the top of the air, so where it meets it moves a long way
for small differences: the published apsides are presumably not osculating Kepler elements at
the cut-off, and six-DOF's J2 alone moves the entry by about a minute.

Orbital debris is Kepler-propagated for speed, but the classification has to stay true: the
perigee is re-checked every step and an object that can no longer stay up is handed back to the
drag path. The spent launcher stage released at payload separation takes its outcome from the
orbit it is actually left in rather than being stamped `orbit` unconditionally — off a marginal
ascent that stamp propagated it on a Kepler arc straight through the planet, for ever.

**Ground reference.** Impact, altitude-above-ground and debris touchdown use the launch site's
elevation only near the pad and the landing zone, fading to the mean sphere over the first few
hundred kilometres downrange. Using the pad's elevation as the ground everywhere had a booster
1500 km downrange of Vostochny landing 250 m up, and it grows with the inland Chinese sites
(Jiuquan ~1000 m, Taiyuan ~1500 m).

### 8.3 A crewed launch's escape (roadmap G06)

A crewed Soyuz-2.1a carries the escape system (САС) from the countdown until its spacecraft is in
orbit or has left the rocket. It fires on its own when a failure is losing the rocket with the
crew on it — immediately on a total loss of thrust or a premature separation, and wherever the
flight would otherwise be ended as lost (a structural or bending failure, range safety, a fire on
the pad, a strap-on collision, a separation failure) — on the `launchAbort` failure, and on the
Engineer mode's ABORT button. From the command on, the simulation's state is the escaping body
and its status `abort`; the rocket left behind is debris, broken up where it was when it is being
lost. The flight ends with the crew at rest, status `landed`. Code: src/physics/rigid/escape.ts
(the bodies), src/physics/sim/abort.ts (the hand-over).

| Time of the abort | Way out | What flies |
|---|---|---|
| Countdown to T+113.5 s | The tower's main motor, with its control motor pushing the tower's top sideways | The head section: tower, upper fairing, orbital and descent modules (7 170 kg) |
| T+113.5 s to the fairing's jettison (T+153.3 s) | The fairing's four motors (РДГ 860М), as on MS-10 | The head section without the tower |
| After the fairing | The spacecraft released from the rocket on springs | Service, descent and orbital modules together |

Every body is a rigid body integrated like the rocket (RK4, J2 gravity, 5–20 ms steps) with the
motors as forces at their stations and a low-order aerodynamic model: axial drag against Mach, a
normal force at a centre of pressure, crossflow drag at large angles, damping. The head section's
lattice fins open 2.5 s after the command; closed, its centre of pressure is 0.4 m ahead of its
centre of mass, open, 1.0 m behind. The descent module is released at the top of the climb or
14 s after a tower abort, 8 s after a fairing abort, 10 s after a separation, and moves clear
at 2 m/s: out of the fairing's bottom, or away from the orbital and service modules. It is flown heat shield first (its own axes: +x out of the shield), stable
with its pressure acting through the shield's centre of curvature 1.3 m behind its CG, and
symmetric, so its entry is ballistic, without lift — as 18a's and MS-10's were.

Parachutes pull at the riser point on the module's top, against the air: the drogue (24 m²,
C<sub>D</sub> 0.6) opens below 10.5 km and 260 m/s for 16 s; the main (1 000 m², C<sub>D</sub> 0.8)
below 7.5 km, reefed to 8 % for 4 s, then opening over 4 s. Released below 3 km the module
skips the drogue and opens the main 1 s later. The heat shield (90 kg) is dropped 12 s after the
main is open; 1 m above the ground the six soft-landing motors give 105 kN for 0.25 s. The crew's
g is the specific force on the body carrying them, and its peak is kept.

| Quantity | Value | Source |
|---|---|---|
| Head section with the tower | 7 170 kg | Sum of the parts in `src/physics/rigid/escape.ts`: tower 1 740, fairing 1 180, orbital module 1 300, descent module 2 950 kg (the propellants are added back in, so the tower's 800 and the fairing's 176 are counted in full) |
| Crewed fairing (11S517A3); head with the tower | 3.0 m × 9.5 m; 15.5 m (the tower 6.0 m above the nose) | Arianespace, Soyuz CSG User's Manual (2012), Table A5-1, the lengths read off the drawing (estimate) and the diameter the cargo fairing's; the tower's split into truss, motor and cap is an estimate |
| Descent module; orbital module | 2 950 kg, 2.17 m; 1 300 kg | Soyuz MS data (en.wikipedia), GCTC |
| Upper fairing, which leaves with the crew | 1 180 kg, from 3.5 m above the fairing's base | estimate: its shell above the joint (63 %) of the crewed fairing's 1 645 kg, with the motors and the fins |
| Tower's main motor | 1.05 MN for 1.55 s, 800 kg of propellant, Isp 218 s | the 14–17 g of T-10-1's Soyuz-T system; KTRV gives today's ДУ САС 855М 1 930 kg, about 4 s, 45–73 tf, not yet flown here |
| Control motor | 4 kN for 1.6 s, at the tower's top | estimate |
| Fairing motors (four РДГ 860М) | 135 kN together, in two pairs 0.32 s apart, for about 3 s; 0.40 MN·s, 176 kg | KTRV: 56 kg each, about 3 s, 2.4–4.5 tf each (flown at 3.45); SoyCOM for the pairs; the propellant is that impulse at 230 s (estimate). Was 280 kN for 2.6 s, twice the impulse |
| Tower jettison, fairing jettison | T+113.5 s, T+153.3 s | Soyuz MS-21 to MS-27 as flown (113.45–113.70 s; 153.33 s, russianspaceweb) |
| Main parachute, drogue | 1 000 m², 24 m² (16–25 m² quoted) | ESA, RussianSpaceWeb |
| Descent rate on the main | 7.2 m/s | ESA |
| Soft landing | at about 1 m, down at 1.5 m/s | ESA, GCTC |
| Fin effect, aerodynamic coefficients, release times, heat-shield mass | | estimates |

Flown in six-DOF (tests/launch-abort.test.ts, tests/heavy/soyuz-aborts.test.ts), against the
three aborts the escape system has flown:

| | Model | Flight |
|---|---|---|
| **T-10-1** (pad fire, 1983) | 15.5 g; apogee 1.7 km; down 0.7 km from the pad 3.6 min after the abort | 14–17 g; 1.2–2 km; about 4 km away, 5 min 13 s (at night, in wind) |
| **MS-10** (strap-on collision, 2018) | abort at T+121.4 s in the fairing mode, at 49.2 km and 1.72 km/s, climbing at 30°; apogee 92 km; 7.6 g; down 397 km downrange at 47.53°N 67.98°E | T+121.57 s at about 47–50 km; 93 km; 6.7 g on entry; 402 km, 47.59°N 68.01°E |
| **18a** (separation failure, 1975) | abort at T+293.7 s in the separation mode; apogee 178 km; 17.6 g; down 1 621 km downrange at 51.10°N 83.97°E | T+295 s; 192 km; 18–21 g; 1 574 km, 50.83°N 83.42°E |

Re-measured 2026-12-25 on the crewed programme in its own frame (VALIDATION.md §3), which leaves the strap-ons 1 km
lower and 3° flatter and climbs faster at the core's separation. Neither abort is a fit target.

- **MS-10 comes within 1 km of its apogee**, where it was 9 km high (102 km), and lands 7 km from the flown point. The strap-on that struck the core
  tore its tail section off (Roscosmos, 1 November 2018), so the core makes no thrust from the
  strike, and the abort comes 3.57 s later, as the Roscosmos timeline has it (118 → 121.57 s). The
  fairing motors are KTRV's. MS-10 flew a Soyuz-FG, whose tower went at 42 km (T+114.16 s). The head's mass was looked at for the 9 km and is not the
  cause: a lighter head gets more from the motors and climbs higher, and the 4.2–4.5 t sometimes quoted is the orbital and descent modules alone, not what
  the motors pull (about 5.4 t here, the upper fairing with them).
- **18a comes out 14 km low** (23 km before) and 49 km from the flown point, beyond it, where it came down 43 km short of it. The core separates on the hot-staged cyclogram,
  and Blok I burns until the abort, 6 s after the half-failed separation. This 2.1a separates its
  core at 157 km climbing at 7°; SoyCOM's Soyuz-FG is at 168 km and about 6° at GK-2. The 1975
  rocket was an 11A511 whose Blok I spent seconds pushing the core it could not shed, a failure
  the model does not fly.

T-10-1's crew came down farther away, in wind this model does not fly, and after a longer flight:
at the model's 7.2 m/s its 5 min 13 s would need an apogee near 2 km; the model's head section,
3.0 m across since this pass (it was as wide as the 4.11 m fairing), climbs to 1.7 km. Its tower
is still the Soyuz-T system that T-10-1 flew, chosen for its 14–17 g; today's ДУ САС 855М is
KTRV's 45–73 tf for about 4 s, which the model does not yet fly.

**The load on the crew** (`src/physics/crew-limits.ts`). At the landing the flight says which published
limit the crew's loads kept within. It is the upper +Gx limit, from back to chest, for a seated crew of
NASA-STD-3001 Volume 2, Revision F (14 July 2026), Table 6.5-1: for a crew that is not deconditioned
(186 m/s² for 0.5 s, 157 for 5 s, 73.5 for 300 s) and for an emergency (373 m/s² for 0.5 s, 86.3 for 120 s,
73.5 for 300 s, 49 for 1 200 s), its points joined by straight lines on logarithmic scales as its Figure
6.5-2 draws them. For each level, 0.25 % apart, the longest unbroken time at or above it is held against the
time allowed; peaks under half a second are outside the standard. The standard judges each axis on its own,
so what is held to these limits is the part of the load along the body's axis, the way the couches face the
escape motor's push and the entry. The part square to it, from the side or along the spine, has a limit of its
own. The other way, from chest to back, the air slows the head section at 5.4 g at most, and above 4 g for half a
second; the standard's own limit there is far above that (216 m/s² for 0.5 s, 147 for 5 s), and the load is held to
the same two. The figures below are for calm air, in six-DOF, the way this rocket flies unless the point mass is chosen.

- **Aborts on the tower from about T+12 to T+103 s.** As the motor burns out the head section turns away from the
  air flow, by 17° to 48° up to T+45 s and by more than 60° from about T+50 s, and part of the load comes from
  the side or along the spine: at T+60 s 12 g from back to chest while the motor burns, then 17.6 g square to it.
  The standard's limits there are far lower (29.4 m/s² for half a second sideways on a normal flight, Table 6.5-2;
  81.4 and 58.8 along the spine, Table 6.5-3). Which way the crew lies about the rocket's axis is not modelled, so
  where the load square to the axis lasts longer than the sideways limit allows the flight says that, and names no
  limit. The swing rests on the head section's estimated aerodynamics.
- **The other aborts** up to T+275 s, the pad fire with them, keep within the limit for a normal flight (16.9 g
  at most; the tower's 14 to 16 g lasts a second and a half).
- **From about T+280 to T+495 s** the entry passes the normal limit (15 to 21 g for seconds) and keeps within the
  emergency's, by 3 % of the time allowed where it is closest, about T+440 s. In the point mass, whose ascent is a little
  different, aborts from about T+420 to T+440 s pass that limit too, by up to 1.4 %, and the flight says that it is
  above. The last aborts before orbit, from T+500 s, are back within the normal limit (14 g and less).

It is a limit for a designer: it does not say that a crew is hurt or unhurt. Until 29 December 2026 the event
said "the crew is safe" at every landing.

Limits: the fairing motors, the control motor, the fins' effect and the aerodynamics are
estimates; the descent module flies a ballistic entry after every abort; the rocket left behind
is point-mass debris; one calm flight of each is measured.

## 9. Orbit propagation

### 9.1 After the final burn

After the final burn the spacecraft is propagated numerically with J2 and upper-atmosphere
drag (ballistic area ≈ 1 % of mass in m²). Nodal precession and slow decay are visible on the
orbital map and in the RAAN/altitude readouts under high time warp.

### 9.2 A flight to the station (roadmap G07)

A Soyuz-2.1a carrying the crewed spacecraft (a Soyuz MS) to the ISS orbit with a rendezvous
profile flies on from the insertion to the station and docks; the profiles and the approach are
those Soyuz MS and Progress MS share. Code:
src/physics/rendezvous/ (station, profiles, plan, targeting, ports) and
src/physics/sim/rendezvous.ts (the flight).

**Insertion.** Soyuz-2.1a gives a Soyuz MS 200 ± 2 × 242 ± 5 km (MS-17, separation at T+8:49 near perigee) and a
Progress MS 193 ± 2 × 240 ± 7 km. These are heights above the Earth's surface, which at 51.6°, where the
orbit has its perigee and its apogee, is 13 km under the equatorial radius the elements here are measured from (§1). So the
ascent aims at 187 × 229 and 180 × 227 km (`RENDEZVOUS_INSERTION`, `CARGO_INSERTION`). The published periods agree: 88.63 to
88.65 min on Soyuz MS-14 to MS-21 and 88.54 on Progress MS, where these orbits have 88.66 and 88.57, and 200 × 242 and
193 × 240 km above the equatorial radius 88.92 and 88.83. Until 2026-12-25 the ascent was aimed there, 13 km too high. The model cuts
off at T+8:43 in 187 × 227 km, 200 km above the surface. The stage's tail-off impulse, which the cut-off is judged with,
is given to the spacecraft before it separates.

**The station** is a reference orbit, not a live TLE: a circle at 418 km in the spacecraft's
own plane at arrival (the ISS flies 413 × 422 km, 51.64°), integrated under the same J2 gravity
as the spacecraft (drag left out for both; the ISS loses 50–100 m a day). Its phase is set
from the plan: the nominal plan is flown forward from the actual separation, the station is
placed ahead of the spacecraft's arrival by the aim point's distance and flown back to the
separation. That is what flight control does with the station's reboosts in the weeks before
each launch ("two reboosts to set up a 15-degree phasing" before Progress MS-08), and it
makes every profile the nominal one for the flight actually flown. The phase that results is
checked against the windows the profiles are flown in:

| Profile | Station ahead at separation, model | Flown window |
|---|---|---|
| Two-orbit | 12.7° | 12–18° (lozga.livejournal.com), "10–15°" (Roscosmos, 2026) |
| Four-orbit | 29.4° | 18–40° |
| Two-day | 330° | 240°–360°–30°, best near 270° (SoyCOM) |

**The burns.** Each profile is the burn sequence of a flight that flew it, at that flight's
times after separation (each burn's centre) and with its phasing burns' sizes, posigrade along
the horizontal. Only the last two are solved: the transfer, which arrives at the aim point's
height level (at an apsis) half a transfer later — Newton on the J2 coast for the nominal plan,
and in flight a shot at the aim point's position (Newton on a finite-difference Jacobian, no
Keplerian Lambert solution trusted); and the braking burn at the aim point, which leaves the
spacecraft closing on the station at 4 m/s. The two-day profile's first-day trim (nominally
2 m/s posigrade) is solved in flight by secant so that the station's lead at the transfer is
the plan's, over a coast that includes the phasing burn still to come. Every impulse is solved
at the centre of its finite burn; the burns are flown on the main engine (СКД) at 2 950 N.

| Two-orbit | Model (MET, Δv) | Soyuz MS-28, 27 Nov 2025 (RussianSpaceWeb) |
|---|---|---|
| DV1 | 0:33.9, 22.0 m/s | ≈0:34, 22 m/s |
| DV2 (first rendezvous burn) | 1:05.6, 50.9 m/s | 1:05:38, 50.85 m/s (473.7 km from the ISS; model 419 km) |
| DV3 (transfer) | 1:55.5, 44.9 m/s | 1:55:49, 30.83 m/s (50.5 km; model 73 km) |
| Braking at the aim point | 2:42.5, 2.09 km, 9.2 m/s | 2:39:58, 2.27 km, 5.35 m/s, then 5.06 and 1.35 m/s on the thrusters |
| Flyaround, stationkeeping, final | 2:51.4, 2:58.6, 3:01.6 | 2:50, 2:56, 2:59 |
| Contact | **3:12:04** at Rassvet | **3:10:33** at Rassvet (MS-17: 3:03:38) |
| Hooks closed | 3:25:04 (13 min) | about 13 min after contact |

| | Four-orbit: model | Soyuz TMA-19M, 15 Dec 2015 (Spaceflight Now) | Two-day: model | Soyuz MS-01, 7 Jul 2016 (Spaceflight Now) |
|---|---|---|---|---|
| Phasing | 28.5, 23.6, 12.3, 5.8, 8.5 m/s | 28.54, 23.57, 12.262, 5.798, 8.505 m/s | 21.6, 22.5 m/s; trim 2.0 m/s at 1 d 00:43; 24.0 m/s | 21.63, 22.55 m/s; 2.00 m/s at 1 d 00:43; 24.029 m/s |
| Transfer | 25.5 m/s at 5:05.2 | 20.797 m/s at 5:05:17 | 35.9 m/s | 32.203 m/s |
| Braking | 13.6 m/s | 6.985 + 6.008 + 2.004 m/s | 10.6 m/s | 5.519 + 5.868 + 1.441 m/s |
| All the burns | 117.8 m/s | 114.5 m/s | 116.7 m/s | 115.2 m/s |
| Contact | **6:21:58** | **6:20:59** | **2 d 02:37** | **2 d 02:35** |

The model's split between the two-orbit transfer and its braking differs from MS-28's (45 +
9 m/s against 31 + 12 m/s) because it brings the spacecraft to the aim point level, where
MS-28 arrived still closing. The whole two-orbit flight costs
127.0 m/s, the sum of the four burns in the table above, against MS-28's 115.4; `tests/rendezvous.test.ts` bounds the total between 95 and 135 m/s.
Starting 13 km lower (2026-12-25) moved the model's totals from 120.8, 110.0 and 112.2 m/s to 127.0, 117.8 and 116.7 on the two-orbit, four-orbit and two-day
flights: away from the flown figure on the first and nearer to it on the other two. The two-orbit's station is now inside both published windows, where it was 0.8° short of the first.

**The approach (Kurs)** is flown in six degrees of freedom: the spacecraft is a rigid body
(RK4, J2) whose attitude is held by the thrusters' torque and whose translation asks for a
velocity relative to the station's rotating frame, within what the thrusters give.

| Phase | Model | Flight (SoyCOM, RSW, SFN) |
|---|---|---|
| Approach | from the aim point (2.2 km behind and 1 km below) to 400 m off the port, at up to 4 m/s, braking at 0.012 m/s² | 2.27 km to 400 m in about 10 min |
| Flyaround | from 400 m to the stationkeeping point on the port's axis, turning at 0.0024 rad/s (at least 5 min) | from 400 m (range rate 2–2.5 m/s) to 150 m (0); about 6 min, 50° of arc |
| Stationkeeping | 150 m from the port (probe to port), held 3 min | 100–200 m; 3–6 min |
| Final approach | along the port's axis at 0.12 + 0.002 × distance m/s, at most 0.5 m/s | about 11 min; 0.25 m/s; 0.1 m/s at contact |
| Capture | 0.1–0.35 m/s closing, ≤ 0.1 m/s across, ≤ 0.34 m off the axis, ≤ 7° pitch/yaw, ≤ 10° roll, ≤ 0.6 °/s | the docking system's limits (SoyCOM) |
| Missed contact | back to the stationkeeping point, one more try, then the docking is called off | |
| Hooks | 13 min from contact to docked | about 13 min |

| Spacecraft | Value | Source |
|---|---|---|
| Main engine (СКД, S5.80) | 2 950 N, Isp 302 s | KTDU-80 |
| Thrusters (ДПО-Б, 28 × 129 N) | 460 N along the long axis, 258 N across; Isp 291 s | MS-28's 5.06 m/s in 79.6 s on them; a pair across |
| Torque, inertia, probe 4.2 m ahead of the centre of mass | 400 N·m; 4 300 / 35 500 / 35 500 kg·m² | estimates |

**The ports** (station body axes = its LVLH axes: x forward, z to nadir; the Russian segment
trails the centre of mass, which is taken at the S0 truss): Rassvet (−13.2, 0, +8.1) m nadir,
Poisk (−26.1, 0, −6.1) m zenith, Prichal (−26.1, 0, +18.7) m nadir, Zvezda aft (−37.6, 0, 0) m.
These are laid out from module lengths (Destiny 8.5 m, Unity 5.5 m, PMA-1 1.9 m, Zarya 12.6 m,
Zvezda 13.1 m), not a released drawing, and agree with an independent estimate to about 1 m.
Each port has its docking target 1.1 m to one side, a cross on a 0.6 m standoff; the TV
camera sits the same distance beside the probe, so the cross sits on its disc when the probe
is on the axis.

**TORU.** In the Engineer mode the operator can take the approach over from Kurs at any point
of it, as the station crew does with TORU (usually during stationkeeping at 150–200 m;
Progress MS-33, March 2026, from about 180 m). The translation controller asks for a velocity
along the port's axes, in steps of 0.05 m/s in and out and 0.02 m/s across; the rotation
controller asks for rates in steps of 0.1 °/s, and the attitude is held in the station's frame
when they are zero. Handing back lets Kurs fly the spacecraft back to the stationkeeping point
and in again. Every command is pinned into the recording like a six-DOF command.

Flown headless (tests/rendezvous.test.ts, tests/heavy/rendezvous.test.ts): the tests dock three profiles to Rassvet, four ports on the two-orbit profile, and one six-DOF ascent (`tests/heavy/rendezvous.test.ts`); no test docks every profile to every port.

Limits: the station is a reference circle, not the ISS's measured orbit; the phasing burns are
copied from one flight each rather than computed from the insertion as flight control does;
Kurs navigates without error, so an automatic contact is always on the axis; the station holds
its LVLH attitude exactly (the ISS goes to free drift at contact); the thruster layout, the
spacecraft's inertia and the port positions are estimates.

### 9.3 Long-term perturbations and orbit lifetime (roadmap P07)

A separate propagator, src/astro/propagate/, carries an orbit on for days to decades once the
flight is in orbit (the *Orbit lifetime* window). Nothing in the flight imports it — the ascent,
the burns and the six-DOF orbit verdict (`physicalApsides`) are exactly what they were, which
tests/propagator.test.ts holds by scanning the imports — and it is built to be reused by the
lunar transfer (C05); the rendezvous (G07, §9.2) flies its own J2 coasts, hours to two days,
where drag and the third bodies are left out for both vehicles alike. Since W-O (S20) it is built
on the physics base, src/astro/base/, and imports nothing outside the base and its own folder; it
replaced src/physics/propagator/, now deleted.

- **Frames and time.** Inside the propagator a state is in GCRF and the epoch is a UTC date in
  two parts. The Earth-fixed frame is the base's (src/astro/base/frames.ts, ported from ERFA
  2.0.1.5): GCRF turned by the IAU 2000B bias, precession and nutation and the IAU 2000B
  Greenwich sidereal time (ERFA's `pnm00b` and `gst00b`), then by the pole. The Earth orientation
  (UT1 − UTC and the pole's x and y) is a function of the date that the caller passes; absent, it
  is zero, UT1 = UTC and no polar motion, which is what every caller had in W-O. Since PA-P (S20
  audit follow-up, finding I4) every caller of the propagator and of its drag passes one table,
  `tableEop` of src/orbit/eop-table.ts ("Earth orientation: one table for every caller", below). TT is formed
  from UTC through TAI with the base's leap-second table (src/astro/base/time.ts), and the
  seconds after the epoch are SI seconds across a leap second too. The state handed in and the
  elements handed back are TEME of the epoch (the base's `gcrfToTeme`, by GMST 1982), every sample
  turned with the epoch's matrix. The part of the forces that depends on time alone — the turn to
  the Earth-fixed frame and the Sun's and the Moon's positions — is made at nodes every 3,600 s
  from the epoch and interpolated between the two around the time asked: the
  bias-precession-nutation and pole matrices linearly element by element, the sidereal angle
  linearly, the Sun and the Moon by cubic Hermite on their positions and velocities
  (src/astro/propagate/environment.ts). A caller of the core may ask for it computed exactly at
  every call instead (`environment: 'exact'`); on PF-16's `station` and `geostationary` at level D
  the two end 1.8·10⁻⁵ m and 9.8·10⁻⁶ m apart. Two limits of the base's frames are stated here,
  with the figures of the audit of 2026-12-02 (M4), and not repaired: a change of code waits until
  W-L has merged, because W-L's plan cites the file line by line (S20-audit-followup.md §1). First,
  the velocity turned into the Earth-fixed frame (`gcrfToItrfState`) takes the Earth's rotation at
  the constant rate 7.292115146706979·10⁻⁵ rad/s and leaves out the rate of precession and
  nutation. That leaves an error of about 10⁻¹¹ s⁻¹ times the radius. The audit measured
  7.3·10⁻⁵ m/s at 7,000 km and 4.4·10⁻⁴ m/s at 42,164 km. PA-T's check (tests/astro-frames.test.ts,
  against the module's own position turn differenced over 1 s) finds 8.2·10⁻⁵ and 4.7·10⁻⁴ m/s at
  worst, under its bound of 1.5·10⁻¹¹ s⁻¹ times the radius. Second, no range of dates is enforced,
  while the IAU 2000B chain departs from the full IAU 2006/2000A one as the date moves away from
  the present. The audit gives 0.84 mas against the full chain without a date, and 1.03 mas by
  2060, 2.69 mas in 1900 and 5.42 mas in 2150. These are the audit's figures, not measured again.
- **Gravity**: EGM2008 (tide free, fully normalised; Pavlis, Holmes, Kenyon and Factor, for the
  NGA) to degree and order 20, with the field's own GM, 3.986004415·10¹⁴ m³/s², and radius,
  6,378,136.3 m. The coefficients are those of ICGEM's `EGM2008.gfc`, copied with their digits
  into src/astro/base/egm2008-20.ts from the excerpt tests/fixtures/astro/gravity/EGM2008-to-20.gfc.
  The field is summed in the Earth-fixed frame by Cunningham's recursion (src/astro/base/gravity.ts;
  Montenbruck & Gill §3.2.4) and turned back to GCRF. The window's two boxes map onto it: both
  ticked, the whole field; J2 alone, the central term and C̄₂₀; the "J3, J4" box alone, the field
  without C̄₂₀; neither, the central term. That box therefore means the field beyond J2, to degree
  and order 20, not J3 and J4 alone, and its label says so ("Pear shape and beyond (the field
  beyond J2, to degree and order 20)"). Until W-O the field was the zonal J2, J3 and J4 of EGM96.
  The field is the tide-free one, and no tide is modelled: not the permanent tide (the Earth's
  lasting deformation by the Sun and the Moon), whose term the audit of 2026-12-02 (M5) puts at up
  to about 2.3·10⁻⁷ m/s² at 300 km, and not the solid-Earth or ocean tides. No tide is built
  without the owner's decision.
  That mapping is the Cowell method's. In the mean method the J2 box switches J2's secular rates
  of the first and second order, the conversion of the starting state and the radius term in the
  drag; the "J3, J4" box switches the averaged rates of the field's zonal terms of degree 3 to 20
  and no tesseral term ("Mean elements", below). The label does not say this. The owner chose on
  2026-12-04 to leave it as it is (form B of docs/development/reports/PA-P-texts.md); the note
  beside the method menu (`life.methodNote`) says it instead.
- **Drag**: −½ ρ C_D (A/m) |v_r| v_r with the air turning with the Earth about the Earth-fixed z
  axis at the base's rate, 7.292115146706979·10⁻⁵ rad/s (ω × r formed in the Earth-fixed frame and
  turned back). ρ is NRLMSISE-00's effective mass density for drag (GTD7D, the anomalous oxygen
  included; Picone, Hedin, Drob and Aikin, JGR 107(A12), 2002), at the geodetic height, latitude
  and longitude above WGS-84 of the Earth-fixed position (the base's `geodeticFromEcef`), the day
  of the year, the UT and the local solar time UT + longitude/15, as the model's authors define
  it: a port of the model's C release (src/astro/propagate/msis.ts, P2.5), the model
  ECSS-E-ST-10-04C (§8.3) names for orbit decay, with an uncertainty ECSS puts at about 15 % in
  mean conditions (Annex G.5). Above 2500 km over the ellipsoid there is no air. The indices (R05,
  P2.5, src/astro/propagate/activity.ts, and src/orbit/solar-activity.ts for the measured series)
  are what the model reads for a day — the previous day's observed F10.7, its 81-day centred
  mean, the day's Ap — either held at one of ECSS's levels (F10.7 65, 140, 250; Ap 0, 15, 45), or
  measured day by day (GFZ since 1954, then NOAA SWPC), then SWPC's forecast, then the mean of
  solar cycles 19–24 month by month from cycle 25's minimum; the Ap where none is measured is the
  same mean cycle's. Until P2.5 the density was the model's day-and-season average (ECSS's
  tables) spread by Harris–Priester's diurnal bulge, and the indices monthly.
- **Sun and Moon**: third-body accelerations (the direct pull less the pull on the Earth's
  centre), with the base's series (src/astro/base/sun-moon.ts, ported from ERFA 2.0.1.5): the
  Moon is `moon98` (Meeus 1998, from ELP2000-82), the Sun is formed from `plan94`'s Earth–Moon
  barycentre (Simon et al. 1994) and the Moon with the Earth/Moon mass ratio 81.30056; both
  geocentric in GCRF, geometric, at TT. The Sun's GM is the app's, 1.32712440018·10²⁰ m³/s²;
  the Moon's is DE441's, 4.902800066·10¹² m³/s², the literal of Apollo's ephemeris
  (src/physics/lunar/ephemeris.ts), and tests/astro-propagate-units.test.ts holds both equal to
  that file's bit for bit (DECISIONS.md, 2026-11-29, "2.ก"). Until W-O the propagator had the
  low-precision series of Montenbruck & Gill §3.3.2 and a Moon's GM of 4.9048695·10¹² m³/s².
- **Sunlight pressure**: a cannonball, P (1 AU/d)² C_R A/m along the line from the Sun, with
  P = 1361 W/m² over the speed of light, 4.54 µN/m², at 1 AU = 149,597,870,700 m (D-41; until W-O
  4.56 µN/m², 1367 W/m² over c), times the lighting ratio. The shadow is the conical shadow of the
  WGS-84 ellipsoid, umbra and penumbra, as PF-16's reference has it (src/astro/propagate/shadow.ts):
  seen from the spacecraft, the Earth's limb is the ellipsoid's tangent point in the plane through
  the spacecraft, the Sun and the Earth's centre, on the Sun's side, and the lighting ratio is 1
  less the overlap of the Earth's and the Sun's apparent discs (the Sun's radius 695,700 km) over
  the Sun's disc. The shadow's four edges are located on the dense output to 10⁻⁷ s by bisection
  (to neighbouring doubles beyond 2²⁹ s, about 17 years, where they are further apart), and a
  step that crosses one is taken again from its start, cut to end at the edge, and passes the
  error test like any other.
- **Cowell**: the equations of motion in GCRF, integrated by DOP853, the Dormand–Prince pair of
  order 8 with error estimators of orders 5 and 3 and a dense output of order 7 (Hairer, Nørsett
  and Wanner, *Solving Ordinary Differential Equations I*, 2nd ed., §II.10;
  src/astro/propagate/dop853.ts). Its coefficients are copied from SciPy 1.18.1's
  `dop853_coefficients.py`, which reproduces Hairer's `dop853.f`, and the step, the error norm and
  the dense output are assembled as SciPy's `rk.py` does it (BSD licence, NOTICE.md). The step
  control is Hairer's: each component's error estimate scaled by the tolerance times |r| for a
  position and times |v| for a velocity, |r| and |v| those of the step's new state; a step accepted
  when the norm is at most 1; the next step h · min(6, max(1/3, 0.9 err^(−1/8))), with no growth
  just after a rejection; the first step 60 s and no largest. The tolerance is 10⁻¹³: the front's
  `tolerance`, when a caller gives one, replaces it for that Cowell run, and the mean method
  ignores it. The app's two Cowell requests (the lifetime window's and the eccentric re-entry's)
  give none since W-O; before it they ran the old Dormand–Prince 5(4), with step control on the
  relative position error, at 10⁻⁹. A requested time is read from the dense output, formed only
  for a step that holds one or an edge; no step is cut to land on it. On case C02 (25 years
  asked, all six forces) the lifetime worker takes 8.45 s against 3.38 s before W-O, which the
  owner accepted (DECISIONS.md, 2026-11-30, later, "2.ก").
- **Mean elements** (src/astro/propagate/front.ts, `meanElements`; rebuilt by PA-P, the S20 audit
  follow-up, 2026-12; the package report is docs/development/reports/PA-P-propagator.md). The
  method carries mean elements, TEME of the epoch, in steps of up to five days by rates averaged
  over one revolution. The mean elements are Brouwer's of the first order under the field's J2:
  what is left of the osculating elements when J2's short-period terms are taken out. GM, the
  radius and J2 = −√5 C̄₂₀ are the field's throughout, the Earth's rotation rate is the base's and
  the density goes through the base's frames and geodesy, as since W-O. Until PA-P the method
  took the osculating elements of the state handed in as mean, sampled the drag on the mean
  ellipse, took a first-order step, read only the J2 and drag boxes and was given zero Earth
  orientation; each of those is replaced below.
  - *The nature of the starting state.* A request says what `r0`, `v0` are
    (`PropagationOptions.state`, required): `'osculating'`, a physical state, or `'mean'`, a
    Kepler state that only carries mean elements. With the J2 box on, the mean method turns an
    osculating state into mean elements before it starts (`meanFromOsc`), and the Cowell method
    turns a mean state into the osculating state of the same instant (`oscFromMean`); the matching
    pairs run without a conversion. With the J2 box off a run is a Kepler run: no conversion and
    no radius term. The conversion is of the first order in J2
    (src/astro/propagate/short-period.ts): Brouwer (1959, Astron. J. 64, 378–397), the J2 part of
    the force function of his eq. (2), the determining function S1 of his eq. (15) with A and B of
    eq. (12),
    S1 = (μ² k2 / G³) { A (f − l + e sin f) + B [½ sin(2g + 2f) + (e/2) sin(2g + f) + (e/6) sin(2g + 3f)] },
    k2 = J2 R²/2, A = −½ + (3/2) cos² i, B = (3/2) sin² i, and the transformation of his eqs. (6)
    and (17) to (22); short-period terms only. It is applied in the regular form of Lyddane (1963,
    Astron. J. 68, 555–558, §2 and §3, eqs. (2) to (4), (7) and (8)): the first-order change of the
    state is the Poisson bracket with S1, δr = −∂S1/∂v, δv = ∂S1/∂r, carried by Lyddane's
    elements (a, e cos l, e sin l, the mean longitude, the node's vector), so that a circular or an
    equatorial orbit is an ordinary point. `meanFromOsc` is its inverse by fixed-point iteration,
    until `oscFromMean` gives the state back to 10⁻⁴ m and 10⁻⁷ m/s. Its size: the mean
    semi-major axis of a near-circular orbit differs from the osculating one by up to
    (3/2) J2 (R²/a) sin² i, 6.0 km at 51.6° and 9.6 km at 98° at 400 km. Before PA-P this made one
    orbit's lifetime depend on where in the revolution its state was handed over: 145 to 184 days
    for a 400 km orbit at 51.6° that the Cowell method brings down in 161 days (audit finding C1,
    docs/development/reports/physics-audit-2026-12-02.md). There is no conversion of the second
    order, and none for the short-period terms of the zonals beyond J2.
  - *Who passes which.* Mean: an element set's mean elements (`meanStart`: the near-circular
    re-entry prediction and the ballistic fit `ballisticFromSets`), the lifetime-to-altitude
    search (`lifetimeAt`), the satellite bench and the lesson key (`designLifetimeRequest`,
    `lifetimeNow`) and a hand-off from a design. Osculating: SGP4's output on the eccentric
    re-entry path (Cowell) and a flight's end state. The lifetime window reads the nature from the
    hand-off (`handoffNature` of src/orbit/handoff.ts: the hand-off's `elements` field when it has
    one, else osculating when it names a mission or a vehicle, else mean). The playground hands
    over mean elements: an orbit typed, chosen, edited or adopted from a plan as it is, and an
    orbit that came in from a flight or from the sky converted once with `meanFromOsc` at the
    instant it came in and carried to the playground's time by the playground's own motion
    (`lifetimeHandoff` of src/orbit/playground-model.ts). With a plan active and not adopted the
    playground hands over the state on the plan as mean, as before PA-P: for an orbit that came in
    osculating this leaves an error of up to the short-period amplitude. `dragRates`, which the
    drag make-up (`dragMakeupPerYear`) and the fit from a decay rate (`ballisticFromDecayRate`)
    call directly, takes mean elements.
  - *J2, first order.* The secular rates of the node and the perigee, k = 1.5 J2 (R/p)² n with
    node −k cos i and perigee k (2 − 2.5 sin² i) (`secularRates`); the mean anomaly advances at
    n = √(GM/a³) and nothing else reads it.
  - *J2, second order* (src/astro/propagate/j2-second.ts, whenever the J2 box is on). Brouwer's
    second-order part of the Hamiltonian that is left after S1 has removed the short-period terms,
    his eq. (29), with L = √(μa), G = L η, η = √(1 − e²), θ = cos i:
    F2* = (μ⁶ k2² / L¹⁰) { (15/32) η⁻⁵ (1 − (18/5) θ² + θ⁴) + (3/8) η⁻⁶ (1 − 6θ² + 9θ⁴)
    − (15/32) η⁻⁷ (1 − 2θ² − 7θ⁴) − (3/16) (η⁻⁵ − η⁻⁷) (1 − 16θ² + 15θ⁴) cos 2g },
    through his canonical equations (7). The part without g gives the secular rates of the perigee
    and the node beyond the first order, his eqs. (40) and (41). The part with cos 2g stays in the
    Hamiltonian and acts as a rate: Brouwer removes it by a second transformation (his eqs. (33)
    to (38)) that divides by 1 − 5θ² and fails at the critical inclination, and that
    transformation is not made here. With γ = J2 R²/(2a²) and s = sin i it gives
    de/dt = (3/8) n γ² η⁻⁶ e s² (1 − 15θ²) sin 2g,
    dI/dt = −(3/8) n γ² η⁻⁸ e² s θ (1 − 15θ²) sin 2g,
    dg/dt = −(3/16) n γ² [(5η⁻⁶ − 7η⁻⁸) s² (1 − 15θ²) + e² η⁻⁸ (32θ² − 60θ⁴)] cos 2g and
    dh/dt = (3/4) n γ² η⁻⁸ e² θ (8 − 15θ²) cos 2g, written for e cos ω and e sin ω as a forcing
    that is a polynomial in them, so that nothing is divided by e, by sin i or by 1 − 5θ². There
    is no rate of the semi-major axis. At the critical inclination, where the first-order perigee
    stands still, these rates move the perigee's height for years.
  - *The zonals of degree 3 to 20* (src/astro/propagate/zonal-rates.ts, when the "J3, J4" box is
    on, with J2 on or off). The first-order averaged rates of the eccentricity vector, the
    inclination and the node under every zonal term of EGM2008 from degree 3 to 20, by quadrature
    of Gauss's variational equations over one revolution of the mean ellipse. With
    U = (GM/r) Σ C(n,0) (R/r)ⁿ Pₙ(sin φ), C(n,0) = √(2n + 1) C̄(n,0) read from the field's own
    table, S = ∂U/∂r, g = (1/r) ∂U/∂(sin φ), T = g sin i cos θ and W = g cos i (θ the argument of
    latitude), p = a(1 − e²) and h = √(GM p):
    d(e cos ω)/dt = [p S sin θ + T ((p + r) cos θ + r e cos ω)] / h,
    d(e sin ω)/dt = [−p S cos θ + T ((p + r) sin θ + r e sin ω)] / h,
    dI/dt = r cos θ W / h and sin i dΩ/dt = r sin θ W / h. Nothing is divided by e or by sin i.
    The average over the time is taken at 48 equal steps of the true anomaly ν with the weight
    dM = (r/a)² dν / √(1 − e²): in ν the integrand of degree n is a trigonometric polynomial of
    degree at most 2n + 1, 41 for degree 20, so any number of equal steps above 41 gives its mean
    to rounding at every eccentricity (measured: at rounding from 42 points on, e = 0.7 included;
    24 points leave 3.6·10⁻⁴ of the largest rate on the critical orbit). The semi-major axis has no
    rate from them, and there is no tesseral term. These rates are what holds the method near the
    critical inclination, where J2's perigee rate and J3's forcing vanish together and the odd
    zonals beyond J3 move the eccentricity vector secularly (J5 and J7 carry most of it).
  - *Drag* (`dragRates`). −½ ρ C_D (A/m) |v_r| v_r with the density above and the air turning
    at the base's rate, averaged over a revolution by the midpoint rule in eccentric anomaly with
    the weight dM = (r/a) dE: 24 points, or, where the height varies by more than 300 km, 24 over
    the arc within 300 km of the perigee's height and 12 over the rest. The elements are taken as
    TEME of the step's date and turned to the Earth-fixed frame by the base's frames with the
    Earth orientation the caller passes. With the J2 box on, the density at each point is read
    where the orbit is under J2, not on the mean ellipse: the point is moved along its radius by
    J2's first-order short-period term of the radius (`radiusShortPeriod`, in closed form from
    Brouwer's §9, "Short-period terms included": δr = (r/a) δa − a cos f δe + (a sin f / η) e δl).
    Its average over a revolution is not zero: for a near-circular orbit it is
    −(3/4) J2 (R²/a)(3 cos² i − 1), which is −9.7 km on the equator, −0.8 km at 51.6° and +4.6 km
    at 98° at 400 km, where one scale height is about 60 km, plus (1/4) J2 (R²/a) sin² i cos 2u
    along the orbit. The velocity and the weights are the mean ellipse's. From the same samples
    come the rates of all the elements the method carries, by Gauss's equations, with S, T and N
    the drag along the radius, across it in the plane and along the orbit's normal:
    da/dt = (2a²/GM) v · a_d; de/dt = 2 (e + cos ν) a_t / v, from the drag's part along the
    velocity; dI/dt = r cos θ N / h; sin i dΩ/dt = r sin θ N / h; and the rate of the
    eccentricity vector at right angles to its own direction, [−p cos ν S + (p + r) sin ν T] / h
    (e dω/dt without the node's share; not divided by e). The last three exist only because the
    air turns with the Earth; they act whenever the drag box is on.
  - *The step.* A step is five days at most. Where the semi-major axis falls it is also at most
    0.005 m / |da/dt|, m being the perigee's height above the re-entry line plus 1 km, so that a
    step loses at most 0.5 % of the height left; and it is at least 60 s (`meanStepLoss` replaces
    the 0.005; the app does not set it). A step of more than a day reads the indices' mean over
    the step. Each step is a midpoint step: the elements are carried half a step at the start's
    rates, the rates are taken again at those elements and the middle's date, with the activity of
    the middle's day (or the mean over the step), and the whole step is taken from the start at
    the middle's rates. Within a step (`advance`) the node turns at J2's rate; the inclination and
    the node take the zonals', drag's and J2's second-order rates, through the inclination vector
    sin i (cos Ω, sin Ω) where sin i is under 0.5, so that an orbit carried through the equator is
    not clipped; the perigee turns back by cos i times that turn of the node; the eccentricity
    vector is turned exactly by the perigee's rate, drag changes its length, and the forcing (the
    zonals', J2's second-order long-period part and drag's turning) is added as its integral over
    the turning step. Drag's change of the length is laid along the direction the vector has at
    the step's start, turned by the perigee's rate, which is of the first order in the step on a
    near-circular orbit under strong drag (VALIDATION.md §6a, the register). The eccentricity is
    held to 0 ≤ e ≤ 0.99.
  - *What it leaves out.* The tesseral terms; the Sun, the Moon and sunlight (their boxes are not
    read, nor is `tolerance`); the motion of the Earth's pole under the orbit (the method works
    about one axis); the short-period change of the place and the velocity at the drag's samples,
    beyond the radius term. Each has a measured size in VALIDATION.md §6a.
  - *What it costs.* The midpoint step takes the drag average twice a step (three times for a
    step over a day). On a quiet machine the lifetime search and the re-entry prediction take 2.3
    to 2.5 times what they took before PA-P (464 ms against 184 ms for the search at 400 km), and
    the ballistic fit is 2.8 times faster (4.1 s against 11.4 s, with 11 propagator calls). The
    owner accepted the time with the re-record table (DECISIONS.md, "Decided 2026-12-02", the row
    of 2026-12-04).
- **Earth orientation: one table for every caller** (src/orbit/eop-table.ts; the owner's answer
  of 2026-12-02, DECISIONS.md, "Decided 2026-12-02"). `tableEop` is the base's `eopAt` on the
  daily values of public/data/earth-orientation.json, imported in code and so the same in every
  page, worker and test: UT1 − UTC and the pole from 2019-01-01 0 h UTC (JD 2458484.5), linear
  between days, the last day's values held after it, and zero before the first day. Every caller
  of `propagate` and of `dragRates` passes it: the re-entry prediction on both its paths and its
  two ballistic fits, the lifetime window (in the page and in its worker), the
  lifetime-to-altitude search, the satellite bench, the lesson key and the re-check, the drag
  make-up and the worksheets. The Sky panel keeps its own loading. Against zero orientation the
  table moves a state in low orbit by 1.1 to 2.4 m a day and a lifetime by at most 6.8·10⁻³ %
  (the audit's figures); the file is refreshed with each deploy, so an answer stored in one build
  and computed again in a later one can differ by that much (measured on the NAPA-2 design's
  lifetime, with the table and without it: 2.5·10⁻⁶ relative).
- **Where a run stops.** Heights of the orbit (`OrbitSample.perigeeAlt`, `apogeeAlt`) and both
  re-entry lines are a radius less WGS-84's equatorial radius, 6,378,137 m. The mean method ends
  at the re-entry line itself, a mean perigee height of 120 km, where a satellite is lost within a
  revolution or two (PA-P; before it the run stopped at the end of the first step whose perigee
  was below the line, at 96.2 km on one of the checks' orbits). No rate is taken from elements
  whose perigee is under the line: a step whose middle or whose end would be under it is cut by
  bisection, between a shorter step that ends above the line and one that does not, until it ends
  with the perigee within 10 m under the line and its middle above it. That is the last step, and
  its end is the last sample and the lifetime. On an eccentric orbit near the line the bisection
  can find no such step (the perigee's rate under drag, the small difference of (1 − e) da/dt and
  a de/dt, can halve within half a step); the longest step found that ends above the line is then
  taken as an ordinary step and the run goes on. A start whose perigee is already under the line
  is down at the epoch: lifetime 0 and one sample. A start that is no ellipse (e ≥ 1, a not
  finite, or a under 6,378,137 m) gives its one sample and no lifetime. Cowell always stops where the satellite itself falls below 60 km, located on
  the dense output like a shadow's edge; unless the request asks to run until the object is down
  (`untilDown`), the front also ends the run, through the core's `onState`, at the first sample
  after the epoch whose perigee is below 120 km. The instant it stops at is the lifetime.

What it was checked against in W-O:

- **PF-16's reference trajectories** (Orekit 13.1.9; tests/fixtures/astro/trajectories/; the
  report docs/development/reports/PF-16-trajectories.md): six orbits — a space station,
  sun-synchronous, GPS, geostationary, a transfer orbit and Molniya — at level A (two-body), B
  (J2), C (the field to degree and order 20), D (with the Sun and the Moon), E (with radiation
  pressure) and G (D with drag in an exponential atmosphere on the height above the ellipsoid),
  each run by the core from the reference's epoch state with the reference's constants and Earth
  orientation (tests/astro-propagate-cowell.test.ts). At levels A to D every end position and
  velocity and every hourly position is within PF-16's bound, at worst 0.559 of it (`station` B,
  6.7 mm, the frames). Levels E (sun-synchronous, GPS, geostationary, Molniya) and G (`station`,
  `transfer`) come within 0.010 to 0.275 of their bounds. Rows E of `station` and `transfer`, and
  the rows with drag and radiation pressure together (F), are run and printed, not asserted: PF-16
  found their bounds set by the reference's own noise at the shadow's edge.
- **The shadow**: on `station`, `geostationary` and `transfer` the number of penumbra crossings is
  Orekit's (32, 6 and 9), and the time in the penumbra and in the umbra is within 0.08 s of
  Orekit's figures, which are rounded to 0.1 s (the bound is 1 s). A shadow on a sphere of the
  equatorial radius misses the umbra on `station` by 160 s. Cutting the steps at the edges is held
  by "steps are cut at the shadow's edges" (tests/astro-propagate-checks2.test.ts); the case "the
  shadow's edges are stepped on" does not by itself catch edges left unlocated, which "the shadow
  is the reference's" does (docs/development/reports/W-O-rerecord.md, §4).
- **The integrator and the stops**: two-body runs against Kepler (src/astro/base/kepler.ts) within
  3.3·10⁻⁴ m at the end and 1.2·10⁻³ m at every hour (tests/astro-propagate-cowell.test.ts); the
  re-entry stop at 60 km ± 1 m (it lands within 2·10⁻⁶ m); edges located after 17 years in a run of
  20 (tests/astro-propagate-checks2.test.ts); the constants, the secular rates and the TEME round
  trip (tests/astro-propagate-units.test.ts).
- **M17 and the twenty lifetime cases** of the app's own requests, against the propagator before
  W-O (tests/astro-propagate-mean.test.ts, tests/fixtures/astro/propagate/lifetimes.json;
  docs/development/reports/W-O-task2.md). The sixteen mean-method cases that come down are within
  0.02 % plus each case's floor of their old lifetimes; the largest change is 1.86·10⁻⁴ % (M03),
  and every step count is the old one. M08, which stays up, ends with its semi-major axis 0.0057 m
  and its node 0.026° from the old (bounds 0.05 m and 0.05°). M17, the ballistic coefficient
  fitted to two Starshine element sets, is 0.009366075852 m²/kg against 0.009366074979, 9.3·10⁻⁸
  relative (bound 10⁻⁴). The two Cowell cases are printed, not asserted: C01 95.557 days against
  96.257 (−0.73 %) and C02 33.242 against 33.283 (−0.12 %), from the new integrator at 10⁻¹³, the
  field to degree 20 and the base's Sun and Moon; the owner signed them with the re-record table
  (DECISIONS.md, 2026-11-30, later, "3.ก"). These are W-O's figures. PA-P then changed the mean
  method itself: the sixteen lifetimes moved by −21.7 % to +13.7 %, M17's coefficient by −1.93 %
  and M08's end node by 27.19° (J2's second-order node rate over 25 years), and they are
  re-recorded on the table the owner signed on 2026-12-04
  (docs/development/reports/PA-P-rerecord-2.md).

What the mean method was checked against in PA-P (VALIDATION.md §6a has the tables, the findings
and the register of the limits that remain): the app's Cowell method from the same state, on 62
lifetimes of 2 days to 10.6 years (none over 3 % off; the largest is +2.68 %, on a seven-year orbit
at the critical inclination whose whole-field reference is itself ill-conditioned, and the next
+1.19 %); Orekit's lifetimes of five held-out objects, within 0.25 %; an independent fixed-axis
integration for J2's second-order rates; and real objects, where agreement did not improve: all
seven reference spheres come down early, by 0.9 to 25.6 %.

Checked (tests/propagator.test.ts): the mean method's nodal regression over ten days against
J2's secular rate (before PA-P against the first-order −3/2 n J2 (R/a)² cos i alone, to 0.05 %;
with J2's second-order node rate the method turns the node 1.00077 times that on the test's
500 km circle at 51.6°, so the reference has to carry the second-order rate, row 38 of the
re-record table), and Cowell's node within 0.05° a day of the mean method's; a force-free
orbit kept to a metre over five days; a space station at 420 km losing 1–6 km a month, with Cowell
and the mean elements within 25 % of each other; a 1U CubeSat at 400 km down in a month to a few
years depending on the Sun (the model: 69, 217 and 1268 days at ECSS's high, moderate and low
levels, measured before W-O; 74, 222 and 1208 with R05's density; neither set was measured
again after PA-P); a geostationary orbit's
inclination growing at 0.6–1.2° a year under the Sun and the Moon (known: about 0.75–0.95°);
sunlight pressure raising a light satellite's eccentricity; a run stopped by its caller; and the
drag's average over a revolution of a transfer orbit, and of a near-circular one, against 20,000
even points of eccentric anomaly, to 3 % (0.1 % when measured for P2.5, VALIDATION.md §6).
tests/msis.test.ts holds the model to its distribution's test cases and to NRL's Fortran;
tests/activity.test.ts holds its equatorial averages to ECSS's tables (to 10 %; 0.3 % when
measured) and, with the Sun as measured, brings seven spheres of published mass and size (Starshine
1–3, the four ANDE spheres, 1999–2010) down early, all seven of them since PA-P, by 0.9 to
25.6 % of their days in orbit on record: five within the test's 25 %, and ANDE FCal (25.28 %) and
ANDE-2 Pollux (25.60 %) beyond it, pinned by name as known misses with the owner's approval
(VALIDATION.md §6a; before PA-P six were 8–23 % early and one 2 % late, VALIDATION.md §6).

The payloads' cross-sections are estimates by class (src/orbit/spacecraft.ts); the
window lets them be changed, and the lifetime is inversely proportional to C_D A/m.

*The Orbit section's heights and latitudes.* Since W-O the height and the latitude of a position
are geodetic on WGS-84 (src/orbit/ground-point.ts; DECISIONS.md, 2026-11-29, "4.ก", read as
2026-11-30's "2.ก"): the *Altitude* and *Under the satellite* readouts, and the states they come
from — `stateAt` of src/orbit/kepler.ts, `skyState` of src/orbit/real-sky.ts, the low-thrust
spiral's state in src/orbit/maneuvers.ts (`spiralState`) and `subSatellite` of
src/orbit/applications.ts. The inertial position is turned about z by the sidereal angle each of
them already used (in the sky panel `earthAngle`, with the loaded table's UT1), and the base's
`geodeticFromEcef` gives the geodetic latitude and the height above the ellipsoid; no polar motion
enters. The base states that conversion for heights
from −10 km to 40,000 km. Above 40,000 km (a high or hyperbolic orbit) the latitude is the
geocentric one and the height is the radius less the equatorial radius, 6,378,137 m, as before
W-O, and the labels say so ("Altitude above the WGS-84 ellipsoid (above 40,000 km: above the
equatorial radius)", "Under the satellite (WGS-84 latitude; above 40,000 km: geocentric)"); there
the height can jump by up to about 21 km × sin²(latitude), and the latitude by a few hundredths of
a degree. Heights that describe the orbit's shape — perigee, apogee, the propagator's samples and
the re-entry lines — stay a radius less 6,378,137 m. `groundTrack()` (src/orbit/kepler.ts)
returns the geocentric latitude, since its one reader, src/orbit/coverage.ts, works in spherical
geometry (its height is the state's, geodetic), and the sky view's catalogue dots
(`skyPositions`, src/orbit/real-sky.ts), redrawn every frame, stay geocentric. The longitude is
as before. One Orbit screen therefore shows three heights (the audit of 2026-12-02, M6):
- the geodetic height of the live readouts;
- the radius less 6,378,137 m, for perigee, apogee and the re-entry lines;
- inside the drag, the geodetic height of the Earth-fixed position, at which NRLMSISE-00's density
  is read (§9.3, *Drag*).

The first two differ by about 21.4 km × sin²(latitude).

## 10. Assumptions and limitations

- Spherical Earth for altitude and gravity (J2 only as a perturbation); no terrain. Site
  elevation is honoured near the pad only (§8).
- In the point-mass model (selectable): attitude is a commanded direction with a slew-rate
  limit, no rotational dynamics, no aerodynamic lift, no wind. The six-DOF model (§2a, the
  default) has all four, from estimated rather than measured vehicle data.
- One generic drag curve for every launcher and one blunt-body curve for every piece of debris;
  solid-motor thrust profiles are a normalised linear ramp about the published mean. The
  six-DOF normal-force tables are low-order estimates from each vehicle's layout, not wind-tunnel
  or flight data.
- Guidance is a compact explicit law, not the flight software of any real vehicle; timelines
  and margins are representative, not authoritative.
- Vehicle data are public figures rounded to about ±10 %; the LEO payload of a
  Briz-M/Fregat configuration is lower than the published three-stage figure.
- The ISS reference plane is an approximate epoch value, not a live TLE.
- **Known gaps, measured and recorded rather than tuned away:**
  - GTO perigee accuracy is −1 … +13 km where a real injection holds a few kilometres
    ("Insertion accuracy").
  - Single-burn direct insertion into a *circular* orbit closes up to 300 km on Soyuz-2.1a and on Angara-A5 without its Briz-M, and at 200 km on Long March 2D, which misses 300 km by 14 to 99 km; above
    `DIRECT_INSERTION_CEILING` (300 km) a stack with no restart ends off target (§6). The real
    vehicles fly a kick stage or a vernier phase this model does not have. Audit item B17 asked
    for direct insertion at `target.perigee` "when target.perigee ≲ 800 km and a real
    Δv/reachability check passes", and for the `soyuz21a` exclusions to be deleted; what is
    implemented is the ceiling at 300 km, so **B17 is partially closed** — the single-burn
    cut-off works and is tested, the 300–800 km band is not flown and all six `soyuz21a`
    rows, Long March 2D's seven and Angara-A5's five remain `ARCHITECTURE` exclusions. `insertionAltitudeFor`
    still does not ask whether the vehicle can get there, as the audit asked: its second argument
    only names one whose own flights go into a low orbit (§6).
  - The fairing placard is one physical criterion (1135 W/m²) plus, for eight vehicles, the
    jettison **time** their operator publishes and, for Proton-M, Angara-A5 and Vega-C, the
    operator's rule (§4). The placard is evaluated on the nominal atmosphere, where operators evaluate it on
    3-sigma dispersions, so it drops Atlas V's and Falcon Heavy's fairings early.
  - The physics has been compared with flight data for thirteen vehicles: Falcon 9 (webcast
    telemetry of five flights), Electron (webcasts of 50) and eleven others against published timelines
    ([VALIDATION.md](VALIDATION.md)). Among the disagreements it records:
    - Falcon Heavy's first stages cut off ~11–13 % early: how deeply each core throttles is not
      published.
    - PSLV-XL's first stage is 29 % slow at separation. Both the flat and the catalogue
      thrust curves miss the planned speed ([VALIDATION §10](VALIDATION.md#10-re-running)).
    - H3's first stage flies far flatter than JAXA's plan.
    - Soyuz-2.1b leaves a first orbit of 200 × 440 km where its launch kits plan 140 × 425 km, and Proton-M climbs lower than its guide's typical ascent, by 20 km at T+200 s and 32 km at T+400 s.
    - The heating placard drops Atlas V's and Falcon Heavy's fairings 17–27 % early.
  - Falcon 9's modelled max-Q peak is ~20 s early and ~25 % low, because its throttle bucket
    starts at 22 kPa (§6a).

## 11. Sound heard at the camera (roadmap V01)

src/audio/acoustics.ts; the synthesis is src/audio/engine-sound.ts. Nothing here feeds back
into the flight.

- **Source.** A rocket exhaust radiates a fraction η ≈ 0.5 % of its mechanical power ½·F·vₑ as
  sound (Eldred, *Acoustic Loads Generated by the Propulsion System*, NASA SP-8072, 1971), so
  L_W = 10·log₁₀(η·½·F·vₑ / 10⁻¹² W): about 204 dB for Saturn V (34 MN, 2.6 km/s), 198 dB for
  Falcon 9. vₑ is taken as 2.8 km/s where a stage's own is not at hand.
- **Thin air.** The power coupled into sound scales with the density around the exhaust, taken
  as the ambient pressure ratio p/p₀; below 1 Pa (about 100 km) nothing is carried.
- **Spreading.** Hemispherical spreading from a point: L_p = L_W − 20·log₁₀ r − 8 dB, which
  puts Saturn V at about 121 dB at 5 km, where the press site stood.
- **Absorption.** The audible band is cut above a corner that falls with range, 9 kHz close by
  to a few hundred hertz at tens of kilometres — a fit to the ISO 9613-1 atmospheric absorption
  (20 °C, 50 % relative humidity) at a 6 dB loss.
- **Delay and Doppler.** What is heard at t left the source at the retarded time τ with
  τ = t − r(τ)/c, solved by fixed-point iteration over the recorded trajectory (c = 340.3 m/s);
  the pitch is scaled by c/(c + v_r). Events are heard at t_e + r(t_e)/c. The sound travels in
  the air, which turns with the Earth: the source's position at τ is turned about the pole
  through ω⊕·(t − τ) before r is measured, and v_r is its speed relative to the air,
  v − ω⊕ × r. Measured in the inertial frame instead, a pad at Cape Canaveral moves at 409 m/s:
  a rocket standing on it was heard Doppler-shifted, and from 5 km west of it its ignition
  arrived 8 s early (from the east, never).
- **Loudspeaker.** 120 dB plays at full scale and every 20 dB less at a tenth of it; below
  40 dB nothing plays. Warped time drops the delay and plays at 35 % (up to 5×) or 18 % (up to
  50×), silent beyond; the onboard camera hears a structure-borne rumble that follows the
  throttle.
- **Ground.** A listener near the ground hears each source twice, directly and from its image
  below the ground (Lloyd's mirror), the image path √(r² + 4·h_s·h_l) longer than r by
  ≈ 2·h_s·h_l / r; the two interfere in a comb whose notches sweep down as the rocket climbs.
  The ground reflects R = 0.9 of the pressure (an assumption: hard-packed ground and concrete,
  no ground impedance), the echo loses its treble above 2 kHz, and the two gains split the
  level's power, direct² + reflected² = 1, since the hemispherical spreading above already
  counts the ground. A camera above 60–120 m hears no ground echo.
- **Surroundings.** A share of each sound, −24 dB at the pad, −13 dB at 5 km and approaching
  −6 dB far away, goes to an outdoor reverberation: silence for 25 ms, seven echoes off the
  pad's structures between 30 and 380 ms, then a diffuse tail that builds over ~100 ms and
  decays with T₆₀ = 2.6 s, its corner falling from 6 kHz to 400 Hz. The share and the shape are
  sound-design choices, not measurements.
- **Direction.** Each source is heard from where it was at the retarded time, turned into the
  camera's head and placed by the browser's HRTF panner (best on headphones); a source keeps
  its voice from frame to frame, and up to four are heard at once.

The roar of each source is three layers: brown noise below 180 Hz, pink noise up to the
absorption corner, and crackle. The crackle is a train of shocks, not noise: Ffowcs Williams,
Simson and Virchis (J. Fluid Mech. 71, 1975) define crackle by a pressure skewness above 0.4,
so the generator draws instant compressions decaying in 0.15–0.6 ms, each paid back by a
shallow rarefaction, at a mean 1500 a second that swells and fades with a slow random
intensity, with log-normal strengths (skewness ≈ 1.4; src/audio/waveforms.ts). It is played
in full up to ~2 km and fades out as the absorption corner falls to 800 Hz, a fifth of it left
at 15 km. A limiter at −3 dBFS catches the peaks without squeezing the range out of the
level. The cues are filtered noise bursts over a falling sine thump, placed and reverberated
the same way.

## 12. The sky (roadmap V02)

src/render/atmosphere.ts, after Hillaire, *A Scalable and Production Ready Sky and Atmosphere
Rendering Technique* (EGSR 2020), with the parameters of Bruneton's reference implementation:
Rayleigh scattering 5.802/13.558/33.1·10⁻⁶ m⁻¹ at 680/550/440 nm with an 8 km scale height; Mie
scattering 3.996·10⁻⁶ m⁻¹ and extinction 4.40·10⁻⁶ m⁻¹, 1.2 km scale height, Cornette–Shanks phase
with g = 0.8; ozone absorption 0.650/1.881/0.085·10⁻⁶ m⁻¹ in a tent 30 km wide about 25 km; the
atmosphere 100 km deep over a sphere of the equatorial radius. Two tables are computed once on the
GPU: transmittance to the top of the atmosphere (256 × 64, Bruneton's parametrisation) and the
multiple-scattering term (32 × 32, Hillaire's isotropic sum of all orders beyond the first, with a
ground albedo of 0.3). Every frame each view ray is marched with 24 samples from the camera through
the atmosphere — single scattering with the Earth's shadow, softened over a quarter of a degree at
the geometric horizon, plus the multiple-scattering term — and the sun's disc is added through the
transmittance in front of it, darkened towards its limb (I/I₀ = 0.4 + 0.6 μ, the Eddington
approximation; the Sun at 550 nm is 0.30 + 0.93 μ − 0.23 μ², Allen's Astrophysical Quantities) with a
narrow glow round it (0.35 e^(−9000 θ²) of the illuminance, cut 1.5° out). Lengths are metres in
float32. In the tables the sphere intersections are written as (R − r)(R + r) + r²μ² so that the
difference of two 4·10¹³ m² squares does not swallow the kilometres at the limb; the view ray's
stretch inside the atmosphere is found from the camera alone through the ray's perigee, without
re-projecting its entry point (which, in float32, emptied a share of the limb rays seen from orbit:
a flickering black ring), and the samples are placed from the ray's lowest point — crowding there
seen from space, towards the camera from inside the atmosphere. A NaN or infinity from a degenerate
ray is zeroed before the bloom can spread it.

The globe and its clouds are seen through the same air (aerial perspective, Hillaire 2020 §6). Their
shaders (src/render/scene.ts, with `AERIAL` from atmosphere.ts) march the view ray from the camera
to the Earth's sphere — to the cloud layer's sphere, 9 km up, for the clouds — with the same model
and tables, single scattering with the Earth's shadow plus the multiple-scattering term, and show
the surface's light dimmed by the transmittance T of that stretch with the light L it scatters in
added: col·T + L·E_h, E_h the haze's light (below). The stretch is solved from the camera through the
ray's perigee, as the sky's is, and ends on the sphere, not on the meshes' facets (up to 2.8 km
under it for the globe, 5.3 km for the clouds), which would scallop the haze at the limb. The globe
takes 10 samples and the clouds 6, crowded quadratically towards the far end, where the air is
densest on any ray that ends on the ground; a cloud texel the map leaves clear is dropped before the
march. Against an independent fine integral of the same single-scattering model
(tests/render-aerial.test.ts) the error in the scattered light is at most 4.7 % of a ray's brightest
channel from 400 km (RMS 1.4 %; the worst rays graze the limb with the sun low ahead of them) and
1.6 % from 30 km (RMS 0.6 %), in the transmittance at most 4.5 % and 1.9 %; for the clouds' six
samples 4.6 % and 3.5 %. Looking straight down from 400 km with the sun 50° up, the march with the
multiple-scattering term gives a path reflectance πL/(E cos θ☉) of 0.024/0.052/0.127 at 680/550/440
nm and a transmittance of 0.94/0.87/0.77; single scattering alone is 0.075 at 440 nm, against
τp/(4μμ☉) = 0.10 for the same Rayleigh optical depth (0.265) before the attenuation of the two
paths. From orbit this is the blue haze over the disc, thickening towards the limb into the sky's
own limb glow; from the stratosphere, the distant ground fading into the horizon sky (from 30 km,
the sun 35° up, the sky 6 rows over the horizon came out (198, 198, 215) and the globe 20 rows
under it (16, 34, 61), a dark band; now (190, 190, 209) and, with the haze's light below,
(138, 169, 205)); none on the night side, and the terminator's twilight from the model. The globe's
Fresnel rim, the gradient sky's stand-in for this, is off under the scattering sky. The sky pass no
longer marches a ray that ends more than 25 km inside the Earth's sphere: the opaque globe covers it
and carries that haze itself. The margin is the drawn WGS-84 ellipsoid's (D-51): its pole lies
21.4 km under the sphere and its facets a little deeper (22.2 km), so a ray past the polar limb is
still marched. The sky and the haze are spherical shells; each takes the camera at its height above
WGS-84 on its own radius (`skyEci`, `uAerialCam`), and each ends its ray at the ground's or the cloud
deck's height above WGS-84 (RG and RG + 9 km).

The globe's ground is lit by the sun through the air and by the sky (`daylight`), relative to noon:
(max(cos i, 0)·T☉(μ☉) + E_sky(μ☉)) / (T☉(1) + E_sky(1)), with T☉ the transmittance table (faded
about the horizon), i the sun's angle to the surface's relief and μ☉ the cosine of its zenith angle
there. E_sky is the sky's irradiance on a level surface per unit of solar illuminance, ∫ L cos θ dω
over the upper hemisphere: a third table, 64 × 16 over μ☉ and the height, filled once from the sky's
own model with 8 × 8 directions spread as cos θ is, each marched to the top of the atmosphere in 16
steps; against a fine integral (32 × 32 directions, 200 steps) it errs by at most 0.33 % of noon's
light on the ground and 0.21 % at 9 km (tests/render-aerial.test.ts). Level ground at noon is drawn
as before. With the reddened sun alone, a white surface with the sun 20° up came out with blue at
0.749 of red, pink; the blue sky's light brings it to 0.889. Ground past its sunset keeps the
twilight sky's light, under a thousandth of noon's once the sun is 8° down. The sun glint and the
clouds take the sunlight alone, `sunColour`, the transmittance table over itself at noon (with the
sun 4° up 0.52/0.22/0.05 on the ground and 0.77/0.52/0.38 at the cloud tops): noon is drawn as
before, a low sun reddens and dims them and a sun below their horizon leaves them dark, and the
clouds of the night side are no longer lit grey by the scene's fill lights. The model's three
wavelengths put the ozone's absorption on the 550 nm channel alone, so a white surface seen through
the air keeps a faint mauve cast: from 400 km, 45° off nadir, the sun 20° up, white ground comes out
with green at 0.927 of red and blue at 0.974, against 0.976 and 0.951 with the ozone taken out of
the sunlight, the view path and the haze (Arctic ice at 84° N from 400 km, the sun 20° up: (167, 161, 163); (172, 172, 173) before the
aerial perspective).

The sun's illuminance in the sky's units is 8 on the ground, set so that noon reads like the
gradient sky it replaced, and falls with the camera's height (the ground factor of
src/render/sky.ts, from 12 to 72 km) to 3.3 in space, the scene's own sun that lights the globe, the
clouds and the vehicles; the sky pass's scattered light takes it, and so does the haze where nothing
shows through the air, so the haze meets the sky at the horizon and at the limb. At 8 from orbit the
haze, 2.4 times what lights the ground under it, veiled the whole disc in pale blue: open ocean 40°
off the nadir of 400 km, the sun 50° up, came out (71, 113, 172), at 3.3 (33, 65, 116), and
(4, 16, 41) with no haze at all. The sky's own limb glow seen from orbit is drawn at 3.3 too, so it
is dimmer than before: in a daylight view of the limb from 400 km its brightest row went from
(212, 207, 222) to (160, 152, 177). The sun's disc and its glow stand for the lens's glare rather
than the air's light and keep 8 at every height, as before.

Below 72 km the sky keeps its tuning: E is 8 up to 12 km, 7.77 at 20 km, 6.98 at 30 km and 5.30 at
45 km, 2.4, 2.4, 2.1 and 1.6 times the scene's sun. Taken whole by the haze it made the ground and
the clouds under it read washed out from 20 to about 45 km; taken at 3.3 it left a step under the
horizon. The haze's light is therefore a blend, E_h = E·(1 − T) + 3.3·T per channel: the sky's light
where nothing shows through the air, towards the horizon, and the scene's sun where the ground
shows. This is a look choice, not the model's: below 72 km the haze's light is a mix, neither the
sky's sun nor the ground's. It is option (ค) of the owner's question on the look in the climb
(docs/development/reports/argon4-fu-sky.md, question 2), chosen on 2026-10-17. With no pad in
view (the sun 30° up at 12 km, 35° at the others), the ocean low in the view comes out
(34, 72, 133), (56, 92, 151), (59, 91, 149) and (68, 93, 143) at 12, 20, 30 and 45 km, against
(69, 109, 161), (89, 127, 175), (87, 120, 171) and (83, 110, 158) with the haze at E alone. From 30
km the globe 20 rows under the horizon is (138, 169, 205) under a sky of (190, 190, 209); it was
(157, 177, 206) at E alone and (101, 124, 160) at 3.3. Along a ray 0.02° inside the limb from 30 km
the haze's light is within 9 % of E in red, where T is 0.17, and within 0.02 % in blue. So the first
rows under the horizon are a little less red than the sky over them, a thin pale-cyan band plainest
at 12 km: the red falls 25–27 levels over
the first three rows, against 15–20 at E alone, while green and blue barely differ. In orbit E is 3.3
too and the blend changes nothing: the views from 400 km are identical to the pixel.

The older atmosphere shell (a sphere 110 km up, added over the globe) stays the limb glow of the
gradient sky — `?sky=gradient`, the frame-rate fallback, and GPUs without float targets — and is not
drawn under the scattering sky. Until 2026-10-17 it was drawn whole there, and from orbit it laid a
second, faceted blue ring from 60 to 110 km over the sky's own limb glow, which is gone by about
66 km (a brown band at the terminator); it was then cut to the Earth's disc, as the haze towards its
limb, until the aerial perspective took that over the same day. The gradient sky's colour reaches the
linear scene target as the scene's background, which three encodes and clears inside the render with
the target bound; set as the renderer's clear colour while the canvas was bound it had been encoded
to sRGB, and space came out (95, 104, 128) for the authored (10, 14, 27).

The twilight "jellyfish" (src/render/twilight-plume.ts) is a raymarched axisymmetric cloud behind a
thrusting vehicle above 45 km — a parabolic envelope with a bright shell, a core near the nozzle, a
faint interior and noise tendrils — its radius growing 0.45 m per metre of altitude to at most 60 km,
lit by the soft cylindrical shadow of the Earth at the vehicle (`sunlitAt`, src/render/sky.ts) and by a
mix of Rayleigh and Cornette–Shanks phase functions, and weighted by the observer's twilight (the sun
between about 6° above and 18° below the camera's horizon). It fades out right next to the camera and
is drawn at 40 % brightness while the camera is inside it, so the exterior camera sees it open out
round the vehicle. It is an illustration of the phenomenon, not a plume-expansion model.

## 13. Historical missions (roadmap C01)

src/ui/watch-missions.ts (the entries with a `launchTime`), src/physics/mission.ts
(`ISS_ANCHORS`). Each is a real flight replayed on its own day, to the second: the launch time
drives the Earth's rotation (GMST) and the Sun's direction exactly as any other launch time does,
so a night launch is dark and the station stands where it stood. They are offered in Watch
(*From history*) and in the setup panel of Explore and Engineer (*Historical missions*).

**13.1 The flights and what is taken from them.** Liftoff times, pads, masses and orbits are from
Jonathan McDowell's GCAT (launch.tsv, satcat.tsv, lp.tsv, read 2026-09-25) unless another source
is named; RSW is Anatoly Zak's russianspaceweb.com, JSR McDowell's *Jonathan's Space Report*.

| Flight | Liftoff (UTC) | Vehicle / site | Payload | Target flown to | Source |
|---|---|---|---|---|---|
| Soyuz MS-16 | 2020-04-09 08:05:06.463 | Soyuz-2.1a, Baikonur 31/6 | 7,218 kg | ISS plane; four-orbit rendezvous, Poisk | GCAT; RSW *soyuz-ms-16*; JSR 777 |
| Soyuz MS-25 | 2024-03-23 12:36:10.573 | Soyuz-2.1a, Baikonur 31/6 | 7,152 kg | ISS plane; two-day rendezvous, Prichal | RSW *soyuz-ms-25*; JSR 831 |
| ORBCOMM-2 (F9 flight 20) | 2015-12-22 01:29:00 | Falcon 9, SLC-40; core to LZ-1 | 2,553 kg (11 × 172 kg + dispenser) | 613 × 657 km, 47.0° | GCAT; JSR 721 |
| Angara-A5 1L | 2014-12-23 05:57:00 | Angara-A5 / Briz-M, Plesetsk 35/1 | 2,042 kg dummy | GEO | GCAT; RSW *angara5_flight1* |
| Hayabusa2 (H-IIA F26) | 2014-12-03 04:22:04 | H-IIA 202, Tanegashima | 600 kg | 250 × 254 km parking orbit | GCAT; MHI quick review, 3 Dec 2014 |
| Crew Dragon Demo-2 | 2020-05-30 19:22:45 | Falcon 9, LC-39A; core to the drone ship | 13,055 kg | ISS plane, 190 × 211 km | GCAT; JSR 779; NASA Demo-2 launch timeline |
| Apollo 11 | 1969-07-16 13:32:00 | Saturn V AS-506, LC-39A | 49,735 kg (CSM, LM, SLA, escape tower) | 183.2 × 186.0 km, 32.521° parking orbit (§13.8); the translunar injection, the flight to the Moon, the lunar orbit, the landing at Tranquility Base, the rendezvous back and the way home to the Pacific (§13.9–§13.14) | FER MPR-SAT-FE-69-9; SP-4029; MR MSC-00171; SP-2000-4029; JPL Horizons |
| Mercury-Redstone 3 | 1961-05-05 14:34:13 | Mercury-Redstone, Cape LC-5 | 1,832.6 kg (Freedom 7 and its tower) | 187.5 km apogee, splashdown 487 km down range (§13.7) | NASA MR-3 postlaunch report; TM X-53107 |

**13.2 The station's plane on the day.** `issRaanAt` extrapolates one 2026 node with the J2
regression, which six years back is tens of degrees out. Within 10 days of a historical flight
to the station it regresses instead from that day's measured node, interpolated between the two
ISS TLEs (NORAD 25544) either side of liftoff: 329.18° at MS-16's liftoff (TLEs 20100.15584978,
330.0733°, and 20100.35421498, 329.0927°), 74.49° at Demo-2's (extrapolated 4.4 h from
20151.61686127, 75.4313°) and 20.03° at MS-25's (24083.43487593, 20.4792°, and 24083.54107639,
19.9531°). The TLEs are public copies (github.com/emit-sds/emit-sds-l1b-geo,
`end_to_end_testing/iss_spice/iss_tle.txt`; github.com/wparker781/REACT-GC,
`sat_tracking_and_pred/ref_tles_2024/25544.txt`); Space-Track itself needs an account. With the
measured node the model's own launch window opens 158 s (MS-16) and 69 s (MS-25) from the real
liftoff — the difference between its one head start for every launch (`T_PLANE`, 200 s) and the
one flown — and MS-16, launched at its real second, reaches a plane 0.4° from the station's; no test holds that angle, and `tests/watch-missions.test.ts` checks only that the launch window opens within 180 s of the real liftoff.

**13.3 What stands in, and what is left out (approximations).**
- *ORBCOMM-2* flew the first Falcon 9 Full Thrust (v1.2, 2015); the fleet's Block 5 stands in
  for it, with more thrust per Merlin (about 190 against 170 klbf) — so it stages earlier (T+129 s
  against about T+140 s planned) and lands sooner (T+517 s against T+604 s).
- *Angara-A5 1L* is flown to a 35,786 km circular equatorial orbit, the target; the flight
  itself ended 35,625 × 36,946 km at 0.49° after four Briz-M burns, then raised the stage to a
  36,155 × 39,089 km disposal orbit. The model's burn plan is its own, not the flown one; it ends 35,695 × 35,697 km at 0.0°
  in the point mass (at 30.9° until 2026-12-25, VALIDATION.md F18).
- *Hayabusa2*: the parking orbit was 30.0°, below the pad's 30.4° latitude — a yaw the model does
  not fly, so it aims at 30.4°. The restart towards Ryugu (T+5,966–6,211 s, C3 ≈ 21 km²/s²) is
  not flown: the model has no escape target. The three passengers (Shin'en-2, DESPATCH,
  PROCYON, together about a tenth of a tonne) are left out.
- *Soyuz MS-16 / MS-25*: inserted as every crewed Soyuz (§9.2), 187 × 229 km above the equatorial radius; the measured
  Blok I orbits were 192 × 218 km and 193 × 218 km.
- The pads of Plesetsk, Tanegashima and SLC-40 are the sites' own coordinates, within a few
  kilometres of the pads flown.

**13.4 Crew Dragon: a payload flown in the open (Demo-2).** src/data/satellites.ts
(`crewDragon`), `missionVehicle` in src/data/vehicles.ts, src/render/dragon.ts. Crew Dragon
flies on top of Falcon 9 without a fairing, so the vehicle a mission flies (`missionVehicle`)
is Falcon 9 with the fairing left off and an `exposedPayload` of 4.0 m diameter and 8.1 m
length, the capsule the top 4.5 m of it (en.wikipedia, *SpaceX Dragon 2*; the trunk is
3.7 m across, GCAT S46024). The simulation, the mass model, the aerodynamic table and the
drawing all take that vehicle:

- *Mass*: no 1,900 kg fairing to carry or drop; the payload is 13,055 kg — the capsule with
  its propellant, about 10,755 kg, and the trunk, about 2,300 kg (GCAT S45623/S46024, both
  marked as estimates there; Wikipedia gives 12,519 kg at launch). The rigid model carries it
  as a 4.0 × 8.1 m cylinder standing on the second stage.
- *Aerodynamics*: until separation the capsule is the nose — a widening from the 3.66 m stage
  to 4.0 m, the capsule's cone with its lift two thirds of its 4.5 m behind the tip, and the
  side area of the whole (`ascentAeroTable`); after separation the second stage's blunt top.
  The frontal area is the capsule's, 12.6 m².
- *Flight*: Demo-2 lifts off at 19:22:45 UTC on 30 May 2020 from LC-39A into the station's
  measured plane (74.49°, §13.2), for 190 × 211 km at 51.6° (JSR 779; GCAT A09591 for the
  second stage), the booster to the drone ship. Dragon's own flight to the station (Draco
  thrusters, docking 19 h later) is not modelled: the flight ends at separation. The launch
  escape (eight SuperDracos pushing the capsule off) is not modelled either.
- *Drawing*: the dimensions above; the side-wall taper, the four SuperDraco pods, the four
  windows, the trunk's half cover of solar cells and its four fins are drawn from photographs.

**13.5 The model against the flight.** src/ui/flown.ts, src/ui/flown-view.ts. Each historical
mission carries the real flight's event times and orbit (`WatchMission.flown`, sources as in
§13.1; ≈ marks a planned, rounded or second-hand value), matched to the n-th occurrence of the
simulation's own event. Watch's caption sets the real time beside the one just seen, the end card
and the panel under the mission result (Explore, Engineer) tabulate them with the orbit the
payload was left in (the last target orbit the simulation reported up to separation), and the
telemetry charts mark the real events in orange. Only a flight whose settings are unchanged — the
same vehicle, site, payload, mass and second of launch (`historicalFor`) — is compared.

Six-DOF flights as the viewer flies them, model − flight, s (tests/watch-missions.test.ts holds
each ascent event within a minute or 30 % of its flown time; tests/heavy/historical-docking.test.ts
the dockings):

| Flight | Strap-ons / SRBs | Fairing | MECO / core sep. | Upper-stage cut-off | Other |
|---|---|---|---|---|---|
| Soyuz MS-16 | −0.1 (≈118) | +0.3 (≈153) | −0.3 (≈288) | — | separation −5.1 (530); contact 6:29 against 6:08:15 |
| Soyuz MS-25 | +0.1 (117.8) | 0.0 (153.33) | 0.0 (287.7) | −2.9 (525.93) | separation −5.0 (529.2); contact 2 d 02:36 against 2 d 02:26:39 |
| ORBCOMM-2 | — | +5.4 (≈175) | −6.3 / −7.3 (≈140 / ≈144) | — | Max Q −32 (≈84); landing at LZ-1 −112 (≈604) |
| Angara-A5 1L | −4.1 (213.7) | −2.7 (345.1) | −2.5 (330.9) | +14.1 (≈733) | URM-2 separation +10.7 (738.4) |
| Demo-2 | — | — | −9.3 / −9.3 (153 / 156) | −14.0 (527) | Max Q −3.5 (58); landing on the ship −11.6 (562); Dragon separation −151 (720) |
| Hayabusa2 | −1.8 (107) | −6.0 (251) | −5.3 / −5.3 (396 / 404) | −10.7 (680) | — |

Measured on 2026-12-25. The differences are the model's, and mostly known: the Soyuz-2.1a's strap-ons, fairing and core go by
command at their flown times, and its third stage cuts off 3 s early. Falcon 9 Block 5 stands in for the 2015 Full Thrust, and even with
the drone-ship reserve sized for the mission its default pitch programme cuts off the first stage
9 s early on Demo-2's heavy crewed ascent; the model releases Dragon 15 s after its orbit is reached, where
the real stage coasted three minutes first. Angara-A5 flies the plan of the second flight
(VALIDATION.md, F17; measured on 2026-12-25), whose strap-ons and core part 5 s before the first flight's did; its URM-2 burns 417 s, as planned, where the
first flight's was cut off after 400.
H-IIA's model cuts off into a 250 km circle at 669 s, the real one at 680 s. The two dockings are the G07 profiles', copied from other flights (§9.2): the
four-orbit one is Soyuz TMA-19M's 6 h 21 min, and MS-16 was planned for 6 h 11 min.

*The drone-ship reserve, sized for the mission.* Found here: with the fixed 12 % every
drone-ship return held back (47.5 t on Falcon 9), Demo-2's second stage ran dry 100 m/s short in
the point-mass model, and the booster still landed with 11 t unburnt; flown expended, the same
ascent cuts off the first stage at T+152 s (the real one at 153 s) with nearly 1 km/s left. A lone
first stage bound for a drone ship now keeps what its return needs (`droneShipReserve`,
src/physics/vehicle.ts): the landing burn's 800 m/s and an entry burn from its separation speed
down to 550 m/s, the separation speed from the rocket equation over the mass the stage lifts less
1.1 km/s of ascent losses (Falcon 9 on Demo-2: 2.95 km/s ideal, 1.85 km/s at separation), iterated
because the reserve sets that speed — never more than the vehicle's `recoveryReserve`. On its own guidance Falcon 9
keeps 9.1 % (15.6 t) to 9.8 % (nothing), Demo-2 9.25 %, and Demo-2 now reaches its orbit with
845 m/s to spare in point-mass and 806 m/s in six-DOF, the booster on the deck with 6–8 t left.
An ascent searched for it keeps 7.6 % whatever it carries, as its webcasts show (`RECOVERY_LEFT`, §5.3).
Falcon Heavy's core keeps its 12 %. The rule does not fit it: left to itself it would settle near 17 %, since the core parts at 3.3 km/s, but
the entry burn has only the 42 to 45 s the core takes from 70 to 25 km, in which three engines burn 38 to 41 t. With the 9.4 t kept for its landing burn that is 11.5 to 12.3 % of
its 409.0 t. With 17 % it comes home with 20 t over.

**13.6 The first R-7s: Sputnik 1 and Vostok 1.** `HISTORICAL_VEHICLES` in src/data/vehicles.ts;
the spacecraft `ps1` and `vostok1` in src/data/satellites.ts. The vehicles of historical flights
are kept out of the fleet's generic orbit matrix (tests/fleet-*.test.ts, `npm run
test:sixdof-fleet`), which would ask a 1957 rocket for orbits it never flew; each is held instead to
its own flight — point-mass in tests/historical-vehicles.test.ts, six-DOF as Watch flies it in
tests/watch-missions.test.ts, both to the flown orbit — and to the data rules every vehicle keeps. They reuse the
fleet's R-7 stage ids, so the strap-ons and the core are laid out, drawn and flown as a rigid body
as Soyuz-2.1a's are: four main chambers and two verniers on each strap-on, four and four on the core.

No primary document on the rockets could be reached (roscosmos.ru and sputnik.rusarchives.ru
refused the requests); the vehicle values are secondary, and where the sources disagree the table
says which was taken. Zak is Anatoly Zak's russianspaceweb.com (*sputnik_lv*, *vostok_lv*,
*vostok1*), astronautix is Mark Wade's astronautix.com (*vostok8k72k*), W is Wikipedia (en and ru),
ESA is *The flight of Vostok 1* (esa.int). Vostok 1's own flight — its orbit, the TDU-1's times, the
separation and the two landings — rests on two primary documents: OKB-1's *Preliminary Report on the
Results of the Launch of the Third Vostok-3A Satellite-Ship with Pilot Yu. A. Gagarin on Board*
(3 May 1961; Wilson Center Digital Archive, document 260547, selected and annotated by Asif Siddiqi,
translated by Gary Goldberg and Angela Greenfield), "the report" below, and the FAI's record file
for the flight (fai.org, *record_file_gagarin_1.pdf*).

| | R-7 Sputnik (8K71PS) | Vostok-K (8K72K) |
|---|---|---|
| Strap-ons (each) | 42.0 t, 38.3 t propellant (Zak; W: 43.0 / 3.40 t dry) | 43.3 t, 3.71 t dry (astronautix); 330 kg of the propellant left unburnt, carried as dry mass (estimate) |
| RD-107 | 8D74PS: 793 / 975 kN, 247.6 / 304.2 s (Zak) | 8D74: 814 / 1,000 kN, 255.7 / 312.7 s (Energomash, on lpre.de; astronautix and W en 970 kN, 256 / 313 s) |
| Core (Blok A) | 99.1 t, 91.8 t propellant, 28.0 m (Zak; W: 94.0 / 7.5 t, 26 m) | 100.4 t, 6.8 t dry, 28.75 m (astronautix; W ru); 500 kg left at the cut-off, carried as dry mass (estimate) |
| RD-108 | 8D75PS: 914 kN, 303.1 s vac. (Zak); sea level from W's 241 / 308 s ratio: 715 kN, 237.2 s | 8D75: 745 / 941 kN, 247.8 / 314.8 s (Energomash, on lpre.de; W ru 941 kN; astronautix and W en 912 kN, 248 / 315 s) |
| Blok E | — | 7,775 kg (astronautix), 1,340 kg dry (Zak; astronautix 1,440), 2.84 × 2.56 m (astronautix); RD-0109 54.52 kN, 323.5 s (W; astronautix 326 s), 374 s |
| Nose | a 1.17 m cone over PS-1, released with it (W); its 1.0 m base and 40 kg estimated | the 0.8 t, 2.7 m shroud (Zak), off at T+156 s (ESA); its 6.8 m length from the 38.36 m stack, estimated |
| Spacecraft | PS-1, 83.6 kg, 0.58 m sphere, four whips of 2.4 and 2.9 m (W) | Vostok 3KA, 4,725 kg: the 2.3 m descent sphere and the 2.43 × 2.25 m instrument module (W) |

With these, the strap-ons of 8K71PS burn out at 117 s (flown 116.38 s) and its core at 298 s (295.4 s);
Vostok-K's strap-ons at 118 s (flown 119 s, the separation), its core at 303 s (about 300 s) and Blok E
can burn 374 s. That is the only set of these figures that runs from the core's cut-off at about T+300 s to
Blok E's at T+676 s: on astronautix's engines the strap-ons burnt out 5 s late and the core 15 s late, and its
1,440 kg dry Blok E holds 369 s. Neither the strap-ons nor the core burnt to the last kilogram (the core was
shut down by command), and the unburnt propellant is carried as dry mass, as the S-IC's is (§13.8): 330 kg a
strap-on and 500 kg in the core, estimates sized to the flown times, the liftoff mass unchanged.

These are the **Watch** runs from Gagarin's Start at the historical
launch times, with model minus flight in seconds: both of 2026-12-24. Lesson 5.3 is a separate
point-mass exercise: its 83.6 kg solution reaches 215 × 937 km in 96.1 minutes, against the historical 215 × 939 km and 96.2 minutes.

| Flight | Strap-ons | Shroud | Core cut-off | Last cut-off | Separation | Orbit, model (flown) |
|---|---|---|---|---|---|---|
| Sputnik 1, point-mass | −0.3 (116.38) | — | — | +5.3 (295.4) | +1.2 (314.5) | 214 × 935 km, 65.10° (214 × 938, 65.1°) |
| Sputnik 1, six-DOF | −0.4 | — | — | +5.9 | +1.8 | 214 × 934 km, 65.10° |
| Vostok 1, point-mass | +0.1 (119) | ±0.0 (156) | +3.2 (300) | −5.8 (676) | −5.8 (686) | 168 × 315 km, 64.95° (168 × 314, 64.95°) |
| Vostok 1, six-DOF | +0.1 | ±0.0 | +3.2 | −5.3 | −5.3 | 168 × 315 km, 64.95° |

(Vostok's orbits are its lowest and highest heights over the next revolution, radius less 6,378 km, as
GCAT's are, judged at the cut-off as `evt.parkingOrbit`, `evt.targetOrbit` and the end card report
them; below.)

Sputnik's core, the orbital stage itself, cuts off 5 to 6 s late on Zak's 91.8 t; the real one shut down
about a second early (en.wikipedia). With no upper stage its cut-off orbit is final, so the pitch
kick sets the apogee: 7° over 12 s, turning on at 0.5°/s, takes both models to within 4 km of the flown 938 km.

*Vostok 1's over-burn.* Vostok was meant for 168 × 230 km (Baturin, *Novaya Gazeta*, 11 April 2021,
from the archive; Kommersant gives 180 × 235 km). At T+156 s the power supply of the antenna of the
core's radio-control system failed, so the radio command to shut the core down did not pass: the core
stopped 0.46 s late on the backup time mark (its preliminary command 0.51 s late), 22.0 m/s fast, and
Blok E then ran 2.4 s longer than calculated — 25.43 m/s in all, and an apogee of 327 km. (Zak agrees
that the core ran about half a second long, and Chertok, *Rockets and People* vol. III, that its own
apparent-velocity integrator, set above the radio's velocity, shut it down; ru.wikipedia puts the failure on the third stage. The account
of a backup *timer* on Blok E that an earlier version of this section gave was wrong.) 25.43 m/s on a
168 × 230 km orbit gives 168 × 317 km; GCAT's 168 × 314 km is the orbit the model is held to. The model
flies it as it happened: the guidance is aimed at the planned orbit (`OrbitSpec.aim`), and where it
would have cut Blok E off, Blok E burns on with its attitude held until it is 25.43 m/s faster
(`OrbitSpec.backupCutoff`), then stops, logs `evt.backupCutoff`, and the flight is judged on the flown orbit. The model's core
burns to depletion and its guidance would take any excess on the core back out of Blok E's burn, so
the whole excess is flown on Blok E: 3.2 s and 55 kg. It is counted along the flight, as the excess of speed it is: Blok E's
nose stands 25° above the path by then, and counted along the nose, as it was until 2026-12-24, it would leave the orbit 2.4 m/s and
8 km of apogee short. Without it the flight is cut off at
168 × 228 km at T+667.0 s (point-mass). Cutting Blok E off at a fixed T+676 s instead would tie the
orbit to the pitch kick. The auto-tune (src/physics/autotune.ts) screens such an ascent against the
orbit it is meant to leave, the mission's 168 × 314 km read on its extremes, not against the aim it
is built to overshoot. `aim`, `backupCutoff`, `extremes` and the `deorbit` below are the record of
this one flight: another vehicle or payload, or any edit to the orbit in the setup panel or through
`configure_mission`, makes it a different flight and drops all four, keeping the plane
(`ownFlight`, src/config/validation.ts). A suborbital Vostok is refused, as is any lob with a
`deorbit`: of the capsules only Mercury's is built to come home from a lob (`suborbitalCapsule`).

*Vostok 1's orbit.* Both orbits, the planned and the flown, are measured as the sources measure them:
the least and the greatest distance from the Earth (`OrbitSpec.extremes`). The ascent is cut off on,
and the flight judged on, the lowest and highest altitude of the next revolution under J2
(`physicalApsides`, the six-DOF's own verdict for every orbit), in both models. The conic of one instant
is not that orbit here: at a cut-off at 63° N, where J2 pulls hardest, Vostok's, the tail-off done,
reads its apogee 18 km under the highest point it then reaches. Aimed on the conic, as they were
before, both models flew 168 × 331 km (nodal period 89.52 min), 17 km over GCAT. Against the sources:

| | Model, point-mass (six-DOF) | Flown |
|---|---|---|
| Lowest × highest, radius − 6,378 km | judged at the cut-off 167.6 × 315.2 km, flown 168.2 × 314.8 km (judged 167.6 × 315.5, flown 168.2 × 316.0) | 168 × 314 km (GCAT) |
| Above WGS-84 there, as flown | 185.0 × 331.0 km (185.0 × 332.1) | 181 × 327 km "from the Earth's surface" (the report; the FAI record file); on a 6,371 km Earth the model's are 175 × 322 km (175 × 323) |
| The conic after the tail-off, at the separation | 167.7 × 297.0 km (167.7 × 297.7) | — |
| Nodal period | 89.30 min | 89.34 min (GCAT); 89.44 min (OKB-1's report, its heights on 6,371 km) |
| Inclination | 64.95°, the plane held from liftoff (64.96° on the cut-off's conic) | 64°57′ |
| Perigee | at the insertion, 63.0° N 97.7° E, T+670 s (T+671 s) | near the insertion, over central Siberia (no source gives it: from the timing) |
| Apogee | T+3,234 s, 10:00:54, 59.3° S 107.6° W, 42.7 min after Blok E's cut-off (T+3,228 s, 59.0° S 108.3° W) | over the South Pacific, 44–45 min after insertion (Gagarin: "in apogee" about 10:04) |
| At the pressurising command, T+4,684.2 s | 11.49° S 9.55° E, 236.0 km (11.55° S 9.52° E, 236.5 km) | "over the west coast of Africa, near Angola" (en.wikipedia) |

GCAT's figures are OKB-1's 181 × 327 km less 13 km, and its 89.34 min is the period those extremes fly
under J2; on OKB-1's 6,371 km Earth they are 6 km higher, and 89.44 min theirs. The model stands with
GCAT, its perigee the planned 168 km. The judged pair is the next revolution under J2 alone from the
cut-off, the engine's tail-off counted: what ends the burn, and what the events and the end card
report. Flown on, both models reach within 0.6 km of it: the air at the 168 km perigee takes a little
off (an orbiting spacecraft's drag area there is 1 % of its mass in m², `orbitArea`: 47 m² for
Vostok), and the separation's push adds a little; the nodal period is the time between two
southward crossings of the equator of the point-mass flight left in orbit.

Both models cut Blok E off nose-up, 25° above the local horizontal, and climbing at 8 m/s: the plan of
the ascent (§5.1) spends the last stage's thrust against gravity to the end, where the closed loop
flown until 2026-12-24 came to the horizon by a nose-down turn of up to 3.8°/s in the last ten seconds.
So the insertion point is a little past the perigee and the apogee comes 92 s earlier and 3° short of
where that ascent had it. Vostok-K had a ceiling of its own on the command's swing for that turn, 3°/s
(`VehicleSpec.ascentCommandRate`); it is gone, and Vostok-K turns at most 1°/s as every other rocket
does. The two models agree at the retro-fire to 0.06° of latitude, 0.5 km of height and 5.2 km of the
landing along the track.

The pitch kick, with no flown value, is the model's free parameter, as it is for Sputnik: 2.6° in
point-mass and 4.2° as a rigid body (on the R-7's 65 % trim allowance, `R7_TRIM_SHARE_VEHICLES`),
both over 12 s from 50 m and turning on at 0.5°/s, bring Blok E's cut-off to T+670.2 s and T+670.7 s
with 136 and 127 kg of its propellant left. The rigid body will not fly every kick: held to 0.35°/s, or
kicked by 8°, its nose stands too far above the air it flies through and it breaks up. The spacecraft is let go 10 s
after the cut-off (ESA; `SatelliteSpec.separationDelay`), flown about T+686 s. The core's T+300 s is a rounded
figure (Zak gives 299 s); on the December 1960 flight its cut-off command was due at T+308–309 s
and Blok E's at T+676.61 s (Zak).

The R-7's engines did not throttle; `minThrottle`
0.7 stands for the verniers' authority. RD-0109 steered by turbine exhaust through control nozzles
of Blok E's own, drawn and flown as one gimballed chamber (estimated). The pad is Gagarin's Start
(Site 1/5) for both.

*Vostok 1 home.* The orbit carries a `deorbit` at T+4,684.2 s: the TDU-1's pressurising command at
10:25:04.2 Moscow time, by OKB-1's preliminary report of 3 May 1961 (as Baturin, *Novaya Gazeta*, 11
April 2021, and Lisov and Afanasyev quote it; Siddiqi's "67 minutes after" the 09:18:07 separation
agrees). The 10:25:34 the model used before is ru.wikipedia's, and the page it cites does not
contain it. Reaching orbit logs `evt.deorbitPlanned`, which keeps the viewer from ending the flight
there; from the pressurising command the spacecraft is flown home as a capsule, `VOSTOK_CAPSULE` in
src/physics/rigid/escape.ts, by the same rigid descent as Mercury's (§13.7), with what Vostok adds:

| | Model | Flown |
|---|---|---|
| Attitude | set before the burn and held inertially through it: in the orbit plane, against the flight, `retro.pitch` above the local horizontal at the launch command: 4.7°, RECONSTRUCTED from the landing (below) | single-axis solar orientation, held by gyros; no source gives the angle |
| TDU-1 | the launch command 2.2 s after the pressurising command, full thrust 1.5 s later; 15.69 kN at 266 s, its 6.0 kg/s out of the instrument module; the fuel out at +42.2 s, the thrust falling over its last second (estimate): 132.0 m/s | 1,600 kgf (Feoktistov, *Космические аппараты*, 1983; GCTC; Gudilin), 266 s (astronautix), 280 kg; a check valve that did not close lost fuel into its separator bag; 132 m/s of the 136 set (Chertok, from Fomin, *Novosti Kosmonavtiki* 2002/4) |
| Cut-off | the rest of the 280 kg vented by the timer's cut-off at +44.0 s; a moment spins the pair to 30°/s about a transverse axis (axis estimated) | no main command, so the lines stayed open and oxidiser and gas at about 60 atm vented through the chamber and the steering nozzles until the timer cut it off at 10:25:48.2; "no less than 30°/s" (Gagarin's report) |
| Separation | no main command, so no separation; the straps at T+5,340 s, the cables parting 4 s later (estimate), at 135 km: the instrument module goes, 1,985 kg, a body of its own (below) | the thermal sensors' backup (150 °C on the hull) fired the straps at 10:36 (the report; Gagarin's clock read 10:35); the cable mast's circuit ran through the straps' cutters, and the cables held the modules "a few seconds" (Siddiqi, *The Space Review*, 2015); 130 km (Baturin's chronology) to 150–170 km. The older story of ten minutes on the cables was that wait for the backup |
| Entry | the 2.3 m sphere, 2,460 kg: a sphere's drag, 0.96 hypersonic, 1.0 transonic, 0.45 subsonic (Hoerner ch. 16; Bailey and Hiatt 1972), along the flow through its centre (Feoktistov §3.5); its CG 0.2 m toward the heat shield (estimate) | ballistic; "over 10 g" by Gagarin's report, 8–10 g in most accounts |
| Hatch and seat | at 7 km above WGS-84, hatch No. 1 (25 kg, estimate) and the 1.5 m² pilot chute; 2 s later the seat, 336 kg with Gagarin (astronautix: 7.1 % of the ship), at 20 m/s out of the hatch, 64° off the sphere's axis; each a body of its own (below) | hatch at about 7 km, the seat 2 s later at up to 20 m/s, on rails 64° off the axis (Feoktistov §9.6); 10:42, to the minute (Zak; Pervushin); planned for 10:44:12 (Kamanin's diary, 11 April 1961, from Feoktistov's briefing) |
| Parachutes | braking 18 m² at 4 km (C_D 0.6), main 574 m² at 2.5 km (C_D 0.55; estimates) | 4 km and 2.5 km (Feoktistov §9.6; GCTC) |
| Landing | the sphere, 2,099 kg (GCAT 2,125), 10.3 m/s | the sphere at 10:48 (the report), about 10 m/s, about 1.5 km from Gagarin (the report; about 4 km by Gagarin's own report, which puts it near the Volga's bank); Gagarin at 10:53 (the report; 10:55 officially, the FAI record file) at 51°16′ N 45°59′ E (the report), where his monument stands at 51°16′14″ N 45°59′50″ E |

*The height datum.* The orbit is flown in radius: GCAT's 168 × 314 km are the radius less 6,378 km
(McDowell, GCAT's *Orbits*), as the model's heights are on its 6,378.137 km sphere. The air and the
ground are not on that sphere. The atmosphere's heights are above sea level, the geoid, within about
100 m of the WGS-84 ellipsoid, and the ellipsoid lies 21.4 km × sin²(latitude) below the sphere:
0.8 km at 11° S where the TDU-1 fires, 5.3 km at 30° N, 11.1 km at 46° N, 12.9 km at 51° N. A
sphere that decelerates over 30–50° N, flown on the sphere's heights, meets the air some 10 km too
high and comes down 336 km short (point-mass), some 27 km of landing for each kilometre of datum. So
the return reads every height above the ellipsoid (`DescentCapsule.datum: 'wgs84'`,
src/physics/geodesy.ts, the `geodetic` the long-term propagator's density used before W-O): the air and the Mach number, the
barometric commands of the hatch and the parachutes, the ground, the events' altitudes, and the
simulation's own altitude and (geodetic) latitude from the pressurising command until the sphere is
at rest. The switch comes at 11.2° S, where the two heights differ by 0.8 km. The ascent and the orbit
stay on the sphere, and so do Mercury-Redstone 3 and the Soyuz aborts, whose sites are placed on it.

*The pitch.* What the sources do not give is the angle of the thrust line: the solar orientation's
set angle is not published, and the landing turns on it. It is the one number of the return that is
fitted, and it is fitted to the landing: `retro.pitch` = 4.7°, RECONSTRUCTED, the angle that brings the
sphere down on its place by Smelovka along the track in the app's own model, with the orbit's
plane held from liftoff (below) and the return flown in the wind measured that morning: 1.8 km beyond it
in point-mass and 3.4 km short of it in six-DOF. The place is 1.5 km west of
Gagarin's monument (`SPHERE_LANDING` in tests/vostok1-harness.ts; the direction is an estimate), and
whatever else the model has wrong along the track goes
into the angle too. The wind carries the landing 2.4 km further along the track than still air.
The angle was 2.51° until 2026-12-24, on the ascent that reached the horizon by a fast turn: the
insertion a little past the perigee leaves the ship 7.6 km lower at the retro-fire, and 2.2° more brings
the landing back. The landing moves 51–58 km a degree, 56 km near 4.7°; the time of the 7 km point, which opens
the hatch, hardly moves:

| `retro.pitch`, point-mass | 0° | 2.5° | 4° | **4.7°** | 5° | 6° |
|---|---|---|---|---|---|---|
| sphere's landing | 49.58° N 43.74° E | 50.47° N 44.87° E | 51.03° N 45.61° E | 51.29° N 45.97° E | 51.41° N 46.13° E | 51.80° N 46.68° E |
| along the track from its place, km (+ long) | −246.1 | −118.5 | −37.3 | +1.8 | +18.8 | +76.5 |
| sphere down, T+ s | 6,074 | 6,092 | 6,103 | 6,109 | 6,111 | 6,119 |
| the hatch at 7 km, Moscow time | 10:44:04 | 10:44:21 | 10:44:33 | 10:44:38 | 10:44:40 | 10:44:48 |

Kamanin's diary records that in flight the ballistics put the landing for this orbit 110 km south of
Stalingrad, about 400 km short of where the sphere came down. In the model the full 136 m/s on a level
line comes down 363 km short of the place (48.76° N 42.74° E), of which the 4 m/s are 117 km and the
4.7° the other 246 km; the remaining 40 km or so of Kamanin's figure is the in-flight prediction's own,
which the model cannot attribute.
Lisov puts the landing 180 km short of the pre-launch aim in the Kuibyshev region; the planned
orbit (168 × 227 km as flown in the model), fired the same way with 136 m/s on a level line, comes down
17 km from the sphere's place (14 km beyond it), so that figure is not reproduced either.

The reconstructed angle is physically plausible. It is small: the burn loses nothing to it
(cos 4.7° = 0.997), and it turns 11 m/s of the 132 outward. And it has the sign and size an attitude
computed for the planned orbit would have: the over-burned orbit goes round slower and was cut
off 3.2 s later, and at the pressurising command it had the ship 3.63° of its orbit behind the
planned flight's place (both flown in the model). A line set level and against the flight for that
place, and held inertially by the gyros as the orientation system held it, points 3.63° above the
local horizontal where the ship was; the reconstruction is within 1.1° of it. The other inputs move
the landing as much (measured on the ascent flown until 2026-12-24): 6.8 km for each second of the retro's time, 28 km a metre per second of its Δv,
24 km for each kilometre of the perigee's height (2.7 km the other way for each of the apogee's) —
and they are the orbit's and the burn's, which is why the orbit above had to be right first.

Flown at 4.7° in point-mass (six-DOF in brackets): 132 m/s, its line 4.7° above the horizontal;
the straps at T+5,340 s at 136 km, the cables 4 s later at 135 km; the instrument module
broken up at 78 km at T+5,593.0 s (5,592.7); 100 km at T+5,501 s, 37.9° N 32.7° E (5,501,
37.8° N 32.6° E); 8.9 g at the peak; the hatch at T+5,858.3 s and
the seat at 5,860.3 s, 10:44:40 (5,858.6 and 5,860.6); the sphere down at T+6,108.5 s, 10:48:48
(6,108.8), at 10.3 m/s, at 51.294° N 45.971° E (51.260° N 45.920° E): 1.8 km beyond its place along
the track (3.4 km short) and 1.9 km across it (2.2), the place to the south-east of the track, 2.6 km
from it in all (4.0). Gagarin is down at T+6,632.4 s, 10:57:32 (6,632.5), at 51.292° N 46.050° E
(51.257° N 45.997° E): 5.5 km east of the sphere (5.4), in the morning's westerly (below), and 4.3 km
from his monument (1.5). Against the flown times: the TDU-1's three to the tenth of a second and the
straps at 10:36, as they are set; the sphere 48 s after 10:48; the seat 160 s after 10:42
(the planned 10:44:12 is T+5,832 s); Gagarin 152 s after the official 10:55 and 272 s after the
report's 10:53.

*What the model does not reproduce, and why.* Three of the return's flown figures are out of its
reach, and nothing in it is tuned to reach them.

- *The ejection at 10:42.* The 7 km point, where the barometric sensors blow the hatch, comes at
  10:44:38 in both models, 2 min 38 s after the 10:42 of the accounts and 26 s after the planned 10:44:12.
  It is fixed by two documented figures: the TDU-1's pressurising command at 10:25:04.2 and the
  landing place. Between them the time is the orbit's and the entry's: moving the retro-fire a second
  moves the hatch 0.93 s and the landing 6.8 km, and the pitch, the one fitted number, moves the hatch
  only from 10:44:04 to 10:44:48 over 0–6° while it moves the landing 323 km (the table above). So in
  the model no flight that fires at 10:25:04 and lands by Smelovka reaches 7 km before about 10:44,
  and 10:42 cannot be flown; the plan's 10:44:12 is within 26 s of it. (The planned flight itself,
  fired with 136 m/s on a level line, reaches 7 km at 10:43:44 in the model,
  coming down 17 km from the place.)
- *Gagarin down at 10:53 or 10:55.* From the same 7 km the sphere comes down in 250 s, on its braking
  and main parachutes, and Gagarin in 772 s, on his seat's chute and then his two canopies, both
  models to a second. Most of his time is the last 4 km under the canopies, whose areas are documented
  (their drag coefficient, the reserve's share and his mass are estimates), at the 4–5 m/s he is
  reported to have landed at (the model's 4.7 m/s). So he lands 524 s, 8.7 min, after the sphere
  whenever the ejection is, where the report has 5 min (10:48 and 10:53) and the official account
  7 min (10:48 and 10:55). With the sphere on its time he is down at 10:57:32 in both models: 2 min 32 s
  after the official 10:55 and 4 min 32 s after the report's 10:53. The flown times do not hold
  together under these canopies either way: the 772 s from a 10:42 ejection would give the official
  10:55 (10:54:52), but the sphere's 250 s would then put it down at 10:46, not 10:48.
- *Gagarin 1.5 km from the sphere.* In the measured wind he lands 5.5 km east of it (5.4), against
  about 1.5 km by the report and about 4 km by his own report; in still air the model puts him
  0.04 km from it (0.15). The difference is the wind, about 10 m/s under the canopies, over the 524 s
  he spends on them after the sphere is down (below). The wind is Saratov's, 32 km to the north,
  taken for the whole area, and Gagarin steered his canopy, which is not flown.

*The orbit's plane.* The miss across the track was the ascent's plane, and Vostok-K now flies it as the
R-7 did. The R-7's control system held the plane it was launched in: the autonomous system's normal and
lateral stabilization (NS and BS) and the radio system's correction, from the ground, of "deviations
from the desired trajectory" (Siddiqi, *Challenge to Apollo*, NASA SP-2000-4408, pp. 130 and 137)
brought the centre of mass back onto the firing plane set at the pad; it did not choose a new plane
through wherever the rocket had got to. The app's closed loop does exactly that unless told otherwise
(`AscentGuidance` flies into the plane through the vehicle's position with the target inclination). At
liftoff the Earth's rotation carries the rocket across its plane at 260 m/s (323 m/s east at the pad,
the plane heading 37.5° east of north); the launch heading takes that out only as the speed builds, and
a law that accepts whatever plane this leaves ends in the plane through the pad about 190 s after
liftoff (the planner's `T_PLANE`, 200 s, is that figure): the node 0.8° east of the plane through the
pad (as placed) at liftoff, and the sphere 28 km (six-DOF 32 km) across the track from its place, the
place to the north-west. So Vostok-K carries `targetPlane`, as the Saturn V does (§13.8): when the
mission fixes its plane, the closed loop steers into it, the distance from it and the speed out of it
brought to zero together. Vostok 1 fixes it (raanMode `fixed`): the plane through the pad at liftoff,
09:06:59.7 Moscow time, at 64.95°. The pad is taken where it is. The sites stand on the 6,378.137 km
sphere at their geodetic latitude taken as geocentric, which puts Gagarin's Start 0.193° (21 km) north
of its geocentric 45.728° on WGS-84. That convention is every mission's until R4.5 moves the sites onto
WGS-84 (D-51); only the plane is
computed from the true pad: its node 326.653° from the equinox of date (GMST 291.957° at liftoff;
tests/historical-vehicles.test.ts recomputes it), where the plane through the pad as placed has
326.442°. The rocket lifts off from the pad as placed, 13 km off that plane, and is steered onto it in
the climb. Measured in the wind on the ascent flown until 2026-12-24, at its 2.51°, point-mass (six-DOF):

| Plane | Node at the cut-off | Across the track at the landing | Blok E left, cut-off |
|---|---|---|---|
| free: through wherever the vehicle is (before) | 327.24° (327.31°) | 28.3 km (32.0), the place north-west | 123 kg, T+671.1 s (115 kg, 671.4 s) |
| held: through the pad as placed, 326.442° | 326.49° | 11.1 km, the place south-east | 76 kg, T+673.7 s |
| **held: through the pad where it is, 326.653°** | 326.69° (326.69°) | 0.5 km (1.0), the place south-east | 103 kg, T+672.3 s (92 kg, 672.8 s) |

(The node of the cut-off's conic at 63° N reads 0.04° east of the plane flown.) Holding the plane costs
Blok E 20 kg of its propellant (six-DOF 23 kg), its Δv left falling from 64 to 53 m/s (59 to 48), and
puts its cut-off 1.2 s later (1.3 s): inside the flown 676 s and with 90 kg or more left in both
models. The ascent flown now holds the same plane and lands 1.9 km (2.2) across the track from the place. The plane through the pad as placed would cost more than twice
that: it lies 0.21° west of the true one, further against the drift.

*What the sphere leaves behind.* Each body flies itself from its release (§8, `DebrisFlight`), on
the WGS-84 heights of the return. The flight's status stays `abort`, the note `vostokSphereDown`,
while the sphere lies on the steppe turning with the Earth and Gagarin is still in the air; it
becomes `landed` (`vostokLanded`) only once he is down, so the headless loops, the harness and the
viewer's end wait for him.

- *The instrument module* (src/physics/sim/module-entry.ts) leaves as the cables part. It keeps
  the pair's state and its 30°/s tumble, as a rigid body with its own `bodyId`, its drag through
  its CG on its mean projected area (a 2.2 × 2.25 m cylinder, C_D 1.0: estimates). The heat at its
  stagnation point warms a thin aluminium skin, and it breaks up at 78 km. It never came back and
  nothing of it is on record as found ("burned up", Siddiqi; GCAT's decay 07:40 UTC). Of its
  pieces only the mass is sourced: 1,985 kg in all after the burn, the TDU-1 unit 396 kg dry
  (Feoktistov) with an engine of about 100 kg (astronautix 98 kg). The split is an estimate, in
  57 pieces flown as seven records of alike pieces: the steel engine; two aluminium toroidal
  tanks; eight frame members; eight steel ball bottles; six batteries; 24 equipment boxes; and
  eight shell panels. Whatever the model gives is what is reported (`evt.moduleBurnedUp`); no
  piece is made to burn up.
- *Hatch No. 1* falls as a tumbling 1 m disc (C_D 1.2 on its mean area, estimate), blown off at
  10 m/s (estimate).
- *Gagarin* (src/physics/sim/crew-descent.ts) is a point mass with the drag of whatever he hangs
  from, by RK4 in 5 ms steps while a canopy fills. The sequence is Feoktistov §9.6, GCTC, Svergun
  and Baturin (2021) and RussianSpaceWeb. He leaves on his seat on its 2 m² stabilising chute
  (C_D 0.6, estimate), which opens 0.45 s out. At 4 km, by the barometric sensor, the 83.5 m²
  main comes out and he leaves the seat, which falls on its own. The 56 m² reserve comes out too
  at 3 km, hangs and fills (60 % of its drag area beside the main: an estimate). The canopies'
  C_D is 0.75 and their fill time 8 diameters over the opening speed (Knacke). The survival kit
  goes 10 s after he leaves the seat (it was lost; when is an estimate). The 336 kg divides into
  Gagarin 70 kg (low confidence), the SK-1 suit 20 kg, the parachutes 20 kg, the seat back 10 kg
  and the kit 43 kg (Baturin), with the seat's 173 kg the rest (estimates but the suit and the
  kit). The seat's push back on the sphere, about 3 m/s at 7 km that the air soon takes off, is
  left out.

Point-mass (six-DOF in brackets):

- The module breaks up at 78.0 km at T+5,593.0 s (5,592.7). 8 of its 57 pieces burn up (the
  frame members); 49 reach the ground with 591 kg, 30 % of it, the last at T+6,942 s (594 kg,
  6,940). That is about the share of a large body's mass the survivability analyses expect to
  survive.
- Gagarin leaves his seat at 4,000 m at T+5,892 s, 68 m/s. His main opens at 8.7 g.
  The reserve comes out at 3,000 m at T+6,036 s.
- He lands at T+6,632.4 s, 10:57:32 (6,632.5), at 4.7 m/s, 5.5 km east of the sphere (5.4), at
  51.292° N 46.050° E (51.257° N 45.997° E), 4.3 km from his monument (1.5). That is 8.7 min after
  the sphere. In still air he would come down 0.04 km from it (0.15): the distance between them is
  the wind, westerly through his whole descent that day (below).
- His descent from the seat's ejection takes 772 s, the sphere's from the hatch 250 s, in both
  models (above: what that does to the flown times).
- The replay records the return (src/replay/recorder.ts, `vostokInterval`) every second through the
  retro-fire, every 2 s above 100 km, four times a second from 100 km down to 20 km, twice a second
  from there until the sphere's main is open, every second under it, and every 5 s while the sphere
  waits on the ground for Gagarin; before it, Blok E's burn above 140 km every second
  (`RETURNING_VACUUM_INTERVAL`) and the orbit every 30 s, every 10 s in the last two minutes before
  the pressurising command and every second in its last ten, and every 5 s while Blok A or a fairing
  is still coming down between 10 and 100 km (`FALLING_INTERVAL`).
  On the W-L head the six-DOF recording had 4,848 frames out of 6,000 with no
  thinning. The estimated frame peak of 101,678,540 bytes exceeded the 101 MB
  limit. The recorder and worker mirror now reuse a previous frozen list only
  when every field of every stage or booster matches. The estimate charges a
  shared allocation once. The limit, cadence and independent rotation tracks
  stay unchanged. On the 4,646-frame point-mass recording the estimated frame
  size went from 34.36 to 32.78 MB and retained heap fell by 2.43 MB. See
  [the replay evidence](development/reports/W-L-rerecord.md). The six-DOF
  check is `tests/heavy/vostok1-recording.test.ts`.

  (The point-mass flight steps whole steps (`sim.suggestedDt()`, `src/replay/recorder.ts:862-889`):
  no step is cut at the end of a recorder's packet, and a packet's length decides only when a step
  is flown. The six-DOF takes the same steps at any packet.)

*The wind that morning.* The return, and everything it lets go of, flies in the wind measured at
Saratov, 32 km north of where Gagarin came down (`OrbitSpec.deorbit.wind`,
src/data/measured-winds.ts, read by src/physics/measured-wind.ts), from the pressurising command
on; the six-DOF wind scenarios and the Monte Carlo's dispersed wind stay the ascent's. Upper air:
NOAA NCEI's radiosonde archive (IGRA2), station 34172, the ascents of 12 April 1961 at 00 and 12
UTC, standard levels only. At 00 UTC 15 m/s from 300° at 850 hPa (1.4 km), 18 m/s from 300° at
700 hPa (2.9 km), 29 m/s from 290° at 500 hPa (5.3 km) and 42 m/s from 290° at 400 hPa (6.8 km),
where its winds end; at 12 UTC 11 m/s from 240°, 10 m/s from 260°, 15 and 20 m/s from 270°, and 29–31
m/s from 260–270° from 300 to 100 hPa (8.7–15.9 km). Volgograd and Samara agree on the jet. At the
surface, NOAA's Integrated Surface Database, the station's synoptic reports: 3.1 m/s from 270° at
06 UTC and 5.1 m/s from 230° at 09 UTC (whole knots in the archive), Gagarin's "солнце, ветерок".
This is the strong westerly at 7 km that RussianSpaceWeb says drifted the sphere and Gagarin east,
away from the Volga. The wind is read linearly in height and in time, its east and north
components: at the landing, about 07:50 UTC, 4 m/s from 240° at the ground, 11–15 m/s from
265–280° from 1.4 to 4 km, 28 m/s from 280° at 7 km. The station's wind is taken for the whole area. Above
the record's top, 15.9 km, it is let fall off to calm at 20 km (an estimate; calm straight above
15.9 km would put the sphere 0.3 km further west); outside 00–12 UTC that day the record is not
flown.

| | still air | the wind of 12 April | flown |
|---|---|---|---|
| the sphere's landing | — | 3.6 km further east: 2.4 km along the track, 2.8 km to its right | |
| Gagarin's landing | — | 9.2 km further east | |
| Gagarin from the sphere | 0.04 km (0.15) | 5.5 km, east of it (bearing 93°) (5.4) | about 1.5 km (the report); about 4 km, the sphere near the Volga's bank (Gagarin's report) |

(point-mass, the plane held; six-DOF in brackets; measured on the ascent flown until 2026-12-24, at
its 2.51°, whose return meets the same air.) The two ascents alone bracket it: 4.9 km on the 12 UTC winds, 8.0 km on the 00 UTC winds.
The wind under the canopies is about 10 m/s, so the distance follows the time Gagarin spends on his
parachutes after the sphere is down: 524 s in the model, which the canopies set (above); the 5–7
minutes of the flown times (10:48 to 10:53–10:55) would take 1–2 km off. Gagarin also steered his
canopy, which is not flown. The sphere's 2.4 km along the track is 0.04° of the reconstructed pitch.

`tests/vostok1-harness.ts` compares the landing against 15 km overall
and 10 km in each component, and both models meet all three limits.
`tests/historical-vehicles.test.ts` also checks the plane of the ascent.
tests/vostok-descent.test.ts covers the burn,
the spin, the separation and the sphere's drag; tests/entry-heating.test.ts and
tests/crew-descent.test.ts cover the bodies; tests/measured-wind.test.ts the wind.

**13.7 Mercury-Redstone 3.** The vehicle `mercuryredstone` in `HISTORICAL_VEHICLES`, the spacecraft
`mercury` in src/data/satellites.ts, the capsule's flight home `MERCURY_CAPSULE` in
src/physics/rigid/escape.ts. Alan Shepard's Freedom 7, 5 May 1961, 14:34:13 UTC, from Launch Complex
5 at the Cape (28.43944° N, 80.57333° W, 14 km south of the Cape site's point: a mission that
names its pad, `padId`, flies from the pad's own point). Sources: NASA, *Postlaunch Report for Mercury-Redstone No. 3* (June 1961),
PR; NASA TM X-53107, *The Mercury-Redstone Project* (1964), TM.

| | Value | Source |
|---|---|---|
| Liftoff mass | 29,982 kg with the capsule | TM Table 8-1 |
| Booster | 3,717 kg dry, 24,432 kg of alcohol, LOX, peroxide and residuals (the difference); 1.778 m across, 17.98 m | TM §4.2.1 |
| A-7 as flown | 350.8 kN, 214.8 s at sea level (TM Table 8-1); 395.9 kN in vacuum (thisdayinaviation.com), 242.4 s from the same flow | TM, secondary |
| Burn | 143.5 s planned, cut off at T+141.8 s; model 146.7 s from the tanks | PR |
| Capsule | 1,832.6 kg with its tower, 1,295.1 kg after the tower and the separation, 1,169.8 kg without the retropack; 1.892 m shield | PR |
| Retros | three, at T+5:14.1, 5:18.8, 5:23.6 (separation + 161.8, 166.5, 171.3 s), 1,000 lbf (4,448 N) each; burn 10 s (estimated); pack off at T+6:13.6 | PR |
| Parachutes | 6 ft drogue at 21,000 ft (6.4 km, T+9:38.1); 63 ft ring-sail main, 290 m², at 10,600 ft (3.23 km, T+10:14.8) | PR |
| Arc | separation at T+2:32.3, 74.3 km, 2,252 m/s inertial at 39.01° up; apogee 187.5 km; 487.3 km down range; splashdown T+15:22 at 27°13.7' N, 75°53' W | PR |

The target is the conic through the flown separation state: 187.5 km apogee, perigee −6,214 km.
The flown heading, 105.2° Earth-fixed at the separation, is an inclination of 30.55° taken as inertial
(101.6°) — but the model's arc, flown from LC-5, then curves on to land 17–21 km south of the
recovery point. The report's splashdown point is itself 7 km short of its 487.3 km range (a
great circle from LC-5 of 480.4 km, bearing 105.17°), so the two cannot both be met; the target's
inclination is **30.3°**, between them: the separation heading 104.8° (0.4° off the flown), the
pre-W-L splashdown 11–16 km from the recovery point, 490–496 km down range. `OrbitSpec.descending` makes the plan fly the southbound of the two
launch solutions, as MR-3 did out of the Cape; without it the plane is flown north-east. The drag
coefficients, the parachutes' reefing and the capsule's inertia are estimates.

*What changed to fly it.* A lobbed arc is cut off far under 100 km, on its way up, the moment its
apogee reaches the target's (`AscentMonitor.checkSuborbitalAscent`), and judged once; the capsule
then rides the spent booster to its separation 10.5 s later (the flown interval) and is flown home by
`EscapeFlight` in its new mode `capsule`: ballistic over the top, retros against the flight
direction, the pack off, the heat shield first into the air, drogue, main, the water. The same
rigid-body flight as a Soyuz abort's descent module (§8), with the capsule's own mass, size, CG
(0.6 m above the shield's face, estimated), parachutes and retros; Soyuz's descent module is
`SOYUZ_DESCENT`, with its values unchanged. The Redstone had no closed-loop guidance, only a tilt
programme; the model flies its own gravity turn, whose pitch floor (3° kick, falling 0.34°/s) was
set so that both models cut off on the flown arc.

Model − flight, s, and the landing:

| | Max-Q | Cut-off | Separation | 1st retro | Drogue | Main | Splashdown | Peak g | Down range | From the real splashdown |
|---|---|---|---|---|---|---|---|---|---|---|
| Flown | 84 (28.1 kPa) | 141.8 | 152.3 | 314.1 | 578.1 | 614.8 | 922.0 | 11.0 | 487.3 km | — |
| Point-mass | −10.2 (31.2 kPa) | −5.5 | −5.5 | −5.2 | −9.5 | −10.9 | −15.8 | 11.6 | 496 km | 16.4 km |
| Six-DOF | −10.4 (30.9 kPa) | −5.6 | −5.6 | −5.6 | −9.8 | −11.2 | −16.1 | 11.3 | 490 km | 11.4 km |

The model's Redstone burns out 5.5 s early on the same arc, and everything after is timed from the
separation, so it follows. Max-Q comes 10 s early and 3 kPa higher: the gravity turn is steeper low
down than the tilt programme. The parachute times are set by heights, so they depend on the fall, not
the clock; the capsule comes down 16 s early because its drag after the main opens is estimated.
The point-mass and six-DOF cases (`tests/historical-vehicles.test.ts` and
`tests/heavy/mercury-redstone.test.ts`) still meet the timing and 11 ±1.5 g
checks in `tests/mr3-harness.ts`. The point mass comes down 512.911 km downrange,
25.611 km from the 487.3 km reference. The six-DOF range is inside the 25 km
band. Both splashdown positions miss the separate 25 km limit, by distances
from the actual site of 32.772 and 28.569 km respectively.

**13.8 Apollo 11 on the Saturn V, launch to parking orbit (part 6a).** The vehicle `saturnv506` in
`HISTORICAL_VEHICLES`, the spacecraft `apollo` in src/data/satellites.ts. 16 July 1969, range zero
13:32:00 UTC, LC-39A, flight azimuth 72.058°. Sources: the Saturn V flight evaluation report for AS-506,
MPR-SAT-FE-69-9 (FER), and NASA SP-4029 (*Saturn V Launch Vehicle Flight Evaluation* summary tables).
The mission from the parking orbit on — the S-IVB's restart for the Moon, the spacecraft's own
flight to the Moon — is §13.9 and §13.10, the lunar orbit §13.11, the landing §13.12 and the rendezvous
back to the CSM §13.13 and the way home §13.14.

| | Value | Source |
|---|---|---|
| S-IC | 130,423 kg dry, 2,145,798 kg RP-1 and LOX, 2,468 kg other; 28.4 t left at separation | FER Table 20-9; SP-4029 Table 23 |
| F-1 | the flow burned in flight, 2,654.8 kg/s an engine (Table 5-2, hold-down release to OECO, over Table 2-2's engine-seconds, less the gaseous oxygen kept; Fig. 5-3 reads the same), at 264.5 s at sea level and 304 s above 40 km → 6,886.2 / 7,914.6 kN. Table 5-1's 6,719 kN is the thrust reduced to standard inlet conditions, which the flight beat by 2–4 % | FER Tables 5-1, 5-2, 2-2, 20-9, Fig. 5-3 |
| S-IC tilt programme | the commanded pitch of FER Fig. 11-1, digitised (±0.5°), turned to the local horizon by the range angle and the Earth's turn since guidance reference release; tilt from T+13.2 s, arrest at T+160.0 s, held to T+204.1 s | FER Fig. 11-1, Table 2-2; Boeing D5-15560-6 Table B-III |
| S-II | 36,158 kg dry, 443,236 kg LOX and LH2, 572 kg other; 3.3 t left at cut-off | FER |
| J-2, S-II | 5,141.5 kN for the stage and 423.2 s at ESC +61 s (mixture ratio 5.5) | FER §6.3 |
| S-II mixture shift | at about T+498 s: 3,082.8 kN on four engines (770.7 kN each); 427 s (Fig. 6-3's stage Isp after the shift) | FER §6.3, Fig. 6-3 |
| S-IC/S-II interstage | 5,206 kg: 614 kg stays with the S-IC; the 3,982 kg ring, with its 609 kg of ullage-motor propellant, dropped at T+192.3 s | FER |
| S-II/S-IVB interstage | 3,663 kg, with the S-II | FER |
| S-IVB, IU | 11,273 kg dry, 751 kg other, IU 1,939 kg; 107,095 kg LOX and LH2; J-2 901.2 kN, 428.7 s (first burn) | FER |
| Spacecraft | CSM 28,806 kg, LM 15,095 kg, SLA 1,792 kg, escape tower 4,042 kg (off at T+197.9 s) = 49,735 kg | SP-4029 |
| Times | CECO 135.20; OECO 161.63; separation 162.30; S-II start command 163.04; CECO ESC +297.58 (460.62); S-II cut-off 548.22, separation 549.00; S-IVB start 552.2; cut-off 699.33; insertion 709.33 | FER |
| Orbit | 183.2 × 186.0 km, 32.521°; the node 123.088° east of the launch meridian at guidance reference release (T−17 s) — 359.624° from the mean equinox of date | FER Table 4-5 |
| Insertion + 10 s (709.3 s) | 191.1 km, 7,793.1 m/s, 0.012°, heading 88.848°; 32.672° N, 52.694° W | FER Table 4-5 |

*New in the model.* `StageSpec.engineEvents` are planned changes in a stage's engines during its burn, s
after its first ignition: an engine shut down early (the centre engines of the S-IC and S-II, index 4
of the layout, which the six-DOF budget loses as it loses an engine the FDIR shuts down, §2j) or a new
operating point for every engine (the S-II's mixture shift), which replaces the stage's engine
where every consumer reads it — point mass, six-DOF mass model, guidance. `StageSpec.jettisons` drop a
mass during the burn: an `interstage` off the stage's dry mass, a `tower` off the payload's. Events
`evt.ceco`, `evt.mixtureShift`, `evt.interstageSep`, `evt.towerJettison`.

*Approximations.* Since 2026-10-01 the loads are the FER's, not the clock's (docs/FLIGHT-PROFILE-METHOD.md):
the S-IC's is what its F-1s expelled from the hold-down release to the LOX running out, the outboard
tail-off and the 27.9 t the model burns on the pad from its ignition (T−2.5 s here; the real build-up
from T−8.9 s took 39.3 t), with what was left at separation, the gaseous oxygen and the small ring
carried as dry mass, so the stack weighs 2,898.9 t at liftoff (2,899.0 t at first motion) and 825.0 t
at the S-IC's cut-off (827.3 t flown). The LOX runs out at T+161.40 s (flown 161.63) by
construction, since the flow and the load are the same consumption; the state there is the check. The S-II's is the FER's best estimate at the start command less what was left at the
cut-off signal (Table 6-2), started at T+165.72 s, where the build-up's propellant at full flow puts
the flown mainstage. Before, the S-IC carried 2,053,900 kg and the S-II 442,530 kg held to the clock,
hiding an F-1 flow 2.5 % low; the stack lifted off 61 t light. The ullage-motor propellant rides with
the ring until it drops. The clock's zero is range zero; the flown liftoff, T+0.63 s, is not modelled.
Both flight models fly the published tilt programme (`GuidanceParams.pitchProgram`, the table above;
the yaw manoeuvre off the tower is not flown), and from T+204.1 s, as the Saturn V's iterative
guidance mode did, their own closed-loop steering, into the flown plane. It replaces a gravity turn
whose kick (3° at 0.5 °/s, still what an operator who edits the pitch-over flies) had been set so
that the S-IC handed over at the flown state: flown as a rigid body in the reference crosswind, that
turn reached 139 kPa·deg of q·α at max Q; the programme 35, and 19 in calm air (the FER's largest
angle at high q with the day's winds, 1.6°, Table 11-2). The azimuth
is the flown one (`OrbitSpec.flightAzimuth`, 72.058° in the inertial frame at the pad, turned over the
ground as the site's rotation turns it), not the one the inclination alone would ask for (73.83°), and
the closed loop steers into the parking orbit's own plane (`VehicleSpec.targetPlane`, the mission's RAAN
fixed at the flown 359.624°): the distance out of the plane and the speed across it both brought to zero
by the cut-off, the lateral acceleration −(6y/T² + 4ẏ/T) for the time to go T (held to a minute at the
end) — where every other vehicle but Vostok-K (§13.6) flies the plane through wherever it is, which set the Saturn V's node
1.7° east of the flown one, and the restart for the Moon 200 km round the orbit from where it was. The
Saturn's guidance yawed as much: 274 m/s across its launch plane by the insertion (FER Table 4-5). The hand-over time is new in
the guidance (`GuidanceParams.closedLoopStart`): without it every vehicle's gravity turn hands over
in thin air (q under 4 kPa, above 25 km), which for the Saturn V is 115 s into the S-IC's burn — it
flattened the S-IC, put it 6 km low at its cut-off and had the S-II climb at a 20° angle of attack
just after staging. The Apollo spacecraft stays on the S-IVB in the parking orbit
(`SatelliteSpec.staysAttached`), as it did until after the translunar injection. The launch escape tower, the SLA and the CSM are drawn from the flight
manual's proportions; the tower's colour is a guess.

Model − flight, s:

| | Max-Q | CECO | OECO | Sep. | Ring | Tower | S-II CECO | Mixture | S-II cut-off | Sep. | S-IVB cut-off | Orbit, km |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Flown | 83.0 (35.2 kPa) | 135.20 | 161.63 | 162.30 | 192.3 | 197.9 | 460.62 | ≈ 498 | 548.22 | 549.00 | 699.33 | 183.2 × 186.0 |
| Point-mass | −7.3 (33.2 kPa) | ±0.0 | −0.2 | −0.2 | −0.2 | −0.2 | −0.2 | −0.2 | −0.2 | −0.3 | −0.9 | 180 × 183 |
| Six-DOF | −7.6 (32.4 kPa) | ±0.0 | −0.2 | −0.2 | −0.2 | −0.2 | −0.2 | −0.1 | +0.1 | −0.1 | +0.6 | 180 × 183 |

Re-measured 2026-10-01 on the FER's loads and the published tilt programme; on the clock-held loads
and the kick the S-IVB cut off 6.7 s early and 4.9 s late, and the six-DOF orbit was 174 × 183 km. The
S-IC's and the S-II's cut-off times agree by construction (their loads and flows are one
consumption record each); the states and the S-IVB's cut-off are the checks. The S-IC hands over at 65.8 km and 2,770 m/s
point-mass, 66.5 km and 2,759 m/s six-DOF (66.1 km and 2,764 m/s flown, space-fixed), and the S-II
at 183.8 and 184.1 km, 6,934 and 6,925 m/s (187.3 km and 6,916 m/s): the S-II's own closed loop
flies it about 3.5 km under the flown IGM. Ten seconds after the cut-off the
point mass is at 32.674° N (geodetic), 52.68° W, the node 359.70° (flown 32.672° N, 52.694° W,
359.624°). Max-Q, 33.2 and 32.4 kPa
against 35.2, comes 7–8 s early on the published programme as it did on the kick: the flown peak was
broad and flat, and where on it the maximum falls moves with the day's air, which the model's standard
atmosphere is not (at T+80 s the point mass is at 12.6 km and 477 m/s, the flight at 12.8 km and
466 m/s, FER Table 4-1 and D5-15560-6). The orbits are
3–9 km under the flown perigee, inside the model's acceptance band. In six-DOF the S-II's closed-loop
steering takes its angle of attack past the aerodynamic table's 15° at T+212 s, 100 km up, where the
dynamic pressure is under 2 Pa: the disclosure every six-DOF flight in the fleet makes once where its
steering leaves the table in thin air (`evt.aeroEnvelopeExceeded`; Soyuz at T+162 s, Falcon 9 at
T+123 s, H-IIA at T+104 s), not a load.

**13.9 Apollo 11 from the parking orbit to the translunar coast (parts 6b and 6c).** `ApolloFlight` in
src/physics/sim/apollo.ts, `TliGuidance` in src/physics/sim/tli-guidance.ts; the mission's
`OrbitSpec.injection`. Sources: the Saturn V flight evaluation report MPR-SAT-FE-69-9 (FER), the Apollo 11
Mission Report MSC-00171 (MR), and R. Orloff, *Apollo by the Numbers*, NASA SP-2000-4029 (ORL).

| | Value | Source |
|---|---|---|
| Parking-orbit coast | the S-IVB's continuous hydrogen vent from 758.5 s to 9,320.4 s: 300 N falling to 105–130 N, then 45–118 N and the valve cycling; 135,102 kg at the first burn's end, 134,047 kg at the restart | FER §7.5, Figure 7-3, Table 20-10 |
| S-IVB restart | start tank discharge valve open T+2:44:16.20, 9,856.2 s | FER; ORL p.115; MR Table 3-I |
| Second burn | for its first two minutes on the lean mixture the propellant utilisation valve held (795 kN, 4,240 N·s/kg = 432.4 s), then from STDV +120.5 s (9,976.7 s) 894.4 kN, 428.7 s; cut-off 10,203.07 s by guidance, 346.9 s after the restart; cut-off impulse 239,061 N·s | FER §7.7–7.8, Figure 7-7 (the first operating point and the shift's time read off the plot), Table 7-2 |
| At the cut-off signal | 320.9 km, 10,841.0 m/s, 6.913°; e 0.97537, C3 −1.4875 km²/s², 31.386°, node 121.850° | FER Table 4-6 |
| Ten seconds later (the conic flown) | 2:50:13.03: 9.9204° N geocentric, 164.8373° W, 334.44 km, 35,545.6 ft/s, 7.367°, heading 60.073°; C3 −1.3916 km²/s², e 0.97696, 31.383°, node 121.847° (358.383° of date); perigee 4.410° past the node, computed from the state | ORL "Translunar Injection" |
| Stack mass | 134,047 kg at the restart, 63,190 kg at the cut-off signal | FER Table 20-10 |
| Transposition | SLA panels open 3:15:23.0 (ORL); CSM separation 3:17:04.6, docking 3:24:03.1 (MR Table 3-I) | ORL p.116; MR |
| Ejection | the CSM and LM out of the S-IVB 4:16:59.1 (MR; ORL 4:17:03.0), 0.7 ft/s; 43,893 kg (96,767.5 lb) | MR §7.4.2, Table A-I |

*The coast and the restart.* When the ascent reaches the parking orbit `ApolloFlight` takes the stack
over: a point under J2, drag, and the Moon's and the Sun's pull (§13.10), with its attitude set, in both
dynamics models, as the far phases of a rendezvous are (§9.2). In the parking orbit the S-IVB's vent
pushes it along its flight path at the thrust of the FER's figure, and takes the coast's 1,053 kg of
hydrogen from its tanks in proportion to that thrust — 5.7 m/s in all, worth 0.8° of the orbit by the
restart. At the flown time the S-IVB relights at the lean mixture's operating point, and changes to the
mixture's second at its flown time (`InjectionSpec.mixture`, `evt.mixtureShift`).

*The steering.* The Saturn's iterative guidance aimed the injection at five elements of the conic for
the Moon: energy, eccentricity, inclination, node, and the direction of the perigee against the Moon's
(ALPHA_D). So does `TliGuidance`, at the flown conic — as it was ten seconds after the cut-off, the
engine's tail-off in it: at the cut-off signal the FER's C3 is 0.096 km²/s² lower, the 3.8 m/s the
thrust's decay (239 kN·s on 63 t) and the 10 s after it added. In the conic's plane the thrust is
pitched by an angle linear in time, θ = p0 + p1 (t − t0), the two numbers solved by Newton's method
against a prediction of the rest of the burn — RK4 at 1 s under J2, the engine's operating points, its
start-up and its tail-off, the cut-off at the energy — so that the conic's perigee comes out at its
radius and its argument; every 2 s (the LVDC's cycle was about that), from the last solution, not in
the last 8 s. Out of the plane the thrust brings the distance and the speed across it to zero together
by the predicted cut-off (as §13.8's ascent). The energy, the tail-off counted, ends the burn; the step
shrinks to a hundredth of a second as the speed still to gain comes to a few steps' worth. Should the
solution fail, the burn falls back to velocity-to-be-gained steering onto the conic (6b's).

The transposition — the adapter's panels, the CSM backing 30 m off, turning round, docking with the LM
in the S-IVB — moves the spacecraft tens of metres from the stage and its orbit by less than a metre
per second, so it is flown as events at the flown times and drawn (src/render/apollo.ts: 100 s to back
off, 100 s to turn, the rest of the seven minutes to close); the CSM and LM leave the S-IVB as a body of
their own at the ejection, weighing what the Mission Report weighed them at, when the stage becomes
debris behind them.

Model − flight, and the conic ten seconds after the cut-off:

| | Mass at restart | Restart | Mixture | TLI cut-off | C3, km²/s² | e | Inclination | Perigee's argument |
|---|---|---|---|---|---|---|---|---|
| Flown | 134,047 kg | 9,856.2 | ≈ 9,976.7 | 10,203.07 | −1.3916 | 0.97696 | 31.383° | 4.410° |
| Point-mass | 135,698 kg | ±0.0 | ±0.0 | +5.9 | −1.3905 | 0.97698 | 31.398° | 4.41° |
| Six-DOF | 133,253 kg | ±0.0 | ±0.0 | −0.1 | −1.3909 | 0.97697 | 31.401° | 4.41° |

The panels, the separation, the docking and the ejection are at their flown times in both. The burn
ends with the stack's own mass: the point mass's S-IVB reaches the parking orbit 7 s before the flown
one and carries 1.7 t more into the restart, the six-DOF's 5 s after it and 0.8 t less, and each burns to
the same energy — 6 s longer and 0.1 s shorter than flown. The plane is 0.02° steeper than the flown (the
yaw is held in the last 8 s). Without the mixture's two operating points the burn was 5–9 s short and,
aimed at the cut-off signal's C3 and without the perigee's argument, left the conic's perigee 5° from the
flown one — the flight arrived 11 hours late and 20,000 km from the Moon; without the fixed plane at the
ascent the restart was 200 km further round the orbit, and without the vent 0.8° more.

**13.10 Apollo 11 to the Moon (part 6c).** src/physics/lunar/ (ephemeris.ts, orientation.ts,
cislunar.ts), the Moon's and the Sun's tables src/data/ephemeris-1969.ts (generated by
docs/data/horizons/make-ephemeris.py from the Horizons tables beside it), the flight's numbers
src/data/apollo11.ts, the Moon drawn by src/render/moon.ts. Sources: JPL Horizons (DE441), the IAU/WGCCRE
2009 report (Archinal et al. 2011), MR, ORL, and the Public Affairs commentary in the Apollo 11 Flight
Journal (AFJ).

| | Value | Source |
|---|---|---|
| The Moon and the Sun | geocentric states, ICRF, hourly from 1969-07-16 13:00 to 07-24 18:00 TDB; GM 4,902.800066 km³/s² | Horizons, DE441 |
| TDB − UTC | 39.75 s: TT − TAI 32.184 s, TAI − UTC 7.56 s in July 1969 (4.2131700 s + 0.002592 s/day from MJD 39126) | USNO |
| The Moon's orientation | pole and prime meridian with the 13 periodic terms (physical librations) | IAU/WGCCRE 2009 |
| SPS | 94.18 kN, 315.1 s, 30.48 kg/s: the flight's own, from LOI-1 — 43,572.8 kg to 32,675.7 kg in 357.53 s for 2,917.5 ft/s (rated 20,500 lbf, 91.19 kN; the propellant utilisation valve, moved to "increase" 76 s into LOI-1, raised the thrust) | MR Table A-I, §8.8; ORL; press kit |
| Masses at the burns | docked at the ejection 43,893.0 kg; MCC-2 ignition 43,734.6; LOI-1 ignition 43,572.8; LOI-2 ignition 32,667.7 | MR Table A-I |
| Evasive burn | 4:40:01.72, 2.93 s, 19.7 ft/s (6.0 m/s), planned to lower the pericynthion to 167.7 n mi | ORL; MR §7.4.2, Table 7-III |
| MCC-2 | 26:44:58.64, 3.13 s, 20.9 ft/s (6.37 m/s), aimed at a 60.0 n mi pericynthion and a node; gave 61.5 n mi, 0.17° N 173.57° E, 75:53:35, 8,334 ft/s | ORL; MR §7.4.3, Table 7-III |
| Pericynthion predicted | after the injection 896.3 n mi, 75:05:21; after the separation 827.2 n mi, 75:07:47; after the evasive burn 180.8 n mi, 75:39:30 | MR Table 7-III |
| Sphere of influence | 61:39:55, 33,822 n mi above the Moon, 186,437 n mi above the Earth, 2,990 ft/s from the Earth, 3,772 ft/s from the Moon | AFJ (PAO); ORL "Equigravisphere" |
| LOI-1 ignition | 75:49:50.37: 86.7 n mi, 8,250 ft/s, 1.57° S 169.58° W | ORL; MR Table 7-II |
| Lunar altitudes | above the landing site's radius, 937.17 n mi (1,735.6 km) | MR Table 7-I, 5-IV |

*Its own launch, or another worked out for it.* Apollo 11's own launch — the `apollo11` spacecraft
within a second of 1969-07-16 13:32:00 UTC (`RANGE_ZERO_MS`), into the flown parking orbit
(`APOLLO11.parking`, the watch mission's settings) — flies the injection flown (`OrbitSpec.injection`),
step for step as before. Any other launch of that spacecraft — another minute, an edited orbit — is
another flight, and the owner's decision of 2026-10-17 (DECISIONS, "Apollo 11 dates") lets it
fly to the Moon if the model can really fly it, its trajectory and figures computed for it: its injection
is worked out in the parking orbit it reached (`planTli`, src/physics/sim/tli-target.ts) and the rest of
the mission from where the flight then is. It is flown only if (1) the Moon's table holds the whole
mission (launch to the flown splashdown's mission time plus an hour), (2) the solver converges and (3)
the S-IVB has the propellant: the cut-off mass the steering predicts leaves the stage its tail-off's
propellant and one second of its flow. Otherwise it stays in its parking orbit and says why
(`evt.lunarProfileOff` for another spacecraft or a mission past the table, `evt.tliUnsolved`,
`evt.tliPropellant`). The one-second rule of 1293372 is now the flown launch's test only. The Moon's
table covers Apollo 11's week only (D-11, kept by the owner's answer of 2026-10-18) and ends on 24 July
at 17:59:20 UTC, so (1) holds only for launches from 13:32:00 to 13:40:45 UTC on 16 July, into the flown
parking orbit or an edited one; every later minute or day stays in its parking orbit with
`evt.lunarProfileOff`.

The aim is the flown midcourse correction's, at the same mission times: the perilune 60.0 n mi above
the landing site's radius, at 75:53:35 after the launch and 0.17° N. The parking orbit is propagated as
the flight flies it (J2, the Moon and the Sun, the vent pushing it and taking its mass). The burn's
length L comes from the rocket equation on the restart's operating points for the impulse at the flown
conic's perigee height, Δv = √(2μ/r_p + C3_flown) − v; its middle is sought within half a revolution of
the flown one's. The first guess is the in-plane ellipse with perigee r_p (the stack's radius plus the
flown conic's perigee's 36.6 km over the flown parking orbit's mean height) that reaches the Moon's distance R at the arrival: e = 1 − r_p/a,
cos ν = (a(1 − e²)/R − 1)/e, t = (E − e sin E)√(a³/μ); a by bisection for the time of flight, the
burn's middle where the Moon is ν ahead of the stack. The unknowns are (C3, w, k): the conic's plane is
one through the Moon's place at the arrival, n = n₀ cos k − m̂ sin k (n₀ the plane through m̂ nearest the
parking orbit's, turned about m̂ to the one the steering reaches with the least ∫a²,
12y²/T³ − 12yẏ/T² + 4ẏ²/T for the stack's distance y and speed ẏ across it at the burn's end, T the
burn), its perigee w round from m̂, its perigee speed √(2μ/r_p + C3). Newton's method, the Jacobian by
differences, three times: as an impulse and then as the burn `TliGuidance` predicts for its own
steering (start-up, mixture shift, tail-off), each against the B-plane six hours before the arrival
(B·T and B·R of the osculating hyperbola about the Moon against the B-vector of the aimed perilune,
|B| = r_p√(1 + 2μ_☾/(r_p v∞²)), retrograde in the plane nearest the Moon's equator, and the
hyperbola's perilune time); then the burn against the true perilune, coasted with every force
(`coastToPerilune`), to 1 km, 3 s and 1 km of latitude. The burn's predicted cut-off, not a
rocket-equation estimate, is what the propellant gate reads.

From there the computed flight keeps the flown timeline by mission time, each burn aimed for itself: the
evasive burn has the flown Δv, pointed where it leaves the midcourse correction least to do (the
arrival's misses linear in it, the least |J_m⁻¹(m₀ + Δv J_e d)| over the sphere of directions d); MCC-2,
LOI-1 and LOI-2 as for the flown flight; DOI when the LM is half a revolution and the powered descent's
range short of the site; the lift-off searched within half a revolution for the CSM's lead; CSI, CDH,
the separation and the burn home timed from its own lift-off and docking; the burn home's time and size
found by secant searches for the flown entry's vacuum perigee height and time, at the latitude it gives;
the recovery point the flown entry's range and turn from where this one meets the air. Guards: LOI-1
fires only inside the sphere of influence with the perilune predicted from there above the ground, under
1,000 km and due when the flown one was (within ten minutes); a lunar-orbit burn that leaves no orbit
clear of the ground (a > 0, finite apolune, perilune above the site's radius) ends as a coast, never as a
lunar orbit with no apolune; a flight that meets the Moon's ground or the Earth's air below 80 km is lost
there; a burn not found is not flown (`evt.burnSkipped`, LOI, DOI or TEI). Between the burns the
spacecraft is weighed as the flown one was (*Approximations* below), so only the S-IVB's propellant is budgeted.

Measured, point-mass, calm (probes in docs/development/reports/argon4-fu-apollo.md; MCC-2 and LOI-1 Δv as
flown; the landing miss from Tranquility Base; the splashdown miss from the flight's own recovery point):

| Launch, 16 July 1969 | TLI | C3, km²/s² | Perilune after TLI | MCC-2 | LOI-1 | Landing | Splashdown |
|---|---|---|---|---|---|---|---|
| Flown, 13:32:00 | flown | −1.390 | 1,310 km, −38 min | 3.98 m/s | 889.3 m/s | 3 m | 5.4 km |
| 13:35:56 | computed, 1,820 kg spare | −1.434 | 179 km, −1.4 min | 4.63 m/s | 888.0 m/s | 3 m | 2.6 km |
| 13:40:45 (the last second the table allows) | computed, 1,798 kg spare | −1.434 | 183 km, −1.5 min | 4.63 m/s | 887.9 m/s | 3 m | 1.2 km |
| 13:40:46 | stays: past the table | — | — | — | — | — | — |
| 13:32:00, 350 × 350 km | computed, 669 kg spare | −1.433 | 130 km, −0.4 min | 4.63 m/s | 888.1 m/s | 3 m | 2.0 km |
| 13:32:00, 300 × 300 km | stays: propellant | — | — | — | — | — | — |
| 13:32:00, node 0.5° | computed, 873 kg spare | −1.433 | 194 km, −1.6 min | 4.58 m/s | 887.9 m/s | 3 m | 1.6 km |
| 13:32:00, node 1.0° | stays: no injection | — | — | — | — | — | — |
| 13:32:00, 29° | stays: no injection | — | — | — | — | — | — |

The perilune is aimed at 111 km (60.0 n mi over the site's radius); the flown TLI was aimed with its
evasive burn and correction in mind. Every computed launch in the window lands with the Sun 10.7°–10.8°
over Tranquility Base, as Eagle had it. The Moon's place at the arrival is 0.44° out of the flown parking
plane (taken at the flown TLI time); the solver finds an injection with the node edited to 0.5° (its conic
2.96° out of the parking plane, 873 kg spare) and none with it at 0.7° or more. `evt.tliUnsolved` is the
solver not converging, and two causes were traced (the report's §4): an ascent into a plane the pad is
not under at lift-off (29°, the node kept at 359.6°) ends off it, its node at 342°, with less Δv left in the
S-IVB (2,978 m/s) than the cheapest injection that converged (3,190 m/s), so it is short of propellant whatever
the steering; with the node at 0.7° or more the conic must turn 3.3° or more out of the parking plane at
the ignition, the steering's yaw sits at its ±11.5° limit (0.2 of the thrust) for much of the burn, the
burn ends far across the conic's plane and the burn pass does not converge — a limit of the model's
steering, not shown to be one of the S-IVB. The launches that fly need 0.3°–3.0°. An earlier sweep, run
with a table to 1 August 1969 before the owner kept D-11, flew later minutes and days too (into the flown
plane up to about +30 minutes and on 17 July; on later days only into a plane through the Moon, the
landing then with the Sun up to 84° high); it is kept in the report as the background of two later
packages, the planners' alternate landing sites for 18 and 21 July (M-ORBIT-068) and a parking plane
through the Moon as the setup panel's default (M-ORBIT-069), which wait for a longer table (D-11).

*The Moon and the Sun.* The simulation's inertial frame is the mean equator and equinox of date (the
Earth turns by the mean sidereal time), so the ICRF states are precessed to the date by the IAU 1976
angles (ζ, z, θ: 30.46 years of 46.12″ a year of right ascension in 1969); nutation, nine arc-seconds,
is left out as the Earth's own rotation leaves it out. Between the hours, cubic Hermite interpolation in
the positions and velocities, to a metre at the table's own hours; outside the table the low-precision
series of src/physics/ephemeris-series.ts, the lifetime propagator's before W-O (a few hundred kilometres), which only the drawing would use. The
Moon's body axes, from the IAU 2009 model precessed the same way, put its near side to the Earth within
the librations (tests/lunar-ephemeris.test.ts) and give the selenographic latitude and longitude of the
pericynthion; the model's frame follows the mean-Earth one Apollo's sites are given in to a few hundred
metres.

*The forces.* From the parking orbit on the stack feels the Earth with its J2 and the Moon and the Sun
as third bodies — each body's pull on the spacecraft less its pull on the Earth — and drag below
1,000 km. The coast after the ejection is RK4 with a step a hundredth of the time to cross the distance
to the nearer body at the speed relative to it, between 1 s and 2 min (8 s in low Earth orbit, 12 s in a
low lunar orbit, two minutes between); the closest approach to the Moon is found by the range rate
turning from closing to opening and refined within its step by a golden-section search to a tenth of a
second. Within 100,000 km of the Moon its own degree-2 field is added (§13.11); farther out it is a
point mass, the field's pull there under a millionth of the centre's.

*The burns.* The service propulsion system burns along a fixed inertial direction until its Δv is in,
the propellant it uses coming off the spacecraft's mass. The evasive burn has the flown Δv and time, in
the orbit's plane, pointed so that it lowers the pericynthion to the planned 167.7 n mi — of the two
directions that do, the one whose arrival is nearer the flown one (its attitude is not published). MCC-2
is worked out at its flown time: the impulse that puts the pericynthion at 60.0 n mi, at 75:53:35 and at
0.17° N — the node the flight aimed at is not published, so the latitude it gave stands in for it — by
Newton's method on the three misses against the impulse's three components, the Jacobian by
differences at 2 cm/s, each step capped at 20 m/s; then flown as a burn along it. Mission Control's
sphere of influence (33,822 n mi above the Moon) is where `evt.lunarSoi` is; its time is interpolated
between the steps either side. This part ends at the lunar orbit insertion's flown ignition; §13.11
goes on from there.

*The check on the chain.* The injection state Orloff gives, propagated with these forces from
2:50:13.03, passes the Moon at 665.6 n mi at 75:15:30, 176.85° W, where the Mission Report predicted
896.3 n mi at 75:05:21, 174.13° W: the state is given to a tenth of a foot per second and a thousandth
of a degree, and each foot per second at the injection moves the pericynthion about a hundred miles
(1.6 ft/s moved the prediction from the planned 718.9) — a frame or ephemeris error of a tenth of a
degree would move it thousands (tests/historical-vehicles.test.ts).

Model − flight:

| | Evasive: pericynthion after | MCC-2 Δv | Pericynthion after MCC-2 | SOI crossing | At the SOI (61:39:55) | At LOI-1 ignition |
|---|---|---|---|---|---|---|
| Flown | 180.8 n mi, 75:39:30 (167.7 planned) | 6.37 m/s | 61.5 n mi (60.0 aimed at), 75:53:35, 0.17° N 173.57° E, 2,540 m/s | 61:39:55 | 345,281 km up, 911.4 m/s; 62,638 km above the Moon, 1,149.7 m/s | 160.6 km, 2,514.6 m/s |
| Point-mass | 166.5 n mi, 75:45:33 | 3.89 m/s | 59.7 n mi, 75:53:37, 0.17° N 173.50° E, 2,544.0 m/s | +35 s | 345,262 km, 911 m/s; 62,680 km, 1,150.6 m/s | 162.4 km, 2,515.2 m/s |
| Six-DOF | 167.0 n mi, 75:45:47 | 3.81 m/s | 60.0 n mi, 75:53:35, 0.17° N 173.51° E, 2,543.7 m/s | +35 s | 345,263 km, 911 m/s; 62,680 km, 1,150.6 m/s | 162.4 km, 2,515.3 m/s |

The model's injection leaves its flight closer to its aim than the flown one was: its pericynthion
after the separation is 710 and 725 n mi at 75:16 against the flown prediction's 827 n mi at 75:08,
its correction 3.9 m/s against the flown 6.4 — the flown injection's own error, 1.6 ft/s, was the size
of what separates them. From the correction on, the model's flight and the flown one are the same to
40 km and a metre per second.

*Approximations.* The vent's thrust is read off the FER's plot, the valve's cycling at its mean, and
the mass it takes spread in proportion to it; the lean mixture's operating point and the shift's time
likewise. The SPS flies LOI-1's average operating point at every burn, and between the burns the
spacecraft is weighed as the Mission Report weighed it (the reaction control system's, the crew's and
the venting's use not modelled). The evasive burn's direction and the
MCC-2's aim in latitude stand in for the unpublished attitude and node. The Moon is drawn painted, not
mapped: the principal maria at their centres and sizes, four rayed craters, a scatter of small ones —
and drawn at the landing site's radius, 1,735.6 km, not the mean 1,737.4, so that Eagle stands on it
(§13.12).

**13.11 Apollo 11 into lunar orbit (part 6d).** src/physics/lunar/gravity.ts (the Moon's field),
src/physics/lunar/cislunar.ts (`lunarOrbit`), the burns in src/physics/sim/apollo.ts. Sources: MR
(§7.4.4, §7.7, Tables 7-V, 7-VIII, A-I), ORL, the Apollo 11 Flight Journal, and the GRAIL gravity field
(Konopliv et al., *JGR Planets* 118, 2013; GL0660B).

| | Value | Source |
|---|---|---|
| The Moon's field | J2 2.0330 × 10⁻⁴, C22 2.2382 × 10⁻⁵ (unnormalized), reference radius 1,738.0 km, in the Moon's body axes (§13.10), within 100,000 km of it | GRAIL GL0660B |
| LOI-1 | 75:49:50.37, 357.53 s, 2,917.5 ft/s (889.3 m/s), cut-off 75:55:47.90, into 169.7 × 60.0 n mi (314.3 × 111.1 km) | ORL; MR Table 7-V |
| LOI-2 | 80:11:36.75, 16.88 s, 158.8 ft/s (48.4 m/s), aimed at 65.7 × 53.7 n mi, reaching 65.7 × 53.8 (121.7 × 99.6 km; ORL 66.1 × 54.5) | MR §7.4.4; ORL |
| Masses | 43,572.8 kg at LOI-1's ignition, 32,667.7 kg at LOI-2's, 32,162.4 kg after it | MR Table A-I |
| The plane | aimed 0.37° south of the site's latitude, for the regression the mascons were predicted to give it (the Langley 13 × 13 field); on the landing revolution 0.078° (2.4 km) north of the site; inclination 1.25° | MR §7.7, Table 7-VIII; en.wikipedia |

*The field.* A low lunar orbit feels the Moon's shape: the oblateness J2 and the ellipticity C22 (the
long axis at the Earth) move its node and perilune by a fraction of a degree and a few kilometres a
day. `moonDegree2` turns the spacecraft's position into the Moon's body axes, takes the gradient of the
degree-2 potential there and turns the acceleration back; the point mass's own pull is `lunisolar`'s. The
mascons and the higher degrees — what pulled the flown orbit about by kilometres a day (the "R2" model
and the 13 × 13 field of MR §7.7) — are not here: the model's orbit keeps its shape where the flown one
drifted, and the plane the flight had to bias the model does not.

*LOI-1.* At its flown time, behind the Moon: the service engine against the velocity, pitched up by a
fixed angle, until the energy about the Moon is the 169.7 × 60.0 n mi orbit's. A retrograde burn through
the pericynthion leaves the perilune there; the pitch — found before the burn by a golden-section search
on a prediction of it about the Moon alone — sets how far below the approach's pericynthion it ends. Out
of the plane it steers into the plane through the Moon's centre, the burn's midpoint and the landing site
where it will be at the landing's time: the distance and the speed across that plane brought to zero
together by the cut-off, the time to go by the energy still to take off, the steering up to 37° out of
the retrograde. The model's arrival does not come in that plane: its approach (MCC-2 aimed, as the flight
was, at 0.17° N — §13.10) crosses the lunar equator at the pericynthion 5.75° inclined, and the plane over
the site is 5.2° from it, which LOI-1 turns through in the burn for 12.5–12.7 m/s more than the flown 889.3.
The flown state after the injection, propagated in the model, arrives the same way (5.2°), and the flown
orbit, 1.25° to the equator, is the plane over the site — which the flight reached coplanar, or nearly:
its LOI-1 took no more Δv than a coplanar burn. Where the model's arrival direction is out by these
degrees is not found (the Moon's axes, its ephemeris and the injection all check to far better).

*LOI-2.* Two revolutions later, at its flown time: velocity-to-be-gained steering onto the 65.7 × 53.7
n mi orbit in the plane the stack is in, ended when the velocity still to gain is under a step's worth.

Model − flight:

| | LOI-1 cut-off | LOI-1 Δv | Orbit after LOI-1 | LOI-2 cut-off | LOI-2 Δv | Orbit after LOI-2 | Mass after | Inclination | Plane at the site, landing day |
|---|---|---|---|---|---|---|---|---|---|
| Flown | 75:55:47.90 | 889.3 m/s | 314.3 × 111.1 km | 80:11:53.63 | 48.4 m/s | 121.7 × 99.6 km | 32,162 kg | 1.25° | 2.4 km north |
| Point-mass | +4.4 s | 902.0 m/s | 320.1 × 105.3 km | −2.1 s | 42.9 m/s | 121.8 × 99.5 km | 32,218 kg | 0.69° | 0.1 km |
| Six-DOF | +4.3 s | 901.8 m/s | 319.6 × 105.7 km | −2.1 s | 42.8 m/s | 121.9 × 99.5 km | 32,218 kg | 0.69° | 0.1 km |

The retrograde burn cannot put the perilune above the approach's pericynthion, and the model's approach
is 1.5 km under the flown one (§13.10): the pitch that comes nearest leaves it 6 km under the flown
60.0 n mi and the apolune 6 km over. LOI-2's smaller burn follows: the orbit it rounds off is already
closer to the aim. Before the steering's time to go was taken by the energy, the steering saturated
against the 5° turn and left the plane 35 km from the site — which the descent then flew across.

*Approximations.* The field is degree 2; the mascons are left out, and with them the flight's bias of
the plane and the drift of its orbit. The service engine flies LOI-1's average operating point for LOI-2
too, and the masses at the ignitions are the Mission Report's. The attitude of LOI-1 is the model's (the
flown one is not published): a fixed pitch and a steered yaw.

**13.12 Apollo 11's landing (part 6d).** src/physics/sim/apollo-descent.ts (`PoweredDescent`), the LM's
flight in src/physics/sim/apollo.ts (`stepLunarModule`), the numbers src/data/apollo11.ts; the LM, the
CSM and the ground drawn by src/render/apollo.ts and src/render/moon.ts. Sources: MR (§5, §7.7, §9.8,
Tables 3-I, 5-I, 7-II, A-I), ORL, the Apollo 11 press kit, AER-DPS (the descent engine) and the LM data
book.

| | Value | Source |
|---|---|---|
| Undocking | 100:12:00; the LM 15,278.6 kg, the CSM 16,817.7 kg | MR Tables 3-I, A-I |
| CSM separation | 100:39:52.9, 2.7 ft/s radially down, 9.0 s, with the service module's thrusters | MR §7.4.5; press kit |
| DOI | 101:36:14, 30.0 s, 15 s at 10 % throttle then 40 %, 76.4 ft/s (23.3 m/s); targeted to 60 × 8.2 n mi, the pericynthion 260 n mi up range of the site; reached 58.5 × 7.8 n mi; 15,272.3 kg at ignition | ORL; MR §5.1, §9.8.1, Table A-I |
| Descent engine | 9,870 lbf at the fixed throttle position, throttleable 1,050–6,300 lbf, rated 10,500 lbf; 300.5 s | press kit; AER-DPS; LM data book |
| PDI | 102:33:05.01 at the pericynthion, 1.02° N 39.39° E — 482.3 km round the Moon from where Eagle landed; 26 s at the minimum throttle; 15,150.7 kg | MR Tables 5-I, 7-II, A-I |
| Throttle recovery | 102:39:31 (PDI + 386 s), when the thrust asked for fell under 57 % of the rating | MR §5.3 |
| High gate | 102:41:32, P64, 7,129 ft (2,173 m), descending at 125 ft/s | MR Table 5-I |
| Low gate | 102:43:22, P66 (manual attitude, the rate-of-descent mode) at about 400 ft | MR §5.3; ORL |
| Contact light, engine off | 102:45:39.9, 102:45:41.4 | MR Table 3-I |
| Tranquility Base | 0.67408° N 23.47297° E; 7,327.0 kg on the surface | MR §5.3, Table A-I |

*The two spacecraft.* At the undocking Eagle becomes the tracked vehicle, weighed as the Mission Report
weighed it; Columbia flies on beside it under the same forces, a state of its own propagated with each
step, and at its flown time backs away with its separation push, radially down. What each did between —
the LM's pirouette for Collins, the station-keeping — moves them metres and is drawn, not flown: Columbia
at its own position, over Eagle's tunnel, backing off 25 m in two minutes.

*DOI.* The descent engine against the velocity at the flown time, 15 s at 10 % and then 40 %, until the
orbit's perilune is the 8.2 n mi it was targeted at (the flown Δv on the model's orbit, 9 km lower where
DOI is burned than the mascons had left the flown one, took the perilune only to 18 km).

*PDI.* The guidance computer lit the engine where its state vector put the LM (P63's ignition
algorithm); the model lights it when the LM is as far round the Moon from the landing site as Eagle was,
482.3 km — the flown pericynthion — and times the gates from its own ignition as long after it as the
flown ones.

*The guidance.* The braking and approach phases steer onto a target state at a target time with the
energy-optimal law for a position and velocity at a time, a = 6 (r_T − r − v T)/T² − 2 (v_T − v)/T − g
(its gains held as if eight seconds were left for the last eight); the targets are on the site's own
axes: high gate 7,129 ft up and 7.9 km short of the site, at 145 m/s over the ground and 125 ft/s down;
low gate 400 ft up and 400 m short, 12 m/s over the ground, 4 m/s down. The landing phase — P66, flown
by Armstrong — keeps the law over the ground towards a hover 20 m over the site 20 s before the
touchdown and comes down at the steady rate that reaches it then (never climbing): about 1 m/s, the
"down 3½" of the call-outs; the last 20 m straight down at 1 m/s, the drift over the ground taken out.
The throttle is set once each 2-s cycle: 26 s at the minimum, then the fixed position until the thrust
asked for falls under 57 % of the rating — the throttle recovery — then what is asked for, in the
throttle's range, and back at the fixed position whenever that is past the range's top (the engine is
not run between 60 % and the fixed position). The LM's attitude is the thrust's direction. The probes
under three footpads touch at 67 in (1.70 m): the contact light; the engine stops the flown 1.5 s later,
and Eagle stands on the Moon, turning with it.

Model − flight (times from the ignition):

| | PDI | Throttle recovery | High gate | Low gate | Contact light | Engine off | From the site | On the surface |
|---|---|---|---|---|---|---|---|---|
| Flown | 102:33:05.01 | +386 s | +507 s, 2,173 m | +617 s, 122 m | +754.9 s | +756.4 s | — | 7,327 kg |
| Point-mass | −45 s | +374 s | +507 s, 2,168 m | +617 s, 135 m | +756.3 s | +757.9 s | 3.0 m | 7,326 kg |
| Six-DOF | −45 s | +368 s | +507 s, 2,180 m | +617 s, 135 m | +756.0 s | +757.5 s | 3.3 m | 7,328 kg |

DOI in the model: 24.3 m/s into 99.5 × 14.9 km (six-DOF 24.2 m/s, 99.7 × 15.2), against the flown 23.3 m/s
into 108.3 × 14.4 km. The LM reaches the ignition's point 45 s early: twelve revolutions of an orbit that
kept its shape, where the flown one drifted, add up to it. Eagle's guidance began the descent with its
position 20,000 ft down range in error, and brought it down that far past the planned point; Armstrong
flew it 1,100 ft further on, over West crater's boulders (MR §5.3). The model aims at where it landed.

*The drawing.* From the undocking the spacecraft on screen is Eagle alone, its legs out (their pads 4.5 m
from its axis, 1.5 m under the descent stage; the probes under them until the landing), and Columbia a
body of its own where its flight has it; the camera's up and ground are the Moon's. The Moon is drawn at
the site's radius, 1,735.6 km, and round Tranquility Base two finer patches of ground, 100 km and 6 km
across, carry craters to a few metres, lit from the low morning Sun, with West crater (180 m across, 400 m
east of Eagle), the 33-m crater 50 m east and the doublet 10 m west where the Mission Report puts them
(§11); Eagle's shadow falls on them from the last 200 m.

*Approximations.* The gates' distances from the site and speeds over the ground, the hover's height and
time, and the vertical law are the model's: the flown targets of P63 and P64 (position, velocity,
acceleration and jerk at each gate) are not published here, nor are Armstrong's inputs, so the model's
landing phase is a steady descent on the rate, not his flight across West crater. The throttle's cycle
and its return to the fixed position are the model's reading of the guidance computer's logic. The legs,
the probes and the ground are drawn to the press kit's sizes and photographs, the craters painted at
their sizes and places, not mapped.

**13.13 Apollo 11 back to Columbia (part 6e).** src/physics/sim/apollo-rendezvous.ts (the ascent's guidance
and the rendezvous's targeting), the ascent stage's flight in src/physics/sim/apollo.ts, the numbers
src/data/apollo11.ts; the ascent stage, the descent stage left on the Moon and the two spacecraft docked
again drawn by src/render/apollo.ts. Sources: MR (§5.6, §5.7, §9.9; Tables 3-I, 5-V, 5-VI, 9.9-I, A-I;
Figure 5-19) and the Apollo 11 press kit.

| | Value | Source |
|---|---|---|
| Lift-off | 124:22:00.79, after 21 h 36 min on the Moon; 10 s of vertical rise to 50 ft/s, then the pitch-over | MR Table 3-I, §7.4.7; press kit |
| Ascent engine | 3,464 lbf and 309.4 s 10 s in, 3,439 lbf and 308.8 s at 400 s (predicted; the measured pressures matched) | MR Table 9.9-I |
| Insertion | 124:29:15.67; aimed at 60,000 ft, climbing at 32 ft/s, 5,534.9 ft/s down range, flown 60,300 ft, 32 ft/s, 5,537.0 ft/s; 47.3 × 9.5 n mi | MR Table 5-V |
| The lift-off's timing | the insertion 166 n mi west of the landing site, the CSM then about 255 n mi ahead | press kit |
| CSI | 125:19:35, 51.6 ft/s posigrade (0.7 S, 0.1 down), 47 s on the thrusters; targeted for the LM 15 n mi under the CSM at CDH | MR Table 5-VI, §5.7; press kit |
| CDH | 126:17:49.6, 8.0 ft/s retrograde, 1.7 S, 18.1 up (19.9 in all; the CSM's orbit, 62 × 56 n mi, not circular) | MR Table 5-VI, §5.7 |
| TPI | 127:03:51.8, 22.9 ft/s posigrade, 1.4 N, 11.0 up; when the CSM stood 26.6° above the LM's horizon, for an intercept 130° of the CSM's orbit later | MR Table 5-VI; press kit |
| Midcourse corrections | 127:18:30.8 and 127:33:30.8: under 1 ft/s and about 1.5 | MR Table 5-VI, §5.7 |
| Braking, station-keeping, docking | 127:36:57.3, 127:52:05.3, 128:03:00.0 | MR Figure 5-19 |
| Masses | the ascent stage 10,776.6 lb at lift-off, 5,928.6 at insertion, 5,881.5 at CSI, 5,738.0 at the docking; the CSM 36,847.4 lb docked, 37,100.5 after the jettison | MR Table A-I |
| Jettison, separation | the ascent stage at 130:09:31.2; the final separation 130:30:01.0, 2.2 ft/s in 7.2 s | MR Tables 3-I, 7-V |

*The ascent.* P12's shape: straight up for ten seconds, then the ascent engine — at its operating point,
not throttleable — steered so that the height and the rate of climb reach the insertion's at the cut-off:
along the local vertical and across the CSM's plane the energy-optimal law for a position and a velocity at
a time (§13.12's), the time to go by the rocket equation on the speed still to gain, gains held for the
last eight seconds; the rest of the thrust down range; the cut-off when the speed down range is the
insertion's. The thrust's direction is the stage's attitude. The lift-off is timed as the guidance computer
timed it, for where the CSM is: an hour before, the model looks for the lift-off time at which, as long after
it as the flown insertion and as far west of the site, the CSM will be the planned 255 n mi ahead — a secant
search on a prediction of the CSM's coast. At the flown lift-off time the model's CSM is 2° further round
its orbit than the flown one was (its orbit kept the shape the mascons changed, §13.11), and the search
lifts Eagle off 42 s early — about as early as its descent (§13.12), for the same reason. Flown at the flown
time instead, the rendezvous came 28 min late.

*The rendezvous.* All on the LM's thrusters — two 100-lbf thrusters along the axis, 0.34 m/s² — each burn
worked out at its time and flown along a fixed direction until its Δv is in, the ascent stage weighed at
CSI as the Mission Report weighed it:
- CSI at its flown time, along the LM's local horizontal: the size, found by a secant search on a
  prediction of both spacecraft's coasts, that puts the LM 15 n mi under the CSM's orbit at CDH;
- CDH at its flown time: the LM's orbit made coelliptic with the CSM's — the same line of apsides, its
  semi-major axis the CSM's less the height between them, its eccentricity scaled to keep a·e — and its
  speed across the CSM's plane taken out;
- TPI when the CSM's elevation above the LM's horizon reaches 26.6°: the impulse that brings the LM to where
  the CSM will be 130° of its orbit later (Newton's method on the three components against the miss, the
  Jacobian by differences), and the two midcourse corrections at the flown intervals after it, back onto the
  same intercept;
- the braking from 6,000 ft: the closing speed held at the gates — 30 ft/s from 6,000 ft, 20 from 3,000,
  10 from 1,500, 5 from 500 — and slowed to a stop at 30 m, the thrusters bringing the speed relative to the
  CSM to it along the line of sight and taking out the drift across it (a time constant of 10 s);
- station-keeping at 30 m until the docking's approach at 0.1 m/s is due for the flown docking time, or at
  once when that time has passed; the docking at the two bodies' docked distance, 10.9 m between the
  ascent stage's base and the CSM's aft face.
Docked, the flight follows the CSM, the ascent stage on its nose, weighed as the two were; at its flown time
the ascent stage is let go, drifting off at 0.3 m/s along the docking axis, and twenty minutes later the CSM
backs away, 2.2 ft/s retrograde (the Mission Report's table has the LM's thrusters make it, its sequence of
events the CSM; the press kit planned the CSM). The rendezvous is targeted in states about the Moon's centre; the forces are the
flight's own (the Earth with J2, the Moon with its degree-2 field, the Sun).

Model − flight:

| | Lift-off | Insertion (after lift-off), orbit | CSI | CDH | TPI | Braking | Station-keeping | Docking |
|---|---|---|---|---|---|---|---|---|
| Flown | 124:22:00.79 | +434.9 s, 47.3 × 9.5 n mi, 2,689 kg | 15.7 m/s | 6.1 m/s, ΔH 15 n mi | 127:03:51.8, 7.8 m/s | 127:36:57 | 127:52:05 | 128:03:00 |
| Point-mass | −42 s | +440.3 s, 44.9 × 9.8 n mi, 2,657 kg | 17.1 m/s | 4.5 m/s, 15.0 n mi | −4 min 49 s, 7.6 m/s | +1 min 44 s | −2 min 8 s | +20 s |
| Six-DOF | −42 s | +440.3 s, 44.9 × 9.8 n mi, 2,657 kg | 17.1 m/s | 4.2 m/s, 15.0 n mi | −5 min 4 s, 7.6 m/s | +1 min 29 s | −2 min 22 s | +20 s |

The midcourse corrections are 0.2 m/s and under 0.1 (flown under 0.3 and about 0.5). The insertion's orbit
is the press kit's aim, 45 × 9 n mi, rather than the flown one's; CSI then takes a little more to lift the
LM to 15 n mi under the CSM, and CDH, with the orbits nearer coelliptic already, a little less. The docking
comes 20 s after the flown one: the approach, timed for it at 0.1 m/s, eases off over the last two metres.

*Approximations.* The thrusters' specific impulse (290 s) is approximate; the braking gates are the
standard procedure's, not the flight's own record; the docking is flown by the LM, where Collins flew the
CSM onto it; the ascent stage's drift at the jettison is the model's, and so is the final separation's direction. The insertion's crossrange of 1.7 mi, trimmed after it, and the small out-of-plane components of
CSI and CDH are not flown: the ascent steers into the CSM's plane.

**13.14 Apollo 11 home (part 6f).** src/physics/sim/apollo-entry.ts (the aim at the Earth, the entry
guidance, the CM's aerodynamics and parachutes), the flight in src/physics/sim/apollo.ts, the numbers
src/data/apollo11.ts; the command module, its parachutes and the service module drawn by
src/render/apollo-cm.ts, with the glow of the air round the CM through the entry as bright as the heating at its
stagnation point (√ρ·v³) makes it — the scale the picture's. Sources: MR (§3, §7.4.8–7.6; Tables 3-I, 7-VI, 7-VII, A-I) and the Apollo 11 press
kit (the earth landing system).

| | Value | Source |
|---|---|---|
| TEI | 135:23:42.3, 151.4 s, 3,279.0 ft/s on the SPS; the CSM 36,965.7 lb; it left the flight 0.79° from entering the air (vacuum perigee 69.4 n mi against the nominal 20.4) | MR Tables 7-VI, A-I, §7.4.8 |
| MCC-5 | 150:29:57.4, 4.8 ft/s in 11.2 s on the SM's thrusters, to the entry at −6.51° | MR Table 7-VI, §7.4.9 |
| CM/SM separation | 194:49:12.7; the CM 12,107.4 lb | MR Tables 3-I, A-I |
| Entry interface | 195:03:05.7, 400,000 ft, 3.19° S 171.96° E, 36,194.4 ft/s, −6.48°, heading 50.18°; 6.56 g at the most | MR Table 7-VII, §7.5 |
| The landing | drogues 195:12:06.9; in the water at 195:18:35, 13.30° N 169.15° W — 1,285 n mi from the entry interface, the target moved 215 n mi down range for the weather; the CM 11,601.7 lb at the drogues, 11,318.9 at the mains, 10,873.0 in the water | MR §3, Tables 3-I, 7-VII, A-I |
| Earth landing system | the forward heat shield off and two reefed 16.5-ft drogues at 24,000 ft; three 83.3-ft mains in two reefing stages; 31 ft/s in the water on three | press kit |

*TEI and the coast.* The burn is aimed as the ground aimed it, half an hour before, at the vacuum perigee
of the entry the flight flew — the conic of the Mission Report's entry-interface state carried on to its
perigee (38 km up) — by Newton's method on its altitude, time and latitude: first as an impulse at the
burn's middle, from the flown size along the velocity, then as the burn itself, along a fixed direction
from its flown ignition. The Δv of every service-engine burn is counted by the rocket equation over each
step (a count of thrust over the step's starting mass came short by a quarter of a metre a second over
TEI's two and a half minutes, and left the flight 30 km off its perigee). The coast home is the outbound
one's (§13.10) the other way; MCC-5, at its flown time on the service module's thrusters, is aimed the same
way from where the flight is.

*The entry.* The CM leaves the SM at its flown time, the SM drifting back 1 m/s and breaking up at 70 km
(the Mission Report saw it come apart near the CM; the model's). Below the entry interface the CM flies
on its hypersonic aerodynamics — 3.91 m across, a drag coefficient of 1.29, lift 0.30 of it —, the lift
rolled about the air-relative velocity by the bank angle: lift up through the first plunge to its
pull-out, then, every two seconds, the bank's size by a bisection on a prediction of the rest of the
entry (held at that bank to the drogues' height, the load limit below applied as the guidance applies it)
against the range to the flown splash point; its side towards the target, reversed when the target lies
off to the other side by more than a band that narrows with the speed (0.1° + 0.6° (v/7.8 km/s)²); lift up
whenever the CM is falling at more than 5 g; the bank held below 700 m/s. At 24,000 ft the drogues open
(45 % reefed for 8 s), at 10,000 ft the mains (10 % for 6 s, 35 % to 10 s, then in full), their drag area
the one that gives 31 ft/s at sea level on the CM's weight in the water; the CM is weighed at each as the
Mission Report weighed it, the propellant dumped under the mains over two minutes. At sea level it
splashes down and floats, turning with the Earth.

Model − flight:

| | TEI Δv, burn | Entry after TEI | MCC-5 | Entry interface | Peak load | Drogues | Splashdown |
|---|---|---|---|---|---|---|---|
| Flown | 999.4 m/s, 151.4 s | −0.79° | 1.46 m/s | 195:03:05.7, −6.48° | 6.56 g | 195:12:06.9 | 195:18:35, 13.30° N 169.15° W |
| Point-mass | 1,007.4 m/s, 153.1 s | −6.75° | 0.14 m/s | −0.1 s, −6.47° | 6.3 g | +5 s | −37 s, 5 km off |
| Six-DOF | 1,006.6 m/s, 153.0 s | −6.51° | under 0.03 m/s, not made | −1.9 s, −6.51° | 6.5 g | −0.3 s | −42 s, 2 km off |

The model's TEI is a few metres a second larger than the flown one — its orbit about the Moon kept the shape
the mascons changed (§13.11) — and lands nearer its aim, so its correction is a tenth of the flown one, and
in six-DOF under the 0.03 m/s below which none is made. The entry follows the flown one: the drogues within
seconds of the flown time, the splash within a few kilometres of where Columbia came down. The splash comes
half a minute early: under the mains the model comes down at 31 ft/s at sea level, faster higher up; the
flown descent took longer.

*Approximations.* The CM's aerodynamics are round values for its hypersonic trim, not a table; the
guidance's structure is the model's — a predictor on the bank angle, not the flight computer's reference
trajectory and its phases (initial roll, huntest, upcontrol, Kepler, final) — though it flies the same
geometry: lift up to the pull-out, the lift rolled to fly the range, the reversals. The mains' deployment
height (10,000 ft), the reefing's steps, the drogues' drag coefficient, the SM's drift and break-up and the
thrusters' specific impulse are the model's.

**13.15 The first Ariane 5 (flight 501).** The vehicle `ariane5g` in `HISTORICAL_VEHICLES`, for the
accident of 4 June 1996 (§2i, tests/control-faults.test.ts); no Watch mission flies it. Lift-off is H0+7.5 s
everywhere below: the main engine is lit at H0 and proved on the pad, and the boosters light 7.5 s later
([ESA, 6 June 1996](https://esa.int/Newsroom/Press_Releases/Flight_501_failure-_first_information)).

| | Value | Source |
|---|---|---|
| Lift-off mass | 746 t with 6 t for a transfer orbit | [ESA](https://www.esa.int/Our_Activities/Launchers/Launch_vehicles/Ariane_5_Generic); the stages below add up to it |
| Boosters (EAP), two | 277.5 t each with 237.65 t of propellant, 641.8 MN·s in 128.8 s: 4,984 kN and 275.4 s in vacuum | [Brügge](https://b14643.eu/Spacerockets_1/West_Europe/Ariane-5/Design/Ariane-5G.htm), the second column (see below); the mean, the Isp and the load are also [ESA Bulletin 104](https://esamultimedia.esa.int/multimedia/publications/ESA-Bulletin-104/)'s, p. 63 |
| Their thrust history | 6.0 MN in vacuum at ignition, 6.7 after 15 s, 4.6 at 41 s, 5.9 at 104 s, nothing at 129 s, on 25 points | a graph, "poussée réelle dans le vide des boosters", on the teaching site [MECASPA](https://mecaspa.cannes-aero-patrimoine.net/PROJETS/LANCEUR/ARIANE5/ariane5.htm), which does not say where it has it from; checked below |
| Their nozzles | 2.99 m across at the exit on flight 501, so 0.71 MN less at sea level than in vacuum | ESA Bulletin 104, p. 63, Fig. 2: "for flight 501, extended from flight 502"; the longer ones are 3.1 m ([ESA](https://www.esa.int/Enabling_Support/Space_Transportation/Launch_vehicles/Boosters_EAP)). Brügge has 12,200 kN at sea level for the two, 0.61 MN less than in vacuum for each: the air on an exit of known size is taken before his figure |
| Core (EPC) | 170.3 t with 158.11 t; Vulcain 885 kN at sea level, 1,125 kN and 431 s in vacuum, 594 s | Brügge |
| Upper stage (EPS) and equipment bay | 12.39 t with 9.71 t; Aestus 27.5 kN, 324 s | Brügge; [ESA N° 35-1994](https://www.esa.int/Newsroom/Press_Releases/Ariane_5_-_Successful_first_long_duration_test_of_the_storable_propellant_stage); [astronautix](http://www.astronautix.com/a/ariane5g.html) |
| Attitude thrusters, on the bay | 77 kg of hydrazine, two spheres of 38 litres; 460 N a jet; 220 s is an estimate | [French Wikipedia](https://fr.wikipedia.org/wiki/Ariane_5), which has 460 N at sea level, and six spheres after flight 502. The core and the EPS draw on the same spheres, and each carries the load here, so the telemetry counts it twice until the core has gone. Six-DOF 16 t to a low orbit use 48 kg |
| Fairing | the short one, 2.0 t, on a Speltra, 0.7 t, in which the lower two Cluster satellites stood; off at H0+193 s | Brügge; French Wikipedia; ESA N° 40-1998 (flight 503) |
| Steering | the boosters' nozzles up to 7.3°, Aestus 8° | ESA: [boosters](https://www.esa.int/Enabling_Support/Space_Transportation/Launch_vehicles/Boosters_EAP) (Bulletin 104: 6°, 7.3 at the most) and [upper stage](https://www.esa.int/Enabling_Support/Space_Transportation/Launch_vehicles/Storable_Propellant_Stage_EPS) ("a maximum angle of 16°", read as 8° each way); Vulcain's 6° is an estimate |

Three figures are set on a flight, and not on this one but on Ariane 503
([ESA N° 40-1998](https://www.esa.int/Newsroom/Press_Releases/ARIANE-5_completes_an_outstandingly_successful_test_flight)):
the boosters' release, 8.5 s after they burn out (H0+143 s); the fairing's (H0+193 s); and the pitch-over,
21.5°, which puts the boosters' release near that flight's 62 km (point mass 60.3 km, six-DOF 63.6, with 6 t in calm
air). One figure is flight 501's own, the load that breaks the vehicle (below); nothing else is set on it. Flight 503 and
the Manual's flight had the longer nozzles, and are flown here on flight 501's: with 3.1 m the boosters would go at 58.7 km, and
the load factor below agree within 2.8 % instead of 3.5.

*The thrust history, checked.* The graph was read off its pixels, 25 points with straight lines between. As drawn it
holds 645 MN·s, 0.5 % over the 641.8 published as a number, and only its shape is flown, about the published mean:
its highest is then 6,716 kN for the Bulletin's 6,709. The same reading of a graph whose table is beside it, the design
curve of 1992 ([ESA Bulletin 69](https://esamultimedia.esa.int/multimedia/publications/ESA-Bulletin-069/), p. 64), comes
within 0.5 % of its table. The check that matters is the
[User's Manual](https://archive.org/details/ariane-5-users-manual-issue-3-rev-0-2000-03) (issue 3, March 2000), which plots
the load factor and the speed of an ascent with 6,640 kg to a transfer orbit, its boosters lit at H0+7.05 s. Point mass:

| H0 + | 10 s | 20 | 30 | 37 | 45 | 50 | 60 | 80 | 100 | 110 | 120 | highest |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| the Manual, g | 1.63 | 1.91 | 1.92 | 1.63 | 1.60 | 1.66 | 1.98 | 2.67 | 3.69 | 4.32 | 3.18 | 4.37 at 111 s |
| the model, g | 1.63 | 1.91 | 1.93 | 1.68 | 1.62 | 1.65 | 1.99 | 2.66 | 3.71 | 4.38 | 3.27 | 4.48 at 111 s |

The speed is within 5 % up to H0+110 s (240 m/s at H0+37 s, and 245 in the model). The Manual's own limit, "4.55 g", holds
with 4.7 t and more; with 1 to 2 t the model reaches 4.57. This load factor is what the history is for: on the four points it was
before, taken from words, it was up to 13 % off. That climb goes higher, 63.5 km at H0+139 s for the model's 57.5:
its pitch-over is another flight's.

The climb of 501 is a check, with the 4.7 t of its four satellites:

| | flight | point mass | six-DOF |
|---|---|---|---|
| H0+37 s (T+29.5 s), height | 3,500 m | 3,309 m (−5 %) | 3,338 m (−5 %) |
| the same, speed | 857 km/h | 875 km/h (+2 %) | 877 km/h (+2 %) |

It was 3,375 m and 914 km/h (+7 %) before the history and the nozzles were taken from their sources. The nozzles do most of that
mend: alone they take 29 km/h off, and 122 m; the history alone takes 11 km/h off and adds 69 m; the pitch-over is worth 14 m.
So the speed checks the nozzles rather than the history, and the height is short for the same reason.

*What stands in.* The lift-off mass of 501 itself is not published; the four satellites' 4.7 t leaves the
stack 1.3 t under the 746. Its boosters' thrust at lift-off comes to 5.26 MN each, for ESA's round 5.4. The first EPS
burned once: on flight 503 for some 18 minutes, from H0+15:14 to
H0+33:07, after five minutes of coast in which the re-entry demonstrator was let go. The app's sequencer parks
first and breaks so long a burn into passes of the perigee, so its EPS relights, as the later one could. The
aerodynamics are the shape's estimate, as for every vehicle. The pad drawn is the one the app has at Kourou, Ariane 6's
ELA-4 with its gantry; flight 501 left from ELA-3, where the rocket came to the pad on its launch table.

*Which boosters.* The sources do not agree on what the motors of 1996 held, and none gives the load of flight 501 as
such. ESA gave the first launcher's 237 t each before the flight
([N° 10-1995](https://www.esa.int/Newsroom/Press_Releases/Ariane_5_progressing_towards_qualification_for_launch)), and
its Bulletin 104 has 237.7 t in a figure that marks what was different on flight 501, the nozzle, and no other load; that
is flown. The Bulletin gives its figures as those of 2000, though, so for 1996 the case rests on ESA's 237 t alone. Brügge has it only for the flights from November 2000; for those before, 501 among them,
his first column has 235.45 t and 632.0 MN·s, in 143.6 s, which is longer than flight 503's boosters stayed on
(135.5 s). With that motor, burning as this one does, the vehicle would be 3,264 m up at 857 km/h at H0+37 s
(six-DOF). That the speed is then flight 501's to the unit does not choose the motor: the
drag and the pitch-over are uncertain by more.

*The accident.* The inquiry board
([report](https://www-users.cse.umn.edu/~arnold/disasters/ariane5rep.html), 19 July 1996) says what the computer was given
and what it did. The unit put out "a diagnostic bit pattern" where flight data should have been, it "did not send correct
attitude data", and the computer commanded the boosters' nozzles, "and somewhat later the main engine nozzle also, to
make a large correction for an attitude deviation that had not occurred". The attitude is what the report names as false, and
the failure of every vehicle here, *imuFailure*, is that: an attitude 34° off, with no rate (§2i).

Full deflection does not follow from it on an autopilot that limits the rate and the acceleration it asks for, as the
model's does for every other vehicle: those limits leave the boosters' nozzles within some 3° of
their axis (1.3° for this failure, 3.1° for one of 34° about all three axes). Ariane 5's went to the stops, "recorded by telemetry"
([ESA, 6 June 1996](https://esa.int/Newsroom/Press_Releases/Flight_501_failure-_first_information)). So the
failure is left as it is, for the vehicles, lessons and saved missions that use it, and the vehicle has a property of its
own: on its boosters it steers by the same gains with no such limits (§2d). Before the failure the two fly alike (the
same height to a metre at H0+37 s, to 20 m when the boosters leave in a shear wind). It is inferred from where the nozzles went: the
board does not describe the control law. It is not a number set on when or where the vehicle broke up, and it has no size to set:
a false attitude of 6° or of 86° in pitch or yaw, with the rate read as zero or right, takes the nozzles to their stops (7.1° of
7.3 at 6°) and moves the loss by 0.15 s at the most. A false roll alone does not turn the vehicle across the air at once: it is lost some eight seconds later.

And the vehicle has a strength of its own. The board has it breaking up "because of high aerodynamic loads due to an angle
of attack of more than 20 degrees", which in the model's air at that point of the climb is 550 kPa·°, nearly twice the 300 at which
every other vehicle is taken to break (§2i). That is the least it held, and it is flown as its limit (`breakupLimit`). So
the 20° are given here, not found; the nozzles, the second and the height are found.

| | flight | six-DOF | the same with the shared limits |
|---|---|---|---|
| boosters' nozzles, main engine's | "extreme position", then the same | 7.3° and 6°, their stops, 0.9 s after the failure | 1.4° and 0.2° |
| break-up, at 20° across the air | about H0+39 s (T+31.5 s), 3.7 to 4 km | T+30.8 s, 3.65 km | T+33.2 s, 4.2 km, at 19° |
| distance from the pad | about 1 km | 0.7 km | 1.0 km |

The vehicle is lost 0.7 s before the board's round second and 0.05 km below its heights. On the shared limits it is not across the
air until the real one had been gone for two seconds, and the nozzles hardly move. With the shared 300 kPa·° in place of its own
strength it would be lost at T+30.4 s, 3.54 km up, at 11°. What is left of the difference is not explained: the rate of the
real nozzles is not published, and at 10°/s, half of what the model gives every nozzle, all of it comes 0.16 s later.

*To geostationary orbit*, for which no figure of the maker's was found, it takes up to 1.6 t of a payload without an engine of its own; the communications satellite finishes the way itself, and arrives with 2 t. With 1.7 to 2 t and no such engine the EPS runs dry in its last burn, which is
the one that turns the plane, and ends 0.9 to 3.5° off it, 50 to 190 m/s short. The EPS's figures are not at fault: the app's ascent
ends the core's burn in the parking orbit, 200 by 1,960 km, and lets it go with 7 t aboard, 1.0 km/s for that stack.

## Glossary (EN / RU / TH)

This table is the source of truth for `src/i18n/ru.ts` and `src/i18n/th.ts`, and
`tests/i18n.test.ts` is the mechanical half of the same contract (parity, placeholders,
script coverage, live call sites). When a term below and a dictionary value disagree, the
dictionary is wrong. Three conventions hold across the whole Thai column: Arabic numerals
only (the app never prints Thai digits), spaces at clause boundaries only — never between a
preposition and the noun it governs, which is why the verdict strings read `สู่{class}` —
and one Thai word per English term, never two spellings of the same idea in two panels.

Proper names are **not** translated in any language: vehicle names (Soyuz-2.1a, Falcon 9),
engine names (RD-0110, Merlin 1D), company names and orbit acronyms printed as chips
(GTO, SSO, GLONASS). Unit symbols keep their SI spelling; only the Thai and Russian words
around them change.

### Vehicle and structure

| English | Русский | ไทย |
| --- | --- | --- |
| launch vehicle | ракета-носитель | จรวดนำส่ง |
| payload | полезная нагрузка | น้ำหนักบรรทุก |
| spacecraft | космический аппарат | ยานอวกาศ |
| stage | ступень | ท่อนขับ / ท่อน |
| upper stage (restartable) | разгонный блок | ท่อนขับดัน |
| kick stage | разгонный блок (малой тяги) | ท่อนเสริมแรงส่ง |
| booster / strap-on | боковой блок, ускоритель | บูสเตอร์ |
| core stage | центральный блок | ท่อนแกนกลาง |
| solid rocket motor | твердотопливный двигатель | มอเตอร์เชื้อเพลิงแข็ง |
| fairing (payload fairing) | головной обтекатель | ครอบจมูกจรวด |
| fairing jettison | сброс головного обтекателя | สลัดครอบจมูกจรวด |
| launch site / cosmodrome | космодром | ฐานปล่อยจรวด |
| launch pad | стартовый стол | ฐานปล่อย |
| spent stage / debris | отработавшая ступень | ท่อนที่ใช้แล้ว |

### Propulsion

| English | Русский | ไทย |
| --- | --- | --- |
| thrust | тяга | แรงขับ |
| throttle (setting, %) | режим двигателя | ระดับแรงขับ |
| specific impulse | удельный импульс | แรงดลจำเพาะ |
| thrust-to-weight ratio | тяговооружённость | อัตราส่วนแรงขับต่อน้ำหนัก |
| propellant | топливо, компоненты топлива | เชื้อเพลิง |
| hypergolic | высококипящие компоненты | ไฮเปอร์โกลิก |
| kerolox | кислородно-керосиновый | น้ำมันก๊าด-ออกซิเจนเหลว |
| methalox | метан-кислородный | มีเทน-ออกซิเจนเหลว |
| ignition | запуск двигателей | จุดเครื่องยนต์ |
| cutoff (MECO / SECO) | выключение, отсечка тяги | ดับเครื่องยนต์ |
| burnout | окончание работы (выгорание — для РДТТ) | เชื้อเพลิงหมด |
| staging | разделение ступеней | การแยกท่อนขับ |
| hot staging | горячее разделение | การแยกท่อนแบบร้อน |
| air-lit booster | ускоритель с запуском в полёте | บูสเตอร์จุดกลางอากาศ |
| expander bleed cycle | безгенераторная схема с отводом газа | วัฏจักรเอ็กซ์แพนเดอร์บลีด |

### Flight and aerodynamics

| English | Русский | ไทย |
| --- | --- | --- |
| liftoff | отрыв, старт | ทะยานขึ้น / ยกตัว |
| ascent (powered) | выведение, активный участок | ช่วงไต่ขึ้นด้วยกำลังขับ |
| vertical rise | вертикальный участок | ไต่ขึ้นแนวดิ่ง |
| pitch-over / kick | начальный разворот | เอียงหัว |
| pitch programme | программа тангажа | โปรแกรมพิตช์ |
| pitch command | команда тангажа | คำสั่งมุมพิตช์ |
| gravity turn | гравитационный разворот | การเลี้ยวด้วยแรงโน้มถ่วง |
| angle of attack | угол атаки | มุมปะทะ |
| attitude slew rate | угловая скорость разворота | อัตราหมุนท่าทาง |
| closed-loop guidance | наведение по замкнутому контуру | การนำวิถีวงรอบปิด |
| dynamic pressure | скоростной напор | ความดันพลวัต |
| max-Q | максимальный скоростной напор | ความดันพลวัตสูงสุด |
| drag | аэродинамическое сопротивление | แรงต้านอากาศ |
| normal force | нормальная сила | แรงตั้งฉาก |
| centre of pressure | центр давления | ศูนย์กลางความดัน |
| crossflow (viscous) | поперечное обтекание (вязкое) | การไหลตัดขวาง (ความหนืด) |
| g-load | перегрузка | ความเร่ง (แรง g) |
| downrange distance | дальность | ระยะตามแนวการบิน |
| ballistic coast | пассивный участок | ช่วงเคลื่อนที่อิสระ |
| re-entry | вход в атмосферу | กลับเข้าสู่ชั้นบรรยากาศ |
| retro-rocket (Mercury's solid motors) | тормозной двигатель | จรวดถอยหลัง |
| braking engine (Vostok's TDU-1) | тормозная двигательная установка (ТДУ) | เครื่องยนต์เบรก |
| descent module (Vostok's sphere) | спускаемый аппарат | แคปซูลลงจอด |
| instrument module | приборный отсек | โมดูลอุปกรณ์ |
| hatch | люк | ประตู |
| ejection seat | катапультное кресло | เก้าอี้ดีดตัว |
| pilot chute / main / reserve parachute | вытяжной / основной / запасной парашют | ร่มนำ / ร่มหลัก / ร่มสำรอง |

### Orbits and geometry

| English | Русский | ไทย |
| --- | --- | --- |
| perigee / apogee | перигей / апогей | จุดใกล้โลกที่สุด / จุดไกลโลกที่สุด |
| periapsis / apoapsis | перицентр / апоцентр | จุดใกล้ที่สุด / จุดไกลที่สุด |
| altitude | высота | ความสูง |
| inclination | наклонение | ความเอียงของวงโคจร |
| RAAN | долгота восходящего узла | ลองจิจูดของโหนดขึ้น |
| argument of perigee | аргумент перигея | อาร์กิวเมนต์ของจุดใกล้โลกที่สุด |
| ascending node | восходящий узел | โหนดขึ้น |
| LTAN | местное время восходящего узла | เวลาท้องถิ่นของโหนดขึ้น |
| orbital period | период обращения | คาบการโคจร |
| parking orbit | опорная орбита | วงโคจรจอด |
| insertion orbit | орбита выведения | วงโคจรที่แทรกเข้า |
| circularisation | скругление орбиты | การปรับวงโคจรให้เป็นวงกลม |
| plane change | поворот плоскости орбиты | การเปลี่ยนระนาบวงโคจร |
| orbital burn / manoeuvre | орбитальный манёвр | การจุดเครื่องยนต์ในวงโคจร |
| delta-v (Δv) | характеристическая скорость | เดลตา-วี (Δv) |
| delta-v budget | баланс характеристической скорости | งบประมาณ Δv |
| gravity / drag / steering loss | гравитационные / аэродинамические потери, потери на управление | การสูญเสียจากแรงโน้มถ่วง / แรงต้าน / การบังคับทิศ |
| LEO | низкая околоземная орбита (НОО) | วงโคจรต่ำของโลก |
| sun-synchronous orbit | солнечно-синхронная орбита (ССО) | วงโคจรสัมพันธ์ดวงอาทิตย์ |
| GTO / GEO | геопереходная / геостационарная орбита (ГПО / ГСО) | วงโคจรถ่ายโอน / วงโคจรค้างฟ้า |
| geosynchronous | геосинхронная | สมวาระโลก |
| Molniya orbit | орбита «Молния» | วงโคจรมอลนิยา |
| critical inclination | критическое наклонение | ความเอียงวิกฤต |
| ground track | трасса полёта | เส้นทางบนพื้นโลก |
| launch azimuth | азимут пуска | มุมทิศการปล่อย |
| launch window | стартовое окно | หน้าต่างการปล่อย |
| nodal precession (J2) | прецессия узла | การส่ายของโหนด |

### Operations, failures and the replay

| English | Русский | ไทย |
| --- | --- | --- |
| telemetry | телеметрия | โทรมาตร |
| mission elapsed time | полётное время | เวลาที่ผ่านไปของภารกิจ |
| countdown | обратный отсчёт | นับถอยหลัง |
| mission sequencing | циклограмма выведения | ลำดับขั้นของภารกิจ |
| range safety | система безопасности полёта (СБП) | ระบบความปลอดภัยการบิน |
| flight termination | прекращение полёта (АПР) | การยุติการบิน |
| structural break-up | разрушение конструкции | โครงสร้างแตกสลาย |
| engine out | отказ двигателя | เครื่องยนต์ดับ |
| premature separation | преждевременное отделение | แยกท่อนก่อนกำหนด |
| booster recovery / landing burn | возврат ступени, посадочный импульс | การกู้คืนบูสเตอร์ / จุดเครื่องยนต์ลงจอด |
| replay / scrub | повтор / перемотка | ย้อนดูบันทึก / เลื่อนเวลา |
| time warp | ускорение времени | เร่งเวลา |

### Terms that are easy to get wrong

* **throttle** is *режим двигателя* / *ระดับแรงขับ*, never *дроссель* (a valve) or
  *คันเร่ง* (a car's accelerator pedal). The readout is a percentage of rated thrust.
* **range safety** is the flight-safety system, so Thai takes *ระบบความปลอดภัยการบิน*;
  *สนามยิง* is a ground firing range and is wrong here.
* **flight termination** is *АПР / подрыв по команде СБП*, not *АВД*, which is an
  emergency engine shutdown and a different event entirely.
* **ballistic coast** is *เคลื่อนที่อิสระ* in Thai; *ร่อน* means gliding on air and
  cannot happen above the atmosphere.
* **fairing** has exactly one Thai form, *ครอบจมูกจรวด* — not *ฝาครอบ*, *ครอบดาวเทียม*
  or *ครอบหัวจรวด*, which appeared in four different panels before wave 3.
* **burnout** of a liquid strap-on is *окончание работы*; *выгорание* belongs to solid
  motors and reads wrong on Angara or Long March 3B.
* **semi-synchronous** (GPS) is *полусинхронная*, not *полусуточная 12-часовая*, which
  says the same thing twice.
* **telemetry** is *โทรมาตร* throughout; the transliteration *เทเลเมทรี* is not used in
  the panel headings, so it must not be used in the title either.
* **Δv** is *характеристическая скорость* in running Russian prose but stays as the
  symbol Δv in labels and in both Thai columns, because the HUD prints the symbol.

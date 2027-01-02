/**
 * Launch vehicle definitions.
 *
 * Numbers are drawn from public sources (manufacturer user guides, press kits,
 * encyclopedic summaries) and rounded. Solid motors use an average thrust so
 * that propellant mass / mass-flow gives the published burn time; the
 * simulation applies a regressive thrust profile on top of that, or the
 * motor's published history where it has one (`thrustCurve`). Where dry
 * masses are not published they are estimated from stage mass fractions.
 * Treat every figure as approximate (±10 %). The hardware figures and their
 * sources live in the parts catalogue, src/data/parts.ts (roadmap D01).
 *
 * FAIRING JETTISON. Eleven vehicles carry a `fairing.sepTime`, a published
 * callout, because one is published and was flown: of VEHICLES, Soyuz-2.1a
 * crewed 153.3 s and cargo 183.2 s, 2.1b 208.4 s (290 s from Baikonur and
 * 215 s from Vostochny, `fairing.sepTimeBySite`), Ariane 64 191 s, Long
 * March 2D 220 s, Long March 3B/E 215 s, H-IIA 202 245 s, Electron 184 s,
 * Vostok-K 156 s; of HISTORICAL_VEHICLES, R-7 Sputnik (`r7sputnik`) 314.5 s, Vostok-K
 * (`vostokk`) 156 s and Ariane 5G (`ariane5g`) 185.5 s. Proton-M, Angara-A5 and Vega-C carry a
 * `fairing.sepAfterIgnition`: Proton-M drops it ten seconds after its third
 * stage (`p3`) ignites, Angara-A5 twelve seconds after its URM-2 (`urm2`)
 * ignites, Vega-C five seconds after its Zefiro 9 (`z9`). The rest stay on the physical
 * free-molecular-heating placard, and the altitude floor applies to both, so a
 * trajectory still deep in the atmosphere at its published time does not shed
 * the fairing there. See `FairingSpec.sepTime` in src/types.ts for why a
 * published time is modelled instead of a back-solved heat-flux limit.
 *
 * Solid-booster jettison delays follow audit item B24
 * (docs/history/AUDIT-2026-09-16.md): Atlas V GEM-63 5 s, Vulcan GEM-63XL 6 s, H3
 * SRB-3 6 s, Long March 5 kerolox strap-ons 3 s, H-IIA SRB-A 8 s. Ariane 6's
 * P120C keeps 2 s: its separation gap was burn duration, not delay, and was
 * fixed by the B22 mean-thrust correction on the motor itself.
 */
import type { AscentDesign, BoosterGroupSpec, EngineSpec, MissionConfig, SatelliteSpec, StageSpec, VehicleSpec, SatelliteKind } from '../types';
import { boosterSpec, fairingSpec, stageSpec, type StageInstall } from './parts';
import { siteById } from './sites';

// ---------------------------------------------------------------- the fleet
//
// Roadmap D01: every vehicle is assembled from the parts catalogue in
// src/data/parts.ts. A part holds the hardware (an engine's thrust and Isp, a
// stage's or strap-on's masses, size and engines, a fairing's mass and size)
// with its source; what belongs to the installation stays here: staging
// delays, restart, the throttle while strap-ons burn, ignition times, how many
// strap-ons, livery and drawing hints, and when the fairing is jettisoned.
// The emitters copy an optional field only when it is set and never fill a
// default, so the specs below are value for value the literals this file held
// before the catalogue (tests/d01-vehicles-identity.test.ts), and the fleet
// flies as it did (tests/d01-fleet-fingerprint.test.ts).

/**
 * Soyuz-2's four strap-ons, the same on 2.1a and 2.1b. Arianespace's sequence
 * (Soyuz CSG User's Manual, Fig. 2.3.1a): "boosters intermediate thrust" at
 * T+112.0 s, vernier cut-off at 117.7 s, separation at 118.1 s, so a 0.4 s
 * separation delay (it was 1 s). They are shut down by command, never by
 * running dry: on Soyuz-2 the strap-ons stop when the apparent velocity
 * reaches its set value, so that they fall in their drop zones, and "full
 * propellant depletion on stage I is inadmissible" (Andrienko, Tropova and
 * Chadaev, Problemy Upravleniya 2013 no. 4). The intermediate level, 81 %, is
 * the manual's own acceleration trace (Fig. 3.2.1a): 3.981 g at 111.99 s and
 * 3.367 g at 112.24 s, the core unchanged. `cutoff` is the vernier cut-off:
 * the manual's 117.7 s on 2.1b, and on 2.1a T+117.45 s, so that the strap-ons
 * separate at the flown 117.85 s.
 */
const soyuzBoosters = (cutoff: number): BoosterGroupSpec[] => [boosterSpec('blokBVGD-soyuz2', 4,
  { sepDelay: 0.4, conicalTop: true, color: '#c9c7bd', thrustSteps: [{ t: 112, level: 0.81 }, { t: cutoff, level: 0 }] })];

/**
 * Starsem's typical Soyuz pitch programme (Soyuz User's Manual, ST-GTD-SUM-01 Issue 3, 2001, Fig. 2-4: a 4.11 m fairing and a
 * Fregat from Baikonur), read as the figure says it is drawn and turned to the horizon: [s after liftoff, deg above the local
 * horizon in the launch plane].
 *
 * The figure's pitch is "measured relative to inertial coordinate system at liftoff", so the turn of the local vertical since
 * liftoff is added: 0.9° at T+130 s, 4.3° at T+280 s. Its pitch curve is also drawn 8.9 s late against its own speed and
 * acceleration curves (it ends at 537.6 s, they at 528.7 s). Read so, the figure's acceleration flown along its pitch gives its own heights,
 * whose curve is drawn 3.4 s late, to 0.5 km up to T+210 s and 1.6 km at T+287 s; read from the local horizon it misses by 5.4 km, and as drawn by
 * 11–22 km (docs/VALIDATION.md §3).
 */
const STARSEM_PITCH: [number, number][] = [
  [10, 89.6], [20, 86.6], [30, 82.1], [40, 76.2], [50, 69.3], [60, 62.7], [70, 56.2], [80, 50.8], [90, 46.2], [100, 42.3], [110, 39], [118, 36.8],
  [130, 31.3], [140, 29.7], [150, 28.7], [160, 27.6], [170, 26.7], [180, 25.6], [190, 24.7], [200, 23.5], [210, 22.6], [220, 21.7], [230, 20.7],
  [240, 19.8], [250, 18.9], [260, 18], [270, 16.9], [280, 16.2],
];
/**
 * A stored programme for one Soyuz-2.1a payload: Starsem's strap-on phase with its departure from the vertical times `lean`
 * (`GuidanceParams.pitchProgram`), then, to the core's separation at `end`, its core pitch as printed, never above the pitch
 * the strap-ons ended on. `lean` is the only fitted number: how far a launch turns over in the strap-on phase sets how high
 * the core leaves it.
 *
 * The limit on the core's pitch (`hold`) is a rule chosen here, not the source's. The lean turns only the strap-on phase, which
 * so ends at 28.8° for a crew and 25.2° for a Progress, below the 31.3° of the figure's core at T+130 s. As printed, the core
 * would bring the nose back up by 2.2° and 5.6°, where the figure's own pitch falls all the way to T+280 s. The rule holds it
 * level instead, to about T+149 s and T+184 s, and lowers the core's separation from 158.0 to 157.0 km and from 147.9 to
 * 143.1 km (six-DOF). The leans are fitted with it: without it a Progress needs 1.24 (docs/VALIDATION.md §3).
 */
const soyuzProgramme = (lean: number, end: number): [number, number][] => {
  const strapOns = STARSEM_PITCH.filter(([t]) => t <= 118).map(([t, p]): [number, number] => [t, Math.round(100 * (90 - lean * (90 - p))) / 100]);
  const hold = strapOns[strapOns.length - 1][1];
  const core = STARSEM_PITCH.filter(([t]) => t > 118).map(([t, p]): [number, number] => [t, Math.min(hold, p)]);
  return [[0, 90], [5, 90], ...strapOns, ...core, [end, 16.5]];
};
/**
 * Soyuz-2.1a's stored pitch programme for a crewed launch, flown open loop through the strap-on and core phases and the hot
 * staging, and handed to the closed loop at T+287.7 s, as the core separates. The R-7 flies its first two stages on a
 * programme computed before flight (Khorolsky 2011; SoyCOM §8.1.2), not on a free gravity turn.
 *
 * The lean, 1.15, is fitted to one published height, the core's separation at 157 km (russianspaceweb, Soyuz MS-16 to MS-28),
 * flown calm in six-DOF. The other published heights are then checks: 46.0 km at strap-on separation for 45, 75.6 km at the
 * fairing for 79 (docs/VALIDATION.md §3).
 */
const SOYUZ_21A_CREW_PROGRAMME = soyuzProgramme(1.15, 287.7);
/**
 * Its programme for a Progress MS cargo flight (`cargoShipProfile`), which is flatter and faster than a crew's: the lean, 1.218,
 * fitted to its published 143 km at the core's separation the same way. Checks: 45.4 km at strap-on separation for 43,
 * 92.1 km at the fairing for 91.
 */
const SOYUZ_21A_CARGO_PROGRAMME = soyuzProgramme(1.218, 287.42);
/**
 * What every other payload flies on Soyuz-2.1a, and Soyuz-2.1b on all of its flights: the strap-on phase alone, to the
 * strap-ons' separation at T+118 s. From there the ascent plan (docs/PHYSICS.md §5.1) turns the nose, through the core's
 * burn as through Blok I's.
 *
 * An R-7's pitch is computed before each flight for its own payload and orbit, and a stored core pitch is a crew's or a
 * Progress's, under their stack. Flown on 2.1b to T+287.7 s it reached about the right height with half the climb rate, so
 * that Blok I had to lift the nose from 11° to the 35° limit; on 2.1a with 90 % of its load to low orbit it lifted it 21.5°,
 * and with this 0°. Arianespace's own 2.1b does not lift it: worked out from its height and speed (Soyuz CSG User's Manual,
 * Issue 2.1, Fig. 2.3.1c) the nose is about 30° above the horizon at T+150 s, 20° on both sides of the core's separation and
 * 11° at T+540 s (docs/VALIDATION.md §10; a check, not a target).
 *
 * The table is Starsem's shape above at a lean of about 1.10, its last 22 s 5° below the path. It was fitted to a crew's 79 km
 * at the fairing with the core pitched 4–5° under the source's. It is kept here because the crew's 1.15 ends the strap-on
 * phase below the pitch the plan then asks for: the nose dips and comes back 5.9° on 2.1b's transfer flight, against 1.1°.
 */
const SOYUZ_STRAP_ON_PROGRAMME: [number, number][] = [
  [0, 90], [5, 90], [6, 89.85], [8.5, 89.47], [11, 88.89], [13.5, 88.02], [16, 87.12], [18.5, 86.2], [21, 85.13], [23.5, 83.85],
  [26, 82.57], [28.5, 81.29], [31, 79.86], [36, 76.59], [41, 73.22], [46, 69.4], [51, 65.63], [56, 62.03], [61, 58.45], [66, 54.97],
  [71, 51.6], [76, 48.71], [81, 45.89], [86, 43.32], [91, 40.85], [96, 38.73], [118, 33.73],
];
/** Briz-M, on Proton-M and Angara-A5. */
const briz = (install?: StageInstall, body = 'brizm'): StageSpec => stageSpec(body, { restartable: true, sepDelay: 2, ignitionDelay: 3, color: '#d8d8d8', ...install });
/** The RD-191 of a URM-1 before its cut-off, on Angara-A5's strap-ons and core. */
const URM1_FINAL_THRUST = { level: 0.38, ramp: 8, hold: 3 };
/**
 * Angara-A5's three stages, with the Briz-M on them or without.
 *
 * The engines and separations as published (docs/VALIDATION.md, F17). The plan of flight 2, from liftoff: core to 30 % from
 * T+44 to 51 s, strap-ons out at 206 and off at 209 s, core back to full from 214 to 220 s, out at 323 and off at 326 s, URM-2 at 328 s.
 * The final thrust stage is the strap-ons' of flight 1 (Novosti Kosmonavtiki 02/2015); the core has the same module, and
 * only its bench firings are published with one.
 */
const angaraStages = (): StageSpec[] => [
  stageSpec('urm1core', {
    color: '#f0f0f0', accentColor: '#c33', throttleWithBoosters: 0.3, throttleWithBoostersAfter: 46.5, throttleWithBoostersRamp: 7,
    throttleUpAfterBoosters: { delay: 5, ramp: 6 }, finalThrust: URM1_FINAL_THRUST,
    boosters: [boosterSpec('urm1', 4, { sepDelay: 3, finalThrust: URM1_FINAL_THRUST, color: '#f0f0f0' })],
  }),
  stageSpec('urm2', { sepDelay: 3, ignitionDelay: 2, color: '#f0f0f0' }),
];
/** Falcon 9's second stage, on Falcon 9 and Falcon Heavy. */
const f9Stage2 = (): StageSpec => stageSpec('s2', { restartable: true, sepDelay: 3, ignitionDelay: 8, color: '#f2f2f2', accentColor: '#222' });

/**
 * The reference orbit each `payload*` rating is quoted FOR.
 *
 * Audit item B26 (docs/history/AUDIT-2026-09-16.md): the setup panel shows a bare
 * "Rated LEO payload" and the fleet matrix grades against the same number, but a
 * rating is meaningless without the orbit it was measured to — Soyuz-2.1a's
 * 7 430 kg is to 240 km × 51.6° FROM BAIKONUR and drops to 6 800 kg from
 * Plesetsk, and the fleet matrix's own presets are 420-600 km, which costs
 * 150-300 m/s more than any of them. Where the model cannot reach a published
 * rating, this is the field that says what the rating was actually a rating for.
 *
 * Exported as data rather than as a `VehicleSpec` field because `src/types.ts`
 * belongs to another wave; the UI can render it by id, and the wave that owns
 * types.ts can fold it into `VehicleSpec` unchanged. Altitudes in km,
 * inclination in degrees, `site` is the launch site the rating is quoted from.
 */
export interface RatingOrbit {
  /** which rating this describes */
  rating: 'LEO' | 'SSO' | 'GTO';
  perigeeKm: number;
  apogeeKm: number;
  inclinationDeg: number;
  siteId: string;
  source: string;
}

export const RATING_ORBITS: Record<string, RatingOrbit[]> = {
  // RKTs Progress's table: 7 430 kg to 200 × 240 km (it was given as 240 km circular).
  soyuz21a: [{ rating: 'LEO', perigeeKm: 200, apogeeKm: 240, inclinationDeg: 51.6, siteId: 'baikonur', source: 'https://www.russianspaceweb.com/soyuz2-1a.html' }],
  soyuz21b: [{ rating: 'LEO', perigeeKm: 240, apogeeKm: 240, inclinationDeg: 51.6, siteId: 'baikonur', source: 'https://en.wikipedia.org/wiki/Soyuz-2_(rocket)' }],
  vulcan: [
    { rating: 'LEO', perigeeKm: 420, apogeeKm: 420, inclinationDeg: 51.6, siteId: 'cape', source: 'https://en.wikipedia.org/wiki/Vulcan_Centaur' },
    { rating: 'SSO', perigeeKm: 800, apogeeKm: 800, inclinationDeg: 98.6, siteId: 'vandenberg', source: 'https://en.wikipedia.org/wiki/Vulcan_Centaur' },
  ],
  vegac: [
    { rating: 'SSO', perigeeKm: 700, apogeeKm: 700, inclinationDeg: 98.2, siteId: 'kourou', source: 'https://www.esa.int/Enabling_Support/Space_Transportation/Vega/Vega-C' },
  ],
  // The guide prints no orbit beside its 300 kg; its curve for an ellipse from 180 km up at 39 deg reads 300 kg at 500 km (Payload User Guide 8.0, p. 36).
  electron: [{ rating: 'LEO', perigeeKm: 180, apogeeKm: 500, inclinationDeg: 39.3, siteId: 'mahia', source: 'https://rocketlabcorp.com/assets/Rocket-Lab-Electron-Payload-User-Guide-8.0.pdf' }],
  angaraa5leo: [{ rating: 'LEO', perigeeKm: 200, apogeeKm: 200, inclinationDeg: 63, siteId: 'plesetsk', source: 'https://mirniy.ru/engine/download.php?id=15257' }],
  longmarch2d: [
    { rating: 'LEO', perigeeKm: 200, apogeeKm: 200, inclinationDeg: 41, siteId: 'jiuquan', source: 'http://www.astronautix.com/c/changzheng2d.html' },
  ],
  longmarch5: [
    { rating: 'LEO', perigeeKm: 200, apogeeKm: 200, inclinationDeg: 19.5, siteId: 'wenchang', source: 'https://en.wikipedia.org/wiki/Long_March_5' },
    { rating: 'SSO', perigeeKm: 700, apogeeKm: 700, inclinationDeg: 98.2, siteId: 'wenchang', source: 'https://en.wikipedia.org/wiki/Long_March_5' },
  ],
};

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'soyuz21a', name: 'Soyuz-2.1a', country: 'RU', manufacturer: 'RKTs Progress',
    // 7 430 kg to 200 × 240 km / 51.6 deg FROM BAIKONUR (6 800 kg from Plesetsk,
    // 7 460 kg from Vostochny). The file carried 7 020 kg, which matches no
    // published site; see RATING_ORBITS above and audit item B26.
    // https://en.wikipedia.org/wiki/Soyuz-2_(rocket)
    height: 46.3, payloadLEO: 7430, payloadGTO: 0,
    // Two payload sections to the station, each with its own fairing and
    // cyclogram (src/data/parts.ts): the cargo one, 11S517A2 (Progress MS),
    // is the vehicle's own and flies every payload but a crew; a crewed launch
    // flies the crewed one, 11S517A3 (Soyuz MS), with its escape tower
    // (`crewedProfile` below), and Progress MS its own programme
    // (`cargoShipProfile`). Both fairings are 3.0 m; until 2026-10-01 both
    // were flown as the commercial flights' 4.11 × 11.43 m ST fairing.
    // Soyuz publishes its fairing callouts and flies them. Progress drops its
    // fairing at T+183.2 s (183.06–183.52 s on Progress MS-15 to MS-34; the
    // MS-19 cyclogram's 183.079 s), at about 91 km (russianspaceweb quoting
    // Roscosmos); it went after the core until Progress MS-06, and was moved
    // into the core's burn from MS-07 to rehearse the crewed ascent. The floor,
    // 70 km, is below it, so that the published time and not the fitted
    // height decides when it goes. See `FairingSpec.sepTime` in src/types.ts
    // for why the published TIME is modelled rather than a heating placard.
    fairing: fairingSpec('soyuz21a', { sepAltitude: 70e3, sepTime: 183.2, color: '#e8e8e8' }),
    // A crewed launch carries the escape tower and the fairing's abort motors (G06).
    escapeSystem: 'soyuz',
    // The crewed launch's payload section, cyclogram and stored programme.
    crewedProfile: {
      guidanceDefaults: { pitchProgram: SOYUZ_21A_CREW_PROGRAMME },
      // The crewed fairing goes at T+153.3 s (Soyuz MS-21 and MS-25 as flown,
      // 153.33 s; T+157 s on Soyuz-FG) at 79 km (russianspaceweb, Soyuz MS-16 to
      // MS-28); the crewed programme is at 75.6 km then, above the same 70 km floor.
      fairing: fairingSpec('soyuz21a-crew', { sepAltitude: 70e3, sepTime: 153.3, color: '#e8e8e8' }),
      // The core cut off at T+286.68 s, derived: the crewed separation at
      // T+287.70 s (Soyuz MS-21 to MS-29, russianspaceweb quoting Roscosmos)
      // less the cargo cyclogram's 1.02 s from cut-off to separation. Blok I's
      // aft skirt at T+296.12 s (Soyuz MS-25), 9.68 s after its ignition here.
      stages: [{ cutoffAt: 286.68 }, { jettisons: [{ t: 9.68, mass: 430, part: 'aftSkirt' }] }],
    },
    // A Progress MS flies its own, flatter programme.
    cargoShipProfile: { guidanceDefaults: { pitchProgram: SOYUZ_21A_CARGO_PROGRAMME } },
    stages: [
      // Blok A at its published load (src/data/parts.ts), shut down by its
      // command with about 1 % of its load left; the Arianespace trace shows
      // no step in its thrust in flight. The cargo cyclogram (Progress MS-19,
      // published): Blok I lights at T+286.159 s, the core is cut off at
      // 286.399 s and separates at 287.419 s; the skirt goes at 296.779 s. The
      // core's cut-off was SoyCOM's GK-2 at T+285.05 s, which is the Soyuz-U's.
      stageSpec('blokA-soyuz2', { color: '#c9c7bd', accentColor: '#5a6b4c', profile: 'r7Core', boosters: soyuzBoosters(117.45), cutoffAt: 286.399 }),
      // Hot staging: Blok I lights 0.24 s before the core's cut-off and fires
      // through the lattice while still attached; the core separates 1.02 s
      // after its cut-off (the cyclogram above). Starsem's and Arianespace's
      // "about 2 s before the core's shutdown" is not borne out by any timed
      // sequence. Its aft skirt falls away in three segments 10.62 s after its
      // ignition. The skirt's mass is not published: 430 kg is Starsem's
      // 2 410 kg dry Blok I less Braeunig's 1 976 kg without it, an estimate.
      stageSpec('blokI-rd0110', { sepDelay: 1.02, hotStage: { leadS: 0.24 }, color: '#c9c7bd', profile: 'r7Upper',
        jettisons: [{ t: 10.62, mass: 430, part: 'aftSkirt' }] }),
    ],
    sites: ['baikonur', 'plesetsk', 'vostochny'], maxQ: 40e3, maxAccel: 60,
    crewCapable: true,
    // The engines run at intermediate levels for about 20 s before liftoff
    // (Arianespace, §A5); 2 s of full flow besides the modelled start at T−2.5 s
    // leaves each strap-on about 1 t at its cut-off and the core 1.3 % of its
    // load at GK-2 (derived: the manual's acceleration drop at separation gives
    // about 5.1 t per strap-on, against 4.04 t dry).
    padBurnS: 2,
    // Its strap-ons fly a stored pitch programme in both flight models
    // (SOYUZ_STRAP_ON_PROGRAMME above) and the ascent plan the rest, inside 35°
    // of pitch; a crew and a Progress MS fly theirs to the core's separation.
    // The kick fields are the pitch-over an operator edits in place of the
    // programme: 3° / 0.3 °/s for the point mass (it reached the published
    // timeline within 2–7 s), and for the rigid body the 6° kick flown as a
    // zero-lift turn on the launch azimuth to a T+140 s hand-over (audit
    // PHY-01; docs/VALIDATION.md, "Soyuz-2.1a's strap-ons fly a zero-lift turn").
    guidanceDefaults: { kickAngle: 3, maxTurnRate: 0.3, pitchMax: 35, pitchProgram: SOYUZ_STRAP_ON_PROGRAMME },
    guidanceDefaultsSixDof: { pitchOverAltitude: 50, kickAngle: 6, kickDuration: 12, maxTurnRate: 0.5, closedLoopStart: 140 },
    notes: 'The crew/cargo launcher for Soyuz MS and Progress: R-7 boosters and core with the RD-0110 third stage, direct insertion.',
  },
  {
    id: 'soyuz21b', name: 'Soyuz-2.1b / Fregat-M', country: 'RU', manufacturer: 'RKTs Progress',
    // 8 670 kg to 240 km / 51.6 deg from Baikonur (was 8 200 kg, which is no
    // published site's figure). https://en.wikipedia.org/wiki/Soyuz-2_(rocket)
    height: 46.3, payloadLEO: 8670, payloadGTO: 1900, payloadSSO: 4900,
    // The fairing goes at T+208.4 s on Arianespace's 2.1b sequence (Soyuz CSG
    // User's Manual, Fig. 2.3.1a); it was the Soyuz-FG crewed flights' 157 s.
    // Starsem's launch kits have T+290 s from Baikonur (ST27), past the core's
    // separation, and T+215 s from Vostochny (ST29).
    fairing: fairingSpec('soyuz21b', { sepAltitude: 95e3, sepTime: 208.4, sepTimeBySite: { baikonur: 290, vostochny: 215 }, color: '#e8e8e8' }),
    stages: [
      // The 2.1a core (src/data/parts.ts), the strap-ons on Arianespace's own
      // 2.1b sequence (vernier cut-off T+117.7 s). The core is cut off at
      // T+286.58 s: the manual's separation at 287.6 s less the 2.1a
      // cyclogram's 1.02 s, which also fits the drop in the manual's
      // acceleration trace between 286.45 and 287.19 s.
      stageSpec('blokA-soyuz2', { color: '#c9c7bd', accentColor: '#5a6b4c', profile: 'r7Core', boosters: soyuzBoosters(117.7), cutoffAt: 286.58 }),
      // Hot-staged as on 2.1a. Its aft skirt goes at T+300.4 s on Arianespace's
      // sequence, 14.06 s after the ignition here; the 2.1a skirt's mass.
      stageSpec('blokI-rd0124', { sepDelay: 1.02, hotStage: { leadS: 0.24 }, color: '#c9c7bd', profile: 'r7Upper',
        jettisons: [{ t: 14.06, mass: 430, part: 'aftSkirt' }] }),
      // On the manual's sequence the Fregat is off 3.3 s after the third stage's
      // cut-off and lights 60 s later, its settling thrusters 55 s before (not modelled).
      stageSpec('fregat', { restartable: true, sepDelay: 3.3, ignitionDelay: 60, color: '#b8b0a0' }),
    ],
    sites: ['baikonur', 'plesetsk', 'vostochny'], maxQ: 40e3, maxAccel: 60,
    // The load is what meets the published hand-over of the third stage on three
    // flights to low orbits: 2.2 t (ST27), 2.7 t (ST29) and 2.5 t (Metop-C). An
    // estimate, as is the limit: from 1.8 to 3.6 t the heaviest payload to 2 000 km
    // is nearly the same, and above it a full stage carries more
    // (docs/VALIDATION.md, F22).
    lowOrbitLoad: { stage: 'fregat', propellant: 2500, apogee: 2000e3 },
    // The 2.1a engines' start on the pad.
    padBurnS: 2,
    // Its strap-ons fly 2.1a's stored pitch programme, unfitted, and the ascent plan takes over as they leave
    // (SOYUZ_STRAP_ON_PROGRAMME). The kick is what an operator who edits the pitch-over flies: the Fregat
    // finishes the orbit so the Blok I hands over on a shallow arc.
    guidanceDefaults: { kickAngle: 1.5, maxTurnRate: 0.3, pitchMax: 35, pitchProgram: SOYUZ_STRAP_ON_PROGRAMME },
    notes: 'R-7 family; four conical strap-on boosters, hot-staged third stage, restartable Fregat upper stage.',
  },
  {
    id: 'protonm', name: 'Proton-M / Briz-M', country: 'RU', manufacturer: 'Khrunichev',
    height: 58.2, payloadLEO: 23000, payloadGTO: 6920,
    // Ten seconds after the third stage lights: ILS's Proton Mission Planner's
    // Guide (Rev. 7, 2009, §2.3.1) has RD-0213 ignition at 338 s and "PLF
    // jettison typically at 348 s", timed so the halves fall in their impact
    // areas (§2.4.2). The heating placard dropped it at T+175 s, 170 s early
    // against Telstar 14R's 347 s (docs/VALIDATION.md, F14).
    fairing: fairingSpec('protonm', { sepAltitude: 120e3, sepAfterIgnition: { stage: 'p3', delay: 10 }, color: '#e8e8e8' }),
    stages: [
      // The first stage is 4.1 m, its core, not the 7.4 m span across the six
      // outboard tanks (audit item B23; the body in src/data/parts.ts). With
      // the span it flew with 70 % too much drag through the whole atmospheric
      // phase, which is also part of why it is destroyed at 50 % payload. The
      // tanks are not strap-ons, so the vehicle carries a `dragArea` override
      // below instead — the first use of a field that had been declared and set
      // by nothing (audit item B39).
      stageSpec('p1', { color: '#d9d9d9', accentColor: '#7a7a7a' }),
      stageSpec('p2', { sepDelay: 0, ignitionDelay: 0, color: '#d9d9d9' }),
      // stage 2 off at 334.5 s, away at 335.2, the third stage's main engine at 337.6 (the guide, table 2.3.1-1)
      stageSpec('p3', { sepDelay: 0.7, ignitionDelay: 2.4, color: '#d9d9d9' }),
      // The auxiliary propellant tank goes once its 14.6 of the 19.8 t of propellant are burnt (ILS's guide, §2.3.2 and p. A-4),
      // 1,000 kg empty (GCAT, "Briz-M DTB"), as on Angara-A5.
      briz({ dropTank: { propellant: 14600, mass: 1000 } }, 'brizm-protonm'),
    ],
    sites: ['baikonur'], maxQ: 40e3, maxAccel: 55,
    // The 4.1 m core plus six 1.6 m outboard tanks, as a reference area rather
    // than as a circle around the span (audit item B23). It is dropped once the
    // first stage separates in the sense that matters — the override is only
    // ever wider than what is left above it — and the fairing (4.35 m,
    // 14.9 m^2) is inside it too.
    dragArea: 25,
    // Heavy and draggy: it needs a wide pitch-over or it climbs too steeply. The
    // plan sees the Briz-M (0.065-0.09 g) after the three strong stages and hands
    // it a climbing arc by itself; 25° of pitch keeps the plan from holding the
    // third stage up instead. 14° and not the 18° of before its first stage had its
    // published thrust: with that the climb went flat at 77 km at T+200 s (98 km
    // now; the guide's typical climb, Fig. 2.3.1-3, has 118), and a slightly weak
    // vehicle fell back into the air on its way to a low orbit.
    guidanceDefaults: { kickAngle: 14, kickDuration: 18, maxTurnRate: 0.6, pitchMax: 25 },
    notes: 'Hypergolic heavy-lift launcher; Briz-M performs multi-burn GTO/GEO insertions.',
  },
  {
    id: 'angaraa5', name: 'Angara-A5 / Briz-M', country: 'RU', manufacturer: 'Khrunichev',
    // 24.5 t to 200 km at 63°, 5.2 t to a transfer orbit with the Briz-M (the environmental impact statement of 2023, table 1.1; `ANGARA_EIS`, parts.ts)
    height: 55.4, payloadLEO: 24500, payloadGTO: 5200,
    // "At the initial phase of Stage III operation" (ILS, 23 December 2014): the published plan of flight 2 lights the
    // URM-2 at T+328 s and drops the fairing at T+340 s (docs/VALIDATION.md, F14 and F17).
    fairing: fairingSpec('protonm', { sepAltitude: 120e3, sepAfterIgnition: { stage: 'urm2', delay: 12 }, color: '#e8e8e8' }),
    stages: [
      ...angaraStages(),
      // the ring tank the Briz-M drops: 14.6 of its 19.8 t of propellant (ILS's guide, p. A-4), 1,000 kg empty (GCAT, "Briz-M DTB")
      briz({ dropTank: { propellant: 14600, mass: 1000 } }),
    ],
    sites: ['plesetsk', 'vostochny'], maxQ: 40e3, maxAccel: 50,
    // How fast it turns is set by where its stages may fall, and that hangs on what it carries: the zones are the same for every
    // launch (the environmental statement of 2023, PDF p. 31, 32 and 67), and the lighter the payload, the further the third
    // stage flies on. The line lies within 0.01 °/s of the fastest turn that drops the third stage inside its zone, end-on or
    // tumbling, with the 1,112 kg the statement leaves in it: 0.33 °/s with the 1,830 kg that its table 1.2 has beside the Briz-M,
    // which is also the rate without a payload to go by. Above 2,750 kg the zone would let it turn faster and dispersed flights
    // do not: on 0.41 °/s none of 100 with 5.2 t is lost, on 0.42 one is, on 0.43 two (docs/VALIDATION.md, F17).
    guidanceDefaults: { kickAngle: 3.5, maxTurnRate: 0.33, pitchMax: 25 },
    turnRateByPayload: [[0, 0.18], [2750, 0.41]],
    // The rigid stack turns over later than the point mass. By the same three zones: 6° drops the third stage 100 to 200 km
    // short of its zone's centre, 7° from 24 km short of it to 81 past it, 8° 290 to 410 km past it and outside.
    guidanceDefaultsSixDof: { kickAngle: 7 },
    notes: 'Modular kerolox launcher; core throttles to 30 % while four identical URM-1 boosters burn.',
  },
  {
    // The same rocket without an upper stage: its URM-2 burns once, into the orbit the payload stays on or leaves by itself. It hasn't flown
    // so (all five launches to the end of 2026 had a Briz-M, a Persei or an Orion on top), and no flight plan of it is published.
    id: 'angaraa5leo', name: 'Angara-A5', country: 'RU', manufacturer: 'Khrunichev',
    // 24.5 t to 200 km at 63° (the same statement, table 1.1; `RATING_ORBITS`). The maker's page of 2017 has 24 t from Plesetsk and 24.5 t from Vostochny,
    // and the maker's head gave 22.3 t that year without an orbit. What the model takes is in docs/VALIDATION.md, F20.
    // The height is the drawing's: the Briz-M's 2.6 m less than with it.
    height: 52.8, payloadLEO: 24500, payloadGTO: 0,
    fairing: fairingSpec('protonm', { sepAltitude: 120e3, sepAfterIgnition: { stage: 'urm2', delay: 12 }, color: '#e8e8e8' }),
    stages: angaraStages(),
    sites: ['plesetsk', 'vostochny'], maxQ: 40e3, maxAccel: 50,
    // The Briz-M version's rule by payload keeps a falling URM-2 in its zone, and this URM-2 reaches orbit. What is left of that vehicle's limits is the
    // one for its heavy payloads, and it holds here too: on 0.41 °/s none of 100 dispersed flights with 10 to 23 t is lost (docs/VALIDATION.md, F20).
    guidanceDefaults: { kickAngle: 3.5, maxTurnRate: 0.41, pitchMax: 25 },
    guidanceDefaultsSixDof: { kickAngle: 7 },
    notes: 'Angara-A5 with no upper stage: its URM-2 burns once, to a low orbit of up to 300 km. A payload with its own engine goes further. Not flown so yet.',
  },
  {
    id: 'falcon9', name: 'Falcon 9 Block 5', country: 'US', manufacturer: 'SpaceX',
    height: 70, payloadLEO: 22800, payloadGTO: 8300, payloadSSO: 15000,
    fairing: fairingSpec('falcon9', { sepAltitude: 110e3, color: '#f4f4f4' }),
    stages: [
      // The published first-stage masses (docs/VALIDATION.md, F1; the body in
      // src/data/parts.ts). Falcon Heavy's cores keep their own figures.
      stageSpec('s1', { color: '#f2f2f2', accentColor: '#1a1a1a', gridFins: true, legs: true }),
      f9Stage2(),
    ],
    sites: ['cape', 'ksc39a', 'vandenberg'], maxQ: 40e3, maxAccel: 45,
    // 22 kPa, not the real ~33 kPa peak. Raising it was measured across
    // 26/30/33 kPa and with the bucket removed (table in docs/PHYSICS.md §6a):
    // the max-Q marker only reaches T+61 s even with no throttle-down at all,
    // still short of the published 65-80 s, because when q peaks is set by the
    // ascent profile rather than by the bucket. With the published first-stage
    // masses MECO and fairing jettison stay inside their windows either way,
    // but a later, deeper bucket moves the early ascent further from five
    // flights' webcast telemetry (docs/VALIDATION.md), so it stays.
    maxQThrottle: { qStart: 22e3, qEnd: 22e3, throttle: 0.75 },
    // A return to the launch site keeps 15 % instead: measured on Bandwagon-1
    // (1.3 t to 590 km at 45.4°), 13 % is the least that lands on LZ-1 in the
    // point-mass model, and 15 % touches down with 9.6 t left (both with the
    // published first-stage masses above).
    recoverable: true, recoveryReserve: 0.12, returnReserve: 0.15, crewCapable: true,
    // The kick with which the plan takes over at the pitch the gravity turn has by then, without a swing, and the first
    // stage still flies back to the launch site on its reserve: from 4.5° it came down 0.7 to 11 km short of the landing
    // zone (docs/PHYSICS.md §5.2). Both models fly it. As a rigid body it flew a pair of its own, 3.5° and 0.3°/s, fitted
    // to three flights' webcast telemetry for the law before the plan (docs/VALIDATION.md, F5).
    // 3° until 30 December 2026: on the FAA's propellant that left the nose of a light payload's stack sinking as the first stage
    // let go, by 7 to 8° with 0.5 to 1.3 t in six-DOF, and 3.2° leaves 1.5 to 3.6°.
    guidanceDefaults: { kickAngle: 3.2, maxTurnRate: 0.6, pitchMax: 35 },
    notes: 'Partially reusable; enabling booster recovery reserves propellant for the boost-back/landing burns.',
  },
  {
    id: 'falconheavy', name: 'Falcon Heavy', country: 'US', manufacturer: 'SpaceX',
    height: 70, payloadLEO: 63800, payloadGTO: 26700,
    fairing: fairingSpec('falcon9', { sepAltitude: 110e3, color: '#f4f4f4' }),
    stages: [
      // The centre core's real differences from a side booster are its heavier
      // structure (its body) and the throttle-down while the sides burn (this
      // installation); it used to point at a `MERLIN1D_FH_CORE` alias that was
      // `{ ...MERLIN1D }` with no overrides, implying a distinction in the
      // engine that the data did not carry.
      stageSpec('core', {
        color: '#f2f2f2', accentColor: '#1a1a1a', gridFins: true, legs: true,
        // Not published. NASA's cut-off times of four flights fit a core at 35 to 46 % (docs/VALIDATION.md §10); at 40 % the
        // side boosters no longer reach their landing zones with 28 t and more, at 50 % they do.
        throttleWithBoosters: 0.5,
        boosters: [boosterSpec('side', 2, { sepDelay: 2, color: '#f2f2f2' })],
      }),
      f9Stage2(),
    ],
    sites: ['cape', 'ksc39a'], maxQ: 40e3, maxAccel: 45,
    // Falcon 9's bucket. Falcon Heavy Demo 1's webcast telemetry shows the whole
    // vehicle throttled down from T+38 to T+72 s, holding the dynamic pressure
    // on a 20-23 kPa plateau (peak 22.9 kPa); without a bucket the model peaked
    // at 34 kPa (docs/VALIDATION.md, F11).
    maxQThrottle: { qStart: 22e3, qEnd: 22e3, throttle: 0.75 },
    // Side boosters flown back to LZ-1 and LZ-2 keep 15 %: at 12 % they run
    // into their landing reserve before the boostback is done (Arabsat-6A,
    // 6.5 t to GTO, point-mass model). The core's 12 % is what its return can
    // use: it falls from 70 to 25 km in 42 to 45 s, in which three engines burn
    // 38 to 41 t, and its landing burn starts with 9.4 t (docs/PHYSICS.md §13.5).
    recoverable: true, recoveryReserve: 0.12, returnReserve: 0.15,
    // Chosen as Falcon 9's (docs/PHYSICS.md §5.2): from 5° the side boosters come down short of their landing zones, and
    // with more pitch a light payload's core goes higher and its drone ship stands farther out still (Arabsat-6A's 1,193 km,
    // 1,235 with 18°; 967 flown). 15° until 31 December 2026: with the core at 50 % that left 27 t and more short of 500 km when all three come home.
    guidanceDefaults: { kickAngle: 4.5, maxTurnRate: 0.6, pitchMax: 16 },
    notes: 'Three Falcon 9 cores; the center core throttles down until side-booster separation.',
  },
  {
    id: 'atlasv551', name: 'Atlas V 551', country: 'US', manufacturer: 'ULA',
    height: 62.2, payloadLEO: 18850, payloadGTO: 8900,
    fairing: fairingSpec('atlasv551', { sepAltitude: 110e3, color: '#f4f4f4' }),
    stages: [
      stageSpec('ccb', {
        color: '#c8792a', accentColor: '#7a4a17',
        boosters: [boosterSpec('gem63', 5, { sepDelay: 5, color: '#f4f4f4' })],
      }),
      stageSpec('centaur3', { restartable: true, sepDelay: 3, ignitionDelay: 10, color: '#e5e5e5' }),
    ],
    sites: ['cape', 'vandenberg'], maxQ: 45e3, maxAccel: 49,
    maxQThrottle: { qStart: 22e3, qEnd: 22e3, throttle: 0.6 },
    // Five solids give a high initial T/W, so it turns early and far; 25° of pitch is what the low-thrust Centaur III gains from.
    guidanceDefaults: { kickAngle: 24, kickDuration: 24, maxTurnRate: 0.6, pitchMax: 25 },
    notes: 'Five solid boosters, kerolox core and a high-Isp hydrogen Centaur upper stage. The RD-180 throttles down through max-Q.',
  },
  {
    id: 'vulcan', name: 'Vulcan Centaur VC4', country: 'US', manufacturer: 'ULA',
    // VC4 ratings, which is what the record is named for. 24 400 / 12 100 kg is
    // the VC6 class (25 600 / 14 400 with six GEM-63XL); VC4 is 21 400 kg to the
    // ISS orbit, 11 600 kg to GTO and 18 500 kg to sun-synchronous.
    // https://en.wikipedia.org/wiki/Vulcan_Centaur  — audit item B26.
    height: 61.6, payloadLEO: 21400, payloadGTO: 11600, payloadSSO: 18500,
    fairing: fairingSpec('vulcan', { sepAltitude: 110e3, color: '#f4f4f4' }),
    stages: [
      // The 481 700 kg core load is audit item B21, decided from the primary
      // evidence against the 353 400 kg candidate; the argument is with the
      // body in src/data/parts.ts.
      stageSpec('v1', {
        color: '#f4f4f4', accentColor: '#c0392b',
        boosters: [boosterSpec('gem63xl', 4, { sepDelay: 6, color: '#f4f4f4' })],
      }),
      stageSpec('centaur5', { restartable: true, sepDelay: 3, ignitionDelay: 10, color: '#e5e5e5' }),
    ],
    sites: ['cape', 'vandenberg'], maxQ: 45e3, maxAccel: 49,
    maxQThrottle: { qStart: 25e3, qEnd: 25e3, throttle: 0.7 },
    // Centaur V lights at 0.27-0.3 g under a near-rated payload and cannot hold
    // altitude at any attitude, so the core has to hand it a high, climbing
    // arc: 40° of pitch authority and a narrow kick. At 5 to 6° the closed loop
    // of the six-DOF, once out of the thick air, asked for more than the 15° of
    // angle of attack the load relief allows under a near-rated payload, sank
    // away from its plan, and swung the nose up 5 to 9° when it was let go.
    //
    // `parkingAltitude: 250e3` plans the insertion at 250 km x the target's
    // apogee instead of the library's 200 km, because ULA's own low-orbit
    // insertions sit near 250 km. All nine fleet rows cut off there, at 248 to
    // 250 km by the apogee planned (point mass).
    guidanceDefaults: { kickAngle: 4, maxTurnRate: 0.6, pitchMax: 40, parkingAltitude: 250e3 },
    notes: 'Methalox first stage with up to six solids; Centaur V is a long-coast hydrogen upper stage.',
  },
  {
    id: 'ariane64', name: 'Ariane 64', country: 'EU', manufacturer: 'ArianeGroup',
    height: 62, payloadLEO: 21600, payloadGTO: 11500, payloadSSO: 15000,
    fairing: fairingSpec('ariane64', { sepAltitude: 115e3, sepTime: 191, color: '#f4f4f4' }),
    stages: [
      stageSpec('llpm', {
        color: '#f4f4f4', accentColor: '#1d4f91', cutoffAt: 457,
        boosters: [boosterSpec('p120c', 4, { sepDelay: 2, color: '#f4f4f4' })],
      }),
      stageSpec('ulpm', { restartable: true, sepDelay: 6, ignitionDelay: 8, color: '#f4f4f4' }),
    ],
    sites: ['kourou'], maxQ: 55e3, maxAccel: 45,
    padBurnS: 4.5,
    // Four P120Cs turn the vehicle quickly and far: the core that is left after them, 0.84 g, gains from a flat start.
    guidanceDefaults: { kickAngle: 18, kickDuration: 18, maxTurnRate: 0.8, pitchMax: 35 },
    notes: 'Hydrogen core with four P120C solids; the Vinci upper stage restarts for multi-orbit missions.',
  },
  {
    // Avio / ESA Vega-C. Stage and fairing masses are the user's manual's (src/data/parts.ts); thrusts and Isp:
    // https://en.wikipedia.org/wiki/Vega_C , which has the manual's burn times (135.7, 92.9 and 119.6 s) and 2 300 kg to the
    // 700 km polar reference orbit. Motor qualification: https://www.esa.int/Enabling_Support/Space_Transportation/Vega/Vega-C
    id: 'vegac', name: 'Vega-C', country: 'EU', manufacturer: 'Avio / ESA',
    // `payloadLEO` is the fleet-wide convention: the capability to a LOW (about
    // 200 km) reference orbit, which ESA quotes as 3.3 t
    // (https://www.esa.int/Enabling_Support/Space_Transportation/Vega/Vega-C).
    // The widely-quoted 2 300 kg is the *reference mission*, 700 km polar, and
    // is carried in `payloadSSO` where it belongs — grading Vega-C's fleet
    // matrix against 2 300 kg would have made its acceptance record look better
    // than every other vehicle's for no physical reason.
    height: 34.8, payloadLEO: 3300, payloadGTO: 0, payloadSSO: 2300,
    // "The earliest time for fairing jettisoning is 5 seconds after the Z9 ignition" (the manual below, §3.4.3.2),
    // which its own sequence keeps (Z9 at T+272 s, the fairing at T+277 s).
    fairing: fairingSpec('vegac', { sepAltitude: 120e3, sepAfterIgnition: { stage: 'z9', delay: 5 }, color: '#f0f0f0' }),
    // The coasts after the Zefiros are Avio's: the Vega C User's Manual, Issue 1, September 2025, gives each motor's burn time
    // (Fig. 1.4.1.a: 135.7, 92.9 and 119.6 s) and the sequence of a typical flight (Fig. 2.3.1.a: P120C separation and Z40
    // ignition T+146 s, Z40 separation T+264, Z9 ignition T+272, Z9 separation T+430). The spent motor stays on through most
    // of each: 264 - 146 - 92.9 and 430 - 272 - 119.6 s from the end of a burn to its separation.
    // https://api.avio.it/assets/bad2918c-390d-412c-b5eb-f262fd6f7446?download=
    stages: [
      stageSpec('p120c', { color: '#f0f0f0', accentColor: '#1d4f91' }),
      // The manual has the P120C on for 10 s after its burn time too. Leaving them out is a modelling choice, not the manual's: a tail-off
      // that long is not modelled, and 10 s without thrust tip a six-DOF stack up by 8 to 12° before the Zefiro 40 has it.
      stageSpec('z40', { sepDelay: 1, ignitionDelay: 1, color: '#f0f0f0' }),
      stageSpec('z9', { sepDelay: 25, ignitionDelay: 8, color: '#f0f0f0' }),
      // The AVUM+ lights when the mission wants it (7 s to 11 minutes after that separation on VV21 and VV25 to VV28).
      stageSpec('avum', { restartable: true, sepDelay: 38, ignitionDelay: 4, color: '#d8d8d8' }),
    ],
    sites: ['kourou'], maxQ: 55e3, maxAccel: 60,
    // Three solid stages that cannot throttle or shut down, then a 2.4 kN kick
    // stage at 0.06 g. The stack has to arrive at Z9 burnout already high and
    // fast: the P120C turns quickly (high T/W), and the pitch ceiling is left
    // wide so the plan can hold the arc up. Looked at again with the manual's masses, over kicks of 8 to 28° (docs/PHYSICS.md §5.2).
    guidanceDefaults: { kickAngle: 15, kickDuration: 15, maxTurnRate: 0.5, pitchMax: 35 },
    notes: 'Three solid stages (P120C, Zefiro 40, Zefiro 9) and the restartable liquid AVUM+ kick stage. The P120C is shared with Ariane 6 as a strap-on.',
  },
  {
    // SAST Long March 2D. Stage data: Encyclopedia Astronautica CZ-2D
    // (stage 1 L-180 gross 192 700 / empty 9 500 / 170 s, stage 2 L-35 gross
    // 39 550 / empty 4 000 / 135 s) cross-checked against
    // https://en.wikipedia.org/wiki/Long_March_2D (232 250 kg liftoff,
    // 2 961.6 kN, 41.056 m, 3.35 m, 3 500 kg LEO / 1 300 kg SSO, flies from
    // Jiuquan, Taiyuan and Xichang). http://www.astronautix.com/c/changzheng2d.html
    id: 'longmarch2d', name: 'Long March 2D', country: 'CN', manufacturer: 'SAST',
    height: 41.06, payloadLEO: 3500, payloadGTO: 0, payloadSSO: 1300,
    fairing: fairingSpec('longmarch2d', { sepAltitude: 120e3, sepTime: 220, color: '#f0f0f0' }),
    stages: [
      // published burn time 170 s (first/second stage separation ~T+160 s)
      stageSpec('cz2d1', { color: '#f0f0f0', accentColor: '#b0332a' }),
      // published burn time 135 s
      stageSpec('cz2d2', { sepDelay: 1, ignitionDelay: 1, color: '#f0f0f0' }),
    ],
    sites: ['jiuquan', 'taiyuan', 'xichang'], maxQ: 45e3, maxAccel: 60,
    // Two hypergolic stages with no restart: the second stage has to fly the
    // insertion in one burn, so the ascent stays shallow and finishes climbing
    // on the second stage.
    guidanceDefaults: { kickAngle: 3.5, maxTurnRate: 0.6, pitchMax: 35 },
    notes: "China's workhorse for sun-synchronous remote-sensing satellites: two hypergolic stages, flown from all three inland launch centres.",
  },
  {
    // CALT Long March 3B/E. https://en.wikipedia.org/wiki/Long_March_3B
    // 458 970 kg liftoff, 56.3 m; 4 boosters of 41 100 kg at 740.4 kN / 140 s;
    // first stage 186 200 kg at 2 961.6 kN / 158 s; second stage 49 400 kg at
    // 742 kN, Isp 298 s / 185 s; third stage 2× YF-75 at 167.17 kN, Isp 438 s /
    // 478 s; 5 500 kg to GTO from Xichang.
    id: 'longmarch3be', name: 'Long March 3B/E', country: 'CN', manufacturer: 'CALT',
    height: 56.3, payloadLEO: 11500, payloadGTO: 5500,
    // CZ-3B/E drops the fairing at about T+215 s. On the heating placard alone
    // this trajectory shed it at T+223 s, ~4 % late and outside the 2 % band a
    // point callout is quoted to; flown on the published time, like the other
    // operators who publish one.
    fairing: fairingSpec('longmarch3be', { sepAltitude: 115e3, sepTime: 215, color: '#f0f0f0' }),
    stages: [
      // published burn time 158 s (stage separation ~T+158 s); boosters 140 s, separation ~T+140 s
      stageSpec('cz3b1', {
        color: '#f0f0f0', accentColor: '#b0332a',
        boosters: [boosterSpec('cz3bb', 4, { sepDelay: 2, conicalTop: true, color: '#f0f0f0' })],
      }),
      // published burn time 185 s
      stageSpec('cz3b2', { sepDelay: 1, ignitionDelay: 1, color: '#f0f0f0' }),
      // published burn time 478 s
      stageSpec('cz3b3', { restartable: true, sepDelay: 2, ignitionDelay: 4, color: '#f0f0f0' }),
    ],
    sites: ['xichang'], maxQ: 45e3, maxAccel: 55,
    // Four liquid strap-ons give a 1.34 liftoff T/W, so the turn starts early;
    // the hydrogen third stage is a long, gentle burn, hence the tighter pitch
    // ceiling.
    guidanceDefaults: { kickAngle: 8, maxTurnRate: 0.6, pitchMax: 25 },
    notes: "China's main geostationary launcher: four liquid strap-ons, two hypergolic stages and a restartable YF-75 hydrogen third stage.",
  },
  {
    // MHI / JAXA H-IIA 202, retired after flight 50 on 28 June 2025.
    // https://en.wikipedia.org/wiki/H-IIA  (LE-7A 1 098 kN / 440 s / 390 s burn,
    // first stage 100 t propellant of a 113.6 t stage; SRB-A 2 260 kN peak,
    // 120 s quoted burn; LE-5B 137 kN / 447 s / 534 s; 53 m; 4.1 t to GTO from
    // Tanegashima). SRB-A grain and inert masses, burnout ~100 s and separation
    // ~108 s are the audited figures.
    id: 'h2a202', name: 'H-IIA 202 (historical)', country: 'JP', manufacturer: 'MHI / JAXA',
    height: 53, payloadLEO: 10000, payloadGTO: 4100, payloadSSO: 3600,
    // 4S fairing; H-IIA jettisons it at about T+4:05 near 150 km. As elsewhere
    // this is only the fallback ceiling: the heating placard fires first, at
    // T+164-172 s on these trajectories.
    fairing: fairingSpec('h2a202', { sepAltitude: 150e3, sepTime: 245, color: '#f4f4f4' }),
    stages: [
      // published core cut-off ~396 s (390 s quoted burn time). The published
      // stage masses, and why the file once carried 12 000 kg: the body in
      // src/data/parts.ts.
      stageSpec('h2a1', {
        color: '#e2762a', accentColor: '#f4f4f4',
        // published burnout ~100 s, separation ~108 s
        boosters: [boosterSpec('srba', 2, { sepDelay: 8, color: '#f4f4f4' })],
      }),
      // published burn time 534 s; published masses (src/data/parts.ts)
      stageSpec('h2a2', { restartable: true, sepDelay: 8, ignitionDelay: 6, color: '#f4f4f4' }),
    ],
    sites: ['tanegashima'], maxQ: 40e3, maxAccel: 50,
    // Two SRB-A give a 1.75 liftoff T/W and burn out at T+100 s, after which the
    // LE-7A pushes a light core for another five minutes: the vehicle has to be
    // well over on its side before the solids go, or the core spends its whole
    // burn climbing and the 137 kN LE-5B is handed a steep, slow trajectory. A
    // 4° kick was measured at 11 of the 12 fleet cases against 7 for 1.5°; with
    // the sourced propellant loads it now takes all nine of its non-geometry
    // cases (the three sun-synchronous rows are ruled out by Tanegashima's
    // azimuth corridor).
    // Pitch ceiling 36° (35° until S20 W-L, Task 3, "Then"): with the kick turned from the plumb line and
    // ended in its own frame (group (e)) iss/90 reached its cut-off on an apogee 111 km higher with 49 m/s
    // less, and its stage ran dry bringing it down (29.9 m/s to spare before). With 36° it cuts off on
    // 579 km with 213 m/s and keeps 86 m/s at the target; the other rows move by 3 m/s or less, leo/90 by
    // -25 (301 left). The owner's decision of 2026-12-10 (the launcher's own default guidance adjusted
    // once, as far as needed); frozen at this value. The six-DOF flies it too (no override).
    // Kept with the ascent plan (docs/PHYSICS.md §5.1), under which it swings the nose 2° at most: with a kick of 20° the
    // dynamic pressure peaks at 45 kPa, 1 kPa under the break-up, and a third of the dispersed flights were lost.
    guidanceDefaults: { kickAngle: 4, maxTurnRate: 0.3, pitchMax: 36 },
    notes: 'Retired 28 June 2025 after 50 flights. Hydrogen LE-7A core with two SRB-A solids and a restartable LE-5B upper stage; the direct ancestor of H3.',
  },
  {
    // https://en.wikipedia.org/wiki/Long_March_5 — core CZ-5-500 gross
    // 186 900 kg / propellant 165 300 kg / 492 s; booster CZ-5-300 gross
    // 156 600 kg each / 173 s; liftoff 851 800 kg; 25 t to a 200 km LEO,
    // 14 t to GTO, 15 t to a 700 km sun-synchronous orbit.
    id: 'longmarch5', name: 'Long March 5', country: 'CN', manufacturer: 'CALT',
    height: 57, payloadLEO: 25000, payloadGTO: 14000, payloadSSO: 15000,
    fairing: fairingSpec('longmarch5', { sepAltitude: 120e3, color: '#f4f4f4' }),
    stages: [
      // Core and boosters on the published gross masses, which put the stack
      // at 846.8 t dry of payload (the bodies in src/data/parts.ts).
      stageSpec('cz5core', {
        color: '#f4f4f4', accentColor: '#1f5fbf',
        boosters: [boosterSpec('k3', 4, { sepDelay: 3, color: '#f4f4f4' })],
      }),
      stageSpec('cz5s2', { restartable: true, sepDelay: 2, ignitionDelay: 4, color: '#f4f4f4' }),
    ],
    sites: ['wenchang'], maxQ: 40e3, maxAccel: 45,
    // Hydrogen core with kerolox boosters: a gentle turn keeps the long core burn efficient.
    guidanceDefaults: { kickAngle: 3, maxTurnRate: 0.6, pitchMax: 35 },
    notes: "China's heavy-lift launcher: hydrogen core with four kerolox boosters.",
  },
  {
    id: 'h3', name: 'H3-22', country: 'JP', manufacturer: 'MHI / JAXA',
    height: 63, payloadLEO: 10000, payloadGTO: 4000, payloadSSO: 4000,
    fairing: fairingSpec('h3', { sepAltitude: 120e3, color: '#f4f4f4' }),
    stages: [
      stageSpec('h3s1', {
        color: '#f4f4f4', accentColor: '#d35400',
        boosters: [boosterSpec('srb3', 2, { sepDelay: 6, color: '#f4f4f4' })],
      }),
      stageSpec('h3s2', { restartable: true, sepDelay: 3, ignitionDelay: 5, color: '#f4f4f4' }),
    ],
    sites: ['tanegashima'], maxQ: 40e3, maxAccel: 45,
    // Two SRB-3 and a high-Isp core.
    guidanceDefaults: { kickAngle: 8, maxTurnRate: 0.6, pitchMax: 35 },
    notes: 'Expander-bleed LE-9 hydrogen engines with two SRB-3 solids.',
  },
  {
    id: 'pslvxl', name: 'PSLV-XL', country: 'IN', manufacturer: 'ISRO',
    height: 44, payloadLEO: 3800, payloadGTO: 1425, payloadSSO: 1750,
    fairing: fairingSpec('pslvxl', { sepAltitude: 115e3, color: '#f4f4f4' }),
    stages: [
      stageSpec('ps1', {
        color: '#f4f4f4', accentColor: '#e67e22',
        boosters: [
          boosterSpec('psomg', 4, { sepDelay: 2, color: '#f4f4f4' }),
          boosterSpec('psoma', 2, { igniteAt: 25, sepDelay: 2, color: '#f4f4f4' }),
        ],
      }),
      stageSpec('ps2', { sepDelay: 1, ignitionDelay: 1, color: '#f4f4f4' }),
      stageSpec('ps3', { sepDelay: 2, ignitionDelay: 2, color: '#f4f4f4' }),
      stageSpec('ps4', { restartable: true, sepDelay: 2, ignitionDelay: 3, color: '#f4f4f4' }),
    ],
    sites: ['sriharikota'], maxQ: 70e3, maxAccel: 60,
    // Four alternating stages: PS1 and six strap-ons turn it far over, and 35° of pitch lets the solid PS3 hand the 0.2 g PS4
    // over climbing.
    guidanceDefaults: { kickAngle: 24, kickDuration: 24, maxTurnRate: 0.6, pitchMax: 35 },
    notes: 'Four alternating solid/liquid stages; two of six strap-ons are air-lit at T+25 s.',
  },
  {
    id: 'electron', name: 'Electron', country: 'NZ/US', manufacturer: 'Rocket Lab',
    height: 18, payloadLEO: 300, payloadGTO: 0, payloadSSO: 200,
    fairing: fairingSpec('electron', { sepAltitude: 105e3, sepTime: 184, color: '#111' }),
    stages: [
      stageSpec('e1', { color: '#111', accentColor: '#333' }),
      // The webcasts show its thrust falling through the burn, alike on the 22 flights read since February 2025: from 18.7 kN (72 % of the rated) at the ignition to
      // 16.2 once the first two batteries have dropped off, near T+385 s, and 15.0 in the last minute (VALIDATION.md, F7). The guide's 2 000 kg burn 390 s so; its own
      // example flight has 373 s. The batteries' 30 kg are an estimate: no document prints a mass. They are part of the stage's 160 kg empty.
      stageSpec('e2', { sepDelay: 4, ignitionDelay: 3, color: '#111',
        engineEvents: ([[0, 18700], [140, 18100], [185, 17300], [234, 16200], [290, 15800], [345, 15000]] as const).map(([t, thrustVac]) => ({ t, mixture: { thrustVac, thrustSL: 0.7 * thrustVac, ispVac: 343, ispSL: 260 } })),
        jettisons: [{ t: 234, mass: 30, part: 'batteries' }] }),
      stageSpec('curie', { restartable: true, sepDelay: 4, ignitionDelay: 3, color: '#222' }),
    ],
    sites: ['mahia', 'wallops'], maxQ: 50e3, maxAccel: 60,
    // Its flights never fly the first stage at the rated thrust. This is the programme of those that hold it longest (`BOOST_THROTTLE`), here for a flight whose
    // ascent is not designed. The kick is the one that takes it along their path then, 57 to 61 km at T+140 s with 50 to 300 kg (VALIDATION.md §3).
    boostThrottle: [[0, 0.902], [20, 0.895], [40, 0.877], [50, 0.867], [60, 0.857], [70, 0.858], [80, 0.859], [90, 0.849], [100, 0.838], [110, 0.824], [120, 0.796], [130, 0.747], [140, 0.692], [150, 0.61], [160, 0.61]],
    guidanceDefaults: { kickAngle: 12, kickDuration: 28, maxTurnRate: 0.6, pitchMax: 35 },
    notes: 'Small carbon-composite launcher with electric-pump Rutherford engines and a Curie kick stage.',
  },
  {
    id: 'starship', name: 'Starship (Super Heavy)', country: 'US', manufacturer: 'SpaceX',
    height: 123, payloadLEO: 100000, payloadGTO: 27000,
    fairing: null,
    stages: [
      stageSpec('superheavy', { color: '#a8a9ad', accentColor: '#3b3b3b', gridFins: true }),
      stageSpec('ship', { restartable: true, sepDelay: 0, ignitionDelay: 0, color: '#a8a9ad', accentColor: '#1c1c1c', flaps: true }),
    ],
    sites: ['starbase', 'cape'], maxQ: 35e3, maxAccel: 40,
    maxQThrottle: { qStart: 25e3, qEnd: 25e3, throttle: 0.8 },
    // Flown back to the tower's arms Super Heavy keeps 11 %: with 15.6 t to a
    // 500 km orbit it arrives with 33 t left (point mass; 30 t in six-DOF).
    recoverable: true, recoveryReserve: 0.07, returnReserve: 0.11, crewCapable: true,
    // Very high T/W and a hot-staged ship. At 6° Super Heavy ran dry on its way back to the tower as a rigid body.
    guidanceDefaults: { kickAngle: 4, maxTurnRate: 0.6, pitchMax: 35 },
    notes: 'Fully reusable two-stage methalox system; hot-staged ship, integrated payload bay (no fairing).',
  },
  // ------------------------------------------------------------ C01: history
  {
    // The rocket that launched Sputnik-1 on 4 October 1957 from Site 1: the
    // R-7 ICBM lightened for the job, four strap-ons and the core, nothing
    // above it. The core itself went into orbit, 7.5 t of it, with PS-1 on its
    // nose. 267 t at lift-off; boosters 43 t each, the core 97.5 t (90 t of it propellant: the load that puts it on the
    // 215 × 939 km orbit it reached, 270 t in all against the 267 t quoted).
    // http://www.astronautix.com/s/sputnik8k71ps.html
    id: 'sputnik8k71ps', name: 'Sputnik (R-7 8K71PS)', country: 'SU', manufacturer: 'OKB-1 (Korolev)',
    height: 29.2, payloadLEO: 500, payloadGTO: 0,
    // PS-1's conical nose shroud, dropped when the core reached orbit.
    fairing: fairingSpec('sputnik8k71ps', { sepAltitude: 120e3, color: '#d9d9d2' }),
    stages: [
      stageSpec('blokA-8k71ps', {
        color: '#c9c7bd', accentColor: '#5a6b4c', profile: 'r7Core',
        boosters: [boosterSpec('blokBVGD-8k71ps', 4, { sepDelay: 1, conicalTop: true, color: '#c9c7bd' })],
      }),
    ],
    sites: ['baikonur'], maxQ: 45e3, maxAccel: 70,
    // Pitches over early and slowly, as the other R-7s do as a rigid body: in both models the nose falls steadily to the
    // cut-off. With the 5° it flew in six-DOF before the plan (docs/PHYSICS.md §5.2) it rose 27° on the way.
    guidanceDefaults: { pitchOverAltitude: 50, kickAngle: 8, kickDuration: 12, maxTurnRate: 0.5, pitchMax: 35 },
    notes: 'Sputnik-1, 4 October 1957: the R-7 with no upper stage, its core flown into a 215 × 939 km orbit.',
  },
  {
    // Vostok-1, 12 April 1961, Site 1: the R-7 with Blok E on top, which put
    // Gagarin's 4.7 t Vostok 3KA straight into a 181 × 327 km orbit. 287 t at
    // lift-off. Blok E: 1.44 t dry, 7.78 t of propellant, RD-0109.
    // http://www.astronautix.com/v/vostok8k72k.html
    id: 'vostok8k72k', name: 'Vostok-K (8K72K)', country: 'SU', manufacturer: 'OKB-1 (Korolev)',
    height: 38.4, payloadLEO: 4730, payloadGTO: 0,
    // The shroud over the spacecraft's instrument section, dropped at T+156 s.
    fairing: fairingSpec('vostok8k72k', { sepAltitude: 100e3, sepTime: 156, color: '#d9d9d2' }),
    stages: [
      stageSpec('blokA-8k72k', {
        color: '#c9c7bd', accentColor: '#5a6b4c', profile: 'r7Core',
        boosters: [boosterSpec('blokBVGD-8k72k', 4, { sepDelay: 1, conicalTop: true, color: '#c9c7bd' })],
      }),
      stageSpec('blokE', { sepDelay: 0, ignitionDelay: 0, color: '#c9c7bd', profile: 'r7Upper' }),
    ],
    sites: ['baikonur'], maxQ: 45e3, maxAccel: 70,
    // As Sputnik's; the 4° it flew in six-DOF before the plan had the nose below the horizon at T+160 s, and up 28° after it.
    guidanceDefaults: { pitchOverAltitude: 50, kickAngle: 8, kickDuration: 12, maxTurnRate: 0.6, pitchMax: 35 },
    notes: 'Vostok-1, 12 April 1961: the R-7 with Blok E, inserting Vostok 3KA directly into a 181 × 327 km orbit.',
  },
  {
    // Saturn V SA-506, Apollo 11, 16 July 1969, LC-39A: 2 938 t at lift-off.
    // S-IC 135 t dry + 2 145 t; S-II 40 t dry (with its aft interstage) +
    // 443 t; S-IVB 15.3 t dry (with the instrument unit) + 109 t. The S-IVB
    // put the stack into a 186 km parking orbit and relit for the
    // translunar injection. 118 t to a 185 km orbit.
    // https://en.wikipedia.org/wiki/Saturn_V , AS-506 flight evaluation report
    id: 'saturnv', name: 'Saturn V', country: 'US', manufacturer: 'Boeing / North American / Douglas (NASA MSFC)',
    height: 110.6, payloadLEO: 118000, payloadGTO: 0,
    // No fairing: the lunar module rides inside the spacecraft-LM adapter,
    // part of the payload. The 4.2 t escape tower, dropped at T+197 s, is not
    // modelled (a fairing narrower than the S-II below it is not a shape this
    // model takes).
    fairing: null,
    stages: [
      stageSpec('sic', { fins: true, color: '#f4f4f4', accentColor: '#1a1a1a' }),
      stageSpec('sii', { sepDelay: 1, ignitionDelay: 2, color: '#f4f4f4', accentColor: '#1a1a1a' }),
      stageSpec('sivb', { restartable: true, sepDelay: 1, ignitionDelay: 3, color: '#f4f4f4', accentColor: '#1a1a1a' }),
    ],
    sites: ['ksc39a'], maxQ: 40e3, maxAccel: 45,
    crewCapable: true,
    guidanceDefaults: { kickAngle: 2, maxTurnRate: 0.4, pitchMax: 35 },
    notes: 'Apollo 11, 16 July 1969: S-IC, S-II and a restartable S-IVB, which relit in orbit for the translunar injection.',
  },
];

// ── Roadmap C01: the vehicles of historical flights ─────────────────────────
// Kept apart from the fleet (`VEHICLES`): each is flown to the one flight it is
// here for and held to it (tests/historical-vehicles.test.ts), not put through
// the fleet's generic orbit matrix, which asks of a 1957 rocket what it never
// flew. The setup panel lists them after the fleet. Sources and the values
// taken where they disagree: docs/PHYSICS.md §13.6.
//
// The R-7s reuse the fleet's R-7 stage ids (`blokBVGD`, `blokA`): the same
// hardware family, drawn, laid out and flown as a rigid body the same way —
// four main chambers and two verniers on each strap-on, four and four on the
// core. Their 1957 and 1961 engines are older: the RD-107 and RD-108 below.

const kN = 1000;

/** RD-107 8D74PS and RD-108 8D75PS as flown on Sputnik 1 (Zak, russianspaceweb.com/sputnik_lv.html). */
const RD107_1957: EngineSpec = { name: 'RD-107 (8D74PS)', count: 1, thrustSL: 793 * kN, thrustVac: 975 * kN, ispSL: 247.6, ispVac: 304.2, minThrottle: 0.7 };
// The vacuum figures are Zak's; the sea level ones scale them by the ratio en.wikipedia gives (241 / 308 s).
const RD108_1957: EngineSpec = { name: 'RD-108 (8D75PS)', count: 1, thrustSL: 715 * kN, thrustVac: 914 * kN, ispSL: 237.2, ispVac: 303.1, minThrottle: 0.7 };
/**
 * RD-107 8D74 and RD-108 8D75 as on Vostok-K, the maker's figures (Energomash,
 * on lpre.de, energomash/RD-107): 8D74 1,000 kN in vacuum, 814 kN at sea level,
 * 312.7 / 255.7 s; 8D75 941 / 745 kN, 314.8 / 247.8 s — the family
 * src/data/parts.ts gives `rd107-8d74k` and `rd108-8d75k`. astronautix's
 * 970 and 912 kN burnt the strap-ons out 5 s and the core 15 s late
 * (docs/PHYSICS.md §13.6).
 */
const RD107_1959: EngineSpec = { name: 'RD-107 (8D74)', count: 1, thrustSL: 814 * kN, thrustVac: 1000 * kN, ispSL: 255.7, ispVac: 312.7, minThrottle: 0.7 };
const RD108_1959: EngineSpec = { name: 'RD-108 (8D75)', count: 1, thrustSL: 745 * kN, thrustVac: 941 * kN, ispSL: 247.8, ispVac: 314.8, minThrottle: 0.7 };
/** RD-0109 of Blok E (en.wikipedia RD-0109, Blok E): 54.52 kN, 323.5 s, no verniers. */
/** Rocketdyne A-7 of the Mercury-Redstone as flown on MR-3 (NASA TM X-53107, Table 8-1; vacuum thrust from thisdayinaviation.com). */
const A7_REDSTONE: EngineSpec = { name: 'Rocketdyne A-7', count: 1, thrustSL: 350.8 * kN, thrustVac: 395.9 * kN, ispSL: 214.8, ispVac: 242.4 };
/**
 * Saturn V AS-506 (Apollo 11), from the flight evaluation report MPR-SAT-FE-69-9
 * (FER) and NASA SP-4029. F-1: the flow the engines really burned, 2,654.8 kg/s
 * an engine — hold-down release to the LOX running out, 2,074,429 kg (Table 5-2)
 * over 780.22 engine-seconds (Table 2-2), less the 3,134 kg of gaseous oxygen the
 * stage kept (Table 20-9); Fig. 5-3's flow trace reads the same — at the FER's
 * 264.5 s at sea level (Table 5-1) and 304 s above 40 km (Fig. 5-3). It was
 * 6,719 kN, Table 5-1's thrust reduced to standard inlet conditions at T+35-38 s,
 * which the higher pump inlet pressures of the flight beat by 2-4 % (34.35 MN for
 * the five at liftoff, 40.05 MN before CECO, Fig. 5-3).
 */
const F1_AS506: EngineSpec = { name: 'Rocketdyne F-1', count: 5, thrustSL: 6886.2 * kN, thrustVac: 7914.6 * kN, ispSL: 264.5, ispVac: 304 };
/**
 * The S-II's five J-2s at the high mixture ratio (5.5): 5,141.5 kN for the stage
 * and 423.2 s at ESC +61 s (FER §6.3). The J-2 never ran at sea level; its
 * sea-level pair is a placeholder (`vacuumOnly`).
 */
const J2_SII: EngineSpec = { name: 'Rocketdyne J-2', count: 5, thrustSL: 486 * kN, thrustVac: 1028.3 * kN, ispSL: 200, ispVac: 423.2, vacuumOnly: true };
/** The S-IVB's J-2, first burn: 901.2 kN, 428.7 s (FER). */
const J2_SIVB: EngineSpec = { name: 'Rocketdyne J-2', count: 1, thrustSL: 426 * kN, thrustVac: 901.2 * kN, ispSL: 200, ispVac: 428.7, vacuumOnly: true };
/**
 * The engines of the first Ariane 5, for flight 501 (docs/PHYSICS.md §13.15). P230, one motor: 237.65 t burned in 128.8 s,
 * 641.8 MN·s in vacuum (Brügge, b14643.eu), so 4,984 kN and 275.4 s, the mean and the Isp of ESA Bulletin 104, p. 63, Fig. 2
 * (https://esamultimedia.esa.int/multimedia/publications/ESA-Bulletin-104/). ESA gave the first launcher's motors 237 t before
 * the flight (N° 10-1995); Brügge has 237.65 t only from November 2000 and 235.45 before: §13.15 says what that would change.
 * The thrust history, in MN in vacuum, is read off a published graph (MECASPA, "poussée réelle dans le vide des boosters",
 * https://mecaspa.cannes-aero-patrimoine.net/PROJETS/LANCEUR/ARIANE5/ariane5.htm). As drawn it holds 645 MN·s, 0.5 % over the
 * published 641.8; flown on the published mean, its highest is 6,716 kN for the Bulletin's 6,709. The check on it is the load
 * factor of the User's Manual (§13.15). `thrustSL` is the mean less the sea-level air on flight 501's own exit, 2.99 m across
 * (the Bulletin: "extended from flight 502"); flight 501's speed is mostly a check on that.
 */
const P230: EngineSpec = { name: 'P230', count: 1, thrustSL: 4272.543 * kN, thrustVac: 4984 * kN, ispSL: 236.1, ispVac: 275.4, solid: true, peakFactor: 1.198,
  thrustCurve: [[0, 6.0], [5, 6.3], [10, 6.6], [15, 6.75], [18, 6.72], [22, 6.35], [25, 5.65], [30, 5.08], [35, 4.75], [41, 4.6], [45, 4.78], [50, 5.02],
    [58, 5.33], [63, 5.21], [70, 5.34], [80, 5.64], [90, 5.78], [104, 5.88], [107, 4.95], [111, 4.15], [114, 3.2], [117, 2.05], [120, 1.25], [124, 0.6], [128.8, 0]] };
/** The first Vulcain (Brügge): 885 kN and 3,326 N·s/kg at sea level; 668.2 MN·s in vacuum from 158.11 t in 594 s. */
const VULCAIN1: EngineSpec = { name: 'Vulcain', count: 1, thrustSL: 885 * kN, thrustVac: 1125 * kN, ispSL: 339.2, ispVac: 431 };
/** Aestus: 27.5 kN (ESA N° 35-1994), 324 s (astronautix). */
const AESTUS: EngineSpec = { name: 'Aestus', count: 1, thrustSL: 10 * kN, thrustVac: 27.5 * kN, ispSL: 120, ispVac: 324, vacuumOnly: true };
const RD0109: EngineSpec = { name: 'RD-0109', count: 1, thrustSL: 40 * kN, thrustVac: 54.52 * kN, ispSL: 240, ispVac: 323.5, vacuumOnly: true };

/**
 * AS-506's S-IC tilt programme, as flown: [s after liftoff, pitch above the
 * local horizon on the flight azimuth, deg] (`GuidanceParams.pitchProgram`).
 * The LVDC flew a time polynomial "which gives a near zero lift trajectory"
 * (MSFC, AS-506 Technical Information Summary), from T+13.2 s to the tilt arrest
 * at T+160.0 s, then held the attitude in inertial space to the iterative
 * guidance at T+204.1 s (FER Table 2-2), where the table ends and the closed
 * loop takes over. The commanded attitude is FER Fig. 11-1, digitised (±0.5°),
 * turned from the platform frame to the local horizon by the range angle
 * (Boeing D5-15560-6, the AS-506 postflight trajectory, Table B-III) and the
 * Earth's turn since the guidance reference release, 0.003495 °/s × (t + 17).
 * Published, not fitted; the yaw manoeuvre that took the stack off the tower
 * (T+1.7-9.7 s) is not flown.
 */
const SATURN_V_506_PROGRAMME: [number, number][] = [
  [0, 90], [13.2, 90], [20, 88.53], [30, 85.86], [40, 81.40], [50, 75.24], [60, 68.98], [70, 60.63], [80, 53.48], [90, 47.25],
  [100, 41.83], [110, 36.42], [120, 32.93], [130, 28.87], [135, 27.15], [140, 26.44], [150, 23.82], [160, 21.83], [180, 22.30], [204.1, 22.90],
];

export const HISTORICAL_VEHICLES: VehicleSpec[] = [
  {
    id: 'r7sputnik', name: 'R-7 Sputnik (8K71PS)', country: 'SU', manufacturer: 'OKB-1',
    // 29.167 m (Zak; ru.wikipedia); the core 28.0 m under a 1.17 m nose cone over PS-1.
    height: 29.2, payloadLEO: 1327, payloadGTO: 0,
    // A small cone over PS-1, released with it at T+314.5 s (en.wikipedia,
    // Sputnik 1). Its base and mass are not published: sized to the core's
    // top and estimated.
    fairing: { mass: 40, diameter: 1.0, length: 1.17, sepAltitude: 150e3, sepTime: 314.5, color: '#d9d9d6' },
    stages: [
      // Zak: stage I 168.0 t with 153.2 t of propellant (38.3 t a block), the
      // core 99.1 t with 91.8 t — which burn out at 117 s and 298 s on these
      // engines, against 116.38 s and 295.4 s flown.
      { id: 'blokA', name: 'Blok A (core)', dryMass: 7300, propellantMass: 91800, engine: RD108_1957,
        diameter: 2.95, length: 28.0, color: '#d3d3cf', accentColor: '#6a6d70', profile: 'r7Core',
        boosters: [{ id: 'blokBVGD', name: 'Blok B/V/G/D boosters', count: 4, dryMass: 3700, propellantMass: 38300,
          engine: RD107_1957, diameter: 2.68, length: 19.2, sepDelay: 1, conicalTop: true, color: '#d3d3cf' }] },
    ],
    sites: ['baikonur'], maxQ: 45e3, maxAccel: 60,
    // With no upper stage the core's cut-off orbit is final: at 7° the core gets there with 280 m/s left in the point mass
    // and 240 in six-DOF, its nose falling steadily (docs/PHYSICS.md §5.2); at 4° it ran dry on the way, nose down to -10°.
    guidanceDefaults: { pitchOverAltitude: 50, kickAngle: 7, kickDuration: 12, maxTurnRate: 0.5, pitchMax: 35 },
    notes: 'The R-7 that launched Sputnik 1: four strap-ons and the core, no upper stage — the core itself reached orbit.',
  },
  {
    id: 'vostokk', name: 'Vostok-K (8K72K)', country: 'SU', manufacturer: 'OKB-1',
    // 38.36 m (ru.wikipedia; Zak), 287 t at liftoff.
    height: 38.4, payloadLEO: 4725, payloadGTO: 0,
    // The shroud over Vostok 3KA, 0.8 t and 2.7 m across (Zak), off at
    // T+156 s (ESA, *The flight of Vostok 1*). Its length is the head of the
    // 38.36 m stack less Blok A and Blok E: estimated.
    fairing: { mass: 800, diameter: 2.7, length: 6.8, sepAltitude: 70e3, sepTime: 156, color: '#d9d9d6' },
    stages: [
      // astronautix: strap-ons 43.3 t (3.71 t dry), the core 100.4 t (6.8 t dry).
      // Neither burnt to the last kilogram: the strap-ons were shut down at the
      // end of their burn and the core by command, with propellant still aboard
      // (Baturin, Novaya Gazeta 2021; the December 1960 flight's telemetry, Zak).
      // What was left is carried as dry mass, as the Saturn V's S-IC is below:
      // 330 kg a strap-on and 500 kg in the core (estimates — no figure is
      // published; sized so that on the engines above the strap-ons burn out at
      // the flown T+119 s and the core near the T+300 s quoted for Vostok 1).
      // Liftoff mass unchanged.
      { id: 'blokA', name: 'Blok A (core)', dryMass: 7300, propellantMass: 93100, engine: RD108_1959,
        diameter: 2.95, length: 28.75, color: '#d3d3cf', accentColor: '#6a6d70', profile: 'r7Core',
        boosters: [{ id: 'blokBVGD', name: 'Blok B/V/G/D boosters', count: 4, dryMass: 4040, propellantMass: 39260,
          engine: RD107_1959, diameter: 2.68, length: 19.8, sepDelay: 1, conicalTop: true, color: '#d3d3cf' }] },
      // Blok E: 7,775 kg (astronautix), 1,340 kg of it dry (Zak, vostok_lv),
      // 2.84 × 2.56 m; lit through the truss before Blok A is let go. 6,435 kg
      // burns 374 s on the RD-0109, the only set of these figures that can run
      // from the core's cut-off at about T+300 s to Blok E's at T+676 s (ESA);
      // astronautix's 1,440 kg dry leaves 369 s.
      { id: 'blokE1961', name: 'Blok E (RD-0109)', dryMass: 1340, propellantMass: 6435, engine: RD0109,
        diameter: 2.56, length: 2.84, sepDelay: 0, ignitionDelay: 0, color: '#d3d3cf' },
    ],
    sites: ['baikonur'], maxQ: 45e3, maxAccel: 60,
    crewCapable: true,
    // No flown pitch kick is published: as for Sputnik it is the model's free
    // parameter. 2.6° in point-mass and 4.2° as a rigid body (on the R-7's
    // trim allowance, src/physics/rigid/runtime.ts) bring Blok E's cut-off to
    // T+670 s, against the flown 676, with 130 kg of its
    // propellant left, the plane held (`targetPlane`, below); the orbit is the
    // guidance's aim either way (docs/PHYSICS.md §13.6).
    guidanceDefaults: { pitchOverAltitude: 50, kickAngle: 2.6, kickDuration: 12, maxTurnRate: 0.5, pitchMax: 35 },
    guidanceDefaultsSixDof: { kickAngle: 4.2 },
    // The R-7's guidance held the plane it was launched in: its autonomous
    // system kept "Normal and Lateral Stabilization" (NS and BS) and its radio
    // system, from the ground, corrected "deviations from the desired
    // trajectory" (Siddiqi, *Challenge to Apollo*, NASA SP-2000-4408, pp. 130
    // and 137) — the centre of mass brought back onto the firing plane set at
    // the pad, not a new plane chosen through wherever the rocket had got to.
    // So the closed loop flies into the mission's plane when it fixes one:
    // Vostok-1's, through Gagarin's Start at liftoff (src/ui/watch-missions.ts;
    // docs/PHYSICS.md §13.6).
    targetPlane: true,
    notes: 'The R-7 that flew Gagarin: the Sputnik core and strap-ons with Blok E, a small third stage hot-staged through a truss.',
  },
  {
    id: 'mercuryredstone', name: 'Mercury-Redstone (MRLV)', country: 'US', manufacturer: 'Chrysler / ABMA',
    // 83.38 ft (25.41 m) with the capsule and its tower; the booster 59.0 ft,
    // 70 in across (NASA TM X-53107, *The Mercury-Redstone Project*, 1964).
    height: 25.4, payloadLEO: 0, payloadGTO: 0,
    // no fairing: the capsule and its escape tower are the nose
    fairing: null,
    stages: [
      // MR-3's booster: 29,982 kg at liftoff with Freedom 7 (1,832.6 kg), 3,717 kg
      // dry (TM X-53107, Table 8-1 and §4.2.1), so 24,432 kg of alcohol, LOX,
      // peroxide and residuals. The A-7 as flown on MR-3: 78,860 lbf, 214.8 s at
      // sea level (Table 8-1); 89,000 lbf in vacuum (thisdayinaviation), 242.4 s
      // from the same flow. Graphite jet vanes and air rudders on its four fins.
      { id: 'redstone', name: 'Redstone (A-7)', dryMass: 3717, propellantMass: 24432, engine: A7_REDSTONE,
        diameter: 1.778, length: 17.98, fins: true, color: '#f0f0ee', accentColor: '#1d1d1f' },
    ],
    sites: ['cape'], maxQ: 45e3, maxAccel: 80,
    crewCapable: true,
    guidanceDefaults: { kickAngle: 3, maxTurnRate: 0.34, pitchMax: 50 },
    guidanceDefaultsSixDof: { pitchOverAltitude: 50, kickAngle: 3, kickDuration: 12, maxTurnRate: 0.34 },
    notes: 'The Redstone missile lengthened for the Mercury capsule: one alcohol/LOX engine, jet vanes and fins, 141 s of burn — enough to throw a capsule 187 km up and 487 km down range.',
  },
  {
    id: 'saturnv506', name: 'Saturn V (AS-506)', country: 'US', manufacturer: 'Boeing / North American / Douglas / IBM',
    // 110.6 m with the Apollo spacecraft and its escape tower (SP-4029).
    height: 110.6, payloadLEO: 140000, payloadGTO: 0,
    // no fairing: the Apollo spacecraft, its adapter and the escape tower are the nose
    fairing: null,
    stages: [
      // S-IC (FER Table 20-9, SP-4029 Table 23): at separation 164,381 kg — 130,423
      // dry, 2,468 of other fluids, the 28,356 kg of propellant left and about
      // 3,134 kg of gaseous oxygen — with the interstage's small ring (614 kg), all
      // carried here as dry mass. The propellant is what the five F-1s expel from
      // the hold-down release to the LOX running out (2,071,295 kg, Table 5-2), the
      // outboard tail-off's 3,634 kg (Table 20-9) and the 27.9 t the model burns on
      // the pad from its ignition 2.5 s before liftoff (measured; the real build-up
      // took 39.3 t before the release); the centre engine is shut down at
      // T+135.20 s to hold the acceleration under 4 g. The LOX runs out at
      // T+161.40 s (flown 161.63) by construction, the flow and the load being
      // the same consumption; the state there is the check (65.8 km and
      // 2,770 m/s against 66.1 km and 2,764 m/s). The 27.9 t pad term follows the
      // fleet's start at T−2.5 s (simulation.ts), and moves if that does. It was
      // 152,250 kg dry and 2,053,900 kg held to the clock.
      { id: 'sic506', name: 'S-IC', dryMass: 164995, propellantMass: 2102829, engine: F1_AS506,
        diameter: 10.06, length: 42.06, fins: true, color: '#f2f2ef', accentColor: '#121214', nozzleLength: 5.8,
        engineEvents: [{ t: 137.7, shutdown: [4] }] },
      // S-II: 36,158 kg dry, 443,236 kg of LOX and LH2, 572 kg other; the S-II/S-IVB
      // interstage (3,663 kg) goes with it, and the S-IC/S-II aft interstage ring
      // (3,982 kg, with its 609 kg of spent ullage-motor propellant) until it is
      // dropped 30 s into the burn (T+192.3 s, "second-plane separation"). The load
      // is the FER's best estimate at the start command, 442,393 kg, less the
      // 3,388 kg left at the cut-off signal (Table 6-2), which is carried as dry
      // mass: 439,005 / 49,179 kg (it was 442,530 / 45,654, the gross the same).
      // Engine start command 0.74 s after the separation (T+163.04 s), mainstage at
      // T+166.2 s: the build-up's 593 kg (Table 20-9) at full flow puts the start at
      // T+165.72 s, 3.42 s after the separation. The centre engine off at T+460.62 s
      // against pogo; the mixture ratio shifted to 4.3 at about T+498 s: 3,082.8 kN
      // on four engines (FER §6.3), at 427 s (Fig. 6-3's stage Isp after the shift).
      // The events are timed from the start here, on the flown clock.
      { id: 'sii506', name: 'S-II', dryMass: 49179, propellantMass: 439005, engine: J2_SII,
        diameter: 10.06, length: 24.84, color: '#f2f2ef', accentColor: '#121214', nozzleLength: 3.4, sepDelay: 0.67, ignitionDelay: 3.42,
        engineEvents: [{ t: 294.90, shutdown: [4] }, { t: 332.32, mixture: { thrustVac: 770.7 * kN, thrustSL: 364 * kN, ispVac: 427, ispSL: 200 } }],
        // the aft interstage ring, then the escape tower (T+197.9 s)
        jettisons: [{ t: 26.58, mass: 4591, part: 'interstage' }, { t: 32.18, mass: 4042, part: 'tower' }] },
      // S-IVB with the instrument unit: 11,273 kg dry, 751 kg other, IU 1,939 kg;
      // 107,095 kg of LOX and LH2, of which the two burns use 105.3 t (FER). Start
      // command 3.2 s after the separation (T+552.2 s). Restarts for the
      // translunar injection.
      { id: 'sivb506', name: 'S-IVB', dryMass: 15758, propellantMass: 105300, engine: J2_SIVB, restartable: true,
        diameter: 6.604, length: 18.77, color: '#f2f2ef', accentColor: '#121214', nozzleLength: 3.4, sepDelay: 0.78, ignitionDelay: 3.2 },
    ],
    sites: ['ksc39a'], maxQ: 45e3, maxAccel: 40,
    crewCapable: true,
    // The published tilt programme (SATURN_V_506_PROGRAMME) in both flight models,
    // the closed loop from T+204.1 s. The kick is what an operator who edits the
    // pitch-over flies, with the same hand-over: 3° at 0.5 °/s was set so that
    // the S-IC handed over at the flown state, before the programme.
    guidanceDefaults: { kickAngle: 3, maxTurnRate: 0.5, pitchMax: 40, closedLoopStart: 204.1, pitchProgram: SATURN_V_506_PROGRAMME },
    targetPlane: true,
    guidanceDefaultsSixDof: { pitchOverAltitude: 50, kickAngle: 3, kickDuration: 12, maxTurnRate: 0.5 },
    notes: 'The Moon rocket: five F-1s, five J-2s and one restartable J-2 on three stages, 2,938 t at ignition. Apollo 11\'s flew on 16 July 1969.',
  },
  {
    id: 'ariane5g', name: 'Ariane 5G', country: 'EU', manufacturer: 'Aerospatiale / ESA / CNES',
    // ESA: 46 to 52 m by what is on top, 746 t for a double launch, 6 t to a transfer orbit (580 km perigee, 7°), 9.5 t to a
    // sun-synchronous one (https://www.esa.int/Our_Activities/Launchers/Launch_vehicles/Ariane_5_Generic); 16 t to 407 km at
    // 51.6° (astronautix). Masses by stage: https://b14643.eu/Spacerockets_1/West_Europe/Ariane-5/Design/Ariane-5G.htm , which
    // add up to ESA's 746 t. Lengths: the boosters' 30 m is ESA's (N° 10-1995); the core's 29.2 m is an estimate of its body
    // without the engine, which makes it 30.5 (ESA) to 32.
    height: 51.6, payloadLEO: 16000, payloadGTO: 6000, payloadSSO: 9500,
    // The short fairing, 2,025 kg and 13.73 m, on the Speltra, 704 kg and 4.16 m (fr.wikipedia), in which Cluster's lower two
    // satellites stood; the real Speltra stays until the upper two have gone. Off at H0 + 3 min 13 s (Ariane 503, below).
    fairing: { mass: 2730, diameter: 5.4, length: 17.9, sepAltitude: 100e3, sepTime: 185.5, color: '#f4f4f4' },
    stages: [
      // EPC: 170.30 t with 158.11 t of LOX and LH2 (132.27 + 25.84). Vulcain is lit at H0 and proved on the pad; the boosters
      // light, and it lifts off, at H0 + 7.5 s (ESA, 6 June 1996). Of the 7.5 s the model flies 2.5; `padBurnS` is the rest,
      // less a half second for the start.
      { id: 'epc', name: 'EPC (Vulcain)', dryMass: 12190, propellantMass: 158110, engine: VULCAIN1,
        diameter: 5.4, length: 29.2, color: '#f4f4f4', accentColor: '#1d4f91',
        // EAP: 277.5 t with 237.65 t of propellant. Ariane 503 let them go 2 min 23 s after H0, 62 km up (ESA N° 40-1998): the
        // 8.5 s they stay on after they burn out is set on that second.
        boosters: [{ id: 'eap', name: 'EAP (P230)', count: 2, dryMass: 39850, propellantMass: 237650, engine: P230,
          diameter: 3.05, length: 30, sepDelay: 8.5, color: '#f4f4f4' }] },
      // EPS and the equipment bay round it: 12.39 t with 9.71 t of MMH and N2O4. Its two delays are Ariane 64's: estimates.
      // `restartable` is an approximation: the first EPS burned once, for some 18 minutes on Ariane 503 (ESA), and only the later
      // one was relit (astronautix); a burn sequencer that breaks a burn so long into passes of the perigee needs the relight.
      { id: 'eps', name: 'EPS (Aestus)', dryMass: 2680, propellantMass: 9710, engine: AESTUS, restartable: true,
        diameter: 5.4, length: 1.76, sepDelay: 6, ignitionDelay: 8, color: '#f4f4f4' },
    ],
    // both limits are Ariane 64's
    sites: ['kourou'], maxQ: 55e3, maxAccel: 45,
    padBurnS: 4.5,
    // the pitch-over that lets the boosters go near Ariane 503's 62 km; the rest are Ariane 64's
    guidanceDefaults: { kickAngle: 21.5, kickDuration: 18, maxTurnRate: 0.8, pitchMax: 35 },
    notes: 'The first Ariane 5: a hydrogen core between two 278 t solid boosters, and a small storable upper stage. Its first flight, 501 on 4 June 1996, broke up 39 s after its main engine was lit.',
  },
];

/** The fleet and the historical vehicles together: everything a mission can name. */
export const ALL_VEHICLES: readonly VehicleSpec[] = [...VEHICLES, ...HISTORICAL_VEHICLES];

export const vehicleById = (id: string): VehicleSpec => {
  const v = ALL_VEHICLES.find((x) => x.id === id);
  if (!v) throw new Error(`Unknown vehicle ${id}`);
  return v;
};

/** A vehicle of the catalogue above, the fleet or the historical ones (as against a custom one, roadmap S02). */
export const isCatalogueVehicle = (id: string): boolean => ALL_VEHICLES.some((x) => x.id === id);

/**
 * The vehicle a mission flies (roadmap S02): its inline spec when it carries a
 * custom vehicle, else the catalogue's. The one way to resolve a mission's
 * vehicle — the simulation, the flight worker, the auto-tuner and the Monte
 * Carlo workers (which get the spec inside the config they are sent), the
 * setup panel and WebMCP all come through here.
 */
export function missionVehicle(cfg: { vehicleId: string; vehicleSpec?: VehicleSpec }): VehicleSpec {
  if (!cfg.vehicleSpec) return vehicleById(cfg.vehicleId);
  if (cfg.vehicleSpec.id !== cfg.vehicleId) throw new Error(`The mission's vehicle ${cfg.vehicleId} is not its custom vehicle ${cfg.vehicleSpec.id}`);
  return cfg.vehicleSpec;
}

/**
 * The id a vehicle's id-keyed data are looked up by (roadmap S02): its own,
 * or, for a custom vehicle made from a catalogue one, that vehicle's
 * (`VehicleSpec.derivedFrom`). A custom vehicle with no origin keys nothing
 * and gets the generic behaviour.
 */
export const vehicleDataId = (spec: VehicleSpec): string => spec.derivedFrom ?? spec.id;

/**
 * The vehicle as a mission flies it with its payload: the vehicle's own, except
 * that a payload flown in the open (Crew Dragon) takes the fairing's place, so
 * the fairing is left off and the payload's own shape is the nose (roadmap C01).
 */
export function openTopVehicle(v: VehicleSpec, sat: Pick<SatelliteSpec, 'exposed' | 'crewed' | 'cargoShip'> & Partial<Pick<SatelliteSpec, 'kind'>>,
  mission?: Pick<MissionConfig, 'siteId' | 'orbit'>): VehicleSpec {
  v = payloadVehicle(v, sat);
  if (mission) v = missionLoads(v, mission);
  if (!sat.exposed) return ownFairingRule(v, sat.kind);
  // one object per combination, so caches keyed by the spec (`stackLayout`) keep hitting
  const { diameter, length, noseLength } = sat.exposed;
  const key = `${diameter}|${length}|${noseLength}`;
  let byShape = OPEN_TOP.get(v);
  if (!byShape) OPEN_TOP.set(v, byShape = new Map());
  let open = byShape.get(key);
  if (!open) byShape.set(key, open = { ...v, fairing: null, exposedPayload: { diameter, length, noseLength } });
  return open;
}
const OPEN_TOP = new WeakMap<VehicleSpec, Map<string, VehicleSpec>>();

/**
 * How far under its site's lowest inclination an orbit may lie for the low-orbit load, degrees: the station is 0.06 under Vostochny's, and with
 * a full Fregat the crew ship did not reach it. Half a degree costs little: over it the full one carries more to the highest of these orbits.
 */
const LOW_LOAD_PLANE_TURN = 0.5;

/**
 * `v` as it is prepared for one mission: its fairing's time from that site (`FairingSpec.sepTimeBySite`) and its upper stage's
 * load for a low orbit (`VehicleSpec.lowOrbitLoad`). `v` itself when neither applies; one object per combination.
 */
export function missionLoads(v: VehicleSpec, { siteId, orbit }: Pick<MissionConfig, 'siteId' | 'orbit'>): VehicleSpec {
  const sepTime = v.fairing?.sepTimeBySite?.[siteId], low = v.lowOrbitLoad;
  // well below the site's lowest inclination the upper stage has the plane to turn as well: it goes full
  const direct = typeof orbit.inclination !== 'number' || orbit.inclination >= siteById(siteId).minInclination - LOW_LOAD_PLANE_TURN;
  const load = low && direct && orbit.apogee <= low.apogee ? low : undefined;
  if (sepTime === undefined && !load) return v;
  const key = `${sepTime}|${load?.propellant}`;
  let byMission = LOADED.get(v);
  if (!byMission) LOADED.set(v, byMission = new Map());
  let out = byMission.get(key);
  if (!out) byMission.set(key, out = {
    ...v,
    ...(sepTime !== undefined ? { fairing: { ...v.fairing!, sepTime } } : {}),
    ...(load ? { stages: v.stages.map((s) => (s.id === load.stage ? { ...s, propellantMass: Math.min(s.propellantMass, load.propellant) } : s)) } : {}),
  });
  return out;
}
const LOADED = new WeakMap<VehicleSpec, Map<string, VehicleSpec>>();

/**
 * The payloads whose owner has the fairing off sooner than the usual heating limit, which other payloads wait for. SpaceX prints it 19 to 23 s after the second
 * stage lights on its Starlink flights (press kits of groups 6-95, 10-41, 15-13 and 17-31: T+174 to 179 s), and at T+204 to 220 s on customers' flights to
 * transfer orbits (SES-22, GPS III SV04 and SV05, Telstar 18V and 19V), where the limit has it.
 */
const FAIRING_FOR_PAYLOAD: Readonly<Record<string, Partial<Record<SatelliteKind, { stage: string; delay: number }>>>> = {
  falcon9: { starlink: { stage: 's2', delay: 21 } },
};
/** `v` with the fairing rule its payload flies by, if it has one. */
function ownFairingRule(v: VehicleSpec, kind: SatelliteKind | undefined): VehicleSpec {
  const rule = kind && FAIRING_FOR_PAYLOAD[vehicleDataId(v)]?.[kind];
  if (!rule || !v.fairing || v.fairing.sepTime !== undefined || v.fairing.sepAfterIgnition) return v;
  let ruled = OWN_FAIRING.get(v);
  if (!ruled) OWN_FAIRING.set(v, ruled = { ...v, fairing: { ...v.fairing, sepAfterIgnition: { ...rule } } });
  return ruled;
}
const OWN_FAIRING = new WeakMap<VehicleSpec, VehicleSpec>();

/**
 * `v` as a designed ascent flies it (`AscentDesign`): its last stage lit `coastS` after the separation, in place of the stage's own delay, and
 * `coreLeft` of its first stage's propellant carried to the cut-off unburnt, or `recoveryLeft` of it kept for the way back; `v` itself without any.
 */
export function designedVehicle(v: VehicleSpec, design: AscentDesign | undefined): VehicleSpec {
  const { coastS, coreLeft, recoveryLeft } = design ?? {};
  if (coastS === undefined && coreLeft === undefined && recoveryLeft === undefined) return v;
  return { ...v, ...(recoveryLeft !== undefined ? { recoveryReserve: recoveryLeft, returnReserve: recoveryLeft } : {}), stages: v.stages.map((s, i) => {
    const left = i === 0 && coreLeft ? coreLeft * s.propellantMass : 0;
    return { ...s, ...(left ? { propellantMass: s.propellantMass - left, dryMass: s.dryMass + left } : {}), ...(coastS !== undefined && i === v.stages.length - 1 ? { ignitionDelay: coastS } : {}) };
  }) };
}

/**
 * The vehicle as it flies `sat`: its `crewedProfile` for a crewed spacecraft
 * (the crewed payload section, cyclogram and programme), its
 * `cargoShipProfile` for a cargo ship to the station, in place of its own; the
 * vehicle as it is for any other payload, or when it has no such profile. One
 * object per vehicle and profile, so caches keyed by the spec keep hitting.
 */
export function payloadVehicle(v: VehicleSpec, sat: Pick<SatelliteSpec, 'crewed' | 'cargoShip'>): VehicleSpec {
  const which = sat.crewed ? 'crewed' : sat.cargoShip ? 'cargoShip' : null;
  const p = which === 'crewed' ? v.crewedProfile : which === 'cargoShip' ? v.cargoShipProfile : undefined;
  if (!p || !which) return v;
  let byProfile = PROFILED.get(v);
  if (!byProfile) PROFILED.set(v, byProfile = new Map());
  let out = byProfile.get(which);
  if (!out) {
    const { crewedProfile: _c, cargoShipProfile: _s, ...rest } = v;
    out = {
      ...rest,
      ...(p.fairing ? { fairing: p.fairing } : {}),
      ...(p.guidanceDefaults ? { guidanceDefaults: { ...v.guidanceDefaults, ...p.guidanceDefaults } } : {}),
      stages: v.stages.map((st, i) => (p.stages?.[i] ? { ...st, ...p.stages[i] } : st)),
    };
    byProfile.set(which, out);
  }
  return out;
}
const PROFILED = new WeakMap<VehicleSpec, Map<string, VehicleSpec>>();

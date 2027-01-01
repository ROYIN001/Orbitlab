/**
 * Six-DOF fingerprints of every catalogue vehicle, the guard for the six-DOF
 * fixes custom vehicles need before roadmap D03 can offer six-DOF as
 * experimental (docs/ROADMAP-PART2-3.md, D03): multi-engine thrust for stages
 * with no layout of their own, the aero-table cache, solid grain and RCS for a
 * new stage id. Those fixes must reach only branches no catalogue stage
 * reaches, so each of the 21 vehicles there were then must fly exactly as it did before them.
 *
 * Each vehicle's `leo` row at 50 % of its rated payload (tests/fleet-harness.ts,
 * `allCases`), flown as a rigid body in the crosswind of the flex goldens for
 * its first 160 s: lift-off, max-Q, and on most vehicles staging or strap-on
 * separation. The hash is `missionFingerprint`'s (tests/flex-golden-harness.ts):
 * every second of state and rigid-body telemetry, the recorded telemetry and
 * the event log, bit for bit.
 *
 * Recorded before any of those fixes, at the commit that added this file, and
 * never re-recorded by them. A vehicle whose data change on purpose later is
 * re-recorded with its reason stated here, as `GOLDEN` is:
 * - falconheavy, after main's F11 (2026-09-28) gave its side boosters and core
 *   Falcon 9 Block 5's published first-stage masses and a max-Q bucket; it was
 *   'dd5364877d7d1b7f'. The spec equals main's literal value for value
 *   (tests/d01-vehicles-identity.test.ts) and the other 20 are unchanged.
 * - protonm and angaraa5, after F14 (2026-09-28): Proton-M's published stage
 *   propellant loads, and Angara-A5's six-DOF kick of 8°; they were
 *   '2844117a23563142' and '1e14a01434e78edb'. Both were flown from the
 *   literal fleet of the branch that made the change (c2aabb4 with the kick)
 *   and from the catalogue, and agree; the other 19 are unchanged.
 * - soyuz21a, after audit PHY-01 (2026-10-01, docs/VALIDATION.md §3): its
 *   six-DOF programme takes a 6° kick and closes the loop at T+140 s, holding
 *   the launch azimuth until then; it was '6cffff9a7d35bbd0'. Only soyuz21a's
 *   `guidanceDefaultsSixDof` changed, and the azimuth hold reaches no other
 *   catalogue vehicle (the other 20 are unchanged).
 * - soyuz21a and soyuz21b, for Soyuz-2 on its real flight (2026-10-01,
 *   docs/VALIDATION.md §3): published engines and loads, the commanded
 *   sequence and the stored pitch programme; they were '2c9438cf9d3df949' and
 *   'bc74fbe1899c4e51'. The other 19 are unchanged.
 * - soyuz21a and soyuz21b again, for Soyuz-2's second pass (2026-10-01,
 *   docs/VALIDATION.md §3): Soyuz-2.1a's cargo payload section (the 3.0 m
 *   11S517A2) and refitted programme, Soyuz-2.1b's fairing at Arianespace's
 *   T+208.4 s instead of 157 s, inside the 160 s; they were 'c59c89cad663d74b'
 *   and '644b71375fa52e3d'. The other 19, F14's two included, are unchanged.
 *
 * W-L (S20, PR #304) re-records the 21 rows on 8669c5c after Launch
 * moved to the shared physics base. The case keys, payloads, crosswind,
 * seed, duration and fingerprint algorithm are unchanged.
 *
 * The relief ceiling (2026-12-16, PR #326; docs/development/reports/kick-
 * recovery-cause.md §6.7, the table the owner signed) re-records 16 rows on
 * 9e5c04f: below Mach 0.3 the load relief's limit is the trim torque's
 * alone, and these flights, which met the aerodynamic table's 15° ceiling
 * for up to a second just above 500 Pa in the crosswind (3 to 4 s on Saturn
 * V), no longer turn their nose into the wind there. They were soyuz21a
 * 'd82c61926d57bd3e', protonm '2bbf5f398281ecec', falcon9
 * '9004c0003db903f6', falconheavy 'd9624564fcc7aa42', atlasv551
 * '07721e4799f901a0', vulcan '516ca4265ae0f672', ariane64
 * '06ea56554d98dae9', vegac '1a4a4a6c5442a319', h2a202 'ecd12f542b739e70',
 * h3 '1d2baf0b61ad16f3', pslvxl '6310b10f6e33291e', electron
 * '4a6a5a7654a6511d', starship '9d4ccfd91f957bb9', sputnik8k71ps
 * '3635ec3a5f721d5f', vostok8k72k 'bdbe7070fb81055c', saturnv
 * '33fe244660b3e5d9'. The other five (soyuz21b, angaraa5, longmarch2d,
 * longmarch3be, longmarch5) never reached the ceiling and are unchanged.
 *
 * S20-LV, LV-2 (2026-12-23, the owner's approval in docs/DECISIONS.md)
 * re-records the nine vehicles whose engines, masses, solids or fairing times
 * now carry a source: soyuz21b 'fce6db859f67d0f4', falcon9 'ebc5e557468c1fc9',
 * falconheavy '400f0849034e0d32', ariane64 '58d2f76de9c32909', vegac
 * '79874cff8f75faef', h2a202 'afd6df56a14317b5', h3 '1f9e4fc962e450ec',
 * pslvxl '9d76ae10c4411db3', electron '7ed05446755a150b' before. The other
 * twelve are unchanged.
 *
 * The ascent plan (2026-12-24, PR #367; docs/PHYSICS.md §5.1) re-records all
 * 21: the closed loop plans the burn of every stage left, its command swings
 * at 1°/s at most, and most vehicles have a new pitch-over. They were soyuz21a
 * '2a0db5905416474f', soyuz21b '95bf4ddf4ea9814c', protonm '9f3ac746ab622482',
 * angaraa5 'e8f4b7f71d744e3d', falcon9 '56dbd71e153b1018', falconheavy
 * 'e0c0545519c37734', atlasv551 'c53fdcaa270117d8', vulcan '4e9b47dd13f78d6c',
 * ariane64 '8857f7ffdc27f59e', vegac '269d299bf90abb60', longmarch2d
 * '2f580ff191d98778', longmarch3be '443fe1785274d677', h2a202
 * 'd0e2ada37b7cbd81', longmarch5 'e86ff3876fcaa0ad', h3 'd49f11064770b054',
 * pslvxl '0c1a9014a118978d', electron 'f95cf4fee780c7f5', starship
 * '546836a7b9fc6814', sputnik8k71ps 'aadc7b02052f0f83', vostok8k72k
 * '6ddbe09c129fe381', saturnv 'b8bc7a60cf795d8f'.
 *
 * What was left of the swings (2026-12-25, docs/VALIDATION.md §10): Vega-C's coasts
 * and masses, Soyuz-2's core on the plan, a plan that counts a solid stage's
 * tail-off, and a load relief that no longer acts without thrust. Five moved,
 * protonm 'ad0817dff6c91624', vegac '1f8407f7fb184f01', soyuz21a '9fb1f005bae97dee',
 * soyuz21b 'b80221b53b087f32' and pslvxl 'cb735c49a6446ac3' before; the other 16
 * did not.
 *
 * Angara-A5 on its published figures (2026-12-24 and 25, the owner's answers in
 * docs/DECISIONS.md; docs/VALIDATION.md F17 and §10) re-records its row, which was
 * 'b6c6bd53f11709ac', with the turn its payload asks for (`turnRateByPayload`).
 * It touches no other vehicle.
 *
 * The Δv left counts a core throttled back beside its strap-ons (2026-12-28,
 * docs/VALIDATION.md F20 and §10). The hashed telemetry holds that figure, so
 * angaraa5 ('2f3e9c3f10c3e3e0' before) and falconheavy ('dfbbbf4be16fecc6')
 * moved; without the figure both hash the same as before. Angara-A5 without
 * its upper stage (angaraa5leo) joined them; the other 19 are unchanged.
 *
 * Proton-M on its published thrusts, with what its stages never burn, a Briz-M
 * that drops its empty tank and a pitch-over of 14° (2026-12-29,
 * docs/VALIDATION.md F21), and Soyuz-2.1b's third stage and Fregat as they fly
 * (F22): protonm '9de5babcbf5ca27b' and soyuz21b 'c6f416bc17d7a211' before.
 * Neither touches another vehicle.
 * The propellant the FAA prints for Falcon 9 and Falcon Heavy (2026-12-30, S20-LV §20;
 * docs/VALIDATION.md §10), and Falcon 9's kick of 3.2°, move falcon9 ('b5ce9a4276171ae3' before) and
 * falconheavy ('67de88a8fa673962'); the others are unchanged.
 * Falcon Heavy's core at 50 % and 16° of pitch (2026-12-31, docs/VALIDATION.md §10) move
 * falconheavy ('6a98d71db151ef21') alone.
 *
 * Electron on what its webcasts show (2026-12-30, docs/VALIDATION.md §§3 and 10): the masses of its three stages, its first stage's specific impulse,
 * the throttles of both stages and the pitch-over of its own guidance. It was 'f4787b6bb5730d10'; flown alone, not with the suite.
 *
 * Heavy suite only (`npm run test:heavy`): 22 six-DOF flights of 160 s.
 */
import { describe, expect, it } from 'vitest';
import { VEHICLES, vehicleById } from '../../src/data/vehicles';
import { orbitById } from '../../src/data/orbits';
import { siteById } from '../../src/data/sites';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../../src/physics/defaults';
import { launchWindows } from '../../src/physics/mission';
import type { DynamicsConfig, MissionConfig } from '../../src/types';
import { allCases, caseKey, LAUNCH_TIME, type FleetCase } from '../fleet-harness';
import { missionFingerprint } from '../flex-golden-harness';

const DYNAMICS: DynamicsConfig = { model: 'sixDof', wind: 'crosswind', seed: 20260919 };
const ROWS = allCases().filter((c) => c.orbit === 'leo' && c.percent === 50);

/** The fleet row's mission, as `flyCase` builds it, flown in six-DOF. */
function sixDofMission(c: FleetCase): MissionConfig {
  const orbit = orbitById(c.orbit);
  const window = orbit.raanMode === 'free' ? undefined : launchWindows(orbit, siteById(c.site), LAUNCH_TIME, 1)[0];
  return { vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit, launchTime: window?.time ?? LAUNCH_TIME,
    guidance: guidanceForVehicle(vehicleById(c.vehicle), DEFAULT_GUIDANCE, 'sixDof', c.mass), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass, dynamics: DYNAMICS };
}

const FINGERPRINTS: Readonly<Record<string, string>> = {
  soyuz21a: '5079bcfbfee86961',
  soyuz21b: '80b0102c74709cf4',
  protonm: '72ae0d060941c9f0',
  angaraa5: '47319fdf6cd224db',
  angaraa5leo: 'b47863b87b4cbacd',
  falcon9: '535353960e19ca50',
  falconheavy: '2afdc841d36b6a14',
  atlasv551: '383f90e4b7396f2e',
  vulcan: '12ecee7bd030be23',
  ariane64: '0807e44b435f4ad8',
  vegac: '4e8e8b91e6c84bd3',
  longmarch2d: 'a76ac2ff52873b80',
  longmarch3be: '981f1c5fb4c494ed',
  h2a202: '242222fbab0ca3ec',
  longmarch5: '4fa6a0900a22203f',
  h3: 'ec7db8fdf14d7832',
  pslvxl: 'b637b37303bb6052',
  electron: '813c8cc8a52949a7',
  starship: '7a4c4b3dd3ae8620',
  sputnik8k71ps: '83a24600d034eeeb',
  vostok8k72k: '1bfae808e046a36d',
  saturnv: '366cbfce3cf4d23d',
};

describe('six-DOF fingerprints of the catalogue', () => {
  it('has one row for every catalogue vehicle', () => {
    expect(ROWS.map((c) => c.vehicle)).toEqual(VEHICLES.map((v) => v.id));
    expect(Object.keys(FINGERPRINTS).sort()).toEqual(VEHICLES.map((v) => v.id).sort());
  });

  it.each(ROWS.map((c) => [caseKey(c), c] as const))('%s flies its first 160 s in six-DOF exactly as recorded', async (_key, c) => {
    expect(await missionFingerprint(sixDofMission(c), 160)).toBe(FINGERPRINTS[c.vehicle]);
  }, 900_000);
});

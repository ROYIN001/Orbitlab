/**
 * Roadmap D01: the fleet's point-mass flights, recorded before the parts
 * catalogue.
 *
 * tests/d01-vehicles-identity.test.ts proves the re-expressed specs equal the
 * old literals; this flies them. Each row is a fleet case from
 * `allCases()` (tests/fleet-harness.ts), flown by `flyCase` exactly as the
 * fleet matrix flies it, and fingerprinted as the six-DOF goldens are
 * (`FingerprintSampler`, tests/flex-golden-harness.ts): the state `[t, r, v]`
 * once per second from T−10 s, then the recorded telemetry and the event log
 * `[key, t]`, hashed with SHA-256 (first 16 hex digits). The hashes also catch
 * any physics file the catalogue work touches by accident.
 *
 * The rows: every vehicle's `leo` 50 % row, the kick-stage and restart rows
 * `protonm/gto/50` (Briz-M's multi-burn transfer), `soyuz21b/gto/50`
 * (Fregat), `ariane64/gto/50` (Vinci relight), `vegac/sso/50` (AVUM+) and
 * `pslvxl/sso/50` (PS4, air-lit strap-ons) — all five exist in the matrix as
 * named — and two rows more for Angara-A5, whose `leo/50` does not reach orbit
 * (`BEYOND_CAPABILITY` in the harness; it broke up at T+179 s when these rows
 * were chosen, and now gives up its insertion at T+589 s): `angaraa5/leo/25`,
 * which flies the URM-2 and the Briz-M to orbit, and `angaraa5/gto/50`, which
 * takes the Briz-M to a transfer orbit. `protonm/leo/50`
 * is also a known break-up, at T+1 038 s, after all four stages have fired.
 * A failed flight is as deterministic as a good one, so those rows are kept.
 *
 * RECORDED at eedd035, the pre-D01 HEAD, before src/data/vehicles.ts was
 * touched, and committed with this file in "D01: the fleet's specs and flights
 * recorded before the catalogue". They are never re-recorded by the D01 work:
 * a mismatch means a built-in flight changed. 27 flights, about 5 s in all on
 * the machine that recorded them (4.8 s of flying, measured).
 *
 * Re-recorded once, for a change made on purpose elsewhere: main's F11
 * (2026-09-28) gave Falcon Heavy Falcon 9 Block 5's published first-stage
 * masses and a max-Q bucket, so `falconheavy/leo/50` flies a different vehicle
 * (it was 'ef9bbec0786e0558'). Its spec equals main's literal value for value
 * (tests/d01-vehicles-identity.test.ts), and the other 26 rows, unchanged,
 * show the point-mass physics is main's, so the new hash is main's flight.
 *
 * And a second time, for F14 (2026-09-28): Proton-M's published stage
 * propellant loads and Proton-M's and Angara-A5's fairing jettison rule, with
 * the insertion floor now applied during the ascent. `protonm/leo/50` (was
 * '76fae19e6ec959b6'; it now ends as an abandoned insertion instead of a
 * break-up), `protonm/gto/50` (was 'bb6e24576d031e4c') and `angaraa5/leo/25`
 * (was '1ee1e0256adecd40') fly different vehicles. The three new hashes were
 * flown both from the literal `VEHICLES` of the branch that made the change
 * (c2aabb4, before it met the catalogue) and from the catalogue after the
 * merge, and agree; the other 24 rows are unchanged.
 *
 * Re-recorded a second time for Soyuz-2 on its real flight (2026-10-01,
 * docs/VALIDATION.md §3): `soyuz21a/leo/50`, `soyuz21b/leo/50` and
 * `soyuz21b/gto/50` fly the published engines and loads, the commanded
 * cut-offs and the stored pitch programme (they were 'deef4d6e49a74ea0',
 * '487ada8595699387' and '62c11ccc40646589'). The other 24 rows, unchanged,
 * show that the new mechanisms change no other vehicle.
 *
 * Re-recorded a third time for Soyuz-2's hot staging and Soyuz-2.1a's cargo
 * payload section (2026-10-01, docs/VALIDATION.md §3, second pass):
 * `soyuz21a/leo/50`, `soyuz21b/leo/50` and `soyuz21b/gto/50` (they were
 * 'd90cb1ce6c496984', '4983ea1c31ef47bc' and 'd1f368b68b92d7bf'). The other 24
 * rows, unchanged, show that the hot staging changes no other vehicle.
 *
 * W-L (S20, PR #304) re-records all 27 rows from 8669c5c. Launch now
 * flies on the shared physics base using the committed data, so the
 * fingerprints change even where the mission verdict stays the same.
 *
 * OE-9 step 2 (S20 3B, 2026-12-22; the owner's approval in docs/DECISIONS.md
 * of that day): the sun-synchronous target inclination comes from the
 * second-order drift rates and is 0.023° higher, so `vegac/sso/50` and
 * `pslvxl/sso/50` fly to another plane (they were '53a0dade1a6444cd' and
 * '3837fe3799fe1398'). The other 25 rows, unchanged, show that nothing else
 * in the flight moved.
 *
 * S20-LV, LV-2 (the owner's approval of 2026-12-23 20:07Z in docs/DECISIONS.md):
 * the vehicles whose engines, masses, solids or fairing times now carry a
 * source fly on them. 13 rows moved; the others, unchanged, show that the
 * designed ascents of the same step touch no flight without a design. Before:
 * `soyuz21b/leo/50` a9b2c7147777a0b6, `falcon9/leo/50` d76e864d0548b6fe,
 * `falconheavy/leo/50` cfaf67afdd3ccdf5, `ariane64/leo/50` 2ab8b6a1abd14fc6,
 * `vegac/leo/50` 2e544a520fc39d39, `h2a202/leo/50` b7324d056561c41c,
 * `h3/leo/50` 73c3c978500a1779, `pslvxl/leo/50` 6f819f6db41e52ac,
 * `electron/leo/50` a17e6f2555b83d8d, `soyuz21b/gto/50` 636fc447a0172987,
 * `ariane64/gto/50` 8e9f0cdb7d72e5c5, `vegac/sso/50` 5ff7906d0f8a969e,
 * `pslvxl/sso/50` 7a84d309b447eea3.
 *
 * The ascent planned on the whole burn (2026-12-24, docs/PHYSICS.md §5.1 and
 * docs/VALIDATION.md §10): the closed loop is a new law and nearly every
 * vehicle has a new pitch-over, so all 27 rows moved. Before:
 * `soyuz21a/leo/50` 9db59f264ef6ffa9, `soyuz21b/leo/50` 501dca1bd14829bc,
 * `protonm/leo/50` b71e5c025e580e6a, `angaraa5/leo/50` 4e48122d40b2d448,
 * `falcon9/leo/50` 693c8744d5eb4e6e, `falconheavy/leo/50` b7c83ebbf60bc29f,
 * `atlasv551/leo/50` 8aabd9543eb4c8bc, `vulcan/leo/50` ddb03ecfb76288b7,
 * `ariane64/leo/50` 05684ec9cdbce4e6, `vegac/leo/50` 6e6d2b0f912bad25,
 * `longmarch2d/leo/50` fbe11ce36fb71175, `longmarch3be/leo/50` 5320c14dc6169c24,
 * `h2a202/leo/50` 4c6f39a3086d5c96, `longmarch5/leo/50` 4e8023b2faaeb32d,
 * `h3/leo/50` 9a79c52dda94d655, `pslvxl/leo/50` fe5209644ecf16e4,
 * `electron/leo/50` d61ce955cc2b758b, `starship/leo/50` 971ff51f983ded7a,
 * `sputnik8k71ps/leo/50` 44223c728477ffe5, `vostok8k72k/leo/50` 1269898a9136c72a,
 * `saturnv/leo/50` 04cf9fc9c98c2aca, `protonm/gto/50` 7f2ec88ebba66366,
 * `soyuz21b/gto/50` 93c8812222fbedbf, `ariane64/gto/50` 9536a9f8aca24843,
 * `vegac/sso/50` d6b40e80b1d3aa6f, `pslvxl/sso/50` d411368fce2dd6d8,
 * `angaraa5/leo/25` cc1d3f3364a9ecfa.
 *
 * What was left of the swings (2026-12-25, docs/VALIDATION.md §10): Vega-C's
 * coasts, masses and fairing rule from its manual; Soyuz-2.1a's programme in its
 * own frame, and a core flown by the plan on every Soyuz-2 but a crew's and a
 * Progress's; and a plan that counts a solid stage's tail-off and charges a new
 * line for turning the nose. 8 rows moved, the other 19 did not. Before:
 * `soyuz21a/leo/50` 816b10ef4c462ca8, `soyuz21b/leo/50` e6733eda20bf83b5,
 * `vegac/leo/50` f2673a4585e11d4b, `pslvxl/leo/50` 16540396444040ed,
 * `soyuz21b/gto/50` 7277ca3680363dc6, `vegac/sso/50` 92f6d01728f1fac6,
 * `pslvxl/sso/50` f4cf820e13d49875, `angaraa5/leo/25` a6b7079c0cf2450c.
 *
 * Angara-A5 on its published masses (2026-12-24, the owner's answer of 23:01Z in
 * docs/DECISIONS.md; docs/VALIDATION.md F17 and §10): its stages, its RD-191 and
 * the programme it is throttled by, its separations, its Briz-M's tank and its
 * pitch-over changed and its turn goes by its payload, so its two rows moved, and
 * `angaraa5/gto/50` joined them.
 * Before: `angaraa5/leo/50` a88368d3a15b5994, `angaraa5/leo/25` 24c719fa5ecaa745.
 * The other 25 rows, unchanged, show that it touches no other vehicle.
 *
 * The Δv left counts a core throttled back beside its strap-ons (2026-12-28, S20-LV's
 * LV-4; docs/VALIDATION.md F20 and §10). The hashed telemetry holds that figure
 * (`dvRemaining`), so the rows of the two vehicles with such a core moved, and nothing
 * else in them: without that one figure all 21 rows of the two in the matrix hash the
 * same as before. Before: `angaraa5/leo/50` d3fc2e32d9968b68, `falconheavy/leo/50`
 * a29a30afd199865e, `angaraa5/leo/25` 4dff442404296d0e, `angaraa5/gto/50`
 * 8df5d8dd8d117488. Angara-A5 without its upper stage joined them (`angaraa5leo/leo/50`).
 * The other 24 rows are unchanged.
 *
 * Proton-M and Soyuz-2.1b below their upper stages (2026-12-29, docs/VALIDATION.md F21 and
 * F22): thrusts, what is left aboard, Proton-M's kick, the Briz-M's tank, the Fregat's load and times. Their four
 * rows moved, the other 25 did not. Before: `protonm/leo/50` acdfa3d56957c0f7, `protonm/gto/50`
 * 52f4d0490e3b5b5c, `soyuz21b/leo/50` 3faaec54c592fff3, `soyuz21b/gto/50` 5b316ca6ae2a6cba.
 * The propellant the FAA prints for Falcon 9 and Falcon Heavy (2026-12-30, S20-LV §20;
 * docs/VALIDATION.md §10), and Falcon 9's kick of 3.2°, move their two rows. Before: `falcon9/leo/50`
 * 57e6127e64ad1832, `falconheavy/leo/50` c6d9b3c5d8000a35. The others are unchanged.
 * Falcon Heavy's core at 50 % beside its side boosters, 55 before, and 16° of pitch, 15 before
 * (2026-12-31, docs/VALIDATION.md §10), move `falconheavy/leo/50` alone. Before: 5fdda560774f0693.
 *
 * A correction of the orbit is timed on the stage that will fly it, also while the spent stage
 * under it has still to go (2027-01-01, docs/VALIDATION.md §10, the fix set). Electron's second
 * stage was still attached when its kick stage's burn was planned, and the burn was timed on
 * both: 2.2 s for a burn of 241. It was lit at the apoapsis, not half its length before, and took
 * three burns and until T+13 683 s to reach the orbit it now reaches with one, at T+3 258 s. The
 * other 28 rows are unchanged. Before: `electron/leo/50` 767cf76cda9981bb.
 * Electron on what its webcasts show (2026-12-30, S20-LV §25; docs/VALIDATION.md F7 and
 * §10): the first stage on its flown throttle, the second at 17.9 kN and then 15.1 kN
 * once its spent batteries are gone, new masses of the three stages, and 311 s as
 * Rutherford's vacuum value. Its one row moved.
 * Before: `electron/leo/50` 70b11c15b958205b. The others are unchanged.
 * And on the thrust Rocket Lab gives the nine engines, 190 kN at lift-off and 224 kN at the peak, flown by the
 * programme that holds it longest; the second stage's falls from 18.7 to 15.0 kN in six steps, and Curie's specific
 * impulse is 303 s (2027-01-02, S20-LV §25). Its one row moved. Before: `electron/leo/50` d5e8d5d70917a2d8.
 */
import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../src/data/vehicles';
import { allCases, caseKey, flyCase } from './fleet-harness';
import { FingerprintSampler } from './flex-golden-harness';

export const D01_FINGERPRINTS: Readonly<Record<string, string>> = {
  'soyuz21a/leo/50': '9dbc4a4c80dfa4f2',
  'soyuz21b/leo/50': 'b392b40bab0191a5',
  'protonm/leo/50': '21663fe64c7cb3ae',
  'angaraa5/leo/50': 'ee9dedea6f70b41b',
  'falcon9/leo/50': '27bd141b24369936',
  'falconheavy/leo/50': 'f1e3992c39d7c610',
  'atlasv551/leo/50': '85c59e6582956cd7',
  'vulcan/leo/50': 'c1f4c16f7f0d9098',
  'ariane64/leo/50': 'e7b212f4c6f511c5',
  'vegac/leo/50': '56e041f0ca5a5fbd',
  'longmarch2d/leo/50': '3ac032c18ce8d937',
  'longmarch3be/leo/50': '616e03ca1d897c13',
  'h2a202/leo/50': 'fde40623cdbdd54e',
  'longmarch5/leo/50': '0e369d6771902c03',
  'h3/leo/50': 'd1ef50272728218a',
  'pslvxl/leo/50': '3d1dd54eafc4cc1c',
  'electron/leo/50': '612065ab3dd7b131',
  'starship/leo/50': 'dc28e381039f531c',
  'sputnik8k71ps/leo/50': '9a1105edb6bc845b',
  'vostok8k72k/leo/50': '68395d757f3220d4',
  'saturnv/leo/50': '51a40033283f118a',
  'protonm/gto/50': '9a3959a08e70fea4',
  'soyuz21b/gto/50': 'e3d59851cf5f10c6',
  'ariane64/gto/50': 'ff58f98356e81821',
  'vegac/sso/50': '53c77b6bfbb83c98',
  'pslvxl/sso/50': '5eec25261116f7ac',
  'angaraa5/leo/25': '61f2a2b3530c6094',
  'angaraa5/gto/50': '4ae8aa71fff82f32',
  'angaraa5leo/leo/50': '4abf44f9055d97a4',
};

const CASES = allCases();

/** The fingerprint of one fleet case, flown point-mass through `flyCase`. */
async function caseFingerprint(key: string): Promise<string> {
  const c = CASES.find((x) => caseKey(x) === key);
  if (!c) throw new Error(`no fleet case ${key}`);
  const sampler = new FingerprintSampler((sim) => [sim.state.t, sim.state.r, sim.state.v]);
  const sim = flyCase(c, 'cubesats', undefined, (s) => sampler.observe(s));
  return sampler.digest(sim);
}

describe('D01: the fleet flies as it did before the parts catalogue', () => {
  it('records a leo/50 row for every vehicle, and every recorded row is a fleet case', () => {
    for (const v of VEHICLES) expect(D01_FINGERPRINTS).toHaveProperty([`${v.id}/leo/50`]);
    const keys = new Set(CASES.map(caseKey));
    expect(Object.keys(D01_FINGERPRINTS).filter((k) => !keys.has(k))).toEqual([]);
  });

  it.each(Object.keys(D01_FINGERPRINTS))('%s', async (key) => {
    expect(await caseFingerprint(key)).toBe(D01_FINGERPRINTS[key]);
  }, 60_000);
});

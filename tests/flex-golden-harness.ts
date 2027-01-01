/**
 * Fingerprints of six-DOF flights, recorded before slosh, bending and the
 * notch filter existed (roadmap P05, commit 7834edd). Those options are off by
 * default, and off they must leave every flight exactly as it was: every
 * second of state and six-DOF telemetry, the recorded telemetry and the event
 * log hash to the same value, bit for bit.
 *
 * The attitude loop's record (roadmap G03, `attitudeLoop`) and its
 * linearisation (G04, `linearModel`) came later and are left out of the
 * fingerprint: they only read the loop, so with them left out the flight must
 * still hash as recorded for the same physics and vehicle data.
 *
 * Falcon 9's were re-recorded for its sourced data (S20-LV, LV-2; the owner's
 * approval of 2026-12-23 in docs/DECISIONS.md; first160s e08ff09503426e21
 * and mission d29edde0fd30e32d before). The other two vehicles hash as they did.
 */
import { Simulation } from '../src/physics/simulation';
import { vehicleById } from '../src/data/vehicles';
import { orbitById } from '../src/data/orbits';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import type { DynamicsConfig, MissionConfig } from '../src/types';
import { LAUNCH_TIME } from './fleet-harness';

export const GOLDEN_FLIGHTS = [
  { vehicle: 'falcon9', site: 'cape', orbit: 'leo' },
  { vehicle: 'soyuz21a', site: 'baikonur', orbit: 'leo' },
  { vehicle: 'angaraa5', site: 'plesetsk', orbit: 'leo' },
] as const;

/**
 * The fingerprint of a flight as it is flown: call `observe` after every step,
 * then `digest` once the flight is over. From T−10 s it keeps one sample each
 * time the clock passes the next whole second (every step, while steps are
 * longer than a second), then the recorded telemetry and the event log
 * `[key, t]`, and hashes the concatenation with SHA-256, first 16 hex digits.
 * `flightFingerprint` below samples the six-DOF state with it; the D01 fleet
 * fingerprints (tests/d01-fleet-fingerprint.test.ts) sample `[t, r, v]` of a
 * point-mass fleet case through `flyCase`.
 */
export class FingerprintSampler {
  private readonly parts: string[] = [];
  private next = -10;
  constructor(private readonly sample: (sim: Simulation) => unknown,
    private readonly replacer?: (key: string, value: unknown) => unknown) {}

  observe(sim: Simulation): void {
    if (sim.state.t >= this.next) { this.parts.push(JSON.stringify(this.sample(sim), this.replacer)); this.next += 1; }
  }

  async digest(sim: Simulation): Promise<string> {
    this.parts.push(JSON.stringify(sim.telemetry, this.replacer));
    this.parts.push(JSON.stringify(sim.events.map((e) => [e.key, e.t])));
    // SHA-256 of the concatenation, as recorded.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.parts.join('')));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 16);
  }
}

export async function flightFingerprint(flight: (typeof GOLDEN_FLIGHTS)[number], until: number,
  dynamics: DynamicsConfig = { model: 'sixDof', wind: 'crosswind', seed: 20260919 }): Promise<string> {
  return missionFingerprint({ vehicleId: flight.vehicle, satelliteId: 'cubesats', siteId: flight.site, orbit: orbitById(flight.orbit),
    launchTime: LAUNCH_TIME, guidance: guidanceForVehicle(vehicleById(flight.vehicle), DEFAULT_GUIDANCE, 'sixDof'), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, dynamics }, until);
}

/**
 * The same fingerprint for any mission: every second of state and six-DOF
 * telemetry up to `until`, the recorded telemetry and the event log. The
 * catalogue's six-DOF fingerprints (tests/heavy/sixdof-fingerprint.test.ts,
 * the guard for the custom-vehicle fixes before roadmap D03) fly their fleet
 * rows through it.
 */
export async function missionFingerprint(cfg: MissionConfig, until: number): Promise<string> {
  const sim = new Simulation(cfg, { headless: true });
  const withoutLoop = (key: string, value: unknown) => (key === 'attitudeLoop' || key === 'linearModel' ? undefined : value);
  const sampler = new FingerprintSampler((s) => [s.state.t, s.state.r, s.state.v, s.state.rigid], withoutLoop);
  while (!sim.done && sim.state.t < until) {
    sim.step(sim.suggestedDt());
    sampler.observe(sim);
  }
  return sampler.digest(sim);
}

/**
 * Recorded at 7834edd with crosswind: the first 160 s, and the whole mission.
 * Falcon 9's were re-recorded when its first stage took the published masses
 * (docs/VALIDATION.md, F1), and again when its six-DOF pitch programme was
 * fitted to webcast telemetry (F5): each time by 7834edd itself with only
 * those data changed, so they still pin the flight as it was before P05. The
 * earlier values were '6bbf5b89a9e2ef67' / '79335bdea3cbfea9' and
 * 'a2a7fd3be9557223' / 'dcc841438202bf56'. Soyuz-2.1a's were re-recorded
 * when its fairing became the 4.11 × 11.43 m unit with its own adapter
 * (owner's figures, 2026-09-25): a change to the vehicle, not to the options,
 * and with every option given and off it still flies the same 160 s bit for bit.
 * They were re-recorded again for audit PHY-01 (2026-10-01): its six-DOF
 * programme takes a 6° kick and closes the loop at T+140 s, holding the launch
 * azimuth until then (src/physics/guidance.ts), a change to the vehicle's
 * programme, not to the options. The earlier values were '839f89154a81d07c' /
 * '1edcbd927a140a70'. And again for Soyuz-2 on its real flight (2026-10-01,
 * docs/VALIDATION.md §3): published engines and loads, commanded cut-offs, the
 * escape tower and the stored pitch programme, all the vehicle's. The PHY-01
 * values were '3ec643f99d65806d' / '912a1b0ea08f3b3e'. Re-recorded for Soyuz-2's
 * hot staging and the cargo payload section's 3.0 m fairing (2026-10-01,
 * second pass); they were 'c98116939e7b6678' / 'd4074ac66128d02a' (the mission
 * hash, flown to orbit through the hot staging, re-recorded with it after the
 * merge with main).
 *
 * Angara-A5's were re-recorded when its fairing took Khrunichev's jettison
 * rule (`fairing.sepAfterIgnition`) and its six-DOF ascent a kick of 8°
 * (docs/VALIDATION.md F14), by 7834edd itself with only those two ported in;
 * the F14 code flew the same hashes. They were 'c3022008e3f8d476' /
 * '08a8c33302e646d6'.
 *
 * W-L (S20, PR #304) re-records all six hashes on 8669c5c after Launch
 * moved to the shared physics base. Both first-160-second Falcon 9 rows
 * agree, including the one with every flexible option explicitly off. *
 * The relief ceiling (2026-12-16, PR #326; docs/development/reports/kick-
 * recovery-cause.md §6.7, the table the owner signed) re-records Falcon 9's
 * and Soyuz-2.1a's four hashes on 9e5c04f: below Mach 0.3 the load relief's
 * limit is the trim torque's alone, and in this crosswind both met the 15°
 * ceiling just above 500 Pa. They were '5c3b2e23a7d00d4b' /
 * 'dfc51740215cffba' and '895af14454c78410' / 'd5af5a2c917ce308'. Angara-A5
 * never reached the ceiling: unchanged.
 *
 * The ascent plan (2026-12-24, PR #367; docs/PHYSICS.md §5.1) re-records all
 * six: the closed loop flies one plan over every stage still to burn, the
 * command swings at 1°/s at most, and Falcon 9 takes a new pitch-over
 * (Angara-A5 keeps its 8°). Soyuz-2.1a flies the same
 * stored programme until its closed loop takes over at T+140 s. They were
 * '3ab401681da39b07' / 'fc43f36509c8c1df', '81e3e57a4b5fe1fb' /
 * 'ff5e18a5b5c77360' and '95b9add11dc17758' / '6c4cdfde42b9a7eb'.
 *
 * Soyuz-2.1a's programme read in its own frame, with the core on the plan after
 * the strap-ons (2026-12-25; docs/VALIDATION.md §10) re-records its two hashes.
 * They were '617cd2e8e7e6ad19' / '330652b17d7a616f'. The other two are unchanged.
 *
 * Angara-A5 on its published figures (2026-12-24 and 25, the owner's answers in
 * docs/DECISIONS.md; docs/VALIDATION.md F17 and §10): its stages, its RD-191 and the
 * programme it is throttled by, its separations, its Briz-M's tank and its
 * pitch-over (now 7° at 0.33 °/s) changed.
 * Its two hashes were 'ad9e94abe2935fe6' / '4887dc192a38d71e'; the other two
 * vehicles' are unchanged.
 *
 * The Δv left counts a core throttled back beside its strap-ons (2026-12-28,
 * docs/VALIDATION.md F20 and §10). With this flight's 300 kg on the Briz-M the
 * three stages under it are then seen to reach 200 x 500 km, where they were
 * aimed at 200 x 200, so the flight moves too. Angara-A5's two hashes were
 * '84ed11c53b2c3e4c' / '516741a3d88f3c0b'; the other two vehicles' are unchanged.
 *
 * The propellant the FAA prints for Falcon 9 and Falcon Heavy (2026-12-30, S20-LV §20;
 * docs/VALIDATION.md §10), and Falcon 9's kick of 3.2°, re-record Falcon 9's two hashes, which were
 * '0c60cac878c1f2a2' / '6cfca24b5e186d12'; the other two vehicles' are unchanged.
 */
export const GOLDEN: Record<(typeof GOLDEN_FLIGHTS)[number]['vehicle'], { first160s: string; mission: string }> = {
  falcon9: { first160s: 'f23f700e027bb0c4', mission: '0e793813ff2d5b5e' },
  soyuz21a: { first160s: 'c27353edaa06dacb', mission: 'f5f364ac64d8b1d4' },
  angaraa5: { first160s: '6360badeb799b13c', mission: '5a4fe3e9e0ab77a2' },
};

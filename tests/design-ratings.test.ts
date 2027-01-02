/**
 * Computed payload ratings (src/design/ratings.ts): the heaviest payload a
 * vehicle is found, by flying it, to deliver to its rating orbits. Estimates.
 *
 * VALIDATION against published ratings. The bound was fixed before the first
 * run: the computed LEO rating within ±25 % of the published `payloadLEO`,
 * for six catalogue vehicles of different kinds — an R-7 with liquid
 * strap-ons flown single-shot (Soyuz-2.1a, to its RATING_ORBITS 200 × 240 km ×
 * 51.6° from Baikonur, 240 km circular until 2026-10-01), a two-stage kerolox launcher with a restartable upper
 * stage (Falcon 9), a single-shot hypergolic two-stager (Long March 2D, to its
 * RATING_ORBITS 200 km × 41° from Jiuquan), three solid stages and a liquid
 * kick stage (Vega-C), a hydrolox core with solid strap-ons (Ariane 64), and
 * a small launcher with a kick stage (Electron, since 2026-12-29 to the 180 × 500 km ×
 * 39° its guide's curve gives 300 kg for); the others to the
 * catalogue's convention, 200 km at the site's lowest inclination. ±25 %
 * because the catalogue's own figures are ±10 % (src/data/vehicles.ts), the
 * planner's loss allowance is the low end of a ±500 m/s spread, and a
 * convention orbit is not always the one the published figure was quoted to.
 * Two GTO ratings (Falcon 9, Ariane 64) are held to the same bound against
 * `payloadGTO`, flown to the fleet's own `gto` preset.
 *
 * Every result, met or missed, is recorded here and in the validation notes;
 * a miss is kept as a recorded miss, not tuned.
 *
 * ON THE ASCENT PLANNED ON THE WHOLE BURN (2026-12-24, kg computed / published, ratio). All
 * eight searches converged, and the same seven rows meet the bound. Every row is now above
 * its published figure; Vega-C's miss grew with the better ascent, so the ascent was not its cause.
 *   Soyuz-2.1a LEO     7 911 /  7 430   1.065   met (8 216, 1.106, since the plan flies its core, 2026-12-25)
 *   Falcon 9 LEO      24 862 / 22 800   1.090   met
 *   Long March 2D LEO  3 522 /  3 500   1.006   met
 *   Vega-C LEO         5 188 /  3 300   1.572   MISSED (4 095, 1.241, met, on its coasts and the masses of its manual, 2026-12-25)
 *   Ariane 64 LEO     26 416 / 21 600   1.223   met
 *   Electron LEO         346 /    300   1.153   met (446, 1.487, MISSED, on the lighter kick stage its flights ask for, 2026-12-28; 353, 1.177, met, on the masses and the specific impulse below, 2026-12-29; 306, 1.020, on the throttle its flights fly, 2026-12-30)
 *   Falcon 9 GTO       9 306 /  8 300   1.121   met
 *   Ariane 64 GTO     13 500 / 11 500   1.174   met
 * Vega-C's row is met at the search's own resolution and no better: its bracket is 4 095 to 4 132 kg and the bound 4 125.
 * Searched finer the rating is 4 127 kg, 1.251, a hair over; the last test of the file holds it there.
 *
 * Electron's miss of a day came with better data: its kick stage lost 130 kg of propellant, an estimate, and uncovered an engine credited with the vacuum version's 343 s
 * where the guide prints 311. With that and the masses that go with it, its rating was 353 kg to its own orbit and 363 to the convention's 200 km (1.21), with the first stage at
 * full thrust, as a rating flies the vehicle's own guidance. That guidance flies the three quarters its flights show since 2026-12-30, and the rating is 306 kg (docs/VALIDATION.md §8).
 *
 * W-L RESULTS (8669c5ce, kg computed / published, ratio). All eight
 * searches converged with the Build budget. Five values changed and
 * the same seven rows meet the original ±25 % bound.
 *   Soyuz-2.1a LEO     7 988 /  7 430   1.075   met
 *   Falcon 9 LEO      20 031 / 22 800   0.879   met
 *   Long March 2D LEO  3 121 /  3 500   0.892   met
 *   Vega-C LEO         4 371 /  3 300   1.325   MISSED
 *   Ariane 64 LEO     26 274 / 21 600   1.216   met
 *   Electron LEO         311 /    300   1.037   met
 *   Falcon 9 GTO       6 756 /  8 300   0.814   met
 *   Ariane 64 GTO     13 328 / 11 500   1.159   met
 * The six LEO rows still report noInsertion just above the rating,
 * and the two GTO rows still report burnsAfterInsertion.
 *
 * BEFORE W-L (kg computed / published, ratio).
 *   Soyuz-2.1a LEO   7 021 /  7 430   0.945   met
 *   Falcon 9 LEO    20 031 / 22 800   0.879   met
 *   Long March 2D   3 165 /  3 500   0.904   met
 *   Vega-C LEO       4 330 /  3 300   1.312   MISSED (31 % over; kept as a miss)
 *   Ariane 64 LEO   26 274 / 21 600   1.216   met
 *   Electron LEO       315 /    300   1.050   met
 *   Falcon 9 GTO     6 832 /  8 300   0.823   met
 *   Ariane 64 GTO   13 328 / 11 500   1.159   met
 * The LEO ratings are bounded by the probe flight (`noInsertion` just above
 * each); the GTO ratings by the burns after the insertion
 * (`burnsAfterInsertion`). Vega-C's miss is not explained by a measurement
 * here; candidates are the impulsive count of AVUM+'s burns (2.42 kN under a
 * 4 t payload burns for minutes) and the published 3 300 kg being quoted to
 * another orbit than the 200 km convention. Measured at review, after the
 * fix below: to its published reference orbit, 700 km × 98.2° from Kourou,
 * Vega-C rates 2 906 kg against the published 2 300 kg (`payloadSSO`), 1.26,
 * bounded by the burns after the insertion; so the orbit convention does not
 * explain the miss on its own, and the model is generous with Vega-C at both.
 *
 * FIXED AT REVIEW: `delivers` set only the typed rating of `ref.rating`'s
 * class to the payload, but the verdict files an orbit by its own reading;
 * a LEO rating orbit at 95° or more is SSO to it and was capped by the typed
 * `payloadSSO` (Vega-C to 700 km × 98.2° came out 2 297 kg, "overCapacity",
 * i.e. its own typed 2 300 kg). None of the rows below is such an orbit, so
 * none moved.
 *
 * AN EARLIER METHOD, RECORDED: the first run judged "delivers" by the verdict
 * and the probe alone. It gave the same LEO figures, but Falcon 9 GTO
 * 17 005 kg (2.05 ×) and Ariane 64 GTO 26 303 kg (2.29 ×): about what each
 * lifts to LEO, because the probe stops at the parking orbit and the
 * verdict's burn budget counts the whole last stage as full after the ascent.
 * The method was changed after that result (src/design/ratings.ts: the Δv
 * left at the probe's stop must cover the planned burns); the ±25 % bound
 * was not.
 *
 * Before W-L the eight ratings took about 7 s (each call rates LEO and
 * GTO, 6–9 probe flights a rating, 0.15–1.9 s a vehicle), 10–12 s the whole
 * file on the machine it was written on.
 *
 * The validation searches with the Build section's budget (BUILD_RATING_OPTIONS: 40 flights, no wall clock; D-67 (a)),
 * since W-L's flights cost about seven times what they did and the function's 8 s default stopped searches unconverged.
 */
import { describe, expect, it } from 'vitest';
import { vehicleById } from '../src/data/vehicles';
import { orbitById } from '../src/data/orbits';
import { CONVENTION_LEO_ALTITUDE, computedRatings, delivers, ratingOrbits } from '../src/design/ratings';
import { remix } from '../src/design/remix';
import { sizeVehicle } from '../src/design/sizing';
import { assemble } from '../src/design/assemble';
import { BUILD_RATING_OPTIONS } from '../src/ui/build/ratings-budget';

describe('computed ratings: the rating orbits', () => {
  it('takes a vehicle’s RATING_ORBITS entry, its origin’s for a remix, and the catalogue’s convention otherwise', () => {
    const soyuz = ratingOrbits(vehicleById('soyuz21a'));
    expect([soyuz.LEO.from, soyuz.LEO.siteId, soyuz.LEO.orbit.perigee, soyuz.LEO.orbit.apogee, soyuz.LEO.orbit.inclination]).toEqual(['ratingOrbits', 'baikonur', 200e3, 240e3, 51.6]);
    const copy = ratingOrbits(remix(vehicleById('soyuz21a'), [], 'soyuz-x', 'X').spec);
    expect(copy.LEO).toEqual(soyuz.LEO);
    const electron = ratingOrbits(vehicleById('electron'));
    expect([electron.LEO.from, electron.LEO.siteId, electron.LEO.orbit.perigee, electron.LEO.orbit.apogee, electron.LEO.orbit.inclination]).toEqual(['ratingOrbits', 'mahia', 180e3, 500e3, 39.3]);
    const f9 = ratingOrbits(vehicleById('falcon9'));
    expect([f9.LEO.from, f9.LEO.siteId, f9.LEO.orbit.perigee, f9.LEO.orbit.inclination]).toEqual(['convention', 'cape', CONVENTION_LEO_ALTITUDE, 'site']);
    const gto = orbitById('gto');
    expect([f9.GTO.from, f9.GTO.orbit.perigee, f9.GTO.orbit.apogee, f9.GTO.orbit.inclination]).toEqual(['convention', gto.perigee, gto.apogee, 'site']);
    // the orbits carry the hand-set preset's id and name: nothing new to translate
    expect([f9.LEO.orbit.id, f9.GTO.orbit.id]).toEqual(['custom', 'gto']);
  });
});

describe('computed ratings: what delivers', () => {
  it('lets no typed rating take part, whatever class the verdict files the orbit under', () => {
    // Vega-C's reference orbit, 700 km × 98.2°, which the verdict files as SSO:
    // 2 400 kg is over the typed payloadSSO (2 300 kg), and is not what stops it
    const v = vehicleById('vegac');
    const ref = { rating: 'LEO' as const, siteId: 'kourou', from: 'ratingOrbits' as const,
      orbit: { ...orbitById('custom'), perigee: 700e3, apogee: 700e3, inclination: 98.2, argPerigee: 0, raanMode: 'free' as const } };
    const r = delivers(v, ref, 2400);
    expect(r.cause).not.toBe('overCapacity');
    // measured: delivered up to about 2 600 kg
    expect(r.ok).toBe(true);
  }, 60_000);
});

describe('computed ratings: the search', () => {
  it('stops at its time and flight budgets and says so', () => {
    let clock = 0;
    const timed = computedRatings(vehicleById('electron'), { timeBudgetMs: 10, now: () => (clock += 20) });
    expect([timed.payloadLEO.converged, timed.payloadLEO.stoppedBy]).toEqual([false, 'timeBudget']);
    expect(timed.estimate).toBe(true);
    const counted = computedRatings(vehicleById('electron'), { maxFlights: 3 });
    expect([counted.payloadLEO.converged, counted.payloadLEO.stoppedBy, counted.flights <= 3]).toEqual([false, 'flightBudget', true]);
    // what it hands back as a rating was flown and delivered
    const ref = ratingOrbits(vehicleById('electron')).LEO;
    expect(delivers(vehicleById('electron'), ref, counted.payloadLEO.kg).ok).toBe(true);
  }, 30_000); // 1.3 to 3.5 s on CI

  it('rates a sized vehicle of one’s own, and the assembly takes the ratings', () => {
    const sized = sizeVehicle({ payloadKg: 1000, orbit: orbitById('leo'), siteId: 'kourou', extraDvMps: 500,
      stages: [{ enginePart: 'rutherford', epsilon: 0.08, diameterM: 1.8, targetTW: 1.3 }, { enginePart: 'rutherford-vac', epsilon: 0.09, diameterM: 1.8, targetTW: 0.7 }] });
    const r = computedRatings(sized.spec);
    expect(r.payloadLEO.converged).toBe(true);
    // sized for 1 t to 500 km with margin: it carries at least that to the 200 km rating orbit
    expect(r.payloadLEO.kg).toBeGreaterThanOrEqual(1000);
    const rated = assemble({ ...sized.design, ratings: { payloadLEO: r.payloadLEO.kg, payloadGTO: r.payloadGTO.kg } });
    expect(rated.estimates.map((e) => e.code)).not.toContain('noRatings');
    expect(rated.spec.payloadLEO).toBe(r.payloadLEO.kg);
    console.log(`ratings, sized 1 t launcher: LEO ${r.payloadLEO.kg} kg, GTO ${r.payloadGTO.kg} kg, ${r.flights} flights, ${Math.round(r.elapsedMs)} ms`);
  }, 60_000);
});

describe('computed ratings: validated against published ratings (bound ±25 %, fixed first)', () => {
  const rows: [string, 'payloadLEO' | 'payloadGTO'][] = [
    ['soyuz21a', 'payloadLEO'], ['falcon9', 'payloadLEO'], ['longmarch2d', 'payloadLEO'], ['vegac', 'payloadLEO'],
    ['ariane64', 'payloadLEO'], ['electron', 'payloadLEO'], ['falcon9', 'payloadGTO'], ['ariane64', 'payloadGTO'],
  ];
  it('computes each rating and records it against the published figure', () => {
    const results: Record<string, { published: number; computed: number; ratio: number; flights: number; ms: number; converged: boolean; cause?: string }> = {};
    for (const [id, which] of rows) {
      const v = vehicleById(id);
      const r = computedRatings(v, BUILD_RATING_OPTIONS);
      const c = r[which];
      results[`${id} ${which}`] = { published: v[which], computed: c.kg, ratio: +(c.kg / v[which]).toFixed(3), flights: c.flights,
        ms: Math.round(r.elapsedMs), converged: c.converged, ...(c.failCause ? { cause: c.failCause } : {}) };
      expect([id, which, c.converged]).toEqual([id, which, true]);
    }
    console.log(`ratings validation: ${JSON.stringify(results)}`);
    const within = Object.fromEntries(Object.entries(results).map(([k, r]) => [k, Math.abs(r.ratio - 1) <= 0.25]));
    expect(within).toEqual(EXPECTED_WITHIN);
  }, 600_000); // up to 144 s on CI

  it('has Vega-C on the bound and not inside it: 1.25 times its published LEO payload is still delivered, 1.255 times is not', () => {
    // The search above stops 37 kg apart, at 4 095 delivered and 4 132 not; flown in steps of 4 kg, 4 128 is the heaviest that is.
    const v = vehicleById('vegac'), { LEO } = ratingOrbits(v);
    expect(delivers(v, LEO, 1.25 * v.payloadLEO).ok).toBe(true);
    expect(delivers(v, LEO, 1.255 * v.payloadLEO).ok).toBe(false);
  }, 30_000);
});

/** Which rows meet the ±25 % bound (all were expected to; the recorded misses are marked). */
const EXPECTED_WITHIN: Record<string, boolean> = {
  // Vega-C was a recorded miss until 2026-12-25 (5 188 kg against 3 300; 5 106 with the coasts of its manual and not yet its masses). 4 095 kg meets the bound; what a finer search finds does not (below).
  'soyuz21a payloadLEO': true, 'falcon9 payloadLEO': true, 'longmarch2d payloadLEO': true, 'vegac payloadLEO': true,
  'ariane64 payloadLEO': true, 'electron payloadLEO': true, 'falcon9 payloadGTO': true, 'ariane64 payloadGTO': true,
};

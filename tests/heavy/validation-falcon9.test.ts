/**
 * Falcon 9 Block 5 in the six-DOF model against webcast telemetry of five real
 * flights (docs/VALIDATION.md §2). The same references and tolerances as the
 * point-mass comparison in `tests/validation/falcon9-webcast.test.ts`; each
 * flight takes about a minute, so it runs with `npm run test:heavy`.
 *
 * The rows listed below are the measured disagreements, explained in
 * docs/VALIDATION.md; the test fails when the set changes in either direction.
 */
import { describe, expect, it } from 'vitest';
import { flyMission, type SimMission } from '../validation/flight-harness';
import { FALCON9_REFERENCES, type Falcon9Reference } from '../validation/reference-data';
import { falcon9Rows, formatRows } from '../validation/compare';

/**
 * Measured with the first stage held to the thrust SpaceX gave for 2018 (`BLOCK5_THRUST_2018`), on the ascent plan, its kick, 3.2° in both models, and the
 * low orbit its operator parks in (2026-12-25): 56 of the 66 rows agree (docs/VALIDATION.md §10, which has the counts before each change). As many with the FAA's
 * propellant and a kick of 3.2° (2026-12-30): GPS III SV01's speed at T+60 s agrees now, and Iridium-8's at the first cut-off is 210 m/s high where 195 is allowed.
 */
const DISAGREEMENTS: Record<string, readonly string[]> = {
  crs16: ['T+100/speed', 'T+140/speed'],
  ssoA: ['T+140/speed', 'meco/speed'],
  iridium8: ['maxQ/time', 'T+140/speed', 'meco/speed'],
  bangabandhu1: ['maxQ/time', 'seco1/altitude'],
  gps3sv01: ['maxQ/time'],
};

/** The same flights at the thrust of the vehicle's data, which is what the app flies: 52 of the 66 rows agree, 50 before the FAA's propellant and the kick of
 * 3.2° (2026-12-30). */
const AT_FULL_THRUST: Record<string, readonly string[]> = {
  crs16: ['T+100/speed', 'T+140/speed'],
  ssoA: ['T+100/speed', 'T+140/speed', 'meco/speed'],
  iridium8: ['maxQ/time', 'T+100/speed', 'T+140/speed', 'meco/speed'],
  bangabandhu1: ['maxQ/time', 'T+140/altitude', 'seco1/altitude'],
  gps3sv01: ['maxQ/time', 'T+140/speed'],
};

describe('Falcon 9 against webcast telemetry (six-DOF)', () => {
  it('has a disagreement list for every reference flight and nothing else', () => {
    for (const list of [DISAGREEMENTS, AT_FULL_THRUST]) expect(Object.keys(list).sort()).toEqual(FALCON9_REFERENCES.map((r) => r.id).sort());
  });

  const check = (ref: Falcon9Reference, mission: SimMission, list: Record<string, readonly string[]>) => {
    const flown = flyMission(mission, 'sixDof');
    expect(flown.failed).toBe(false);
    const rows = falcon9Rows(ref, flown);
    for (const r of rows) expect(Number.isFinite(r.model), r.key).toBe(true);
    const disagree = rows.filter((r) => !r.agrees).map((r) => r.key.slice(ref.id.length + 1));
    expect(disagree, `\n${formatRows(rows)}`).toEqual(list[ref.id]);
  };
  const flights = FALCON9_REFERENCES.map((r) => [r.id, r] as const);
  it.each(flights)('%s', { timeout: 900_000 }, (_id, ref) => check(ref, ref.mission, DISAGREEMENTS));
  it.each(flights)('%s, at full thrust', { timeout: 900_000 }, (_id, ref) => check(ref, { ...ref.mission, firstStageThrust: undefined }, AT_FULL_THRUST));
});

/**
 * Falcon 9 Block 5 in the point-mass model against webcast telemetry of five
 * real flights (docs/VALIDATION.md §2).
 *
 * The tolerances are fixed in `reference-data.ts` and were chosen before any of
 * these comparisons was flown. The rows the model does NOT meet them on are
 * listed below by name: they are the measured disagreements, each explained in
 * docs/VALIDATION.md, and not a licence to widen the tolerance. The test fails
 * when the set changes in either direction — a row that starts to agree is as
 * much news as one that stops — so the document has to be updated with it.
 */
import { describe, expect, it } from 'vitest';
import { flyMission, shareAt, type SimMission } from './flight-harness';
import { BLOCK5_THRUST_2018, FALCON9_REFERENCES, TOLERANCE, type Falcon9Reference } from './reference-data';
import { falcon9Rows, formatRows } from './compare';

/**
 * With the first stage held to the thrust SpaceX gave for 2018 (`BLOCK5_THRUST_2018`), on the ascent plan and its kick, 3.2°, and the low orbit its operator
 * parks in (`OWN_LOW_INSERTION`): 55 of the 66 rows agree. The older counts are in VALIDATION.
 */
const DISAGREEMENTS: Record<string, readonly string[]> = {
  crs16: ['T+100/speed', 'T+140/speed', 'meco/altitude'],
  ssoA: ['T+140/altitude', 'T+140/speed', 'meco/speed'],
  iridium8: ['T+140/speed', 'meco/speed'],
  bangabandhu1: ['maxQ/time', 'seco1/altitude'],
  gps3sv01: ['maxQ/time'],
};

/** The same flights at the thrust of the vehicle's data, which is what the app flies: 51 of the 66 rows agree, 52 before the FAA's propellant and a kick of
 * 3.2° (2026-12-30): CRS-16's speed at the first cut-off is 182 m/s high where 167 is allowed. */
const AT_FULL_THRUST: Record<string, readonly string[]> = {
  crs16: ['T+100/speed', 'T+140/speed', 'meco/altitude', 'meco/speed'],
  ssoA: ['T+100/speed', 'T+140/speed', 'meco/speed'],
  iridium8: ['maxQ/time', 'T+100/speed', 'T+140/speed', 'meco/speed'],
  bangabandhu1: ['maxQ/time', 'seco1/altitude'],
  gps3sv01: ['maxQ/time', 'T+140/speed'],
};

/**
 * Each test here flies one or two whole Falcon 9 ascents: about 1-2 s alone
 * on four cores, but past vitest's 5 s default when the whole suite shares
 * them (it timed out there three times). The checks themselves are unchanged.
 */
const FLIGHT_TIMEOUT_MS = 60_000;

describe('Falcon 9 against webcast telemetry (point mass)', () => {
  it('has a disagreement list for every reference flight and nothing else', () => {
    for (const list of [DISAGREEMENTS, AT_FULL_THRUST]) expect(Object.keys(list).sort()).toEqual(FALCON9_REFERENCES.map((r) => r.id).sort());
  });

  it('tolerances are the ones docs/VALIDATION.md states', () => {
    expect(TOLERANCE.time(100)).toBeCloseTo(10);
    expect(TOLERANCE.time(20)).toBe(3);
    expect(TOLERANCE.speed(1000)).toBeCloseTo(105);
    expect(TOLERANCE.altitude(60e3)).toBeCloseTo(10e3);
  });

  it('flies the five at the thrust published for their year, read off its figure', () => {
    for (const { mission } of FALCON9_REFERENCES) expect(mission.firstStageThrust).toBe(BLOCK5_THRUST_2018);
    const share = (t: number) => shareAt(BLOCK5_THRUST_2018, t);
    // KBRwyle TN 18-01, Figure 1: 190.0 klbf at sea level and 205.0 in vacuum to T+16 s, 176.6 and 190.6 from T+103 s to the figure's end at T+140 s
    expect([share(0), share(16), share(103), share(140), share(170)]).toEqual([1, 1, 0.93, 0.93, 0.93]);
    expect(share(59.5)).toBeCloseTo(0.965, 6);
    for (const read of [176.6 / 190.0, 190.6 / 205.0]) expect(share(103)).toBeCloseTo(read, 2);
  });

  const check = (ref: Falcon9Reference, mission: SimMission, list: Record<string, readonly string[]>) => {
    const flown = flyMission(mission, 'pointMass');
    expect(flown.failed).toBe(false);
    const rows = falcon9Rows(ref, flown);
    // every milestone was reached: a missing event is a NaN, never a pass
    for (const r of rows) expect(Number.isFinite(r.model), r.key).toBe(true);
    const disagree = rows.filter((r) => !r.agrees).map((r) => r.key.slice(ref.id.length + 1));
    expect(disagree, `\n${formatRows(rows)}`).toEqual(list[ref.id]);
  };
  const flights = FALCON9_REFERENCES.map((r) => [r.id, r] as const);
  it.each(flights)('%s', (_id, ref) => check(ref, ref.mission, DISAGREEMENTS), FLIGHT_TIMEOUT_MS);
  it.each(flights)('%s, at full thrust', (_id, ref) => check(ref, { ...ref.mission, firstStageThrust: undefined }, AT_FULL_THRUST), FLIGHT_TIMEOUT_MS);

  it('keeps the first-stage recovery reserve in proportion to the real one', () => {
    // A derived check that does not depend on the absolute burn time: how much
    // earlier a booster that is flown home cuts off than the expended one.
    // Real: CRS-16 (RTLS) 145 s and GPS III SV01 (expended) 168 s, ratio 0.863;
    // the events file rounds each to 1 s, so the ratio is good to ±0.006.
    // Both fly the thrust of 2018 here, as the rows above do.
    // Allowed: ±0.03, the scatter of the three drone-ship flights' own ratios
    // (143, 150 and 152 s over 168 s: 0.851–0.905) about their mean.
    const rtls = flyMission(FALCON9_REFERENCES.find((r) => r.id === 'crs16')!.mission, 'pointMass').eventTime('evt.meco')!;
    const expended = flyMission(FALCON9_REFERENCES.find((r) => r.id === 'gps3sv01')!.mission, 'pointMass').eventTime('evt.meco')!;
    expect(Math.abs(rtls / expended - 145 / 168)).toBeLessThanOrEqual(0.03);
  }, FLIGHT_TIMEOUT_MS);
});

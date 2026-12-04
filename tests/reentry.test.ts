/**
 * An uncontrolled re-entry predicted from an element set (roadmap M03),
 * against the four Long March 5B core stages: each predicted from its first
 * element set, a tumbling cylinder of GCAT's size and mass, C_D 2.2, the Sun
 * as measured, against its re-entry as GCAT records it. The tolerance — the
 * re-entry inside the ±20 % window the prediction gives, the agencies'
 * convention — was fixed before the comparison.
 *
 * A KNOWN MISS, PINNED BY NAME (PA-P, the mean-element fix of the S20 audit
 * follow-up; the owner's signature of docs/development/reports/PA-P-rerecord-2.md,
 * row 24, 2026-12-04): CZ-5B Y2, the stage that launched Tianhe, is now
 * predicted 8.084 d after its first set (9.318 d before PA-P) and came down
 * after 9.712 d, 17.0 minutes after the end of its window (6.467 to 9.700 d).
 * The other three stay inside (Y1 −13.4 %, Y3 +3.6 %, Y4 −5.2 %). The
 * tolerance is not loosened: the miss has a test of its own below, which
 * fails if the stage comes back inside or if the miss moves by more than 3
 * minutes.
 */
import { describe, expect, it } from 'vitest';
import { CZ5B_STAGES } from '../src/data/cz5b';
import { WINDOW_FRACTION, predictReentry, tumblingCylinderArea } from '../src/orbit/reentry';
import { elementsFromRecord } from '../src/orbit/omm';
import { ECSS_LEVELS } from '../src/astro/propagate';
import { measuredActivity, type SolarDaily } from '../src/orbit/solar-activity';
import HISTORY from '../src/data/solar-daily.json';

const jdOf = (iso: string): number => Date.parse(iso) / 86400000 + 2440587.5;
const measured = measuredActivity(HISTORY as SolarDaily, null).series;

describe('re-entry prediction (M03)', () => {
  it('takes a tumbling body\'s mean cross-section as a quarter of its surface', () => {
    // a cylinder as long as it is wide: 3πD²/8
    expect(tumblingCylinderArea(2, 2)).toBeCloseTo((3 * Math.PI * 4) / 8, 12);
    // the core stage: 31.7 m × 5.0 m
    expect(tumblingCylinderArea(31.7, 5)).toBeCloseTo(134.3, 1);
  });

  it('gives a window of ±20 % of the time left', () => {
    const s = CZ5B_STAGES[1];
    const p = predictReentry(elementsFromRecord(s.elements), { mass: s.mass, area: tumblingCylinderArea(s.length, s.diameter), cd: 2.2 }, measured);
    const left = p.jd! - p.from;
    expect(p.window![0]).toBeCloseTo(p.jd! - WINDOW_FRACTION * left, 9);
    expect(p.window![1]).toBeCloseTo(p.jd! + WINDOW_FRACTION * left, 9);
    // a stage far higher stays up past a short horizon
    const high = { ...s.elements, MEAN_MOTION: 15.2 };
    expect(predictReentry(elementsFromRecord(high), { mass: s.mass, area: 134.3, cd: 2.2 }, measured, 30).jd).toBeNull();
  });

  /** The stage whose re-entry is outside its window since PA-P: the known miss pinned below. */
  const KNOWN_MISS = 'CZ-5B Y2';

  it.each(CZ5B_STAGES.filter((s) => s.name !== KNOWN_MISS).map((s) => [s.name, s] as const))('%s came down inside the window predicted from its first element set', (_, s) => {
    const p = predictReentry(elementsFromRecord(s.elements), { mass: s.mass, area: tumblingCylinderArea(s.length, s.diameter), cd: 2.2 }, measured);
    const actual = jdOf(s.reentry);
    const msg = `predicted ${((p.jd! - p.from)).toFixed(2)} d, actual ${(actual - p.from).toFixed(2)} d`;
    expect(actual, msg).toBeGreaterThanOrEqual(p.window![0]);
    expect(actual, msg).toBeLessThanOrEqual(p.window![1]);
  });

  it('known miss (PA-P): CZ-5B Y2 came down 17.0 minutes after the end of the window predicted from its first element set', () => {
    // Measured on the frozen source of the signed table (2026-12-04): predicted 8.08373 d, window 6.46698 to 9.70048 d,
    // actual 9.71231 d: 0.01183 d (17.0 minutes) past the window's end; the actual is 1.20146 times the prediction.
    // The test fails if the stage comes back inside its window (the miss is gone: it rejoins the three above), and if
    // the miss has moved by more than 3 minutes from the 17.0 measured, either way.
    expect(CZ5B_STAGES.map((s) => s.name)).toContain(KNOWN_MISS);
    const s = CZ5B_STAGES.find((x) => x.name === KNOWN_MISS)!;
    const p = predictReentry(elementsFromRecord(s.elements), { mass: s.mass, area: tumblingCylinderArea(s.length, s.diameter), cd: 2.2 }, measured);
    const actual = jdOf(s.reentry);
    const msg = `predicted ${((p.jd! - p.from)).toFixed(2)} d, actual ${(actual - p.from).toFixed(2)} d`;
    expect(actual, msg).toBeGreaterThanOrEqual(p.window![0]);
    const lateMinutes = (actual - p.window![1]) * 1440;
    expect(lateMinutes, `known miss (PA-P): ${KNOWN_MISS} after its window's end, minutes: still outside; ${msg}`).toBeGreaterThan(0);
    expect(Math.abs(lateMinutes - 17.0), `known miss (PA-P): ${KNOWN_MISS} after its window's end, minutes: within 3 of the 17.0 measured; ${msg}`).toBeLessThanOrEqual(3);
  });

  it('is nearer the mark with the Sun as measured than with a fixed moderate Sun, on average', () => {
    const err = (activity: typeof measured | typeof ECSS_LEVELS.moderate) => CZ5B_STAGES.reduce((sum, s) => {
      const p = predictReentry(elementsFromRecord(s.elements), { mass: s.mass, area: tumblingCylinderArea(s.length, s.diameter), cd: 2.2 }, activity);
      const actual = jdOf(s.reentry);
      return sum + Math.abs((p.jd! - p.from) / (actual - p.from) - 1);
    }, 0) / CZ5B_STAGES.length;
    // measured: 9.8 % on average; moderate: 25.0 % (PA-P-rerecord-2.md, row 25; 7.2 % and 16.6 % before PA-P)
    expect(err(measured)).toBeLessThan(err(ECSS_LEVELS.moderate));
    // eight re-entry runs (four stages, two Suns): about 3 s alone on four
    // cores, past vitest's 5 s default when the whole suite shares them
  }, 30_000);
});

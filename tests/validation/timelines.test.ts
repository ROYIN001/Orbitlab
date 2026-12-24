/**
 * Twelve flights of ten vehicles in the point-mass model against published
 * launch timelines (docs/VALIDATION.md §3 and §4). Same tolerances, same rule as the
 * Falcon 9 comparison: the rows that disagree are listed by name, and the test
 * fails when the set changes in either direction.
 */
import { describe, expect, it } from 'vitest';
import { flyMission, missionDesignable } from './flight-harness';
import { TIMELINE_REFERENCES } from './reference-data';
import { expectTimelineMeasurements } from './timeline-measurements';
import { formatRows, timelineRows } from './compare';

/** The vehicle's own guidance. W-L head, CI 48849168548 (VALIDATION §10); Ariane 64, PSLV-XL re-recorded on S20-LV's vehicle data. */
const DISAGREEMENTS: Record<string, readonly string[]> = {
  // Soyuz MS-25 agrees on every row since 2026-10-01: its insertion is the
  // flown 200 × 242 km (it went to 200 km circular) and its programme flies the
  // flown heights (docs/VALIDATION.md §3).
  soyuzMs25: [],
  // The missing insertion measurements count as disagreements (W-L).
  progressMs19: ['insertion/perigee', 'insertion/apogee'],
  // Fairing at 182.323 s against 187 ±18.7 s. Both later timings still miss.
  electronNtt: ['seco/time', 'kickSep/time'],
  // its guidance was fitted to the lighter core of before: it falls back after T+463 s, and the app searches for its ascent
  ariane64Va267: ['fairing/altitude', 'coreSep/altitude', 'vinci/altitude'],
  atlasJuno: ['maxQ/time', 'fairing/time'],
  pslvC52: ['glSep/speed', 'alSep/altitude', 'alSep/speed', 'ps1Sep/speed', 'heatShield/time', 'heatShield/speed',
    'ps3Sep/time', 'ps3Sep/altitude', 'ps4Cutoff/time', 'ps4Cutoff/altitude'],
  h3F3: ['meco/altitude', 'stageSep/altitude', 'seli1/altitude', 'seco1/time', 'seco1/altitude'],
  h2aF50: ['srbSep/time', 'seco/time'],
  vegaVV25: ['z40Sep/time', 'fairing/time', 'z9Sep/time'],
  protonT14R: ['maxQ/time'],
  fhArabsat: ['maxQ/time', 'beco/time', 'boosterSep/time', 'meco/time', 'stageSep/time', 'ses1/time', 'fairing/time'],
  angaraF2: [],
};

/** The same flights on the ascent the app searches for (S20-LV): 45 of 58 rows agree, 33 on the vehicles' own guidance. Re-recorded 2026-12-24 for
 * the published boost paths (S20-LV §10): PSLV-C52 has 19 rows of 22 (18 before) and H3 F3 8 of 12 (9 before: its fairing and cut-off times now agree, its heights do not). */
const DESIGNED: Record<string, readonly string[]> = {
  electronNtt: ['seco/time', 'kickSep/time'],
  ariane64Va267: [],
  pslvC52: ['ps3Sep/time', 'ps3Sep/altitude', 'ps4Cutoff/time'],
  h3F3: ['fairing/altitude', 'meco/altitude', 'stageSep/altitude', 'seli1/altitude'],
  h2aF50: ['srbSep/time'],
  vegaVV25: ['z40Sep/time', 'fairing/time', 'z9Sep/time'],
};

describe('published launch timelines (point mass)', () => {
  it('has a disagreement list for every reference and nothing else', () => {
    expect(Object.keys(DISAGREEMENTS).sort()).toEqual(TIMELINE_REFERENCES.map((r) => r.id).sort());
  });

  it.each(TIMELINE_REFERENCES.map((r) => [r.id, r] as const))('%s', { timeout: 60_000 }, (id, ref) => {
    // run on past the cut-off so a separation a few seconds later is recorded
    const flown = flyMission(ref.mission, 'pointMass', { after: ref.after ?? 10 });
    expect(flown.failed).toBe(id === 'ariane64Va267');
    const rows = timelineRows(ref, flown);
    expectTimelineMeasurements(id, rows, flown);
    const disagree = rows.filter((r) => !r.agrees).map((r) => r.key.slice(id.length + 1));
    expect(disagree, `\n${formatRows(rows)}`).toEqual(DISAGREEMENTS[id]);
  });

  it('knows which of them the app searches an ascent for', () => {
    expect(Object.keys(DESIGNED).sort()).toEqual(TIMELINE_REFERENCES.filter((r) => missionDesignable(r.mission)).map((r) => r.id).sort());
  });

  it.each(TIMELINE_REFERENCES.filter((r) => r.id in DESIGNED).map((r) => [r.id, r] as const))('%s, its ascent searched for', { timeout: 300_000 }, (id, ref) => {
    const flown = flyMission(ref.mission, 'pointMass', { after: ref.after ?? 10, designed: true });
    expect(flown.failed).toBe(false);
    const rows = timelineRows(ref, flown);
    expectTimelineMeasurements(id, rows, flown);
    expect(rows.filter((r) => !r.agrees).map((r) => r.key.slice(id.length + 1)), `\n${formatRows(rows)}`).toEqual(DESIGNED[id]);
  });
});

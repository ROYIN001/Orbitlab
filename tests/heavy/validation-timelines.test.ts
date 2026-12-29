/**
 * Fourteen flights of twelve vehicles in the six-DOF model against published
 * launch timelines (docs/VALIDATION.md §3 and §4): the references and tolerances of
 * `tests/validation/timelines.test.ts`, flown in the default flight model.
 * The rows listed below are the measured disagreements; the test fails when
 * the set changes in either direction.
 */
import { describe, expect, it } from 'vitest';
import { flyMission } from '../validation/flight-harness';
import { TIMELINE_REFERENCES } from '../validation/reference-data';
import { formatRows, timelineRows } from '../validation/compare';

/** W-L head, run 49095161356; Electron and Ariane 64 re-measured on S20-LV's vehicle data, Progress MS-19, PSLV-XL and H3 on the ascent plan (2026-12-24), Electron again with its second stage at the thrust of its webcasts (2026-12-28, F7). See VALIDATION §10. */
const DISAGREEMENTS: Record<string, readonly string[]> = {
  // every row agrees since 2026-10-01: the flown insertion, and the stored
  // programme fitted to the two heights (docs/VALIDATION.md §3)
  soyuzMs25: [],
  progressMs19: [],
  electronNtt: [],
  ariane64Va267: [],
  atlasJuno: ['fairing/time'],
  pslvC52: ['glSep/speed', 'alSep/speed', 'ps1Sep/speed', 'heatShield/speed', 'ps2Sep/altitude', 'ps2Sep/speed',
    'ps3Sep/time', 'ps3Sep/altitude', 'ps3Sep/speed', 'ps4Cutoff/time', 'ps4Cutoff/altitude'],
  h3F3: ['fairing/time', 'meco/altitude', 'stageSep/altitude', 'seli1/altitude', 'seco1/time', 'seco1/altitude'],
  h2aF50: ['srbSep/time', 'seco/time'],
  vegaVV25: ['fairing/time'],
  protonT14R: ['maxQ/time'],
  fhArabsat: ['maxQ/time', 'beco/time', 'boosterSep/time', 'meco/time', 'stageSep/time', 'ses1/time', 'fairing/time'],
  angaraF2: [],
  // known misses, the same as in the point mass (docs/VALIDATION.md §4, F22)
  soyuzSt27: ['fairing/time', 'fregatCutoff/time', 'insertion/perigee', 'insertion/apogee'],
  soyuzSt29: ['fregatCutoff/time', 'insertion/perigee', 'insertion/apogee'],
};

describe('published launch timelines (six-DOF)', () => {
  it('has a disagreement list for every reference and nothing else', () => {
    expect(Object.keys(DISAGREEMENTS).sort()).toEqual(TIMELINE_REFERENCES.map((r) => r.id).sort());
  });

  it.each(TIMELINE_REFERENCES.map((r) => [r.id, r] as const))('%s', { timeout: 900_000 }, (id, ref) => {
    const flown = flyMission(ref.mission, 'sixDof', { after: ref.after ?? 10, until: ref.until });
    expect(flown.failed).toBe(false);
    const rows = timelineRows(ref, flown);
    expect(rows.filter((r) => !Number.isFinite(r.model))).toEqual([]);
    const disagree = rows.filter((r) => !r.agrees).map((r) => r.key.slice(id.length + 1));
    expect(disagree, `\n${formatRows(rows)}`).toEqual(DISAGREEMENTS[id]);
  });
});

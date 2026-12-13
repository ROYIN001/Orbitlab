import { expect } from 'vitest';
import type { Row } from './compare';
import type { FlownMission } from './flight-harness';

/** Only the two Progress insertion measurements are absent. They remain
 * gross disagreements in the row counts, independently of this check. */
export function expectTimelineMeasurements(id: string, rows: Row[], flown: FlownMission): void {
  const missing = rows.filter((r) => !Number.isFinite(r.model));
  if (id !== 'progressMs19') {
    expect(missing).toEqual([]);
    return;
  }
  expect(missing.map((r) => r.key)).toEqual(['progressMs19/insertion/perigee', 'progressMs19/insertion/apogee']);
  for (const r of missing) {
    expect(r.model).toBeNaN();
    expect(r.gross).toBe(true);
  }
  const low = flown.events.find((e) => e.key === 'evt.lowPerigee');
  expect(low?.params?.pe).toBe(flown.model === 'pointMass' ? 131 : 120);
  expect(flown.eventTime('evt.payloadSep')).toBeDefined();
  expect(flown.eventTime('evt.parkingOrbit')).toBeUndefined();
  expect(flown.eventTime('evt.targetOrbit')).toBeUndefined();
}

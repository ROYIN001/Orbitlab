/**
 * The Build section's stage-by-stage figures (src/design/stage-table.ts):
 * the budget core's phases gathered under their stages, nothing lost and
 * nothing added. Each stage's figures are the budget core's own
 * (tests/design-budget.test.ts holds those to the rocket equation). The one
 * tolerance, fixed before the first run: a stage's Δv, the sum of its
 * phases, added in another grouping than the core's total, to 1e-9 relative.
 */
import { describe, expect, it } from 'vitest';
import { VEHICLES, vehicleById } from '../src/data/vehicles';
import { vehicleFigures } from '../src/design/budget';
import { WATCH_PAYLOAD_SHARE, stageRows, stageTable, throttledCore, watchPayload } from '../src/design/stage-table';

describe('the stage table', () => {
  it('works at half the rated LEO payload, as the fleet tests fly', () => {
    expect(WATCH_PAYLOAD_SHARE).toBe(0.5);
    for (const v of VEHICLES) expect(watchPayload(v)).toBe(v.payloadLEO / 2);
  });

  for (const v of VEHICLES) {
    it(`${v.id}: one row per stage, the phases all there, in order`, () => {
      const payload = watchPayload(v);
      const fig = vehicleFigures(v, payload);
      const table = stageTable(v, payload);
      expect(table.rows.map((r) => r.stageId)).toEqual(v.stages.filter((s) => !s.isSpacecraft).map((s) => s.id));
      expect(table.rows.flatMap((r) => r.phases)).toEqual(fig.phases);
      let sum = 0;
      for (const r of table.rows) {
        const s = fig.stages[r.stageIndex];
        expect(r).toMatchObject({ twIgnition: s.twIgnition, ignitionMass: s.ignitionMass, structuralRatio: s.structuralRatio, propellantFraction: s.propellantFraction, boosters: s.boosters });
        expect(r.phases.every((p) => p.stageIndex === r.stageIndex)).toBe(true);
        sum += r.dv;
      }
      expect(Math.abs(sum - table.totalDv) / table.totalDv).toBeLessThanOrEqual(1e-9);
      expect(table).toMatchObject({ totalDv: fig.totalDv, liftoffMass: fig.liftoffMass, liftoffTW: fig.liftoffTW, payloadKg: payload, payloadFraction: fig.payloadFraction });
    });
  }

  it('names the cores that are throttled down beside their strap-ons, and gives them what they burn alone', () => {
    // the shares are the data's own (src/data/vehicles.ts); every other row has none
    const found = VEHICLES.flatMap((v) => stageTable(v, watchPayload(v)).rows
      .map((r) => ({ id: v.id, stage: r.stageIndex, share: throttledCore(v, r), core: r.phases.find((p) => p.phase === 'core') })))
      .filter((f) => f.share !== null);
    expect(found.map(({ id, stage, share }) => [id, stage, share])).toEqual([['angaraa5', 0, 0.3], ['angaraa5leo', 0, 0.3], ['falconheavy', 0, 0.55]]);
    // by hand: Angara's core flows 630 kg/s at full thrust, so 46.5 s, a 7 s ramp to 30 % and the rest of its
    // strap-ons' 204.4 s at 30 % (96.3 s of full flow) take 60.7 t of its 128.6 t, and 67.9 t last 107.7 s;
    // Falcon Heavy's flows 2,697 kg/s: 20 s, then 132.3 s at 55 % (92.8 s) take 250.3 t of 409.0 t, and the rest lasts 58.8 s
    expect(found.map((f) => Math.round(f.core!.burnTime))).toEqual([108, 108, 59]);
    for (const f of found) expect(f.core!.dv).toBeGreaterThan(1000);
  });

  it('splits a strap-on stage into its parallel phase and the core alone', () => {
    const [first, second] = stageRows(vehicleFigures(vehicleById('soyuz21a'), 3715));
    expect(first.phases.map((p) => p.phase)).toEqual(['parallel', 'core']);
    expect(first.boosters).toEqual([expect.objectContaining({ id: 'blokBVGD', count: 4 })]);
    expect(second.phases.map((p) => p.phase)).toEqual(['serial']);
    expect(second.boosters).toEqual([]);
  });
});

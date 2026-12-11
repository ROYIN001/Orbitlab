/**
 * `astro-wl: the nozzle law` (plan S20-WL, Task 1; Task 2, item 6: src/physics/nozzle.ts and src/data/nozzles.ts, ported
 * from the ledger with Raptor 2's exit area from the FAA, answer 11.ก).
 *   - `engineThrustAt` within 1e-4 relative of an evaluation of the published formulas (the isentropic area-Mach relation,
 *     Schmucker's separation criterion, the wall factor by the rule of DECISIONS 2026-10-18, "7.") for every engine of
 *     src/data/parts.ts, at sea level (101,325 Pa) at level 1 and at the minimum throttle, and in vacuum at level 1:
 *     tests/fixtures/astro/wl/nozzle.json, written by make_nozzle.py in mpmath from the ledger's records (ε, γ, p_c, the exit
 *     diameters) copied as data. Pre-check B section 1: the ledger's law 3.52e-5 at worst (L-2-5, separated).
 *   - Raptor 2: `engineExitArea` within 5e-5 m² of 1.3406 m² (the FAA radius, 25.718 in, gives 1.3405768 m²), with
 *     `NOZZLE_SOURCES` naming the FAA; `engineThrustAt` at 101,325 Pa and level 1 within 10 N of 2,364,166.06 N, which is
 *     F_vac - p0 A_e, since rule 7 keeps that point attached (a diameter copied as 1.306 m moves it 99 N).
 *   - A non-finite input (ruled at Task 2's gate, the interface amended under `engineThrustAt`): for Merlin 1D (exit implied
 *     by its thrust pair), Raptor 2 (exit given), Merlin Vacuum (vacuum-only) and GEM-63 (a solid), `engineThrustAt` with
 *     p in turn NaN, +∞ and −∞ at level 1, and level in turn NaN, +∞ and −∞ at 101,325 Pa, returns NaN and does not throw,
 *     where the same calls with the ordinary values return a finite number.
 * The functions are read from src/physics/nozzle.ts and the data from src/data/nozzles.ts, as the ledger's
 * tests/nozzle-law.test.ts reads them. It fails today: the modules do not exist yet.
 */
import { describe, expect, it } from 'vitest';
import { engineExitArea, engineThrustAt } from '../src/physics/nozzle';
import { NOZZLE_SOURCES } from '../src/data/nozzles';
import { ENGINE_PARTS, engineSpec } from '../src/data/parts';
import type { EngineSpec } from '../src/types';

interface Row {
  name: string; id: string; inputs: Record<string, number>; minThrottle: number;
  seaLevel: number; seaLevelMinThrottle: number; vacuum: number;
}
const NOZZLE = Object.values(import.meta.glob('./fixtures/astro/wl/nozzle.json', { import: 'default', eager: true }) as Record<string, { p0: number; rows: Row[]; raptor2: { seaLevel: number } }>)[0];
const ROWS = NOZZLE.rows as Row[];
const P0 = 101325;

describe('astro-wl: the nozzle law', () => {
  it('gives the published law\'s thrust within 1e-4 for every engine of the catalogue, at sea level, at its minimum throttle and in vacuum', () => {
    expect(NOZZLE.p0).toBe(P0);
    expect(ROWS.map((r) => r.id).sort()).toEqual(ENGINE_PARTS.map((p) => p.id).sort());
    const misses: string[] = [];
    let worst = 0;
    for (const part of ENGINE_PARTS) {
      const row = ROWS.find((r) => r.id === part.id)!;
      const e: EngineSpec = engineSpec(part, 1);
      // the catalogue's inputs the reference was evaluated from are today's
      expect(row.name).toBe(e.name);
      for (const [k, v] of Object.entries(row.inputs)) expect(e[k as 'thrustVac' | 'thrustSL'], `${e.name} ${k}`).toBe(v);
      expect(e.minThrottle ?? 1, e.name).toBe(row.minThrottle);
      for (const [label, p, level, want] of [
        ['sea level, level 1', P0, 1, row.seaLevel], ['sea level, minimum throttle', P0, row.minThrottle, row.seaLevelMinThrottle],
        ['vacuum, level 1', 0, 1, row.vacuum],
      ] as const) {
        expect(want, `${e.name} ${label}`).toBeGreaterThan(0);
        const got: number = engineThrustAt(e, p, level);
        const rel = Math.abs(got - want) / want;
        worst = Math.max(worst, rel);
        if (!(rel <= 1e-4)) misses.push(`${e.name}, ${label}: ${got} N against ${want} N (${rel.toExponential(2)})`);
      }
    }
    expect(misses, `worst ${worst.toExponential(2)}`).toEqual([]);
  });

  it('flies Raptor 2 on the FAA\'s exit area, and its sea-level thrust is F_vac - p0 A_e', () => {
    const e = engineSpec(ENGINE_PARTS.find((p) => p.name === 'Raptor 2')!, 1);
    expect(Math.abs(engineExitArea(e) - 1.3406)).toBeLessThanOrEqual(5e-5);
    expect(JSON.stringify(NOZZLE_SOURCES['Raptor 2'])).toMatch(/FAA/);
    expect(Math.abs(engineThrustAt(e, P0, 1) - 2364166.06)).toBeLessThanOrEqual(10);
    // the fixture's own figure, for the record: the closed form from the FAA radius
    expect(Math.abs(NOZZLE.raptor2.seaLevel - 2364166.06)).toBeLessThan(0.01);
  });

  it('gives NaN for a non-finite pressure or level, and does not throw (ruled at Task 2\'s gate)', () => {
    // one engine of each kind the law evaluates, the kind read from the fixture's record of it
    const KINDS = [
      ['Merlin 1D', 'pair', false], ['Raptor 2', 'diameter', false],
      ['Merlin Vacuum', 'area ratio and chamber pressure', true], ['GEM-63', 'pair', false],
    ] as const;
    const BAD = [NaN, Infinity, -Infinity];
    for (const [name, basis, vacuumOnly] of KINDS) {
      const row = ROWS.find((r) => r.name === name)! as Row & { vacuumOnly: boolean; family: string; geometry: { basis: string } };
      expect(row.geometry.basis, name).toBe(basis);
      expect(row.vacuumOnly, name).toBe(vacuumOnly);
      if (name === 'GEM-63') expect(row.family).toBe('solid');
      const e: EngineSpec = engineSpec(ENGINE_PARTS.find((p) => p.name === name)!, 1);
      // the ordinary values give a number, so a NaN below is the input's
      expect(Number.isFinite(engineThrustAt(e, P0, 1)), `${name} at ${P0} Pa, level 1`).toBe(true);
      for (const bad of BAD) {
        let got = 0;
        expect(() => { got = engineThrustAt(e, bad, 1); }, `${name}, p ${bad}`).not.toThrow();
        expect(got, `${name}, p ${bad}, level 1`).toBeNaN();
        expect(() => { got = engineThrustAt(e, P0, bad); }, `${name}, level ${bad}`).not.toThrow();
        expect(got, `${name}, ${P0} Pa, level ${bad}`).toBeNaN();
      }
    }
  });
});

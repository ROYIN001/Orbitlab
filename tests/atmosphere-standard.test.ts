/**
 * The atmosphere of src/physics/atmosphere.ts against the U.S. Standard Atmosphere 1976 from 0 to 86 km (S20 audit
 * follow-up, item I7). The reference is tests/fixtures/astro/atmosphere/ussa76.json, written by make_ussa76.py from the
 * standard's defining equations without reading the app's code; the script checks itself against the standard's printed
 * layer-base temperatures and pressures before it writes. Rows: every kilometre of geometric height from 0 to 86, and
 * the seven layer bases (at their geometric heights).
 *
 * Bounds, fixed before the app was run (the plan, section 2): temperature 0.01 K; pressure and density 1e-4 relative.
 */
import { describe, expect, it } from 'vitest';
import { atmosphere } from '../src/physics/atmosphere';
import ussa76 from './fixtures/astro/atmosphere/ussa76.json';

interface Row { label: string; z_m: number; h_m: number; TM_K: number; p_Pa: number; rho_kgm3: number; Tkin_K: number }
const fixture = ussa76 as { generator: string; rows: Row[] };

const T_BOUND = 0.01;
const REL_BOUND = 1e-4;

describe('atmosphere against the U.S. Standard Atmosphere 1976', () => {
  it('the fixture names its generator and holds 87 kilometres and 7 layer bases', () => {
    expect(fixture.generator).toBe('tests/fixtures/astro/atmosphere/make_ussa76.py');
    expect(fixture.rows.filter((r) => r.label === 'km')).toHaveLength(87);
    expect(fixture.rows.filter((r) => r.label === 'base')).toHaveLength(7);
  });

  it('the layer bases of the fixture are the standard\'s printed ones', () => {
    // 288.15, 216.65, 216.65, 228.65, 270.65, 270.65, 214.65 K; 101325, 22632.1, 5474.89, 868.019, 110.906, 66.9389,
    // 3.95642 Pa, at geopotential 0, 11, 20, 32, 47, 51, 71 km
    const bases = fixture.rows.filter((r) => r.label === 'base');
    const t = [288.15, 216.65, 216.65, 228.65, 270.65, 270.65, 214.65];
    const p = [101325, 22632.1, 5474.89, 868.019, 110.906, 66.9389, 3.95642];
    const half = [0.5, 0.05, 0.005, 0.0005, 0.0005, 0.00005, 0.000005];   // half a unit of the last printed digit
    const h = [0, 11000, 20000, 32000, 47000, 51000, 71000];
    bases.forEach((r, i) => {
      expect(r.h_m, `base ${i} height`).toBe(h[i]);
      expect(r.TM_K, `base ${i} T`).toBeCloseTo(t[i], 9);
      expect(Math.abs(r.p_Pa - p[i]), `base ${i} p`).toBeLessThanOrEqual(half[i]);
    });
  });

  for (const label of ['km', 'base'] as const) {
    it(`${label === 'km' ? 'every kilometre of geometric height, 0 to 86 km' : 'the seven layer bases'}: molecular-scale T within ${T_BOUND} K, p and rho within ${REL_BOUND} relative`, () => {
      let worstT = 0, worstP = 0, worstRho = 0;
      for (const r of fixture.rows.filter((x) => x.label === label)) {
        const a = atmosphere(r.z_m);
        const at = `z = ${r.z_m} m`;
        const dT = Math.abs(a.T - r.TM_K), dP = Math.abs(a.p / r.p_Pa - 1), dRho = Math.abs(a.rho / r.rho_kgm3 - 1);
        worstT = Math.max(worstT, dT); worstP = Math.max(worstP, dP); worstRho = Math.max(worstRho, dRho);
        expect(dT, `${at}: difference from the molecular-scale temperature, K`).toBeLessThanOrEqual(T_BOUND);
        expect(dP, `${at}: pressure relative difference`).toBeLessThanOrEqual(REL_BOUND);
        expect(dRho, `${at}: density relative difference`).toBeLessThanOrEqual(REL_BOUND);
      }
      console.log(`PA-T I7 ${label}: worst T ${worstT} K, p ${worstP}, rho ${worstRho}`);
    });
  }

  it('the temperature agrees with the kinetic temperature within 0.01 K from 0 to 81 km', () => {
    // from 80 km the standard's kinetic temperature is the molecular-scale one times M / M0 (its Table 8)
    for (const r of fixture.rows.filter((x) => x.label === 'km' && x.z_m <= 81000)) {
      expect(Math.abs(atmosphere(r.z_m).T - r.Tkin_K), `z = ${r.z_m} m`).toBeLessThanOrEqual(T_BOUND);
    }
  });

  it('known miss (PA-T): the temperature returned from 82 to 86 km is the molecular-scale one', () => {
    // The app's T equals the molecular-scale temperature (case above) and so exceeds the kinetic temperature of the
    // standard's Table 8 by the amounts measured 2026-12-02: 0.0115, 0.0251, 0.0408, 0.0578, 0.0787 K at 82 to 86 km.
    // Pinned in narrow bands so that a later fix is seen; the fix replaces this case by the 0.01 K bound to 86 km.
    const bands: [number, number, number][] = [[82000, 0.010, 0.013], [83000, 0.023, 0.027], [84000, 0.038, 0.044], [85000, 0.055, 0.061], [86000, 0.076, 0.082]];
    for (const [z, lo, hi] of bands) {
      const row = fixture.rows.find((x) => x.label === 'km' && x.z_m === z)!;
      const excess = atmosphere(z).T - row.Tkin_K;
      expect(excess, `z = ${z} m: T above the kinetic temperature, K`).toBeGreaterThan(lo);
      expect(excess, `z = ${z} m: T above the kinetic temperature, K`).toBeLessThan(hi);
    }
  });
});

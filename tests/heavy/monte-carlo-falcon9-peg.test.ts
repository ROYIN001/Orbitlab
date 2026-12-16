import { describe } from 'vitest';
import { monteCarloSet } from './monte-carlo-matrix';

// Recorded 2026-12-16 (seed 1), with the load relief's limit the trim torque's alone below Mach 0.3 (PR #326;
// docs/development/reports/kick-recovery-cause.md §6.7, the table the owner signed): 40/40 in orbit, 40 on target,
// none lost; on target (3σ): perigee 499.66 ± 1.02 km, apogee 501.48 ± 0.85 km, inclination 28.6154° ± 0.0017°.
// The four losses and three off-plane runs below were the relief turning the nose into a wind above about 11 m/s.
// Recorded 2026-09-25 (seed 1): as the standard guidance, 36/40 in orbit, 33 on target; lost 4 (evt.structuralFailure,
// runs 21, 23, 25, 34); in orbit off target 3 (runs 13, 35, 36). G05, known issues 1 and 4.
describe('Monte Carlo insertion accuracy (roadmap G05)', () => monteCarloSet({
  vehicle: 'falcon9', law: 'peg', runs: 40, maxLost: 0, maxShort: 0, minOnTarget: 40,
  bands: { perigeeKm: 2, apogeeKm: 2.5, inclinationDeg: 0.01 },
}));

import { describe } from 'vitest';
import { monteCarloSet } from './monte-carlo-matrix';

// Recorded 2026-12-16 (seed 1), with the load relief's limit the trim torque's alone below Mach 0.3 (PR #326;
// docs/development/reports/kick-recovery-cause.md §6.7, the table the owner signed): 29/30 in orbit and on target; lost 1,
// run 20 (evt.aeroBreakup, after Mach 0.3); on target (3σ): perigee 496.52 ± 7.07 km, apogee 503.45 ± 7.13 km,
// inclination 51.6050° ± 0.0170°. Before it, on main after W-L: 26/30, lost 4 (runs 1, 16, 20, 23).
// Recorded 2026-09-25 (seed 1): 24/30 in orbit and on target; lost 6: evt.aeroBreakup (q·α, runs 1, 20, 23) and
// evt.outOfPropellant (runs 12, 16, 25). G05, known issues 2 and 3.
describe('Monte Carlo insertion accuracy (roadmap G05)', () => monteCarloSet({
  vehicle: 'soyuz21b', law: 'standard', runs: 30, maxLost: 1, maxShort: 0, minOnTarget: 29,
  bands: { perigeeKm: 8, apogeeKm: 8, inclinationDeg: 0.03 },
}));

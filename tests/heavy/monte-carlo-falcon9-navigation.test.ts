import { describe } from 'vitest';
import { monteCarloSet } from './monte-carlo-matrix';

// Recorded 2026-12-16 (seed 1), with the load relief's limit the trim torque's alone below Mach 0.3 (PR #326;
// docs/development/reports/kick-recovery-cause.md §6.7, the table the owner signed): 20/20 in orbit, 20 on target, none
// lost; on target (3σ): perigee 499.72 ± 1.02 km, apogee 501.44 ± 0.60 km, inclination 28.6153° ± 0.0018°. Run 11's kick
// ends on its own end test and its named miss of the inclination band is gone; run 13, off target since 2026-09-25,
// reaches its target.
// Measured 2026-12-16 (seed 1), with the six-DOF kick ending at the gravity turn's hand-over (the kick hand-over
// task): 20/20 in orbit, 19 on target, lost 0, short 0; run 13 in orbit off target (200.0 × 500.6 km, 29.719°). On
// target: perigee 3σ 1.148 km (bias −0.273), apogee 3σ 0.676 km (bias +1.397), inclination 3σ 0.0280° (bias +0.0053°),
// outside its 0.01° band from run 11 alone: run 11 at 28.6558°, the other 18 at 28.6146° to 28.6161°, 3σ without it
// 0.0017°. The band is kept and run 11 named as its miss (the owner's answer, 2026-12-16). Before the hand-over (W-L,
// group (e) on) run 11 stayed in its kick and was lost, evt.outOfPropellant.
// Recorded 2026-09-25 (seed 1), after G02's jet deadband: 20/20 in orbit, 19 on target (run 13: the plane not
// corrected, G05 known issue 4). Before it, 0 on target (known issue 5).
describe('Monte Carlo insertion accuracy (roadmap G05)', () => monteCarloSet({
  vehicle: 'falcon9', law: 'peg', runs: 20, navigation: { grade: 'tactical' }, maxLost: 0, maxShort: 0, minOnTarget: 20,
  bands: { perigeeKm: 2, apogeeKm: 2.5, inclinationDeg: 0.01 },
}));

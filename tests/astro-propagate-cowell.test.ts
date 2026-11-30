/**
 * W-O's propagator, its Cowell core (`propagateCowell` of src/astro/propagate), against PF-16's reference
 * trajectories (tests/fixtures/astro/trajectories/, Orekit 13.1.9) and against the base's own Kepler step.
 * The cases and bounds are those of docs/development/plan/S20-WO.md, section 7, Task 1, "The cases", written before
 * the module existed:
 *
 * - levels A to D on the six orbits, and the usable rows E and G: from the reference's epoch state, with the
 *   reference's constants and Earth orientation, the end of the span within the row's position and velocity bounds
 *   of PF-16-trajectories.md, "The bounds", and every stored hour within the row's position bound (hourly velocity is
 *   not asserted: S20-WO §2e). Rows E of `station` and `transfer` and rows F are run and printed, not asserted
 *   (PF-16: not usable as they stand);
 * - the shadow against Orekit's eclipse detectors (PF-16's report, the table after "The generator runs level E once
 *   more"): crossings exactly, penumbra and umbra totals within 1 s, the lighting at the epoch;
 * - the shadow's edges located and stepped on: `geostationary` E at 1e-13 and 1e-14 within 1e-3 m;
 * - the interpolated time-only environment against the exact one: within 1e-4 m;
 * - the re-entry stop: located to 1e-7 s, so the state there is 60 km ± 1 m above 6,378,137 m
 *   (pre-check: tests/fixtures/astro/evidence/wo-eg/reentry.mjs);
 * - two-body against `keplerUniversal` with the field's GM.
 *
 * Metres, metres per second, seconds; dates in two parts (UTC).
 */
import { describe, expect, it } from 'vitest';
import { propagateCowell } from '../src/astro/propagate';
import { keplerUniversal } from '../src/astro/base/kepler';
import { EGM2008_20 } from '../src/astro/base/egm2008-20';
import type { State } from '../src/astro/base/frames';
import {
  BOUNDS, ORBITS, REFERENCE_CONSTANTS, bodyOf, dist, levelForces, norm, orbit, referenceEop, stateOf, statesOf, timesOf,
  type Constants, type CowellRun, type Forces, type Level, type Trajectory,
} from './fixtures/astro/propagate/pf16-cases';

interface RunOptions { tolerance?: number; environment?: 'interpolated' | 'exact'; constants?: Constants }

/** One PF-16 run, made once per set of options and kept for the cases that read it again. */
const made = new Map<string, CowellRun>();
function pf16(o: Trajectory, level: Level, opt: RunOptions = {}): CowellRun {
  const key = JSON.stringify([o.name, level, opt.tolerance ?? null, opt.environment ?? null, opt.constants ?? null]);
  const seen = made.get(key);
  if (seen) return seen;
  const s0 = stateOf(statesOf(o, level)[0]);
  const forces: Forces = levelForces(o, level);
  const run: CowellRun = propagateCowell(s0.r, s0.v, o.epoch.utcJd, {
    forces, body: bodyOf(o), constants: opt.constants ?? REFERENCE_CONSTANTS, eop: referenceEop, times: timesOf(o),
    ...(opt.tolerance === undefined ? {} : { tolerance: opt.tolerance }),
    ...(opt.environment === undefined ? {} : { environment: opt.environment }),
  });
  made.set(key, run);
  return run;
}

interface Miss { drEnd: number; dvEnd: number; hourlyDr: number; hourOfHourlyDr: number }
function against(run: CowellRun, ref: number[][]): Miss {
  expect(run.states, 'one state for each stored time').toHaveLength(ref.length);
  let hourlyDr = 0, hourOfHourlyDr = 0;
  ref.forEach((s, k) => {
    const d = dist(run.states[k].r, stateOf(s).r);
    if (d > hourlyDr) { hourlyDr = d; hourOfHourlyDr = k; }
  });
  const end = stateOf(ref[ref.length - 1]), got = run.states[run.states.length - 1];
  return { drEnd: dist(got.r, end.r), dvEnd: dist(got.v, end.v), hourlyDr, hourOfHourlyDr };
}

function holdRow(o: Trajectory, level: Level): void {
  const [bR, bV] = BOUNDS[o.name][level]!;
  const run = pf16(o, level);
  const m = against(run, statesOf(o, level));
  const what = `${o.name} ${level}`;
  console.log(`${what.padEnd(18)} end ${m.drEnd.toExponential(3)} m (${(m.drEnd / bR).toFixed(3)}), ${m.dvEnd.toExponential(3)} m/s (${(m.dvEnd / bV).toFixed(3)}); hourly ${m.hourlyDr.toExponential(3)} m at ${m.hourOfHourlyDr} h (${(m.hourlyDr / bR).toFixed(3)}); ${run.steps} steps`);
  expect(m.drEnd, `${what}: end position`).toBeLessThanOrEqual(bR);
  expect(m.dvEnd, `${what}: end velocity`).toBeLessThanOrEqual(bV);
  expect(m.hourlyDr, `${what}: position at hour ${m.hourOfHourlyDr}`).toBeLessThanOrEqual(bR);
}

/** The time in the penumbra (in the shadow but not in the umbra) and in the umbra, from the epoch to the span's end. */
function shadowTotals(run: CowellRun, span: number): { penumbraCrossings: number; penumbra: number; umbra: number } {
  let inShadow = run.initialLighting !== 'sun', inUmbra = run.initialLighting === 'umbra';
  let shadowSince = 0, umbraSince = 0, shadow = 0, umbra = 0, penumbraCrossings = 0;
  const events = [...run.shadowEvents].sort((p, q) => p.t - q.t);
  for (const e of events) {
    if (e.kind === 'penumbra-in') { penumbraCrossings++; inShadow = true; shadowSince = e.t; }
    else if (e.kind === 'penumbra-out') { penumbraCrossings++; if (inShadow) shadow += e.t - shadowSince; inShadow = false; }
    else if (e.kind === 'umbra-in') { inUmbra = true; umbraSince = e.t; }
    else { if (inUmbra) umbra += e.t - umbraSince; inUmbra = false; }
  }
  if (inShadow) shadow += span - shadowSince;
  if (inUmbra) umbra += span - umbraSince;
  return { penumbraCrossings, penumbra: shadow - umbra, umbra };
}

describe('W-O propagator, Cowell core, against PF-16 (S20-WO §7, Task 1)', () => {
  it('cowell: PF-16 levels A to D', { timeout: 600_000 }, () => {
    let rows = 0;
    for (const o of ORBITS) for (const level of ['A', 'B', 'C', 'D'] as const) { holdRow(o, level); rows++; }
    expect(rows).toBe(24);
  });

  it('cowell: PF-16 levels E and G', { timeout: 600_000 }, () => {
    const asserted: [string, Level][] = [['sun-synchronous', 'E'], ['gps', 'E'], ['geostationary', 'E'], ['molniya', 'E'], ['station', 'G'], ['transfer', 'G']];
    for (const [name, level] of asserted) holdRow(orbit(name), level);
    // not usable as they stand (PF-16): run and printed, not asserted
    for (const [name, level] of [['station', 'E'], ['transfer', 'E'], ['station', 'F'], ['transfer', 'F']] as [string, Level][]) {
      const o = orbit(name), [bR, bV] = BOUNDS[name][level]!;
      const m = against(pf16(o, level), statesOf(o, level));
      console.log(`${`${name} ${level}`.padEnd(18)} (printed, not asserted) end ${m.drEnd.toExponential(3)} m (${(m.drEnd / bR).toFixed(3)}), ${m.dvEnd.toExponential(3)} m/s (${(m.dvEnd / bV).toFixed(3)}); hourly ${m.hourlyDr.toExponential(3)} m (${(m.hourlyDr / bR).toFixed(3)})`);
    }
  });

  it("cowell: the shadow is the reference's", { timeout: 600_000 }, () => {
    // Orekit's figures: PF-16-trajectories.md, the table after "The generator runs level E once more" (0.1 s there)
    const OREKIT = {
      station: { crossings: 32, penumbra: 273.5, umbra: 34099.5, initial: 'sun' },
      geostationary: { crossings: 6, penumbra: 774.1, umbra: 12086.5, initial: 'sun' },
      transfer: { crossings: 9, penumbra: 51.3, umbra: 6072.2, initial: 'umbra' },
    } as const;
    for (const [name, want] of Object.entries(OREKIT)) {
      const o = orbit(name);
      const run = pf16(o, 'E');
      const got = shadowTotals(run, o.spanDays * 86400);
      console.log(`${name.padEnd(14)} ${got.penumbraCrossings} penumbra crossings (Orekit ${want.crossings}); penumbra ${got.penumbra.toFixed(3)} s (${want.penumbra}), umbra ${got.umbra.toFixed(3)} s (${want.umbra}); at the epoch '${run.initialLighting}'`);
      expect(got.penumbraCrossings, `${name}: penumbra crossings`).toBe(want.crossings);
      expect(Math.abs(got.penumbra - want.penumbra), `${name}: time in the penumbra`).toBeLessThanOrEqual(1);
      expect(Math.abs(got.umbra - want.umbra), `${name}: time in the umbra`).toBeLessThanOrEqual(1);
      expect(run.initialLighting, `${name}: lighting at the epoch`).toBe(want.initial);
    }
  });

  it("cowell: the shadow's edges are stepped on", { timeout: 600_000 }, () => {
    const o = orbit('geostationary');
    const a = pf16(o, 'E', { tolerance: 1e-13 }), b = pf16(o, 'E', { tolerance: 1e-14 });
    const d = dist(a.states[a.states.length - 1].r, b.states[b.states.length - 1].r);
    console.log(`geostationary E, end positions at 1e-13 and 1e-14: ${d.toExponential(3)} m apart (${a.steps} and ${b.steps} steps)`);
    expect(d).toBeLessThanOrEqual(1e-3);
  });

  it('cowell: the interpolated environment', { timeout: 600_000 }, () => {
    for (const name of ['station', 'geostationary']) {
      const o = orbit(name);
      const a = pf16(o, 'D', { environment: 'interpolated' }), b = pf16(o, 'D', { environment: 'exact' });
      const d = dist(a.states[a.states.length - 1].r, b.states[b.states.length - 1].r);
      console.log(`${name} D, end positions with the environment interpolated and exact: ${d.toExponential(3)} m apart`);
      expect(d, name).toBeLessThanOrEqual(1e-4);
    }
  });

  it('cowell: the re-entry stop', { timeout: 600_000 }, () => {
    const o = orbit('station');
    const s0 = stateOf(statesOf(o, 'A')[0]);
    // level G's forces with a thick exponential atmosphere: about 100 km a day at the start
    const forces: Forces = { ...levelForces(o, 'G'), drag: { model: 'exponential', rho0: 1e-9, h0: 400e3, scaleHeight: 60e3 } };
    const common = { forces, body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop };
    const days30 = Array.from({ length: 30 * 24 + 1 }, (_, k) => k * 3600);
    const down: CowellRun = propagateCowell(s0.r, s0.v, o.epoch.utcJd, { ...common, times: days30, stop: 'reentry' });
    expect(down.lifetime, 'comes down within 30 days').not.toBeNull();
    const lifetime = down.lifetime!;
    const again: CowellRun = propagateCowell(s0.r, s0.v, o.epoch.utcJd, { ...common, times: [0, lifetime], stop: 'none' });
    expect(again.states).toHaveLength(2);
    const h = norm(again.states[1].r) - 6378137;
    console.log(`station, rho0 1e-9 kg/m^3: lifetime ${lifetime.toFixed(4)} s (${(lifetime / 86400).toFixed(5)} d; the pre-check found 66964.2975 s); the state at it, run again without the stop: ${h.toFixed(6)} m above 6378137 m; downState ${down.downState ? (norm(down.downState.r) - 6378137).toFixed(6) : 'null'} m`);
    expect(Math.abs(h - 60e3)).toBeLessThanOrEqual(1);
  });

  it('cowell: two-body is Kepler', { timeout: 600_000 }, () => {
    const GM = EGM2008_20.gm;
    for (const o of ORBITS) {
      const run = pf16(o, 'A');
      const times = timesOf(o);
      const s0: State = stateOf(statesOf(o, 'A')[0]);
      expect(run.states).toHaveLength(times.length);
      let worst = 0;
      times.forEach((t, k) => {
        const want = keplerUniversal(s0, t, GM);
        const d = dist(run.states[k].r, want.r);
        worst = Math.max(worst, d);
        expect(d, `${o.name} at ${k} h, position`).toBeLessThanOrEqual(3e-3);
      });
      const end = keplerUniversal(s0, times[times.length - 1], GM), got = run.states[run.states.length - 1];
      const dr = dist(got.r, end.r), dv = dist(got.v, end.v);
      console.log(`${o.name.padEnd(16)} level A against Kepler: end ${dr.toExponential(3)} m, ${dv.toExponential(3)} m/s; hourly at most ${worst.toExponential(3)} m`);
      expect(dr, `${o.name}: end position`).toBeLessThanOrEqual(1e-3);
      expect(dv, `${o.name}: end velocity`).toBeLessThanOrEqual(1e-6);
    }
  });
});

/**
 * W-O's propagator: a test written with a fix found in review (docs/development/reports/W-O-task2.md, "The second
 * fix round"), through the public interface of src/astro/propagate.
 *
 * - The re-entry edge within 1e-6 s of a step's start (the first step's, here: the run starts 1e-5 m above the
 *   line, falling at 100 m/s, so the edge is about 1e-7 s after the epoch). The core takes that step as it is and
 *   ends at the edge. A state asked for before the edge is formed there; when `onState` returns false for it, the
 *   run ends at that state, as everywhere else: the satellite has not come down, so `lifetime` and `downState` are
 *   null.
 * - A start below the re-entry line (third round): the run comes down at the epoch, `lifetime` 0 and `downState`
 *   the start. When `onState` returns false for the state at the epoch, the run ends there instead, and again has
 *   not come down: `lifetime` and `downState` are null.
 *
 * Metres, metres per second, seconds; dates in two parts (UTC).
 */
import { describe, expect, it } from 'vitest';
import { propagateCowell, type CowellOptions, type Vec3 } from '../src/astro/propagate';
import { jd2 } from '../src/astro/base/time';

const DATUM = 6378137, LINE = 60e3;
const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

describe('W-O propagator, fixes', () => {
  it('cowell: onState ending the run is honoured when the re-entry edge is at a step start', () => {
    const r0 = vec(DATUM + LINE + 1e-5, 0, 0), v0 = vec(-100, 7800, 0);
    const base: CowellOptions = {
      forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
      body: { mass: 1000, srpArea: 10, cr: 1.3, dragArea: 10, cd: 2.2 },
      eop: () => ({ dut1: 0, xp: 0, yp: 0 }),
      times: [0, 5e-8, 100],
      stop: 'reentry',
    };
    const epoch = jd2(2461041.5);

    // without onState: the run comes down at the edge, about 1e-7 s after the epoch
    const down = propagateCowell(r0, v0, epoch, base);
    expect(down.lifetime).not.toBeNull();
    expect(down.lifetime!).toBeLessThan(1e-6);
    expect(down.states).toHaveLength(2);
    const h = Math.hypot(down.downState!.r.x, down.downState!.r.y, down.downState!.r.z) - DATUM;
    expect(Math.abs(h - LINE)).toBeLessThan(1e-3);

    // onState returning false at the state of 5e-8 s ends the run there: it did not come down
    const seen: number[] = [];
    const ended = propagateCowell(r0, v0, epoch, { ...base, onState: (k) => { seen.push(k); return k === 1 ? false : undefined; } });
    expect(seen).toEqual([0, 1]);
    expect(ended.states).toHaveLength(2);
    expect(ended.lifetime).toBeNull();
    expect(ended.downState).toBeNull();
  });

  it('cowell: onState ending the run is honoured when the run starts below the re-entry line', () => {
    const r0 = vec(DATUM + LINE - 1, 0, 0), v0 = vec(-100, 7800, 0);
    const base: CowellOptions = {
      forces: { field: { degree: 0, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
      body: { mass: 1000, srpArea: 10, cr: 1.3, dragArea: 10, cd: 2.2 },
      eop: () => ({ dut1: 0, xp: 0, yp: 0 }),
      times: [0, 100],
      stop: 'reentry',
    };
    const epoch = jd2(2461041.5);

    // without onState: down at the epoch
    const down = propagateCowell(r0, v0, epoch, base);
    expect(down.lifetime).toBe(0);
    expect(down.downState).toEqual({ r: r0, v: v0 });
    expect(down.states).toHaveLength(1);

    // onState returning false at the state of the epoch ends the run there: it did not come down
    const seen: number[] = [];
    const ended = propagateCowell(r0, v0, epoch, { ...base, onState: (k) => { seen.push(k); return false; } });
    expect(seen).toEqual([0]);
    expect(ended.states).toHaveLength(1);
    expect(ended.lifetime).toBeNull();
    expect(ended.downState).toBeNull();
  });
});

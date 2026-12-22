import { expect, it } from 'vitest';
import { R_EARTH } from '../src/physics/constants';
import { presetOrbit, PLAYGROUND_PRESET_IDS } from '../src/orbit/presets';
import { porkchop, lambert, isPlan } from '../src/orbit/maneuvers';
import { makePlan, defaultSettings, ENGINEER_KINDS, porkchopAxes, porkchopMinimum, rendezvousTarget } from '../src/orbit/maneuver-setup';
import { budgetFor } from '../src/orbit/budget';

// Generated on 1b24507f with this loop. Include −0 and every bit of every
// returned number. JS's ordinary JSON would lose −0 and conflate NaN/null.
// OE-9 step 2 (2026-12-22) records both hashes again: the sun-synchronous preset
// has a new inclination, so its nine plans and its search move, and the
// geostationary rendezvous moves in its last bits (05ff4fc1…, ab7bb866… before).
const load = (name: string) => import(name);
const { createHash } = await load('node:crypto');
function sha(value: unknown): string {
  const view = new DataView(new ArrayBuffer(8));
  return createHash('sha256').update(JSON.stringify(value, (_, x) => {
    if (typeof x !== 'number') return x;
    view.setFloat64(0, x);
    return '#' + view.getBigUint64(0).toString(16).padStart(16, '0');
  })).digest('hex');
}

it('keeps all 99 default plans, their O03 budgets and 11 complete J2-off searches bit for bit', () => {
  const plans = [], grids = [];
  for (const id of PLAYGROUND_PRESET_IDS) {
    const start = presetOrbit(id, 2461309.5);
    for (const name of ENGINEER_KINDS) {
      let s = defaultSettings(name, start);
      if (name === 'rendezvous') {
        const target = rendezvousTarget(s, start), { deps, tofs } = porkchopAxes(start, target);
        const grid = porkchop(start, target, deps, tofs, false), best = porkchopMinimum(grid);
        grids.push([id, sha(grid), best]);
        if (best) s = { ...s, dep: deps[best.i], tof: tofs[best.j] };
      }
      const p = makePlan(s, start, 0, false);
      const budget = isPlan(p) ? sha(budgetFor(p, { mass: 1000, isp: 320, propellant: 650, thrust: 500 })) : p.error;
      plans.push([name, id, sha(p), budget]);
    }
  }
  expect(plans).toHaveLength(99);
  expect(grids).toHaveLength(11);
  expect(sha(plans)).toBe('c7d6a982303603bf17e18acd6456716d94fb386b0f828f5f8735b547c42c5982');
  expect(sha(grids)).toBe('8c65772f07e8eb43ae1e7b670df0824646bca3beff76616a5c55f54c38328771');
});

it('preserves both directions and the 72 original answers of the 120 Lambert cases', () => {
  const audit = [];
  for (const angle of [0, .000001, .001, .1, 1, 179, 179.9, 179.999, 179.999999, 180])
    for (const seconds of [60, 600, 2800, 5400, 86400, 30*86400])
      for (const way of [false, true]) {
        const r = R_EARTH + 700000, t = angle * Math.PI / 180;
        const sol = lambert({ x: R_EARTH + 400000, y: 0, z: 0 },
          { x: r*Math.cos(t), y: r*Math.sin(t), z: 0 }, seconds, way);
        audit.push(sol ? sha(sol) : null);
      }
  expect(audit.filter(Boolean)).toHaveLength(72);
  expect(sha(audit)).toBe('148c54e86ea45c21b027d4f6b6966f7d05bca90ba76350ba1d7158abbe62a762');
});

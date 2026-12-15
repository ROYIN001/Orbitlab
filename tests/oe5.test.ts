import { describe, expect, it } from 'vitest';
import { solveEndpoints, transfer, type TransferRequest } from '../src/orbit/oe-lambert';
import { lambert as original } from '../src/orbit/maneuvers';
import { keplerUniversal } from '../src/astro/base/kepler';
import { R_EARTH, MU_EARTH } from '../src/physics/constants';
import { labels } from '../src/ui/orbit/oe5/text';
import { lambertIcon } from '../src/ui/orbit/oe5/icons';
import layout from '../src/ui/orbit/oe5/layout.html?raw';
import fixture from './fixtures/astro/tools/lambert/mpmath-lambert.json';

const request: TransferRequest = { kind: 'lambert', from: 1200, to: 4500, angle: 145, tilt: 22,
  seconds: 12900, turns: 1, way: 'short' };
const vec = ([x,y,z]: number[]) => ({ x,y,z });
function ok(options: Partial<TransferRequest>) {
  const result = transfer({ ...request, ...options });
  if (result.status !== 'ok') throw Error(result.status);
  return result;
}

describe('OE-5 transfers', () => {
  it('resolves all 120 original Cartesian inputs, including the 48 previously unanswered cases', () => {
    const totals = { clear: 0, earth: 0, plane: 0 }, priorNull = { ...totals };
    const audit = fixture.problems.filter(p => p.group === 'audit');
    expect(audit).toHaveLength(120);
    for (const p of audit) {
      const a = vec(p.r1), b = vec(p.r2);
      const old = original(a, b, p.dt, p.way === 'long');
      const result = solveEndpoints({ ...request, from: 400, to: 700, angle: p.degrees!, tilt: 0,
        seconds: p.dt, turns: 0, way: p.way as 'short' | 'long' }, a,b);
      const ref = p.slots[0];
      if (ref.status === 'no-unique-plane') {
        expect(result.status).toBe('no-unique-plane');
        totals.plane++;
        if (!old) priorNull.plane++;
        continue;
      }
      if (result.status !== 'ok') throw Error(p.id);
      expect(result.arcs).toHaveLength(1);
      const arc = result.arcs[0];
      if (!('minRadius' in ref) || typeof ref.minRadius !== 'number') throw Error(p.id);
      const category = ref.minRadius < R_EARTH ? 'earth' : 'clear';
      expect(arc.status,p.id).toBe(category);
      totals[category]++;
      if (!old) priorNull[category]++;
      if (category === 'clear') {
        expect(arc.miss).toBeLessThanOrEqual(1);
        expect(arc.speedError).toBeLessThanOrEqual(1e-3);
      } else expect(arc.line).toHaveLength(0);
    }
    expect(totals).toEqual({ clear: 64, earth: 44, plane: 12 });
    expect(priorNull).toEqual({ clear: 8, earth: 28, plane: 12 });
  });
  it('arrives in the inclined plane on both branches with separate velocity changes', () => {
    const result = ok({});
    expect(result.direction).toBe('pro');
    expect(result.arcs).toHaveLength(2);
    for (const arc of result.arcs) {
      expect(arc.status).toBe('clear');
      expect(arc.line).toHaveLength(361);
      const end = keplerUniversal({ r: vec([7578137,0,0]), v: arc.v1 }, request.seconds, MU_EARTH);
      expect(end.r.z).toBeCloseTo(10878137 * Math.sin(145 * Math.PI / 180) * Math.sin(22 * Math.PI / 180), 4);
      expect(Math.hypot(arc.v1.x, arc.v1.y - Math.sqrt(MU_EARTH / 7578137), arc.v1.z)).toBeCloseTo(arc.departure,8);
    }
    expect(result.arcs[0].departure).not.toEqual(result.arcs[1].departure);
  });
  it('reports the actual minimum time and maximum count without inventing a branch', () => {
    const { minimum, maximum } = ok({});
    expect(maximum).toBe(1);
    expect(transfer({ ...request, seconds: minimum - .000001 })).toEqual({ status: 'below-minimum-time', minimum, maximum: 0 });
    expect(ok({ seconds: minimum + .01 }).arcs).toHaveLength(2);
  });
  it('keeps the viable three-turn branch and separates a crossing', () => {
    const got = ok({from:400,to:700,angle:120,tilt:0,turns:3,seconds:19400});
    expect(got.arcs.map(a=>a.status)).toEqual(['earth','clear']);
    expect(got.arcs[1].height).toBeGreaterThan(390000);
  });
  it('derives direction from angular momentum, including polar and reversed geometry', () => {
    expect(ok({way:'long'}).direction).toBe('retro');
    expect(ok({angle:215}).direction).toBe('retro');
    expect(ok({angle:215, way:'long'}).direction).toBe('pro');
    expect(ok({tilt:90}).direction).toBe('polar');
    expect(ok({tilt:140}).direction).toBe('retro');
  });
  it('distinguishes an exactly opposite point from an almost opposite one', () => {
    for (const angle of [0,180,360]) expect(transfer({ ...request, angle }).status).toBe('no-unique-plane');
    expect(ok({angle:179.999999,turns:0,seconds:2800}).arcs[0].status).toBe('earth');
    expect(ok({from:400,to:700,tilt:90,angle:179.999999,turns:0,seconds:2800}).arcs[0].status).toBe('clear');
  });
  it('rejects invalid entries without a partial result', () => {
    for (const patch of [{turns:.5},{turns:-1},{angle:NaN},{tilt:181},{to:0},{from:Infinity},{seconds:0}]) {
      expect(transfer({ ...request, ...patch })).toEqual({ status:'invalid' });
    }
  });
  it('has a label in all three languages for every panel string', () => {
    for (const [,key] of layout.matchAll(/data-k="([^"]+)"/g)) expect(Object.hasOwn(labels, key), key).toBe(true);
    for (const entries of Object.values(labels)) {
      expect(entries).toHaveLength(3);
      expect(entries.every(s=>s.trim())).toBe(true);
    }
  });
  it('draws the panel icons as self-contained SVG paths', () => {
    const names = [...layout.matchAll(/data-icon="([^"]+)"/g)].map(m => m[1]);
    expect(names).toContain('settings');
    for (const name of [...names,'check','play','pause']) {
      const svg = lambertIcon(name as Parameters<typeof lambertIcon>[0]);
      expect(svg).toMatch(/<path d="M.+?"/i);
      expect(svg).not.toContain('href=');
    }
  });
});

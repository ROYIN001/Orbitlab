import { describe, expect, it, vi } from 'vitest';
import { orbitFromState } from '../src/orbit/kepler';
import { budgetFor, craftAfter, defaultCraft } from '../src/orbit/budget';
import { handoffOrbit, lifetimeHandoffWithPlan } from '../src/orbit/playground-model';
import { isPlan, manual } from '../src/orbit/maneuvers';
import { finiteTransfer } from '../src/orbit/oe-finite';
import { searchRendezvous } from '../src/orbit/oe-rendezvous';
import type { OrbitHandoff } from '../src/orbit/handoff';
import { R_EARTH, DEG } from '../src/physics/constants';
import { OrbitPlayground } from '../src/ui/orbit/playground';
import { openFinite } from '../src/ui/orbit/maneuver-dialog';
import { finiteTitle } from '../src/ui/orbit/oe4/title';
import { labels } from '../src/ui/orbit/oe4/text';
import layout from '../src/ui/orbit/oe4/layout.html?raw';

vi.mock('../src/ui/orbit/maneuver-dialog', () => ({
  openFinite: vi.fn(() => ({ open:true, addEventListener:vi.fn() })),
}));

const start = { a:R_EARTH+400000, e:0, i:51.6*DEG, raan:0, argp:0, m0:0, jd0:2461309.5 };

/** No rendering or clock. Use the actual adoption callback, setOrbit and
 * Lifetime handoff, with only the drawing and dialog boundaries replaced. */
function panel() {
  const lifetime = vi.fn<(state: OrbitHandoff) => void>();
  const pg = Object.assign(Object.create(OrbitPlayground.prototype) as {
    inspectBurns(): void; openLifetime(opener: null): void;
  }, {
    level:'engineer', visible:true, mode:'orbit', view:'track',
    orbit:start, j2:true, time:60, planStart:0, plan:null, maneuver:null, target:null,
    craftSource:'own', ownCraft:defaultCraft(), handoff:null, host:{ lifetime },
    replan:vi.fn(), syncFields:vi.fn(), renderFacts:vi.fn(), renderPresetSelect:vi.fn(), render:vi.fn(),
  });
  pg.inspectBurns();
  const context = vi.mocked(openFinite).mock.calls.at(-1)![0];
  return { pg, context, lifetime };
}

describe('OE-4 adoption boundary', () => {
  it('keeps the physical cutoff for the one conversion to mean elements in Lifetime', () => {
    const target = { ...start, a:R_EARTH+800000, i:52.6*DEG, raan:2*DEG, m0:-6*DEG };
    const { plan } = searchRendezvous({ kind:'rendezvous', search:'best', chaser:start,
      target, j2:true, start:0, dep:600, tof:2800 },() => {});
    if (!isPlan(plan)) throw Error(plan.error);
    const craft = defaultCraft();
    const f = finiteTransfer({kind:'finite',plan,craft,j2:true,target});
    if (f.status !== 'ok') throw Error(f.status);
    const { pg,context,lifetime } = panel();
    expect(context.apply(f,craft,true,false)).toBe(true);
    expect(pg.orbit).toBe(f.final);
    expect(pg.ownCraft).toEqual(craftAfter(budgetFor(f,craft)));
    expect(context.apply(f,craft,true,false)).toBe(false);
    pg.openLifetime(null);
    const handoff = lifetime.mock.calls[0][0];
    const expected = lifetimeHandoffWithPlan(f.final,0,true,{...f.end,jd:f.final.jd0},null);
    expect(handoff.elements).toBe('mean');
    expect(handoff.spacecraft.mass).toBe(pg.ownCraft.mass);
    expect(handoff.r).toEqual([expected.r.x,expected.r.y,expected.r.z]);
    expect(handoff.v).toEqual([expected.v.x,expected.v.y,expected.v.z]);
    const physical = orbitFromState(f.end.r,f.end.v,f.final.jd0);
    expect(Math.abs(handoffOrbit(handoff).a-physical.a)).toBeGreaterThan(5000);
  });

  it('does not debit an escape even if the adoption callback is invoked directly', () => {
    const plan = manual(start,0,[{point:'now',vnb:{prograde:4000,normal:0,radial:0}}],false);
    if (!isPlan(plan)) throw Error(plan.error);
    const craft = {mass:200,propellant:150,thrust:5000,isp:450};
    const f = finiteTransfer({kind:'finite',plan,craft,j2:false});
    if (f.status !== 'ok') throw Error(f.status);
    const { pg,context } = panel();
    expect(context.apply(f,craft,false,false)).toBe(false);
    expect(pg.orbit).toBe(start);
    expect(pg.ownCraft).toEqual(defaultCraft());
  });

  it('has a label for each visible heading in all three languages', () => {
    for (const [,key] of layout.matchAll(/data-k="([^"]+)"/g)) expect(labels).toHaveProperty(key);
    for (const text of [...Object.values(labels),Object.values(finiteTitle)]) {
      expect(text).toHaveLength(3);
      expect(text.every(value => value.trim().length > 0)).toBe(true);
    }
  });
});

/**
 * The orbit playground's entry state and the hand-over with a plan (PA-P Task 3, second review), written before the
 * functions existed. Expected behaviour is the plan's (docs/development/plan/S20-audit-followup.md, section 3.2, "The
 * playground") and the review's two findings, not the code.
 *
 * A. `entryStateAfter(way, source)` in src/orbit/playground-model.ts decides the kept entry state for each way an orbit
 *    comes in or changes: `way` is one of 'handoff' (source: the OrbitHandoff), 'sky' (source: the sky orbit), or
 *    'preset', 'edit', 'apsis', 'repeat', 'thai', 'adopt', 'adoptReached', 'tour' (source: null). It returns
 *    `{ r: Vec3, v: Vec3, jd }` or null. Rule: a state a physical model produced is osculating, everything the
 *    playground makes from elements is mean.
 * B. `lifetimeHandoffWithPlan(orbit, t, j2, entry, plan: Plan | null)` in the same file: no plan, or a plan at a time
 *    before its first burn with an entry state kept, is `lifetimeHandoff(orbit, t, j2, entry)`; otherwise the state on the
 *    plan (`stateOnPlan`, a Kepler state), 'mean'.
 * C. A guard on the class (src/ui/orbit/playground.ts), read as text: every assignment to its orbit field is in one of
 *    four methods, each of which calls `entryStateAfter`, and `openLifetime` calls `lifetimeHandoffWithPlan`.
 *    Brittle if: a method header is written over several lines or at another indent, an assignment is made through an
 *    alias or `Object.assign`, or the call is made through a differently named wrapper. The sound alternative would be a
 *    browser journey (flight hand-off, edit a field, open the lifetime dialog: the request's state is the edited
 *    orbit's Kepler state; unedited, the converted one); none is written here.
 */
import { describe, expect, it } from 'vitest';
import { oscFromMean } from '../src/astro/propagate';
import { handoffFromFlight, handoffFromState, type HandoffFrame, type HandoffSpacecraft } from '../src/orbit/handoff';
import { applyBurn, type Plan } from '../src/orbit/maneuvers';
import { orbitFromState, stateAt } from '../src/orbit/kepler';
import { entryStateAfter, lifetimeHandoff, lifetimeHandoffWithPlan } from '../src/orbit/playground-model';
import { SATELLITES } from '../src/data/satellites';

const DEG = Math.PI / 180;
const MEAN = { a: 6778137, e: 0.001, i: 51.6 * DEG, raan: 0.7, argp: 0, M: 0 };
const JD0 = 2460390.0;
const OSC = oscFromMean(MEAN);
const P = (a: number[]) => ({ x: a[0], y: a[1], z: a[2] });
const ENTRY = { r: P(OSC.r), v: P(OSC.v), jd: JD0 };
const dist = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
const SRC = import.meta.glob('../src/ui/orbit/playground.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const SC: HandoffSpacecraft = { mass: 100, area: 1, cd: 2.2, cr: 1.3, kind: 'science', propulsion: null };
const frame: HandoffFrame = { status: 'orbit', t: 600, jd: JD0, r: ENTRY.r, v: ENTRY.v, elements: { e: 0.001, periapsisAlt: 390e3 } };
const flight = handoffFromFlight({ frame, satellite: SATELLITES.find((s) => s.id === 'earthObs')!, payloadMass: 100, spacecraftStage: null, vehicleName: 'Falcon 9', mission: null, label: 'f' });
const design = handoffFromState({ r: ENTRY.r, v: ENTRY.v, jd: JD0, spacecraft: SC, label: 'd', elements: 'mean' });

describe('A. the kept entry state, one case per way an orbit comes in or changes', () => {
  it('a flight hand-off (osculating) keeps its state', () => {
    const e = entryStateAfter('handoff', flight)!;
    expect(e).not.toBeNull();
    expect(dist(e.r, ENTRY.r)).toBe(0);
    expect(dist(e.v, ENTRY.v)).toBe(0);
    expect(e.jd).toBe(JD0);
  });
  it('a hand-off whose nature is mean (a design) keeps none, and the field decides over the origin', () => {
    expect(entryStateAfter('handoff', design)).toBeNull();
    expect(entryStateAfter('handoff', { ...flight, elements: 'mean' })).toBeNull();
    expect(entryStateAfter('handoff', { ...design, elements: 'osculating' })).not.toBeNull();
  });
  it('the sky keeps the state the sky orbit was made from, at its epoch', () => {
    const sky = orbitFromState(ENTRY.r, ENTRY.v, JD0);
    const e = entryStateAfter('sky', sky)!;
    expect(e).not.toBeNull();
    expect(dist(e.r, ENTRY.r)).toBeLessThan(1e-3);
    expect(dist(e.v, ENTRY.v)).toBeLessThan(1e-6);
    expect(e.jd).toBe(JD0);
  });
  it.each(['preset', 'edit', 'apsis', 'repeat', 'thai', 'adopt', 'adoptReached', 'tour'] as const)('%s: none (the elements are the mean ones)', (way) => {
    expect(entryStateAfter(way, null)).toBeNull();
  });
});

describe('B. the hand-over with a plan', () => {
  const o = orbitFromState(ENTRY.r, ENTRY.v, JD0);
  const dv = { x: OSC.v[0] / 7600 * 50, y: OSC.v[1] / 7600 * 50, z: OSC.v[2] / 7600 * 50 };
  const burned = applyBurn(o, 3000, dv, true).orbit;
  const plan = {
    kind: 'manual', burns: [{ t: 3000, dv, vnb: { prograde: 50, normal: 0, radial: 0 }, point: 'time' }],
    segments: [{ t0: 0, orbit: o }, { t0: 3000, orbit: burned }], totalDv: 50, arrival: 3000, final: burned,
  } as Plan;
  const same = (a: { r: unknown; v: unknown; jd: number; elements: string }, b: typeof a) => {
    expect(a.r).toEqual(b.r); expect(a.v).toEqual(b.v); expect(a.jd).toBe(b.jd); expect(a.elements).toBe(b.elements);
  };

  it('no plan: lifetimeHandoff, with and without an entry state', () => {
    same(lifetimeHandoffWithPlan(o, 1000, true, ENTRY, null), lifetimeHandoff(o, 1000, true, ENTRY));
    same(lifetimeHandoffWithPlan(o, 1000, true, null, null), lifetimeHandoff(o, 1000, true, null));
  });
  it('a plan active, an entry state kept, before the first burn: the converted state, not the Kepler one', () => {
    const h = lifetimeHandoffWithPlan(o, 1000, true, ENTRY, plan);
    same(h, lifetimeHandoff(o, 1000, true, ENTRY));
    const unconverted = stateAt(o, 1000, true);
    expect(dist(h.v, unconverted.v), 'm/s').toBeGreaterThan(1);
    expect(h.elements).toBe('mean');
  });
  it('a plan active, after its first burn: the state on the plan, mean', () => {
    const h = lifetimeHandoffWithPlan(o, 6000, true, ENTRY, plan);
    const s = stateAt(burned, 3000, true);
    expect(dist(h.r, s.r)).toBeLessThan(1e-6);
    expect(dist(h.v, s.v)).toBeLessThan(1e-9);
    expect(h.elements).toBe('mean');
    expect(Math.abs(h.jd - (o.jd0 + 6000 / 86400))).toBeLessThan(1e-8);
  });
  it('a plan active with no entry state: the state on the plan, mean (today), before and after the burn', () => {
    const before = lifetimeHandoffWithPlan(o, 1000, true, null, plan), s0 = stateAt(o, 1000, true);
    expect(dist(before.r, s0.r)).toBeLessThan(1e-6);
    expect(before.elements).toBe('mean');
    const after = lifetimeHandoffWithPlan(o, 6000, true, null, plan), s1 = stateAt(burned, 3000, true);
    expect(dist(after.v, s1.v)).toBeLessThan(1e-9);
  });
});

describe('C. the class keeps the entry state where the orbit changes (read as source text)', () => {
  const lines = Object.values(SRC)[0].split('\n');
  const header = /^ {2}(?:(?:private|public|protected) )?(?:async )?(?:get |set )?([A-Za-z_]\w*)\(.*\{$/;
  /** the class's methods (two-space indent) with their bodies as text */
  const methods = new Map<string, string>();
  const owner: string[] = [];
  let current = '';
  lines.forEach((l, k) => {
    const m = header.exec(l);
    if (m && !/^ {2}(if|for|while|switch|return)\b/.test(l)) { current = m[1]; methods.set(current, ''); }
    methods.set(current, (methods.get(current) ?? '') + l + '\n');
    owner[k] = current;
  });
  const ALLOWED = ['setOrbit', 'loadHandoff', 'fromSky', 'applyTourStep'];

  it('every assignment to the orbit field is in an allowed method', () => {
    const at = lines.map((l, k) => (/this\.orbit\s*=(?!=)/.test(l) ? owner[k] : null)).filter((x): x is string => x !== null);
    expect(at.length).toBeGreaterThan(0);
    for (const name of at) expect(ALLOWED, `this.orbit assigned in ${name}`).toContain(name);
  });
  it('every assignment to the entry-state field is in an allowed method too', () => {
    const at = lines.map((l, k) => (/this\.entryState\s*=(?!=)/.test(l) ? owner[k] : null)).filter((x): x is string => x !== null);
    for (const name of at) expect(ALLOWED, `this.entryState assigned in ${name}`).toContain(name);
  });
  it.each(ALLOWED)('%s calls entryStateAfter', (name) => {
    expect(methods.has(name), `${name} exists`).toBe(true);
    expect(methods.get(name)).toMatch(/entryStateAfter\(/);
  });
  it('openLifetime hands over through lifetimeHandoffWithPlan', () => {
    expect(methods.get('openLifetime')).toMatch(/lifetimeHandoffWithPlan\(/);
  });
});

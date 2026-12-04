/**
 * What a hand-off's state is, and what the lifetime dialog hands the propagator because of it (PA-P, Task 3; plan
 * docs/development/plan/S20-audit-followup.md, section 3.2, "Each caller says what it hands over"), written before the
 * change existed.
 *
 * A. `OrbitHandoff.elements?: 'mean' | 'osculating'`. `handoffFromFlight` sets 'osculating' (a flight's end state is a
 *    physical state), `handoffFromDesign` sets 'mean' (a design's state is a Kepler container of its elements),
 *    `handoffFromState` takes the nature from its caller (a required property of its argument). The new function
 *    `handoffNature(h)` of src/orbit/handoff.ts gives the field when it is there, and for a hand-off without it
 *    'osculating' when it names a mission or a vehicle, 'mean' otherwise. The format version does not change: a hand-off
 *    with the field still passes `parseHandoff` and the legacy reader of da67341 (tests/eo-sto/da67341/handoff.ts).
 * B. The dialog's request. `lifetimeRequestOf(handoff, form)` in src/ui/lifetime-request.ts (a file with no DOM, so
 *    that a unit test reaches it; the dialog's `run()` calls it) builds the `LifetimeRequest`:
 *      form = { method: 'mean' | 'cowell', horizonDays, forces: <the six boxes>, activity: Activity,
 *               spacecraft: { mass, area, cd, cr } }
 *      request = { r0: h.r, v0: h.v, jd0: h.jd, options: { method, state: handoffNature(h),
 *                  duration: horizonDays * 86400, forces: { ...forces, activity }, spacecraft, samples: 600 } }
 *    (the literal of src/ui/lifetime.ts `run()` as it is today, with `state`).
 *
 * Every expected value is written here from the plan's rule; none comes from the code under test.
 */
import { describe, expect, it } from 'vitest';
import { ECSS_LEVELS } from '../src/astro/propagate';
import {
  handoffFromFlight, handoffFromState, handoffNature, parseHandoff, HANDOFF_FORMAT_VERSION,
  type HandoffFrame, type HandoffSpacecraft, type OrbitHandoff,
} from '../src/orbit/handoff';
import { handoffFromDesign, type DesignHandoffInput } from '../src/design/satellite-handoff';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { SATELLITES } from '../src/data/satellites';
import { MU_EARTH, R_EARTH } from '../src/physics/constants';
import { tumblingBoxArea } from '../src/orbit/reentry';
import { lifetimeRequestOf } from '../src/ui/lifetime-request';
import { parseHandoff as oldParseHandoff } from './eo-sto/da67341/handoff';

const JD = 2461312.5;
const rc = R_EARTH + 500e3, vc = Math.sqrt(MU_EARTH / rc);
const frame: HandoffFrame = { status: 'orbit', t: 600, jd: JD, r: { x: rc, y: 0, z: 0 }, v: { x: 0, y: vc, z: 0 }, elements: { e: 0, periapsisAlt: 500e3 } };
const satellite = SATELLITES.find((s) => s.id === 'earthObs')!;
const flight = (mission: null, vehicleName: string): OrbitHandoff => handoffFromFlight({
  frame, satellite, payloadMass: satellite.mass, spacecraftStage: null, vehicleName, mission, label: 'from a flight',
});

const imager: SatelliteDesign = {
  id: 'test-imager', name: 'Test imager', template: 'earthObs', kind: 'earthObs',
  orbit: { perigee: 695e3, apogee: 705e3, inclination: 98.2, sso: true, ltan: 22.5 },
  lifeYears: 5,
  bus: { dryMass: 750, size: { width: 1.8, height: 2.4, depth: 1.6 }, cd: 2.4, cr: 1.4 },
  power: { payloadW: 300, busW: 250, arrayArea: 8, cellEff: 0.28, Id: 0.77, degPerYear: 0.0275, mount: 'tracking', regulation: 'PPT',
    batteryWh: 1200, dod: 0.3, batteryEff: 0.9 },
  propulsion: { thrust: 22, isp: 220, propellant: 62.5 },
  adcs: { mode: 'threeAxis', inertia: [400, 450, 300], pointingDeg: 0.05, wheelH: 12, residualDipole: 1, cpOffset: 0.2 },
  comms: { txPowerW: 10, frequency: 8.2e9, txAntennaD: 0.3, lineLoss: 1, dataRate: 150e6, requiredEbN0: 5.52, station: 'bangkok', minElDeg: 5 },
  payload: { focalLength: 3.6, pixelPitch: 7e-6, pixels: 12000, aperture: 0.6, bits: 12 },
};
const designInput: DesignHandoffInput = {
  jd: JD, label: 'from the Build section', dragArea: (d) => tumblingBoxArea([d.bus.size.width, d.bus.size.height, d.bus.size.depth]),
};
const sc: HandoffSpacecraft = { mass: 100, area: 1, cd: 2.2, cr: 1.3, kind: 'science', propulsion: null };
const state = (elements: 'mean' | 'osculating'): OrbitHandoff => handoffFromState({
  r: { x: rc, y: 0, z: 0 }, v: { x: 0, y: vc, z: 0 }, jd: JD, spacecraft: sc, label: 'from the playground', elements,
});
/** What a hand-off made before the field existed looks like: the same object with no `elements` key at all. */
const without = (h: OrbitHandoff): OrbitHandoff => { const { elements: _dropped, ...rest } = h; return rest as OrbitHandoff; };
const roundTrip = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('A. the nature a hand-off carries', () => {
  it('a flight\'s hand-off says osculating, a design\'s says mean, the playground\'s says what its caller says', () => {
    expect(flight(null, 'Falcon 9').elements).toBe('osculating');
    const design = handoffFromDesign(imager, designInput)!;
    expect(design).not.toBeNull();
    expect(design.elements).toBe('mean');
    expect(state('mean').elements).toBe('mean');
    expect(state('osculating').elements).toBe('osculating');
  });

  it('handoffFromState has no default: the nature is a required property of its argument', () => {
    // a type-level check: today the call below compiles, so the directive is unused and `npm run typecheck` fails
    const notCalled = (): OrbitHandoff =>
      // @ts-expect-error the nature of the state must be given by the caller
      handoffFromState({ r: { x: rc, y: 0, z: 0 }, v: { x: 0, y: vc, z: 0 }, jd: JD, spacecraft: sc, label: 'x' });
    expect(typeof notCalled).toBe('function');
  });

  it('handoffNature gives the field when it is there, whatever the origin says', () => {
    // a flight (names a vehicle) that says mean is mean; a hand-off with no origin that says osculating is osculating
    expect(handoffNature({ ...flight(null, 'Falcon 9'), elements: 'mean' })).toBe('mean');
    expect(handoffNature({ ...state('mean'), elements: 'osculating' })).toBe('osculating');
    expect(handoffNature(flight(null, 'Falcon 9'))).toBe('osculating');
    expect(handoffNature(handoffFromDesign(imager, designInput)!)).toBe('mean');
    expect(handoffNature(state('osculating'))).toBe('osculating');
    expect(handoffNature(state('mean'))).toBe('mean');
  });

  it('for a hand-off without the field: osculating when it names a vehicle or a mission, mean otherwise', () => {
    const named = without(flight(null, 'Falcon 9'));
    expect('elements' in named).toBe(false);
    expect(handoffNature(named)).toBe('osculating');
    // a mission and no vehicle name; the mission document is opaque to the rule
    const mission = { ...without(state('mean')), origin: { mission: { name: 'm' } as unknown as OrbitHandoff['origin']['mission'], vehicleName: '', missionTime: 0 } };
    expect(handoffNature(mission)).toBe('osculating');
    // neither: a design, or the playground's own
    expect(handoffNature(without(state('osculating')))).toBe('mean');
    expect(handoffNature(without(handoffFromDesign(imager, designInput)!))).toBe('mean');
    // the rule is about the origin, not the spacecraft: an empty vehicle name with a mission null is mean even for a crewed kind
    expect(handoffNature(without({ ...flight(null, ''), spacecraft: { ...sc, kind: 'crew' } }))).toBe('mean');
  });

  it('the format version does not change, and a hand-off with the field passes the parser and da67341\'s reader', () => {
    expect(HANDOFF_FORMAT_VERSION).toBe(1);
    for (const h of [flight(null, 'Falcon 9'), handoffFromDesign(imager, designInput)!, state('mean'), state('osculating')]) {
      expect(h.version).toBe(1);
      const text = roundTrip(h);
      expect(text.elements, 'the field survives JSON').toBe(h.elements);
      expect(parseHandoff(text)).toEqual(h);
      expect(oldParseHandoff(text)).toEqual(h);
    }
  });

  it('a hand-off from before the field still reads, and reads as it was', () => {
    const before = JSON.parse('{"format":"orbitlab.handoff","version":1,"r":[7000000,0,0],"v":[0,7546,0],"jd":2461318.5,"spacecraft":{"mass":1000,"area":4,"cd":2.2,"cr":1.3,"kind":"earthObs","propulsion":{"thrust":22,"isp":220,"propellantMass":50}},"label":"Bird in LEO","origin":{"mission":null,"vehicleName":"Falcon 9","missionTime":512.5}}');
    expect(parseHandoff(before)).toEqual(before);
    expect('elements' in parseHandoff(before)!).toBe(false);
    expect(handoffNature(parseHandoff(before)!)).toBe('osculating');
  });
});

describe('B. the lifetime dialog\'s request from a hand-off', () => {
  const forces = { j2: true, j3j4: true, drag: true, sun: false, moon: false, srp: false };
  const form = (method: 'mean' | 'cowell') => ({
    method, horizonDays: 365, forces, activity: ECSS_LEVELS.moderate, spacecraft: { mass: 812.5, area: 3.25, cd: 2.4, cr: 1.45 },
  });

  it('a flight\'s hand-off is flown as an osculating state', () => {
    const h = flight(null, 'Falcon 9');
    const req = lifetimeRequestOf(h, form('mean'));
    expect(req.options.state).toBe('osculating');
    expect(req.r0).toEqual(h.r);
    expect(req.v0).toEqual(h.v);
    expect(req.jd0).toBe(h.jd);
    expect(req.options).toMatchObject({
      method: 'mean', duration: 365 * 86400, samples: 600, spacecraft: { mass: 812.5, area: 3.25, cd: 2.4, cr: 1.45 },
      forces: { ...forces, activity: ECSS_LEVELS.moderate },
    });
  });

  it('a design\'s hand-off is flown as a mean state', () => {
    const h = handoffFromDesign(imager, designInput)!;
    const req = lifetimeRequestOf(h, form('cowell'));
    expect(req.options.state).toBe('mean');
    expect(req.options.method).toBe('cowell');
    expect(req.r0).toEqual(h.r);
    expect(req.v0).toEqual(h.v);
    expect(req.jd0).toBe(h.jd);
  });

  it('the field decides, not the origin', () => {
    expect(lifetimeRequestOf(state('osculating'), form('mean')).options.state).toBe('osculating');
    expect(lifetimeRequestOf({ ...flight(null, 'Falcon 9'), elements: 'mean' }, form('mean')).options.state).toBe('mean');
  });

  it('a hand-off without the field is read by the rule: a vehicle named is osculating, no origin is mean', () => {
    expect(lifetimeRequestOf(without(flight(null, 'Falcon 9')), form('mean')).options.state).toBe('osculating');
    expect(lifetimeRequestOf(without(state('osculating')), form('mean')).options.state).toBe('mean');
    expect(lifetimeRequestOf(without(handoffFromDesign(imager, designInput)!), form('mean')).options.state).toBe('mean');
  });

  it('the request is a copy: editing it leaves the hand-off and the form as they were', () => {
    const h = flight(null, 'Falcon 9'), f = form('mean');
    const req = lifetimeRequestOf(h, f);
    req.options.spacecraft.mass = 1;
    req.options.forces.drag = false;
    expect(f.spacecraft.mass).toBe(812.5);
    expect(f.forces.drag).toBe(true);
    expect(h.spacecraft.mass).not.toBe(1);
  });
});

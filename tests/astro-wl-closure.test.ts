/**
 * `astro-wl: the force closure` (plan S20-WL, Task 1; groups (c) and (d)). `pointMassAcceleration(earth, ...)` of
 * src/physics/sim/forces.ts, at (t, r, v), equals `earth.gravity(t, r)` plus the thrust term and today's drag formula at
 * `earth.density(t, r)`, bit for bit, at the four RK4 stage times of one step (t, t + dt/2 twice, t + dt, each stage at
 * its own state, formed as src/physics/integrator.ts's rk4Step forms them): each evaluation turns by its own t.
 *
 * Today's drag formula (sim/forces.ts:20-47 at the base commit), with the interface's substitutions and nothing else:
 * the field is `earth.gravity(t, r)`; the height is `earth.height(t, r)` (the ellipsoidal height, group (b)), below
 * which the air is flown up to the flight's 1,000 km top; the density is `earth.density(t, r)`, times the Monte Carlo
 * density factor where there is one (a call: whatever the model); the speed of sound, so the Mach number and the drag
 * coefficient, is `atmosphere(h)`'s at that height (a call); the air's velocity is v - OMEGA_EARTH z x r (the rate stays
 * OMEGA_EARTH). The arithmetic is copied operation for operation, so that the two agree bit for bit.
 *
 * The states: below 86 km, those of the vertical case (vertical-states.json, recorded at the base commit with each
 * step's closure arguments and RK4 step), with group (c); above 86 km, the ten orbit states of closure-states.json
 * (make_closure.py: 200, 400 and 800 km, coasting and burning, both drag laws, two with a density factor), with group
 * (d), which puts NRLMSISE-00 above 86 km.
 * It fails today: the closure takes no `earth` (it flies the central field and the table at |r| - R_EARTH).
 * The deliberate break: the turn held over a step (made in the closure).
 */
import { describe, expect, it } from 'vitest';
import { pointMassAcceleration } from '../src/physics/sim/forces';
import { flightEarth, type FlightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { atmosphere } from '../src/physics/atmosphere';
import { dragCoefficient, tumblingDragCoefficient } from '../src/physics/aero';
import { OMEGA_EARTH } from '../src/physics/constants';
import { add, addScaled, cross, norm, scale, sub, v3, type Vec3 } from '../src/physics/vec3';

const FIXTURES = import.meta.glob('./fixtures/astro/wl/{vertical-states,closure-states}.json', { import: 'default', eager: true }) as Record<string, any>;
const fixture = (name: string) => FIXTURES[`./fixtures/astro/wl/${name}`];

/** A closure's arguments, as the fixtures hold them (null: undefined). */
interface Force { thrustAccel: number; dir: Vec3; mass0: number; mdot: number; t0: number; area: number; cd0?: number; densityFactor?: number }
interface Case { label: string; jd0: number; t: number; dt: number; r: Vec3; v: Vec3; force: Force }
const vec = (o: { x: number; y: number; z: number } | number[]): Vec3 => (Array.isArray(o) ? v3(o[0], o[1], o[2]) : v3(o.x, o.y, o.z));
const force = (f: Record<string, unknown>): Force => ({
  thrustAccel: f.thrustAccel as number, dir: vec(f.dir as Vec3 | number[]), mass0: f.mass0 as number, mdot: f.mdot as number,
  t0: f.t0 as number, area: f.area as number,
  ...(f.cd0 === null || f.cd0 === undefined ? {} : { cd0: f.cd0 as number }),
  ...(f.densityFactor === null || f.densityFactor === undefined ? {} : { densityFactor: f.densityFactor as number }),
});

/** Today's closure (sim/forces.ts at the base commit), on the flight's Earth: the interface's substitutions only. */
function expected(earth: FlightEarth, f: Force, t: number, r: Vec3, v: Vec3): Vec3 {
  const alt = earth.height(t, r);
  let a = earth.gravity(t, r);
  const m = Math.max(1, f.mass0 - f.mdot * (t - f.t0));
  if (f.thrustAccel > 0) {
    const T = f.thrustAccel * f.mass0;
    a = addScaled(a, f.dir, T / m);
  }
  if (alt < 1000e3) {
    const atm = atmosphere(alt);
    const air = earth.density(t, r);
    const vAir = sub(v, cross(v3(0, 0, OMEGA_EARTH), r));
    const vAirMag = norm(vAir);
    if (vAirMag > 0.1 && air > 0) {
      const mach = vAirMag / atm.a;
      const cd = f.cd0 === undefined ? dragCoefficient(mach) : tumblingDragCoefficient(f.cd0, mach);
      const rho = f.densityFactor === undefined ? air : air * f.densityFactor;
      const D = 0.5 * rho * vAirMag * vAirMag * cd * f.area;
      a = addScaled(a, vAir, -D / (m * vAirMag));
    }
  }
  return a;
}

/**
 * The closure against the expected acceleration at the four stage times of one RK4 step from the case's state, each
 * stage's state formed from the expected acceleration as rk4Step forms it. Returns the stages that differ.
 */
function compare(c: Case): string[] {
  const earth = flightEarth(c.jd0, FLIGHT_DATA);
  const f = c.force;
  const closure = pointMassAcceleration(earth, f.thrustAccel, f.dir, f.mass0, f.mdot, f.t0, f.area, f.cd0, f.densityFactor);
  const h = c.dt, out: string[] = [];
  const at = (k: number, t: number, r: Vec3, v: Vec3): Vec3 => {
    const want = expected(earth, f, t, r, v), got: Vec3 = closure(t, r, v);
    if (!(Object.is(got.x, want.x) && Object.is(got.y, want.y) && Object.is(got.z, want.z))) {
      out.push(`${c.label} stage ${k} (t ${t}): ${JSON.stringify(got)} against ${JSON.stringify(want)}`);
    }
    return want;
  };
  const k1 = at(1, c.t, c.r, c.v);
  const r2 = add(c.r, scale(c.v, h / 2)), v2 = add(c.v, scale(k1, h / 2));
  const k2 = at(2, c.t + h / 2, r2, v2);
  const r3 = add(c.r, scale(v2, h / 2)), v3_ = add(c.v, scale(k2, h / 2));
  const k3 = at(3, c.t + h / 2, r3, v3_);
  at(4, c.t + h, add(c.r, scale(v3_, h)), add(c.v, scale(k3, h)));
  return out;
}

describe('astro-wl: the force closure', () => {
  it('below 86 km: the field and the table at the ellipsoidal height, at the vertical case\'s recorded states (group (c))', () => {
    const S = fixture('vertical-states.json');
    const cases: Case[] = S.flights.flatMap((fl: { case: string; jd0: number; states: Record<string, any>[] }) =>
      fl.states.map((s) => ({ label: `${fl.case} t ${s.t}`, jd0: fl.jd0, t: s.t, dt: s.dt, r: vec(s.r), v: vec(s.v), force: force(s.force) })));
    expect(cases).toHaveLength(65);
    const misses: string[] = [];
    for (const c of cases) {
      // every stage of these steps is below 86 km
      expect(flightEarth(c.jd0, FLIGHT_DATA).height(c.t, c.r), c.label).toBeLessThan(10e3);
      misses.push(...compare(c));
    }
    expect({ differing: misses.length, first: misses.slice(0, 5) }).toEqual({ differing: 0, first: [] });
  });

  it('above 86 km: the field and NRLMSISE-00, at the ten orbit states of closure-states.json (group (d))', () => {
    const C = fixture('closure-states.json');
    expect([C.generator, C.seed]).toEqual(['tests/fixtures/astro/wl/make_closure.py', 20261209]);
    const cases: Case[] = C.states.map((s: Record<string, any>, k: number) => ({
      label: `orbit state ${k} (${s.height / 1e3} km)`, jd0: s.jd0, t: s.t, dt: s.dt, r: vec(s.r), v: vec(s.v), force: force(s.force) }));
    expect(cases).toHaveLength(10);
    // both drag laws, coasting and burning, and a Monte Carlo density factor among them
    expect(new Set(cases.map((c) => c.force.cd0 ?? 'slender'))).toEqual(new Set(['slender', 2.2]));
    expect(cases.filter((c) => c.force.thrustAccel > 0)).toHaveLength(5);
    expect(cases.filter((c) => c.force.densityFactor !== undefined)).toHaveLength(2);
    const misses: string[] = [];
    for (const c of cases) {
      // every state is between 86 km and the flight's 1,000 km top of drag, where the air is NRLMSISE-00's
      const h = flightEarth(c.jd0, FLIGHT_DATA).height(c.t, c.r);
      expect(h > 86e3 && h < 1000e3, `${c.label}: ${h} m`).toBe(true);
      expect(flightEarth(c.jd0, FLIGHT_DATA).density(c.t, c.r), c.label).toBeGreaterThan(0);
      misses.push(...compare(c));
    }
    expect({ differing: misses.length, first: misses.slice(0, 5) }).toEqual({ differing: 0, first: [] });
  });
});

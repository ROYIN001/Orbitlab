/**
 * `astro-wl: the vertical`, its parts (ii) and (iii) (plan S20-WL, Task 1; group (e): the guidance on the plumb line,
 * 2.ก, by the design of docs/development/handover/2026-10-18/guide-NOTES.md at c919a57). Part (i), the flight's Earth's
 * vertical against ERFA, is in tests/astro-wl-earth.test.ts.
 *   (ii) `AscentGuidance.update` given the recorded inputs of the vertical rise of vegac/sso/50, protonm/gto/50 and
 *        pslvxl/sso/50 (vertical-states.json, recorded at the base commit) with `plumb` set to the fixture's normal
 *        (vertical.json, ERFA gc2gd) returns `dir` within 1e-11 rad of `plumb`;
 *   (iii) guide-NOTES's own test (its step 2), with its quantities, Θ_f = 1° (answer 25 (ก)): r̂ the radius, d̂ the
 *        downrange on the rotating azimuth (today's, from the radial ENU frame), ĉ = r̂ × d̂ the plane's normal, n̂ the
 *        plumb line, n̂_p = normalize(n̂ − (n̂·ĉ) ĉ) its part in the plane, ĉ_n = normalize(ĉ − (ĉ·n̂) n̂) the normal of
 *        the plumb line's own vertical plane through the downrange direction. With `plumb` given, the kick is made about
 *        the plumb line (the owner's decision of 2026-12-11): its command at f = 0 is n̂ within 1e-12 rad, and at f = 1
 *        is at the kick angle from n̂ within 1e-12 rad with no part across that plane (|dir·ĉ_n| ≤ 1e-12), pitched
 *        downrange; a stored programme at θ = 90° − Θ_f has no ĉ component (within 1e-12). Without `plumb`,
 *        every command equals today's bit for bit (tests/fixtures/astro/wl/legacy/guidance.ts, the base's guidance).
 * The bounds are what double precision resolves on unit vectors.
 * It fails today: the guidance takes no `plumb` and flies the radius. The deliberate breaks: `plumb` radial; the
 * guidance ignoring `inp.plumb`; the lean not faded (iii).
 */
import { describe, expect, it } from 'vitest';
import { AscentGuidance, type GuidanceCommand, type GuidanceInputs } from '../src/physics/guidance';
import { AscentGuidance as TodaysGuidance, type GuidanceInputs as TodaysInputs } from './fixtures/astro/wl/legacy/guidance';
import { DEFAULT_GUIDANCE } from '../src/physics/defaults';
import { enuFrame } from '../src/physics/orbital';
import { ecefFromGeodetic, ellipsoidNormal } from '../src/astro/base/geodesy';
import { add, cross, dot, normalize, scale, v3, type Vec3 } from '../src/physics/vec3';
import type { GuidanceParams } from '../src/types';

const FIXTURES = import.meta.glob('./fixtures/astro/wl/{vertical-states,vertical}.json', { import: 'default', eager: true }) as Record<string, any>;
const STATES = FIXTURES['./fixtures/astro/wl/vertical-states.json'];
const NORMALS = FIXTURES['./fixtures/astro/wl/vertical.json'];
const DEG = Math.PI / 180;
/** Θ_f, answer 25 (ก): the stored programme's across-plane lean is faded out over its first degree of pitch-over. */
const THETA_F = 1;

/** The angle between two vectors, rad, by atan2 (exact near 0 and everywhere else). */
const angle = (a: Vec3, b: Vec3) => Math.atan2(
  Math.hypot(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x), a.x * b.x + a.y * b.y + a.z * b.z);
/** The recorder wrote non-finite numbers as strings. */
const revive = (o: unknown): unknown => {
  if (o === 'Infinity') return Infinity;
  if (o === '-Infinity') return -Infinity;
  if (o === 'NaN') return NaN;
  if (Array.isArray(o)) return o.map(revive);
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, revive(x)]));
  return o;
};
/** The recorder left `timeToGo` out (a function), and `burnAhead` came after it; neither the vertical rise nor the kick reads them. */
const timeToGo = (dv: number) => dv / 10;
const burnAhead = () => [];
type Inputs = GuidanceInputs & TodaysInputs;

interface Flight {
  case: string; jd0: number;
  guidance: { params: GuidanceParams; azimuthRotating: number; ascentInclination: number; insertionAltitude: number;
    insertionApoapsis: number; suborbital: unknown; plane: Vec3 | null };
  states: { t: number; phase: string; inputs: Omit<Inputs, 'timeToGo' | 'burnAhead'> }[];
}
const FLIGHTS = (STATES.flights as unknown[]).map((f) => revive(f) as Flight);

/** The guidance a recorded flight built, new or today's. */
function guidanceOf<G>(f: Flight, Guidance: new (...a: ConstructorParameters<typeof AscentGuidance>) => G): G {
  const g = f.guidance;
  return new Guidance(g.params, g.azimuthRotating, g.ascentInclination, g.insertionAltitude, g.insertionApoapsis,
    (g.suborbital ?? undefined) as ConstructorParameters<typeof AscentGuidance>[5], g.plane ?? undefined);
}

describe('astro-wl: the vertical, (ii) the vertical rise flies the plumb line', () => {
  it('returns dir within 1e-11 rad of plumb at every recorded state of the vertical rise', () => {
    expect(FLIGHTS.map((f) => f.case)).toEqual(['vegac/sso/50', 'protonm/gto/50', 'pslvxl/sso/50']);
    let n = 0;
    const misses: string[] = [];
    FLIGHTS.forEach((f, k) => {
      const normals = NORMALS.flights[k];
      expect(normals.case).toBe(f.case);
      const guidance = guidanceOf(f, AscentGuidance);
      f.states.forEach((s, j) => {
        if (s.phase !== 'vertical') return;
        const n0 = normals.normals[j];
        expect(n0.t).toBe(s.t);
        const plumb = v3(n0.normal[0], n0.normal[1], n0.normal[2]);
        const cmd: GuidanceCommand = guidance.update({ ...s.inputs, burnAhead, plumb });
        expect(cmd.phase, `${f.case} t ${s.t}`).toBe('vertical');
        const off = angle(cmd.dir, plumb);
        if (!(off <= 1e-11)) misses.push(`${f.case} t ${s.t}: ${off} rad`);
        // the radius is far enough from the plumb line here that a radial command would show
        if (j === 0) expect(angle(normalize(s.inputs.r), plumb)).toBeGreaterThan(1e-4);
        n++;
      });
    });
    expect(n).toBe(22);
    expect(misses).toEqual([]);
  });
});

describe('astro-wl: the vertical, (iii) the kick and the programme from the plumb line (guide-NOTES, step 2)', () => {
  // On Baikonur's pad (45.965° N), 100 m up, on the ISS azimuth: the plumb line leans 0.19° from the radius, most of it
  // across the plane. Its frame is the Earth-fixed one at zero angle; the guidance reads directions only.
  const lat = 45.965 * DEG, lon = 63.305 * DEG, AZIMUTH = 62 * DEG;
  const r = ecefFromGeodetic(lat, lon, 100), plumb: Vec3 = ellipsoidNormal(lat, lon);
  const { east, north, up } = enuFrame(r);
  const downrange = add(scale(north, Math.cos(AZIMUTH)), scale(east, Math.sin(AZIMUTH)));
  const c = cross(up, downrange);
  const nP = normalize(add(plumb, scale(c, -dot(plumb, c))));
  const template = revive(STATES.flights[1].states[0].inputs) as Omit<Inputs, 'timeToGo' | 'burnAhead'>;
  /** Inputs at the pad's point at time t, at rest relative to the ground (no air speed, no dynamic pressure). */
  const at = (t: number, altitudeAGL: number, withPlumb: boolean): Inputs => ({
    ...template, t, r, v: v3(0, 0, 0), vAir: v3(0, 0, 0), q: 0, altitudeAGL, altitude: altitudeAGL + 90, apoapsisAlt: altitudeAGL + 90,
    requireDownrangeKick: false, timeToGo, burnAhead, ...(withPlumb ? { plumb } : {}),
  });
  const KICK: GuidanceParams = { ...DEFAULT_GUIDANCE, kickAngle: 6, kickDuration: 8 };
  const PROGRAMME: GuidanceParams = { ...DEFAULT_GUIDANCE, pitchProgram: [[0, 90], [5, 90], [5 + THETA_F, 90 - THETA_F], [12, 80], [300, 20]] };
  /** The kick: entered at T+10 s (above the pitch-over altitude), and at its end, T+18 s, still a kick (no speed yet). */
  const kick = (G: typeof AscentGuidance | typeof TodaysGuidance, withPlumb: boolean) => {
    const g = new G(KICK, AZIMUTH, 51.6 * DEG, 200e3);
    return [g.update(at(10, KICK.pitchOverAltitude + 1, withPlumb)), g.update(at(10 + KICK.kickDuration, KICK.pitchOverAltitude + 50, withPlumb))];
  };
  /** The programme: its vertical part, then θ = 90° − Θ_f exactly (T+6 s), then further over. */
  const programme = (G: typeof AscentGuidance | typeof TodaysGuidance, withPlumb: boolean) => {
    const g = new G(PROGRAMME, AZIMUTH, 51.6 * DEG, 200e3);
    return [2, 5 + THETA_F, 9, 20].map((t) => g.update(at(t, 30 * t, withPlumb)));
  };

  it('the geometry is the case\'s: the plumb line leans off the radius, across the plane', () => {
    expect(angle(up, plumb) / DEG).toBeGreaterThan(0.15);
    expect(Math.abs(dot(plumb, c))).toBeGreaterThan(1e-3);
    expect(Math.abs(dot(nP, c))).toBeLessThan(1e-15);
  });

  it('the kick starts on the plumb line and ends at the kick angle from it, in the plumb line\'s vertical plane through the downrange', () => {
    const [start, end] = kick(AscentGuidance, true);
    expect([start.phase, end.phase]).toEqual(['kick', 'kick']);
    expect(angle(start.dir, plumb)).toBeLessThanOrEqual(1e-12);
    // ĉ_n: the part of ĉ across the plumb line, the normal of the plumb line's vertical plane through the downrange
    const cN = normalize(add(c, scale(plumb, -dot(c, plumb))));
    expect(Math.abs(dot(end.dir, cN))).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(angle(end.dir, plumb) - KICK.kickAngle * DEG)).toBeLessThanOrEqual(1e-12);
    // pitched downrange, not back
    expect(dot(end.dir, downrange)).toBeGreaterThan(0);
  });

  it('a stored programme at θ = 90° − Θ_f has no across-plane part', () => {
    const [vertical, faded] = programme(AscentGuidance, true);
    expect([vertical.phase, faded.phase]).toEqual(['vertical', 'pitchProgram']);
    expect(angle(vertical.dir, plumb)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(dot(faded.dir, c))).toBeLessThanOrEqual(1e-12);
  });

  it('without plumb, every command is today\'s, bit for bit', () => {
    expect(kick(AscentGuidance, false)).toEqual(kick(TodaysGuidance, false));
    expect(programme(AscentGuidance, false)).toEqual(programme(TodaysGuidance, false));
    // and the recorded vertical rises and kicks of the three flights, replayed in order
    for (const f of FLIGHTS) {
      const now = guidanceOf(f, AscentGuidance), today = guidanceOf(f, TodaysGuidance);
      for (const s of f.states) {
        const inputs: Inputs = { ...s.inputs, timeToGo, burnAhead };
        expect(now.update(inputs), `${f.case} t ${s.t}`).toEqual(today.update(inputs));
      }
    }
  });
});

/**
 * `astro-wl: the kick's frame` (plan S20-WL, Task 3; the owner's decision of 2026-12-11, later, docs/DECISIONS.md):
 * the pitch-over kick is made about the plumb line. It tilts from the plumb line toward the planned heading in the
 * local-level frame and sheds nothing across the flight plane. Group (e)'s kick turned "from the plumb line into the
 * plane", so the vertical it was measured from lost the plumb line's lean across the plane (0.16° at Cape Canaveral,
 * up to 0.19° at 45°); during a kick of 1.5° to 4° the thrust then leaned across the plane, and the vehicle left the
 * kick 5° to 8.6° off the plan's launch azimuth (docs/development/reports/W-L-report.md, `## Task 3, "Then", item 3`,
 * "What Falcon 9's row showed"; tests/fixtures/astro/evidence/wl-cross/results.txt, §4 to §6).
 *
 *   K1  The heading flown after the kick is the plan's. Each row, in the point mass (`flyCase(c)`) and in the six-DOF
 *       (calm, seed 20260919), at the first step at or after T+90 s: the Earth-relative velocity v − ω × r (ω =
 *       OMEGA_EARTH about +z), its heading in the local-level frame of the flight's own vertical (up =
 *       `sim.earth.vertical(t, r)`, east = normalize(ẑ × up), north = up × east; heading = atan2(v·east, v·north)),
 *       within 2.5° of `sim.plan.azimuthRotating` (wrapped to ±180°).
 *   K2  The two models leave together: `falcon9/leo/50`, both models, at the first step at or after T+160 s, the unit
 *       normals r × v within 1.0° of each other.
 *   K3  The kick's command has no part across the local-level heading: `AscentGuidance` alone, kicks of 1.5° and 6°,
 *       pads at 5.2°, 28.5° and 62.9° N, azimuths 45°, 90° and 135° in the rotating frame, driven through the vertical
 *       rise and the kick with `plumb` the WGS-84 normal and the air velocity along it (30 to 100 m/s, so the kick
 *       begins and does not end). At ten instants through the kick |dir · (plumb × downrange)| ≤ 5e-5, downrange laid
 *       out at the constructor's azimuth in the plumb line's own horizon.
 *   K4  What must not move: (i) without `plumb`, K3's command is the base's, bit for bit (three commands recorded at
 *       `21391fda`); (ii) the stored programme's rows of K1 (Soyuz-2.1a and 2.1b), their heading error the value
 *       recorded at `21391fda`, exactly.
 *   K6  The kick ends on the angle from the plumb line (the end test, as K3 holds the command): `AscentGuidance` alone,
 *       the point mass's form (`requireDownrangeKick` absent), K3's kicks, pads and azimuths with `plumb` given, driven
 *       as K3 is and on past the kick's duration along `plumb` (still `'kick'`), then one update with the air velocity
 *       (and `vGround`, the same vector) at θ − δ from `plumb` toward the downrange of `plumb`'s own horizon: still
 *       `'kick'`; then one at θ + δ: `'gravityTurn'`. θ the kick angle, δ = 1e-6 rad.
 *
 * K6's δ and what it can tell. Measured from the flight plane's own vertical (the design the owner replaced), a
 * velocity at θ − δ from the plumb line stands at about √((θ − δ)² + ε²) from that vertical, ε = plumb · ĉ the plumb
 * line's lean across the plane, ĉ the unit normal of the plane through the radius and the launch azimuth (as
 * tests/astro-wl-vertical.test.ts (iii) lays it out), which passes θ by ε²/2θ; so the first of the two updates ends
 * the kick there. δ is fixed at 1e-6 rad, far above the arithmetic's resolution of the angle and, on the rows that
 * can tell the frames apart, ten times or more below ε²/2θ. The case computes ε for each row and checks this split:
 * ε = 1.99e-3 (azimuths 45° and 135°) and 2.81e-3 (90°) at 28.5° N, 1.93e-3 and 2.73e-3 at 62.9° N, so ε²/2θ = 71 δ to
 * 151 δ for the 1.5° kick and 17.8 δ to 37.7 δ for the 6° kick: these twelve rows tell the frames apart. At 5.2° N,
 * ε = 4.27e-4 and 6.04e-4, ε²/2θ = 3.5 δ to 7.0 δ (1.5°) and 0.87 δ to 1.7 δ (6°): those six rows assert both phases
 * but cannot tell the two frames apart. Not held by K6: the six-DOF's form of the end test (`requireDownrangeKick`,
 * the downrange part of the ground velocity over its part along the vertical), which differs between the two frames
 * only at ε²·θ/2, about 1e-7 rad.
 *
 * Where the bounds come from (fixed before any run here, from the orchestrating session's measurements at the head
 * and on a scratch tree with the kick about the plumb line, `kick-plumb.diff.txt`; results.txt §5, measured in the
 * frame of the radius, which shows a climb of u m/s as u × 0.003 toward the pole, up to about 0.3° from this frame):
 * K1's 2.5° stands above every row's figure with the kick about the plumb line (at most 1.6°) and below the seven
 * 1.5° kicks' figures at the head (5.0° to 8.6°); K2's 1.0° above 0.06° with the kick about the plumb line (0.2° at
 * W-L's base) and below 6.2° at the head; K3's 5e-5 is the second order of the 0.003 rad lean (the flight's downrange
 * is laid out from the radius's horizon, the case's from the plumb line's), against today's 0.001 to 0.003.
 * Measured in this frame at `21391fda`: K1 fails on the seven 1.5° kicks in both models (5.21° to 9.02°; Falcon 9's
 * six-DOF, a 3.5° kick, 3.19°) and on the three of 3° to 4° (2.34° to 4.51°: all but Angara-A5's six-DOF); K2 6.22°;
 * K3 4.2e-4 to 2.8e-3, at every pad. With the kick about the plumb line every case passes: K1 at most 1.56°
 * (Angara-A5's point mass), K2 0.060°, K3 at most 2.1e-7.
 * Soyuz-2.1b's pair in K4 was read again on its sourced data (S20-LV, LV-2, docs/DECISIONS.md of 2026-12-23):
 * 0.41918669899166616 and 0.5799540132958327 before.
 */
import { describe, expect, it } from 'vitest';
import { allCases, caseKey, flyCase } from './fleet-harness';
import type { Simulation } from '../src/physics/simulation';
import { AscentGuidance, type GuidanceCommand, type GuidanceInputs } from '../src/physics/guidance';
import { DEFAULT_GUIDANCE } from '../src/physics/defaults';
import { OMEGA_EARTH } from '../src/physics/constants';
import { ecefFromGeodetic, ellipsoidNormal } from '../src/astro/base/geodesy';
import { add, cross, dot, normalize, scale, v3, type Vec3 } from '../src/physics/vec3';
import { enuFrame } from '../src/physics/orbital';

const DEG = Math.PI / 180;
/** The angle between two vectors, rad, by atan2 (exact near 0). */
const angle = (a: Vec3, b: Vec3) => Math.atan2(Math.hypot(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x), dot(a, b));
const wrapDeg = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
/** The local-level frame of a vertical: east = normalize(ẑ × up), north = up × east. */
const levelFrame = (up: Vec3) => {
  const east = normalize(cross(v3(0, 0, 1), up));
  return { east, north: cross(up, east) };
};

// ---------------------------------------------------------------------------------------------------------------
// K1, K2: the flights
// ---------------------------------------------------------------------------------------------------------------

const K1_BOUND_DEG = 2.5;
const K2_BOUND_DEG = 1.0;
/** The seven launchers whose kick is 1.5° in the point mass: 5.1° to 8.6° off at the head. */
const SHORT_KICK = ['longmarch2d/leo/50', 'saturnv/leo/50', 'falconheavy/leo/50', 'falcon9/leo/50', 'starship/leo/50', 'h3/leo/50', 'longmarch5/leo/50'];
/** Kicks of 3° to 4° (Angara-A5 3.1° / 8°): 2.2° to 4.4° at the head. */
const MID_KICK = ['angaraa5/leo/25', 'longmarch3be/leo/50', 'vulcan/leo/50'];
/** Kicks of 3° to 8°: within 1.8° at the head. */
const LONG_KICK = ['h2a202/leo/50', 'protonm/leo/50', 'atlasv551/leo/50', 'electron/leo/50', 'ariane64/leo/50', 'sputnik8k71ps/leo/50', 'vostok8k72k/leo/50'];
/** A stored pitch programme, no kick. */
const PROGRAMME = ['soyuz21a/leo/50', 'soyuz21b/leo/50'];
/**
 * K4 (ii): the programme rows' heading error at T+90 s, deg, as `21391fda` flies them (recorded there; the kick's
 * frame must not move them by a bit).
 */
const PROGRAMME_RECORDED: Record<string, { pointMass: number; sixDof: number }> = {
  'soyuz21a/leo/50': { pointMass: 0.42320192842089455, sixDof: 0.35475020677404245 },
  'soyuz21b/leo/50': { pointMass: 0.419847830381741, sixDof: 0.5303900293080233 },
};

type Model = 'pointMass' | 'sixDof';
interface Mark { t: number; r: Vec3; v: Vec3; headingErrDeg: number }
class Stop extends Error {}

/** The Earth-relative heading at the step, less the plan's azimuth, deg (K1's measure). */
function headingError(sim: Simulation): number {
  const { r, v, t } = sim.state;
  const vRel = v3(v.x + OMEGA_EARTH * r.y, v.y - OMEGA_EARTH * r.x, v.z);
  const { east, north } = levelFrame(sim.earth.vertical(t, r));
  return wrapDeg((Math.atan2(dot(vRel, east), dot(vRel, north)) - sim.plan.azimuthRotating) / DEG);
}

const flights = new Map<string, Mark[]>();
/** Each row flown once per model, to the first step at or after each mark (T+90 s; Falcon 9 also T+160 s). */
function fly(key: string, model: Model): Mark[] {
  const id = `${key} ${model}`;
  const known = flights.get(id);
  if (known) return known;
  const c = allCases().find((x) => caseKey(x) === key);
  if (!c) throw new Error(`no fleet case ${key}`);
  const marks = key === 'falcon9/leo/50' ? [90, 160] : [90];
  const out: Mark[] = [];
  try {
    flyCase(c, 'cubesats', model === 'sixDof' ? { model: 'sixDof', wind: 'calm', seed: 20260919 } : undefined, (sim) => {
      if (sim.state.t < marks[out.length]) return;
      out.push({ t: sim.state.t, r: { ...sim.state.r }, v: { ...sim.state.v }, headingErrDeg: headingError(sim) });
      if (out.length === marks.length) throw new Stop();
    });
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
  }
  expect(out.length, `${id}: reached T+${marks.join(', T+')} s`).toBe(marks.length);
  flights.set(id, out);
  return out;
}

/** Figures for the report, written only when WL_KICK_OUT names a file (no assertion reads them). */
const OUT = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.WL_KICK_OUT;
const writeOut = OUT
  ? ((await import(/* @vite-ignore */ 'node:' + 'fs')) as { writeFileSync(path: string, text: string): void }).writeFileSync : undefined;
const figures: Record<string, unknown> = {};
const record = (k: string, x: unknown) => {
  figures[k] = x;
  if (OUT && writeOut) writeOut(OUT, JSON.stringify(figures, null, 1));
};

describe('astro-wl: the kick\'s frame, K1 the heading flown after the kick is the plan\'s', () => {
  it.each([...SHORT_KICK, ...MID_KICK, ...LONG_KICK, ...PROGRAMME])('%s: both models within 2.5° of the plan\'s azimuth at T+90 s', (key) => {
    for (const model of ['pointMass', 'sixDof'] as const) {
      const m = fly(key, model)[0];
      record(`K1 ${key} ${model}`, { t: m.t, headingErrDeg: m.headingErrDeg });
      expect.soft(Math.abs(m.headingErrDeg), `${key} ${model} at T+${m.t.toFixed(2)} s: ${m.headingErrDeg.toFixed(2)}° off the plan`)
        .toBeLessThanOrEqual(K1_BOUND_DEG);
    }
  }, 120_000);
});

describe('astro-wl: the kick\'s frame, K2 the two models leave together', () => {
  it('falcon9/leo/50: the planes r × v of the point mass and the six-DOF within 1.0° at T+160 s', { timeout: 120_000 }, () => {
    const [pm, six] = (['pointMass', 'sixDof'] as const).map((model) => fly('falcon9/leo/50', model)[1]);
    const apart = angle(cross(pm.r, pm.v), cross(six.r, six.v)) / DEG;
    record('K2 falcon9/leo/50', { tPointMass: pm.t, tSixDof: six.t, planesApartDeg: apart });
    expect(apart, `the planes ${apart.toFixed(3)}° apart`).toBeLessThanOrEqual(K2_BOUND_DEG);
  });
});

describe('astro-wl: the kick\'s frame, K4 (ii) the stored programme does not move', () => {
  it.each(PROGRAMME)('%s: the heading error at T+90 s is the one recorded at 21391fda, exactly', (key) => {
    for (const model of ['pointMass', 'sixDof'] as const) {
      expect.soft(fly(key, model)[0].headingErrDeg, `${key} ${model}`).toBe(PROGRAMME_RECORDED[key][model]);
    }
  }, 120_000);
});

// ---------------------------------------------------------------------------------------------------------------
// K3, K4 (i): the guidance alone
// ---------------------------------------------------------------------------------------------------------------

const K3_BOUND = 5e-5;
const PADS = [{ lat: 5.2, lon: -52.8 }, { lat: 28.5, lon: -80.6 }, { lat: 62.9, lon: 40.6 }];
const AZIMUTHS = [45, 90, 135];
const KICKS = [1.5, 6];
const PITCH_OVER = 100, KICK_DURATION = 10;
const timeToGo = (dv: number) => dv / 10;

/**
 * The guidance flown up its pad's vertical: three states of the vertical rise below the pitch-over height, then ten
 * instants spread evenly over the kick's duration (the first enters it), at 30 to 100 m/s along the plumb line, so
 * that the kick begins and, with no speed downrange, does not end. In the Earth-fixed frame at zero angle: the
 * guidance reads directions only.
 */
function driveKick(pad: { lat: number; lon: number }, azDeg: number, kickDeg: number, withPlumb: boolean) {
  const lat = pad.lat * DEG, lon = pad.lon * DEG, az = azDeg * DEG;
  const plumb = ellipsoidNormal(lat, lon);
  const inc = Math.acos(Math.cos(lat) * Math.sin(az));
  const g = new AscentGuidance({ ...DEFAULT_GUIDANCE, pitchProgram: undefined, pitchOverAltitude: PITCH_OVER, kickAngle: kickDeg, kickDuration: KICK_DURATION },
    az, inc, 200e3);
  const at = (t: number, h: number, speed: number): GuidanceInputs => {
    const vel = scale(plumb, speed);
    return {
      t, r: ecefFromGeodetic(lat, lon, h + 10), v: vel, vAir: vel, vGround: vel, requireDownrangeKick: true,
      altitudeAGL: h, altitude: h + 10, height: h + 10, q: 0.5 * 1.225 * speed * speed,
      thrustAccelFull: 15, thrustAccel: 15, timeToGo, stageBurnTimeLeft: 150, stageDvLeft: 4000, nextStageAccel: 10,
      kickStageAccel: -1, apoapsisAlt: h + 10, isFirstStage: true, maxAccel: 40, maxQPlacard: 50_000,
      ...(withPlumb ? { plumb } : {}),
    };
  };
  const rise = [[0, 20, 30], [2, 50, 30], [4, 80, 30]].map(([t, h, s]) => g.update(at(t, h, s)));
  const kick: { t: number; cmd: GuidanceCommand }[] = [];
  for (let k = 0; k < 10; k++) {
    const t = 6 + (k * KICK_DURATION) / 9, speed = 30 + (70 * k) / 9;
    kick.push({ t, cmd: g.update(at(t, 120 + 6 * k * speed / 9, speed)) });
  }
  const { east, north } = levelFrame(plumb);
  const downrange = add(scale(north, Math.cos(az)), scale(east, Math.sin(az)));
  return { plumb, downrange, across: normalize(cross(plumb, downrange)), rise, kick };
}

describe('astro-wl: the kick\'s frame, K3 the kick\'s command has no part across the local-level heading', () => {
  for (const kickDeg of KICKS) {
    for (const pad of PADS) {
      it(`a ${kickDeg}° kick at ${pad.lat}° N, azimuths ${AZIMUTHS.join(', ')}°: |dir · (plumb × downrange)| ≤ 5e-5 at ten instants`, () => {
        for (const azDeg of AZIMUTHS) {
          const { across, downrange, rise, kick } = driveKick(pad, azDeg, kickDeg, true);
          expect(rise.map((c) => c.phase), `az ${azDeg}°: the rise`).toEqual(['vertical', 'vertical', 'vertical']);
          expect(kick.map((k) => k.cmd.phase), `az ${azDeg}°: the kick begins and does not end`).toEqual(Array(10).fill('kick'));
          const off = kick.map((k) => Math.abs(dot(k.cmd.dir, across)));
          const worst = Math.max(...off);
          record(`K3 ${kickDeg} ${pad.lat} ${azDeg}`, worst);
          expect.soft(worst, `${kickDeg}° kick, ${pad.lat}° N, az ${azDeg}°: largest across part ${worst.toExponential(3)}`).toBeLessThanOrEqual(K3_BOUND);
          // and the case is not empty: by the kick's end the command has pitched downrange
          expect(dot(kick[9].cmd.dir, downrange), `az ${azDeg}°: pitched downrange`).toBeGreaterThan(0);
        }
      });
    }
  }
});

/** K4 (i): without `plumb`, at 28.5° N, azimuth 90°, the 6° kick, its 1st, 6th and 10th instants, as `21391fda` returns them. */
const NO_PLUMB_RECORDED: [number, number, number][] = [
  [0.14375218300534412, -0.8683365459895072, 0.4746861624065007],
  [0.20087303876850018, -0.8573708505005714, 0.4738831575481825],
  [0.24608954505620334, -0.8465073724334512, 0.4720860135926983],
];

describe('astro-wl: the kick\'s frame, K4 (i) without plumb the command is the base\'s', () => {
  it('three commands of K3\'s kick with no plumb given are 21391fda\'s, bit for bit', () => {
    const { kick } = driveKick(PADS[1], 90, 6, false);
    const got = [0, 5, 9].map((k) => kick[k].cmd.dir);
    record('K4 (i)', got.map((d) => [d.x, d.y, d.z]));
    got.forEach((d, j) => {
      expect.soft(d.x, `instant ${j} x`).toBe(NO_PLUMB_RECORDED[j][0]);
      expect.soft(d.y, `instant ${j} y`).toBe(NO_PLUMB_RECORDED[j][1]);
      expect.soft(d.z, `instant ${j} z`).toBe(NO_PLUMB_RECORDED[j][2]);
    });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// K6: the kick's end test, measured from the plumb line
// ---------------------------------------------------------------------------------------------------------------

/** K6's margin on each side of the kick angle, rad: fixed before any run, ten times or more below ε²/2θ on the rows that tell the frames apart (17.8 δ at the least). */
const K6_DELTA = 1e-6;
/** The rows (pad's latitude) whose ε²/2θ is at least 10 δ for both kicks; the 5.2° N pad's rows cannot tell the frames apart. */
const K6_TELLING_PADS = [28.5, 62.9];

/**
 * K3's drive, the point mass's form (`requireDownrangeKick` absent), carried past the kick's duration: K3's rise and
 * ten instants along `plumb`, one more at T+18 s along it (the kick's duration passed, the angle nil), then one at
 * θ − δ and one at θ + δ from `plumb`, tilted toward the downrange of `plumb`'s own horizon. `vAir` and `vGround`
 * are the same vector throughout.
 */
function driveKickEnd(pad: { lat: number; lon: number }, azDeg: number, kickDeg: number) {
  const lat = pad.lat * DEG, lon = pad.lon * DEG, az = azDeg * DEG;
  const plumb = ellipsoidNormal(lat, lon);
  const inc = Math.acos(Math.cos(lat) * Math.sin(az));
  const g = new AscentGuidance({ ...DEFAULT_GUIDANCE, pitchProgram: undefined, pitchOverAltitude: PITCH_OVER, kickAngle: kickDeg, kickDuration: KICK_DURATION },
    az, inc, 200e3);
  const { east, north } = levelFrame(plumb);
  const downrange = add(scale(north, Math.cos(az)), scale(east, Math.sin(az)));
  /** the velocity at `tilt` rad from `plumb`, toward `downrange` */
  const along = (tilt: number, speed: number) => scale(add(scale(plumb, Math.cos(tilt)), scale(downrange, Math.sin(tilt))), speed);
  const at = (t: number, h: number, vel: Vec3): GuidanceInputs => {
    const speed = Math.hypot(vel.x, vel.y, vel.z);
    return {
      t, r: ecefFromGeodetic(lat, lon, h + 10), v: vel, vAir: vel, vGround: vel,
      altitudeAGL: h, altitude: h + 10, height: h + 10, q: 0.5 * 1.225 * speed * speed,
      thrustAccelFull: 15, thrustAccel: 15, timeToGo, stageBurnTimeLeft: 150, stageDvLeft: 4000, nextStageAccel: 10,
      kickStageAccel: -1, apoapsisAlt: h + 10, isFirstStage: true, maxAccel: 40, maxQPlacard: 50_000, plumb,
    };
  };
  const rise = [[0, 20, 30], [2, 50, 30], [4, 80, 30]].map(([t, h, s]) => g.update(at(t, h, along(0, s))));
  const kick: GuidanceCommand[] = [];
  for (let k = 0; k < 10; k++) {
    const t = 6 + (k * KICK_DURATION) / 9, speed = 30 + (70 * k) / 9;
    kick.push(g.update(at(t, 120 + 6 * k * speed / 9, along(0, speed))));
  }
  const theta = kickDeg * DEG;
  const past = g.update(at(18, 800, along(0, 100)));
  const below = g.update(at(19, 900, along(theta - K6_DELTA, 100)));
  const above = g.update(at(20, 1000, along(theta + K6_DELTA, 100)));
  // ε: the plumb line's lean across the plane through the radius and the launch azimuth (the vertical file's (iii))
  const { east: eR, north: nR, up } = enuFrame(ecefFromGeodetic(lat, lon, 1010));
  const cHat = normalize(cross(up, add(scale(nR, Math.cos(az)), scale(eR, Math.sin(az)))));
  const eps = dot(plumb, cHat);
  return { rise, kick, past, below, above, eps, gap: (eps * eps) / (2 * theta) };
}

describe('astro-wl: the kick\'s frame, K6 the kick ends on the angle from the plumb line', () => {
  for (const kickDeg of KICKS) {
    for (const pad of PADS) {
      const tells = K6_TELLING_PADS.includes(pad.lat);
      it(`a ${kickDeg}° kick at ${pad.lat}° N, azimuths ${AZIMUTHS.join(', ')}°: still a kick at θ − 1e-6 rad, a gravity turn at θ + 1e-6 rad${tells ? '' : ' (this pad cannot tell the two frames apart)'}`, () => {
        for (const azDeg of AZIMUTHS) {
          const { rise, kick, past, below, above, eps, gap } = driveKickEnd(pad, azDeg, kickDeg);
          record(`K6 ${kickDeg} ${pad.lat} ${azDeg}`, { eps, gapOverDelta: gap / K6_DELTA, phases: [past.phase, below.phase, above.phase] });
          // the header's split of the rows is the computed one
          expect(gap >= 10 * K6_DELTA, `az ${azDeg}°: ε ${eps.toExponential(3)}, ε²/2θ ${(gap / K6_DELTA).toFixed(2)} δ`).toBe(tells);
          expect(rise.map((c) => c.phase), `az ${azDeg}°: the rise`).toEqual(['vertical', 'vertical', 'vertical']);
          expect(kick[0].phase, `az ${azDeg}°: the kick begins`).toBe('kick');
          expect(past.phase, `az ${azDeg}°: past the kick's duration, along the plumb line`).toBe('kick');
          expect(below.phase, `az ${azDeg}°: at θ − δ from the plumb line`).toBe('kick');
          expect(above.phase, `az ${azDeg}°: at θ + δ from the plumb line`).toBe('gravityTurn');
        }
      });
    }
  }
});

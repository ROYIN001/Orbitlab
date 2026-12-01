"""W-L measurement (plan S20-WL §4c, §4g, §4i): the scratch switches, as text substitutions.

    python3 apply_seams.py <scratch tree> <switch> [<switch> ...]

Run on a throwaway tree of the app (a detached `git worktree add` of the base commit), never on a
branch that is committed. Each switch is the smallest edit that moves one seam; together they compose
(`G W V S` is the all-together tree of 4c). Every substitution must match exactly once, so the script
stops on a tree it was not written for (main at d61d9654; the plan branch's b560f42f has the same src).

Switches of 4c (the Launch seams):
  G   J2 from the base: point-mass ascent, orbit and debris on the base field's degree-2 term
      (`fieldAcceleration(EGM2008_20, r, 2, 0)`: EGM2008's GM, radius and C20); the point-mass coast
      (`simulation.ts`, was `propagateKepler`) and the three point-mass coast forecasts of the burn
      planner (`sim/burns.ts`) on that field, RK4 in steps of at most 10 s.
  Ga  the first part of G only (the force model; coasts and forecasts stay Kepler).
  Gb  G without the planner's forecasts (the coast flown on J2, forecast on Kepler).
  W   pads and heights on WGS-84 through `src/astro/base/geodesy.ts`: `groundPositionEci` by
      `ecefFromGeodetic` (catalogue latitude taken as geodetic), `eciToLatLon` by `geodeticFromEcef`,
      every height of `simulation.ts` and `sim/forces.ts` and the six-DOF's air (`rigid/runtime.ts`)
      above the ellipsoid; the pad's Earth-fixed unit vector and the landed body's surface to match.
  V   the guidance's vertical on the ellipsoid normal: `AscentGuidance.update` takes East/North/Up from
      `enuBasis` at the geodetic latitude (vertical rise, kick, stored programmes, gravity turn), its
      closed loop stays radial; the vehicle's attitude on the pad along the same normal.
  S   sidereal time from the base: `gmst(jd)` is `gmst1982(jd2(jd))` (UT1 = UTC), and the flight's angle
      is that function at the clock's date (one rate) in place of `gmst0 + OMEGA_EARTH * t`.

Switches of 4g (one constant to the base's value):
  K-GM     MU_EARTH 3.986004418e14 -> 3.986004415e14 (EGM2008_20.gm)
  K-J2     J2_EARTH 1.08262668e-3 -> -C20 * sqrt(5) of EGM2008_20 rescaled from its radius 6,378,136.3 m to
           R_EARTH 6,378,137 m, J2 (6378136.3 / 6378137)^2 = 1.0826259362159724e-3 (revision of 2026-12-01)
  K-J2-EGM J2_EARTH -> -C20 * sqrt(5) of EGM2008_20 at its own radius (1.0826261738522227e-3): the value of the
           first version of 4g, kept to reproduce tables.txt's KJ2 rows; it pairs EGM2008's C20 with a radius
           that is not EGM2008's
  K-OMEGA  OMEGA_EARTH 7.2921159e-5 -> 7.292115855306589e-5, the rate of the base's gmst1982 (frames.ts:250):
           DS2R * (1 + B / (DJC * DAYSEC)) with its own B = 8640184.812866, at J2000 (in 2026 the t-terms add
           1.1e-15). OMEGA_EARTH is the rate of the sidereal angle theta = gmst0 + OMEGA_EARTH t
           (simulation.ts:843), so its counterpart is a sidereal-time rate (revision of 2026-12-01)
  K-ERA    OMEGA_EARTH -> 7.292115146706979e-5 (frames.ts EARTH_ROTATION_RATE, the rate of the Earth rotation
           angle against UT1): the value of the first version of 4g, kept to reproduce tables.txt's KOM rows.
           It is not the counterpart of OMEGA_EARTH (a sidereal-time rate); the review of 2026-12-01 found it
  K-ISS420 the rendezvous target's 418 km (`rendezvous/station.ts`) -> 420 km, the value of `issRaanAt`
  K-ISS418 `issRaanAt`'s 420 km (`mission.ts` ISS_A) -> 418 km, the value of the rendezvous target
  K-TDB    Apollo's TDB - UTC in 1969: the constant 39.75 s -> the base's time.ts at each instant
           (TAI - UTC with its 1968-1971 drift + 32.184 s + the two-term TDB - TT), at its three uses
  K-R      R_EARTH 6378137 -> 6378136.3 (EGM2008_20.radius), for the Orbit-test run only

Variant of 4c (revision of 2026-12-01, written after the review from the first version's description):
  Gj   G with the six-DOF's judging in point mass too: `judgedElements` and `finalPhysicalCorrection`
       (`sim/burns.ts`) without their six-DOF condition, so the planner judges and corrects on the physical
       apsides. The first version's tree of this attempt was not kept; this is a reconstruction.

Variant of 4d only (revision of 2026-12-01, for the time per flight):
  Gac  Ga with the degree-2 term in closed form (the formula of `gravityJ2`) at EGM2008's own GM, radius and
       C20, in place of the general `fieldAcceleration(EGM2008_20, r, 2, 0)`; timed, not judged.

Instruments (change no number): H6 records what each flight of the six-DOF hash file did (WL_SIXDOF_OUT);
I  counts the e >= 1 branch of `propagateKepler` and records,
  at each call, the distance to `keplerUniversal` of the same state and step.
T  (revision of 2026-12-01) when `globalThis.__wlT` is set: counts the evaluations of the point-mass force
  closure (`sim/forces.ts`) by context, and the steps and wall time of `stepOnce` by the status the step
  starts in ('main:<status>': the dispatch and what precedes it; 'debris': `stepDebris`; 'rest': the angle,
  `updateDerived`, the scheduled actions and the telemetry sample). Applies on today's tree and on Ga/Gac.
"""
import math, sys, pathlib

tree = pathlib.Path(sys.argv[1])
switches = sys.argv[2:]


def sub(rel, old, new, count=1):
    p = tree / rel
    s = p.read_text()
    n = s.count(old)
    if n != count:
        raise SystemExit(f'{rel}: expected {count} of {old[:70]!r}, found {n}')
    p.write_text(s.replace(old, new))


def append(rel, text):
    p = tree / rel
    p.write_text(p.read_text() + text)


VEC3_ORBITAL = "import { Vec3, v3, add, sub, scale, dot, cross, norm, normalize } from './vec3';\n"
SIM_ORBITAL = 'groundVelocityEci, eciToLatLon,'


def orbital_import(line):
    sub('src/physics/orbital.ts', VEC3_ORBITAL, VEC3_ORBITAL + line + '\n')


def sim_orbital_name(name):
    sub('src/physics/simulation.ts', SIM_ORBITAL, f'{SIM_ORBITAL} {name},')


def g_field():
    sub('src/physics/gravity.ts', "import { Vec3, v3, norm } from './vec3';\n",
        "import { Vec3, v3, norm } from './vec3';\nimport { fieldAcceleration } from '../astro/base/gravity';\n"
        "import { EGM2008_20 } from '../astro/base/egm2008-20';\nimport { rk4Step } from './integrator';\n")
    append('src/physics/gravity.ts', '''
/** W-L scratch: the base field's degree-2 zonal term (EGM2008's own GM, radius and C20). */
export function baseJ2(r: Vec3): Vec3 {
  return fieldAcceleration(EGM2008_20, r, 2, 0);
}

/** W-L scratch: a coast under baseJ2, RK4 in steps of at most 10 s. */
export function coastJ2(r: Vec3, v: Vec3, dt: number): { r: Vec3; v: Vec3 } {
  const n = Math.max(1, Math.ceil(Math.abs(dt) / 10));
  const h = dt / n;
  let s = { r, v };
  for (let k = 0; k < n; k++) s = rk4Step(0, s, h, (_t, rr) => baseJ2(rr));
  return s;
}
''')
    sub('src/physics/sim/forces.ts', "import { gravity, gravityJ2 } from '../gravity';", "import { baseJ2 } from '../gravity';")
    sub('src/physics/sim/forces.ts', 'let a = useJ2 ? gravityJ2(r) : gravity(r);', 'let a = baseJ2(r); void useJ2;')


def g_coast():
    sub('src/physics/simulation.ts', "import { gravity, gravityJ2 } from './gravity';", "import { gravity, gravityJ2, coastJ2 } from './gravity';")
    sub('src/physics/simulation.ts', '      next = propagateKepler(s.r, s.v, dt);\n', '      next = coastJ2(s.r, s.v, dt);\n')


def g_forecast():
    p = 'src/physics/sim/burns.ts'
    sub(p, 'propagateJ2Coast(s, tGo) : propagateKepler(s.r, s.v, tGo);', 'propagateJ2Coast(s, tGo) : coastJ2(s.r, s.v, tGo);')
    sub(p, '          : propagateKepler(s.r, s.v, tGo);', '          : coastJ2(s.r, s.v, tGo);')
    sub(p, '        : propagateKepler(s.r, s.v, Math.max(0, s.nextBurnTime - s.t));', '        : coastJ2(s.r, s.v, Math.max(0, s.nextBurnTime - s.t));')
    sub(p, "timeToPeriapsis, propagateKepler, planeNormal, visViva } from '../orbital';",
        "timeToPeriapsis, planeNormal, visViva } from '../orbital';\nimport { coastJ2 } from '../gravity';")


def w():
    o = 'src/physics/orbital.ts'
    orbital_import("import { ecefFromGeodetic, geodeticFromEcef } from '../astro/base/geodesy';")
    sub(o, '''  const R = R_EARTH + altM;
  const lam = lonRad + theta;
  return v3(R * Math.cos(latRad) * Math.cos(lam), R * Math.cos(latRad) * Math.sin(lam), R * Math.sin(latRad));''',
        '  return ecefFromGeodetic(latRad, lonRad + theta, altM); // W-L scratch: WGS-84, catalogue latitude geodetic')
    sub(o, '''  const rm = norm(r);
  const lat = Math.asin(r.z / rm);
  const lon = wrapPi(Math.atan2(r.y, r.x) - theta);
  return { lat, lon, alt: rm - R_EARTH };''', '''  const g = geodeticFromEcef(r); // W-L scratch: WGS-84
  return { lat: g.lat, lon: wrapPi(g.lon - theta), alt: g.h };''')
    append(o, '''
/** W-L scratch: height above the WGS-84 ellipsoid (the base's inverse). */
export function heightOf(r: Vec3): number {
  return geodeticFromEcef(r).h;
}
''')
    f = 'src/physics/sim/forces.ts'
    sub(f, "import { atmosphere } from '../atmosphere';", "import { atmosphere } from '../atmosphere';\nimport { heightOf } from '../orbital';")
    sub(f, '    const alt = rm - R_EARTH;\n', '    const alt = heightOf(r); void rm;\n')
    sm = 'src/physics/simulation.ts'
    sim_orbital_name('heightOf')
    sub(sm, 'return { r, v, alt: norm(r) - R_EARTH, el:', 'return { r, v, alt: heightOf(r), el:')
    sub(sm, 'atmosphere(Math.max(0, norm(s.r) - R_EARTH)).p', 'atmosphere(Math.max(0, heightOf(s.r))).p', 2)
    sub(sm, '    const alt = rm - R_EARTH;\n    const standard = atmosphere(alt);', '    const alt = heightOf(s.r); void rm;\n    const standard = atmosphere(alt);')
    sub(sm, '    const altNew = norm(s.r) - R_EARTH;', '    const altNew = heightOf(s.r);')
    sub(sm, '''      if (norm(s.r) - R_EARTH < 80e3) {
        this.event('evt.reentry', 'fail', { alt: Math.round((norm(s.r) - R_EARTH) / 1000) });''', '''      if (heightOf(s.r) < 80e3) {
        this.event('evt.reentry', 'fail', { alt: Math.round(heightOf(s.r) / 1000) });''')
    sub(sm, '      const atm = atmosphere(Math.max(0, norm(s.r) - R_EARTH));\n      const vAirO', '      const atm = atmosphere(Math.max(0, heightOf(s.r)));\n      const vAirO')
    sub(sm, '    const alt = norm(s.r) - R_EARTH;\n    if (alt < 80e3) {', '    const alt = heightOf(s.r);\n    if (alt < 80e3) {')
    sub(sm, '    s.altitude = geo ? geo.h : rm - R_EARTH;', '    s.altitude = geo ? geo.h : heightOf(s.r); void rm;')
    sub(sm, '    this.padEcef = v3(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat));',
        '    this.padEcef = normalize(groundPositionEci(lat, lon, this.site.altitude, 0));')
    sub(sm, '''    const surface = R_EARTH + this.groundElevation(s.r);
    if (s.rigid && this.rigidRuntime?.snapshot) {
      // The lowest point of the body on the surface: the engines' end, upright.
      const snapshot = this.rigidRuntime.snapshot;
      const base = add(s.r, quatRotate(s.rigid.attitudeQ, sub(snapshot.activeBase, snapshot.cg)));
      s.r = addScaled(s.r, up, surface - norm(base));
    } else {
      s.r = scale(up, surface);
    }''', '''    const surface = this.groundElevation(s.r);
    if (s.rigid && this.rigidRuntime?.snapshot) {
      // The lowest point of the body on the surface: the engines' end, upright.
      const snapshot = this.rigidRuntime.snapshot;
      const base = add(s.r, quatRotate(s.rigid.attitudeQ, sub(snapshot.activeBase, snapshot.cg)));
      s.r = addScaled(s.r, up, surface - heightOf(base));
    } else {
      s.r = addScaled(s.r, up, surface - heightOf(s.r));
    }''')
    rt = 'src/physics/rigid/runtime.ts'
    sub(rt, "import { DEG, G0, OMEGA_EARTH, R_EARTH } from '../constants';", "import { DEG, G0, OMEGA_EARTH, R_EARTH } from '../constants';\nimport { heightOf } from '../orbital';")
    sub(rt, 'windVelocityECI(this.wind, r, norm(r) - R_EARTH, time)', 'windVelocityECI(this.wind, r, heightOf(r), time)')
    sub(rt, 'const atm = atmosphere(norm(state.r) - R_EARTH);', 'const atm = atmosphere(heightOf(state.r));')
    sub(rt, "(this.bodyId === 'vehicle' && norm(state.r) - R_EARTH > 140e3)", "(this.bodyId === 'vehicle' && heightOf(state.r) > 140e3)")


def v():
    orbital_import("import { geodeticFromEcef as wlGeodetic, enuBasis } from '../astro/base/geodesy';")
    append('src/physics/orbital.ts', '''
/** W-L scratch: East/North/Up on the WGS-84 ellipsoid normal, in the frame r is in. */
export function geodeticEnu(r: Vec3): { east: Vec3; north: Vec3; up: Vec3 } {
  const g = wlGeodetic(r);
  return enuBasis(g.lat, g.lon);
}
''')
    g = 'src/physics/guidance.ts'
    sub(g, "import { enuFrame, elementsFromState } from './orbital';", "import { geodeticEnu, elementsFromState } from './orbital';")
    sub(g, '    const { east, north, up } = enuFrame(inp.r);\n', '    const { east, north, up } = geodeticEnu(inp.r); // W-L scratch: the geodetic vertical\n')
    sub(g, '''    const closedLoopDir = (): Vec3 => {
      const rm = norm(inp.r);
''', '''    const closedLoopDir = (): Vec3 => {
      const up = normalize(inp.r); // W-L scratch: the closed loop stays radial
      const rm = norm(inp.r);
''')
    sm = 'src/physics/simulation.ts'
    sim_orbital_name('geodeticEnu')
    sub(sm, "      t: t0, r, v, dir: normalize(r), status: 'prelaunch',", "      t: t0, r, v, dir: geodeticEnu(r).up, status: 'prelaunch',")
    sub(sm, '    s.v = groundVelocityEci(s.r);\n    s.dir = normalize(s.r);\n', '    s.v = groundVelocityEci(s.r);\n    s.dir = geodeticEnu(s.r).up;\n')


def s_():
    o = 'src/physics/orbital.ts'
    orbital_import("import { gmst1982 } from '../astro/base/frames';\nimport { jd2 } from '../astro/base/time';")
    sub(o, '''export function gmst(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  let s = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000;
  return wrap2pi(s * DEG);
}''', '''export function gmst(jd: number): number {
  return gmst1982(jd2(jd)); // W-L scratch: the base's GMST-82, UT1 = UTC
}''')
    sm = 'src/physics/simulation.ts'
    sub(sm, '    this.siteR0 = groundPositionEci(lat, lon, this.site.altitude, theta0 + OMEGA_EARTH * t0);',
        '    this.siteR0 = groundPositionEci(lat, lon, this.site.altitude, gmst(julianDate(cfg.launchTime) + t0 / 86400)); void theta0;')
    sub(sm, 'theta: theta0 + OMEGA_EARTH * t0,', 'theta: gmst(julianDate(cfg.launchTime) + t0 / 86400),')
    sub(sm, '    s.theta = this.plan.gmst0 + OMEGA_EARTH * s.t;', '    s.theta = this.siderealAngle();')
    sub(sm, '    const theta = this.plan.gmst0 + OMEGA_EARTH * s.t;\n    s.r = groundPositionEci(', '    const theta = this.siderealAngle();\n    s.r = groundPositionEci(')


def k_const(name, old, new):
    sub('src/physics/constants.ts', f'export const {name} = {old};', f'export const {name} = {new}; // W-L scratch: was {old}')


def k_iss(which):
    # the station's height: 418 km in the rendezvous target (`rendezvous/station.ts`), 420 km in
    # `issRaanAt` (`mission.ts` ISS_A). K-ISS420 sets the target to 420, K-ISS418 sets ISS_A to 418.
    if which == 420:
        sub('src/physics/rendezvous/station.ts', '  altitude: 418e3,', '  altitude: 420e3, // W-L scratch: was 418e3')
    else:
        sub('src/physics/mission.ts', 'const ISS_A = R_EARTH + 420e3;', 'const ISS_A = R_EARTH + 418e3; // W-L scratch: was 420e3')


def k_tdb():
    # TDB - UTC from the base's time module at each instant (TAI - UTC with the 1968-1971 drift,
    # TT - TAI, the two-term TDB - TT), in place of the constant 39.75 s, at its three uses
    e = 'src/physics/lunar/ephemeris.ts'
    sub(e, 'export const TDB_MINUS_UTC_1969 = 39.75;', """export const TDB_MINUS_UTC_1969 = 39.75;
import { jd2 as wlJd2, taiMinusUtc as wlTaiMinusUtc, tdbMinusTt as wlTdbMinusTt } from '../../astro/base/time';
/** W-L scratch: TDB - UTC, s, from the base's time module. */
export function tdbMinusUtc(jdUtc: number): number {
  const tt = jdUtc + (wlTaiMinusUtc(wlJd2(jdUtc)) + 32.184) / 86400;
  return wlTaiMinusUtc(wlJd2(jdUtc)) + 32.184 + wlTdbMinusTt(wlJd2(tt));
}""")
    sub(e, 'const jdTdb = jdUtc + TDB_MINUS_UTC_1969 / 86400;', 'const jdTdb = jdUtc + tdbMinusUtc(jdUtc) / 86400;')
    sub(e, 'const jdTdb = jd + TDB_MINUS_UTC_1969 / 86400;', 'const jdTdb = jd + tdbMinusUtc(jd) / 86400;')
    o = 'src/physics/lunar/orientation.ts'
    sub(o, "import { precessionFromJ2000, TDB_MINUS_UTC_1969 } from './ephemeris';", "import { precessionFromJ2000, tdbMinusUtc } from './ephemeris';")
    sub(o, 'const d = jdUtc + TDB_MINUS_UTC_1969 / 86400 - 2451545.0', 'const d = jdUtc + tdbMinusUtc(jdUtc) / 86400 - 2451545.0')


def instrument():
    o = 'src/physics/orbital.ts'
    orbital_import("import { keplerUniversal as wlUniversal } from '../astro/base/kepler';")
    sub(o, '''export function propagateKepler(r: Vec3, v: Vec3, dt: number, mu = MU_EARTH): { r: Vec3; v: Vec3 } {
  const el = elementsFromState(r, v, mu);''', '''export function propagateKepler(r: Vec3, v: Vec3, dt: number, mu = MU_EARTH): { r: Vec3; v: Vec3 } {
  (globalThis as Record<string, number>).__wlKeplerCalls = ((globalThis as Record<string, number>).__wlKeplerCalls ?? 0) + 1;
  const el = elementsFromState(r, v, mu);''')
    sub(o, '''    // hyperbolic/parabolic: fall back to a short numeric step chain (rare in this app)
    let rr = r, vv = v;''', '''    // hyperbolic/parabolic: fall back to a short numeric step chain (rare in this app)
    const wlStart = { r, v };
    let rr = r, vv = v;''')
    sub(o, '''      vv = add(vv, scale(add(a1, a2), h / 2));
    }
    return { r: rr, v: vv };''', '''      vv = add(vv, scale(add(a1, a2), h / 2));
    }
    {
      const u = wlUniversal({ r: wlStart.r, v: wlStart.v } as never, dt, mu) as unknown as { r: Vec3; v: Vec3 };
      const log = ((globalThis as Record<string, unknown>).__wlKepler ??= []) as unknown[];
      log.push({ e: el.e, a: el.a, dt, rm: norm(r), dr: norm(sub(rr, u.r)), dv: norm(sub(vv, u.v)), caller: new Error().stack?.split('\\n')[2]?.trim() ?? '' });
    }
    return { r: rr, v: vv };''')


def sixdof_harness():
    # not a switch: an instrument of the one six-DOF hash run (tests/heavy/sixdof-fingerprint.test.ts), which appends what
    # each flight did in its 160 s to the file named by WL_SIXDOF_OUT; the hash it returns is computed as before
    sub('tests/flex-golden-harness.ts', '''  while (!sim.done && sim.state.t < until) {
    sim.step(sim.suggestedDt());
    sampler.observe(sim);
  }
  return sampler.digest(sim);
}''', '''  const t0 = performance.now();
  while (!sim.done && sim.state.t < until) {
    sim.step(sim.suggestedDt());
    sampler.observe(sim);
  }
  const digest = await sampler.digest(sim);
  // W-L 4c scratch instrument: what each six-DOF flight did in its window (changes no number)
  if (process.env.WL_SIXDOF_OUT) {
    const fs = await import('node:fs');
    const { r, v } = sim.state;
    fs.appendFileSync(process.env.WL_SIXDOF_OUT, JSON.stringify({ vehicle: cfg.vehicleId, digest, t: sim.state.t, status: sim.state.status,
      altitude: sim.state.altitude, speed: Math.hypot(v.x, v.y, v.z), radius: Math.hypot(r.x, r.y, r.z), maxQ: sim.state.maxQ,
      events: sim.events.map((e) => [e.key, +e.t.toFixed(2)]), wallMs: performance.now() - t0 }) + '\\n');
  }
  return digest;
}''')


# The rate of the base's gmst1982 (src/astro/base/frames.ts:250-257) at J2000, from its own constants:
# d/dt [DS2R * (A + B t + ...) + DS2R * seconds of the day] = DS2R * (1 + B / (DJC * DAYSEC)) per UT1 second.
DS2R, B82, DJC, DAYSEC = 7.272205216643039903848712e-5, 8640184.812866, 36525.0, 86400.0
GMST82_RATE = DS2R * (1 + B82 / (DJC * DAYSEC))   # 7.292115855306589e-05 rad/s


def g_closed():
    sub('src/physics/gravity.ts', "import { Vec3, v3, norm } from './vec3';\n",
        "import { Vec3, v3, norm } from './vec3';\nimport { EGM2008_20 } from '../astro/base/egm2008-20';\n")
    append('src/physics/gravity.ts', '''
/** W-L scratch (4d): the degree-2 zonal term in closed form, with EGM2008's own GM, radius and C20. */
const WL_GM = EGM2008_20.gm, WL_R = EGM2008_20.radius, WL_J2 = -EGM2008_20.c[3] * Math.sqrt(5);
export function closedJ2(r: Vec3): Vec3 {
  const rm = norm(r);
  const rm2 = rm * rm;
  const f = -WL_GM / (rm2 * rm);
  const z2 = r.z * r.z;
  const k = (1.5 * WL_J2 * WL_GM * WL_R * WL_R) / (rm2 * rm2 * rm);
  const five = (5 * z2) / rm2;
  return v3(r.x * f + k * r.x * (five - 1), r.y * f + k * r.y * (five - 1), r.z * f + k * r.z * (five - 3));
}
''')
    sub('src/physics/sim/forces.ts', "import { gravity, gravityJ2 } from '../gravity';", "import { closedJ2 } from '../gravity';")
    sub('src/physics/sim/forces.ts', 'let a = useJ2 ? gravityJ2(r) : gravity(r);', 'let a = closedJ2(r); void useJ2;')


def judging():
    b = 'src/physics/sim/burns.ts'
    sub(b, 'if ((!this.sim.rigidRuntime && !this.sim.cfg.orbit.extremes) || !(el.e < 1) || el.periapsisAlt < 120e3) return el;',
        'if (!(el.e < 1) || el.periapsisAlt < 120e3) return el; // W-L scratch: judged on the physical apsides in point mass too')
    sub(b, 'if (!this.sim.rigidRuntime || this.finalCorrections >= MAX_FINAL_CORRECTIONS) return null;',
        'if (this.finalCorrections >= MAX_FINAL_CORRECTIONS) return null; // W-L scratch: point mass too')


def timing():
    f = 'src/physics/sim/forces.ts'
    sub(f, '''  return (t: number, r: Vec3, v: Vec3): Vec3 => {
    const rm = norm(r);''', '''  return (t: number, r: Vec3, v: Vec3): Vec3 => {
    { const W = (globalThis as Record<string, any>).__wlT; if (W) { const k = W.ctx + (useJ2 ? ' J2' : ''); W.ev[k] = (W.ev[k] ?? 0) + 1; } }
    const rm = norm(r);''')
    sm = 'src/physics/simulation.ts'
    sub(sm, '''  private stepOnce(dt: number, onTransition?: () => void): number {
    const s = this.state;
''', '''  private stepOnce(dt: number, onTransition?: () => void): number {
    const s = this.state;
    const wlT = (globalThis as Record<string, any>).__wlT, wlS = 'main:' + s.status;
    let wlA = 0, wlB = 0, wlC = 0;
    if (wlT) { wlT.ctx = wlS; wlA = performance.now(); }
''')
    sub(sm, '''    this.debrisTracker.stepDebris(dt);
''', '''    if (wlT) { wlB = performance.now(); wlT.ms[wlS] = (wlT.ms[wlS] ?? 0) + wlB - wlA; wlT.n[wlS] = (wlT.n[wlS] ?? 0) + 1; wlT.ctx = 'debris'; }
    this.debrisTracker.stepDebris(dt);
    if (wlT) { wlC = performance.now(); wlT.ms.debris = (wlT.ms.debris ?? 0) + wlC - wlB; wlT.ctx = 'rest'; }
''')
    sub(sm, '''    this.sample();
    return dt;
  }''', '''    this.sample();
    if (wlT) { wlT.ms.rest = (wlT.ms.rest ?? 0) + performance.now() - wlC; wlT.ctx = 'outside'; }
    return dt;
  }''')


TABLE = {
    'G': [g_field, g_coast, g_forecast], 'Ga': [g_field], 'Gb': [g_field, g_coast],
    'W': [w], 'V': [v], 'S': [s_],
    'K-GM': [lambda: k_const('MU_EARTH', '3.986004418e14', '3.986004415e14')],
    'K-J2': [lambda: k_const('J2_EARTH', '1.08262668e-3', repr(-(-0.484165143790815e-3) * math.sqrt(5) * (6378136.3 / 6378137.0) ** 2))],
    'K-J2-EGM': [lambda: k_const('J2_EARTH', '1.08262668e-3', repr(-(-0.484165143790815e-3) * math.sqrt(5)))],
    'K-OMEGA': [lambda: k_const('OMEGA_EARTH', '7.2921159e-5', repr(GMST82_RATE))],
    'K-ERA': [lambda: k_const('OMEGA_EARTH', '7.2921159e-5', '7.292115146706979e-5')],
    'Gac': [g_closed], 'T': [timing], 'Gj': [g_field, g_coast, g_forecast, judging],
    'K-R': [lambda: k_const('R_EARTH', '6378137.0', '6378136.3')],
    'K-ISS420': [lambda: k_iss(420)], 'K-ISS418': [lambda: k_iss(418)], 'K-TDB': [k_tdb],
    'I': [instrument], 'H6': [sixdof_harness],
}
for sw in switches:
    for f in TABLE[sw]:
        f()
    print('applied', sw)

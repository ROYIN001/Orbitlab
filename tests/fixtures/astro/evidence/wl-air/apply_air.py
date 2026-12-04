"""W-L measurement after the owner's answers of 2026-12-01 (4.ค, 5.ข, 8.ข): the scratch switches for the air, the full
field and the Earth-orientation table, as text substitutions on top of ../wl-flights/apply_seams.py.

    python3 apply_air.py <scratch tree> <switch> [<switch> ...]

Run on a throwaway tree of the app (a detached `git worktree add` of the plan branch's 8bbc7b93, whose src is main's
d61d9654), never on a branch that is committed. Switches are applied in the order given; a switch this script does not
know (G, Ga, W, V, S, T, Gac, ...) is handed to ../wl-flights/apply_seams.py, so `G W V S A F E` is the all-together tree
of the report. Every substitution must match exactly once (the script stops on a tree it was not written for). They are
measurements, not the implementation: each is the smallest edit that moves one seam.

The switches write one generated module into the tree, src/physics/wl-air.ts (the flight's clock, the air, the field and
the Earth's orientation), and wire it in. The module is generated from the switches present, so a tree imports only what
its switches use (the builds measure that).

  A    (8.ข) the air above 86 km from the lifetime model: wherever the point-mass force closure (`sim/forces.ts`: ascent,
       burns, orbit, the debris, Apollo) computes drag at a height above 86 km, the density is
       `airDensity(r, utc, indices)` of src/astro/propagate/density.ts (NRLMSISE-00 at the WGS-84 place of r, r taken as TEME,
       which the flight's frame is to millimetres: its Earth angle is GMST-82 on UT1 = UTC, refs report 4a), at the
       instant of the evaluation. The indices are ECSS's moderate level (F10.7 = F10.7avg = 140, Ap = 15) unless the
       probe sets `globalThis.__wlAirActivity` (air-setup.ts.txt: the day's measured indices). Below 86 km, the speed of
       sound (Mach, drag coefficient) and the 1,000 km top of the flight's drag stay as they are. The orbit's g-load
       readout (`stepOrbit`) reads the same density.
  Ac   A by the cheaper route: the Earth-fixed position by the flight's own Earth angle (one rotation about z), then
       `msisInputEarthFixed` and `msisDensity`, in place of `airDensity`'s `framesAt` (the same model and indices).
  Am   Ac with NRLMSISE-00 imported alone: `msisDensity` of src/astro/propagate/msis.ts and the indices of activity.ts,
       the model's input formed in the module by `msisInputEarthFixed`'s arithmetic copied (the base's `geodeticFromEcef`,
       `jd2`'s split written out), so that density.ts and with it the base's frames and nutation stay out of the flight
       (for the builds; it gives Ac's numbers to the bit, which the probe checks).
  F    (4.ค) the EGM2008 field to degree and order 20 in place of today's central or J2 gravity, wherever the point-mass
       force closure is evaluated (debris included): the position turned to the Earth-fixed frame by the flight's own
       Earth angle at the instant of the evaluation (gmst0 + OMEGA_EARTH t, or with S the base's gmst1982 of the clock's
       date, plus UT1 - UTC with E), the general `fieldAcceleration(EGM2008_20, p, 20, 20)` of src/astro/base/gravity.ts,
       turned back. On a tree with G (whose coasts and planner forecasts are RK4 on `baseJ2`), the coasts and the
       forecasts take the same field at their own instants.
  Ff   F with the fast routine of the field: the same Cunningham recursion and sum, operation for operation, with every
       square root and quotient of the recursion and the sum computed once into tables, and the two work arrays kept
       between calls (bit for bit the general routine's answer; the bench checks it).
  Fd2  F (or Ff), with the debris on the degree-2 term in closed form at EGM2008's own GM, radius and C20 (the formula of
       W-L 4d's Gac), for the comparison of the debris under the two fields.
  E    (5.ข) the Earth-orientation table in the flight, imported statically (a copy of public/data/earth-orientation.json
       as src/data/wl-earth-orientation.json): UT1 - UTC in the flight's sidereal angle (needs S, whose angle is the
       base's gmst1982 of the clock's date) and the pole's x_p, y_p in the field's and the air's turn to the Earth-fixed
       frame, read between the table's days by the base's `eopAt`. The pads and heights (W) stay on UT1's frame without
       the pole (about 10 m).
  Ef   E with the table fetched at run time (`fetch('data/earth-orientation.json')`, the precached snapshot) by the
       flight worker, not imported: for the build only; in the probes the table is given by `globalThis.__wlEop`
       (air-setup.ts.txt with WL_EOP=1).

Instruments (change no number):
  TA   with T of apply_seams.py: the force evaluations counted by T's context and by height band (below 86 km, 86 to
       1,000 km, 1,000 km and above), and the air's density calls by context, in `globalThis.__wlT.band`; on a tree with G,
       also the field evaluations of its coasts and planner forecasts (`coastJ2`'s RK4, outside the closure), by context,
       in `globalThis.__wlT.coastEv` (revision after the review).
  TC   (revision after the independent review) with T: in src/astro/propagate/density.ts, the calls of `temeToItrf`
       (the frame matrix `airDensity` turns by) and the calls that computed it again with `framesAt` (the one kept
       instant missed), by T's context, in `globalThis.__wlT.frames`.
"""
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
SEAMS = HERE.parent / 'wl-flights' / 'apply_seams.py'
tree = pathlib.Path(sys.argv[1])
switches = sys.argv[2:]
MINE = {'A', 'Ac', 'Am', 'F', 'Ff', 'Fd2', 'E', 'Ef', 'TA', 'TC'}


def sub(rel, old, new, count=1):
    p = tree / rel
    s = p.read_text()
    n = s.count(old)
    if n != count:
        raise SystemExit(f'{rel}: expected {count} of {old[:70]!r}, found {n}')
    p.write_text(s.replace(old, new))


def has(rel, text):
    return text in (tree / rel).read_text()


present = set(switches)
for sw in switches:
    if sw not in MINE:
        subprocess.run([sys.executable, str(SEAMS), str(tree), sw], check=True)

mine = [s for s in switches if s in MINE]
if not mine:
    sys.exit(0)
air = 'A' in present or 'Ac' in present or 'Am' in present
field = 'Ff' if 'Ff' in present else ('F' if 'F' in present else None)
eop = 'Ef' if 'Ef' in present else ('E' if 'E' in present else None)
if eop and 'S' not in present:
    raise SystemExit('E and Ef need S (the flight angle of the clock\'s date)')
use_s = 'S' in present

# ---------------------------------------------------------------- the module
M = ['''/**
 * W-L scratch (generated by tests/fixtures/astro/evidence/wl-air/apply_air.py; switches %s): the flight's clock for
 * the force closure, and what the switches put behind it. A measurement, not the implementation.
 */
import type { Vec3 } from './vec3';
import { OMEGA_EARTH } from './constants';
''' % ' '.join(switches)]
if use_s:
    M.append("import { gmst } from './orbital';\n")
if air:
    M.append("import { ECSS_LEVELS, indicesAt, type Activity } from '../astro/propagate/activity';\n")
    if 'Am' not in present:
        M.append("import { jd2 } from '../astro/base/time';\n")
    if 'Ac' in present:
        M.append("import { msisInputEarthFixed, TOP_OF_ATMOSPHERE } from '../astro/propagate/density';\n"
                 "import { msisDensity, type MsisInput } from '../astro/propagate/msis';\n")
    elif 'Am' in present:
        M.append("import { msisDensity, type MsisInput } from '../astro/propagate/msis';\n"
                 "import { geodeticFromEcef } from '../astro/base/geodesy';\n")
    else:
        M.append("import { airDensity } from '../astro/propagate/density';\n")
if field:
    M.append("import { EGM2008_20 } from '../astro/base/egm2008-20';\n")
    if field == 'F':
        M.append("import { fieldAcceleration } from '../astro/base/gravity';\n")
if eop:
    M.append("import { eopAt, jd2 as wlJd2e, type EopTable } from '../astro/base/time';\n"
             "import { polarMotion } from '../astro/base/frames';\n")
    if eop == 'E':
        M.append("import wlEopSnapshot from '../data/wl-earth-orientation.json';\n")

M.append('''
/** The flight's clock as the closure sees it: t of the closure plus `offset` is the flight's t (the debris integrate from 0). */
export const wlClock = { jd0: NaN, gmst0: NaN, offset: 0, debris: false };
export function wlSet(jd0: number, gmst0: number): void {
  wlClock.jd0 = jd0; wlClock.gmst0 = gmst0; wlClock.offset = 0; wlClock.debris = false;
}
/** The UTC Julian date of closure time t (the flight's own: jd0 + t / 86400, as `Simulation.julianDate`). */
export function wlJd(t: number): number {
  return wlClock.jd0 + (wlClock.offset + t) / 86400;
}
''')
if eop:
    M.append('''
/** The Earth-orientation table: imported (E) or given at run time (Ef, or a probe through globalThis.__wlEop). */
let wlEopTable: EopTable | null = %s;
export function wlEopSet(t: EopTable | null): void { wlEopTable = t; }
export function wlEopTableNow(): EopTable | null {
  const g = (globalThis as Record<string, unknown>).__wlEop as EopTable | undefined;
  return g ?? wlEopTable;
}
let wlEopJd = NaN, wlEopLast = { dut1: 0, xp: 0, yp: 0, quality: 'none' as const } as ReturnType<typeof eopAt>;
/** UT1 - UTC and the pole at a UTC Julian date, the base's `eopAt` (the last instant asked kept). */
export function wlEopAt(jd: number): ReturnType<typeof eopAt> {
  if (jd !== wlEopJd) { wlEopLast = eopAt(wlEopTableNow(), wlJd2e(jd)); wlEopJd = jd; }
  return wlEopLast;
}
''' % ('(wlEopSnapshot as unknown as { data: EopTable }).data' if eop == 'E' else 'null'))
    if eop == 'Ef':
        M.append('''
/** Ef: the flight worker fetches the precached snapshot once (the size of this path is what the build measures). */
export async function wlLoadEop(base = ''): Promise<void> {
  try { const r = await fetch(`${base}data/earth-orientation.json`); wlEopTable = ((await r.json()) as { data: EopTable }).data; } catch { wlEopTable = null; }
}
''')
# the flight's Earth angle at closure time t
if use_s:
    theta = 'gmst(wlJd(t) + wlEopAt(wlJd(t)).dut1 / 86400)' if eop else 'gmst(wlJd(t))'
else:
    theta = 'wlClock.gmst0 + OMEGA_EARTH * (wlClock.offset + t)'
M.append('''
/** The flight's Earth angle at closure time t, rad (the same expression the flight's own state.theta has). */
export function wlTheta(t: number): number {
  return %s;
}
''' % theta)
if eop:
    M.append('''
/** The pole at closure time t: Earth-fixed of date → ITRF. */
function wlPole(t: number): number[] {
  const e = wlEopAt(wlJd(t));
  return polarMotion(e.xp, e.yp) as unknown as number[];
}
''')
# Earth-fixed position and the turn back
efix = ['  const th = wlTheta(t), c = Math.cos(th), s = Math.sin(th);',
        '  let px = c * r.x + s * r.y, py = -s * r.x + c * r.y, pz = r.z;']
if eop:
    efix += ['  const W = wlPole(t);',
             '  { const qx = W[0] * px + W[1] * py + W[2] * pz, qy = W[3] * px + W[4] * py + W[5] * pz, qz = W[6] * px + W[7] * py + W[8] * pz; px = qx; py = qy; pz = qz; }']
back = []
if eop:
    back += ['  { const hx = W[0] * g.x + W[3] * g.y + W[6] * g.z, hy = W[1] * g.x + W[4] * g.y + W[7] * g.z, hz = W[2] * g.x + W[5] * g.y + W[8] * g.z; g = { x: hx, y: hy, z: hz }; }']
back += ['  return { x: c * g.x - s * g.y, y: s * g.x + c * g.y, z: g.z };']

if air:
    if 'Am' in present:
        M.append('''
const wlMsisIn: MsisInput = { doy: 1, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 };
const WL_DEG = 180 / Math.PI, WL_DAY_MS = 86400000;
/** Am: as Ac, the input formed here by msisInputEarthFixed's arithmetic (density.ts) and jd2's split (time.ts), copied. */
export function wlAirRho(t: number, r: Vec3): number {
  const jd = wlJd(t);
  const i = indicesAt(wlActivity(), jd);
%s
  const ua = Math.floor(jd - 0.5) + 0.5, ub = jd - ua;
  const g = geodeticFromEcef({ x: px, y: py, z: pz });
  const tm = ((ua - 2440587.5) + ub) * WL_DAY_MS;
  const day = Math.floor(tm / WL_DAY_MS);
  const sec = (tm - day * WL_DAY_MS) / 1000;
  const lon = Math.atan2(py, px) * WL_DEG;
  const o = wlMsisIn;
  o.doy = day - Math.floor(Date.UTC(new Date(tm).getUTCFullYear(), 0, 1) / WL_DAY_MS) + 1;
  o.sec = sec; o.alt = g.h / 1000; o.lat = g.lat * WL_DEG; o.lon = lon;
  o.lst = (((sec / 3600 + lon / 15) %% 24) + 24) %% 24;
  o.f107a = i.f107a; o.f107 = i.f107; o.ap = i.ap;
  if (o.alt * 1000 > 2_500_000) return 0;
  return msisDensity(o);
}
''' % '\n'.join(efix))
    elif 'Ac' in present:
        M.append('''
const wlMsisIn: MsisInput = { doy: 1, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 };
/** Ac: the density, kg/m³, at closure time t and the flight's position r: Earth-fixed by the flight's own angle. */
export function wlAirRho(t: number, r: Vec3): number {
  const jd = wlJd(t);
  const i = indicesAt(wlActivity(), jd);
%s
  const input = msisInputEarthFixed({ x: px, y: py, z: pz }, jd2(jd), i, wlMsisIn);
  if (input.alt * 1000 > TOP_OF_ATMOSPHERE) return 0;
  return msisDensity(input);
}
''' % '\n'.join(efix))
    else:
        eoparg = ', (utc) => wlEopAt(utc.a + utc.b)' if eop else ''
        M.append('''
/** A: the density, kg/m³, at closure time t and the flight's position r (taken as TEME), by the lifetime model's airDensity. */
export function wlAirRho(t: number, r: Vec3): number {
  const jd = wlJd(t);
  return airDensity([r.x, r.y, r.z], jd2(jd), indicesAt(wlActivity(), jd)%s);
}
''' % eoparg)
    M.append('''
/** The indices: ECSS's moderate level, or what a probe set (globalThis.__wlAirActivity). */
export function wlActivity(): Activity {
  return ((globalThis as Record<string, unknown>).__wlAirActivity as Activity | undefined) ?? ECSS_LEVELS.moderate;
}
''')

if field:
    if field == 'Ff':
        M.append('''
/**
 * Ff: `fieldAcceleration(EGM2008_20, p, 20, 20)` of src/astro/base/gravity.ts with its square roots and quotients in
 * tables and its two work arrays kept: the same recursion (Cunningham, fully normalized) and the same sum, in the same
 * order of operations, so the same doubles.
 */
const FN = 20, FM = 20, NX = FN + 1, MX = Math.min(FM + 1, FN + 1);
const at = (n: number, m: number) => (n * (n + 1)) / 2 + m;
const SZ = at(NX + 1, 0);
const VV = new Float64Array(SZ), WW = new Float64Array(SZ);
const TA_ = new Float64Array(SZ), TB_ = new Float64Array(SZ), TF_ = new Float64Array(MX + 1);
for (let m = 0; m <= MX; m++) {
  if (m > 0) TF_[m] = m === 1 ? Math.sqrt(3) : Math.sqrt((2 * m + 1) / (2 * m));
  for (let n = m + 1; n <= NX; n++) {
    TA_[at(n, m)] = Math.sqrt(((2 * n - 1) * (2 * n + 1)) / ((n - m) * (n + m)));
    if (n - 2 >= m) TB_[at(n, m)] = Math.sqrt(((2 * n + 1) * (n + m - 1) * (n - m - 1)) / ((2 * n - 3) * (n + m) * (n - m)));
  }
}
const K3 = new Float64Array(SZ), K0 = new Float64Array(FN + 1), K1 = new Float64Array(SZ), K2 = new Float64Array(SZ);
const CC = new Float64Array(SZ), SS = new Float64Array(SZ);
for (let n = FN; n >= 2; n--) {
  const g = (2 * n + 1) / (2 * n + 3);
  K0[n] = Math.sqrt((g * (n + 1) * (n + 2)) / 2);
  for (let m = Math.min(n, FM); m >= 0; m--) {
    CC[at(n, m)] = EGM2008_20.c[at(n, m)]; SS[at(n, m)] = EGM2008_20.s[at(n, m)];
    K3[at(n, m)] = Math.sqrt(g * (n + m + 1) * (n - m + 1));
    if (m > 0) {
      K1[at(n, m)] = Math.sqrt(g * (n + m + 1) * (n + m + 2));
      K2[at(n, m)] = Math.sqrt((m === 1 ? 2 : 1) * g * (n - m + 2) * (n - m + 1));
    }
  }
}
const FGM = EGM2008_20.gm, FR = EGM2008_20.radius;
export function wlField20(r: Vec3): Vec3 {
  const R = FR, v = VV, w = WW;
  const r2 = r.x * r.x + r.y * r.y + r.z * r.z;
  const rho = R / r2;
  const X = r.x * rho, Y = r.y * rho, Z = r.z * rho, Q = R * rho;
  v[0] = R / Math.sqrt(r2); w[0] = 0;
  for (let m = 0; m <= MX; m++) {
    if (m > 0) {
      const k = at(m, m), p = at(m - 1, m - 1), fm = TF_[m];
      v[k] = fm * (X * v[p] - Y * w[p]);
      w[k] = fm * (X * w[p] + Y * v[p]);
    }
    for (let n = m + 1; n <= NX; n++) {
      const k = at(n, m), p = at(n - 1, m), a = TA_[k];
      v[k] = a * Z * v[p];
      w[k] = a * Z * w[p];
      if (n - 2 >= m) {
        const q = at(n - 2, m), b = TB_[k];
        v[k] -= b * Q * v[q];
        w[k] -= b * Q * w[q];
      }
    }
  }
  let ax = 0, ay = 0, az = 0;
  for (let n = FN; n >= 2; n--) {
    for (let m = Math.min(n, FM); m >= 0; m--) {
      const i = at(n, m), c = CC[i], s = SS[i], k3 = K3[i];
      const v3 = v[at(n + 1, m)], w3 = w[at(n + 1, m)];
      az += k3 * (-c * v3 - s * w3);
      if (m === 0) {
        const k0 = K0[n];
        ax -= k0 * c * v[at(n + 1, 1)];
        ay -= k0 * c * w[at(n + 1, 1)];
      } else {
        const k1 = K1[i], k2 = K2[i];
        const v1 = v[at(n + 1, m + 1)], w1 = w[at(n + 1, m + 1)];
        const v2 = v[at(n + 1, m - 1)], w2 = w[at(n + 1, m - 1)];
        ax += 0.5 * (k1 * (-c * v1 - s * w1) + k2 * (c * v2 + s * w2));
        ay += 0.5 * (k1 * (-c * w1 + s * v1) + k2 * (-c * w2 + s * v2));
      }
    }
  }
  const d = Math.sqrt(r2);
  const k = -FGM / (r2 * d), h = FGM / (R * R);
  return { x: k * r.x + h * ax, y: k * r.y + h * ay, z: k * r.z + h * az };
}
''')
        call = 'wlField20({ x: px, y: py, z: pz })'
    else:
        call = 'fieldAcceleration(EGM2008_20, { x: px, y: py, z: pz }, 20, 20)'
    if 'Fd2' in present:
        M.append('''
/** Fd2: the debris on the degree-2 term in closed form, EGM2008's own GM, radius and C20 (W-L 4d's Gac). */
const D2_GM = EGM2008_20.gm, D2_R = EGM2008_20.radius, D2_J2 = -EGM2008_20.c[3] * Math.sqrt(5);
function wlDeg2(r: Vec3): Vec3 {
  const rm = Math.sqrt(r.x * r.x + r.y * r.y + r.z * r.z);
  const rm2 = rm * rm;
  const f = -D2_GM / (rm2 * rm);
  const z2 = r.z * r.z;
  const k = (1.5 * D2_J2 * D2_GM * D2_R * D2_R) / (rm2 * rm2 * rm);
  const five = (5 * z2) / rm2;
  return { x: r.x * f + k * r.x * (five - 1), y: r.y * f + k * r.y * (five - 1), z: r.z * f + k * r.z * (five - 3) };
}
''')
    M.append('''
/** The field's acceleration, m/s², at the flight's position r (its inertial frame) at closure time t. */
export function wlField(r: Vec3, t: number): Vec3 {
%s%s
  let g = %s;
%s
}
''' % ('  if (wlClock.debris) return wlDeg2(r);\n' if 'Fd2' in present else '', '\n'.join(efix), call, '\n'.join(back)))

(tree / 'src/physics/wl-air.ts').write_text(''.join(M))
if eop == 'E':
    src = (tree / 'public/data/earth-orientation.json').read_text()
    (tree / 'src/data/wl-earth-orientation.json').write_text(src)

# ---------------------------------------------------------------- the wiring
F_ = 'src/physics/sim/forces.ts'
SM = 'src/physics/simulation.ts'
DB = 'src/physics/sim/debris.ts'
names = ['wlClock']
if air:
    names.append('wlAirRho')
if field:
    names.append('wlField')
sub(F_, "import { atmosphere } from '../atmosphere';", "import { atmosphere } from '../atmosphere';\nimport { %s } from '../wl-air';" % ', '.join(names))
# the clock: set from the flight's plan when it is made and at every step; the debris give their sub-step's start
sub(SM, '    this.plan = planMission(cfg, this.site, this.vehicleSpec);\n',
    '    this.plan = planMission(cfg, this.site, this.vehicleSpec);\n    wlSet(this.plan.jd0, this.plan.gmst0); // W-L scratch: the force closure\'s clock\n')
sub(SM, "    if (s.status === 'failed') return 0;\n    // Observe already-due transitions before integrating;",
    "    wlSet(this.plan.jd0, this.plan.gmst0); // W-L scratch: the force closure's clock\n    if (s.status === 'failed') return 0;\n    // Observe already-due transitions before integrating;")
sub(SM, "import { pointMassAcceleration } from './sim/forces';",
    "import { pointMassAcceleration } from './sim/forces';\nimport { wlSet%s } from './wl-air';" % (', wlAirRho' if air else ''))
sub(DB, "import { pointMassAcceleration } from './forces';", "import { pointMassAcceleration } from './forces';\nimport { wlClock } from '../wl-air';")
sub(DB, '        const next = rk4Step(0, { r: d.r, v: d.v }, h, pointMassAcceleration(thrustAccel, thrustDir, d.mass, 0, 0, d.area, false, d.cd));\n',
    '        wlClock.offset = this.sim.state.t - span + k * h; wlClock.debris = true; // W-L scratch\n'
    '        const next = rk4Step(0, { r: d.r, v: d.v }, h, pointMassAcceleration(thrustAccel, thrustDir, d.mass, 0, 0, d.area, false, d.cd));\n'
    '        wlClock.offset = 0; wlClock.debris = false;\n')
sub(DB, '      const next = rk4Step(0, { r: d.r, v: d.v }, h, pointMassAcceleration(thrust / d.mass, dir, d.mass, flow, 0, d.area, false, d.cd));\n',
    '      wlClock.offset = t; wlClock.debris = true; // W-L scratch\n'
    '      const next = rk4Step(0, { r: d.r, v: d.v }, h, pointMassAcceleration(thrust / d.mass, dir, d.mass, flow, 0, d.area, false, d.cd));\n'
    '      wlClock.offset = 0; wlClock.debris = false;\n')

if air:
    sub(F_, '''        // G05: a Monte Carlo run's density factor; absent, the standard atmosphere.
        const rho = densityFactor === undefined ? atm.rho : atm.rho * densityFactor;''',
        '''        // G05: a Monte Carlo run's density factor; absent, the standard atmosphere.
        const rhoAir = alt > 86e3 ? wlAirRho(t, r) : atm.rho; // W-L scratch (8.ข): NRLMSISE-00 above 86 km
        const rho = densityFactor === undefined ? rhoAir : rhoAir * densityFactor;''')
    alt_expr = 'heightOf(s.r)' if has(SM, 'export function heightOf') or has('src/physics/orbital.ts', 'export function heightOf') else 'norm(s.r) - R_EARTH'
    sub(SM, '      s.gLoad = (0.5 * atm.rho * vAirO2 * cdO * area) / mass / G0;',
        '      s.gLoad = (0.5 * (%s > 86e3 ? wlAirRho(s.t, s.r) : atm.rho) * vAirO2 * cdO * area) / mass / G0; // W-L scratch' % alt_expr)

if field:
    for old in ('    let a = useJ2 ? gravityJ2(r) : gravity(r);\n', '    let a = baseJ2(r); void useJ2;\n', '    let a = closedJ2(r); void useJ2;\n'):
        if has(F_, old):
            sub(F_, old, '    let a = wlField(r, t); void useJ2; // W-L scratch (4.ค): EGM2008 to 20 x 20\n')
            break
    else:
        raise SystemExit('forces.ts: no gravity line to replace')
    G = 'src/physics/gravity.ts'
    if has(G, 'export function coastJ2'):
        # G's coasts and forecasts: the same field at their own instants
        sub(G, "import { rk4Step } from './integrator';\n", "import { rk4Step } from './integrator';\nimport { wlField } from './wl-air';\n")
        sub(G, 'export function coastJ2(r: Vec3, v: Vec3, dt: number): { r: Vec3; v: Vec3 } {',
            'export function coastJ2(r: Vec3, v: Vec3, dt: number, t0 = 0): { r: Vec3; v: Vec3 } {')
        sub(G, '  for (let k = 0; k < n; k++) s = rk4Step(0, s, h, (_t, rr) => baseJ2(rr));',
            '  for (let k = 0; k < n; k++) { const tk = t0 + k * h; s = rk4Step(0, s, h, (tt, rr) => wlField(rr, tk + tt)); } // W-L scratch (4.ค)')
        if has(SM, '      next = coastJ2(s.r, s.v, dt);\n'):
            sub(SM, '      next = coastJ2(s.r, s.v, dt);\n', '      next = coastJ2(s.r, s.v, dt, s.t);\n')
        B = 'src/physics/sim/burns.ts'
        if has(B, 'coastJ2(s.r, s.v, tGo)'):
            sub(B, 'propagateJ2Coast(s, tGo) : coastJ2(s.r, s.v, tGo);', 'propagateJ2Coast(s, tGo) : coastJ2(s.r, s.v, tGo, s.t);')
            sub(B, '          : coastJ2(s.r, s.v, tGo);', '          : coastJ2(s.r, s.v, tGo, s.t);')
            sub(B, '        : coastJ2(s.r, s.v, Math.max(0, s.nextBurnTime - s.t));', '        : coastJ2(s.r, s.v, Math.max(0, s.nextBurnTime - s.t), s.t);')

if eop:
    # UT1 in the flight's own sidereal angle (S made it gmst of the clock's date)
    sub(SM, "import { wlSet", "import { wlEopAt, wlSet")
    sub(SM, '  siderealAngle(): number {\n    return gmst(this.julianDate());',
        '  siderealAngle(): number {\n    return gmst(this.julianDate() + wlEopAt(this.julianDate()).dut1 / 86400); // W-L scratch (5.ข): UT1')
    sub(SM, 'gmst(julianDate(cfg.launchTime) + t0 / 86400)',
        'gmst(julianDate(cfg.launchTime) + t0 / 86400 + wlEopAt(julianDate(cfg.launchTime) + t0 / 86400).dut1 / 86400)', 2)
    if eop == 'Ef':
        W_ = 'src/session/flight.worker.ts'
        text = (tree / W_).read_text()
        first = text.index('\n', text.index('import ')) + 1
        (tree / W_).write_text(text[:first] + "import { wlLoadEop } from '../physics/wl-air';\nvoid wlLoadEop(); // W-L scratch (5.ข, Ef)\n" + text[first:])

if 'TA' in present:
    if not has(F_, '__wlT'):
        raise SystemExit('TA needs T (apply T first)')
    sub(F_, '    if (alt < 1000e3) {\n      const atm = atmosphere(alt);',
        "    { const W = (globalThis as Record<string, any>).__wlT; if (W) { const k = W.ctx + '|' + (alt < 86e3 ? 'below 86 km' : alt < 1000e3 ? '86-1000 km' : '1000 km and above'); W.band ??= {}; W.band[k] = (W.band[k] ?? 0) + 1; } }\n"
        '    if (alt < 1000e3) {\n      const atm = atmosphere(alt);')
    if has('src/physics/gravity.ts', 'export function coastJ2'):
        sub('src/physics/gravity.ts', '  const n = Math.max(1, Math.ceil(Math.abs(dt) / 10));\n',
            '  const n = Math.max(1, Math.ceil(Math.abs(dt) / 10));\n'
            "  { const W = (globalThis as Record<string, any>).__wlT; if (W) { W.coastEv ??= {}; W.coastEv[W.ctx] = (W.coastEv[W.ctx] ?? 0) + 4 * n; } } // W-L scratch (TA)\n")
    if air:
        sub(F_, '        const rhoAir = alt > 86e3 ? wlAirRho(t, r) : atm.rho;',
            "        const rhoAir = alt > 86e3 ? ((() => { const W = (globalThis as Record<string, any>).__wlT; if (W) { W.air ??= {}; W.air[W.ctx] = (W.air[W.ctx] ?? 0) + 1; } })(), wlAirRho(t, r)) : atm.rho;")

if 'TC' in present:
    DN = 'src/astro/propagate/density.ts'
    sub(DN, 'function temeToItrf(utc: Jd2, eop: EopAt): Mat3 {\n  const e = eop(utc);\n',
        'function temeToItrf(utc: Jd2, eop: EopAt): Mat3 {\n  const e = eop(utc);\n'
        "  const wlW = (globalThis as Record<string, any>).__wlT; let wlF: number[] | undefined;\n"
        "  if (wlW) { wlW.frames ??= {}; wlF = wlW.frames[wlW.ctx] ??= [0, 0]; wlF![0]++; } // W-L scratch (TC): calls, misses\n")
    sub(DN, '  lastM = framesAt(utc, e).temeToItrf;\n', '  if (wlF) wlF[1]++;\n  lastM = framesAt(utc, e).temeToItrf;\n')

for sw in mine:
    print('applied', sw)

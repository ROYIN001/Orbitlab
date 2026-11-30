// S20-WO section 5, item 3: the offsets of D-41 (radiation pressure 1361/c) and of the Moon's GM against the
// constants PF-16's reference used (P_REF 4.56e-6 N/m^2 at 1 AU; the Moon's GM of DE-440), measured as the
// difference of two runs of the same propagator that differ only in that constant.
// The propagator is the app's force model through the parametric copies of wo-lifetimes (variant bundle), with
// its Cowell loop (Dormand-Prince 5(4)) copied, at a tolerance of 1e-12; the two runs share every step error
// but the constant's, so their difference is the constant's effect. The reference's own force model differs
// (the app has no field beyond J4); the effect of a 0.44 % change of one small term does not depend on that
// to first order, and the check of that claim is the linearity column (half the change gives half the offset).
//   node offsets.mjs bundle-variant.mjs ../../trajectories      (from this folder, after node build.mjs; about 2 s)
//
// Found on 2026-11-29 (main at 0dc3a34d): 1361/c is 0.443 % below the reference's 4.56e-6 and moves the end state
// of level E by 0.0085 m (sun-synchronous) to 6.12 m (geostationary): 43.4 % of row E's bound on gps, 32.6 % on
// geostationary, 21.8 % on molniya, 9.3 % on transfer, 8.1 % on sun-synchronous, 1.6 % on station (a row PF-16
// marks not usable). The effect is linear (half the change gives 0.498 to 0.500 of it). DE441's Moon GM is
// 1.07e-8 below the reference's and moves level D by 0.27 mm at most; today's propagator's Moon GM (4.22e-4 above)
// moves it by 1.08 to 10.6 m on the high orbits, up to 84.9 % of row D's bound (geostationary).
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [bundle, dir] = process.argv.slice(2);
const app = await import(pathToFileURL(resolve(bundle)).href);
const { acceleration, setCfg, R_EARTH } = app;
const C = 299792458;
const P_REF = 4.56e-6, P_D41 = 1361 / C;
const ties = JSON.parse(readFileSync(join(dir, 'orekit-ties.json'), 'utf8'));
const MOON_REF = ties.constants.moonGm.value, MOON_DE441 = 4.902800066e12, MOON_TODAY = 4.9048695e12;
const SUN_REF = ties.constants.sunGm.value;

const Cc = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1];
const A = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];
function run(y0, jd0, duration, forces, sc, tol = 1e-12) {
  const deriv = (t, y) => { const a = acceleration([y[0], y[1], y[2]], [y[3], y[4], y[5]], jd0 + t / 86400, forces, sc); return [y[3], y[4], y[5], a[0], a[1], a[2]]; };
  let y = [...y0], t = 0, h = 30;
  while (t < duration) {
    h = Math.min(h, duration - t);
    const k = [deriv(t, y)];
    for (let s = 1; s < 7; s++) k.push(deriv(t + Cc[s] * h, y.map((yi, j) => yi + h * A[s].reduce((acc, a, m) => acc + a * k[m][j], 0))));
    const y5 = y.map((yi, j) => yi + h * B5.reduce((acc, b, m) => acc + b * k[m][j], 0));
    const y4 = y.map((yi, j) => yi + h * B4.reduce((acc, b, m) => acc + b * k[m][j], 0));
    const rn = Math.hypot(y5[0], y5[1], y5[2]);
    const err = Math.hypot(y5[0] - y4[0], y5[1] - y4[1], y5[2] - y4[2]) / rn;
    if (err > tol && h > 0.5) { h *= Math.max(0.2, 0.9 * (tol / err) ** 0.2); continue; }
    t += h; y = y5;
    h = Math.min(3600, h * Math.min(4, 0.9 * (tol / Math.max(err, 1e-300)) ** 0.2));
  }
  return y;
}
const d = (p, q, o) => Math.hypot(p[o] - q[o], p[o + 1] - q[o + 1], p[o + 2] - q[o + 2]);
const BOUND = { // PF-16-trajectories.md, rows D and E (position m)
  station: { D: 0.0724, E: 1.38 }, 'sun-synchronous': { D: 0.104, E: 0.104 }, gps: { D: 5.13, E: 5.16 },
  geostationary: { D: 12.5, E: 18.8 }, transfer: { D: 3.83, E: 4.37 }, molniya: { D: 1.57, E: 1.57 },
};
const g = (x) => x.toPrecision(3);
console.log('orbit            | E: P 4.56e-6 -> 1361/c: |dr| m, |dv| m/s, share of bound E, half-change ratio | D: Moon GM ref -> DE441 |dr| m; ref -> today |dr| m, share of bound D');
for (const name of Object.keys(BOUND)) {
  const ref = JSON.parse(readFileSync(join(dir, `orekit-${name}.json`), 'utf8'));
  const jd0 = ref.epoch.utcJd.a + ref.epoch.utcJd.b, span = ref.spanDays * 86400;
  const sc = { mass: ref.spacecraft.mass, area: ref.spacecraft.srpArea, cd: ref.spacecraft.cd, cr: ref.spacecraft.cr };
  const E = { j2: true, j3j4: true, sun: true, moon: true, srp: true, drag: false, activity: null };
  const Dm = { ...E, srp: false };
  const yE = ref.levels.E.states[0], yD = ref.levels.D.states[0];
  setCfg({ pSun: P_REF, muMoon: MOON_REF }); const e0 = run(yE, jd0, span, E, sc);
  setCfg({ pSun: P_D41, muMoon: MOON_REF }); const e1 = run(yE, jd0, span, E, sc);
  setCfg({ pSun: (P_REF + P_D41) / 2, muMoon: MOON_REF }); const eh = run(yE, jd0, span, E, sc);
  setCfg({ muMoon: MOON_REF }); const d0 = run(yD, jd0, span, Dm, sc);
  setCfg({ muMoon: MOON_DE441 }); const d1 = run(yD, jd0, span, Dm, sc);
  setCfg({ muMoon: MOON_TODAY }); const d2 = run(yD, jd0, span, Dm, sc);
  setCfg({});
  const drE = d(e0, e1, 0), drD = d(d0, d1, 0), drT = d(d0, d2, 0);
  console.log(`${name.padEnd(16)} | ${g(drE)} ${g(d(e0, e1, 3))} ${(100 * drE / BOUND[name].E).toFixed(1)} % ${(d(e0, eh, 0) / drE).toFixed(3)} | ${g(drD)}; ${g(drT)} ${(100 * drT / BOUND[name].D).toFixed(1)} %`);
}
console.log(`constants: P_REF ${P_REF}, 1361/c ${P_D41} (${(100 * (P_D41 / P_REF - 1)).toFixed(3)} %); Moon GM ref ${MOON_REF}, DE441 ${MOON_DE441} (${((MOON_DE441 / MOON_REF - 1)).toExponential(2)}), today ${MOON_TODAY} (${((MOON_TODAY / MOON_REF - 1)).toExponential(2)}); Sun GM ref ${SUN_REF}`);

// W-O "before" column: today's propagator of the app (src/physics/propagator/, unchanged) against the Orekit
// reference trajectories of PF-16, levels A to E of the six orbits, at the state-vector level.
//
// Found on 2026-11-29 (main at cc32731e; Node 22; about 6 s; two runs gave the same bytes):
//   - level A (two-body): 0.15 to 1.5 m from the reference at the end of the span, bound 3 mm. Two parts of
//     about the same size that partly cancel: the step error at the default tolerance of 1e-10 (0.29 to 1.8 m
//     against a Kepler orbit with the app's own GM; 4.3 to 19 mm at 1e-12, at 2.5 times the steps) and the GM
//     (3.986004418e14 against the field's 3.986004415e14: 0.15 to 2.2 m);
//   - level B (J2): 26 m to 2.5 km, because the app's zonal axis is the z axis of whatever frame the state is
//     in, and the z axis of GCRF is 0.134 degree from the pole at this epoch. With the state turned onto the
//     pole of the epoch: 0.30 to 4.5 m. The app's callers do not hand it GCRF states, so the first figure is
//     what the propagator does with these inputs, not what a user of the app gets today;
//   - levels C to E: 0.32 to 11 km. From B to C the reference adds a field to degree and order 20 and the app
//     adds J3 and J4 only; that step alone differs by 1.5 to 9.6 km (on `geostationary` the reference adds
//     5.6 km and the app 2.5 m). The Sun and Moon step differs by 0.05 to 8.5 m, the radiation step by 0.015
//     to 2.2 m;
//   - as the osculating elements propagate() reports, at levels C to E: semi-major axis off by 12 to 546 m
//     (`transfer` the largest, `geostationary` 382 m), perigee radius by up to 383 m, apogee radius by up to
//     1.08 km, inclination by up to 0.011 degree (`station`), node by up to 0.015 degree;
//   - passing TT instead of UTC as the one Julian date moves level D by 0.03 to 3.9 m.
// Levels F and G are not run: the app's drag uses another atmosphere than the reference's exponential one, so
// a difference of states would compare two atmospheres. Rows E of `station` and `transfer` cannot judge a
// propagator as they stand (PF-16-trajectories.md); their figures are printed and not to be read as a verdict.
//
//   node wo_before_measure.mjs <app-bundle.mjs> <trajectories folder> [results.json]
//
// <app-bundle.mjs>: one ES module bundled by rolldown from an entry that re-exports, unchanged,
//   propagate, elementsOf, REENTRY_ALTITUDE            from src/physics/propagator/propagate.ts
//   acceleration, MU_SUN, MU_MOON, P_SUN, J3/J4_EARTH  from src/physics/propagator/forces.ts
//   MU_EARTH, R_EARTH, J2_EARTH                        from src/physics/constants.ts
//   keplerUniversal                                    from src/astro/base/kepler.ts
// <trajectories folder>: tests/fixtures/astro/trajectories (orekit-<orbit>.json, and orekit-ties.json for the
//   epoch's GCRF -> ITRF matrix of the one frame isolation at level B).
//
// Why a copy of the Cowell loop. propagate() returns osculating elements without the anomaly (OrbitSample has
// a, e, i, raan, argp, perigeeAlt, apogeeAlt) and no state vector, so the end state cannot be read from it.
// cowellWithState() below is propagate.ts's cowell() copied statement for statement (same coefficients, same
// step control, same start step of 30 s, same 3,600 s cap, same stops), calling the app's own acceleration(),
// and it additionally returns the state y it ends on. Every call of it is paired with a call of the public
// propagate() on the same inputs, and the run aborts unless the two give the same number of steps, the same
// lifetime and bit-identical samples (compared through JSON, which round-trips doubles exactly). So each state
// reported here is the state the app's propagate() itself carries at that time.
//
// Hourly states: the integrator does not stop at the stored times, so the propagation is also run hour by hour
// (each hour a new call from the previous hour's end state, at Julian date jd0 + k/24, the start step reset
// to 30 s as any new call does). The maximum hourly |dr| comes from that chain; the end state of the chain is
// compared with the single run's to show what restarting changes. No interpolation is used.
//
// Nothing is corrected: the app's GM, J2, radius, Sun and Moon series, radiation constant, cylinder shadow, one
// Julian date for every time scale and the absence of any frame rotation are all left as they are.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [bundlePath, dir, outPath] = process.argv.slice(2);
if (!bundlePath || !dir) {
  console.error('usage: node wo_before_measure.mjs <app-bundle.mjs> <trajectories folder> [results.json]');
  process.exit(2);
}
const app = await import(pathToFileURL(resolve(bundlePath)).href);
const { propagate, elementsOf, acceleration, keplerUniversal, MU_EARTH, R_EARTH, REENTRY_ALTITUDE } = app;

const ORBITS = ['station', 'sun-synchronous', 'gps', 'geostationary', 'transfer', 'molniya'];
const LEVELS = ['A', 'B', 'C', 'D', 'E'];
const TOL_DEFAULT = 1e-10; // propagate.ts: "relative position error per step for Cowell (default 1e-10)"
const TOL_TIGHT = 1e-12;

// The switches of ForceModel set for each level (drag always off: levels F and G are not run).
const SWITCHES = {
  A: { j2: false, j3j4: false, sun: false, moon: false, srp: false },
  B: { j2: true, j3j4: false, sun: false, moon: false, srp: false },
  C: { j2: true, j3j4: true, sun: false, moon: false, srp: false },
  D: { j2: true, j3j4: true, sun: true, moon: true, srp: false },
  E: { j2: true, j3j4: true, sun: true, moon: true, srp: true },
};
const switchesText = (s) => Object.entries(s).filter(([, on]) => on).map(([k]) => k).join('+') || 'none';

// Final position and velocity bounds of PF-16-trajectories.md, "The bounds" (rows A to D) and "The integration
// allowance of the E, F and G rows" (rows E), m and m/s.
const BOUNDS = {
  station: { A: [3.00e-3, 3.00e-6], B: [0.0120, 2.10e-5], C: [0.0123, 2.14e-5], D: [0.0724, 8.74e-5], E: [1.38, 1.57e-3] },
  'sun-synchronous': { A: [3.00e-3, 3.00e-6], B: [0.0631, 6.64e-5], C: [0.0636, 6.69e-5], D: [0.104, 1.06e-4], E: [0.104, 1.07e-4] },
  gps: { A: [3.00e-3, 3.00e-6], B: [4.74e-3, 3.24e-6], C: [4.79e-3, 3.24e-6], D: [5.13, 7.95e-4], E: [5.16, 7.98e-4] },
  geostationary: { A: [3.00e-3, 3.00e-6], B: [4.72e-3, 3.13e-6], C: [4.88e-3, 3.14e-6], D: [12.5, 9.51e-4], E: [18.8, 1.30e-3] },
  transfer: { A: [3.00e-3, 3.00e-6], B: [0.0634, 9.93e-6], C: [0.0637, 9.97e-6], D: [3.83, 5.76e-4], E: [4.37, 6.46e-4] },
  molniya: { A: [3.00e-3, 3.00e-6], B: [5.93e-3, 3.22e-6], C: [5.97e-3, 3.22e-6], D: [1.57, 2.04e-4], E: [1.57, 2.05e-4] },
};

// ---------------------------------------------------------------- the app's Cowell loop, copied, keeping the state
const C = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1];
const A = [
  [],
  [1 / 5],
  [3 / 40, 9 / 40],
  [44 / 45, -56 / 15, 32 / 9],
  [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
  [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84],
];
const B5 = [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0];
const B4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];
const sample = (t, el) => ({
  t, a: el.a, e: el.e, i: el.i, raan: el.raan, argp: el.argp,
  perigeeAlt: el.a * (1 - el.e) - R_EARTH, apogeeAlt: el.a * (1 + el.e) - R_EARTH,
});

function cowellWithState(r0, v0, jd0, o) {
  const f = o.forces, sc = o.spacecraft;
  const deriv = (t, y) => {
    const a = acceleration([y[0], y[1], y[2]], [y[3], y[4], y[5]], jd0 + t / 86400, f, sc);
    return [y[3], y[4], y[5], a[0], a[1], a[2]];
  };
  let y = [...r0, ...v0];
  let t = 0, h = 30, steps = 0;
  const tol = o.tolerance ?? 1e-10;
  const every = o.duration / (o.samples ?? 600);
  const samples = [sample(0, elementsOf(r0, v0))];
  let nextSample = every, lifetime = null;
  while (t < o.duration) {
    h = Math.min(h, o.duration - t);
    const k = [deriv(t, y)];
    for (let s = 1; s < 7; s++) {
      const ys = y.map((yi, j) => yi + h * A[s].reduce((acc, aij, m) => acc + aij * k[m][j], 0));
      k.push(deriv(t + C[s] * h, ys));
    }
    const y5 = y.map((yi, j) => yi + h * B5.reduce((acc, b, m) => acc + b * k[m][j], 0));
    const y4 = y.map((yi, j) => yi + h * B4.reduce((acc, b, m) => acc + b * k[m][j], 0));
    const rn = Math.hypot(y5[0], y5[1], y5[2]);
    const err = Math.hypot(y5[0] - y4[0], y5[1] - y4[1], y5[2] - y4[2]) / rn;
    if (err > tol && h > 0.5) { h *= Math.max(0.2, 0.9 * (tol / err) ** 0.2); continue; }
    t += h;
    y = y5;
    steps++;
    h *= Math.min(4, 0.9 * (tol / Math.max(err, 1e-300)) ** 0.2);
    h = Math.min(h, 3600);
    if (rn - R_EARTH < REENTRY_ALTITUDE * 0.5) { lifetime = t; samples.push(sample(t, elementsOf([y[0], y[1], y[2]], [y[3], y[4], y[5]]))); break; }
    if (t >= nextSample || t >= o.duration) {
      const el = elementsOf([y[0], y[1], y[2]], [y[3], y[4], y[5]]);
      samples.push(sample(t, el));
      nextSample += every;
      if (!o.untilDown && el.a * (1 - el.e) - R_EARTH < REENTRY_ALTITUDE) { lifetime = t; break; }
    }
  }
  return { samples, lifetime, steps, t, y };
}

// One run of the app: the copy for the state, the public propagate() to prove the copy is the app.
let identityChecks = 0;
function runApp(r0, v0, jd0, o) {
  const mine = cowellWithState(r0, v0, jd0, o);
  const theirs = propagate(r0, v0, jd0, o);
  if (mine.steps !== theirs.steps || mine.lifetime !== theirs.lifetime ||
      JSON.stringify(mine.samples) !== JSON.stringify(theirs.samples)) {
    throw new Error('the copied Cowell loop departs from propagate(): stop');
  }
  if (mine.lifetime !== null || mine.t !== o.duration) throw new Error('the run stopped before the end of the span');
  identityChecks++;
  return mine;
}

// ---------------------------------------------------------------- helpers
const load = (n) => JSON.parse(readFileSync(join(dir, n), 'utf8'));
const dist = (p, q, off) => Math.hypot(p[off] - q[off], p[off + 1] - q[off + 1], p[off + 2] - q[off + 2]);
const dr = (p, q) => dist(p, q, 0);
const dv = (p, q) => dist(p, q, 3);
const toState = (y) => ({ r: { x: y[0], y: y[1], z: y[2] }, v: { x: y[3], y: y[4], z: y[5] } });
const fromState = (s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const g = (x) => x.toPrecision(3);

function options(level, sc, duration, tol) {
  return {
    method: 'cowell', duration, tolerance: tol,
    // activity is read only by the drag, which is off at every level run here
    forces: { ...SWITCHES[level], drag: false, activity: null },
    spacecraft: sc,
  };
}

// The single run to the end of the span, and the hour-by-hour chain.
function propagateLevel(y0, jd0, level, sc, span, step, tol) {
  const single = runApp(y0.slice(0, 3), y0.slice(3), jd0, options(level, sc, span, tol));
  const hourly = [y0];
  let y = y0;
  const n = Math.round(span / step);
  for (let k = 0; k < n; k++) {
    const run = runApp(y.slice(0, 3), y.slice(3), jd0 + (k * step) / 86400, options(level, sc, step, tol));
    y = run.y;
    hourly.push(y);
  }
  return { end: single.y, steps: single.steps, hourly };
}

// ---------------------------------------------------------------- the measurement
const rows = [];
const elementRows = [];
const extras = [];
const ties = load('orekit-ties.json');
for (const name of ORBITS) {
  const ref = load(`orekit-${name}.json`);
  const jd0 = ref.epoch.utcJd.a + ref.epoch.utcJd.b; // the app takes one Julian date as every time scale; UTC is passed, as its callers do
  const span = ref.spanDays * 86400, step = ref.step;
  const sc = { mass: ref.spacecraft.mass, area: ref.spacecraft.srpArea, cd: ref.spacecraft.cd, cr: ref.spacecraft.cr };
  const results = {};
  for (const level of LEVELS) {
    const states = ref.levels[level].states;
    if (states.length !== Math.round(span / step) + 1) throw new Error(`${name} ${level}: unexpected number of states`);
    const y0 = states[0];
    const refEnd = states[states.length - 1];
    const out = {};
    for (const [label, tol] of [['default', TOL_DEFAULT], ['tight', TOL_TIGHT]]) {
      const p = propagateLevel(y0, jd0, level, sc, span, step, tol);
      const maxHourly = Math.max(...p.hourly.map((y, k) => dr(y, states[k])));
      out[label] = {
        tol, steps: p.steps, drEnd: dr(p.end, refEnd), dvEnd: dv(p.end, refEnd), maxHourlyDr: maxHourly,
        restartEffectDr: dr(p.end, p.hourly[p.hourly.length - 1]), end: p.end, hourly: p.hourly,
      };
    }
    out.integratorDr = dr(out.default.end, out.tight.end);
    results[level] = out;
    const [bR, bV] = BOUNDS[name][level];
    // What propagate() itself reports is the osculating elements, so the same end states are also compared as
    // elements (the app's own elementsOf on both): the part of the difference a caller of propagate() can see.
    const ea = elementsOf(out.default.end.slice(0, 3), out.default.end.slice(3));
    const er = elementsOf(refEnd.slice(0, 3), refEnd.slice(3));
    const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    const DEG = 180 / Math.PI;
    elementRows.push({
      orbit: name, level, da: ea.a - er.a, de: ea.e - er.e, di: (ea.i - er.i) * DEG,
      draan: wrap(ea.raan - er.raan) * DEG, dargp: wrap(ea.argp - er.argp) * DEG,
      dPerigee: ea.a * (1 - ea.e) - er.a * (1 - er.e), dApogee: ea.a * (1 + ea.e) - er.a * (1 + er.e),
    });
    rows.push({
      orbit: name, level, switches: switchesText(SWITCHES[level]),
      drEnd: out.default.drEnd, dvEnd: out.default.dvEnd, maxHourlyDr: out.default.maxHourlyDr,
      boundR: bR, boundV: bV, ratio: out.default.drEnd / bR,
      drEndTight: out.tight.drEnd, dvEndTight: out.tight.dvEnd, maxHourlyDrTight: out.tight.maxHourlyDr,
      defaultVsTightDr: out.integratorDr,
      restartEffectDr: out.default.restartEffectDr, steps: out.default.steps, stepsTight: out.tight.steps,
    });
  }

  // Level A apart: the reference (GM 3.986004415e14) against the app, the app against a Kepler orbit with the
  // app's own GM, and the two Kepler orbits against each other (the GM alone).
  const statesA = ref.levels.A.states;
  const y0 = statesA[0];
  const kepApp = keplerUniversal(toState(y0), span, MU_EARTH);
  const kepRef = keplerUniversal(toState(y0), span, ref.gm);
  const endA = results.A.default.end, endAt = results.A.tight.end, refEndA = statesA[statesA.length - 1];
  const kepAppHourly = statesA.map((_, k) => fromState(keplerUniversal(toState(y0), k * step, MU_EARTH)));
  const kepRefHourly = statesA.map((_, k) => fromState(keplerUniversal(toState(y0), k * step, ref.gm)));
  const levelA = {
    appGm: MU_EARTH, refGm: ref.gm,
    refVsApp: { dr: dr(endA, refEndA), dv: dv(endA, refEndA) },
    appVsKeplerAppGm: { dr: dr(endA, fromState(kepApp)), dv: dv(endA, fromState(kepApp)),
      maxHourlyDr: Math.max(...results.A.default.hourly.map((y, k) => dr(y, kepAppHourly[k]))) },
    appTightVsKeplerAppGm: { dr: dr(endAt, fromState(kepApp)), dv: dv(endAt, fromState(kepApp)) },
    keplerAppGmVsKeplerRefGm: { dr: dr(fromState(kepApp), fromState(kepRef)), dv: dv(fromState(kepApp), fromState(kepRef)) },
    refVsKeplerRefGm: { dr: dr(refEndA, fromState(kepRef)), dv: dv(refEndA, fromState(kepRef)),
      maxHourlyDr: Math.max(...statesA.map((y, k) => dr(y, kepRefHourly[k]))) },
  };

  // Term residuals: what the app's step from one level to the next adds, against what the reference's adds,
  // at the end of the span (positions). A cheap way to see which term carries a level's difference.
  const termResidual = {};
  for (const [lo, hi] of [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E']]) {
    const rl = ref.levels[lo].states, rh = ref.levels[hi].states;
    const appAdd = [0, 1, 2].map((j) => results[hi].default.end[j] - results[lo].default.end[j]);
    const refAdd = [0, 1, 2].map((j) => rh[rh.length - 1][j] - rl[rl.length - 1][j]);
    termResidual[`${lo}->${hi}`] = {
      refAdds: Math.hypot(...refAdd), appAdds: Math.hypot(...appAdd),
      residual: Math.hypot(appAdd[0] - refAdd[0], appAdd[1] - refAdd[1], appAdd[2] - refAdd[2]),
    };
  }

  // One isolation of the time scale: level D started with the TT Julian date instead of UTC.
  const jdTT = ref.epoch.ttJd.a + ref.epoch.ttJd.b;
  const dTT = runApp(ref.levels.D.states[0].slice(0, 3), ref.levels.D.states[0].slice(3), jdTT, options('D', sc, span, TOL_DEFAULT));
  const refEndD = ref.levels.D.states.at(-1);
  const timeScaleD = { drUtc: results.D.default.drEnd, drTt: dr(dTT.y, refEndD), utcVsTt: dr(dTT.y, results.D.default.end) };

  // One isolation of the frame: level B with the zonal axis put on the Earth's pole. The state is turned by the
  // reference's own GCRF -> ITRF matrix at the epoch (orekit-ties.json; a fixed rotation, whose turn about the
  // pole does not matter to a zonal field), carried by the app unchanged, and turned back. What remains is the
  // app's J2 term against the reference's degree-2 term with the axis right (and the pole's motion over the span).
  const M = ties.frames.instants[0].gcrfToItrf;
  const rot = (m, y) => [0, 3].flatMap((o) => [0, 1, 2].map((i) => m[3 * i] * y[o] + m[3 * i + 1] * y[o + 1] + m[3 * i + 2] * y[o + 2]));
  const Mt = [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]];
  const statesB = ref.levels.B.states;
  const bPole = runApp(...((y) => [y.slice(0, 3), y.slice(3)])(rot(M, statesB[0])), jd0, options('B', sc, span, TOL_DEFAULT));
  const bPoleT = runApp(...((y) => [y.slice(0, 3), y.slice(3)])(rot(M, statesB[0])), jd0, options('B', sc, span, TOL_TIGHT));
  const poleB = {
    drAsIs: results.B.default.drEnd, drPoleAxis: dr(rot(Mt, bPole.y), statesB.at(-1)), drPoleAxisTight: dr(rot(Mt, bPoleT.y), statesB.at(-1)),
  };

  extras.push({ orbit: name, jd0, levelA, termResidual, timeScaleD, poleB });
}

// ---------------------------------------------------------------- report
console.log(`app GM ${MU_EARTH}, identity checks of the copied loop against propagate(): ${identityChecks}, all bit-identical`);
console.log('orbit            lvl switches              |dr| end   |dv| end   max hr |dr| bound(r)  ratio      |dr| tight  def-vs-tight restart  steps');
for (const r of rows) {
  console.log([
    r.orbit.padEnd(16), r.level.padEnd(3), r.switches.padEnd(21), g(r.drEnd).padEnd(10), g(r.dvEnd).padEnd(10),
    g(r.maxHourlyDr).padEnd(10), g(r.boundR).padEnd(9), g(r.ratio).padEnd(10), g(r.drEndTight).padEnd(11),
    g(r.defaultVsTightDr).padEnd(12), g(r.restartEffectDr).padEnd(8), `${r.steps}/${r.stepsTight}`,
  ].join(' '));
}
console.log('\nthe same end states as osculating elements, app minus reference: a (m), e, i, node, perigee argument (deg), perigee and apogee radius (m)');
for (const r of elementRows) {
  console.log([r.orbit.padEnd(16), r.level.padEnd(3), g(r.da).padEnd(10), g(r.de).padEnd(10), g(r.di).padEnd(10), g(r.draan).padEnd(10),
    g(r.dargp).padEnd(10), g(r.dPerigee).padEnd(10), g(r.dApogee)].join(' '));
}
console.log('\nlevel A: ref vs app | app vs Kepler(app GM) default, tight, max hourly | Kepler(app GM) vs Kepler(ref GM) | ref vs Kepler(ref GM)  (|dr| m)');
for (const e of extras) {
  const a = e.levelA;
  console.log(`${e.orbit.padEnd(16)} ${g(a.refVsApp.dr)} | ${g(a.appVsKeplerAppGm.dr)} ${g(a.appTightVsKeplerAppGm.dr)} ${g(a.appVsKeplerAppGm.maxHourlyDr)} | ${g(a.keplerAppGmVsKeplerRefGm.dr)} | ${g(a.refVsKeplerRefGm.dr)}`);
}
console.log('\nterm residuals at the end, |app adds - reference adds| (m), with what the reference adds:');
for (const e of extras) {
  console.log(`${e.orbit.padEnd(16)} ` + Object.entries(e.termResidual).map(([k, v]) => `${k}: ${g(v.residual)} (ref ${g(v.refAdds)}, app ${g(v.appAdds)})`).join('  '));
}
console.log('\nlevel D started at the TT Julian date instead of UTC: |dr| end UTC, TT, UTC run vs TT run (m)');
for (const e of extras) console.log(`${e.orbit.padEnd(16)} ${g(e.timeScaleD.drUtc)} ${g(e.timeScaleD.drTt)} ${g(e.timeScaleD.utcVsTt)}`);

console.log('\nlevel B with the zonal axis on the pole of the epoch (isolation run): |dr| end as is, pole axis, pole axis tight (m)');
for (const e of extras) console.log(`${e.orbit.padEnd(16)} ${g(e.poleB.drAsIs)} ${g(e.poleB.drPoleAxis)} ${g(e.poleB.drPoleAxisTight)}`);

if (outPath) {
  writeFileSync(outPath, JSON.stringify({ appGm: MU_EARTH, tolerances: [TOL_DEFAULT, TOL_TIGHT], identityChecks, rows, elementRows, extras }, null, 1) + '\n');
}

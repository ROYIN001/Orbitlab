// Checks of the level-E additions before any result is used.
//   node checks.mjs   (writes checks.json)
import { writeFileSync } from 'node:fs';
import { shadowTimes, load, makeModel, makeModelX, makeInterpolatedEnv, runDop853, runDop853X, pointOnLimb, shadowAngles, maskingRatio, srpAcceleration, SRP, compare, dist } from './lib.mjs';

const out = {};
const V = (x, y, z) => ({ x, y, z });
const norm = (a) => Math.hypot(a.x, a.y, a.z);
// 1. the reference's constants
out.kRef = { pRefDref2: SRP.P_REF * SRP.D_REF ** 2, kRef: SRP.K_REF, rel: SRP.P_REF * SRP.D_REF ** 2 / SRP.K_REF - 1 };
// 2. the limb of a sphere: pointOnLimb with b = a against asin(a / |o|), and the ellipsoid's limb between the sphere of the polar and of the equatorial radius
let worstSphere = 0, ellOutside = 0, maxEllDiff = 0;
for (let i = 0; i < 2000; i++) {
  const u = Math.sin(i * 12.9898) * 43758.5453; const fr = (x) => x - Math.floor(x);
  const r = 6.6e6 + 4e7 * fr(u); const th = Math.acos(2 * fr(u * 7.1) - 1), ph = 2 * Math.PI * fr(u * 3.3);
  const o = V(r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th));
  const s = V(1.49e11 * Math.cos(ph * 1.7 + 1), 1.49e11 * Math.sin(ph * 1.7 + 1), 3e10 * (fr(u * 5.5) - 0.5));
  const pl = pointOnLimb(o, s, SRP.AE, SRP.AE);
  const ang = Math.acos(((o.x * (o.x - pl.x) + o.y * (o.y - pl.y) + o.z * (o.z - pl.z)) / (norm(o) * norm({ x: o.x - pl.x, y: o.y - pl.y, z: o.z - pl.z }))));
  worstSphere = Math.max(worstSphere, Math.abs(ang - Math.asin(SRP.AE / r)));
  const pe = pointOnLimb(o, s);
  const onEll = (pe.x ** 2 + pe.y ** 2) / SRP.AE ** 2 + pe.z ** 2 / SRP.BE ** 2 - 1;
  const ae = shadowAngles(o, s, 'ellipsoid').limb;
  if (ae > Math.asin(SRP.AE / r) + 1e-12 || ae < Math.asin(SRP.BE / r) - 1e-12 || Math.abs(onEll) > 1e-12) ellOutside++;
  maxEllDiff = Math.max(maxEllDiff, Math.asin(SRP.AE / r) - ae);
}
out.limb = { sphereWorstRad: worstSphere, ellipsoidOutsideBracketsOrOffSurface: ellOutside, largestSphereMinusEllipsoidRad: maxEllDiff };
// 3. the masking ratio: continuous at the two edges, monotone across the penumbra
{
  const aE = 1.2, aS = 4.65e-3; const rows = [];
  let prev = 2, mono = true;
  for (let k = -5; k <= 1005; k++) { const sep = aE - aS + (2 * aS) * k / 1000; const m = maskingRatio({ separation: sep, limb: aE, sunR: aS }); if (m > prev + 1e-15) mono = false; prev = m; if ([-1, 0, 1, 500, 999, 1000, 1001].includes(k)) rows.push([k, m]); }
  // reversed sense: ratio should increase with separation
  let inc = true, p = -1; for (let k = -5; k <= 1005; k++) { const sep = aE - aS + (2 * aS) * k / 1000; const m = maskingRatio({ separation: sep, limb: aE, sunR: aS }); if (m < p - 1e-15) inc = false; p = m; }
  out.masking = { samples: rows, nonDecreasingWithSeparation: inc };
}
// 4. the pressure as the reference measured it: a sunlit state 1e8 m from the Earth towards the Sun
{
  const traj = load('orekit-station.json');
  const env = makeInterpolatedEnv(traj.epoch.utcJd, 3600)(0);
  const us = { x: env.sun.x / norm(env.sun), y: env.sun.y / norm(env.sun), z: env.sun.z / norm(env.sun) };
  const r = { x: us.x * 1e8, y: us.y * 1e8, z: us.z * 1e8 };
  const a = srpAcceleration(r, env, traj.spacecraft, 'ellipsoid');
  const d2 = (r.x - env.sun.x) ** 2 + (r.y - env.sun.y) ** 2 + (r.z - env.sun.z) ** 2;
  out.pressure = { kFromAcc: norm(a) * traj.spacecraft.mass / (traj.spacecraft.cr * traj.spacecraft.srpArea) * d2, tiesKRefFromAcceleration: 1.0205062355092829e17 };
}
// 5. runDop853X without events takes the steps of runDop853, and level D through makeModelX equals makeModel
out.sameSteps = [];
for (const [orbit, envMode] of [['station', 'interp'], ['molniya', 'interp'], ['geostationary', 'full']]) {
  const traj = load(`orekit-${orbit}.json`);
  const span = traj.spanDays * 86400;
  const mk = () => (envMode === 'interp' ? { envAt: makeInterpolatedEnv(traj.epoch.utcJd, span) } : {});
  const a = runDop853(makeModel(traj, 'D', mk()), 1e-13, true);
  const b = runDop853X(makeModelX(traj, 'D', mk()), 1e-13, {});
  const ref = traj.levels.D.states;
  const ca = compare(a, ref);
  out.sameSteps.push({ orbit, level: 'D', env: envMode, endDiff: dist(a.end, b.end, 0), hourlyDiff: Math.max(...a.hourly.map((y, k) => dist(y, b.hourly[k], 0))),
    stepsA: a.cost.steps, stepsB: b.cost.steps, rejA: a.cost.rejected, rejB: b.cost.rejected, drEnd: ca.drEnd, maxHourlyDr: ca.maxHourlyDr });
}
// 6. which tangency point: shadow times of an edge-located run (1e-14, interpolated environment) with the limb
// on the Sun's side (the model), on the far side, and on the sphere, against the times the generator printed
// for Orekit's own EclipseDetector run (PF-16-trajectories.md, "The shadow"; rounded to 0.1 s there)
out.shadowTimes = {};
const OREKIT = { station: { pen: 273.5, umb: 34099.5, n: 32 }, geostationary: { pen: 774.1, umb: 12086.5, n: 6 }, transfer: { pen: 51.3, umb: 6072.2, n: 9 } };
for (const orbit of Object.keys(OREKIT)) {
  const traj = load(`orekit-${orbit}.json`); const span = traj.spanDays * 86400;
  out.shadowTimes[orbit] = { orekitPrinted: OREKIT[orbit] };
  for (const shape of ['ellipsoid', 'ellipsoid-far', 'sphere']) {
    const m = makeModelX(traj, 'E', { envAt: makeInterpolatedEnv(traj.epoch.utcJd, span), shadow: shape });
    const r = runDop853X(m, 1e-14, { events: true, wantHourly: false });
    const st = shadowTimes(r.edges, m.g(0, m.y0), span);
    out.shadowTimes[orbit][shape] = { pen: st.penumbraTime, umb: st.umbra.time, n: st.shadow.crossings, nUmbra: st.umbra.crossings };
  }
}
writeFileSync('checks.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));

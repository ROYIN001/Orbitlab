// Shared by the scripts of this folder: the bundle build.mjs wrote to $P3_OUT, and the reference's matrices (stm.py).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const OUT = path.resolve(process.env.P3_OUT);
const base = await import(pathToFileURL(path.join(OUT, 'base.mjs')).href);
export const { propagateCowellWithCost, DEFAULT_CONSTANTS, dop853Step, dop853ErrorNorm, stageStore, interpolatedEnvironment, exactEnvironment,
  EGM2008_20, fieldAcceleration, EARTH_ROTATION_RATE, matVec, matT, geodeticFromEcef, ORBITS, REFERENCE_CONSTANTS, referenceEop, levelForces,
  bodyOf, timesOf, statesOf } = base;
export const readOut = (name) => JSON.parse(fs.readFileSync(path.join(OUT, name)));
export const REF = readOut('stm.json');
export const BLOCKS = [[0, 0], [0, 3], [3, 0], [3, 3]];
/** the largest difference block by block, over the largest entry of the reference's block (as trial/stm.py) */
export function scaled(P, Q) {
  let worst = 0;
  for (const [a, b] of BLOCKS) {
    let d = 0, m = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { d = Math.max(d, Math.abs(P[a + i][b + j] - Q[a + i][b + j])); m = Math.max(m, Math.abs(Q[a + i][b + j])); }
    worst = Math.max(worst, d / m);
  }
  return worst;
}
export const optionsOf = (o, level, times, tolerance) => ({
  forces: levelForces(o, level), body: bodyOf(o), constants: REFERENCE_CONSTANTS, eop: referenceEop, times, recordShadow: false,
  ...(tolerance ? { tolerance } : {}),
});
export const epochOf = (o) => o.epoch.utcJd;
export function run(o, level, y, times, tolerance) {
  const r = propagateCowellWithCost({ x: y[0], y: y[1], z: y[2] }, { x: y[3], y: y[4], z: y[5] }, epochOf(o), optionsOf(o, level, times, tolerance));
  return { states: r.states.map((s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z]), cost: r.cost, steps: r.steps };
}

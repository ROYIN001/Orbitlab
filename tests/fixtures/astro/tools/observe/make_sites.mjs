// OE-8 Task 2 (S20-3B-OE8 section 7, "The cases" (a)): the four sites' states and axes in GCRF, by the base's frames.
//
//   OBS_OUT=<a scratch folder outside the repository> node make_sites.mjs
//
// bundles framesAt, itrfToGcrfState, ecefFromGeodetic, enuBasis, EARTH_ROTATION_RATE and EGM2008_20 of
// src/astro/base/ into $OBS_OUT/sites-base.mjs and writes $OBS_OUT/sites.json, which make_exact_fixture.py reads.
// Each site is at 2026-12-18 00:00 UTC plus a fraction of a day drawn here (mulberry32, seed 20261218, one draw a
// site), with dut1 0.07 s and a pole of xp 1e-6 rad, yp 1.5e-6 rad. R and V are itrfToGcrfState of the site's
// ecefFromGeodetic with no velocity in ITRF; A = -w^2 (R - (R . p) p), p the third row of gcrfToPef and w
// EARTH_ROTATION_RATE; east, north and up are enuBasis's, turned into GCRF as positions are (the velocity part of
// the turn is not used). Every number is the base's double; nothing here is drawn but the four fractions.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../../../..');
const out = path.resolve(process.env.OBS_OUT ?? '');
if (!process.env.OBS_OUT || out === repo || out.startsWith(repo + path.sep)) throw new Error('OBS_OUT must be a folder outside the repository');
fs.mkdirSync(out, { recursive: true });
const from = (p) => JSON.stringify(path.join(repo, p));
fs.writeFileSync(path.join(out, 'sites-entry.ts'), `
export { framesAt, itrfToGcrfState, EARTH_ROTATION_RATE } from ${from('src/astro/base/frames')};
export { ecefFromGeodetic, enuBasis } from ${from('src/astro/base/geodesy')};
export { EGM2008_20 } from ${from('src/astro/base/egm2008-20')};
`);
execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'sites-entry.ts'), '--format', 'esm', '--file', path.join(out, 'sites-base.mjs')], { cwd: repo, stdio: 'ignore' });
const base = await import(path.join(out, 'sites-base.mjs'));
const { framesAt, itrfToGcrfState, EARTH_ROTATION_RATE: w, ecefFromGeodetic, enuBasis, EGM2008_20 } = base;

const SEED = 20261218;
const SITES = [
  ['13.7 N 100.5 E 10 m', 13.7, 100.5, 10],
  ['64.8 N 147.7 W 150 m', 64.8, -147.7, 150],
  ['0.2 S 78.5 W 2,850 m', -0.2, -78.5, 2850],
  ['33.9 S 18.5 E 20 m', -33.9, 18.5, 20],
];
const DAY = 2461392.5;   // 2026-12-18 00:00 UTC as a Julian date
const EOP = { dut1: 0.07, xp: 1e-6, yp: 1.5e-6 };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const draw = mulberry32(SEED);
const deg = Math.PI / 180;
const zero = { x: 0, y: 0, z: 0 };
const sites = SITES.map(([site, lat, lon, h]) => {
  const fraction = draw();
  const utc = { a: DAY, b: fraction };
  const f = framesAt(utc, EOP);
  const { r: R, v: V } = itrfToGcrfState(f, { r: ecefFromGeodetic(lat * deg, lon * deg, h), v: zero });
  const p = { x: f.gcrfToPef[6], y: f.gcrfToPef[7], z: f.gcrfToPef[8] };
  const Rp = R.x * p.x + R.y * p.y + R.z * p.z;
  const A = { x: -w * w * (R.x - Rp * p.x), y: -w * w * (R.y - Rp * p.y), z: -w * w * (R.z - Rp * p.z) };
  const enu = enuBasis(lat * deg, lon * deg);
  const turned = ['east', 'north', 'up'].map((k) => itrfToGcrfState(f, { r: enu[k], v: zero }).r);
  const numbers = [R, V, A, ...turned].flatMap((q) => [q.x, q.y, q.z]);
  if (!numbers.every(Number.isFinite)) throw new Error(`${site}: a number that is not finite`);
  return { site, latitude: lat, longitude: lon, height: h, utc, station: numbers };
});
const field = { gm: EGM2008_20.gm, j2: -Math.sqrt(5) * EGM2008_20.c[3], radius: EGM2008_20.radius };
const text = JSON.stringify({ script: 'make_sites.mjs', version: 1, seed: SEED, eop: EOP, earthRotationRate: w, field, sites });
fs.writeFileSync(path.join(out, 'sites.json'), text);
console.log(`wrote ${path.join(out, 'sites.json')}: ${sites.length} sites, fractions ${sites.map((s) => s.utc.b.toFixed(6)).join(', ')}`);

// Claim 3: toGcrf(fromGcrf(s)) for each frame, with the stand-in views.mjs on the bundled base and the project's
// Earth-orientation table. node rt.mjs > raw/rt.txt   (P3_REPO, P3_OUT set; after build.mjs and rt_cases.py)
import fs from 'node:fs';
import path from 'node:path';
import { B, fromGcrf, toGcrf, norm, sub } from './views.mjs';

const out = path.resolve(process.env.P3_OUT), repo = path.resolve(process.env.P3_REPO);
const cases = JSON.parse(fs.readFileSync(path.join(out, 'rt_cases.json'), 'utf8'));
const table = JSON.parse(fs.readFileSync(path.join(repo, 'public/data/earth-orientation.json'), 'utf8')).data;
const ulp = (x) => { const f = new Float64Array([Math.abs(x)]), u = new BigUint64Array(f.buffer); u[0] += 1n; return f[0] - Math.abs(x); };
const e = (x) => x.toExponential(2);
const FRAMES = ['gcrf', 'eme2000', 'teme', 'itrf'];
const bands = [['6,600-8,000 km', 6.6e6, 8e6], ['8,000-20,000 km', 8e6, 2e7], ['20,000-40,000 km', 2e7, 4e7], ['40,000-45,000 km', 4e7, 4.5e7]];

console.log(`node ${process.version}; Earth orientation: public/data/earth-orientation.json (${table.dut1.length} days from ${table.from}), read by the base's eopAt`);
let q = { data: 0, held: 0, none: 0 }, mx = { dut1: 0, xp: 0, yp: 0 };
const prepared = cases.map((c) => {
  const eop = B.eopAt(table, c.utc);
  q[eop.quality]++;
  mx.dut1 = Math.max(mx.dut1, Math.abs(eop.dut1)); mx.xp = Math.max(mx.xp, Math.abs(eop.xp)); mx.yp = Math.max(mx.yp, Math.abs(eop.yp));
  return { ...c, eop, f: B.framesAt(c.utc, eop), s: { r: c.r, v: c.v }, radius: norm(c.r), speed: norm(c.v) };
});
console.log(`${cases.length} states; instants inside the table ${q.data}, after its last day (last values held) ${q.held}; largest |dut1| ${mx.dut1.toFixed(4)} s, |xp| ${(mx.xp * 206264.8).toFixed(3)}", |yp| ${(mx.yp * 206264.8).toFixed(3)}"`);
console.log();

function measure(rows, frame, wrong = []) {
  let dr = 0, dv = 0, drRel = 0, dvRel = 0, exact = 0;
  for (const c of rows) {
    const back = toGcrf(frame, fromGcrf(frame, c.s, c.f), c.f, wrong);
    const a = norm(sub(back.r, c.s.r)), b = norm(sub(back.v, c.s.v));
    if (a === 0 && b === 0) exact++;
    dr = Math.max(dr, a); dv = Math.max(dv, b); drRel = Math.max(drRel, a / c.radius); dvRel = Math.max(dvRel, b / c.speed);
  }
  return { dr, dv, drRel, dvRel, exact };
}

console.log('1. toGcrf(fromGcrf(s)) - s: the worst length of the difference in position (m) and velocity (m/s), by frame and radius.');
console.log('   "step": one step of a double at the largest radius (speed) of the row. "rel": the worst difference over |r| (|v|).');
console.log(`   ${'frame'.padEnd(8)} ${'states'.padEnd(18)} ${'n'.padStart(4)} ${'worst dr (m)'.padStart(13)} ${'step(r)'.padStart(9)} ${'dr/step'.padStart(8)} ${'rel'.padStart(9)} ${'worst dv (m/s)'.padStart(15)} ${'step(v)'.padStart(9)} ${'dv/step'.padStart(8)} ${'rel'.padStart(9)}  back bit for bit`);
const groups = [...bands.map(([name, lo, hi]) => [name, prepared.filter((c) => c.kind === 'seeded' && c.radius >= lo && c.radius < hi)]),
  ['7,000 km exactly', prepared.filter((c) => c.kind === '7000 km')], ['42,164 km exactly', prepared.filter((c) => c.kind === '42164 km')]];
const worstRel = {};
for (const frame of FRAMES) {
  worstRel[frame] = { r: 0, v: 0 };
  for (const [name, rows] of groups) {
    const m = measure(rows, frame);
    const rmax = Math.max(...rows.map((c) => c.radius)), vmax = Math.max(...rows.map((c) => c.speed));
    worstRel[frame].r = Math.max(worstRel[frame].r, m.drRel); worstRel[frame].v = Math.max(worstRel[frame].v, m.dvRel);
    console.log(`   ${frame.padEnd(8)} ${name.padEnd(18)} ${String(rows.length).padStart(4)} ${e(m.dr).padStart(13)} ${e(ulp(rmax)).padStart(9)} ${(m.dr / ulp(rmax)).toFixed(2).padStart(8)} ${e(m.drRel).padStart(9)} ${e(m.dv).padStart(15)} ${e(ulp(vmax)).padStart(9)} ${(m.dv / ulp(vmax)).toFixed(2).padStart(8)} ${e(m.dvRel).padStart(9)}  ${m.exact}`);
  }
}
console.log();
console.log('   worst relative difference over all 2,600 states: ' + FRAMES.map((f) => `${f} ${e(worstRel[f].r)} (r) ${e(worstRel[f].v)} (v)`).join('; '));
console.log();

// the claim's own numbers
console.log('2. The claim "within 1e-8 m and 1e-11 m/s at 7,000 km, within 1e-7 m at 42,164 km":');
for (const [name, rows, br, bv] of [['7,000 km exactly', groups[4][1], 1e-8, 1e-11], ['42,164 km exactly', groups[5][1], 1e-7, null]]) {
  for (const frame of FRAMES.slice(1)) {
    const m = measure(rows, frame);
    console.log(`   ${name.padEnd(18)} ${frame.padEnd(8)} worst dr ${e(m.dr)} m = ${(m.dr / br).toFixed(3)} of ${e(br)}` + (bv ? `; worst dv ${e(m.dv)} m/s = ${(m.dv / bv).toFixed(3)} of ${e(bv)}` : `; worst dv ${e(m.dv)} m/s (no bound claimed)`));
  }
}
console.log();

// how far each matrix is from a rotation: the round trip by the transpose inherits it
console.log('3. The matrices against their transposes: worst element of |M Mt - I| over the 2,600 instants (in doubles), and that times 7,000 km and 42,164 km');
for (const name of ['gcrfToEme2000', 'gcrfToTeme', 'gcrfToPef', 'pole', 'gcrfToItrf']) {
  let w = 0;
  for (const c of prepared) {
    const p = B.matMul(c.f[name], B.matT(c.f[name]));
    for (let i = 0; i < 9; i++) w = Math.max(w, Math.abs(p[i] - (i % 4 === 0 ? 1 : 0)));
  }
  console.log(`   ${name.padEnd(14)} ${e(w)}   ${e(w * 7e6)} m   ${e(w * 4.2164e7)} m`);
}
console.log();

console.log('4. Wrong inverses (all 2,600 states): the smallest and the worst difference they leave');
for (const [frame, wrong, what] of [['eme2000', 'inv-copy-eme', 'toGcrf("eme2000") a copy (the bias not undone)'], ['itrf', 'inv-no-omega', 'toGcrf("itrf") without omega x r'],
  ['itrf', 'inv-omega-itrf', 'omega x r taken with the ITRF position (after the pole)'], ['itrf', 'inv-rate7', 'the rotation rate cut to 7.292115e-5']]) {
  let minR = Infinity, maxR = 0, minV = Infinity, maxV = 0, minRr = Infinity, minVr = Infinity;
  for (const c of prepared) {
    const back = toGcrf(frame, fromGcrf(frame, c.s, c.f), c.f, [wrong]);
    const a = norm(sub(back.r, c.s.r)), b = norm(sub(back.v, c.s.v));
    minR = Math.min(minR, a); maxR = Math.max(maxR, a); minV = Math.min(minV, b); maxV = Math.max(maxV, b);
    minRr = Math.min(minRr, a / c.radius); minVr = Math.min(minVr, b / c.speed);
  }
  console.log(`   ${what.padEnd(56)} dr ${e(minR)} .. ${e(maxR)} m (least dr/|r| ${e(minRr)}); dv ${e(minV)} .. ${e(maxV)} m/s (least dv/|v| ${e(minVr)})`);
}

// for the exact evaluation in rt_exact.py: the first 100 states of each group with their matrices
const dump = [];
for (const [name, rows] of groups) for (const c of rows.slice(0, 100)) {
  const row = { group: name, r: c.s.r, v: c.s.v, w: B.EARTH_ROTATION_RATE, m: {}, back: {} };
  for (const k of ['gcrfToEme2000', 'gcrfToTeme', 'gcrfToPef', 'pole']) row.m[k] = [...c.f[k]];
  for (const frame of FRAMES.slice(1)) row.back[frame] = toGcrf(frame, fromGcrf(frame, c.s, c.f), c.f);
  dump.push(row);
}
fs.writeFileSync(path.join(out, 'rt_frames.json'), JSON.stringify(dump));

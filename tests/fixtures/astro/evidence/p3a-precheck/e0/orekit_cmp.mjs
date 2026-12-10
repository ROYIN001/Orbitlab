// Claim 4: the stand-in views (views.mjs on the bundled base, with Orekit's own dut1, xp, yp of each instant) against
// Orekit's EME2000, TEME, ITRF states and geodetic points written by orekit_views.py; the causes of each difference;
// the four wrong variants. node orekit_cmp.mjs > raw/orekit_cmp.txt   (P3_OUT set, after build.mjs and orekit_views.py)
import fs from 'node:fs';
import path from 'node:path';
import { B, frames, stateViews, norm, sub } from './views.mjs';

const data = JSON.parse(fs.readFileSync(path.join(path.resolve(process.env.P3_OUT), 'orekit_views.json'), 'utf8'));
const MAS = Math.PI / 180 / 3.6e6;
const e = (x) => x.toExponential(2);
const v3 = (a, i = 0) => ({ x: a[i], y: a[i + 1], z: a[i + 2] });
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const wrapPi = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const ORBITS = [...new Set(data.states.map((s) => s.orbit))];
const FR = ['eme2000', 'teme', 'itrf'];
const inst = new Map(data.instants.map((i) => [i.k, i]));

function compare(wrong = []) {
  const res = {};
  for (const s of data.states) {
    const i = inst.get(s.k);
    const f = frames(i.utc, i.eop, wrong);
    const v = stateViews({ r: v3(s.gcrf), v: v3(s.gcrf, 3) }, f, wrong);
    const o = (res[s.orbit] ??= { n: 0 });
    o.n++;
    for (const fr of FR) {
      const dr = norm(sub(v[fr].r, v3(s[fr]))), dv = norm(sub(v[fr].v, v3(s[fr], 3)));
      const q = (o[fr] ??= { dr: 0, dv: 0, ang: 0, minAng: Infinity, minDv: Infinity, minDr: Infinity, dvRel: 0 });
      const ang = dr / norm(v3(s[fr])) / MAS;
      q.dr = Math.max(q.dr, dr); q.dv = Math.max(q.dv, dv); q.ang = Math.max(q.ang, ang);
      q.minAng = Math.min(q.minAng, ang); q.minDv = Math.min(q.minDv, dv); q.minDr = Math.min(q.minDr, dr);
    }
    const g = (o.geo ??= { lat: 0, lon: 0, h: 0, minLat: Infinity, minLon: Infinity, minH: Infinity, horiz: 0, minHoriz: Infinity });
    const dlat = Math.abs(v.geodetic.lat - s.geodetic.lat), dlon = Math.abs(wrapPi(v.geodetic.lon - s.geodetic.lon)), dh = Math.abs(v.geodetic.h - s.geodetic.h);
    const horiz = Math.hypot(dlat, dlon * Math.cos(s.geodetic.lat)) / MAS;      // the angle on the sphere, mas
    g.lat = Math.max(g.lat, dlat); g.lon = Math.max(g.lon, dlon); g.h = Math.max(g.h, dh); g.horiz = Math.max(g.horiz, horiz);
    g.minLat = Math.min(g.minLat, dlat); g.minLon = Math.min(g.minLon, dlon); g.minH = Math.min(g.minH, dh); g.minHoriz = Math.min(g.minHoriz, horiz);
  }
  return res;
}

console.log(`node ${process.version}; ${data.instants.length} instants, ${data.states.length} states; the base is handed Orekit's dut1, xp, yp of each instant (orekit-ties.json)`);
console.log();
console.log('1. The views against Orekit, worst over each orbit\'s hourly states: |dr| (m), the angle |dr| / |r| (mas), |dv| (m/s)');
console.log(`   ${'orbit'.padEnd(16)} ${'n'.padStart(3)}  ${FR.map((f) => (f + ': dr m, mas, dv m/s').padEnd(34)).join(' ')} geodetic: dlat rad, dlon rad, dh m`);
const base = compare();
const all = { eme2000: { dr: 0, dv: 0, ang: 0 }, teme: { dr: 0, dv: 0, ang: 0 }, itrf: { dr: 0, dv: 0, ang: 0 }, geo: { lat: 0, lon: 0, h: 0, horiz: 0 } };
for (const name of ORBITS) {
  const o = base[name];
  console.log(`   ${name.padEnd(16)} ${String(o.n).padStart(3)}  ${FR.map((f) => `${e(o[f].dr)} ${o[f].ang.toFixed(4).padStart(8)} ${e(o[f].dv)}`.padEnd(34)).join(' ')} ${e(o.geo.lat)} ${e(o.geo.lon)} ${e(o.geo.h)}`);
  for (const f of FR) for (const k of ['dr', 'dv', 'ang']) all[f][k] = Math.max(all[f][k], o[f][k]);
  for (const k of ['lat', 'lon', 'h', 'horiz']) all.geo[k] = Math.max(all.geo[k], o.geo[k]);
}
console.log(`   ${'all'.padEnd(16)} ${String(data.states.length).padStart(3)}  ${FR.map((f) => `${e(all[f].dr)} ${all[f].ang.toFixed(4).padStart(8)} ${e(all[f].dv)}`.padEnd(34)).join(' ')} ${e(all.geo.lat)} ${e(all.geo.lon)} ${e(all.geo.h)}`);
console.log(`   geodetic point as an angle on the sphere: worst ${all.geo.horiz.toFixed(4)} mas`);
console.log();

// 2. causes
console.log('2. Causes.');
// (a) the matrices themselves: rotation angle between the base's and Orekit's, and its part about the z axis
const rotAngle = (a, b) => { const r = B.matMul(a, B.matT(b)); return [(r[7] - r[5]) / 2, (r[2] - r[6]) / 2, (r[3] - r[1]) / 2]; };
for (const [name, key] of [['EME2000', 'gcrfToEme2000'], ['TEME', 'gcrfToTeme'], ['ITRF', 'gcrfToItrf']]) {
  let w = 0, wz = 0, wxy = 0, zs = [];
  for (const i of data.instants) {
    const f = frames(i.utc, i.eop);
    const a = rotAngle(f[key], i[key]);
    w = Math.max(w, Math.hypot(...a)); wz = Math.max(wz, Math.abs(a[2])); wxy = Math.max(wxy, Math.hypot(a[0], a[1])); zs.push(a[2] / MAS);
  }
  console.log(`   (a) ${name.padEnd(8)} matrix, base against Orekit: rotation angle up to ${(w / MAS).toFixed(4)} mas; about the frame's z axis up to ${(wz / MAS).toFixed(4)} mas (${Math.min(...zs).toFixed(3)} to ${Math.max(...zs).toFixed(3)}); about axes in the equator up to ${(wxy / MAS).toFixed(4)} mas`);
}
// the wrong sidereal angle: how far gmst00 is from gmst82
{
  let lo = Infinity, hi = -Infinity;
  for (const i of data.instants) {
    const f = frames(i.utc, i.eop), g = frames(i.utc, i.eop, ['gmst2000']);
    const a = rotAngle(g.gcrfToTeme, f.gcrfToTeme)[2] / MAS;
    lo = Math.min(lo, a); hi = Math.max(hi, a);
  }
  console.log(`       TEME built with GMST of 2000 against the base's TEME: a turn about z of ${lo.toFixed(3)} to ${hi.toFixed(3)} mas`);
}
// (b) the rotation rate Orekit's ITRF transform carries against the base's (0, 0, rate) through the pole
{
  let dmag = [Infinity, -Infinity], perp = 0, lodPred = 0, wT = 0, wE = 0;
  for (const i of data.instants) {
    const f = frames(i.utc, i.eop);
    const ob = B.matVec(f.pole, { x: 0, y: 0, z: B.EARTH_ROTATION_RATE });
    const oo = v3(i.omegaItrf);
    const d = sub(oo, ob);
    const along = (d.x * ob.x + d.y * ob.y + d.z * ob.z) / norm(ob);
    dmag = [Math.min(dmag[0], along), Math.max(dmag[1], along)];
    perp = Math.max(perp, norm(sub(d, { x: ob.x * along / norm(ob), y: ob.y * along / norm(ob), z: ob.z * along / norm(ob) })));
    lodPred = Math.max(lodPred, Math.abs(along + B.EARTH_ROTATION_RATE * i.lod / 86400));
    wT = Math.max(wT, norm(v3(i.omegaTeme))); wE = Math.max(wE, norm(v3(i.omegaEme)));
  }
  console.log(`   (b) Orekit's rotation rate of ITRF against GCRF minus the base's (0, 0, ${B.EARTH_ROTATION_RATE}) seen through the pole:`);
  console.log(`       along the axis ${e(dmag[0])} to ${e(dmag[1])} rad/s; that plus rate * LOD / 86400 leaves at most ${e(lodPred)} rad/s (so it is the length of day);`);
  console.log(`       across the axis up to ${e(perp)} rad/s (precession and nutation of the pole; Orekit takes it from its interpolated frames)`);
  console.log(`       the rotation rate Orekit carries for TEME: up to ${e(wT)} rad/s; for EME2000: ${e(wE)} rad/s`);
}
// (c) the ITRF velocity split: orientation part and rate part; and both tools against Orekit's differenced positions
{
  const rows = {};
  for (const s of data.states) {
    const i = inst.get(s.k), f = frames(i.utc, i.eop);
    const mine = B.gcrfToItrfState(f, { r: v3(s.gcrf), v: v3(s.gcrf, 3) });
    const ro = v3(s.itrf), vo = v3(s.itrf, 3);
    const ob = B.matVec(f.pole, { x: 0, y: 0, z: B.EARTH_ROTATION_RATE });
    // Orekit's rotation with the base's rate: R_o v - omega_base x r_o
    const rv = B.matVec(i.gcrfToItrf, v3(s.gcrf, 3)), c = cross(ob, ro);
    const mixed = { x: rv.x - c.x, y: rv.y - c.y, z: rv.z - c.z };
    const num = v3(s.itrfVelocityByDifferences);
    const o = (rows[s.orbit] ??= { total: 0, orient: 0, rate: 0, oNum: 0, bNum: 0, lodOnly: 0, tv: 0, tvRate: 0 });
    o.total = Math.max(o.total, norm(sub(mine.v, vo))); o.orient = Math.max(o.orient, norm(sub(mine.v, mixed))); o.rate = Math.max(o.rate, norm(sub(mixed, vo)));
    o.oNum = Math.max(o.oNum, norm(sub(vo, num))); o.bNum = Math.max(o.bNum, norm(sub(mine.v, num)));
    // the base's formula with the rate reduced by the length of day: what is left is the pole's motion in space
    const k = 1 - i.lod / 86400, c2 = cross({ x: ob.x * k, y: ob.y * k, z: ob.z * k }, ro);
    o.lodOnly = Math.max(o.lodOnly, norm(sub({ x: rv.x - c2.x, y: rv.y - c2.y, z: rv.z - c2.z }, vo)));
    // TEME: Orekit's velocity against its own rotation applied to v (TEME taken as inertial)
    const tv = B.matVec(i.gcrfToTeme, v3(s.gcrf, 3));
    o.tvRate = Math.max(o.tvRate, norm(sub(tv, v3(s.teme, 3))));
  }
  console.log('   (c) the ITRF velocity, worst per orbit (m/s): total = the base against Orekit; orientation = the 0.52 mas between the two frames;');
  console.log('       rate = the rate terms Orekit has and the base leaves out (Orekit\'s matrix with the base\'s rate, against Orekit); of that, what is left');
  console.log('       when the base\'s rate is reduced by the length of day; then each tool against Orekit\'s own Earth-fixed positions differenced (Richardson, 1 s and 2 s)');
  console.log(`       ${'orbit'.padEnd(16)} ${'total'.padStart(9)} ${'orientation'.padStart(12)} ${'rate'.padStart(9)} ${'rate w/o LOD'.padStart(13)} ${'Orekit-diff'.padStart(12)} ${'base-diff'.padStart(10)}   TEME: Orekit's v against its own matrix applied to v`);
  for (const name of ORBITS) { const o = rows[name]; console.log(`       ${name.padEnd(16)} ${e(o.total).padStart(9)} ${e(o.orient).padStart(12)} ${e(o.rate).padStart(9)} ${e(o.lodOnly).padStart(13)} ${e(o.oNum).padStart(12)} ${e(o.bNum).padStart(10)}   ${e(o.tvRate)}`); }
}
// (d) the geodetic point: the base's routine on Orekit's own ITRF position, against Orekit's point and the 40-digit one
{
  let a = [0, 0, 0], b = [0, 0, 0];
  for (const s of data.states) {
    const g = B.geodeticFromEcef(v3(s.itrf));
    a = [Math.max(a[0], Math.abs(g.lat - s.geodetic.lat)), Math.max(a[1], Math.abs(wrapPi(g.lon - s.geodetic.lon))), Math.max(a[2], Math.abs(g.h - s.geodetic.h))];
    b = [Math.max(b[0], Math.abs(g.lat - s.geodeticExact.lat)), Math.max(b[1], Math.abs(wrapPi(g.lon - s.geodeticExact.lon))), Math.max(b[2], Math.abs(g.h - s.geodeticExact.h))];
  }
  console.log(`   (d) geodeticFromEcef on Orekit's own ITRF positions: against Orekit's point ${e(a[0])} rad, ${e(a[1])} rad, ${e(a[2])} m; against the 40-digit point ${e(b[0])} rad, ${e(b[1])} rad, ${e(b[2])} m`);
  console.log('       so the geodetic difference of table 1 is the ITRF difference carried through, not the routine');
}
console.log();

// 3. the wrong variants
console.log('3. The wrong variants against Orekit: the least and the worst over all 294 states (a bound catches a variant on every state when it lies below the least)');
console.log(`   ${'variant'.padEnd(12)} ${'frame'.padEnd(8)} ${'angle mas: least .. worst'.padEnd(28)} ${'dr m: least .. worst'.padEnd(24)} dv m/s: least .. worst`);
const fold = (res, fr) => { const q = { minAng: Infinity, ang: 0, minDr: Infinity, dr: 0, minDv: Infinity, dv: 0 }; for (const n of ORBITS) { const o = res[n][fr]; q.minAng = Math.min(q.minAng, o.minAng); q.ang = Math.max(q.ang, o.ang); q.minDr = Math.min(q.minDr, o.minDr); q.dr = Math.max(q.dr, o.dr); q.minDv = Math.min(q.minDv, o.minDv); q.dv = Math.max(q.dv, o.dv); } return q; };
const foldGeo = (res) => { const q = { minHoriz: Infinity, horiz: 0, minH: Infinity, h: 0 }; for (const n of ORBITS) { const o = res[n].geo; q.minHoriz = Math.min(q.minHoriz, o.minHoriz); q.horiz = Math.max(q.horiz, o.horiz); q.minH = Math.min(q.minH, o.minH); q.h = Math.max(q.h, o.h); } return q; };
for (const [wrong, frs] of [['correct', FR], ['transposed', FR], ['no-bias', ['eme2000']], ['no-omega', ['itrf']], ['gmst2000', ['teme']]]) {
  const res = compare(wrong === 'correct' ? [] : [wrong]);
  for (const fr of frs) {
    const q = fold(res, fr);
    console.log(`   ${wrong.padEnd(12)} ${fr.padEnd(8)} ${(q.minAng.toFixed(4) + ' .. ' + q.ang.toFixed(4)).padEnd(28)} ${(e(q.minDr) + ' .. ' + e(q.dr)).padEnd(24)} ${e(q.minDv)} .. ${e(q.dv)}`);
  }
  if (wrong === 'correct' || wrong === 'transposed') {
    const g = foldGeo(res);
    console.log(`   ${wrong.padEnd(12)} ${'geodetic'.padEnd(8)} ${(g.minHoriz.toFixed(4) + ' .. ' + g.horiz.toFixed(4)).padEnd(28)} height ${e(g.minH)} .. ${e(g.h)} m`);
  }
}
// the geodetic point taken from the Earth-fixed frame of date (the pole left out), against Orekit's
{
  let lo = Infinity, hi = 0, loH = Infinity, hiH = 0;
  for (const s of data.states) {
    const i = inst.get(s.k), f = frames(i.utc, i.eop);
    const g = B.geodeticFromEcef(B.matVec(f.gcrfToPef, v3(s.gcrf)));
    const a = Math.hypot(g.lat - s.geodetic.lat, wrapPi(g.lon - s.geodetic.lon) * Math.cos(s.geodetic.lat)) / MAS, h = Math.abs(g.h - s.geodetic.h);
    lo = Math.min(lo, a); hi = Math.max(hi, a); loH = Math.min(loH, h); hiH = Math.max(hiH, h);
  }
  console.log(`   ${'no-pole'.padEnd(12)} ${'geodetic'.padEnd(8)} ${(lo.toFixed(4) + ' .. ' + hi.toFixed(4)).padEnd(28)} height ${e(loH)} .. ${e(hiH)} m   (the point taken before polar motion; the pole here is ${(Math.hypot(data.instants[0].eop.xp, data.instants[0].eop.yp) / MAS).toFixed(1)} mas from the axis)`);
}
// TEME against tools that share the base's definition (true equator of date, turned from the Earth-fixed frame by GMST 1982)
console.log();
console.log('3b. TEME against Skyfield 1.55\'s TEME frame and against ERFA R3(gst06a - gmst82) pnm06a, the state turned by their matrices (TEME as inertial):');
console.log(`   ${'reference'.padEnd(10)} ${'variant'.padEnd(10)} ${'angle mas: least .. worst'.padEnd(28)} ${'dr m: least .. worst'.padEnd(24)} dv m/s: least .. worst      matrix angle mas`);
for (const [label, key] of [['Skyfield', 'gcrfToTemeSkyfield'], ['ERFA 06A', 'gcrfToTemeErfa06'], ['Orekit', 'gcrfToTeme']]) {
  for (const wrong of ['correct', 'gmst2000', 'transposed']) {
    const q = { minAng: Infinity, ang: 0, minDr: Infinity, dr: 0, minDv: Infinity, dv: 0, mat: 0, minMat: Infinity };
    for (const s of data.states) {
      const i = inst.get(s.k), w = wrong === 'correct' ? [] : [wrong];
      const f = frames(i.utc, i.eop, w);
      const mine = stateViews({ r: v3(s.gcrf), v: v3(s.gcrf, 3) }, f, w).teme;
      const rr = B.matVec(i[key], v3(s.gcrf)), rv = B.matVec(i[key], v3(s.gcrf, 3));
      const dr = norm(sub(mine.r, rr)), dv = norm(sub(mine.v, rv)), ang = dr / norm(rr) / MAS;
      const ma = Math.hypot(...rotAngle(wrong === 'transposed' ? B.matT(f.gcrfToTeme) : f.gcrfToTeme, i[key])) / MAS;
      q.minAng = Math.min(q.minAng, ang); q.ang = Math.max(q.ang, ang); q.minDr = Math.min(q.minDr, dr); q.dr = Math.max(q.dr, dr);
      q.minDv = Math.min(q.minDv, dv); q.dv = Math.max(q.dv, dv); q.mat = Math.max(q.mat, ma); q.minMat = Math.min(q.minMat, ma);
    }
    console.log(`   ${label.padEnd(10)} ${wrong.padEnd(10)} ${(q.minAng.toFixed(4) + ' .. ' + q.ang.toFixed(4)).padEnd(28)} ${(e(q.minDr) + ' .. ' + e(q.dr)).padEnd(24)} ${e(q.minDv)} .. ${e(q.dv)}    ${q.minMat.toFixed(4)} .. ${q.mat.toFixed(4)}`);
  }
}
// does Orekit's ITRF velocity lack the pole's own motion? add -d(xp, yp)/dt and compare with the differenced positions again
{
  let before = 0, after = 0, rate = 0;
  for (const s of data.states) {
    const i = inst.get(s.k), j = inst.get(s.k + 1) ?? inst.get(s.k - 1), sign = inst.get(s.k + 1) ? 1 : -1;
    const dxp = sign * (j.eop.xp - i.eop.xp) / 3600, dyp = sign * (j.eop.yp - i.eop.yp) / 3600;
    const om = { x: -dyp, y: -dxp, z: 0 };
    rate = Math.max(rate, Math.hypot(dxp, dyp));
    const ro = v3(s.itrf), vo = v3(s.itrf, 3), c = cross(om, ro), num = v3(s.itrfVelocityByDifferences);
    before = Math.max(before, norm(sub(vo, num)));
    after = Math.max(after, norm(sub({ x: vo.x - c.x, y: vo.y - c.y, z: vo.z - c.z }, num)));
  }
  console.log();
  console.log(`3c. Orekit's ITRF velocity against its own differenced positions: worst ${e(before)} m/s; after subtracting (-dyp/dt, -dxp/dt, 0) x r (the pole's own motion, up to ${e(rate)} rad/s, from the hourly ties): ${e(after)} m/s`);
}
console.log();
console.log('4. By orbit, the correct views and the wrong sidereal angle in TEME (angle, mas: least .. worst), and the missing omega x r in ITRF (dv, m/s: least .. worst)');
{
  const g = compare(['gmst2000']), n = compare(['no-omega']), nb = compare(['no-bias']);
  for (const name of ORBITS) console.log(`   ${name.padEnd(16)} TEME correct ${base[name].teme.minAng.toFixed(3)} .. ${base[name].teme.ang.toFixed(3)}; GMST 2000 ${g[name].teme.minAng.toFixed(3)} .. ${g[name].teme.ang.toFixed(3)} | ITRF dv correct ${e(base[name].itrf.dv)}; no omega x r ${e(n[name].itrf.minDv)} .. ${e(n[name].itrf.dv)} | EME2000 correct ${base[name].eme2000.ang.toFixed(5)}; no bias ${nb[name].eme2000.minAng.toFixed(3)} .. ${nb[name].eme2000.ang.toFixed(3)} mas`);
}

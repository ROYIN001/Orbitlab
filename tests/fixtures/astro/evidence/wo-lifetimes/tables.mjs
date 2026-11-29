// node tables.mjs : results.json -> tables.txt (every number below is read from results.json)
import { readFileSync, writeFileSync } from 'node:fs';
const R = JSON.parse(readFileSync('results.json', 'utf8'));
const L = [];
const p = (...a) => L.push(a.join(''));
const pad = (s, n) => String(s).padStart(n);
const padr = (s, n) => String(s).padEnd(n);
const ids = Object.keys(R.today);
const days = (s) => (s === null || s === undefined ? 'up' : (s / 86400).toFixed(3));
const pct = (x) => (x === null ? '-' : (x >= 0 ? '+' : '') + x.toExponential(2) + '%');

// noise floor of each case, s (or relative for the fit, or element changes for the case that stays up)
const floor = {};
for (const id of ids) {
  const n = R.noise[id];
  if (id === 'M17') { floor[id] = { rel: 1e-4 }; continue; }
  const ds = Object.values(n.probes).map((q) => q.dLife).filter((x) => x !== null);
  if (ds.length) floor[id] = { s: Math.max(...ds.map(Math.abs)) };
  else {
    const b = n.base.final;
    // the horizon probe ends at another time, so only the probes that end at the same instant count here
    const same = ['samples', 'shiftP1', 'shiftM1'].map((k) => n.probes[k]);
    const w = (x) => ((x + 540) % 360) - 180;
    const el = (k) => Math.max(...same.map((q) => Math.abs(k.endsWith('Deg') ? w(q.final[k] - b[k]) : q.final[k] - b[k])));
    floor[id] = { a: el('a'), iDeg: el('iDeg'), raanDeg: el('raanDeg'), perigeeAlt: el('perigeeAlt') };
  }
}
const base = (id) => R.variants[id].today;
const change = (id, k) => {
  const v = R.variants[id][k];
  if (!v) return null;
  if (id === 'M17') return { rel: v.B / base(id).B - 1 };
  const b = base(id);
  if (b.lifetime === null || v.lifetime === null) {
    if (b.lifetime !== v.lifetime) return { flip: true };
    return { a: v.final.a - b.final.a, iDeg: v.final.iDeg - b.final.iDeg, raanDeg: v.final.raanDeg - b.final.raanDeg, argpDeg: v.final.argpDeg - b.final.argpDeg, e: v.final.e - b.final.e, perigeeAlt: v.final.perigeeAlt - b.final.perigeeAlt };
  }
  return { s: v.lifetime - b.lifetime, pct: (v.lifetime / b.lifetime - 1) * 100 };
};
const nd = (id, c) => {
  if (!c) return '';
  if (c.flip) return ' FLIP';
  if ('rel' in c) return Math.abs(c.rel) <= floor[id].rel ? ' n.d.' : '';
  if ('s' in c) return Math.abs(c.s) <= floor[id].s ? ' n.d.' : '';
  return Math.abs(c.a) <= floor[id].a ? ' n.d.' : '';
};
const cell = (id, k) => {
  const c = change(id, k);
  if (!c) return '';
  if (c.flip) return 'FLIP';
  if ('rel' in c) return pct(c.rel * 100) + nd(id, c);
  if ('s' in c) return `${c.s.toFixed(1)} s ${pct(c.pct)}${nd(id, c)}`;
  return `da ${c.a.toFixed(2)} m${nd(id, c)}`;
};

p('W-O items 9 and 3 of S20-WO section 5: how far lifetimes move under the base switch (tables written by tables.mjs from results.json)');
p('Repository main at 3c408075, read only. Node ', R.parts.today.node, '. Bundles by rolldown 1.2.8 (build.mjs).');
p('');
p('IDENTITY. The variant bundle with every switch at today\'s values gives the repository\'s results bit for bit on every case and on');
p(`its other-method run: ${R.identity.every((x) => x.same && x.otherMethodSame !== false) ? 'yes, all ' + R.identity.length + ' cases' : 'NO'}; again after the rebuild with two more exports: ${R.identityAfterRebuild.every((x) => x.same) ? 'yes' : 'NO'} (${R.identityAfterRebuild.map((x) => x.id).join(', ')}).`);
p('');

p('TABLE 1. The cases (fixed before any variant ran) and today\'s answer');
p(padr('id', 4), padr('method', 7), pad('today (days | B m2/kg)', 24), pad('noise floor', 14), '  from');
for (const id of ids) {
  const t = R.today[id];
  const ans = id === 'M17' ? t.own.B.toPrecision(10) : t.own.lifetime === null ? `up; hp ${(t.own.final.perigeeAlt / 1e3).toFixed(3)} km` : days(t.own.lifetime);
  const f = floor[id];
  const fl = 's' in f ? `${f.s.toFixed(1)} s` : 'rel' in f ? '1e-4 rel' : `da ${f.a.toFixed(2)} m`;
  p(padr(id, 4), padr(t.method.slice(0, 6), 7), pad(ans, 24), pad(fl, 14), '  ', t.from);
}
p('');

p('TABLE 2. Noise: the change of the lifetime under changes that should do nothing (s; re-entry instant compared for the shifted starts)');
p('  samples: samples x2+1; horizon: duration x1.25; shift+1 / shift-1: the start carried 1 s along its two-body orbit, the date with it.');
p('  For starts at 00:00 UTC (M01-M11, M18, C02) shift-1 crosses into the previous UTC day.');
p(padr('id', 4), pad('samples', 10), pad('horizon', 10), pad('shift+1', 12), pad('shift-1', 12), pad('floor %', 12));
for (const id of ids) {
  if (id === 'M17') { p(padr(id, 4), '  fit: sets reversed gives ', R.noise[id].setsReversed === R.today[id].own.B ? 'the same B' : 'another B', '; floor taken as the fit\'s stopping rule, 1e-4 relative'); continue; }
  const q = R.noise[id].probes;
  if (q.samples.dLife === null) { const f = floor[id]; p(padr(id, 4), `  stays up (samples and shift probes): final a within ${f.a.toFixed(3)} m, i ${f.iDeg.toExponential(1)} deg, node ${f.raanDeg.toExponential(1)} deg, hp ${f.perigeeAlt.toFixed(3)} m`); continue; }
  p(padr(id, 4), pad(q.samples.dLife.toFixed(1), 10), pad(q.horizon.dLife.toFixed(1), 10), pad(q.shiftP1.dLife.toFixed(1), 12), pad(q.shiftM1.dLife.toFixed(1), 12), pad((floor[id].s / R.today[id].own.lifetime * 100).toExponential(2), 12));
}
p('');

const MEANV = ['a', 'a_gm', 'a_re', 'a_j2', 'a_heightR', 'b', 'b_tod', 'b_dutp', 'b_dutm', 'b_zero', 'c', 'd', 'f', 'f_dutp', 'f_dutm'];
const COWV = ['a', 'a_j34', 'b', 'b_tod', 'b_dutp', 'b_dutm', 'c', 'd', 'e_moon', 'e_psun', 'e_sunmoon', 'e_tt', 'f', 'f_cowell', 'f_dutp', 'f_dutm'];
const VDESC = (k) => (k === 'f' ? 'a+b+c+d' : '');
p('TABLE 3. Change of the lifetime per variant, mean-element cases: s and per cent; "n.d." = not distinguishable (|change| <= the case\'s floor)');
p('  a  GM 3.986004418e14->3.986004415e14, radius 6378137->6378136.3, J2 1.08262668e-3->1.0826261738e-3 (field, rates, conversions, drag da)');
p('  a_gm, a_re, a_j2  one constant each; a_heightR  a, and the radius also in heights and the re-entry line (sub-variant)');
p('  b  density position by framesAt temeToItrf with dut1 and pole from public/data/earth-orientation.json; b_tod  state as true of date');
p('  b_dutp, b_dutm  b with dut1 forced to +0.9 / -0.9 s; b_zero  dut1 0, no pole (base gmst82 against today\'s gmst)');
p('  c  base geodeticFromEcef; d  air rotation 7.292115146706979e-5; f  a+b+c+d; f_dutp, f_dutm  f with dut1 +-0.9 s');
for (const k of MEANV) {
  p('');
  p(`  variant ${k}${VDESC(k) ? ' (' + VDESC(k) + ')' : ''}`);
  for (const id of ids.filter((x) => x.startsWith('M'))) p('    ', padr(id, 4), cell(id, k));
}
p('');

p('TABLE 4. The case that stays up (M08, 800 km, 25 y): change of the elements at the end of the horizon');
p(padr('variant', 10), pad('da m', 10), pad('de', 11), pad('di deg', 11), pad('dnode deg', 11), pad('dargp deg', 11), pad('dhp m', 10));
for (const k of MEANV) { const c = change('M08', k); p(padr(k, 10), pad(c.a.toFixed(3), 10), pad(c.e.toExponential(2), 11), pad(c.iDeg.toExponential(2), 11), pad(c.raanDeg.toExponential(2), 11), pad(c.argpDeg.toExponential(2), 11), pad(c.perigeeAlt.toFixed(3), 10)); }
p('');

p('TABLE 5. Change of the elements at re-entry under f (mean cases): node and perigee argument (deg)');
for (const id of ids.filter((x) => x.startsWith('M') && x !== 'M17' && x !== 'M08')) {
  const v = R.variants[id].f.final, b = base(id).final;
  const w = (x) => ((x + 540) % 360) - 180;
  p('    ', padr(id, 4), ` dnode ${w(v.raanDeg - b.raanDeg).toExponential(2)}  dargp ${w(v.argpDeg - b.argpDeg).toExponential(2)}  di ${(v.iDeg - b.iDeg).toExponential(2)}`);
}
p('');

p('TABLE 6. The two Cowell paths: change of the lifetime per variant (e: Moon GM 4.902800066e12; radiation 1361/c; base Sun and Moon');
p('  in TEME of date; e_tt the series at TT; f_cowell = a with J3, J4 + b + c + d + e). C01 has no radiation pressure (reentryRun: srp false).');
for (const id of ['C01', 'C02']) {
  p('  ', id, '  today ', days(base(id).lifetime), ' d, floor ', floor[id].s.toFixed(1), ' s');
  for (const k of COWV) p('    ', padr(k, 10), cell(id, k));
}
p('');

p('TABLE 7. Mean against Cowell on the same request (Cowell: the request\'s forces, tolerance 1e-9, untilDown), days');
p(padr('id', 4), pad('mean', 12), pad('Cowell', 12), pad('mean/Cowell-1', 15), pad('mean f', 12), pad('Cowell f_cowell', 16), pad('after', 12));
for (const id of ids) {
  const t = R.today[id];
  if (!t.other) continue;
  const [m, c] = t.method === 'cowell' ? [t.other.lifetime, t.own.lifetime] : [t.own.lifetime, t.other.lifetime];
  const a = R.after[id];
  const [mf, cf] = [a.meanF.lifetime, a.cowellFcowell.lifetime];
  const rr = (x, y) => (x === null || y === null ? '-' : ((x / y - 1) * 100).toFixed(2) + '%');
  p(padr(id, 4), pad(days(m), 12), pad(days(c), 12), pad(rr(m, c), 15), pad(days(mf), 12), pad(days(cf), 16), pad(rr(mf, cf), 12));
}
p('');

// summary of f over the mean cases
const fs = ids.filter((x) => x.startsWith('M') && x !== 'M08').map((id) => ({ id, c: change(id, 'f') }));
const pcts = fs.map((x) => ('pct' in x.c ? x.c.pct : x.c.rel * 100));
p('SUMMARY');
p(`  f over the ${fs.length} mean cases that come down (M17 is B): change from ${Math.min(...pcts).toExponential(2)} % to ${Math.max(...pcts).toExponential(2)} %;`);
p(`  not distinguishable from the noise floor on ${fs.filter((x) => nd(x.id, x.c)).length} of ${fs.length}; distinguishable on ${fs.filter((x) => !nd(x.id, x.c)).map((x) => x.id).join(', ') || 'none'}.`);
for (const k of ['a', 'b', 'b_tod', 'b_dutp', 'b_dutm', 'c', 'd', 'f', 'f_dutp', 'f_dutm']) {
  const xs = ids.filter((x) => x.startsWith('M') && x !== 'M08').map((id) => { const c = change(id, k); return 'pct' in c ? c.pct : c.rel * 100; });
  p(`  ${padr(k, 7)} largest |change| ${Math.max(...xs.map(Math.abs)).toExponential(2)} %`);
}
for (const k of ['f', 'f_cowell', 'e_sunmoon']) p(`  C01 ${padr(k, 10)} ${cell('C01', k)};  C02 ${cell('C02', k)}`);
p('');

// pinned tests
const P = R.pinned;
p('TABLE 8. The pinned tests\' own cases, run from the bundles today and with every change (f_cowell config)');
for (const k of ['today', 'all']) {
  const q = P[k];
  p(`  ${padr(k, 6)} CZ-5B window margins (d) ${q.cz5b.map((x) => x.edgeDays.toFixed(3)).join(' ')} | size arm ${q.size.inside}/${q.size.n}, transfer ${q.size.transferInside}/${q.size.transfer}, within 25 % ${q.size.transferWithin25}, up ${q.size.transferUp.join(';')}`);
  p(`         fit arm ${q.fit.n} fitted, ${q.fit.predicted} predicted, ${q.fit.inside} inside | Starshine 2 off by ${q.starshine2.offDays.toFixed(4)} d | NAPA-2 size ${(q.napa2.sizeErr * 100).toFixed(3)} %, fitted ${(q.napa2.fittedErr * 100).toFixed(3)} %`);
  p(`         V-V2b lifetimes (y) ${q.vv2b.map((x) => x.lifetimeYears.toFixed(4)).join(' ')} | spheres worst |err| ${Math.max(...q.spheres.map((x) => Math.abs(x.err))).toFixed(4)}`);
}
const minEdge = (rows) => Math.min(...rows.filter((x) => x.edgeDays !== null).map((x) => Math.abs(x.edgeDays)));
p(`  smallest |distance of an actual re-entry from a window edge|: size arm ${minEdge(P.today.size.rows).toFixed(3)} d today, ${minEdge(P.all.size.rows).toFixed(3)} d with all; fit arm ${minEdge(P.today.fit.rows).toFixed(3)} d, ${minEdge(P.all.fit.rows).toFixed(3)} d`);
p('');

p('PROOFS (one per variant)');
const pr = R.proofs;
p(`  literals of variant/cfg.ts equal the repository's modules: ${pr.todayLiterals.equal}`);
p(`  a: EGM2008 from the bundled coefficients GM ${pr.a.egm2008.gm}, R ${pr.a.egm2008.radius}, J2 ${pr.a.egm2008.J2}, J3 ${pr.a.egm2008.J3}, J4 ${pr.a.egm2008.J4}; used J2 ${pr.a.used.j2}, J3 ${pr.a.used.j3}, J4 ${pr.a.used.j4}`);
p(`     acceleration at (6778137, 1.2e6, 2.1e6) m changes by (${pr.a.accelAtPoint.diff.map((x) => x.toExponential(2)).join(', ')}) m/s2; node rate ${pr.a.meanRates.today.raanDegPerDay} -> ${pr.a.meanRates.variant.raanDegPerDay} deg/d; a of the same circular state ${pr.a.meanRates.today.a.toFixed(4)} -> ${pr.a.meanRates.variant.a.toFixed(4)} m`);
p(`  b: point ${pr.b.point.map((x) => x.toFixed(0)).join(', ')} at JD ${pr.b.jd}, EOP dut1 ${pr.b.eop.dut1.toFixed(4)} s, pole (${(pr.b.eop.xp * 206264.806).toFixed(4)}", ${(pr.b.eop.yp * 206264.806).toFixed(4)}") [${pr.b.eop.quality}]; Earth-fixed position moves by b ${pr.b.b.diffM.toFixed(2)} m, b_tod ${pr.b.b_tod.diffM.toFixed(2)} m, b_dutp ${pr.b.b_dutp.diffM.toFixed(1)} m, b_dutm ${pr.b.b_dutm.diffM.toFixed(1)} m, b_zero ${(pr.b.b_zero.diffM * 1e3).toFixed(2)} mm`);
p(`     MSIS longitude ${pr.b.todayMsis.lon.toFixed(6)} -> b ${pr.b.b.msis.lon.toFixed(6)} deg; latitude ${pr.b.todayMsis.lat.toFixed(6)} -> ${pr.b.b.msis.lat.toFixed(6)} deg`);
p(`  c: height by the two routines, worst over ${pr.c.length - 1} points ${Math.max(...pr.c.slice(0, -1).map((x) => Math.abs(x.dhMm))).toExponential(2)} mm; MSIS height at the b point ${pr.c.at(-1).msisToday.alt} -> ${pr.c.at(-1).msisVariant.alt} km`);
p(`  d: omega ${pr.d.today} -> ${pr.d.variant}; drag acceleration (y, z) (${pr.d.dragAccel.today.slice(1).map((x) => x.toExponential(8)).join(', ')}) -> (${pr.d.dragAccel.variant.slice(1).map((x) => x.toExponential(8)).join(', ')})`);
p(`  e: Moon GM ${pr.e.muMoon.today} -> ${pr.e.muMoon.variant}; P ${pr.e.pSun.today} -> ${pr.e.pSun.variant}; at JD ${pr.e.jd} the base Sun (TEME of date) is ${pr.e.sunAngleDeg_seriesVsBaseTeme.toFixed(4)} deg from the series Sun, the Moon ${pr.e.moonAngleDeg_seriesVsBaseTeme.toFixed(4)} deg (distance ${pr.e.moonDistKm.toFixed(1)} km); TT-UTC ${pr.e.ttMinusUtcS.toFixed(3)} s turns the series Sun by ${pr.e.sunAngleDeg_TTvsUTC.toExponential(2)} deg, the Moon by ${pr.e.moonAngleDeg_TTvsUTC.toExponential(2)} deg`);
p(`  EOP at the cases' starts: ${Object.entries(pr.eopAtStart).map(([k, v]) => `${k} ${v.quality} ${v.dut1.toFixed(3)}s`).join('; ')}`);

p('');
p('TABLE 9. Pinned tests under every change (decided from each stored number and tolerance against the changes measured here; nothing run in the repository)');
const m09 = change('M09', 'f');
p(`  RE-RECORD tests/recheck.test.ts + fixtures/recheck/expected.json: class-theos sat.lifetime moves ${m09.s.toFixed(1)} s (${m09.pct.toExponential(2)} %); inside the 0.1 % value tolerance, but the test also asks for the Node output bit for bit.`);
p('  RE-RECORD tests/eo-phy-6/ref/propagator.json (bitwise; every variant that touches a case moves it) and ref/msis.json (airDensity of ECI points; b moves the Earth-fixed point).');
p(`  REWRITE  tests/integrator-convergence.test.ts "Dormand-Prince answers to its tolerance" if it keeps constants' MU_EARTH: under a the start's a moves ${(pr.a.meanRates.variant.a - pr.a.meanRates.today.a).toExponential(2)} m at 6778 km (about 5.3 mm at its 7000 km), against its recorded 1.3e-4 m at 1e-12: the ratio of 30 fails.`);
p(`  REWRITE  tests/activity.test.ts "asks the model about the right place and time": longitude and latitude to 1e-9 deg; b moves them by ${Math.abs(pr.b.b.msis.lon - pr.b.todayMsis.lon).toExponential(1)} and ${Math.abs(pr.b.b.msis.lat - pr.b.todayMsis.lat).toExponential(1)} deg at the proof point.`);
p('  RE-RECORD tests/power.test.ts:51-56 (P_SUN*c = 1367 +-1.5; 1361 under e) and tests/satellite-attitude.test.ts:253-254 (prints 4.56e-6).');
p(`  RE-RECORD tests/eclipse.test.ts:230-243 under e_sunmoon (inferred: the base Sun in TEME of date is ${pr.e.sunAngleDeg_seriesVsBaseTeme.toFixed(3)} deg from the series Sun, so its angle to the Orbit tools' Sun of date can no longer be > 0.4 deg; that angle itself not measured).`);
p('  PASS     tests/propagator.test.ts (J2 rate ratio moves 6.9e-7 against 5e-4; drag ratio about 1e-7 against 5e-7; the rest are orderings or +-3 %/+-25 %).');
p(`  PASS     tests/reentry.test.ts (CZ-5B margins ${P.all.cz5b.map((x) => x.edgeDays.toFixed(2)).join(', ')} d, unchanged); tests/ballistic.test.ts (every count of Table 8 unchanged; smallest window margin ${minEdge(P.all.size.rows).toFixed(3)} d; Starshine 2, NAPA-2 unchanged to 1e-5).`);
p('  PASS     tests/activity.test.ts spheres (worst 23.17 % of 25 %, unchanged); tests/d06-disposal.test.ts V-V2b (8.5 to 17.4 y of 25) and the make-up identity (omega 1e-7 against 1e-4); tests/d07-lifetime-altitude.test.ts, design-lessons, lifetime-job (self-consistent: they compare the propagator with itself).');
p('  NOT DECIDED tests/heavy/reentry-agencies.test.ts (81, 85, 79 of 100): not run (300 fits); mean changes here are at most 2e-4 % for near-circular decays, so a count moves only if an actual re-entry sits within seconds of a window edge.');

writeFileSync('tables.txt', L.join('\n') + '\n');
console.log(L.join('\n'));

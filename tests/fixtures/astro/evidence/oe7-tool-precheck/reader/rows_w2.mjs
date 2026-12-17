import { readFileSync } from 'node:fs';
import { carryUncertainty, intervalOf } from './job.mjs';
import { parseTle, historyOf, EGM2008_20, satrecFrom, sgp4, minutesSinceEpoch, jd2, temeToGcrfState, eopAt } from './engines.mjs';
const H = JSON.parse(readFileSync('/home/claude/wt-oe7-reader/tests/fixtures/astro/tools/history/orekit-history.json'));
const setsOf = (name) => H.histories.find((h) => h.name === name).lines.map(([a, b]) => parseTle(a, b).elements);
const ver = readFileSync('/home/claude/wt-oe7-reader/tests/fixtures/sgp4/SGP4-VER.TLE', 'utf8').split(/\r?\n/);
const mi = ver.findIndex((l) => l.includes('MOLNIYA 2-14'));
const mol = parseTle(ver[mi + 1], ver[mi + 2]); console.log('molniya parse problems', JSON.stringify(mol.problems), 'line', ver[mi].slice(0, 60));
const objects = [...['station', 'sun-synchronous', 'navigation'].map((n) => [n, setsOf(n).at(-1)]), ['molniya 2-14', mol.elements]];
const gm = EGM2008_20.gm;
// W1 as a run (not as a comparison: the comparison is the test author's to write)
for (const [name, el] of objects) for (const full of [false, true]) {
  const jd = el.jdEpoch + el.jdEpochFrac + 0.3; const t0 = Date.now(); let n = 0;
  try {
    const p = { kind: 'uncertainty', el, jd, table: null, hours: 6, degree: full ? 20 : 0, sun: full, moon: full, drag: full, radiation: full, ratio: 0.02, first: { sigmas: [107, 308, 169], growth: 1500 } };
    const out = carryUncertainty(p, () => n++);
    // period variants
    const sat = satrecFrom(el), r = [0,0,0], v = [0,0,0]; sgp4(sat, minutesSinceEpoch(sat, jd), r, v);
    const teme = { r: { x: r[0]*1000, y: r[1]*1000, z: r[2]*1000 }, v: { x: v[0]*1000, y: v[1]*1000, z: v[2]*1000 } };
    const gcrf = temeToGcrfState(teme, jd2(jd), (utc) => eopAt(null, utc));
    const variants = {};
    for (const [sn, s] of [['teme', teme], ['gcrf', gcrf]]) for (const hyp of [true, false]) for (const cube of ['**', 'aaa', 'a/n']) {
      const R = hyp ? Math.hypot(s.r.x, s.r.y, s.r.z) : Math.sqrt(s.r.x**2 + s.r.y**2 + s.r.z**2), V2 = hyp ? Math.hypot(s.v.x, s.v.y, s.v.z)**2 : s.v.x**2 + s.v.y**2 + s.v.z**2;
      const a = 1 / (2 / R - V2 / gm); const per = cube === '**' ? 2 * Math.PI * Math.sqrt(a**3 / gm) : cube === 'aaa' ? 2 * Math.PI * Math.sqrt(a*a*a / gm) : 2 * Math.PI / Math.sqrt(gm / a**3);
      variants[`${sn},${hyp ? 'hypot' : 'sqrt'},${cube}`] = per; }
    const distinct = new Set(Object.values(variants)).size;
    const last = out.rows.at(-1);
    console.log(`W1 ${name} ${full ? 'deg 20 all forces' : 'deg 0'}: rows ${out.rows.length}, interval ${out.interval}, quality ${out.quality}, period ${out.period}, history ${out.history}; first utc ${out.rows[0].utc}, last ${last.utc}; row0 linear ${out.rows[0].linear.map((x) => x.toFixed(6))}; last linear ${last.linear.map((x) => x.toFixed(2))} curved ${last.curved.map((x) => x.toFixed(2))} inward ${last.inward.toExponential(2)} size ${last.size.toExponential(2)}; progress calls ${n}; distinct period values over 12 codings: ${distinct} (spread ${(Math.max(...Object.values(variants)) - Math.min(...Object.values(variants))).toExponential(2)} s); ${Date.now() - t0} ms`);
  } catch (e) { console.log(`W1 ${name} full=${full}: THREW ${e.message}`); }
}
// W2, W3: history
const station = setsOf('station');
for (const windowDays of [null, 7, 14, 30]) {
  let n = 0; const out = carryUncertainty({ kind: 'uncertainty', el: station.at(-1), jd: NaN, table: null, hours: 6, degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first: { sets: station, windowDays } }, () => n++);
  const h = historyOf(station, windowDays === null ? {} : { windowDays });
  console.log(`W2 window ${windowDays}: used ${out.history.used} (historyOf ${h.used.length}), left ${JSON.stringify(out.history.left)}, days ${out.history.days}, sigmas ${out.history.sigmas.map((x) => x.toFixed(1))}, mean ${out.history.mean.map((x) => x.toFixed(1))}, size ${out.history.size.toExponential(2)}, rows ${out.rows.length}, quality ${out.quality}, period ${out.period}, row0 linear ${out.rows[0]?.linear.map((x) => x.toFixed(1))}, last linear ${out.rows.at(-1)?.linear.map((x) => x.toFixed(1))}, max size ${Math.max(...out.rows.map((r) => r.size)).toExponential(2)}, progress ${n}`);
}
for (const k of [0, 1, 2, 3]) {
  let n = 0; const sets = [...station.slice(station.length - 1 - k, station.length - 1), station.at(-1)];
  const out = carryUncertainty({ kind: 'uncertainty', el: station.at(-1), jd: NaN, table: null, hours: 6, degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first: { sets, windowDays: null } }, () => n++);
  console.log(`W3 newest + ${k} earlier: rows ${out.rows.length}, interval ${out.interval}, quality ${out.quality}, period ${out.period}, history ${JSON.stringify(out.history)}, progress calls ${n}`);
}
{ const out = carryUncertainty({ kind: 'uncertainty', el: station.at(-1), jd: NaN, table: null, hours: 6, degree: 2, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first: { sets: [], windowDays: null } }, () => {}); console.log('no sets:', JSON.stringify(out)); }
// W4
const good = () => ({ kind: 'uncertainty', el: station.at(-1), jd: station.at(-1).jdEpoch + station.at(-1).jdEpochFrac, table: null, hours: 6, degree: 0, sun: false, moon: false, drag: false, radiation: false, ratio: 0.01, first: { sigmas: [107, 308, 169], growth: 1500 } });
const g0 = JSON.stringify(carryUncertainty(good(), () => {}));
const bad = [['hours 12', (p) => { p.hours = 12; }], ['degree 3', (p) => { p.degree = 3; }], ['ratio 0.03', (p) => { p.ratio = 0.03; }], ['len 2', (p) => { p.first.sigmas = [107, 308]; }], ['jd NaN', (p) => { p.jd = NaN; }], ['ecco 1.2', (p) => { p.el = { ...p.el, ecco: 1.2 }; }],
  ['jd +Inf', (p) => { p.jd = Infinity; }], ['el NaN inclination (not in W4)', (p) => { p.el = { ...p.el, inclo: NaN }; }], ['jd = epoch + 1e6 d (not in W4)', (p) => { p.jd += 1e6; }], ['len 4 (not in W4)', (p) => { p.first.sigmas = [107, 308, 169, 1]; }]];
for (const x of [0, -1, NaN, Infinity]) { for (let i = 0; i < 3; i++) bad.push([`sigma[${i}]=${x}`, (p) => { p.first.sigmas[i] = x; }]); bad.push([`growth=${x}`, (p) => { p.first.growth = x; }]); }
for (const w of [0, 8, NaN, Infinity]) bad.push([`windowDays ${w}`, (p) => { p.first = { sets: station, windowDays: w }; }]);
const msgs = {};
for (const [name, f] of bad) { const p = good(); f(p); let msg = 'NO THROW'; try { carryUncertainty(p, () => {}); } catch (e) { msg = e.message; } (msgs[msg] ??= []).push(name); if (JSON.stringify(carryUncertainty(good(), () => {})) !== g0) console.log('good changed after', name); }
console.log('W4 by message:', msgs);

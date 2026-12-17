// H10 and H11 as worded, on the throwaway historyOf, and a walk of non-finite numbers through every field of a set.
import { readFileSync } from 'node:fs';
import { parseTle, satrecFrom, sgp4 } from './app.mjs';
import { historyOf } from './history.mjs';

const text = readFileSync('/home/claude/wt-e5/tests/fixtures/astro/evidence/3b-reference/raw/tle-make.txt', 'utf8').split(/\r?\n/);
const read = (name) => {
  const at = text.findIndex((l) => l.startsWith(`${name}:`));
  const sets = [];
  for (let i = at + 3; i < text.length && text[i].startsWith('1 '); i += 2) sets.push(parseTle(text[i], text[i + 1]).elements);
  return sets;
};
const station = read('station'), navigation = read('navigation');
const base = historyOf(station);
const nums = (s) => [...s.differences.flat(), ...s.mean, ...s.covariance, ...s.sigmas, ...s.aboutZero, ...s.zeroSigmas, s.size, s.count];
const same = (a, b) => { const x = nums(a), y = nums(b); return x.length === y.length && x.every((v, i) => Object.is(v, y[i])); };
const brief = (h) => `newest ${h.newest} state ${h.state ? 'yes' : 'null'} used [${h.used}] left ${JSON.stringify(h.left)} count ${h.scatter.count}`;
console.log('base:', brief(base), 'sigmas', base.scatter.sigmas.map((x) => x.toPrecision(5)).join(' '));
console.log('elnums', station.map((s) => s.elnum).join(','), 'satnum', station[0].satnum);

// (a) seeded shuffle
{
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const order = station.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const h = historyOf(order.map((i) => station[i]));
  console.log('(a) order', order.join(','), '| used maps to', h.used.map((i) => order[i]).join(','), '| scatter same bits:', same(h.scatter, base.scatter), '| newest maps to', order[h.newest]);
}
// (b) a copy of an earlier set with another satnum, at three places
for (const [where, build] of [['first', (c) => [c, ...station]], ['after the original', (c) => [...station.slice(0, 4), c, ...station.slice(4)]], ['last', (c) => [...station, c]]]) {
  const c = { ...station[3], satnum: 99999 };
  const h = historyOf(build(c));
  console.log(`(b) copy placed ${where}:`, brief(h), '| scatter same:', same(h.scatter, base.scatter));
}
// (b') the same with the copy of the NEWEST and another satnum, placed last: which object is the history's?
{
  const h = historyOf([...station, { ...station[14], satnum: 99999 }]);
  console.log("(b') a copy of the newest with another satnum placed last:", brief(h));
}
// (c) a copy of the fifth set, elnum one more, mo moved by 1e-3 rad, placed first
{
  const c = { ...station[4], elnum: station[4].elnum + 1, mo: station[4].mo + 1e-3 };
  const h = historyOf([c, ...station]);
  console.log('(c)', brief(h), '| along-track sigma', h.scatter.sigmas[1], 'against', base.scatter.sigmas[1]);
  const c2 = { ...station[4], mo: station[4].mo + 1e-3 };
  console.log("(c') the same without the larger elnum:", brief(historyOf([c2, ...station])));
}
// (d) a copy of the newest placed first
{
  const h = historyOf([{ ...station[14] }, ...station]);
  console.log('(d)', brief(h), '| scatter same:', same(h.scatter, base.scatter));
}
// (e), (f), (g)
for (const [label, change] of [['(e) ecco 1.2, a day earlier', { ecco: 1.2 }], ['(f) inclo NaN, a day earlier', { inclo: NaN }]]) {
  const c = { ...station[6], jdEpoch: station[6].jdEpoch - 1, ...change };
  const trace = [];
  const h = historyOf([...station, c], {}, 'parts', trace);
  const t = trace[trace.length - 1];
  console.log(label, brief(h), '| scatter same:', same(h.scatter, base.scatter), '| sgp4 gave error', t.error, 'r', t.r.join(','), 'v', t.v.join(','));
}
{
  const c = { ...station[6], jdEpochFrac: NaN };
  const h = historyOf([c, ...station]);
  console.log('(g)', brief(h), '| scatter same:', same(h.scatter, base.scatter));
  console.log("(g') a NaN epoch AND another satnum:", JSON.stringify(historyOf([{ ...c, satnum: 5 }, ...station]).left));
}

// H11
console.log('H11 []:', brief(historyOf([])));
console.log('H11 one set:', brief(historyOf([station[3]])));
for (const w of [NaN, 0, -1, Infinity, -0, -Infinity]) console.log(`H11 windowDays ${Object.is(w, -0) ? '-0' : w}:`, brief(historyOf(station, { windowDays: w })), w === Infinity ? `same as H8: ${same(historyOf(station, { windowDays: w }).scatter, base.scatter)}` : '');
{
  const sets = [...station.slice(0, 14), { ...station[14], ecco: 1.2 }];
  const trace = [];
  const h = historyOf(sets, {}, 'parts', trace);
  console.log('H11 newest with ecco 1.2:', brief(h), '| sgp4 error', trace[0].error, 'r', trace[0].r.join(','));
  const rec = satrecFrom(sets[14]);
  console.log('   satrecFrom(...).error after init:', rec.error, '| sgp4 at 0:', sgp4(rec, 0, [0, 0, 0], [0, 0, 0]));
}
console.log('all epochs NaN:', brief(historyOf(station.map((s) => ({ ...s, jdEpoch: NaN })))));
console.log('one set with a NaN epoch:', brief(historyOf([{ ...station[0], jdEpoch: NaN }])));

// the walk: NaN, +inf, -inf in every numeric field of an earlier set and of the newest
const fields = Object.keys(station[0]).filter((k) => typeof station[0][k] === 'number');
for (const [who, index, sets0] of [['earlier (station)', 6, station], ['newest (station)', 14, station], ['earlier (navigation)', 6, navigation]]) {
  console.log(`\nwalk, ${who}: field: what NaN / +inf / -inf give (why left, or USED, or the refusal)`);
  for (const f of fields) {
    const outs = [];
    for (const bad of [NaN, Infinity, -Infinity]) {
      const sets = sets0.map((s, i) => (i === index ? { ...s, [f]: bad } : s));
      let h, note = '';
      const t0 = Date.now();
      try { h = historyOf(sets); } catch (e) { outs.push('THROWS ' + e.message); continue; }
      if (Date.now() - t0 > 200) note = ` (${Date.now() - t0} ms)`;
      const l = h.left.find((x) => x.index === index);
      if (index === 14 && h.newest !== 14) outs.push(`newest becomes ${h.newest}, the set left as ${l ? l.why : '?'}; used ${h.used.length}${note}`);
      else if (index === 14) outs.push((h.state ? `newest, state ok, used ${h.used.length}, left ${h.left.length} ${h.left[0]?.why ?? ''}` : 'refusal with newest ' + h.newest) + note);
      else outs.push((l ? l.why : h.used.includes(index) ? 'USED' : '?') + note);
    }
    console.log('  ' + f.padEnd(12), outs.join(' | '));
  }
}

// other values of an element that SGP4 may or may not refuse
console.log('\nother altered elements on an earlier station set (index 6): sgp4 error and whether the state is finite');
for (const [f, v] of [['ecco', 1.2], ['ecco', 1.0], ['ecco', 0.999999], ['ecco', -0.5], ['noKozai', 0], ['noKozai', -0.06], ['noKozai', 1e-9], ['noKozai', 50], ['bstar', 1e3], ['inclo', 1e9], ['mo', 1e300]]) {
  const trace = [];
  let h;
  try { h = historyOf(station.map((s, i) => (i === 6 ? { ...s, [f]: v } : s)), {}, 'parts', trace); } catch (e) { console.log(' ', f, v, 'THROWS', e.message); continue; }
  const t = trace.find((x) => x.elnum === station[6].elnum);
  console.log(' ', f, v, '-> error', t.error, 'finite', [...t.r, ...t.v].every(Number.isFinite), '|r| km', (Math.hypot(...t.r) / 1e3).toPrecision(4), '->', h.left.find((x) => x.index === 6)?.why ?? 'USED', 'size', h.scatter.size.toPrecision(3));
}

// a finite epoch far in the past: how long the resonance integrator takes on the deep-space history
console.log('\nan earlier navigation set with its epoch moved back by N days (finite): time of the call');
for (const back of [1e3, 1e5, 1e6, 3e6]) {
  const sets = navigation.map((s, i) => (i === 6 ? { ...s, jdEpoch: s.jdEpoch - back } : s));
  const t0 = Date.now();
  const h = historyOf(sets);
  console.log(' ', back, 'days:', Date.now() - t0, 'ms ->', h.left.find((x) => x.index === 6)?.why ?? 'USED', 'size', h.scatter.size.toPrecision(3));
}
for (const back of [1e6, 1e9, 1e300]) {
  const sets = station.map((s, i) => (i === 6 ? { ...s, jdEpoch: s.jdEpoch - back } : s));
  const t0 = Date.now();
  const trace = [];
  const h = historyOf(sets, {}, 'parts', trace);
  const t = trace.find((x) => x.elnum === station[6].elnum);
  console.log('  station', back, 'days:', Date.now() - t0, 'ms ->', h.left.find((x) => x.index === 6)?.why ?? 'USED', 'error', t.error, 'count', h.scatter.count, 'sigma[1]', h.scatter.sigmas[1]);
}

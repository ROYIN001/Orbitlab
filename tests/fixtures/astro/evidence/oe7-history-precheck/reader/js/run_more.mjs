import { readFileSync } from 'node:fs';
import { parseTle, satrecFrom, sgp4 } from './app.mjs';
import { historyOf, scatterOf } from './history.mjs';
const text = readFileSync('/home/claude/wt-e5/tests/fixtures/astro/evidence/3b-reference/raw/tle-make.txt', 'utf8').split(/\r?\n/);
const read = (name) => { const at = text.findIndex((l) => l.startsWith(`${name}:`)); const sets = []; for (let i = at + 3; i < text.length && text[i].startsWith('1 '); i += 2) sets.push(parseTle(text[i], text[i + 1]).elements); return sets; };
const nav = read('navigation'), station = read('station');
// a resonant set: one revolution a day (irez 1), and a 12-hour eccentric one (irez 2)
for (const [label, change] of [['synchronous', { noKozai: 2 * Math.PI * 1.0027 / 1440, ecco: 0.001 }], ['12 h, e 0.7', { noKozai: 2 * Math.PI * 2.006 / 1440, ecco: 0.7, inclo: 1.1 }]]) {
  for (const back of [0, 1e3, 1e5, 1e6, 1e7]) {
    const sets = nav.map((s, i) => (i === 6 ? { ...s, ...change, jdEpoch: s.jdEpoch - back } : s));
    const rec = satrecFrom(sets[6]);
    const t0 = performance.now();
    const h = historyOf(sets);
    console.log(label, 'irez', rec.irez, 'method', rec.method, 'moved back', back, 'days:', (performance.now() - t0).toFixed(0), 'ms ->', h.left.find((x) => x.index === 6)?.why ?? 'USED');
  }
}
// H5's last case and the axes cases on the throwaway scatterOf
const h = historyOf(station);
const five = h.states.slice(0, 5), newest = h.state;
const scale = (s, k) => ({ r: { x: s.r.x * k, y: s.r.y * k, z: s.r.z * k }, v: { x: s.v.x * k, y: s.v.y * k, z: s.v.z * k } });
const allNaN = (s) => [...s.differences.flat(), ...s.mean, ...s.covariance, ...s.sigmas, ...s.aboutZero, ...s.zeroSigmas, s.size].every(Number.isNaN);
for (const k of [1e200, 1e150, 1e100, 1e-150, 1e-200]) { const s = scatterOf(five.map((x) => scale(x, k)), scale(newest, k)); console.log('every state times', k, ': NaN result', allNaN(s), 'count', s.count, 'sigma', s.sigmas[1]); }
const z = { x: 0, y: 0, z: 0 };
console.log('r = 0:', allNaN(scatterOf(five, { r: z, v: newest.v })), 'v = 0:', allNaN(scatterOf(five, { r: newest.r, v: z })), 'v = 2r:', allNaN(scatterOf(five, { r: newest.r, v: scale({ r: newest.r, v: z }, 2).r })));
// a bad newest with no carried state, and with one
console.log('none carried, newest r = 0: count', scatterOf([], { r: z, v: newest.v }).count, '| one carried, good:', JSON.stringify(scatterOf([five[0]], newest).sigmas), 'size', scatterOf([five[0]], newest).size);
// H3 (c): the third is the newest itself
console.log('(c) differences[2]:', scatterOf([five[0], five[1], { r: { ...newest.r }, v: { ...newest.v } }, five[3], five[4]], newest).differences[2].map((x) => Object.is(x, -0) ? '-0' : x).join(','));

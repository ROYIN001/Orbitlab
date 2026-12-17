import { readFileSync } from 'node:fs';
import { parseTle } from './app.mjs';
import { historyOf } from './history.mjs';
const text = readFileSync('/home/claude/wt-e5/tests/fixtures/astro/evidence/3b-reference/raw/tle-make.txt', 'utf8').split(/\r?\n/);
const read = (name) => { const at = text.findIndex((l) => l.startsWith(`${name}:`)); const sets = []; for (let i = at + 3; i < text.length && text[i].startsWith('1 '); i += 2) sets.push(parseTle(text[i], text[i + 1]).elements); return sets; };
for (const name of ['station', 'sun-synchronous', 'navigation']) {
  const sets = read(name), a = historyOf(sets);
  for (const sgp4 of [{ gravity: 'wgs84' }, { gravity: 'wgs72old' }, { opsmode: 'a' }]) {
    const b = historyOf(sets, { sgp4 });
    const d = Math.hypot(a.state.r.x - b.state.r.x, a.state.r.y - b.state.r.y, a.state.r.z - b.state.r.z);
    console.log(name, JSON.stringify(sgp4), 'newest state moves', d.toPrecision(3), 'm; sigma measure', Math.max(...a.scatter.sigmas.map((s, i) => Math.abs(b.scatter.sigmas[i] / s - 1))).toPrecision(2));
  }
}
// two epochs one step of a double apart: different epochs, equal ages
const st = read('station');
const a = { ...st[3] }, b = { ...st[3], jdEpochFrac: st[3].jdEpochFrac + 2 ** -54, elnum: 99, mo: st[3].mo + 1e-4 };
console.log('epoch fraction', a.jdEpochFrac, 'and one step on', b.jdEpochFrac, 'differ:', b.jdEpochFrac - a.jdEpochFrac);
for (const sets of [[...st.slice(0, 4), b, ...st.slice(4)], [...st.slice(0, 3), b, a, ...st.slice(4)]]) {
  const h = historyOf(sets);
  console.log('  used', h.used.join(','), 'ages equal:', h.ages[3] === h.ages[4], 'left', JSON.stringify(h.left), 'sigma[1]', h.scatter.sigmas[1]);
}

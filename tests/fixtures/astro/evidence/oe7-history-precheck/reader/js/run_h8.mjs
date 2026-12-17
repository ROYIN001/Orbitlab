// H8 and H9 on the three synthetic histories: the throwaway historyOf on the app's reader and SGP4, written as JSON.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseTle } from './app.mjs';
import { historyOf } from './history.mjs';

const text = readFileSync('/home/claude/wt-e5/tests/fixtures/astro/evidence/3b-reference/raw/tle-make.txt', 'utf8').split(/\r?\n/);
const histories = [];
let cur = null;
for (let i = 0; i < text.length; i++) {
  const l = text[i];
  const m = /^(\S+): the truth's set/.exec(l);
  if (m) { cur = { name: m[1], lines: [] }; histories.push(cur); continue; }
  if (cur && l.startsWith('1 ') && text[i + 1]?.startsWith('2 ')) { cur.lines.push([l, text[i + 1]]); i++; }
}
const out = [];
for (const h of histories) {
  const pairs = h.lines.slice(1); // the first is the truth's set
  const parsed = pairs.map(([a, b]) => parseTle(a, b));
  const problems = parsed.map((p) => p.problems.length).reduce((s, x) => s + x, 0);
  const sets = parsed.map((p) => p.elements);
  const entry = { name: h.name, lines: pairs, problems, epochs: sets.map((s) => [s.jdEpoch, s.jdEpochFrac]), elnums: sets.map((s) => s.elnum), runs: {} };
  for (const time of ['parts', 'double', 'mixed']) {
    for (const [label, options] of [['all', {}], ['week', { windowDays: 7 }]]) {
      const r = historyOf(sets, options, time);
      entry.runs[`${time}:${label}`] = r;
    }
  }
  // H9's second clause: windowDays equal to the age of a used set
  const all = entry.runs['parts:all'];
  entry.windowEqual = all.ages.map((age, k) => historyOf(sets, { windowDays: age }).used.includes(all.used[k]));
  out.push(entry);
  console.log(h.name, 'sets', sets.length, 'problems', problems, 'newest', all.newest, 'used', all.used.join(','), 'left', JSON.stringify(all.left));
  console.log('  week used', entry.runs['parts:week'].used.join(','), 'left', entry.runs['parts:week'].left.map((x) => x.index + x.why).join(','));
  console.log('  ages', all.ages.map((a) => a.toFixed(4)).join(' '));
  console.log('  window = own age keeps the set:', entry.windowEqual.every(Boolean));
}
writeFileSync('/home/claude/p3/e6-reader/h8-js.json', JSON.stringify(out, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)));

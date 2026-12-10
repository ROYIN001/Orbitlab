// Point 12: a JavaScript reader of OEM data lines by the proposed rules (number text with the decimal point moved, epoch
// by E-0's formula), timed on a large file. Not the module: only the per-line work, to size it. Usage: node big.mjs <file.oem>
import { readFileSync } from 'node:fs';
const NUM = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/;
const ISO = /^(\d{4})-(?:(\d{2})-(\d{2})|(\d{3}))T(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)Z?$/;
function numOf(text, k) {
  const m = NUM.exec(text);
  if (!m) throw new Error('bad-number ' + text);
  const f = m[3] ?? '';
  return Number(m[1] + m[2] + f + 'e' + (Number(m[4] ?? 0) - f.length + k));
}
function parseIso(text) {
  const m = ISO.exec(text);
  if (!m) throw new Error('bad-epoch ' + text);
  const y = Number(m[1]);
  const ms = m[4] ? Date.UTC(y, 0, Number(m[4])) : Date.UTC(y, Number(m[2]) - 1, Number(m[3]));
  return [ms / 86400000 + 2440587.5, (60 * (60 * Number(m[5]) + Number(m[6])) + Number(m[7])) / 86400];
}
const t0 = performance.now();
const text = readFileSync(process.argv[2], 'latin1');
const t1 = performance.now();
const lines = text.split(/\r\n|\n\r|\n|\r/);
const states = [];
let last = null, sum = 0;
for (const line of lines) {
  const c = line.charCodeAt(0);
  if (!(c >= 48 && c <= 57)) continue;                      // data lines start with a digit
  const w = line.trim().split(/ +/);
  if (w.length !== 7 && w.length !== 10) throw new Error('bad-line');
  const t = parseIso(w[0]);
  if (last && !(t[0] > last[0] || (t[0] === last[0] && t[1] > last[1]))) throw new Error('not-ascending');
  last = t;
  const s = { t, r: { x: numOf(w[1], 3), y: numOf(w[2], 3), z: numOf(w[3], 3) }, v: { x: numOf(w[4], 3), y: numOf(w[5], 3), z: numOf(w[6], 3) } };
  if (w.length === 10) s.a = { x: numOf(w[7], 3), y: numOf(w[8], 3), z: numOf(w[9], 3) };
  sum += s.r.x;
  states.push(s);
}
const t2 = performance.now();
console.log(`Node ${process.version}: ${lines.length} lines, ${states.length} states; file read ${(t1 - t0).toFixed(0)} ms, lines read ${(t2 - t1).toFixed(0)} ms; ` +
  `heap used ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB; last epoch ${states[states.length - 1].t}; checksum of X ${sum}`);

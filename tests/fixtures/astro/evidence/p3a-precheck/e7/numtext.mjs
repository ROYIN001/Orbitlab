// The number-text rule of E-7 written in JavaScript (what the TypeScript module would do), run by Node on the doubles
// of a binary file (little-endian float64). Writes one line per double: the km text (k = 3), then the hex bits read back.
// Usage: node numtext.mjs <in.f64> <out.txt>
import { readFileSync, writeFileSync } from 'node:fs';
const [, , inPath, outPath] = process.argv;
const buf = readFileSync(inPath);
const xs = new Float64Array(buf.buffer, buf.byteOffset, buf.length / 8);

function canon(x) {                       // |x| = 0.s * 10^p, s shortest (toExponential with no argument)
  const [m, e] = Math.abs(x).toExponential().split('e');
  return [m.replace('.', ''), Number(e) + 1];
}
function canonFromString(x) {             // the same from String(x), to show the two JavaScript routes agree
  let m = String(Math.abs(x)), e = 0;
  if (m.includes('e')) { const parts = m.split('e'); m = parts[0]; e = Number(parts[1]); }
  const [i, f = ''] = m.split('.');
  const all = i + f, s = all.replace(/^0+/, '');
  return [s.replace(/0+$/, ''), i.length + e - (all.length - s.length)];
}
export function numText(x, k) {
  if (!Number.isFinite(x)) throw new Error('not-finite');
  const sign = x < 0 || Object.is(x, -0) ? '-' : '';
  if (x === 0) return sign + '0.0';
  const [s, p] = canon(x), q = p - k;
  let t;
  if (q >= -2 && q <= 0) t = '0.' + '0'.repeat(-q) + s;
  else if (q >= 1 && q <= 21) t = s.length <= q ? s + '0'.repeat(q - s.length) + '.0' : s.slice(0, q) + '.' + s.slice(q);
  else t = s[0] + '.' + (s.slice(1) || '0') + 'E' + (q - 1);
  return sign + t;
}
const NUM = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/;
export function numOf(text, k) {
  const m = NUM.exec(text);
  if (!m) return NaN;
  const f = m[3] ?? '';
  return Number(m[1] + m[2] + f + 'e' + (Number(m[4] ?? 0) - f.length + k));
}
const out = [];
const view = new DataView(new ArrayBuffer(8));
let routesDiffer = 0;
for (const x of xs) {
  const t = numText(x, 3);
  view.setFloat64(0, numOf(t, 3));
  if (x !== 0) { const a = canon(x), b = canonFromString(x); if (a[0] !== b[0] || a[1] !== b[1]) routesDiffer++; }
  out.push(t + ' ' + view.getBigUint64(0).toString(16).padStart(16, '0'));
}
out.push('routes-differ ' + routesDiffer);
writeFileSync(outPath, out.join('\n') + '\n');

// The author's own check of Task 4's number text: the writing and reading steps coded from the plan's text, sharing no
// code with the helper's mock, on seeded doubles: every finite double comes back with the same bits at shift 3 and 0;
// the dividing way for comparison; the longest text.
function numberText(x, k) {
  if (!Number.isFinite(x)) return null;
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  const [m, e] = Math.abs(x).toExponential().split('e');
  const s = m.replace('.', ''); const p = Number(e) + 1; const q = p - k;
  let t;
  if (q >= -2 && q <= 0) t = '0.' + '0'.repeat(-q) + s;
  else if (q >= 1 && q <= 21) t = s.length <= q ? s.padEnd(q, '0') + '.0' : s.slice(0, q) + '.' + s.slice(q);
  else t = s[0] + '.' + (s.length > 1 ? s.slice(1) : '0') + 'E' + String(q - 1);
  return (x < 0 ? '-' : '') + t;
}
function numberOf(text, k) {
  const mm = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!mm) return NaN;
  const F = mm[3] ?? '';
  return Number(mm[1] + mm[2] + F + 'e' + (Number(mm[4] ?? 0) - F.length + k));
}
let a = 20261209 >>> 0;
const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const buf = new DataView(new ArrayBuffer(8));
let n = 0, bad = 0, naive = 0, longest = 0, orbital = 0;
const edge = [1e-7, 1.5e21, -0, 0, 5e-324, Number.MAX_VALUE, Number.MIN_VALUE * 3, 1, -1, 1000, 999.9999999999999, 1e-3, 1e21, 1e22, 123456789012345680000, 0.001, 0.0001, 1e-25, 1e25, 4.95e-321];
const one = (x) => {
  for (const k of [3, 0]) {
    const t = numberText(x, k); n++;
    if (!Object.is(numberOf(t, k), x)) bad++;
    longest = Math.max(longest, t.length);
  }
};
edge.forEach(one);
for (let i = 0; i < 500000; i++) {
  const x = (rnd() < 0.5 ? -1 : 1) * 10 ** (-3 + 12 * rnd()) * (1 + rnd()); one(x); orbital++;
  if (Number(String(x / 1000)) * 1000 !== x) naive++;
}
for (let i = 0; i < 500000; i++) {
  buf.setUint32(0, (rnd() * 4294967296) >>> 0); buf.setUint32(4, (rnd() * 4294967296) >>> 0);
  const x = buf.getFloat64(0); if (Number.isFinite(x)) one(x);
}
console.log(`${n} texts written and read (500,000 of orbital size, the finite ones of 500,000 raw bit patterns, ${edge.length} edge forms; shifts 3 and 0): ${bad} do not come back with the same bits`);
console.log(`the dividing way on the ${orbital} of orbital size: ${naive} do not come back (${(100 * naive / orbital).toFixed(2)} %)`);
console.log(`the longest text: ${longest} characters; examples: ${[7078137.123, -0.000123, 1.5e21, 1e-7, 6778137].map((x) => numberText(x, 3)).join('  ')}`);

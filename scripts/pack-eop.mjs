/**
 * OE-2 shares the Earth orientation table with existing consumers.
 * In Vite's generated JS only, store second differences of the scaled integers. Use
 * the ordinary module if the layout or precision changes. The raw JSON
 * snapshot stays intact and both exports still reference the same object.
 */
export function packEop(code) {
  const match = /^export const data = \/\*#__PURE__\*\/ JSON\.parse\((".+")\);$/m.exec(code);
  if (!match) return;
  const data = JSON.parse(JSON.parse(match[1]));
  const units = { dut1: 10000, xp: 100000, yp: 100000 };
  if (!Array.isArray(data?.dut1) || !data.dut1.length) return;
  if (Object.keys(data).some(k => !(Object.hasOwn(units, k) ||
    (['from', 'predictedFrom'].includes(k) && typeof data[k] === 'string')))) return;
  const count = data.dut1.length;
  for (const [k, scale] of Object.entries(units)) {
    const column = data[k];
    if (!Array.isArray(column) || column.length !== count) return;
    const ints = [];
    let previous = 0, lastDelta = 0;
    for (const v of column) {
      if (!Number.isFinite(v) || Object.is(v, -0)) return;
      const n = Math.round(v * scale);
      if (!Number.isSafeInteger(n) || !Object.is(n / scale, v)) return;
      const delta = n - previous;
      if (!Number.isSafeInteger(delta) || !Number.isSafeInteger(delta - lastDelta)) return;
      ints.push(delta - lastDelta);
      lastDelta = delta;
      previous = n;
    }
    const encoded = packSigned(ints);
    if (!encoded) return;
    data[k] = encoded;
  }
  const packed = JSON.stringify(JSON.stringify(data));
  const decode = `for (const [k, scale] of Object.entries(${JSON.stringify(units)})) {
    data[k] = (${unpackSigned})(data[k], scale, true);
  }`;
  const replacement = `export const data = JSON.parse(${packed});\n${decode}`;
  if (replacement.length < match[0].length) return code.replace(match[0], () => replacement);
}

/** Zigzag keeps small differences of either sign in one printable character.
 * Codes 117–126 carry a decimal digit and continue. Codes 36–116 (omitting
 * the backslash) give the final 0–79. Use arithmetic even above 32 bits. */
export function packSigned(ints) {
  let text = '';
  for (const n of ints) {
    let z = n >= 0 ? 2 * n : -2 * n - 1;
    if (!Number.isSafeInteger(z)) return;
    while (z >= 80) {
      text += String.fromCharCode(117 + z % 10);
      z = Math.floor(z / 10);
    }
    text += String.fromCharCode(36 + z + (z >= 56 ? 1 : 0));
  }
  return text;
}

// The generated code integrates once for solar observations, twice for EOP.
export const unpackSigned = `(text, scale, second) => {
  let a = [], sum = 0, delta = 0, z = 0, m = 1;
  for (const c of text) {
    const x = c.charCodeAt(0);
    if (x >= 117) { z += (x - 117) * m; m *= 10; continue; }
    z += (x - 36 - (x > 92 ? 1 : 0)) * m;
    const d = z % 2 ? -(z + 1) / 2 : z / 2;
    delta = second ? delta + d : d;
    sum += delta;
    a.push(sum / scale); m = 1; z = 0;
  }
  return a;
}`;

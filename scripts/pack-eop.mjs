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
  for (const [k, scale] of Object.entries(units)) {
    const column = data[k];
    if (!Array.isArray(column) || column.length !== data.dut1.length) return;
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
    data[k] = ints;
  }
  const packed = JSON.stringify(JSON.stringify(data));
  const decode = Object.entries(units).map(([k, scale]) =>
    `{ let sum = 0, delta = 0; data.${k} = data.${k}.map(n => (sum += (delta += n)) / ${scale}); }`).join('\n');
  const replacement = `export const data = JSON.parse(${packed});\n${decode}`;
  if (replacement.length < match[0].length) return code.replace(match[0], () => replacement);
}

import { packSigned, unpackSigned } from './pack-eop.mjs';

/** Vite's generated table only. Reuse the daily-series codec for catalogue
 * number gaps and changes in standard magnitude (tenths). Preserve both
 * exports, including identity, and skip unrecognised data or module formats. */
export function packMagnitudes(code) {
  const match = /^export const magnitudes = \/\*#__PURE__\*\/ JSON\.parse\((".+")\);$/m.exec(code);
  if (!match) return;
  const table = JSON.parse(JSON.parse(match[1]));
  if (!table || typeof table !== 'object' || Array.isArray(table)) return;
  const keys = [], values = [];
  let previous = 0, last = 0;
  for (const [key, value] of Object.entries(table)) {
    const id = Number(key);
    if (!Number.isSafeInteger(id) || id <= previous || String(id) !== key || !Number.isFinite(value)) return;
    const n = Math.round(value * 10);
    if (Math.abs(n) > 999 || !Object.is(n/10, value) || Object.is(value, -0)) return;
    keys.push(id - previous);
    values.push(n - last);
    previous = id;
    last = n;
  }
  const ids = packSigned(keys), mags = packSigned(values);
  if (!ids || !mags) return;
  const replacement = `const decodeMag = ${unpackSigned};
const values = decodeMag(${JSON.stringify(mags)}, 10, false);
export const magnitudes = Object.fromEntries(decodeMag(${JSON.stringify(ids)}, 1, false).map((id,i)=>[id,values[i]]));`;
  if (replacement.length < match[0].length) return code.replace(match[0], () => replacement);
}

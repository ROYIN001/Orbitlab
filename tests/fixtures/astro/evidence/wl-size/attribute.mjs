// node attribute.mjs <dist-with-sourcemaps> <out.json>
// For every *.js under <dist>/assets (and sw.js) that has a .map beside it: the bytes of the chunk attributed to each
// source module, by its source map's segments (a segment owns the characters from its column to the next segment's
// column on that line; characters before the first segment of a line, and lines with none, are "(unmapped)").
// Sizes are UTF-8 bytes of the generated text. JSON a module imports has no segments of its own: its bytes fall to the
// module before it in the chunk, or to "(unmapped)". Run from the repository root (it takes the decoder from the
// repository's node_modules). Evidence of W-L's D-38 table; no test reads it.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(resolve(process.cwd(), 'package.json'));
const { decode } = require('@jridgewell/sourcemap-codec');

const dist = resolve(process.argv[2]);
const files = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p]; });
const out = {};
for (const file of files(dist).filter((f) => f.endsWith('.js'))) {
  let map;
  try { map = JSON.parse(readFileSync(`${file}.map`, 'utf8')); } catch { continue; }
  const code = readFileSync(file, 'utf8');
  const lines = code.split('\n');
  const decoded = decode(map.mappings);
  const bytes = {};
  const add = (src, text) => { if (text.length) bytes[src] = (bytes[src] ?? 0) + Buffer.byteLength(text, 'utf8'); };
  lines.forEach((line, i) => {
    const segs = decoded[i] ?? [];
    const text = i < lines.length - 1 ? `${line}\n` : line;
    if (!segs.length) { add('(unmapped)', text); return; }
    add('(unmapped)', line.slice(0, segs[0][0]));
    segs.forEach((seg, k) => {
      const end = k + 1 < segs.length ? segs[k + 1][0] : text.length;
      const src = seg.length >= 4 ? map.sources[seg[1]] : '(unmapped)';
      add(src, text.slice(seg[0], end));
    });
  });
  // normalise the sources to repository-relative paths
  const norm = {};
  for (const [src, b] of Object.entries(bytes)) {
    const k = src === '(unmapped)' ? src : src.replace(/^(\.\.\/)+/, '').replace(/^.*\/node_modules\//, 'node_modules/');
    norm[k] = (norm[k] ?? 0) + b;
  }
  out[relative(dist, file)] = { size: Buffer.byteLength(code, 'utf8'), sources: norm };
}
writeFileSync(process.argv[3], JSON.stringify(out));
console.log(Object.keys(out).length, 'chunks');

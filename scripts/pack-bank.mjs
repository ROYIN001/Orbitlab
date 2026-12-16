import { parseSync, Visitor } from 'vite';

// Swap the Thai range U+0E01..U+0E4E with the one-byte range '1'..'~'.
// Applying the same swap twice restores every character, including Latin
// letters and digits mixed into Thai. Only the generated bundle uses it.
function swapThai(text) {
  return text.replace(/[1-~\u0e01-\u0e4e]/g, c =>
    String.fromCharCode(c.charCodeAt(0) + (c < '\u0e01' ? 3536 : -3536)));
}

export function packBank(code) {
  if (code.includes('swapThai')) return;
  const { program, errors } = parseSync('bank.ts', code);
  if (errors.length) return;
  const edits = [];
  new Visitor({
    CallExpression(node) {
      if (node.callee.type !== 'Identifier' || node.callee.name !== 'T') return;
      const s = node.arguments[2];
      if (s?.type !== 'Literal' || typeof s.value !== 'string') return;
      const replacement = 'swapThai(' + JSON.stringify(swapThai(s.value)) + ')';
      if (Buffer.byteLength(replacement) < Buffer.byteLength(s.raw))
        edits.push({ start: s.start, end: s.end, replacement });
    },
  }).visit(program);
  if (!edits.length) return;
  let at = 0, out = '';
  for (const { start, end, replacement } of edits.sort((a, b) => a.start-b.start)) {
    out += code.slice(at, start) + replacement;
    at = end;
  }
  out += code.slice(at) + '\n' + swapThai.toString();
  if (Buffer.byteLength(out) < Buffer.byteLength(code)) return out;
}

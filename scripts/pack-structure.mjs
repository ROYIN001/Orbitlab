/**
 * The Structure dictionaries are ordinary typed objects in source and dev.
 * Keep the original module if a future dictionary needs computed values.
 */
import { parseSync } from 'vite';

function dictionary(code, name) {
  const { program, errors } = parseSync('copy.ts', code);
  if (errors.length) return;
  for (const statement of program.body) {
    if (statement.type !== 'ExportNamedDeclaration' || statement.declaration?.type !== 'VariableDeclaration') continue;
    for (const { id, init } of statement.declaration.declarations) {
      if (id.type !== 'Identifier' || id.name !== name || init?.type !== 'ObjectExpression') continue;
      const data = Object.create(null);
      for (const p of init.properties) {
        if (p.type !== 'Property' || p.kind !== 'init' || p.computed || p.method || p.shorthand ||
          p.key.type !== 'Literal' || typeof p.key.value !== 'string' || p.key.value === '__proto__' ||
          p.value.type !== 'Literal' || typeof p.value.value !== 'string' || Object.hasOwn(data, p.key.value)) return;
        data[p.key.value] = p.value.value;
      }
      return { data, start: init.start, end: init.end };
    }
  }
}

export function packStructure(code, name, thaiSource) {
  const found = dictionary(code, name);
  if (!found) return;
  const { data, start, end } = found;
  let prefix = '', replacement;
  if (name === 'th') {
    // Thai U+0E00..0E7F takes three UTF-8 bytes. Store it in a two-byte
    // range and protect that range's own letters with ordinary JSON escapes.
    const delta = 0x0e00 - 0x0100;
    const packed = JSON.stringify(data)
      .replace(/[\u0100-\u017f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
      .replace(/[\u0e00-\u0e7f]/g, c => String.fromCharCode(c.charCodeAt(0) - delta));
    replacement = `JSON.parse(${JSON.stringify(packed)}.replace(/[\u0100-\u017f]/g,c=>String.fromCharCode(c.charCodeAt(0)+${delta})))`;
  } else {
    // Both translations load after the Thai module. Reuse its keys only
    // after proving the whole sequence identical, including property order.
    const thai = dictionary(thaiSource, 'th');
    if (!thai || JSON.stringify(Object.keys(data)) !== JSON.stringify(Object.keys(thai.data))) return;
    prefix = "import { th as structureThai } from './text';\n";
    replacement = `((v)=>Object.fromEntries(Object.keys(structureThai).map((k,i)=>[k,v[i]])))(${JSON.stringify(Object.values(data))})`;
  }
  if (Buffer.byteLength(prefix + replacement) >= Buffer.byteLength(code.slice(start, end))) return;
  return prefix + code.slice(0, start) + replacement + code.slice(end);
}

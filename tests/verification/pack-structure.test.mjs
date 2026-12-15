import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformWithOxc } from 'vite';
import { packStructure } from '../../scripts/pack-structure.mjs';

const read = file => readFileSync(new URL(`../../src/ui/structure/${file}.ts`, import.meta.url), 'utf8');
const moduleUrl = async code => 'data:text/javascript;base64,' + Buffer.from((await transformWithOxc(code, 'copy.ts')).code).toString('base64');
const thai = read('text');
const packedThai = packStructure(thai, 'th');

for (const [file, name] of [['text', 'th'], ['structure-en', 'copy'], ['structure-ru', 'copy']]) {
  test(`${file}: generated dictionary matches every original entry, its order and adjacent exports`, async () => {
    const source = read(file);
    const packed = packStructure(source, name, thai);
    assert.ok(packed);
    assert.ok(Buffer.byteLength(source) - Buffer.byteLength(packed) > 8000);
    const original = await import(await moduleUrl(source));
    const generated = packed.replace("from './text';", `from '${await moduleUrl(packedThai)}';`);
    const result = await import(await moduleUrl(generated));
    assert.deepEqual(result[name], original[name]);
    assert.deepEqual(Object.keys(result[name]), Object.keys(original[name]));
    assert.deepEqual(Object.keys(result), Object.keys(original));
    if (name === 'th') {
      result.bindLanguage(() => 'en');
      assert.equal(result.getLang(), 'en');
      assert.equal(result.tx('title.short'), original.th['title.short']);
      assert.equal(result.hasText('title.short'), true);
      assert.equal(result.hasLanguage('th'), true);
    }
  });
}

test('Thai, Latin Extended-A, escapes, combining marks, emoji and lone surrogates round-trip together', async () => {
  const values = { 'escape.key': '\\u0100 " \n\t ไทย ก้ русский \u0080\u0100\u017f 😀 \ud800', 'toString': 'plain', 'constructor': '{n} <tag> & /' };
  values.blocks = String.fromCharCode(...Array.from({ length: 128 }, (_, i) => i + 0xe00)).repeat(12);
  const code = `/* ตัวอย่าง 🛰️ */ export const th = ${JSON.stringify(values)}; export const after = 42;`;
  const packed = packStructure(code, 'th');
  assert.ok(packed);
  assert.equal(packed, packStructure(code, 'th'));
  const result = await import(await moduleUrl(packed));
  assert.deepEqual(result.th, values);
  assert.equal(result.after, 42);
});

test('missing, extra, duplicate or reordered translation keys cannot shift a translation to another label', () => {
  const en = read('structure-en');
  const first = "  'title.short': 'Structure',";
  assert.ok(en.includes(first));
  for (const changed of [en.replace(first, ''), en.replace(first, first + first), en.replace(first, first + "'extra':'More',"),
    en.replace(first, '').replace("  'model.label'", first + "\n  'model.label'")]) {
    assert.equal(packStructure(changed, 'copy', thai), undefined);
  }
});

test('unsupported shapes and small dictionaries keep the ordinary source', () => {
  for (const body of ["{...other}", "{foo: makeText()}", "{get foo(){return 'x'}}", "{['foo']: 'x'}", "{foo}", "{'__proto__': 'x'}", "{foo: 3}", "{foo: 'small'}"]) {
    assert.equal(packStructure(`export const th = ${body};`, 'th'), undefined);
  }
  assert.equal(packStructure("export const other = {'a': 'b'};", 'th'), undefined);
  assert.equal(packStructure('export const th = {', 'th'), undefined);
});

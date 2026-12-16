import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build, transformWithOxc } from 'vite';
import { packBank } from '../../scripts/pack-bank.mjs';

const load = code => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

async function questions(pack) {
  const entry = fileURLToPath(new URL('../../src/lessons/assessment/bank.ts', import.meta.url));
  const result = await build({
    configFile: false, logLevel: 'silent',
    plugins: pack ? [{
      name: 'verify-packed-copy', enforce: 'pre',
      transform(code, id) {
        if (/\/assessment\/bank\/\w+\.ts$/.test(id)) return packBank(code);
      },
    }] : [],
    build: { write: false, target: 'es2022', minify: true,
      lib: { entry, formats: ['es'] } },
  });
  const { code } = result[0].output[0];
  return { bank: await load(code), bytes: Buffer.byteLength(code) };
}

test('the six areas retain every question, answer, chart, history entry and byte after reading', async () => {
  const a = await questions(false), b = await questions(true);
  assert.ok(a.bytes - b.bytes > 90000);
  assert.equal(a.bank.BUILTIN_QUESTIONS.length, 157);
  assert.deepEqual(b.bank.BANK_ISSUES, []);
  assert.deepEqual(Object.keys(b.bank), Object.keys(a.bank));
  for (const [k,v] of Object.entries(a.bank)) {
    if (typeof v === 'function') continue;
    assert.deepEqual(b.bank[k], v, k);
    assert.equal(JSON.stringify(b.bank[k]), JSON.stringify(v), k);
  }
  assert.deepEqual(b.bank.questionBank(), a.bank.questionBank());
});

test('both swapped ranges, escapes, supplementary characters and lone surrogates round trip', async () => {
  const both = Array.from({length: 78}, (_, i) => String.fromCharCode(i+49, i+3585)).join('');
  const word = 'ทดสอบกขค'.repeat(80) + both + '🎼\\\n\0\ud800\u0e00\u0e4f';
  const code = "const T=(en,ru,th)=>[en,ru,th]; export const value=T('a','б'," + JSON.stringify(word) + ');';
  const packed = packBank(code);
  assert.ok(packed);
  const compiled = await transformWithOxc(packed, 'bank.ts');
  assert.deepEqual((await load(compiled.code)).value, ['a','б',word]);
  for (const s of ["T('a','b','ไทย')", 'T(a,b,text)', 'T(a,b,make())', 'T(a,b,', 'const swapThai = 1;\n'+code]) {
    assert.equal(packBank(s), undefined);
  }
});

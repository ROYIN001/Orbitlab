/**
 * What the seven flown satellites say of where each of their figures comes
 * from (`sources`, src/data/flown-satellites.ts), as a digest that is
 * recorded on purpose.
 *
 * The other tests hold the figures, the kinds of the reasons and the words
 * that may not stand there; none of them can tell "PeruSat-1's 90 W" from
 * "PeruSat-1's 190 W", for both are numbers in a sentence. A reader broke
 * just that and everything stayed green. So each text is kept here as the
 * first 12 figures of its SHA-256: a text that changes turns this test red,
 * with the satellite and the box it belongs to, and whoever changed it says
 * so by recording it again.
 *
 * The fixture is read and compared, never written: a change fails, under
 * `vitest -u` too. To record it again:
 *
 *   VITE_ORBITLAB_SOURCES_DUMP=1 npx vitest run tests/satellite-source-texts.test.ts
 *
 * writes `source-texts.json` (the digests) and `source-texts.txt` (the texts
 * themselves, one line each) under tests/probe/, which git does not keep.
 * Do it on the base and on the head, read the difference of the two .txt
 * files against the sources they name, and only then copy the .json into
 * tests/fixtures/satellites/. The dump is written before the comparison, so
 * it is there when the test fails.
 */
import { describe, expect, it } from 'vitest';
import { FLOWN_SATELLITES } from '../src/data/flown-satellites';
import recorded from './fixtures/satellites/source-texts.json';

const RECORDED: Record<string, Record<string, string>> = recorded.texts;

async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
}

/** Every satellite's texts now, by the box they stand under, in the order of the alphabet. */
async function now(): Promise<Record<string, Record<string, string>>> {
  const out: Record<string, Record<string, string>> = {};
  for (const s of FLOWN_SATELLITES) {
    const of: Record<string, string> = (out[s.id] = {});
    for (const [path, text] of Object.entries(s.sources).sort(([a], [b]) => (a < b ? -1 : 1))) of[path] = await digest(text);
  }
  return out;
}

const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env;

describe('the texts that say where a satellite\'s figures come from', () => {
  it('read as they were recorded, satellite by satellite and box by box', async () => {
    const texts = await now();
    if (env.VITE_ORBITLAB_SOURCES_DUMP) {
      const name = 'node:fs';
      const fs = await import(/* @vite-ignore */ name) as { mkdirSync(p: string, o: object): void; writeFileSync(p: string, s: string): void };
      fs.mkdirSync('tests/probe', { recursive: true });
      fs.writeFileSync('tests/probe/source-texts.json', `${JSON.stringify({ _read_me: recorded._read_me, texts }, null, 2)}\n`);
      fs.writeFileSync('tests/probe/source-texts.txt', FLOWN_SATELLITES.flatMap((s) => Object.entries(s.sources).sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([path, text]) => `${s.id} ${path}: ${text.replace(/\n/g, ' ')}\n`)).join(''));
    }
    const changed: string[] = [];
    for (const id of new Set([...Object.keys(RECORDED), ...Object.keys(texts)])) {
      const was = RECORDED[id] ?? {}, is = texts[id] ?? {};
      for (const path of new Set([...Object.keys(was), ...Object.keys(is)])) {
        if (was[path] !== is[path]) changed.push(`${id} ${path}: ${was[path] === undefined ? 'a new text' : is[path] === undefined ? 'its text is gone' : 'another text'}`);
      }
    }
    expect(changed, 'a source text changed: read it against its source, then record it again (the head of this file says how)').toEqual([]);
  });

  it('are all there: no satellite and no text falls out of the record', () => {
    expect(Object.keys(RECORDED)).toEqual(FLOWN_SATELLITES.map((s) => s.id));
    // every text is a text: an empty one would be recorded like any other
    expect(FLOWN_SATELLITES.flatMap((s) => Object.entries(s.sources).filter(([, text]) => text.trim().length < 8).map(([path]) => `${s.id} ${path}`))).toEqual([]);
  });
});

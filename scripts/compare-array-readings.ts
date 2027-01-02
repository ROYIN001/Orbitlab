/**
 * Two readers' tables of the closed set of real solar arrays, compared cell by
 * cell (S20 Phase 5; docs/development/plan/S20-P5-satellite.md, 4.2, step 1):
 *
 *   node --experimental-strip-types scripts/compare-array-readings.ts <first> <second> [more parts, first and second by turns]
 *
 * It prints, as Markdown, how many cells differ and each of them with both
 * readers' quotes, for the seat that settles them from the quote and the text
 * of section 4.3. A satellite is matched by its name as the closed file spells
 * it. Nothing is computed from a table here. A reader who wrote the inputs and
 * the powers in two files gives both: first inputs, second inputs, first
 * powers, second powers. The tables' shape is in
 * tests/satellite-array-exam.helper.ts.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import type { ArrayTable } from '../tests/satellite-array-exam.helper.ts';

const paths = process.argv.slice(2);
if (paths.length < 2 || paths.length % 2) {
  console.error('Name the first reader’s file and the second’s, by turns.');
  process.exit(1);
}
const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } });
try {
  const exam = await server.ssrLoadModule('/tests/satellite-array-exam.helper.ts') as typeof import('../tests/satellite-array-exam.helper.ts');
  const of = (turn: number): string[] => paths.filter((_, k) => k % 2 === turn);
  const read = (files: string[]): ArrayTable => exam.joinTables(files.map((p) => JSON.parse(readFileSync(p, 'utf8')) as Partial<ArrayTable>));
  const say = (who: string, files: string[]): string[] => files.map((p) => `${who}: ${basename(p)}, SHA-256 ${createHash('sha256').update(readFileSync(p)).digest('hex')}.`);
  console.log(exam.comparisonReport(exam.compareReadings(read(of(0)), read(of(1))), [...say('First reader', of(0)), ...say('Second reader', of(1))]));
} finally {
  await server.close();
}

/**
 * The examination of the solar array's rule on the closed set of real
 * satellites (S20 Phase 5; docs/development/plan/S20-P5-satellite.md, 4.2 to
 * 4.5). It checks the closed file's SHA-256 against the brief's, reads the
 * settled table and the overlap's list, runs the app's own functions on every
 * row, and prints a Markdown report: the verdict, every row with main's rule
 * beside it, and what the brief prints without a bound.
 *
 *   node --experimental-strip-types scripts/satellite-array-exam.ts --closed <array-set.json> <settled.json> [more parts of the table]
 *   node --experimental-strip-types scripts/satellite-array-exam.ts --open [table.json]
 *
 * `--open` computes the seven satellites that were seen while the rule was
 * made (tests/fixtures/satellites/array-exam-open.json) and gives no verdict:
 * the closed file is not touched. `--seen <file>` names another overlap list
 * than tests/fixtures/satellites/array-exam-seen.json; for the second closed
 * set (section 4.6 of the brief), known by its digest, it must be given.
 * `--other <file>` prints, in place of the report, the verdict with each doubt
 * of that list read the other way.
 *
 * The tables' shape and the grading are in
 * tests/satellite-array-exam.helper.ts, which its test holds. A table that
 * section 4.3 does not allow stops the run before anything is computed. The
 * app's modules are TypeScript with extensionless imports, so they are loaded
 * through Vite's own module runner, as scripts/recheck-fixtures.ts does.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import type { ArrayTable, OtherReading, SeenList } from '../tests/satellite-array-exam.helper.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const fixtures = join(root, 'tests/fixtures/satellites');
const firstSeen = join(fixtures, 'array-exam-seen.json');
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { open: { type: 'boolean' }, closed: { type: 'string' }, seen: { type: 'string', default: firstSeen }, other: { type: 'string' } },
});
const sha256 = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex');
const stop = (why: string): never => {
  console.error(why);
  process.exit(1);
};
if (values.open === (values.closed !== undefined)) stop('Say one of --open and --closed <array-set.json> (see the header).');
if (!values.open && !positionals.length) stop('No settled table was named.');

const server = await createServer({ root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false } });
try {
  const exam = await server.ssrLoadModule('/tests/satellite-array-exam.helper.ts') as typeof import('../tests/satellite-array-exam.helper.ts');
  const heading: string[] = [];
  let names: string[] | null = null, second = false;
  if (values.closed) {
    // the digest first: no table is read beside a closed file that is not the one collected
    const digest = sha256(values.closed);
    second = digest === exam.SECOND_SET_SHA256;
    if (digest !== exam.CLOSED_SET_SHA256 && !second) stop(`${values.closed} is not a closed set of the brief: its SHA-256 is ${digest}, not ${exam.CLOSED_SET_SHA256} or ${exam.SECOND_SET_SHA256}`);
    if (second && values.seen === firstSeen) stop('The second set has an overlap list of its own: name it with --seen.');
    heading.push(`The ${second ? 'second ' : ''}closed set: ${basename(values.closed)}, SHA-256 ${digest}, the one in the brief.`);
    names = (JSON.parse(readFileSync(values.closed, 'utf8')) as { satellites: { satellite: string }[] }).satellites.map((s) => s.satellite);
  } else heading.push('The open set: these satellites were seen while the rule was made, so this is no examination of it.');
  const paths = positionals.length ? positionals : [join(fixtures, 'array-exam-open.json')];
  const table = exam.joinTables(paths.map((p) => JSON.parse(readFileSync(p, 'utf8')) as Partial<ArrayTable>));
  for (const p of paths) heading.push(`The table: ${basename(p)}, SHA-256 ${sha256(p)}.`);
  const seen: SeenList = values.open ? { array: [], battery: [] } : JSON.parse(readFileSync(values.seen, 'utf8')) as SeenList;
  if (!values.open) heading.push(`The overlap's list: ${basename(values.seen)}, SHA-256 ${sha256(values.seen)}.`);

  const problems = [...(names ? exam.coverageProblems(table, names) : []), ...exam.tableProblems(table, second)];
  if (problems.length) stop(`Nothing was computed. The table does not follow section ${second ? '4.6' : '4.3'}:\n${problems.map((p) => `- ${p}`).join('\n')}`);
  const result = exam.gradeExam(table, seen, second);
  if (values.other) {
    console.log(exam.otherReport(result.verdict, exam.otherReadings(table, seen, JSON.parse(readFileSync(values.other, 'utf8')) as OtherReading[], second)));
  } else console.log(exam.examReport(table, result, {
    title: values.open ? 'The solar array’s rule on the open set' : `The solar array’s rule on the ${second ? 'second ' : ''}closed set`, heading, graded: !values.open,
  }));
} finally {
  await server.close();
}

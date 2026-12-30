/**
 * The solar array's rule graded again on the settled tables of its
 * examinations (S20 Phase 5; docs/development/plan/S20-P5-satellite.md,
 * 4.2 to 4.6), and held to the reports that were committed when each was
 * graded once: the statuses of the bounds, the counts, the means, the root
 * mean squares and every row, to the digit they were printed with.
 *
 * A failure here says that the rule, or the grader, no longer gives what the
 * examination found and docs/VALIDATION.md section 9 prints. It is not
 * mended by writing the report again: a rule changed after its examination
 * has not been examined.
 */
import { describe, expect, it } from 'vitest';
import FIRST_SEEN from './fixtures/satellites/array-exam-seen.json';
import FIRST from './fixtures/satellites/array-exam/settled.json';
import FIRST_REPORT from './fixtures/satellites/array-exam/verdict.md?raw';
import SECOND_SEEN from './fixtures/satellites/array-exam-2/seen.json';
import SECOND from './fixtures/satellites/array-exam-2/settled.json';
import SECOND_REPORT from './fixtures/satellites/array-exam-2/verdict.md?raw';
import { examReport, gradeExam, type ArrayTable, type SeenList } from './satellite-array-exam.helper';

/** A report from its verdict on: what stands above it names the files and their digests. */
const fromVerdict = (report: string): string => report.slice(report.indexOf('\n## Verdict\n')).trim();

describe('the solar array\'s rule on the satellites it was examined on', () => {
  it('gives the first examination\'s result: outside class C', () => {
    const table = FIRST as unknown as ArrayTable, result = gradeExam(table, FIRST_SEEN as SeenList);
    const { bounds, arrayClass, all, triple } = result.verdict;
    expect(arrayClass).toBe('outside C');
    expect(Object.values(bounds).map((b) => [b.id, b.status, b.n])).toEqual([
      ['B1', 'failed', 10], ['B2', 'failed', 10], ['B3', 'failed', 19], ['B4', 'failed', 6], ['B5', 'not tested', 0],
    ]);
    expect([all.within20, triple.within20]).toEqual([11, 4]);
    expect([all.mean, all.rms, triple.mean, triple.rms].map((x) => (100 * x!).toFixed(1))).toEqual(['23.6', '54.3', '48.4', '71.7']);
    expect(fromVerdict(examReport(table, result, { title: '', heading: [], graded: true }))).toBe(fromVerdict(FIRST_REPORT));
  }, 120_000);

  it('gives the second\'s, on satellites whose cells are published: outside class C by the spread', () => {
    const table = SECOND as unknown as ArrayTable, result = gradeExam(table, SECOND_SEEN, true);
    const { bounds, arrayClass, all, triple } = result.verdict;
    expect(arrayClass).toBe('outside C');
    expect(Object.values(bounds).map((b) => [b.id, b.status, b.n])).toEqual([
      ['B1', 'passed', 10], ['B2', 'failed', 10], ['B3', 'failed', 26], ['B4', 'not tested', 2], ['B5', 'not tested', 0],
    ]);
    expect([all.within20, triple.within20]).toEqual([14, 6]);
    expect([all.mean, all.rms, triple.mean, triple.rms].map((x) => (100 * x!).toFixed(1))).toEqual(['-1.7', '28.8', '-2.3', '19.2']);
    expect(fromVerdict(examReport(table, result, { title: '', heading: [], graded: true }))).toBe(fromVerdict(SECOND_REPORT));
  }, 120_000);
});

/**
 * The placement test's question bank (roadmap E03): six areas, read through
 * the lesson file reader so the built-in questions are held to the format a
 * teacher's file uses. The flights their charts show are in `flights.json`.
 */
import { readQuestion, type FileIssue } from '../lesson-file';
import type { Question } from './types';
import type { FlightData } from './flights';
import FLIGHTS from './flights.json';
import { BASICS } from './bank/basics';
import { ORBITS } from './bank/orbits';
import { READ_MAXQ, READ_MECO, ROCKETS } from './bank/rockets';
import { GUIDANCE } from './bank/guidance';
import { CONTROL } from './bank/control';
import { FAILURES } from './bank/failures';

export const FLIGHT_DATA = FLIGHTS as unknown as FlightData;
export const DATASET_IDS: ReadonlySet<string> = new Set(Object.keys(FLIGHT_DATA));

/** What reading the built-in questions reported; the tests hold it empty. */
export const BANK_ISSUES: FileIssue[] = [];

export const BUILTIN_QUESTIONS: readonly Question[] = [...BASICS, ...ORBITS, ...ROCKETS, ...GUIDANCE, ...CONTROL, ...FAILURES]
  .map((raw, i) => readQuestion(raw, `bank[${i}]`, BANK_ISSUES, DATASET_IDS))
  .filter((q): q is Question => q !== null);

/**
 * The bank's grading revision (M-LEARNING-027; `revision.ts` reads it). It goes up only when what decides
 * a stored test's score changes for a question: its type, area, level or kind; for choice and multi the
 * number of options and which are right; for order the number of items; for numeric the answer, its unit
 * and tolerance (and a constant behind it). Wording, explanations, figures, the skill named and the
 * lessons a question points to stay current, as the advice follows the live lessons; tests/
 * assessment-revision.test.ts pins exactly these fields per revision.
 */
export const BANK_REVISION = 5;

/**
 * Each grading change, oldest first: the last revision the old grading belongs to, and every item it
 * changed as that revision had it, whole and in the bank's own format (null: not in the bank then).
 * W-L, then S20-LV's sourced Falcon 9 data, then the ascent planned on the whole burn, then the FAA's propellant, changed the two numeric
 * keys read from the recorded Falcon 9 flight. Keep the original answers for earlier attempts, sharing the current wording and figures as agreed in M-LEARNING-027.
 */
export const BANK_HISTORY: ReadonlyArray<{ upTo: number; items: Readonly<Record<string, unknown>> }> = [
  { upTo: 1, items: {
    [READ_MAXQ.id]: { ...READ_MAXQ, answer: '22.36' },
    [READ_MECO.id]: { ...READ_MECO, answer: '157.1' },
  } },
  { upTo: 2, items: {
    [READ_MAXQ.id]: { ...READ_MAXQ, answer: '22.15' },
    [READ_MECO.id]: { ...READ_MECO, answer: '157' },
  } },
  { upTo: 3, items: {
    [READ_MAXQ.id]: { ...READ_MAXQ, answer: '22.21' },
    [READ_MECO.id]: { ...READ_MECO, answer: '157.1' },
  } },
  { upTo: 4, items: {
    [READ_MAXQ.id]: { ...READ_MAXQ, answer: '22.61' },
    [READ_MECO.id]: { ...READ_MECO, answer: '158.4' },
  } },
];

/** The built-in questions and a teacher's, without duplicates. */
export function questionBank(custom: readonly Question[] = []): Question[] {
  const ids = new Set(BUILTIN_QUESTIONS.map((q) => q.id));
  return [...BUILTIN_QUESTIONS, ...custom.filter((q) => !ids.has(q.id))];
}

// Test entry for a blank browser document. No application, route, worker or MCP host.
import { TEACHER_TOOLS } from '../../../../../src/ui/held.ts';
import { FLIGHT_DATA } from '../../../../../src/physics/flight-data.ts';
import { parseLessonFile } from '../../../../../src/lessons/lesson-file.ts';
import { checkResults, statusCounts } from '../../../../../src/lessons/recheck.ts';

export function prepare(input) {
  if (TEACHER_TOOLS) throw Error('This measurement was made with teacher tools held.');
  const { lessons, issues, usable } = parseLessonFile(input.lessons, new Set());
  if (!usable || issues.length) throw Error('Invalid lesson fixture');
  return { ...input, lessons };
}

export async function measure(input) {
  const out = await checkResults(prepare(input));
  return JSON.stringify({ ...out, counts: statusCounts(out), data: FLIGHT_DATA.record });
}

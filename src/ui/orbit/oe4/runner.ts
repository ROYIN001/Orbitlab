import { lazyChunk } from '../../../lazy-chunk';

type Jobs = typeof import('../../../orbit/oe-tools-job');

// The job module also has static importers (other Orbit experiments).
// A URL retry gets the generated chunk's namespace, which can contain
// the original namespace under a short bundler-assigned export name.
export function plannerJobsIn(value: unknown): Jobs {
  const valid = (m: unknown): m is Jobs => !!m && typeof m === 'object'
    && typeof (m as Jobs).runOrbitTool === 'function' && Array.isArray((m as Jobs).FRAMES);
  if (valid(value)) return value;
  if (value && typeof value === 'object') {
    const nested = Object.values(value).find(valid);
    if (nested) return nested;
  }
  throw Error('Missing Orbit job runner');
}

export const loadPlannerJobs = lazyChunk(() => import('../../../orbit/oe-tools-job').then(plannerJobsIn), plannerJobsIn);

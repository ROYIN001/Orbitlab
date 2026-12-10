/**
 * The lifetime dialog's request, from a hand-off and the dialog's form (PA-P, Task 3). A file with no DOM, so that a
 * unit test reaches it; `run()` of src/ui/lifetime.ts calls it. The state's nature is the hand-off's own
 * (`handoffNature`): a flight's end state is osculating, a design's or a typed orbit's is a mean one.
 */
import type { Activity, ForceModel } from '../astro/propagate';
import { handoffNature, type OrbitHandoff } from '../orbit/handoff';
import type { LifetimeRequest } from '../physics/lifetime-job';

export interface LifetimeForm {
  method: 'mean' | 'cowell';
  /** days */
  horizonDays: number;
  forces: Omit<ForceModel, 'activity'>;
  activity: Activity;
  spacecraft: { mass: number; area: number; cd: number; cr: number };
}

/** The request a lifetime run is made from: a copy, so that nothing the run does reaches the hand-off or the form. */
export function lifetimeRequestOf(handoff: OrbitHandoff, form: LifetimeForm): LifetimeRequest {
  const { mass, area, cd, cr } = form.spacecraft;
  return {
    r0: [...handoff.r], v0: [...handoff.v], jd0: handoff.jd,
    options: {
      method: form.method, state: handoffNature(handoff), duration: form.horizonDays * 86400,
      forces: { ...form.forces, activity: form.activity }, spacecraft: { mass, area, cd, cr }, samples: 600,
    },
  };
}

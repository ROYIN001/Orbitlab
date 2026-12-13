/**
 * A page can load Earth orientation independently of a computation.
 * Keep the Sky panel's selection here. Calculations use the shared
 * interpolation in astro/base/time and the frame transforms in astro/base/frames.
 */
import type { EarthOrientation } from '../provider/earth-orientation';

let current: EarthOrientation | null = null;

export function setEarthOrientation(e: EarthOrientation | null): void {
  current = e;
}

export const earthOrientation = (): EarthOrientation | null => current;

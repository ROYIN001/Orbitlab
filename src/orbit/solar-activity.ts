/**
 * The measured solar and geomagnetic series the long-term propagator reads
 * (roadmap R05, P2.5), built from files and the space-weather dataset: GFZ's
 * daily observed F10.7 and Ap since 1954 (src/data/solar-daily.json, loaded
 * when first asked for), the months after them from NOAA SWPC's observed
 * monthly flux and the last thirty days' daily flux, the daily Ap of the last
 * week from SWPC's 3-hourly Kp, SWPC's monthly forecast of the flux (expected,
 * or the high or low side of its range) to the end of the forecast, and
 * beyond it, and for the Ap wherever none is measured, the mean of solar
 * cycles 19 to 24 month by month from their minima (with its spread across
 * them for the high and low sides), taken to repeat from cycle 25's minimum,
 * eleven years at a time.
 *
 * The types of an activity, ECSS's levels and the two readers `indicesAt` and
 * `indicesOver` are in src/astro/propagate/activity.ts. These loaders read
 * files, so they stay outside src/astro. Until P2.5 the series was monthly and
 * the Ap beyond a measured week a constant 13; a storm was a month's mean, and
 * the Ap ignored the cycle.
 *
 * A series is plain arrays, so it crosses to the lifetime worker as it is.
 * DOM-free; tests/activity.test.ts.
 */
import { lazyChunk } from '../lazy-chunk';
import type { SolarDaily } from './solar-series';

export * from './solar-series';

const history = lazyChunk(() => import('../data/solar-daily.json').then((m) => m.default as SolarDaily), (m) => (m as { default: SolarDaily }).default);
/**
 * The bundled daily history, loaded once, when first needed (it is some 200 kB).
 * A failed load is not kept: the next call asks again, at a fresh address
 * (AF-7, M-ORBIT-070; src/lazy-chunk.ts).
 */
export function loadSolarDaily(): Promise<SolarDaily> {
  return history();
}

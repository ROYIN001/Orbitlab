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

/** A daily history, by its own fields. */
function isSolarDaily(v: unknown): v is SolarDaily {
  if (typeof v !== 'object' || v === null) return false;
  const h = v as Record<string, unknown>;
  return typeof h.from === 'string' && typeof h.to === 'string' && Array.isArray(h.f107) && Array.isArray(h.ap);
}

/**
 * The bundled daily history out of the namespace a built chunk hands over, whatever names the bundler gave its
 * exports. A history is recognised by its own fields: `from` and `to` strings, `f107` and `ap` arrays.
 * In this order: the `default` of the namespace, or of any of its exports, that is a history; else an export that
 * is itself a history. The object handed back is that very object (never a wrapper, never a namespace that merely
 * has the history's fields beside a `default`).
 * Throws a TypeError whose message names the solar history when the namespace holds none; never returns undefined.
 *
 * Why (the fix after group (a), S20 W-L): with the flight's data importing src/data/solar-daily.json statically,
 * the bundler emits it as a shared chunk, `export{t as n,s as t}` (`n` a namespace object it builds, with `default`;
 * `t` the history), and the retry at a fresh address (src/lazy-chunk.ts) reads that chunk as it is.
 */
export function solarDailyIn(namespace: unknown): SolarDaily {
  if (typeof namespace === 'object' && namespace !== null) {
    const ns = namespace as Record<string, unknown>;
    if (isSolarDaily(ns.default)) return ns.default;
    const exports = Object.keys(ns).map((k) => ns[k]);
    for (const e of exports) {
      const d = typeof e === 'object' && e !== null ? (e as Record<string, unknown>).default : undefined;
      if (isSolarDaily(d)) return d;
    }
    for (const e of exports) if (isSolarDaily(e)) return e;
  }
  throw new TypeError('The solar history (src/data/solar-daily.json) is not in the module that was loaded');
}

const history = lazyChunk(() => import('../data/solar-daily.json').then(solarDailyIn), solarDailyIn);
/**
 * The bundled daily history, loaded once, when first needed (it is some 200 kB).
 * A failed load is not kept: the next call asks again, at a fresh address
 * (AF-7, M-ORBIT-070; src/lazy-chunk.ts). Either path's module is read by
 * `solarDailyIn`, so a load that hands over no history fails with a reason.
 */
export function loadSolarDaily(): Promise<SolarDaily> {
  return history();
}

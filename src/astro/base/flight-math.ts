/**
 * Ordinary flights use the host's Math. A lesson recheck can bind its own
 * elementary functions for one synchronous replay. This changes only the
 * importing modules' live binding, never globalThis.Math or its methods.
 * A worker has its own bindings. Progress, cancellation and yields between
 * records happen outside the scope.
 */
export let flightMath = Math;

export function withFlightMath<T>(math: Math, run: () => T): T {
  const previous = flightMath;
  try {
    flightMath = math;
    return run();
  } finally {
    flightMath = previous;
  }
}

/** A result calculated once with one set of functions must not leak into
 * the other. The cache for ordinary flights stays warm across rechecks. */
export function mathCache<T>(create: () => T): () => T {
  const ordinary = create();
  const others = new WeakMap<Math, T>();
  return () => {
    if (flightMath === Math) return ordinary;
    if (!others.has(flightMath)) others.set(flightMath, create());
    return others.get(flightMath)!;
  };
}

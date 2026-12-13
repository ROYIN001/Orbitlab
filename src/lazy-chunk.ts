/**
 * A lazy chunk that one failed load does not leave dead (AF-7, M-LEARNING-077,
 * M-ORBIT-070; the fix after it, reports/AF-7-chunk-retry.md).
 *
 * A browser may keep a module's failed fetch for the life of the page, in its
 * module map: Chromium 153, the browser suite's (Playwright 1.63), answers a
 * second `import()` of a chunk whose request failed with the same failure and
 * no request; Chromium 158 fetches it again. So after a failure the chunk is
 * asked for at a new address: the one its error names (Chromium and Firefox
 * name it), with `?retry=N`. That is a new entry in the module map but the
 * same file: the service worker matches its precache ignoring the query, and
 * the chunk's own imports, relative, resolve to the modules already loaded.
 * An error that names no address (Safari's) has the import made again as it
 * was. A load that succeeded is kept; a failed one is not.
 *
 * DOM-free. Its `import()` keeps it out of the workers' graphs
 * (tests/i18n-worker-path.test.ts).
 */

let retries = 0;

/** The address to ask for a chunk again, from its failed import's error: the chunk's own, made new with `?retry=N`; null when the error names none. */
export function freshAddress(error: unknown): string | null {
  const url = /https?:\/\/[^\s?#]+\.js\b/.exec(String((error as Error | null)?.message))?.[0];
  return url ? `${url}?retry=${++retries}` : null;
}

/**
 * `load` once; after a failure, the next call asks for the chunk again at a
 * fresh address. `load` is a literal `import()`, as the bundler needs; where
 * it takes a part of the module (`.then((m) => m.default)`), `pick` takes the
 * same part out of what the fresh address hands over: the built chunk's own
 * exports, which are the module's only while the chunk has no other importer.
 * A chunk with a second, static importer is shared, and the bundler names its
 * exports itself (src/data/solar-daily.json once the flight's data imported it:
 * `export{t as n,s as t}`, no `default`), rewriting `load`'s import to read
 * them (`.then(e=>e.n)`) but not `pick`; such a `pick` finds the part by what
 * it is (`solarDailyIn`, src/orbit/solar-activity.ts), not by a name.
 */
export function lazyChunk<T>(load: () => Promise<T>, pick: (m: unknown) => T = (m) => m as T): () => Promise<T> {
  let kept: Promise<T> | null = null;
  let again: string | null = null;
  return () => kept ??= (again ? import(/* @vite-ignore */ again).then(pick) : load()).catch((error: unknown) => {
    kept = null;
    again = freshAddress(error);
    throw error;
  });
}

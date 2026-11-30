## CHANGELOG

- Offline app (AF-1, M-PLATFORM-083): the update toast's Reload now reloads the page in a tab first opened before any version was installed. It used to do nothing there, and the tab went on running the old version, whose files the new one had just cleared from the cache.

## PROGRESS

| AF-1 (M-PLATFORM-083, outside waves) | Merged, waiting for publish (PR #280, CI run 46308369204 on `56c180f8`) | `src/pwa/register.ts`: the `controllerchange` handler is `updateReloader(hadController, reload)`; a page opened with no worker ignores only the first change (the install's claim) and reloads on the next, once. Unit: `tests/pwa.test.ts` 3 new cases, 2 failing before the fix, 27 of 27 after. Journey `pwa-offline`: a first-visit tab is offered a deploy with another precache version, Reload reloads it, only the new precache is left, the Orbit page's chunks load; it failed without the fix and passes with it (81.4 s). Typecheck, build and budget clean; no ceiling changed | [report](reports/AF-1-update-reload.md) |

## CHANGELOG

- Home (AF-3, M-PLATFORM-084): leaving Home now gives the globe's 3-D view back to the browser, with its copy of the Earth's maps, instead of keeping it for the life of the tab; it is built again when Home's globe is shown again.

## PROGRESS

| AF-3 (M-PLATFORM-084, outside waves) | Merged, waiting for publish (PR #282, CI run 46309214261 on `d3730bb2`) | `src/render/webgl-renderer.ts` `releaseWebGLRenderer()` (dispose, force the context loss, no "view restarting" line); `OrbitView.dispose()` frees its geometries, materials and label textures, not the shared Earth maps; `HomeGlobe.dispose()`; `HomeStage.leave()` disposes the globe and drops it. Measured before the fix: after Home and then Explore the globe's context and canvas stayed (2 textures, the shared 4096 maps). New journey `af3-home-globe-release`: failed before the fix (3 failures), passed with it (19.2 s); `fx8-context-loss` passed (128.3 s). Scope per the owner (2026-11-29): Home's globe only; the Orbit playground's view and a smaller map wait for a package of their own. Typecheck, build, budget clean; no ceiling changed | [report](reports/AF-3-home-globe-release.md) |

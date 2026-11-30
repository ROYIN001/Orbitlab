# AF-3 — Home's globe gives back its WebGL context / ลูกโลกหน้า Home คืน WebGL context เมื่อออกจากหน้า

Package AF-3 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves.

```yaml
package: AF-3
step: 1
branch: claude/c-af3-s1
family: AF
wave: outside waves
lane: C (+I home)
items: [M-PLATFORM-084]
change_kind: bug-fix
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
owner_option: {date: 2026-11-29, quote: "งาน 4 3 7 เอาตามที่คุณแนะนำ", reading: "AF-3: the Home globe only, then measure; the Orbit playground's view and a smaller map are not in scope"}
base_sha_verified_on: {sha: 0dc3a34, date: 2026-11-29, recheck: "HomeStage.leave() calls only globe.show(false); OrbitView has no dispose() — present"}
failing_before_fix: [journey af3-home-globe-release "explore: the globe's canvas is still in the page", "explore: the Home stage still holds its globe", "explore: the globe's WebGL context was not given back"]
reviewers: [owner]
report: docs/development/reports/AF-3-home-globe-release.md
```

## The defect, on `0dc3a34`

Home's globe (`HomeGlobe`, an `OrbitView` on a canvas of its own) is built the first time the page is scrolled to its end. Leaving Home called only `globe.show(false)` (`src/ui/home-stage.ts`), and `OrbitView` had no `dispose()`: the globe's WebGL context, with its own upload of the Earth's day and night maps (4096 × 2048 each, with mipmaps: about 90 MB by arithmetic), stayed for the life of the tab beside the launch scene's.

## Measured first (plan step 1), on the build before the fix

Journey `af3-home-globe-release` (below), Chromium with SwiftShader, `renderer.info.memory` of each view:

| Where | Launch scene | Home globe | Globe canvases |
|---|---|---|---|
| Home, scrolled to the globe | context held; 180 geometries, 46 textures | context held; 5 geometries, 2 textures | 1 |
| Explore, after Home (before the fix) | context held; 180, 46 | **context still held**; 5, 2 | **1** |
| Explore, after Home (with the fix) | context held; 179, 46 | **context lost on purpose**; canvas gone | **0** |

The globe holds two textures, the shared day and night maps. With the fix its context is given back, so the browser frees them with it (`info.memory` keeps the last counts of a lost context: the counter reads 2, the GPU holds nothing). Not measured: the bytes themselves; a software GPU reports none. The Orbit playground's view and a 2048 map for `OrbitView` are left for a package opened on this measurement, as the owner chose.

## The fix

- `src/render/webgl-renderer.ts`: `releaseWebGLRenderer(renderer)` — the canvas joins a `released` set, `renderer.dispose()`, `renderer.forceContextLoss()`, and the canvas leaves the `lost` set. The FX-8 listener returns for a released canvas: the loss is not accepted (no `preventDefault`, so the browser does not restore it) and no "view restarting" line is shown.
- `src/render/orbit-view.ts`: `OrbitView.dispose()` — every geometry and material in its scene and each material's own map (the label sprites' canvas textures) are disposed; the Earth's day and night maps are not, because the launch scene shares them and would upload them again (about 45 MB each). Then `releaseWebGLRenderer` and the canvas leaves the page. `OrbitView` has no loop or observer of its own; its pointer and key listeners go with the canvas.
- `src/ui/home-globe.ts`: `HomeGlobe.dispose()` — its view and the station's name label.
- `src/ui/home-stage.ts` `leave()`: `globe.dispose()`, `globe = null`, and the camera's follow flag reset so the next globe starts where the page starts it. `updateGlobe` already builds a globe when there is none. Scrolling on Home still only hides it (`show(false)`), so it is not rebuilt at every scroll.

Known and left: three.js keeps a `dispose` listener on each shared texture for each renderer that used it, so every globe let go leaves a small JS object chain on the two textures (no GPU memory) until those textures are disposed, which they are not. It grows by one renderer's bookkeeping per visit to Home's globe.

## Tests

New journey `tests/browser/journeys/af3-home-globe-release.mjs` (reduced motion): Home, scroll to the globe, wait for it to draw; Explore: the globe's canvas is gone, the Home stage holds no globe, the old renderer's context is lost, no `gl-lost` status line, the launch scene keeps its context and its textures and draws (luminance spread > 2); back to Home and the globe: one globe canvas, drawing, not blank, no status line.

- Before the fix (build of `claude/a-af2-s1`, which does not touch these files): **failed**, 3 failures: "the globe's canvas is still in the page (1)", "the Home stage still holds its globe", "the globe's WebGL context was not given back".
- With the fix: passed (19.2 s).
- `fx8-context-loss` (the context-loss journey of the launch scene, the Orbit view and Home's globe), with the fix: passed (128.3 s); the globe's own loss is still accepted and restored, with its status line.

The plan names no unit test for this package (the code needs a page).

## Checks

- `npm run typecheck`: clean. `npm run build`: built. `npm run budget`: ok, no ceiling changed.
- `tests/browser/shard-seconds.json`: entry 150 for the new journey (half its `timeoutMs`); `shard.test.mjs` 5 of 5.
- No physics, stored data or string changed.

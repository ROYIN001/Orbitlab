# AF — fixes from the checked audit of 2026-11-28. Work plan

> **Status, 2026-11-29: registered, not started.** Nine fix packages (AF-1 to AF-9), outside the waves, on the owner's word of 2026-11-29 ([DECISIONS](../../DECISIONS.md), "Decided 2026-11-29 (the audit fixes: …)"). The work is done in a session of its own, which the owner asked to be opened for it. When the nine are done, work returns to the waves.
>
> **State on 2026-12-10: all nine are merged.** They merged on 2026-11-30: AF-1 #280, AF-2 #281, AF-3 #282, AF-4 #283, AF-5 #284, AF-6 #289, AF-7 #290, AF-8 #291, AF-9 #288, with a follow-up to AF-7 on 2026-12-01 (#293). Each has its report under [reports/](../reports/), `AF-1-…` to `AF-9-…`. This plan and the placement of its items stayed on their branch as a draft pull request (#279) while the fixes merged, so the reports on main pointed at a file that was not there. The branch was brought up to main on the owner's word of 2026-12-10 (chat; asked whether to merge main into the branch, resolve the one conflict and push: "จัดการให้เรียบร้อย"). The text below is as written on 2026-11-29: "not started" in the line above, the line numbers (those of `4a0ddcc`) and "today" are of that day. In the register the eleven items keep `open`, as every item does: its `status` column is the plan's item status when the item was placed, not the package's state ([plan index](README.md), "Register"). §5's question was not looked at again; the file it names, `src/physics/propagator/propagate.ts`, is no longer on main, and `meanElements` is now in `src/astro/propagate/front.ts`.

## สรุปสำหรับเจ้าของ

- **ที่มา:** เจ้าของส่งรายงาน audit ที่ AI ภายนอกเขียน (2026-11-28) มาให้ตรวจข้อเท็จจริง ผลตรวจกับโค้ดที่ `4a0ddcc`: จากข้อย่อย 113 ข้อในหมวด A–E ถูกตามที่เขียน 67 ข้อ ถูกบางส่วน 36 ข้อ ผิด 10 ข้อ และระดับความรุนแรงสูงเกินจริงเกือบทั้งหมด รายงานฉบับนั้นไม่ได้อยู่ใน repo
- **แผนนี้แก้ 9 จุดที่ยืนยันแล้วว่าเป็นปัญหาจริง** เรียงจากคุ้มที่สุด แต่ละจุดเป็น PR ของตัวเอง เริ่มจากเทสต์ที่ล้มก่อนแก้ ไม่มีจุดใดเปลี่ยนผลฟิสิกส์
- **ที่เจ้าของตัดสินแล้ว (2026-11-29):** ลงทะเบียนเป็นงานแก้นอก wave; AF-4 โปรไฟล์ที่นำเข้าเริ่มแบบออฟไลน์เสมอและแจ้งในหน้า preview; AF-3 คืนเฉพาะลูกโลกหน้า Home ก่อนแล้ววัดผล; AF-7 ถ้าเบราว์เซอร์ไม่โหลด chunk ซ้ำ ให้ใช้ข้อความ "โหลดหน้าใหม่"; งานทำในเซสชันใหม่ที่เจ้าของกำหนดรุ่นและระดับไว้ในแชต
- **ที่ยังไม่ได้ตอบ:** step สุดท้ายของ `meanElements` ที่เกินเวลาได้ถึง 60 วินาที (§5) จะแก้หรือบันทึกเป็นข้อจำกัด ข้อนี้ไม่อยู่ใน 9 งาน
- **เอกสารภาษาไทยฉบับอ่านง่าย:** เอกสาร "Orbitlab — แผนแก้ไขจากผลตรวจรายงาน audit" (claude.ai artifact ของเจ้าของ) เนื้อหาเดียวกับ §3

**Goal:** Fix nine defects that the checked audit confirmed, each with a test that fails before the fix and passes after it, with no change to any physics result.

**Not a wave.** The packages carry `wave` = `outside waves` in [data/assignment.tsv](data/assignment.tsv), [data/packages.tsv](data/packages.tsv) and [registry.tsv](../registry.tsv). They take nothing from K2's or S20's scope and wait for none of their gates.

---

## 1. Where the items come from

On 2026-11-28 the owner handed a session an audit report written by another AI system (296 lines, on commit `61c2947`, about 130 claims with 20 marked High) and asked for its facts to be checked. The session read the code at `4a0ddcc` (one commit later; no file the report cites had changed), ran the type check, the build, the budget and the suites the report names, built two scratch bundles, and had six readers go through sections A to E claim by claim, two of them running the real functions in throwaway tests. Nothing was committed.

What the check found, in short:

- The report's headline figures hold (type check, build, 28 of 28 budget groups, 118 of 118 harness tests, 5,194 keys in three languages, folder sizes, the deployed commit).
- Its line references are right almost everywhere; its severities are not. Of the 20 High findings two deserve something near High (AF-1 and AF-3 here).
- Ten claims are wrong, among them: a lazy WebMCP import saves 69 kB raw, not 750 to 800 kB (the `recheck` chunk is mostly the English dictionary and the lessons, which the app needs anyway); the anatomy pages' mesh data is already gzip+base64; `lambert()` returns null when it does not converge (40,000 cases, no NaN); three.js 0.186 clamps `samples` itself; the soundtrack is not fetched at first load.
- Many true findings are already rows of the register (§6).

`src/` and `index.html` are unchanged between `4a0ddcc` and `0dc3a34` (main when this plan was written), so the line numbers below hold there. The working session checks each again before it relies on it.

## 2. Rules for every package

1. One package, one branch, one PR ([SESSION-PROTOCOL](../SESSION-PROTOCOL.md) §5). AF-5 and AF-6 both edit `src/main.ts`: one after the other, not side by side.
2. The failing test first, then the fix. Unit tests run in Node with no DOM (`vite.config.ts`, `environment: 'node'`); what needs a page is a journey under `tests/browser/journeys/`.
3. Before the PR: `npm run typecheck`, `npx vitest run` on the files concerned, `npm run build`, `npm run budget`. Several budget groups have under 1 kB of room; no ceiling is raised here (D-38). A package that cannot fit stops and asks.
4. One fragment per PR under `changes/` ([changes/README.md](../../../changes/README.md)); a report per package under `docs/development/reports/` (D-25).
5. No package changes a physics result. If a snapshot or a baseline moves, stop and report.
6. Merging follows SESSION-PROTOCOL §1. Each package is a fix of an existing bug with a regression test; whether the standing approval for bug fixes applies is the integration session's call, and the owner's approval in chat is valid at any time. AF-4 changes what an import does and AF-5 changes accessible names: both are shown to the owner before merging.
7. A second agent reviews AF-4 (storage) and AF-8's Monte Carlo part (physics job) (D-25).

## 3. The packages

| Package | Items | What is fixed | Main files | Size |
|---|---|---|---|---|
| AF-1 | M-PLATFORM-083 | The update toast's Reload does nothing in a first-visit tab | `src/pwa/register.ts` | small |
| AF-2 | M-LAUNCH-088 | The 3.6 MB soundtrack is fetched with the sound off | `src/audio/soundtrack.ts` | small |
| AF-3 | M-PLATFORM-084 | Home's globe never gives back its WebGL context | `src/render/orbit-view.ts`, `src/ui/home-globe.ts`, `src/ui/home-stage.ts` | medium |
| AF-4 | M-PLATFORM-085 | An imported archive can switch the data mode to online | `src/workspace/archive.ts`, `src/ui/profiles/profile-dialog.ts` | small |
| AF-5 | M-LAUNCH-089 | Buttons with a visible word are named by their tooltip | `src/main.ts`, `index.html` | small |
| AF-6 | M-LAUNCH-090 | Keys act behind dialogs; TORU swallows keys; Escape closes two layers | `src/main.ts`, `src/ui/toru-controls.ts`, `src/ui/section-nav.ts` | small |
| AF-7 | M-LEARNING-077, M-ORBIT-070 | A failed chunk load leaves a control dead until reload | `src/ui/lessons/lesson-mode.ts`, `src/ui/orbit/sky-panel.ts` | medium |
| AF-8 | M-PHYSICS-086, M-ORBIT-071 | Monte Carlo ends "done" with every run lost; a CDM gives NaN | `src/physics/monte-carlo-job.ts`, `src/orbit/cdm.ts`, `src/orbit/conjunction.ts` | small |
| AF-9 | M-PLATFORM-086 | A mission link is inflated without limit | `src/config/mission-file.ts` | small |

The order is the order of value. AF-1, AF-2, AF-5, AF-6, AF-8 and AF-9 wait for nothing.

### AF-1 — the update toast's Reload (M-PLATFORM-083)

**Finding.** `src/pwa/register.ts:24` sets `const firstInstall = !sw.controller` once; the `controllerchange` listener returns while it is true (`:27`). A tab opened on a first visit keeps it true for its life. When a later version is found in that tab and Reload is pressed, the new worker takes over and deletes the old precache (`prune`, `src/pwa/sw-core.ts:258-262`), and the page does not reload: it runs the old scripts, whose lazy chunks are gone. The site deploys every day (`.github/workflows/deploy.yml:15`), so the case is common. No test covers the sequence.

1. Take the decision out into a function a Node test can call, for example `updateReloader(hadController, reload)` returning the `controllerchange` handler. Today the code is tied to `navigator` and `location`.
2. Failing tests in `tests/pwa.test.ts`: opened with no controller, the first `controllerchange` does not reload and the second reloads once; opened with a controller, the first reloads once; a further event does not reload again.
3. The fix: `let controlled = !!sw.controller`; in the handler, when not yet `controlled`, set it and return; otherwise reload once as today.
4. A case in `tests/browser/journeys/pwa-offline.mjs`: no worker, open the page, serve a second build with another manifest version, `registration.update()`, press Reload, the page reloads and no chunk request fails. If the harness cannot serve two builds, check by hand and write the result into the report.

**Done when** the three unit cases pass and a first-visit tab reloads on the button. The daily toast itself is M-PLATFORM-022 (FX-7), not this package.

### AF-2 — the soundtrack fetched with the sound off (M-LAUNCH-088)

**Finding.** No audio element exists at first load: `loadSoundtrack` is called from `startWatch` (`src/main.ts:993`) and the soundtrack panel (`:387`) only. But `SoundtrackPlayer.set()` (`src/audio/soundtrack.ts:168-174`) sets `preload = 'auto'` and `src` without looking at the sound setting, so starting the Soyuz Watch launch downloads `public/audio/soyuz-ms-27-nasa.mp3` (3,600,821 bytes) with the sound off. D-7 kept the file out of the precache so that nobody pays for it before hearing anything.

1. Let `SoundtrackPlayer` take the element's maker through its constructor (default `() => new Audio()`), so a test can pass a fake.
2. Failing tests in `tests/audio.test.ts`: after `set(track)` and `update(…, enabled = false)` no `src` has been assigned; `update(…, enabled = true)` assigns it once; a new track while enabled changes it; `set(null)` pauses.
3. The fix: `set()` only remembers the track; `update()` makes the element and assigns `src` when `enabled` is true and the loaded URL is not the track's.
4. Check that `soundtrackAction` takes a `duration` of `NaN` (before the metadata arrives); add the test if there is none.
5. In the same package, C5a: in `loadSoundtrack` (`src/main.ts:1093-1098`), a track dropped because the mission changed during the read has its blob URL revoked when it is the user's own recording.
6. A journey: sound off, start the Soyuz Watch launch from Home, no request for `audio/soyuz-ms-27-nasa.mp3`; turn the sound on, the request is made and the recording plays.

**Done when** no MP3 is downloaded with the sound off. Accepted: turning the sound on in mid-flight starts the recording later than today, by the time the file takes to load.

### AF-3 — Home's globe gives back its context (M-PLATFORM-084)

**Finding.** Three places make a renderer: the launch scene (`src/render/scene.ts:388`, at start), `OrbitView` (`src/render/orbit-view.ts:171`, used by `HomeGlobe` and by the Orbit playground, each on first use) and the structure viewer. None is released. Leaving Home calls only `globe.show(false)` (`src/ui/home-stage.ts:145`); `OrbitView` has no `dispose()`. The Earth maps are one set of `THREE.Texture` objects shared by the views, and each context holds its own upload: by arithmetic about 157 MB in the launch scene and about 90 MB in each `OrbitView` (two maps of 4096 × 2048 with mipmaps). Not measured on a device. [PLAN.md](../PLAN.md) lists context exhaustion as a risk.

**Scope (owner, 2026-11-29): the Home globe only, then measure.** The Orbit playground's view and a 2048 map for `OrbitView` are a later package, opened on the measurement.

1. Measure first: Home, scroll to the globe, go to Explore; record the canvases that still hold a context and each view's `renderer.info.memory.textures`.
2. A helper in `src/render/webgl-renderer.ts` that releases a renderer on purpose: `renderer.dispose()`, `forceContextLoss()`, the canvas taken out of the `lost` set (`:62-71,94`), and no "view restarting" notice for a loss the app asked for.
3. `OrbitView.dispose()`: stop its own loop and observers; dispose the geometries, materials and label sprites it made (the per-object code is at `:278-388`); call the helper; take the canvas out of the document.
4. Never call `dispose()` on the Earth textures (`tex.day`, `tex.night`): they are shared with the launch scene, which would upload them again, about 45 MB each.
5. `HomeGlobe.dispose()`: its view and its labels.
6. `src/ui/home-stage.ts:145`: `dispose()` and `this.globe = null`. `updateGlobe` already builds the globe when `!this.globe`. `show(false)` while still on Home (scrolling) stays, so the globe is not rebuilt at every scroll.
7. A journey after `fx8-context-loss.mjs`: Home, scroll to the globe, go to Explore: the globe's canvas is gone and no notice shows; the launch scene's Earth is still textured (pixels); back to Home, the globe draws again.

**Done when** only the launch scene's context is left after Home, the globe comes back, and no context-loss notice appears.

### AF-4 — an import cannot switch the data mode to online (M-PLATFORM-085)

**Finding.** `checkedImportValues()` (`src/workspace/archive.ts:11`) checks four keys against a schema; `orbitlab.dataMode` is one of 25 that pass unread. A backup from someone else can carry `online`. The import form (`src/ui/profiles/profile-dialog.ts:373`) shows names, counts and quarantine warnings only, and after the import the app selects the profile and reloads the workspace (`src/ui/profiles/profile-menu.ts:63-66`), so requests to the four outside hosts begin without the user having chosen them.

**Behaviour (owner, 2026-11-29, the recommended option): an imported profile always starts offline, and the preview says so when the file asked for online.**

1. Failing tests in `tests/workspace-backup-safety.test.ts`: an archive with `"orbitlab.dataMode": "online"` comes out not online, with a flag saying it was reset; a value `src/provider/data-mode.ts` does not know is dropped; an archive without the key comes out byte for byte as today.
2. `checkedImportValues()` handles the key and returns `dataModeReset`. It has three callers (`archive.ts:60`, `repository.ts:460`, `repository.ts:481`), so import as a new profile and import as a replacement are both covered.
3. Carry the flag to `previewImport`'s result and show one line in `importForm`, beside the warnings already there.
4. The new string in English, Russian and Thai in the profiles' dictionary (`tests/profiles-i18n.test.ts` checks that they match).
5. A step in the journey `project-backups.mjs`: import a file that asks for online; the line shows, the data-mode button reads offline, and no request goes to any of the four hosts.

**Done when** no imported file can take the app online without the user pressing the button. Storage work: a second agent reviews it.

### AF-5 — buttons named by their visible word (M-LAUNCH-089)

**Finding.** `src/main.ts:1561` copies `title` onto `aria-label` for every element with `data-i18n-title` (17 in `index.html`). Buttons with a visible word get a name that lacks it: `#btn-cinematic` ("Cinematic" against "Let the camera programme choose the view at every phase…") fails in all three languages, `#btn-abort` in English and Russian, `#btn-live` in Russian and Thai. That is WCAG 2.5.3 (level A): a voice-control user cannot say the word on the button. `#btn-jump` already does it right with `aria-labelledby` (`index.html:214-217`).

1. Sort the 17 elements into three kinds: icon only; with a name of their own (`data-i18n-aria-label` or `aria-labelledby`); with a visible word (`#btn-cinematic`, `#btn-live`, `#btn-abort`).
2. Find out whether a button's word is hidden by CSS on a short or narrow screen (`data-short`, `bindControls` in `main.ts`). A word hidden with `display: none` leaves the button with no name once the copy stops; such a button takes `aria-labelledby` as `#btn-jump` does.
3. Failing tests: a Node test over `index.html` and the three dictionaries, that no element with a visible word takes its name from the title; a step in the journey `bench-a11y.mjs` reading the accessible names of the three buttons in the three languages.
4. The fix at `:1561`: copy for icon-only buttons and `#warp-select` only; remove `aria-label` from the others. The `title` stays as the tooltip and becomes the description.

**Done when** each button with a visible word carries that word in its name in all three languages, and no button is left without a name. Accessible names change: shown to the owner before merging.

### AF-6 — keys and the context they are pressed in (M-LAUNCH-090)

**Finding.** Three listeners do not ask where the user is.

- `App.onKey()` (`src/main.ts:1455`) returns for two dialogs only (`aboutDialog`, `cameraDialog`). In the launch section, with the Work, Profile, Data or Lifetime dialog open, `1` to `4`, `H`, `D`, `,`, `.` and the arrows drive the camera and the timeline behind it. Orbit, Build and Structure have their own guards (`closest('dialog')`), and `HelpDialog` stops its own keys (`src/ui/help.ts:23`).
- `ToruControls` listens in the capture phase (`src/ui/toru-controls.ts:40`) and is guarded by `host.hidden || !manual || !live` (`:163`). `update()` does not run while `mode` is home or watch (`main.ts:2316`), and Orbit, Build and Structure are mode home, so the panel is never hidden there: `w`, `s`, `x` and the arrows are swallowed on those pages. No thruster fires there (`main.ts:583-585` drops the command outside Engineer); it does fire under a modal or the lessons page opened over an Engineer flight.
- `SectionNav` closes its menu on Escape without `preventDefault()` (`src/ui/section-nav.ts:50`), and `LessonMode` closes the lessons page on an Escape that is not prevented (`lesson-mode.ts:269-271`): one Escape closes both.

1. A new journey `tests/browser/journeys/keys-behind-dialogs.mjs`, failing today: in Explore, open each of `#btn-work`, `#btn-profile`, `#btn-data-mode`, `#btn-orbit-lifetime`, press `2`, `.`, `ArrowRight`, `h`; through `window.orbitlab` the camera, the warp, the time and the play state are unchanged.
2. `main.ts:1455`: return when `document.querySelector('dialog:modal')` finds one. It must be `:modal`: `src/render/webgl-renderer.ts:19` has a `<dialog>` that is not modal.
3. The TORU condition as a pure function, for example `toruKeysActive({ mode, section, lessonsPage, modalOpen })`, with a Node test: true only in Engineer, in the launch section, with no lessons page and no modal open.
4. `ToruControls` takes that predicate through its constructor (`main.ts:583`) and asks it first in `key()`; `isContentEditable` joins the exemption for INPUT, SELECT and TEXTAREA.
5. `section-nav.ts:50`: `e.preventDefault()` when the Escape closes the menu. `stopPropagation()` would do nothing: both listen on `document`.
6. Journey steps: lessons page open, section menu open, Escape closes the menu and the page stays; the arrow keys work on the Orbit page after TORU was left in manual.

**Done when** the journey passes and `HelpDialog` behaves as before.

### AF-7 — a failed chunk load leaves no dead control (M-LEARNING-077, M-ORBIT-070)

**Finding.** `loadAssessment()` (`src/ui/lessons/lesson-mode.ts:1482`) and `loadSolarDaily()` (`src/physics/propagator/activity.ts:110`) keep their import promise with `??=`: after one failed load every later call gets the same rejected promise. `loadAssessment()` has five callers (`:1552, 1750, 1765, 1801, 1830`), all launched with `void` and none with a catch. In `src/ui/orbit/sky-panel.ts` `await this.sun()` stands outside the `try` at `:976`, `:1001` and `:1021`; when it rejects, the slot stays at running, and the NAPA and case-study buttons are hidden while running, so they are stuck until the page is loaded again. The re-entry run recovers through its Stop button.

1. **An experiment first, which decides the fix.** In Playwright, `page.route` refuses the chunk once; call again; does the second `import()` make a new request? The code disagrees with itself: `src/ui/structure/text.ts` says a browser keeps a module's failed fetch for the life of the page, `src/i18n/loader.ts` says a failed load can be tried again. Write the result into the report, for each engine the browser suite runs.
2. If the second import fetches again: a `.catch()` at both places that clears the kept promise and rethrows.
3. If it does not (owner, 2026-11-29, the recommended option): a "could not load" line with a button that loads the page again, in place of a control that does nothing.
4. The five callers of `loadAssessment()` go through one helper that catches and shows the notice `loadInstructorPage()` shows; no rejection is left unhandled.
5. `await this.sun()` moves inside the `try` in `runReentry`, `runNapaCase` and `runCaseStudy`, so the slot leaves running with a reason.
6. A journey after `fx3-catalogue-retry.mjs`: refuse the `solar-daily` chunk once, press run, the error shows and the button is back; the same for `assessment-view`.

**Done when** one failed load leaves the user able to go on, and the console shows no unhandled rejection.

### AF-8 — results that cannot be used are not shown as results (M-PHYSICS-086, M-ORBIT-071)

Two parts, one PR each if that is easier to review.

**Monte Carlo (M-PHYSICS-086).** `src/physics/monte-carlo-job.ts:88-98`: a worker's `onerror` records its run as lost and spawns a fresh worker, with no cap. Measured: 50 runs with every worker failing give 50 workers, state `done`, 50 runs lost and no `job.error`. It needs the worker chunk to fail to load (a stale deploy, a content policy).

1. A failing test in `tests/monte-carlo-job-failures.test.ts`: every worker fails before it has sent anything; the state is `failed`, `job.error` is set, and no more workers are made than the cap allows. The existing test (one worker dies and the set flies on) still passes.
2. Count workers that die in a row without ever having answered; any worker's result sets the count to zero; at three, call `workerLost()` (it exists and ends the set as `failed`).
3. `src/ui/monte-carlo.ts:402` already shows the state and `job.error`; check the text.

**Conjunction data message (M-ORBIT-071).** `src/orbit/cdm.ts:83` takes `COMMENT HBR` as any number, and the covariance is checked only for finite numbers (`:93-106`); `collisionProbability` (`src/orbit/conjunction.ts:230-238`) returns `pc = NaN` when the relative velocity is zero or the projected covariance has `det <= 0`. Screening's own sigma tables are positive; a CDM the user loads is not held to that.

4. Failing tests in `tests/cdm.test.ts`: an HBR that is not a positive number is ignored; a covariance that is not positive definite gives a `CdmError` naming the object.
5. Failing tests in `tests/conjunction.test.ts`: zero relative velocity and a zero covariance do not give NaN.
6. `cdm.ts` checks at parse; `collisionProbability` returns `null` where the model does not apply. Its four call sites (`cdm.ts:134`, `screening.ts:134`, `worksheets/cases.ts:109-110`) take the `null` and say "cannot be computed" with the reason (a new string in three languages).

**Done when** every value computed today is the same to the last digit (the existing expectations of `tests/conjunction.test.ts` unchanged) and no NaN can reach the screen. A second agent reviews the Monte Carlo part.

### AF-9 — a mission link has a size limit (M-PLATFORM-086)

**Finding.** `decodeJsonParam()` (`src/config/mission-file.ts:378-385`) inflates `?m=z…` with no limit on the parameter or on the output; raw deflate can expand about a thousand times. A made-up link can stall or exhaust the tab of the person who opens it, and nothing else. `?scenario=` uses the same function but is not decoded today (`TEACHER_TOOLS` is false, `src/ui/held.ts:9`).

1. Measure the longest mission link the app can make, to set the input limit. A scenario link is offered up to 8,000 characters (`SCENARIO_LINK_MAX`). Proposed: 16,000 characters in, 1 MB out.
2. Failing tests in `tests/mission-file.test.ts`: a parameter over the limit is refused before any inflation; a short parameter that inflates past 1 MB (5 MB of zeros deflate to about 5 kB) is refused; the largest real mission and a scenario of 8,000 characters still decode.
3. The fix: check the length; read the `DecompressionStream` through a reader, add up the bytes, `cancel()` and throw past the limit. `pipe()` stays for compression.
4. The caller (`main.ts:1198`) already catches and reports an unusable link; a short journey confirms that an over-limit link opens the app with that message.

**Done when** an over-limit link is refused in a fraction of a second without the memory growing, and every link that works today still works.

## 4. Smaller fixes, not placed

Confirmed and small; none is a package yet. Each would be a short PR of its own after the nine, on the owner's word.

| What | The fix | Note |
|---|---|---|
| WebMCP is loaded for everyone (F1) | A dynamic import at `src/main.ts:2880` when `modelContext` exists, in place of the static one at `:101` | Saves 69 kB raw, 22 kB gzip (two builds compared). The `index-*.js` ceiling then comes down |
| The glow governor measures frames that were not drawn (C2a) | Add "the scene is not covered and not in map mode" to `measuring` at `main.ts:2214` | Covers `skyGovernor` too. D-43 asks for a notice with a one-tap undo when the app lowers the glow itself: check that it exists |
| `LifetimeDialog` keeps its language while open (C5f) | One line in `applyLanguage()`, as for the other dialogs (`main.ts:1566-1569`) | Hardly reachable |
| The expression checker sees `constructor` (A7a) | `Object.hasOwn` at `src/lessons/assessment/expression.ts:100,109` | No code runs; a guard |
| Uploads have no size limit (A7e) | Check `file.size` at `src/ui/mission-share.ts:187` and `src/ui/compare.ts:75` | Two more sites are behind `TEACHER_TOOLS` |
| Every engine cue starts at the same place in the noise (E5d) | The offset at `src/audio/engine-sound.ts:349` | Sound only |

## 5. Asked and not answered

**The last step of `meanElements`** (`src/physics/propagator/propagate.ts:266-272`): `Math.max(60, …)` is applied after `Math.min(STEP_MAX, o.duration - t)`, so with drag on the last sample can lie up to 60 s past `o.duration` (measured: 30 s asked, last sample at 60 s; 3 of 400 durations at 300 km and 14 at 220 km, at most 59.2 s). Swapping the order is right and moves numbers, so it belongs to the physics track's rules. The options: (ก) fix it and let the baselines move, with the track's re-record table; (ข) record it as a known limitation. Also there: a NaN in the Cowell step ends the loop silently with `lifetime: null` (reachable only with non-finite input). Asked in chat on 2026-11-29; not answered. It is not one of the nine.

## 6. What this plan does not do, and why

From the report's own proposals:

- **Load only the language in use on a first visit (F2):** against M-PLATFORM-031, which loads all three until the service worker's cache holds them, so that a switch works offline.
- **Compress the anatomy pages' mesh data (F3):** it is gzip+base64 already; the 2 to 3 MB target cannot be reached by compression, and the pages are the owner's own files with recorded hashes.
- **A 0.5 s floor on the Cowell step (B3a):** changes results wherever a smaller step is used today; the endless loop could not be reproduced (drag up to 10⁶ m²/kg).
- **Changes to `lambert()` (B4):** it already returns null when it does not converge.
- **Clamp the MSAA `samples` (E3):** three.js does.
- **`sandbox` on the anatomy frame (A4c):** breaks `whenBuilt()`, which reads `contentDocument`; it needs the postMessage rewrite first.
- **`requestAnimationFrame` inside the ResizeObserver callbacks (C5e):** shows one frame of the layout before it fits.
- **A cache fallback on any HTTP error (A3c):** would hide the 403 and 429 the data provider backs off on; a fallback for 5xx alone would be a package of its own.

Already rows of the register, to be done by their own packages: the content policy meta tag (M-PLATFORM-027), `--dim` contrast (M-LAUNCH-051), the skip link (M-LAUNCH-055), the worker jobs' abort contract (M-ORBIT-005, M-PLATFORM-035), FSAL in the Cowell propagator (M-PHYSICS-010), the hyperbolic Kepler fallback (M-PHYSICS-026, PF-15), the daily update toast (M-PLATFORM-022). Owner decisions that stand: `https:` images in projects and the CSV guard's characters (D-45); no gzip or brotli ceilings (2026-10-26).

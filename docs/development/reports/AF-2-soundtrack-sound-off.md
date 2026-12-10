# AF-2 — the soundtrack is fetched only once the sound is on / ไฟล์เสียงประกอบโหลดเมื่อเปิดเสียงเท่านั้น

Package AF-2 of the audit fixes ([plan/AF-audit-fixes.md](../plan/AF-audit-fixes.md) §3), outside the waves.

```yaml
package: AF-2
step: 1
branch: claude/a-af2-s1
family: AF
wave: outside waves
lane: A (+I)
items: [M-LAUNCH-088]
change_kind: bug-fix
execution_authorized: true
owner_authorization: {date: 2026-11-29, quote: "ลงทะเบียนแยกเป็นงานแก้ นอก wave เมื่อทำเสร็จจึงค่อยกลับไปทำงานตาม wave ต่อ", scope: "AF-1 to AF-9 (DECISIONS, Decided 2026-11-29, the audit fixes)"}
base_sha_verified_on: {sha: 0dc3a34, date: 2026-11-29, recheck: "SoundtrackPlayer.set() makes the element with preload 'auto' and assigns src without reading the sound setting; loadSoundtrack keeps a dropped user track's blob URL — present"}
failing_before_fix: [unit "a launch with the sound off assigns no source, however long it flies", journey af2-soundtrack-sound-off "the broadcast was requested with the sound off"]
reviewers: [owner]
report: docs/development/reports/AF-2-soundtrack-sound-off.md
```

## The defect, on `0dc3a34`

No audio element exists at first load. `loadSoundtrack()` (`src/main.ts`) runs from `startWatch()` and from the soundtrack panel only. But `SoundtrackPlayer.set()` (`src/audio/soundtrack.ts`) made the element with `preload = 'auto'` and assigned `src` without looking at the sound setting, so starting the Soyuz MS-27 launch in Watch downloaded `audio/soyuz-ms-27-nasa.mp3` (3,600,821 bytes) with the sound off, which is how a first visit has it. D-7 kept the file out of the precache so that nobody pays for it before hearing it.

Also (C5a of the audit): when another flight started while a user's own recording was being read from IndexedDB, `loadSoundtrack()` dropped the track but kept its blob URL for the page's life.

## The fix

- `SoundtrackPlayer` takes the element's maker through its constructor (default `() => new Audio()`), so a test can pass a fake.
- `set()` only remembers the track (and, as before, revokes the previous user recording's URL, and pauses on `null`).
- `update()` returns at once without a track; with the sound off it pauses an element that exists and makes none; with the sound on it makes the element (`preload = 'auto'`) and assigns `src` when the URL it last gave is not the track's. It keeps that URL itself, because `el.src` reads back absolute.
- `loadSoundtrack()`: a user recording dropped because the flight changed has its blob URL revoked.

Accepted in the plan: turning the sound on in mid-flight starts the recording later than before, by the time the file takes to load.

## Tests

`tests/audio.test.ts`, new block "the broadcast is fetched only once the sound is on (AF-2, M-LAUNCH-088)", with a fake element:

- a launch with the sound off assigns no source, however long it flies — **failed before the fix** (`expected [ 'audio/soyuz-ms-27-nasa.mp3' ] to deeply equal []`);
- turning the sound on assigns the source once, and the recording plays;
- a new track while the sound is on changes the source; `set(null)` pauses;
- `soundtrackAction` plays before the recording has said how long it is (`duration` NaN) — there was no such test; it passes on the old code too.

After the fix: `tests/audio.test.ts` 33 of 33; with `soundtrack-panel`, `soundtrack-storage`, `watch-logic` and `repo-hygiene`, 72 of 72.

New journey `tests/browser/journeys/af2-soundtrack-sound-off.mjs` (service worker blocked, so every request is seen): Watch, sound off, the Soyuz MS-27 launch picked, 8 s of flight: no request for the MP3; the sound button pressed: one request, and `soundtrack.sounding` becomes true.

- With the fix: passed (29.0 s), "requests with the sound off 0", "requests with the sound on 1 playing true".
- Without the fix (same journey, build of the old player): failed, "the broadcast was requested with the sound off".

Its seconds entry in `tests/browser/shard-seconds.json` is 120, half its `timeoutMs`, as the file's notes ask until CI has timed it; `shard.test.mjs` 5 of 5.

## Checks

- `npm run typecheck`: clean. `npm run build`: built. `npm run budget`: ok, no ceiling changed (`index-*.js` 2109.3 of 2151.5 kB).
- No physics, stored data or string changed.

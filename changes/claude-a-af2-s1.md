## CHANGELOG

- Watch (AF-2, M-LAUNCH-088): the Soyuz MS-27 broadcast (3.6 MB) is no longer downloaded while the sound is off; it is fetched when the sound is turned on. A user's own recording dropped because another flight started is let go at once.

## PROGRESS

| AF-2 (M-LAUNCH-088, outside waves) | Merged, waiting for publish (PR #281, CI run 46308658483 on `ce10864c`) | `src/audio/soundtrack.ts`: `SoundtrackPlayer.set()` only remembers the track; `update()` makes the element and assigns `src` only with the sound on; the element's maker comes through the constructor. `src/main.ts` `loadSoundtrack()`: a dropped user recording's blob URL is revoked. Unit: `tests/audio.test.ts` 4 new cases, 1 failing before the fix, 33 of 33 after. New journey `af2-soundtrack-sound-off`: no MP3 request with the sound off, one when it is turned on and the recording plays; failed without the fix, passed with it (29.0 s). Typecheck, build, budget clean; no ceiling changed | [report](reports/AF-2-soundtrack-sound-off.md) |

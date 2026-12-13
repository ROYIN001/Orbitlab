# S20 Phase 3B • OE-2 in Orbit → Sky

**Authorization, 13 December 2026** — “เริ่มงาน 3B ได้เลย”. The first
[3B tool](../plan/S20-phase3.md#3b-the-tools-on-the-page) follows the
three-language Sky proposal. [Owner decisions](../../DECISIONS.md#s20-phase-3b-oe-2-13-december-2026)
also cover D-38 and independent review for each PR.

## What learners see

At Engineer level, open the viewer beside the selected object's TEME data.
The viewer freezes one Sky reading, including the element epoch, age, source,
time and Earth orientation quality. Switching frames changes the position
and velocity table. The WGS 84 point and all four clocks stay fixed until
the learner requests a fresh reading. Closing the dialog cancels the job.

The input comes from Sky's existing SGP4 or SDP4 result at its full Julian
date. The 3A functions supply GCRF, EME2000, TEME, ITRF and the geodetic
coordinates, with UTC, UT1, TAI and TT. Clock digits are for comparing scales.
The view adds no propagation or grading rule. No source data, default
calculations, saved work, lessons, answer keys or scientific reference fixtures change.

## Size and review

The owner answered “อนุมัติย่อตารางและแบ่ง 3 kB ตามที่เสนอ (แนะนำ)”.
D-38 transfers 3 kB from other chunks to the Orbit tools worker. Its proposed
2,702 bytes became 2,690 bytes after review. The build stores integer
differences for three daily columns in the compiled Earth orientation module.
Each value must round-trip exactly. Unsupported precision or format keeps the
original module. The public JSON is unchanged.

| Vite build with committed data, decimal kB | 48dcf3dd | OE-2 | Limit after |
|---|---:|---:|---:|
| Initial load including HTML | 3,949.2 | 3,912.3 | No increase |
| Initial gzip | 1,219.6 | 1,209.4 | |
| Initial Brotli | 1,002.1 | 998.7 | |
| Orbit tools worker | — | 2.690 | 3 |
| Other chunks | 2,385.4 | 2,359.2 | 2,412 |
| Precached code | 11,333.0 | 11,312.5 | 11,362 |
| Entire precache | 12,451.8 | 12,431.3 | 12,706 |

**D-25 scope.** The 477 changed lines under `src` include 139 lines of
strings and CSS. The packing, retry support and Vite plugin take another 61 lines. Keeping
these together lets the journey exercise the dialog, source capture and worker
as shipped, and lets reviewers check the first-load reduction and numerical
identity against the same base.

## Checks

- The unit checks exercise the existing 3A reference bounds and the exact
  digits displayed from 3A. In the example, Orekit and IAU 2000B round the
  ITRF Z coordinate to different last digits (−106.0935 and −106.0934 km).
  The view displays the 3A result. No scientific threshold changes.
- The browser journey uses English at 1,024 px, Thai at 1,280 px and Russian
  offline at 320 px. It checks the four frames with one conversion, frozen
  time and point, refresh with the selected frame, keyboard focus, closing
  and horizontal fit. It holds two module requests and lets a third succeed,
  then checks that the late responses have no effect. It also checks
  overlapping refreshes, retrying the original reading, closing with a job
  pending, and changing language or data source. Worker tests cover abort,
  invalid replies and failed loads.
  Chromium 153 receives `messageerror` through an event listener. Attaching
  a function to `Worker.onmessageerror` alone missed the simulated failure.
- [T-1 with W-L data](../../../tests/browser/t1/README.md#after-w-l-with-committed-data-oe-2)
  compares both builds on three pinned snapshots. The original historical
  condition fails on the 2B base because the archived file now gives six
  differences. The separate W-L comparison also checks the current file.
  It requires both complete replies and all original verdicts.
- Evidence for the exact PR revision belongs with the PR checks, including
  the new D-64 hash and the combined heavy and fleet run. Published builds
  use refreshed data and are checked separately by Pages.


## EO-I18N-1 • PR #317

CI [49160079112](https://github.com/ROYIN001/Orbitlab/actions/runs/49160079112)
caught the omitted translation snapshot. The test ran with
`VITE_ORBITLAB_I18N_DUMP=1` on both revisions below. Removing the three
additions from each of the six dumps gives the original 5,201 entries in
the original order, byte for byte. Only the Sky segment digest changed.
The fixture takes the new 5,204-key snapshot. The test is unchanged.

```diff
--- 48dcf3dd/en.raw.jsonl
+++ b3040335/en.raw.jsonl
@@ -1794,0 +1795,3 @@
+["sky.frames.title","Reference frames and time"]
+["sky.frames.busy","Converting coordinates and time…"]
+["sky.frames.failed","Unable to convert coordinates and time."]
--- 48dcf3dd/en.resolved.jsonl
+++ b3040335/en.resolved.jsonl
@@ -4017,0 +4018,3 @@
+["sky.frames.busy","Converting coordinates and time…"]
+["sky.frames.failed","Unable to convert coordinates and time."]
+["sky.frames.title","Reference frames and time"]
--- 48dcf3dd/th.raw.jsonl
+++ b3040335/th.raw.jsonl
@@ -1794,0 +1795,3 @@
+["sky.frames.title","กรอบอ้างอิงและเวลา"]
+["sky.frames.busy","กำลังแปลงพิกัดและเวลา…"]
+["sky.frames.failed","แปลงพิกัดและเวลาไม่ได้"]
--- 48dcf3dd/th.resolved.jsonl
+++ b3040335/th.resolved.jsonl
@@ -4017,0 +4018,3 @@
+["sky.frames.busy","กำลังแปลงพิกัดและเวลา…"]
+["sky.frames.failed","แปลงพิกัดและเวลาไม่ได้"]
+["sky.frames.title","กรอบอ้างอิงและเวลา"]
--- 48dcf3dd/ru.raw.jsonl
+++ b3040335/ru.raw.jsonl
@@ -1794,0 +1795,3 @@
+["sky.frames.title","Системы отсчёта и время"]
+["sky.frames.busy","Пересчёт координат и времени…"]
+["sky.frames.failed","Не удалось пересчитать координаты и время."]
--- 48dcf3dd/ru.resolved.jsonl
+++ b3040335/ru.resolved.jsonl
@@ -4017,0 +4018,3 @@
+["sky.frames.busy","Пересчёт координат и времени…"]
+["sky.frames.failed","Не удалось пересчитать координаты и время."]
+["sky.frames.title","Системы отсчёта и время"]
```

## Five test timeouts

The owner approved these five changes on 14 December 2026. Each row
reports elapsed milliseconds from [attempt 1](https://github.com/ROYIN001/Orbitlab/actions/runs/49162717968/attempts/1)
and [attempt 2](https://github.com/ROYIN001/Orbitlab/actions/runs/49162717968/attempts/2)
of CI at `d0013210`. Bold numbers exceeded the old timeout. All four files
passed locally under the original limits (78 tests).

| Case | CI 1 | CI 2 | Local | Limit in seconds |
|---|---:|---:|---:|---:|
| Rendezvous, TORU rotation | **5,111** | 3,193 | 2,480 | 5 → 30 |
| Earth turn, local time at 10,000 instants | 3,561 | **5,011** | 2,564 | 5 → 30 |
| Design lessons, satellite lifetime | 3,985 | **5,311** | 2,358 | 5 → 30 |
| Starshine 3 | 52,533 | **67,387** | 40,513 | 60 → 120 |
| ANDE-2 Castor | **64,251** | **84,988** | 42,802 | 60 → 120 |

The seven sphere cases are registered separately in their original order
so the other five retain 60 seconds. Test names, inputs, numerical
assertions, global timeouts and workflow limits stay the same.

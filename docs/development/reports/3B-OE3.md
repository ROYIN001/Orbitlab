# OE-3 • Orbit files in Sky

[Owner decision](../../DECISIONS.md#s20-phase-3b-oe-3-14-december-2026), 14 December 2026.
Base `7fc0949a` (OE-1).

## Using Orbit files

In Orbit → Engineer → Sky choose a satellite and open **Orbit files**.
To export a trajectory, run **Compare orbit predictions** first. Its result
has the same **Orbit files** button. Pick Cowell, Kepler or SGP4 (SDP4 for
deep space). The worker writes the GCRF state vectors from the finished
comparison, with UTC epochs and kilometres and kilometres per second. There
is no second propagation. OEM contains every sample. OPM contains the sample
selected with the time slider. CSV includes the model, settings, element
epoch and data sources. Changing the object, source or comparison settings
clears the previous trajectory. A missing international designator or a
non-ASCII object name prevents KVN export. CSV remains available.

Sky also exports station passes, group overflights and close approaches as
CSV. Only completed, current results with rows are offered. The file uses
the original search window and all rows, including rows outside display
limits and overflight display filters. Station passes use refraction.
If the online catalogue uses bundled groups, exports from those groups use
the bundled date. Screening across both sources records both dates and
the names of the bundled groups. Station coordinates appear in the preview.
Overflights use geometric elevations. Approach distances describe the
calculated trajectories. They cannot establish actual collision risk.

## Formats and privacy

The [3A reader and writer](../../../src/astro/tools/odm.ts) implements a
subset of CCSDS 502.0-B-2 and B-3. Open an OEM or OPM in KVN 2.0 or 3.0
up to 2 MiB. The panel checks the 254-character line length used by the
writer before expanding metadata into CSV. XML and leap-second labels
such as 23:59:60 are unsupported. Orbitlab writes KVN 3.0 and may use 17
significant digits to preserve a value. A strict 16-digit reader may
refuse the file.

The import preview keeps the declared reference frame and time system.
Select one segment to save its vectors as CSV, including acceleration when
present. Covariances, manoeuvres and spacecraft properties are outside this
export. The preview shows selected columns and at most 20 data rows.
The SHA-256 digest identifies the original file bytes.

Local files stay in browser memory. Clearing the imported message, closing
the dialog or reloading releases it. Sky's existing element-file import has
its own lifetime. Results using it require an explicit choice before file
preparation, including when screening a public satellite against a catalogue
that includes local data. The source filename stays out of the export.
The exporter rejects names and designators over 4,096 characters before
repeating those fields across rows.
The app sends no file to a server and saves no file in a profile. A downloaded
copy remains on the user's device. Check the right to share its contents.

## Implementation and size

The lazy panel contains its three languages. The Sky button label ships
with Sky. The shared worker has a static import of the exchange module,
built as a separate chunk. This lets the dictionary audit traverse the whole
graph. The runner terminates a superseded request and clears its download.
D-25 scope exceeds 400 lines to keep the reader, result capture, UI,
translations, size work and end-to-end checks in one usable change.
No solver, data snapshot, dependency, timeout or size ceiling changes.

In generated JavaScript only, encode signed second differences of the
scaled Earth orientation samples with zigzag and printable groups of five
bits. Fall back to the original module on unsupported input. The test checks
both exports refer to the same table and compares every number using
`Object.is`. A separate probe also reproduced the 9,591 committed values,
9,819 values from the deployed snapshot and 12,600 alternating signed values.

| Decimal kB, committed snapshots | Base | OE-3 | Ceiling |
|---|---:|---:|---:|
| Initial including HTML | 3,907.1 | 3,894.1 | |
| Initial gzip | 1,206.6 | 1,206.6 | |
| Initial Brotli | 997.3 | 997.0 | |
| Orbit tools worker | 4.431 | 3.401 | 5 |
| Other chunks | 2,371.0 | 2,398.0 | 2,410 |
| Precached code | 11,326.9 | 11,354.7 | 11,362 |
| Entire precache | 12,445.7 | 12,473.5 | 12,706 |

## Reproducing the checks

Use Node 22.23.3, `npm ci`, `npm run build` and `npm run budget`.
Run `npm test -- tests/oe3.test.ts tests/astro-tools-odm.test.ts`
and `node --test tests/verification/pack-eop.test.mjs`.
With Playwright Chromium 153 run
`node tests/browser/run.mjs oe1-propagation oe2-frames oe3-files`.
The file journey compares all 361 samples in a downloaded OEM to its
reimported CSV, checks OPM selection, rejects a bad file, clears the
download and tests private data consent. The Russian run opens the panel
offline under service worker control at 320 px.

## PR #319

### Independent review

Both independent reviewers accepted D-25. On `0c0035b6` one reviewer
reproduced an incorrect date on a bundled ISS group in a partially online
catalogue. The online date only describes groups obtained online.
`9b02fb09` retains the bundled date separately and includes the fallback
groups and date in freshness checks. Both reviewers passed that revision
subject to automated verification. The second review reproduced export
from an older snapshot, screening across both sources and invalidation on
a change of snapshot.

The scientific checks included all 6,054 states across the three models
for THEOS-2 and THAICOM 8 over seven days and six OPM exports. The build
review checked 153 checksums, 17 dependencies in the service worker cache,
compiled worker imports and all 9,591 Earth orientation samples. The worker
entry was 3,401 bytes. The budgets above are from the stamped build.

### Local evidence on 9b02fb09

- The 23 targeted test files passed all 241 cases. One overflight case
  ran for 5,195 ms alongside a browser run and exceeded 5 s. A separate
  run of all 23 files passed with the same timeout. The verification and
  browser shard tests passed 142 cases.
- Every raw and resolved dictionary dump matched the base byte for byte,
  with 5,205 entries per language. The first implementation put the new
  button title in the shared dictionary and exceeded the Russian chunk
  budget by 28 bytes. The shipped label lives in Sky.
- All three browser journeys passed together in 166.4 s. The file journey
  includes a two-object local catalogue, both group and screening CSVs,
  and a fresh consent choice for each report. A previous run caught a
  duplicate selector for the OE-1 time refresh button. The new button
  uses its own class and the existing journey is unchanged.
- The [T-1 comparison with W-L data](../../../tests/browser/t1/README.md#after-w-l-with-committed-data-oe-2)
  matched all 12 workers, including the two recheck inputs
  `cc2b9830f247` and `4d626af5eff2`. Cancellation, precaching and failed
  loads matched. Monte Carlo took 112.1 s on the base and 107.2 s on
  OE-3 with the unchanged 120 s limit.
- Three cold loads per build reached ready without console errors. The
  base took 7.01–7.91 s with 55 requests and OE-3 took 6.78–6.83 s with
  57 requests on this machine. These runs do not establish device performance.

### D-64

The source hash changed from
`3d2854898f2394669e60bd40e8d63f539b837782869b109e4a808d0c74290071`
to `9365853ffe01e98fb7149fd29a677659977ff5ee60defddd130a6969bbb232b7`.
The exchange code and ODM dependencies now run in the shared worker.
[Combined Heavy and Fleet run](https://github.com/ROYIN001/Orbitlab/actions/runs/49254711891)
targets `9b02fb09`. Reuse requires an identical source hash.

### CI timing

[First CI run](https://github.com/ROYIN001/Orbitlab/actions/runs/49254584099)
on `9b02fb09` recorded two timeouts in
[`d06-satellite-verdict.test.ts`](../../../tests/d06-satellite-verdict.test.ts).
The two Launch checks took 5,389 and 64,955 ms against limits of 5,000 and
60,000 ms. The same file passed all three cases on a local run with one
Vitest worker. Those two cases took 3,487 and 46,454 ms. The tests and
timeouts are unchanged. The final head requires a full CI run.
The first run included all 11,540 unit cases and 28 browser journeys.
All 28 journeys passed. Only the two timeouts above failed.
The fragment names the run before the documentation update, as specified
in [the fragment instructions](../../../changes/README.md).

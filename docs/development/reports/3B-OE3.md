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
| Initial including HTML | 3,907.1 | 3,894.0 | |
| Initial gzip | 1,206.6 | 1,206.6 | |
| Initial Brotli | 997.3 | 997.1 | |
| Orbit tools worker | 4.431 | 3.401 | 5 |
| Other chunks | 2,371.0 | 2,397.6 | 2,410 |
| Precached code | 11,326.9 | 11,354.1 | 11,362 |
| Entire precache | 12,445.7 | 12,472.9 | 12,706 |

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

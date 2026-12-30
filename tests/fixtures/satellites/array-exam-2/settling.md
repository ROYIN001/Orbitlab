# The closed set, settled between two readers

Files read: the sheet (sheet-4.6.md), the closed file (array-set-2.json, SHA-256 403ccc69600840c77f24b3f87b80f7c613c1527e325630a1a2904892eb56c565), the two readers' files. No array power was computed; the calculation and the grader were neither run nor read.

Digests: first/closed-inputs.json is still e9378d778e84b51cf613437c941ddbe61e72bb5c6ef4a146f4890da56fbcda35 and second/closed-inputs.json still a16eae0b33928d2e4319c1861c4667304e67fcd8306b3a6d7489917e95ac1367, as in their closed-inputs.sha256.

Shape: neither reader's file has a word that is not allowed or a string for a number; every quote in both is found word for word in the satellite's own entry.

## Settled cells

"Rounding" means that both readers made the same reading and wrote it with different digits; the less rounded value is kept.

| Satellite | Column | First | Second | Settled | Why |
| --- | --- | --- | --- | --- | --- |
| GOES-13 | areaM2 | 14.697 | 14.6967 | 14.6967 (second) | Rounding: "270.5 cm × 386.8 cm ... 231.1 cm x 183.2 cm". |
| Hispasat 36W-1 | areaM2 | 36.298 | 36.2981 | 36.2981 (second) | Rounding: six "panels with a size of 2730mm (length) x 2216mm (width)". |
| INSAT-4CR | temperatureC | 54 | 49.5 | 49.5 (second), open | The sheet takes "the middle of a range" and ties no temperature to the season of the power; the end-of-life values are "54°C ... 45°C ... 50°C". |
| GOCE | years | 1.667 | 1.6667 | 1.6667 (second) | Rounding: "nominal mission is lasting 20 months". |
| KOMPSAT-2 | areaM2 | 6.547 | 6.5466 | 6.5466 (second) | Rounding: 6 panels, "Solar Array Panel Size : 30.2 inch ×56 inch". |
| Landsat 7 | areaM2 | 17.07 | 17.0704 | 17.0704 (second) | Rounding: "four rigid aluminum honeycomb panels ... 2.27 m (89.3 in) tall and 1.88 m (74 in) wide". |
| SCD-1 | areaM2 | 1.579 | 2.0294 | 1.5792 (first, with the digits of SCD-2), open | Line 5 asks for the area "of the whole side"; the counts of the side are quoted ("1 65 39 Lateral 8 2 62 39"), those of the top face are in no quote. |
| SCD-1 | mount | spinner | null | spinner (first), open | Line 5, "cells round a spinning drum", is the first line that fits "Oito painéis laterais"; cells on the top as well do not undo it, and the line itself says which area to take. |
| SCD-1 | mountLine | 5 | 6 | 5 (first), open | As the mount. |
| SCD-2 | areaM2 | 1.579 | 1.5792 | 1.5792 (second) | Rounding: "25,05 x 62,05 x 0,20 cm nos painéis laterais", 8 x (65 + 62) cells, read as mm because the source prints "Área de cada célula solar = 15 cm2". |
| SNOE | areaM2 | 1.675 | 1.6748 | 1.6748 (second) | Rounding: "24 strings ... seventy-four 2.3 cm x 4.1 cm silicon photovoltaic cells". |
| SAOCOM-1A | watts (graded) | 1900 | 3232 | 3232 (second), open | "In one document a table before prose": "Three solar arrays were generated ... Table 1 shows the mean power at EOL and 70 ◦ C obtained for each case ... 3268 3241 3232" gives a labelled figure to solar arrays, while the prose has "The power generation at EOL (5 years) shall be ...". |
| SAOCOM-1A | light (graded) | mean | sunlight | sunlight (second) | Follows the figure: the table's "mean power" is not called an orbit average; only the prose has "orbital mean value". |
| SCD-1 | leftOut (graded) | null | E3 | null (first), open | Line 5 fits, so E3 does not. |
| Hispasat 36W-1 | depth | 0.75 | null | null (second) | "100 % payload operation; battery max. 75% EOL" does not say depth of discharge; that it is one is the collector's "presumably". |
| Hispasat 36W-1 | depthKind | limit | null | null (second) | As the depth. |
| INTELSAT IV | energyWh | 1080 | null | null (second), open | "two 25-cell nickel-cadmium batteries" and a bare "36" in "17.3 36 48": no quote says whether 36 is for one battery or both, and that is a factor of two. |
| INTELSAT IV | energyBy | cells | null | null (second), open | As the energy. |
| INTELSAT VI | energyWh | 3744 | null | null (second), open | "Cell Capacity, 20°C ... 46.8 ... Cells/Pack ... 16": the number of packs and batteries is in no quote. |
| INTELSAT VI | energyBy | cells | null | null (second), open | As the energy. |
| DEMETER | loadW | null | 90 | null (first), open | "> 90 W total permanent in SSO - 60 W permanent-even during eclipse- for payload" is what the platform can give; no load of the satellite is named. |
| DEMETER | loadBy | null | not said | null (first), open | As the load. |
| SNOE | depthKind | limit | expected | limit (first), open | "An 'at most' ... depth is a `limit`", and the source prints "less than 10%". |

## Both wrong

None. No cell on which both agree is plainly against the text of the sheet, so nothing was changed there. Read again for this, against the closed file: area, area kind, packing, cell, cellBy, mount, regulation, efficiency and years of all 42 satellites, and stage, season, watts and leftOut of all 56 power rows (591 agreeing cells).

Area and power of the same thing, looked at one by one: no graded satellite sets one wing or panel against all. The doubtful ones are UAE-813, INTELSAT IV and IV-A, SAOCOM-1A and Hispasat 36W-1, below.

## Not mended

- KOMPSAT-6, launch: both readers leave it empty and so does the settled file. The shape check still names it ("the launch date is not YYYY-MM-DD, YYYY-MM or YYYY"). The closed file prints no date at all and quotes "KOMPSAT-6 has not been launched yet"; the sheet has no rule for a satellite without a launch and leaves none out for it. A date would have to be invented, so none was written.

## Open

Settled cells the sheet leaves open:

- SAOCOM-1A, power: which of the three sorted arrays is not said by the sheet; the lowest is taken as for seasons (3268 and 3241 W are the others). These are simulated arrays. If the table is refused: 1900 W, orbit average. For the table: the same paper says that the simulations used "112 strings, the maximum number compatible with the available area" and that for "a mean power requirement of 1900 W a minimum of 101 strings are needed", so the 1900 W is not said of the whole 13 m2.
- SCD-1, mount, area and left out: the word "spinning" stands in the collector's description, not in a quote, and there are cells on the top face too. The alternative is line 6, 2.0294 m2, E3.
- INSAT-4CR, temperature: 54 °C is the value of the season and stage of the power.
- INTELSAT IV and INTELSAT VI, energy: 1080 or 2160 Wh, and 3744 Wh, if the numbers outside the quotes count.
- DEMETER, load: 90 W, "not said", if a platform's permanent power counts as a load.
- SNOE, kind of depth: "expected" is possible, as both readers have it for SAOCOM-1A's "under 18%".

Cells on which both agree and which stay, though the sheet can be read otherwise. Those that bear most on the grading stand first:

- SNOE, SCD-1, SCD-2, area: a printed count of cells times a printed cell size. The sheet refuses only an "assumed" cell. If such a product is not a published area, all three are E2.
- Own packing: the same product is not taken as a printed cell area, so INTELSAT IV (0.895), CBERS-4 (0.841), SPOT-5 (0.829), SAC-D (0.790) and SAOCOM-1A (0.758) have none. The two readings pull apart: whoever takes the product as a published area above could also take it here.
- Jason-1, power: "900 watts at end of mission" holds none of the sheet's words, so the encyclopedia's "450 watts (Jason-1) ... at the theoretical end of life" is graded. If "end of mission" counts: 900 W.
- Hispasat 36W-1, power: only the quote of 7222 W holds "EOL" (it joins the sentence over Table 7 with the row). If that sentence labels every row: 6430 W, June. If it labels none: E1. Whether the row is for both wings is not said in the quote; the table is of the "Solar Array".
- TerraSAR-X, mount: "the body-mounted solar array" on "the sun-facing side" is read as the fixed wing of line 3. If only a wing counts: line 6, E3. GOCE (four body panels and two fixed "solar wings") and KOMPSAT-6 (two fixed panels and one "deployable wing") are less in doubt.
- UAE-813, area and power: one page prints "1.4 square meters each that generate approximately 750 W (end of life)" and, elsewhere, "a total area of 1.4 m2. Each array generates approximately 750 W". The labelled sentence is taken whole: 2.8 m2 and 750 W for both.
- ATV, power: "Generated power: ... 3,800 W after 6 months in orbit" does not name the array. If refused: 4800 W, BOL.
- INTELSAT IV and IV-A, power: 2 x (200 + 25) W is given to the main panels; the drum's 20.474 m2 also carries the charge arrays ("An additional 14 watts ... on each panel's charge array", without a label). INTELSAT IV's table ("After 7 Years (W) ... 502", "... 454") does not name the array.
- Meteosat-8, power: 720 W (the agency's page) against 628 W (catalogue entry of a paper on the power system, author not in the file) and 600 W.
- GOES-13, power: 1900 W (databook) against 2077 W (another NASA document); no dates in the file.
- KOMPSAT-2: cells, efficiency, area, cant and regulation are of the institute's preliminary design, the power is of eoPortal's sentence that says "GaAs cell technology". If that sentence gives the cells: E5. The paper prints "MPPT" for one design and "DET/ PPT" for the other.
- KOMPSAT-5, light: the paper prints "1.4 kW average @ EOL", eoPortal "an average on-orbit power of 1.4 kW (EOL)"; by the second it would be "mean".
- Landsat 7, power: an "end of life power requirement"; its sentence does not name the array, the quote opens with it.
- SCD-1 and SCD-2, power: the table's maximum, 76 W at "Aspecto 90 o", before the prose's design minimum of 70 and 72 W.
- Oceansat-2, power: "Power: 1360 W, EOL" follows the entry of the panels.
- SAC-D, season: "the worst-case season" is not named; June by the angle.
- SAOCOM-1A, area: "the available area for the solar array is approximately 13 m2", against eoPortal's 15 m2 wing.
- SPOT-4, area kind: "5 panels (size of 25 m2) covered with solar cells" could be `laid`.
- Regulation: "part of the modules may be short-circuited" (SAC-D, SAOCOM-1A) and "SHUNT" on a slide not said to be of this satellite (CBERS-2B) are read as DET.
- VRSS-1 and DEMETER, cells: "GaInP2/GaAs/Ge" states no number, and "triple junction" is printed only for PARASOL. If either counts, the satellite is graded (1100 W; 200 W).
- INSAT-2E, SAMPEX, HJ-1C (E5): if the power is not the array's, E1. SAR-Lupe (E5): Sun-synchronous is not printed. LAPAN-A3 (E3): if one side "Sun pointing most of the time" is line 1, E5. INTELSAT VI (E2): the area was read by eye off a drawing. These stay left out either way, except INTELSAT VI if the drawing were allowed.
- GOCE, energy (not among the cells read again): 78 Ah (BOL) of eoPortal is used; the technical paper prints "75 Ah battery".

## Left out in the settled table

13 of 42, 29 are graded. E1: AlSat-1. E2: INTELSAT VI. E3: BILSAT-1, LAPAN-A3, SAC-B, SAC-C. E4: none. E5: INSAT-2E, DEMETER, HJ-1C, SAMPEX, SAR-Lupe, VRSS-1, YouthSat.

## Counts

1456 cells compared, 23 differ. Decided for the first reader 7, for the second 16; 7 of the 16 are rounding only, so of the 16 cells that differ in the reading 7 went to the first and 9 to the second. Decided for neither: 0. Both wrong: 0.

| Part | Column | Compared | Differ |
| --- | --- | --- | --- |
| inputs | launch | 42 | 0 |
| inputs | altitudeKm | 42 | 0 |
| inputs | inclinationDeg | 42 | 0 |
| inputs | ltanH | 42 | 0 |
| inputs | ltanBy | 42 | 0 |
| inputs | orbit | 42 | 0 |
| inputs | areaM2 | 42 | 7 |
| inputs | areaKind | 42 | 0 |
| inputs | packing | 42 | 0 |
| inputs | cell | 42 | 0 |
| inputs | cellBy | 42 | 0 |
| inputs | efficiency | 42 | 0 |
| inputs | efficiencyBy | 42 | 0 |
| inputs | temperatureC | 42 | 1 |
| inputs | temperatureBy | 42 | 0 |
| inputs | years | 42 | 1 |
| inputs | yearsBy | 42 | 0 |
| inputs | mount | 42 | 1 |
| inputs | cantDeg | 42 | 0 |
| inputs | mountLine | 42 | 1 |
| inputs | regulation | 42 | 0 |
| powers | stage | 56 | 0 |
| powers | season | 56 | 0 |
| powers | light | 56 | 1 |
| powers | watts | 56 | 1 |
| powers | leftOut | 56 | 1 |
| batteries | loadW | 42 | 1 |
| batteries | loadBy | 42 | 1 |
| batteries | eclipseMin | 42 | 0 |
| batteries | energyWh | 42 | 2 |
| batteries | energyBy | 42 | 2 |
| batteries | depth | 42 | 1 |
| batteries | depthKind | 42 | 2 |
| all | | 1456 | 23 |

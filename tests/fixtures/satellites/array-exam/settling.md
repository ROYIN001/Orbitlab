# Settling of the two readings

The closed file is `array-set.json`, SHA-256 87ef683fc73bad13f897b86de4f24f815436d812d08b7c1aff08e0161d85cff3, as in its SHA256 file. Both `closed-inputs.json` still have the digest in their `closed-inputs.sha256`: first e496cfd9cdfb288279d85730bb62b27894ed3d4f4a4395fbab8fd8207b373a8c, second 8cddb41a64f4e2b74a96424e98c1a70dc240e4e49e85743d2389d23d42b41a4d. The powers and open tables match their digests too.

No array power was computed, and neither the calculation nor the grader was opened. Decisions rest on the quotes in the file and the text of the sheet.

Shape: no reader used a word that is not allowed or a string for a number. In the open tables both leave cells empty whose shape names only words (Sentinel-3: orbit, temperatureBy; Pleiades: orbit, temperatureBy, yearsBy; GSAT-10: areaKind; the first reader also Sentinel-3: cell, cellBy, efficiencyBy). The shape says an empty cell is null, so these are not faults. All quotes of both readers stand word for word in the files they come from.

## Settled cells, closed set

| Satellite | Column | First | Second | Settled | Why |
| --- | --- | --- | --- | --- | --- |
| TRMM | packing | 0.8993 | 0.899 | 0.8993 | Rounding only: 4 x 34 x 68 cells of 17.6 cm2 over 18.1 m2 = 0.89925. Count and cell size are both printed: "Each panel has 34 strings of 68 cells connected in series. The cells are 4.0 x 4.4 x .02 cm". Open, see O1. |
| MSX | packing | 0.8296 | 0.83 | 0.8296 | Rounding only: 8.986 / 10.832 = 0.82956, from "installed 4992 model K6700 cells", nominally 3 x 6 cm. Open, see O1. |
| Hubble, SA3 | packing | 0.7772 | 0.777 | 0.7772 | Rounding only: 28.6 / 36.8 = 0.77717, from "Each of the four solar panels on an SA wing contains 1000 6.5- by 5.5-cm Gallium Arsenide on Germanium solar cells". Open, see O1. |
| COMS-1 | packing | 0.8753 | 0.875 | 0.8753 | Rounding only: 10.6 / 12.11 = 0.87531; the cell area is printed: "A single-winged solar array with 10.6 m2 of GaAs cells". The area under it is open, see O9. |
| SDO | packing | 0.9424 | 0.942 | 0.9424 | Rounding only: 6.22 / 6.6 = 0.94242; the cell area is printed: "cells with a total collection area of 6.22 m2". |
| Terra | watts, second row (BOL, not graded) | 8200 | 7500 | 7500 | The sheet reads "one labelled beginning of life", and only this source has the label: "GaAs/Ge solar array (max of 7.5 kW @ 120 V at BOL)"; the quote of the other is "8200 W at 158 Volts, at standard", a flash test before launch. |

## Settled cells, open set

| Satellite | Column | First | Second | Settled | Why |
| --- | --- | --- | --- | --- | --- |
| Galileo FOC | packing | 0.7172 | 0.717 | 0.7172 | Rounding only: 3.880 / 5.41 = 0.71719, from "\| Wing \| +SA \| E \| 3.880 \|" and "The surface area of each solar array amounts to 5.41 m2". |
| Sentinel-2 | efficiency | 0.28 | 0.27 | 0.28 | No figure for this satellite and no data sheet of the model: the slide names only the family, "(RWG 3G ID2*)", and the project page has two members, "27 % was designed for LEO applications" and "28% was designed for GEO application"; so the sheet's "triple 28.0 %". |
| Sentinel-2 | efficiencyBy | default | published | default | Follows from the cell above. |
| Sentinel-3 | cell | null | triple | null | "GaAs solar array" has no number of junctions, so by the sheet "the launch year decides", and the files allowed print no launch year. Open, see O19. |
| Sentinel-3 | cellBy | null | year | null | Follows: there is no year to decide by. |
| Sentinel-3 | efficiency | null | 0.28 | null | Follows: the default hangs on the type of cell. |
| Sentinel-3 | efficiencyBy | null | default | null | Follows. |
| SMAP | inclinationDeg | 98.1216 | 98.12 | 98.1216 | Rounding only: "Inclination (i) 98.121621 deg". |

## Both wrong

None. Every cell on which both agree for area, area kind, mount, stage, season, watts, leftOut, regulation and efficiency was read again against the closed file, and every derived area was worked out again from its printed factors. None is plainly against the sheet. Those that rest on a choice stand below.

## Open

The settled value is in the tables. The other reading is what the sheet could also give.

One rule was used throughout. Where the readers differ, the sheet's most literal reading was taken. Where they agree and the sheet leaves the cell open, the agreed value stands, because it is not plainly against the sheet, even if a stricter reading exists. The stricter reading would change graded rows in O2, O3, O4, O7 and O10, so those are the ones to look at first.

| No. | Cells | Settled | Other reading | Why open |
| --- | --- | --- | --- | --- |
| O1 | Terra, TRMM, MSX, Hubble SA3: packing | 0.77; 0.8993; 0.8296; 0.7772 | null | No cell area is printed as an area, only a count and a cell size. The sheet refuses "a count of cells times an assumed cell"; these cells are printed, not assumed, so the value stays. |
| O2 | Hubble SA3: launch, cell, efficiency (graded) | 2002, triple, 0.28 | GaAs, 0.18 | Both readers agree. The file has no launch date of the telescope, only "fitted 2002" for these arrays; its other entry has the telescope in orbit from 1993. If "the launch year" means the telescope and not the arrays, the cell is GaAs at 0.18. That is the more literal sense of the words; I left the agreed cell because the sheet has no line for arrays fitted later, so it is not plainly wrong. |
| O3 | ACTS: stage, watts, years (graded) | EOL, 1508 W, 10 years | BOL, 1833 W, 4 years | Both agree. The later quote is "measured 1508 W in the year 2003", with an age but not the words end of life; the earlier has the label "BOL". The sheet's "the year the end-of-life figure is quoted for" allows an age, and the file lists it as end of life. |
| O4 | Hubble SA3: stage (graded) | EOL, 5270 W | E1 | Both agree. The label is an age, "6 years (predicted)" by the file, not the words end of life. |
| O5 | MetOp: cell, efficiency (graded) | triple by year, 0.28 | Si, 0.145 | Both agree. "BSR type solar cells" is no number of junctions, no model and no material; "silicon" is only the file's own reading. |
| O6 | EO-1: cell, efficiency (graded) | Si, 0.15 | dual, 0.22 | Both agree. "Si cells of 15% efficiency and GaAs (cascade) cells of 22% efficiency", shares not given; the sheet has no line for a mixed array. |
| O7 | SMOS, EO-1, MTSAT-1R: watts (graded) | 685 W (mean); 600 W; 2700 W | E1 | Both agree. These quotes do not name the array themselves; the file lists them as its output. TOPEX/Poseidon is different: its quote says "Spacecraft power", so E1 stands (else EOL 2100 W, and BOL 3400 W not graded). |
| O8 | MSX: stage and watts; temperature; mount (graded) | BOL 1200 W; 55 degC; tracking, line 2 | EOL 980 W; 70 degC; oneAxis, line 4, 22:30 | Both agree. The end-of-life "about 900-1060" is the labels of an axis, no figure of the source. 55 is the middle of "various expected array temperatures". The file never says Sun-synchronous. |
| O9 | COMS-1: areaM2, areaKind; watts (graded) | 12.11 panel with packing 0.8753; 2505 W | 10.6 cell, no packing; 2480 W | Both agree. The panel size is printed as dimension lines in a drawing of the 2006 design and typed by hand; the file does not say if "two panels" is printed or counted. Either way the cells are 10.6 m2. The power is the nominal line; the worst-case line has 2480 W in the same season. |
| O10 | Unnamed medium-orbit satellite: areaM2; watts (graded) | 9.385 cell; 2165 W, June | E2; 2000 W, no season | Both agree. A printed count times printed cell sizes, as O1. "No less than 2000 W ... by the end of its 10-year design life" is a requirement in the same paper. |
| O11 | Unnamed medium-orbit satellite: second row (not graded) | BOL 3697.45 W | no row | Both agree. A flash test before launch whose quote has no label, as the 8200 W of Terra; no labelled figure competes with it here, and it is not graded. |
| O12 | RADARSAT-2: mount (graded) | sunSide, line 3 | tracking, line 3 | Both agree. The file gives no mount, but remarks that a later "Sun tracking mode" shows the panels can turn. |
| O13 | GIOVE-A: watts (graded) | 1334 W, June | 600 W, none | Both agree. The table line "700 W at BOL, 600 W at EOL" does not name the array; "power output per wing ... 667 W" does. |
| O14 | GOES I-M: watts (graded) | 1057 W | 1050 W | Both agree. Two agency documents of equal rank, same season; the file prints no date for the data book, so "the latest" cannot be applied. |
| O15 | ALOS and EO-1: areaM2 (graded) | 66; 5.41 | 66 less a boom; 5.25 | Both agree. ALOS: the outline "22 m x 3 m" may include the boom. EO-1: the table of the same page has "5.25 m", no unit of area. |
| O16 | SMOS: areaKind (graded) | panel | laid | Both agree. The size is that of "deployable panels (1.5 m x 0.8 m) covered with silicon cells". |
| O17 | Terra, GOES I-M, unnamed satellite: regulation | DET | not published | Both agree. The words are "sequential shunt unit", "Sequential shunt" and "shunt stages", read as a shunt regulator or switched sections. |
| O18 | SDO (left out, E1) and Hubble SA2 (not graded): areaM2 | 6.6 panel with 0.9424; 71.9 | 6.22 cell; 79.9 | Both agree. SDO: the rule on own packing against the order of documents. Hubble SA2: feet and metres of one table disagree. |
| O19 | Sentinel-3 (open set): cell, efficiency | null | triple, 0.28 | If a launch year from 2002 is supplied, the sheet gives triple and 0.28. Launch, orbit and mount are missing for both readers too, so the row cannot be computed from these files. |
| O20 | SMAP (open set): watts | BOL 2000 W | BOL 1800 W | Both agree. The label "beginning-of-mission output of about 2 kilowatts" stands in the press kit; the later telecom report repeats the number; the older power paper has "beginning of life power of approximately 1.8kW". |
| O21 | Sentinel-2 (open set): cantDeg | 22.5 | null | Both agree. The angle is a dimension the file read in a drawing and calls not quotable. |
| O22 | GSAT-10 (open set): leftOut | E2 | E1 | Both agree. The number of panels is counted in a drawing; its only end-of-life figure is called "On-board power". |

## Counts

| Column | Closed: compared | Closed: differed | Open: compared | Open: differed |
| --- | --- | --- | --- | --- |
| launch | 26 | 0 | 7 | 0 |
| altitudeKm | 26 | 0 | 7 | 0 |
| inclinationDeg | 26 | 0 | 7 | 1 |
| ltanH | 26 | 0 | 7 | 0 |
| ltanBy | 26 | 0 | 7 | 0 |
| orbit | 26 | 0 | 7 | 0 |
| areaM2 | 26 | 0 | 7 | 0 |
| areaKind | 26 | 0 | 7 | 0 |
| packing | 26 | 5 | 7 | 1 |
| cell | 26 | 0 | 7 | 1 |
| cellBy | 26 | 0 | 7 | 1 |
| efficiency | 26 | 0 | 7 | 2 |
| efficiencyBy | 26 | 0 | 7 | 2 |
| temperatureC | 26 | 0 | 7 | 0 |
| temperatureBy | 26 | 0 | 7 | 0 |
| years | 26 | 0 | 7 | 0 |
| yearsBy | 26 | 0 | 7 | 0 |
| mount | 26 | 0 | 7 | 0 |
| cantDeg | 26 | 0 | 7 | 0 |
| mountLine | 26 | 0 | 7 | 0 |
| regulation | 26 | 0 | 7 | 0 |
| stage | 32 | 0 | 9 | 0 |
| season | 32 | 0 | 9 | 0 |
| light | 32 | 0 | 9 | 0 |
| watts | 32 | 1 | 9 | 0 |
| leftOut | 32 | 0 | 9 | 0 |
| battery: loadW | 26 | 0 | 7 | 0 |
| battery: loadBy | 26 | 0 | 7 | 0 |
| battery: eclipseMin | 26 | 0 | 7 | 0 |
| battery: energyWh | 26 | 0 | 7 | 0 |
| battery: energyBy | 26 | 0 | 7 | 0 |
| battery: depth | 26 | 0 | 7 | 0 |
| battery: depthKind | 26 | 0 | 7 | 0 |
| **all** | 888 | 6 | 241 | 8 |

Decided for the first reader: 5 of 6 in the closed set, 8 of 8 in the open set. For the second: 1 and 0. For neither: 0. Seven of the fourteen are differences of rounding only (five closed, two open).

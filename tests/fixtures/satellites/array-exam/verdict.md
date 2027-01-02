# The solar array’s rule on the closed set

- The closed set: array-set.json, SHA-256 87ef683fc73bad13f897b86de4f24f815436d812d08b7c1aff08e0161d85cff3, the one in the brief.
- The table: settled.json, SHA-256 d7863704dc6e36603963ab35fed65bdd0f34bd5389dfa5adc409e64ddbc18125.
- The overlap's list: array-exam-seen.json, SHA-256 8e5fe4466636d6602181cc3381fe8e688bc4d5083a37d097b80adbcc4a7eb868.

## Verdict

- The array is outside class C. The page states what was measured: all cells, mean +23.6 %, 11 of 19 within ±20 %, the largest 136.5 %, root mean square 54.3 %; triple-junction cells, mean +48.4 %, 4 of 10 within ±20 %, the largest 136.5 %, root mean square 71.7 %.
- B5 is not tested: 0 of 0 within ±20 % of the published depth (0 batteries, 4 are needed).
- The battery's class stays as it is, and the page says so: B5 is not tested.

| Bound | Result | n | Measured |
| --- | --- | --- | --- |
| B1 | failed | 10 | mean +48.4 % |
| B2 | failed | 10 | 4 of 10 within ±20 %, the largest 136.5 %, root mean square 71.7 % |
| B3 | failed | 19 | mean +23.6 %; 11 of 19 within ±20 %, the largest 136.5 %, root mean square 54.3 % |
| B4 | failed | 6 | mean packing 0.849 |
| B5 | not tested | 0 | 0 of 0 within ±20 % of the published depth (0 batteries, 4 are needed) |

## Every row

The error is (rule − published) / published. Main is the rule before this topic: I_d 0.77, 0.5 % a year, the full Sun at 1 AU, no packing.

| Satellite | Cells | Area, m² | Mount | Compared on | β, ° | k | I_d | Left | Published, W | Rule, W | Error | Main, W | Main’s error | Counted |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Terra (EOS AM-1) | GaAs, 18.3 % | 45 panel | oneAxis | 1999-02-20 | 26.9 | 0.892 | 0.635 | 0.870 | 5000 EOL | 5644 | +12.9 % | 8416 | +68.3 % | yes |
| Terra (EOS AM-1) | GaAs, 18.3 % | 45 panel | oneAxis | 1 AU, best angle | - | 1.000 | 0.635 | 1.000 | 7500 BOL | 7113 | −5.2 % | 8630 | +15.1 % | not graded |
| TRMM | GaAs (by year), 18.1 % | 18.1 panel | tracking | 1 AU, best angle | - | 1.000 | 0.741 | 1.000 | 3914 BOL | 3305 | −15.6 % | 3433 | −12.3 % | yes |
| MSX (Midcourse Space Experiment) | Si, 14.6 % | 10.83 panel | tracking | 1 AU, best angle | - | 1.000 | 0.660 | 1.000 | 1200 BOL | 1420 | +18.3 % | 1657 | +38.1 % | yes |
| Hubble Space Telescope (third solar arrays (SA3), fitted 2002) | triple (by year), 28.0 % (default) | 36.8 panel | tracking | 2002-07-06 | 46.8 | 1.000 | 0.638 | 0.919 | 5270 EOL | 7949 | +50.8 % | 10478 | +98.8 % | yes |
| Hubble Space Telescope (second solar arrays (SA2), 1993 to 2002) | Si (by year), 14.5 % (default) | 71.9 panel | tracking | 1993-12-21, december | -49.4 | 1.000 | 0.542 | 0.795 | 4600 EOL | 6321 | +37.4 % | 10602 | +130.5 % | not graded |
| COSMO-SkyMed (first generation, each of 4) | triple, 28.0 % (default) | 18.3 unstated | sunSide | 2007-12-20 | -58.7 | 0.854 | 0.607 | 0.927 | 3600 EOL | 3463 | −3.8 % | 5237 | +45.5 % | yes |
| COSMO-SkyMed (first generation, each of 4) | triple, 28.0 % (default) | 18.3 unstated | sunSide | 1 AU, best angle | - | 1.000 | 0.607 | 1.000 | 4000 BOL | 4234 | +5.8 % | 5370 | +34.2 % | not graded |
| EarthCARE | triple, 28.0 % (default) | 21.5 panel | oneAxis | 1 AU, best angle | - | 1.000 | 0.607 | 1.000 | 6000 BOL | 4974 | −17.1 % | 6309 | +5.1 % | yes |
| Envisat | triple (by year), 28.0 % (default) | 70 panel | oneAxis | 2002-02-18 | 34.4 | 0.825 | 0.607 | 0.927 | 6500 EOL | 12678 | +95.0 % | 20032 | +208.2 % | yes |
| MetOp-A/B/C (first generation) | triple (by year), 28.0 % (default) | 40 panel | oneAxis, cant 20° | 2006-08-10 | 33.8 | 0.971 | 0.607 | 0.927 | 3828 EOL | 8103 | +111.7 % | 11447 | +199.0 % | yes |
| SMOS (on the PROTEUS bus) | Si, 14.5 % (default) | 9.6 panel | tracking | 2009-12-20 | -58.1 | 1.000 | 0.542 | 0.892 | 685 EOL mean | 779 | +13.7 % | 1182 | +72.6 % | yes |
| ResourceSat-2 | triple (by year), 28.0 % (default) | 15.12 panel | oneAxis | 2011-02-19 | 27.0 | 0.891 | 0.607 | 0.927 | 1250 EOL | 2956 | +136.5 % | 4327 | +246.1 % | yes |
| ALOS (Daichi) | triple (by year), 28.0 % (default) | 66 panel | oneAxis | 2006-02-20 | 26.9 | 0.892 | 0.607 | 0.947 | 7000 EOL | 13188 | +88.4 % | 19077 | +172.5 % | yes |
| EO-1 (Earth Observing-1) | Si, 15.0 % | 5.41 panel | oneAxis, cant 30° | 2000-06-21 | 20.5 | 0.986 | 0.542 | 0.944 | 600 EOL | 540 | −10.0 % | 844 | +40.7 % | yes |
| RADARSAT-2 | triple (by year), 28.0 % (default) | 13.43 panel | sunSide | 2007-06-23 | 57.9 | 0.848 | 0.607 | 0.912 | 2400 EOL | 2325 | −3.1 % | 3805 | +58.5 % | yes |
| GIOVE-A | Si, 14.5 % (default) | 6.82 panel | tracking | 2005-06-21, june | -32.4 | 1.000 | 0.592 | 0.912 | 1334 EOL | 703 | −47.3 % | 1025 | −23.2 % | yes |
| Unnamed medium-orbit satellite, launched May 2018 (Aerospace 2025, 12, 633) | triple, 30.0 % | 9.385 cell | tracking | 2018-06-21, june | 23.4 | 1.000 | 0.854 | 0.850 | 2165 EOL | 2694 | +24.4 % | 2806 | +29.6 % | seen, no |
| Unnamed medium-orbit satellite, launched May 2018 (Aerospace 2025, 12, 633) | triple, 30.0 % | 9.385 cell | tracking | 1 AU, best angle | - | 1.000 | 0.854 | 0.932 | 3697.45 BOL | 3048 | −17.6 % | 2951 | −20.2 % | not graded |
| ACTS | Si (by year), 14.5 % (default) | 13.38 panel | oneAxis | 1993-09-22, september | 0.0 | 1.000 | 0.595 | 0.665 | 1508 EOL | 1037 | −31.3 % | 1934 | +28.2 % | yes |
| ACTS | Si (by year), 14.5 % (default) | 13.38 panel | oneAxis | 1993-09-22, september | 0.0 | 1.000 | 0.595 | 1.000 | 1833 BOL | 1559 | −14.9 % | 2033 | +10.9 % | not graded |
| GOES I-M (GOES-8 to GOES-12) | Si, 14.5 % (default) | 12.96 panel | oneAxis | 1994-06-21, june | 23.4 | 0.917 | 0.595 | 0.815 | 1057 EOL | 1102 | +4.2 % | 1921 | +81.7 % | yes |
| GOES I-M (GOES-8 to GOES-12) | Si, 14.5 % (default) | 12.96 panel | oneAxis | 1994-09-22, september | 0.1 | 1.000 | 0.595 | 1.000 | 1300 BOL | 1510 | +16.2 % | 1969 | +51.5 % | not graded |
| COMS-1 (Chollian) | triple, 28.0 % (default) | 12.11 panel | oneAxis | 2010-06-21, june | 23.4 | 0.917 | 0.749 | 0.833 | 2505 EOL | 2558 | +2.1 % | 3380 | +34.9 % | yes |
| MTSAT-1R (Himawari-6) | triple (by year), 28.0 % (default) | 18.72 panel | oneAxis | 2005-06-23 | 23.4 | 0.918 | 0.633 | 0.833 | 2700 EOL | 3343 | +23.8 % | 5224 | +93.5 % | yes |
| TDRS, first generation (F1 to F7) | Si (by year), 14.5 % (default) | 29 unstated | oneAxis | 1983-06-23 | 23.4 | 0.918 | 0.595 | 0.665 | 1700 EOL | 2010 | +18.2 % | 4191 | +146.5 % | yes |
| TDRS, first generation (F1 to F7) | Si (by year), 14.5 % (default) | 29 unstated | oneAxis | 1 AU, best angle | - | 1.000 | 0.595 | 1.000 | 2000 BOL | 3404 | +70.2 % | 4407 | +120.3 % | not graded |

Left out before anything was computed: TIMED (E1); Aeolus (ADM-Aeolus) (E1); TOPEX/Poseidon (E1); Solar Dynamics Observatory (SDO) (E1); EnMAP (E3).

Names in the overlap's list that no row has: GPM Core Observatory.

## The counted satellites by group

| Group | n | Mean error | Root mean square, % | Main’s mean | Main’s root mean square, % |
| --- | --- | --- | --- | --- | --- |
| all | 19 | +23.6 % | 54.3 | +84.4 % | 112.7 |
| triple-junction cells | 10 | +48.4 % | 71.7 | +116.2 % | 140.9 |
| triple-junction cells, the type published | 3 | −6.3 % | 10.2 | +28.5 % | 33.2 |
| older cells | 9 | −4.1 % | 22.6 | +49.0 % | 68.9 |
| the default packing | 14 | +27.1 % | 61.3 | +98.2 % | 126.5 |
| their own packing | 5 | +13.7 % | 25.8 | +45.6 % | 58.7 |
| low orbit | 13 | +36.7 % | 63.2 | +95.5 % | 124.6 |
| medium orbit | 1 | −47.3 % | 47.3 | −23.2 % | 23.2 |
| geostationary orbit | 5 | +3.4 % | 19.5 | +77.0 % | 88.2 |

## The end of life over the beginning

Of the figures compared, so with no season the rule’s ratio also holds the day and the angle; then the peak power left and the voltage factor when new.

| Satellite | Season | Published | Rule | Peak power left | Voltage when new |
| --- | --- | --- | --- | --- | --- |
| Terra (EOS AM-1) | none | 0.667 | 0.793 | 0.870 | 1.000 |
| COSMO-SkyMed (first generation, each of 4) | none | 0.900 | 0.818 | 0.927 | 1.000 |
| ACTS | september | 0.823 | 0.665 | 0.665 | 1.000 |
| TDRS, first generation (F1 to F7) | none | 0.850 | 0.591 | 0.665 | 1.000 |

## Packings

| Satellite | Own packing |
| --- | --- |
| Terra (EOS AM-1) | 0.770 |
| TRMM | 0.899 |
| MSX (Midcourse Space Experiment) | 0.830 |
| Hubble Space Telescope (third solar arrays (SA3), fitted 2002) | 0.777 |
| COMS-1 (Chollian) | 0.875 |
| Solar Dynamics Observatory (SDO) | 0.942 |

## Batteries

| Satellite | Depth by the rule | Depth published | Error | Counted |
| --- | --- | --- | --- | --- |
| Terra (EOS AM-1) | - | 0.300 | - | no: no eclipse |
| TRMM | 0.177 | 0.150 | - | no: the load is not said to be in the shadow |
| MSX (Midcourse Space Experiment) | - | 0.400 | - | no: no eclipse |
| TIMED | - | - | - | no: no eclipse, no energy, no depth |
| Hubble Space Telescope (third solar arrays (SA3), fitted 2002) | - | 0.100 | - | no: no eclipse |
| Hubble Space Telescope (second solar arrays (SA2), 1993 to 2002) | - | 0.100 | - | no: no eclipse |
| COSMO-SkyMed (first generation, each of 4) | - | 0.350 | - | no: no load, no eclipse |
| EarthCARE | - | - | - | no: no eclipse, no depth |
| Aeolus (ADM-Aeolus) | - | - | - | no: no eclipse, no energy, no depth |
| Envisat | - | - | - | no: no load, no eclipse, no energy, no depth |
| MetOp-A/B/C (first generation) | - | - | - | no: no eclipse, no energy, no depth |
| SMOS (on the PROTEUS bus) | - | - | - | no: no load, no eclipse, no energy, no depth |
| ResourceSat-2 | - | - | - | no: no load, no eclipse, no energy, no depth |
| TOPEX/Poseidon | - | - | - | no: no load, no eclipse, no energy, no depth |
| ALOS (Daichi) | - | - | - | no: no load, no eclipse, no energy, no depth |
| EO-1 (Earth Observing-1) | - | - | - | no: no eclipse, no energy, no depth |
| RADARSAT-2 | - | - | - | no: no load, no eclipse, no energy, no depth |
| GIOVE-A | - | - | - | no: no eclipse, no depth |
| Unnamed medium-orbit satellite, launched May 2018 (Aerospace 2025, 12, 633) | - | - | - | no: no eclipse, no energy, no depth |
| ACTS | - | 0.384 | - | no: no eclipse |
| GOES I-M (GOES-8 to GOES-12) | 0.661 | 0.600 | - | no: the depth is a limit |
| COMS-1 (Chollian) | - | 0.394 | - | no: no eclipse |
| MTSAT-1R (Himawari-6) | - | - | - | no: no load, no eclipse, no energy, no depth |
| TDRS, first generation (F1 to F7) | - | - | - | no: no load, no eclipse, no depth |
| Solar Dynamics Observatory (SDO) | - | - | - | no: no eclipse, no energy, no depth |
| EnMAP | - | - | - | no: no load, no eclipse, no energy, no depth |


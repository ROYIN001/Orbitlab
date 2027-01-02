# The solar array’s rule on the second closed set

- The second closed set: array-set-2.json, SHA-256 403ccc69600840c77f24b3f87b80f7c613c1527e325630a1a2904892eb56c565, the one in the brief.
- The table: settled.json, SHA-256 833798eb4a73b26d68cdd4f78f24d4de7783ede01634ec426601d857ed235591.
- The overlap's list: seen.json, SHA-256 bbb020b97121e6d9e5bb777650dd046c9163b5c109f0374cdb9af357ad3722aa.

## Verdict

- The array is outside class C. The page states what was measured: all cells, mean −1.7 %, 14 of 26 within ±20 %, the largest 94.9 %, root mean square 28.8 %; triple-junction cells, mean −2.3 %, 6 of 10 within ±20 %, the largest 34.1 %, root mean square 19.2 %.
- B4 is not tested: mean packing 0.776 (2 packings, 3 are needed).
- B5 is not tested: 0 of 0 within ±20 % of the published depth (0 batteries, 4 are needed).
- The battery's class stays as it is, and the page says so: B5 is not tested.

| Bound | Result | n | Measured |
| --- | --- | --- | --- |
| B1 | passed | 10 | mean −2.3 % |
| B2 | failed | 10 | 6 of 10 within ±20 %, the largest 34.1 %, root mean square 19.2 % |
| B3 | failed | 26 | mean −1.7 %; 14 of 26 within ±20 %, the largest 94.9 %, root mean square 28.8 % |
| B4 | not tested | 2 | mean packing 0.776 (2 packings, 3 are needed) |
| B5 | not tested | 0 | 0 of 0 within ±20 % of the published depth (0 batteries, 4 are needed) |

## Every row

The error is (rule − published) / published. Main is the rule before this topic: I_d 0.77, 0.5 % a year, the full Sun at 1 AU, no packing.

| Satellite | Cells | Area, m² | Mount | Compared on | β, ° | k | I_d | Left | Published, W | Rule, W | Error | Main, W | Main’s error | Counted |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GOES-13 | dual, 22.0 % (default) | 14.6967 panel | oneAxis | 2006-06-21, june | 23.4 | 0.917 | 0.633 | 0.882 | 1900 EOL | 2183 | +14.9 % | 3223 | +69.6 % | yes |
| GOES-13 | dual, 22.0 % (default) | 14.6967 panel | oneAxis | 2006-06-21, june | 23.4 | 0.917 | 0.633 | 1.000 | 2313 BOL | 2476 | +7.0 % | 3388 | +46.5 % | not graded |
| Hispasat 36W-1 | triple, 27.9 % | 36.2981 panel | oneAxis | 2017-06-23 | 23.4 | 0.918 | 0.633 | 0.801 | 7222 EOL | 6210 | −14.0 % | 9844 | +36.3 % | yes |
| INSAT-4CR | triple, 27.2 % | 15.494 unstated | oneAxis | 2007-09-22, september | 0.2 | 1.000 | 0.639 | 0.819 | 3300 EOL | 2978 | −9.8 % | 4159 | +26.0 % | yes |
| INTELSAT IV | Si, 14.5 % (default) | 20.474 panel | spinner | 1971-06-24 | 23.4 | 0.292 | 0.681 | 0.751 | 450 EOL | 584 | +29.8 % | 877 | +94.9 % | yes |
| INTELSAT IV-A | Si, 14.5 % (default) | 20.474 panel | spinner | 1976-06-23 | 23.4 | 0.292 | 0.595 | 0.751 | 450 EOL | 511 | +13.4 % | 877 | +94.9 % | yes |
| Meteosat-8 | Si, 14.5 % (default) | 24 panel | spinner | 2002-09-22, september | 0.1 | 0.318 | 0.595 | 0.751 | 720 EOL | 669 | −7.1 % | 1028 | +42.8 % | yes |
| Meteosat-8 | Si, 14.5 % (default) | 24 panel | spinner | 1 AU, best angle | - | 0.318 | 0.595 | 1.000 | 740 BOL | 897 | +21.2 % | 1065 | +43.9 % | not graded |
| ASTRO-H | triple, 28.3 % | 20.96 panel | tracking | 2016-07-05 | 53.4 | 1.000 | 0.607 | 0.947 | 3500 EOL | 4488 | +28.2 % | 6123 | +75.0 % | yes |
| ATV | Si, 14.5 % (default) | 33.6 panel | tracking | 2015-07-07 | 7.3 | 1.000 | 0.542 | 0.981 | 3800 EOL | 3412 | −10.2 % | 5093 | +34.0 % | yes |
| ATV | Si, 14.5 % (default) | 33.6 panel | tracking | 1 AU, best angle | - | 1.000 | 0.542 | 1.000 | 4800 BOL | 3595 | −25.1 % | 5106 | +6.4 % | not graded |
| CBERS-2B | Si, 14.5 % (default) | 16.64 panel | oneAxis | 2008-02-19 | 27.0 | 0.891 | 0.542 | 0.926 | 1100 EOL | 1504 | +36.7 % | 2503 | +127.6 % | yes |
| CBERS-2B | Si, 14.5 % (default) | 16.64 panel | oneAxis | 1 AU, best angle | - | 1.000 | 0.542 | 1.000 | 1500 BOL | 1780 | +18.7 % | 2529 | +68.6 % | not graded |
| CBERS-4 | triple, 28.0 % (default) | 13.589 panel | oneAxis | 2015-02-20 | 26.9 | 0.891 | 0.568 | 0.947 | 2700 EOL | 2542 | −5.9 % | 3928 | +45.5 % | yes |
| CBERS-4 | triple, 28.0 % (default) | 13.589 panel | oneAxis | 1 AU, best angle | - | 1.000 | 0.568 | 0.980 | 2941 BOL | 2885 | −1.9 % | 3987 | +35.6 % | not graded |
| Compton Gamma Ray Observatory | Si, 14.5 % (default) | 36.79 unstated | tracking | 1991-07-07 | 6.6 | 1.000 | 0.542 | 0.826 | 3980 EOL | 3146 | −21.0 % | 5452 | +37.0 % | yes |
| Compton Gamma Ray Observatory | Si, 14.5 % (default) | 36.79 unstated | tracking | 1 AU, best angle | - | 1.000 | 0.542 | 1.000 | 4300 BOL | 3937 | −8.5 % | 5590 | +30.0 % | not graded |
| GOCE | triple, 28.0 % (default) | 9 unstated | sunSide | 2009-06-23 | 60.0 | 0.866 | 0.607 | 0.954 | 1600 EOL | 1666 | +4.1 % | 2619 | +63.7 % | seen, no |
| Jason-1 | Si, 14.5 % (default) | 9.5 panel | tracking | 2002-07-06 | 12.0 | 1.000 | 0.542 | 0.892 | 450 EOL | 877 | +94.9 % | 1422 | +216.0 % | yes |
| KOMPSAT-2 | Si, 14.6 % | 6.5466 panel | oneAxis, cant 17.5° | 2007-07-10 | -20.4 | 0.999 | 0.542 | 0.892 | 955 EOL | 608 | −36.4 % | 987 | +3.3 % | yes |
| KOMPSAT-5 | triple, 27.5 % | 8.29 panel | tracking | 2014-07-04 | -74.7 | 1.000 | 0.675 | 0.927 | 1400 EOL | 1878 | +34.1 % | 2330 | +66.4 % | yes |
| KOMPSAT-5 | triple, 27.5 % | 8.29 panel | tracking | 1 AU, best angle | - | 1.000 | 0.675 | 1.000 | 1800 BOL | 2095 | +16.4 % | 2389 | +32.7 % | not graded |
| Landsat 7 | Si, 14.5 % (default) | 17.0704 panel | oneAxis | 2000-02-19 | 32.5 | 0.844 | 0.542 | 0.765 | 1658 EOL | 1207 | −27.2 % | 2505 | +51.1 % | yes |
| Oceansat-2 | Si, 14.5 % (default) | 15.12 panel | oneAxis | 2010-07-09 | -4.3 | 0.997 | 0.542 | 0.826 | 1360 EOL | 1289 | −5.2 % | 2241 | +64.8 % | yes |
| SAC-D | triple, 27.5 % | 9 unstated | sunSide | 2011-06-23 | 58.5 | 0.853 | 0.610 | 0.947 | 1600 EOL | 1607 | +0.4 % | 2555 | +59.7 % | yes |
| SAC-D | triple, 27.5 % | 9 unstated | sunSide | 1 AU, best angle | - | 1.000 | 0.610 | 0.980 | 1600 BOL | 2014 | +25.9 % | 2594 | +62.1 % | not graded |
| SAOCOM-1A | triple, 27.5 % | 13 unstated | sunSide | 2018-12-18 | -58.5 | 0.853 | 0.607 | 0.927 | 3232 EOL | 2410 | −25.4 % | 3654 | +13.0 % | yes |
| SARAL | triple, 28.0 % (default) | 3.88 panel | tracking | 2013-07-06 | -75.9 | 1.000 | 0.607 | 0.927 | 850 EOL | 805 | −5.3 % | 1110 | +30.6 % | yes |
| SCD-1 | Si, 14.9 % | 1.5792 cell | spinner | 1993-07-03 | 48.0 | 0.213 | 0.733 | 0.963 | 76 EOL | 47 | −38.6 % | 72 | −5.6 % | yes |
| SCD-1 | Si, 14.9 % | 1.5792 cell | spinner | 1 AU, best angle | - | 0.318 | 0.733 | 1.000 | 88 BOL | 75 | −15.0 % | 72 | −18.0 % | not graded |
| SCD-2 | Si, 14.9 % | 1.5792 cell | spinner | 1999-07-10 | 47.3 | 0.216 | 0.733 | 0.926 | 76 EOL | 45 | −40.1 % | 71 | −6.0 % | yes |
| SCD-2 | Si, 14.9 % | 1.5792 cell | spinner | 1 AU, best angle | - | 0.318 | 0.733 | 1.000 | 90 BOL | 75 | −16.8 % | 72 | −19.9 % | not graded |
| Sentinel-1A | triple, 28.0 % (default) | 34.456 unstated | sunSide | 2014-06-23 | 58.4 | 0.852 | 0.607 | 0.910 | 5900 EOL | 5983 | +1.4 % | 9750 | +65.2 % | yes |
| SNOE | Si, 14.5 % (default) | 1.6748 cell | spinner | 1998-07-19 | -25.1 | 0.288 | 0.733 | 0.963 | 42 EOL mean | 42 | −0.6 % | 47 | +13.0 % | yes |
| SPOT-4 | Si, 14.5 % (default) | 25 panel | oneAxis | 1999-02-19 | 27.0 | 0.891 | 0.542 | 0.826 | 2100 EOL | 2014 | −4.1 % | 3705 | +76.4 % | yes |
| SPOT-5 | Si, 14.5 % (default) | 25 panel | oneAxis | 2003-02-19 | 27.0 | 0.891 | 0.542 | 0.795 | 2400 EOL | 1939 | −19.2 % | 3686 | +53.6 % | yes |
| TerraSAR-X | triple, 28.0 % (default) | 5.25 unstated | sunSide | 2007-06-23 | 59.1 | 0.858 | 0.607 | 0.927 | 800 EOL mean | 714 | −10.7 % | 1148 | +43.5 % | seen, no |
| UAE-813 | triple, 28.0 % (default) | 2.8 unstated | oneAxis | 2026-08-07 | 20.4 | 0.937 | 0.607 | 0.927 | 750 EOL | 547 | −27.1 % | 801 | +6.8 % | yes |

Left out before anything was computed: INSAT-2E (E5); INTELSAT VI (E2); AlSat-1 (E1); BILSAT-1 (E3); DEMETER (E5); HJ-1C (E5); KOMPSAT-6 (E0); LAPAN-A3 (E3); SAC-B (E3); SAC-C (E3); SAMPEX (E5); SAR-Lupe (E5); VRSS-1 (E5); YouthSat (E5).

## The counted satellites by group

| Group | n | Mean error | Root mean square, % | Main’s mean | Main’s root mean square, % |
| --- | --- | --- | --- | --- | --- |
| all | 26 | −1.7 % | 28.8 | +53.5 % | 70.4 |
| triple-junction cells | 10 | −2.3 % | 19.2 | +42.5 % | 48.0 |
| triple-junction cells, the type published | 10 | −2.3 % | 19.2 | +42.5 % | 48.0 |
| older cells | 16 | −1.2 % | 33.4 | +60.5 % | 81.4 |
| the default packing | 22 | +0.1 % | 28.0 | +60.2 % | 75.2 |
| their own packing | 1 | +34.1 % | 34.1 | +66.4 % | 66.4 |
| a cell area | 3 | −26.4 % | 32.1 | +0.5 % | 8.9 |
| low orbit | 20 | −3.5 % | 31.5 | +51.4 % | 71.5 |
| geostationary orbit | 6 | +4.5 % | 16.5 | +60.7 % | 66.7 |

## The end of life over the beginning

Of the figures compared, so with no season the rule’s ratio also holds the day and the angle; then the peak power left and the voltage factor when new.

| Satellite | Season | Published | Rule | Peak power left | Voltage when new |
| --- | --- | --- | --- | --- | --- |
| GOES-13 | june | 0.821 | 0.882 | 0.882 | 1.000 |
| ATV | none | 0.792 | 0.949 | 0.981 | 1.000 |
| CBERS-2B | none | 0.733 | 0.845 | 0.926 | 1.000 |
| CBERS-4 | none | 0.918 | 0.881 | 0.947 | 0.980 |
| Compton Gamma Ray Observatory | none | 0.926 | 0.799 | 0.826 | 1.000 |
| KOMPSAT-5 | none | 0.778 | 0.896 | 0.927 | 1.000 |
| SAC-D | none | 1.000 | 0.798 | 0.947 | 0.980 |
| SCD-1 | none | 0.864 | 0.624 | 0.963 | 1.000 |
| SCD-2 | none | 0.844 | 0.608 | 0.926 | 1.000 |

## Packings

| Satellite | Own packing |
| --- | --- |
| KOMPSAT-5 | 0.823 |
| KOMPSAT-6 | 0.730 |

## Batteries

| Satellite | Depth by the rule | Depth published | Error | Counted |
| --- | --- | --- | --- | --- |
| GOES-13 | 0.705 | 0.750 | - | no: the depth is a limit |
| Hispasat 36W-1 | - | - | - | no: no eclipse, no energy, no depth |
| INSAT-2E | - | - | - | no: no eclipse, no energy, no depth |
| INSAT-4CR | - | - | - | no: no eclipse, no energy, no depth |
| INTELSAT IV | - | 0.522 | - | no: no load, no energy |
| INTELSAT IV-A | - | - | - | no: no load, no eclipse, no energy, no depth |
| INTELSAT VI | - | - | - | no: no eclipse, no energy, no depth |
| Meteosat-8 | - | - | - | no: no load, no eclipse, no depth |
| AlSat-1 | - | - | - | no: no load, no depth |
| ASTRO-H | - | - | - | no: no eclipse, no depth |
| ATV | - | - | - | no: no load, no eclipse, no energy, no depth |
| BILSAT-1 | - | - | - | no: no load, no eclipse, no depth |
| CBERS-2B | - | - | - | no: no load, no eclipse, no energy, no depth |
| CBERS-4 | - | - | - | no: no load, no eclipse, no energy, no depth |
| Compton Gamma Ray Observatory | - | - | - | no: no load, no eclipse, no energy, no depth |
| DEMETER | - | - | - | no: no load, no eclipse, no energy, no depth |
| GOCE | - | - | - | no: no load, no depth |
| HJ-1C | - | - | - | no: no load, no eclipse, no energy, no depth |
| Jason-1 | - | - | - | no: no eclipse, no depth |
| KOMPSAT-2 | - | 0.250 | - | no: no energy |
| KOMPSAT-5 | - | - | - | no: no load, no eclipse, no energy, no depth |
| KOMPSAT-6 | - | 0.350 | - | no: no load, no eclipse, no energy |
| Landsat 7 | - | - | - | no: no load, no eclipse, no energy, no depth |
| LAPAN-A3 | - | - | - | no: no load, no eclipse, no depth |
| Oceansat-2 | - | - | - | no: no load, no eclipse, no energy, no depth |
| SAC-B | - | - | - | no: no load, no eclipse, no energy, no depth |
| SAC-C | - | - | - | no: no eclipse, no energy, no depth |
| SAC-D | - | - | - | no: no energy, no depth |
| SAMPEX | - | - | - | no: no load, no eclipse, no energy, no depth |
| SAOCOM-1A | - | 0.180 | - | no: no energy |
| SAR-Lupe | - | - | - | no: no load, no eclipse, no energy, no depth |
| SARAL | - | - | - | no: no eclipse, no energy, no depth |
| SCD-1 | - | - | - | no: no load, no depth |
| SCD-2 | - | - | - | no: no load, no depth |
| Sentinel-1A | - | - | - | no: no load, no eclipse, no energy, no depth |
| SNOE | - | 0.100 | - | no: no eclipse |
| SPOT-4 | - | - | - | no: no load, no eclipse, no energy, no depth |
| SPOT-5 | - | - | - | no: no load, no eclipse, no energy, no depth |
| TerraSAR-X | - | - | - | no: no load, no eclipse, no energy, no depth |
| UAE-813 | - | - | - | no: no load, no eclipse, no energy, no depth |
| VRSS-1 | - | - | - | no: no load, no eclipse, no depth |
| YouthSat | - | - | - | no: no load, no eclipse, no energy, no depth |


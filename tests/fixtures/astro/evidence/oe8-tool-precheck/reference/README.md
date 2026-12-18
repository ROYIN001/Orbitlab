# Orekit 13.1.9 refraction for OE-8 Task 4 (18 Dec 2026)

From the reference author. `refraction.json` holds every number below at full precision; `refraction.py` made it (the reference environment, ok.py's set-up). No app code was run; the column "app" is the request's formula coded here, for comparison only.

## What the code reads (javap of orekit-13.1.9.jar)

- **`EarthStandardAtmosphereRefraction`** (Saemundsson): `getRefraction(trueElevation)`, the argument named `trueElevation` in the class; radians in and out. R = correfrac × 1.02 / tan(h + 10.3 / (h + 5.11)) / 60 deg, h the true elevation in degrees, correfrac = (P / 101000) × (283 / T), P in Pa, T in K. Defaults: P 101,000 Pa, T **283.0 K** (not 283.15), so correfrac is exactly 1 by default. Constructor `(pressure Pa, temperature K)`. It returns **0** when h ≤ −2 deg or h ≥ 89.89 deg (no hold at −2).
- **`ITURP834AtmosphericRefraction(altitude m)`** (ITU-R P.834; there is no `EarthITU453AtmosphereRefraction` in 13.1.9, this is the radio model): `getRefraction(elevation)`, radians. τ = 1 / (c0 + c1 θ + c2 θ² + h (c3 + c4 θ + c5 θ²) + h² c6) with θ in degrees and h in metres (P.834's km coefficients over 1,000, in radians). The constructor finds el* minimising el + τ(el) on [−6, 45] deg (Brent) and returns τ(el*) for every el below it. The modifier gives it the geometric elevation, so it is used as a function of the true elevation.
- **`AngularRadioRefractionModifier(model)`**: adds `model.getRefraction(estimated elevation)` to the estimated elevation; the azimuth is left as it is.

## 1 and 2: refraction in arcmin against the elevation the model is given (deg)

| el | standard, default (101000 Pa, 283 K) | standard, 101000 Pa, 283.15 K | ITU-R P.834, 0 m | ITU-R P.834, 2,850 m | app as described |
|---|---|---|---|---|---|
| -3 | 0.0000 | 0.0000 | 101.1536 | 92.1654 | 44.5397 |
| -2.5 | 0.0000 | 0.0000 | 98.6944 | 70.3386 | 44.5397 |
| -2 | 0.0000 | 0.0000 | 75.4983 | 55.0529 | 44.5397 |
| -1 | 38.7948 | 38.7743 | 49.0144 | 35.9703 | 38.7948 |
| 0 | 28.9819 | 28.9666 | 34.7222 | 25.1514 | 28.9819 |
| 0.5 | 25.0039 | 24.9907 | 29.8826 | 21.4550 | 25.0039 |
| 1 | 21.7439 | 21.7324 | 26.0154 | 18.5049 | 21.7439 |
| 2 | 16.9257 | 16.9167 | 20.2763 | 14.1558 | 16.9257 |
| 3 | 13.6611 | 13.6539 | 16.2762 | 11.1648 | 13.6611 |
| 5 | 9.6741 | 9.6690 | 11.1852 | 7.4414 | 9.6741 |
| 7 | 7.3976 | 7.3937 | 8.1744 | 5.3054 | 7.3976 |
| 10 | 5.4077 | 5.4048 | 5.5238 | 3.4836 | 5.4077 |
| 15 | 3.6750 | 3.6730 | 3.2929 | 2.0089 | 3.6750 |
| 20 | 2.7412 | 2.7398 | 2.1864 | 1.3045 | 2.7412 |
| 30 | 1.7460 | 1.7451 | 1.1658 | 0.6765 | 1.7460 |
| 45 | 1.0127 | 1.0122 | 0.5913 | 0.3354 | 1.0127 |
| 60 | 0.5851 | 0.5848 | 0.3567 | 0.1997 | 0.5851 |
| 89.8 | 0.0016 | 0.0016 | 0.1712 | 0.0945 | 0.0016 |
| 89.9 | 0.0000 | 0.0000 | 0.1708 | 0.0943 | -0.0001 |

ITU-R P.834 holds its value below -2.6 deg at 0 m (101.15') and below -3.2 deg at 2,850 m (102.30'), to 0.1 deg.

Read off the table:
- The app's formula at its defaults is Orekit's standard model at its defaults to rounding (5.7e-16 relative) from −1 to 89.8 deg (both factors are exactly 1). At 283.15 K Orekit's is 0.053 % lower.
- They part at the ends: below −2 deg Orekit gives 0 and the app 44.54' (held at −2); at 89.9 deg Orekit gives 0 and the app's formula gives −0.0001' (h + 10.3 / (h + 5.11) passes 90 deg just above 89.89, so tan turns negative).
- The radio model is larger than the optical one under about 10 deg at sea level (26.0' against 21.7' at 1 deg) and smaller above (1.17' against 1.75' at 30 deg); at 2,850 m it is about 0.64 to 0.75 of its sea-level value at most elevations.

## 3: one pass from 13.736 N 100.523 E 10 m

PF-16's station orbit at level D from 2024-03-20T12:00 UTC, the first instants every 30 s with a geometric elevation over 0 deg (17,850 s to 18,390 s). What each modifier adds to the elevation, arcmin:

| s | geometric el | radio (P.834, 10 m) | standard (default) | app as described | radio less app |
|---|---|---|---|---|---|
| 17850 | 1.291 | 24.0838 | 20.1353 | 20.1353 | +3.9485 |
| 17880 | 3.026 | 16.1686 | 13.5915 | 13.5915 | +2.5771 |
| 17910 | 4.859 | 11.4425 | 9.8837 | 9.8837 | +1.5588 |
| 17940 | 6.785 | 8.4220 | 7.5934 | 7.5934 | +0.8286 |
| 17970 | 8.776 | 6.4101 | 6.0837 | 6.0837 | +0.3264 |
| 18000 | 10.765 | 5.0466 | 5.0523 | 5.0523 | -0.0057 |
| 18030 | 12.620 | 4.1340 | 4.3485 | 4.3485 | -0.2145 |
| 18060 | 14.132 | 3.5621 | 3.8970 | 3.8970 | -0.3349 |
| 18090 | 15.050 | 3.2713 | 3.6629 | 3.6629 | -0.3916 |
| 18120 | 15.174 | 3.2346 | 3.6331 | 3.6331 | -0.3984 |
| 18150 | 14.476 | 3.4486 | 3.8061 | 3.8061 | -0.3574 |
| 18180 | 13.114 | 3.9327 | 4.1908 | 4.1908 | -0.2580 |
| 18210 | 11.337 | 4.7354 | 4.8140 | 4.8140 | -0.0787 |
| 18240 | 9.371 | 5.9489 | 5.7365 | 5.7365 | +0.2125 |
| 18270 | 7.371 | 7.7396 | 7.0812 | 7.0812 | +0.6584 |
| 18300 | 5.422 | 10.4078 | 9.0935 | 9.0935 | +1.3143 |
| 18330 | 3.560 | 14.5233 | 12.2815 | 12.2815 | +2.2418 |
| 18360 | 1.794 | 21.2610 | 17.7649 | 17.7649 | +3.4961 |
| 18390 | 0.123 | 33.3857 | 27.9306 | 27.9306 | +5.4551 |

Over the pass the radio model and the app's optical one differ by -0.40' to +5.46' (the largest at 0.1 deg elevation; 16 times an angle sigma of 1e-4 rad there, about 11 times at 1.3 deg, under 4 times from 7 deg up). The standard modifier adds the app's numbers to 7e-14 arcmin. Neither modifier changes the azimuth.

# OE-9 pre-check: the repeat and sun-synchronous solver's three acceptance checks, tried before a brief is written

> **What this is.** The acceptance of M-ORBIT-019 that [S20 §5.4](../plan/S20-physics-foundation.md) takes over for OE-9 ([S20-phase3](../plan/S20-phase3.md) §1), tried with what the repository already holds, before any brief sets a bound ([HANDOVER-S20](../HANDOVER-S20.md) §5, rule 1). Made on 2026-12-16 at main `f72179e` by the session on `claude/project-thread-ogqyf6`, which the owner gave OE-7 to OE-9 that day ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night"). Nothing of the app changed. This report sets no bound and decides nothing; §6 says what it would change in a brief. It was reissued the same night with §3 measured again and §4 added (§3 says why). The scripts and their output are in [`tests/fixtures/astro/evidence/oe9-precheck/`](../../../tests/fixtures/astro/evidence/oe9-precheck/).

## สรุปสำหรับเจ้าของ

- ตัวหาความเอียงแบบ sun-synchronous ของแอปวันนี้ให้ค่าต่ำกว่าแบบที่รวม J2 อันดับสองและ zonal ถึง J20 อยู่ 0.024° ทั้งที่ 705 และ 786 km ส่วนที่มาจาก J2 อันดับสองคือ 0.0065° ที่เหลือ 0.017° มาจาก zonal ตัวอื่น (ส่วนใหญ่คือ J4) งาน OE-9 จึงต้องมีทั้งสองส่วนตามที่แผนเขียน
- **เกณฑ์รับข้อแรก** ("ต่างจากความเอียงที่ตีพิมพ์ไม่เกิน 0.01°") **ตัดสินได้กับ Landsat แต่ไม่ได้กับ Sentinel-2:** ค่าออกแบบของวงโคจร Landsat (WRS-2) ที่คลังนี้อ้างอยู่แล้วคือ 98.2096° แบบจำลองเต็มให้ 98.2102° (ต่าง 0.0006°) ตัวหาวันนี้ให้ 98.1863° (ต่าง 0.023° ไม่ผ่าน) ส่วนค่าที่ตีพิมพ์ของ Sentinel-2 คือ 98.62° ซึ่งห่างจากทั้งแบบจำลองและ TLE ของดาวเทียมจริงสามดวงราว 0.05° จึงใช้เป็นเกณฑ์ 0.01° ไม่ได้
- **เกณฑ์ข้อสามไม่แยกของเก่ากับของใหม่** ("อัตราโหนด 30 วันต่างจาก Cowell ไม่เกิน 0.5 %"): ตัวหาวันนี้ก็ผ่านแล้ว (ต่างมากสุด 0.28 %) แบบจำลองเต็มต่างไม่เกิน 0.003 % ในสนาม zonal และ 0.025 % ในสนาม 20 × 20
- **พบเพิ่ม: ระดับความสูงของวงโคจรที่วนซ้ำก็ต้องแก้ด้วย** ตัวหาวันนี้วางวงโคจร 233 รอบใน 16 วันต่ำไป 75 เมตร รอยทางบนพื้นจึงเลื่อน 10 km ที่เส้นศูนย์สูตรทุกรอบ 16 วันเมื่อคำนวณด้วยตัวคำนวณละเอียดของแอป สูตรที่ต้องใช้แก้เรื่องนี้ยังไม่มีในแอป ต้องเขียนใหม่
- **แก้ตัวเลขของรายงานฉบับแรก:** ตารางข้อ 3 ฉบับแรกวัดมุมจากระนาบอ้างอิงผิดกรอบ (GCRF แทนเส้นศูนย์สูตรจริงของวันที่วัด) ทำให้ค่าความต่างคลาดไปถึง 0.15 % ฉบับนี้วัดใหม่แล้ว ข้อสรุปเรื่อง 0.024° ไม่เปลี่ยน
- เกณฑ์ข้อสอง (ตัวอย่าง 11-2 ของ Vallado) ยังไม่ได้ลอง เพราะไม่มีหนังสืออยู่ในมือ
- คุณตอบแล้ว (16 ธ.ค. 20:46Z) ว่าตัวหาใหม่ใช้ทุกที่ในแอป ขอบเขตใหม่และตารางค่าที่จะขยับมากับแผนลงมือของ OE-9

## 1. The three rate models

All at mean elements, with the field's own constants (EGM2008 to degree 20: GM 3.986004415e14 m³/s², R 6,378,136.3 m, J2 1.0826261739e-3), which differ from the constants of `src/physics/constants.ts` that today's solver uses (GM 3.986004418e14, R 6,378,137, J2 1.08262668e-3).

| Name here | The node's rate | Where it is today |
|---|---|---|
| first | J2 at the first order | `secularRates`, `src/astro/propagate/core.ts`; today's solver uses the same formula with the app's constants (`sunSyncInclination`, `src/physics/orbital.ts`) |
| second | first, with J2's secular rate of the second order | `j2SecondRates`, `src/astro/propagate/j2-second.ts` (Brouwer 1959) |
| zonals | second, with the averaged rate of the zonals beyond J2, to J20 | `zonalRates`, `src/astro/propagate/zonal-rates.ts` |

The second and third are inside the propagator since PA-P and are not exported from its index ([S20-phase3](../plan/S20-phase3.md) §2, point 13). The Sun's rate is the app's, 2π in 365.2422 days.

## 2. The sun-synchronous inclination

Circular orbits; an eccentricity of 0.001 with the perigee at 90° changes no figure by more than 0.0001°.

| Orbit | Semi-major axis, km | Today's solver | first | second | zonals |
|---|---:|---:|---:|---:|---:|
| 705 km above 6,378.137 km | 7,083.137 | 98.2084° | 98.2084° | 98.2149° | 98.2319° |
| 233 revolutions in 16 days, today's `repeatOrbit` | 7,077.722 | 98.1863° | 98.1863° | 98.1928° | 98.2099° |
| 786 km above 6,378.137 km | 7,164.137 | 98.5441° | 98.5441° | 98.5507° | 98.5676° |
| 143 revolutions in 10 days, today's `repeatOrbit` | 7,164.258 | 98.5446° | 98.5446° | 98.5512° | 98.5681° |

- Today's solver is 0.0236° below the third model at both sizes: 0.0065° of it is J2 at the second order, 0.0170° the zonals beyond J2. S14 gave 0.02° to 0.08° for the same shortfall.
- One kilometre of semi-major axis is 0.0041° of inclination at 705 km. A published height that does not say what it is measured from cannot carry a bound of 0.01°: the two readings of "705 km" above differ by 5.4 km and 0.022°.

**Against what is published.**

The Landsat orbit has a design figure to four places, which this repository already cites ([VALIDATION](../../VALIDATION.md), "Landsat WRS-2: inclination"; `tests/kepler.test.ts`): 98.2096° and a nodal period of 5,933.0472 s, from the USGS calibration parameter file LT05CPF_19900101_19900331. The file itself was not opened again here. 5,933.0472 s is 16 days over 233.

| Landsat WRS-2, 233 revolutions in 16 days | Inclination | Against 98.2096° |
|---|---:|---:|
| Today's solver | 98.1863° | 0.0233° below |
| zonals, at the axis of §4 | 98.2102° | 0.0006° above |
| Both unknowns solved on the Cowell run of §4, zonals to J20 | 98.2099° | 0.0003° above |
| The same, 20 × 20 | 98.2082° | 0.0014° below |

The operators' pages and the satellites' own element sets:

| Satellite | Published (the operator's page) | Its element sets in the committed snapshot (CelesTrak, as of 2026-09-26): mean inclination, Brouwer semi-major axis | zonals at that axis | Today's solver at that axis |
|---|---|---|---:|---:|
| Landsat 8 | 705 km, 98.2° ([USGS](https://www.usgs.gov/landsat-missions/landsat-8)) | 98.2207°, 7,077.759 km | 98.2101° (0.0106° below the set) | 98.1865° (0.0342° below) |
| Landsat 9 | the same orbit | 98.2188°, 7,077.763 km | 98.2101° (0.0087° below) | 98.1865° (0.0323° below) |
| Sentinel-2A | 786 km, 98.62° ([Copernicus](https://sentiwiki.copernicus.eu/web/s2-mission)) | 98.5668°, 7,164.267 km | 98.5681° (0.0013° above) | 98.5446° (0.0222° below) |
| Sentinel-2B | the same orbit | 98.5713°, 7,164.271 km | 98.5682° (0.0031° below) | 98.5447° (0.0266° below) |
| Sentinel-2C | the same orbit | 98.5715°, 7,164.278 km | 98.5682° (0.0033° below) | 98.5447° (0.0268° below) |

The last two columns are the table above moved to each set's own axis at 0.0041° a kilometre; they were not run again at those axes.

- Against the design figure of the Landsat orbit the third model is inside 0.001° and today's solver is 0.023° out: S14's first check can be judged there, and it tells the two solvers apart.
- The Landsat page's 98.2° is given to 0.1°. The Sentinel-2 page's 98.62° is 0.05° above the third model at 786 km and 0.05° above the three satellites' own element sets; what element it is (an osculating value, another frame, a design figure) is not established here. No model can meet 0.01° against it.
- Against the element sets the third model is within 0.011° on five satellites, and today's solver is 0.022° to 0.034° low. A real satellite is not held exactly at the sun-synchronous inclination: its operator keeps it inside a band, whose width for these missions was not looked up. An element set's mean inclination is SGP4's, which is not Brouwer's to the last digit.

## 3. The node's rate against a 30-day Cowell run

Each orbit started from mean elements through `oscFromMean`, flown 30 days by `propagateCowell` at the default tolerance with the field alone (no Sun, Moon, radiation or drag), read every hour, turned back to mean elements by `meanFromOsc`, and the node's rate taken as the slope of a straight line through the 721 values. The difference between that slope and the rate from the two ends, in the last column, is the size of what a straight line leaves out.

**The elements are those of the true equator.** The field turns about the pole of date, and in 2025 that pole stands 0.14° from GCRF's. The elements here are set and read in TEME of the run's middle day, held fixed (`temeToGcrfState`, `gcrfToTemeState`). **The first issue of this report (commit `4c20978`) set and read them in GCRF, which was this session's error:** measured both ways, it moved the 51.6° rows' node rate by 0.15 %, the sun-synchronous rows' by 0.03 %, and the inclination solved on a run (§4) by 0.0023°. That table is withdrawn; this one replaces it. §2's tables are closed forms and did not change.

| Orbit | Field | Cowell, °/day | first | second | zonals | Slope against ends |
|---|---|---:|---:|---:|---:|---:|
| 705 km, 98.2° | zonals to J20 | 0.981868 | +0.283 % | +0.204 % | −0.003 % | 0.0003 % |
| 705 km, 98.2° | 20 × 20 | 0.982084 | +0.261 % | +0.182 % | −0.025 % | 0.0008 % |
| 786 km, 98.6° | zonals to J20 | 0.989369 | +0.271 % | +0.194 % | −0.003 % | 0.0002 % |
| 786 km, 98.6° | 20 × 20 | 0.989566 | +0.251 % | +0.174 % | −0.023 % | 0.0001 % |
| 420 km, 51.6° | zonals to J20 | −4.951212 | −0.004 % | +0.075 % | +0.0004 % | 0.00004 % |
| 420 km, 51.6° | 20 × 20 | −4.951294 | −0.006 % | +0.074 % | −0.001 % | 0.002 % |
| 1,336 km, 66.04° | zonals to J20 | −2.077333 | +0.111 % | +0.095 % | −0.001 % | 0.0002 % |
| 1,336 km, 66.04° | 20 × 20 | −2.077273 | +0.114 % | +0.098 % | +0.002 % | 0.001 % |

- Every model is inside S14's 0.5 % on every row, today's first-order rate included. The check as written cannot tell the new solver from the old.
- In the zonal field the third model is within 0.003 % of the Cowell run on all four orbits. On a sun-synchronous orbit 0.003 % of the node's rate is 0.0003° of inclination, and the first model's 0.28 % is the 0.024° of §2.
- At 51.6° the first model is within 0.006 % because J2 at the second order (+0.08 %) and the other zonals (−0.08 %) cancel there. A solver with the second order and without the zonals would be worse than today's on that orbit.
- In the 20 × 20 field the two sun-synchronous orbits' nodes run 0.022 % faster than in the zonal field (0.0002° a day; 0.002° of inclination). Whether that is the tesseral terms' own mean effect over 30 days or what `meanFromOsc`, which removes J2's short-period part only, leaves in the fit was not looked into.
- The Cowell run is the app's own propagator, which PF-16 holds to the reference trajectories; it is not a second tool.

## 4. The axis whose track repeats

A sun-synchronous track that repeats after N revolutions in D days has a nodal period of D days over N, whatever the model. The axis that gives that period was measured on Cowell runs one cycle long (zonals to J20; elements of the true equator as in §3; states every ten minutes; the rate of the mean argument of latitude and of the node by a straight line), by the secant method on the repeat condition, first with the third model's inclination and then with the inclination solved on the run as well, so that the run's own node keeps the Sun's rate (`repeat.mjs`, `raw/repeat.txt`).

| Cycle | Today's `repeatOrbit` | Both solved on the Cowell run, zonals to J20 | The same, 20 × 20 | The satellites' element sets (§2) |
|---|---|---|---|---|
| 233 in 16 days | 7,077.7216 km, 98.1863° | 7,077.7966 km (75.0 m above), 98.2099° | 7,077.8145 km (92.9 m above), 98.2082° | 7,077.759 and 7,077.763 km |
| 143 in 10 days | 7,164.2577 km, 98.5446° | 7,164.3298 km (72.1 m above), 98.5682° | 7,164.3470 km (89.3 m above), 98.5667° | 7,164.267 to 7,164.278 km |

- Flown by the Cowell method in the zonal field at today's axis (with the third model's inclination), the track misses its own start by 10.3 km at the equator after one 16-day cycle and by 6.1 km after one 10-day cycle. The axis found in the zonal field misses by 2.8 km and 1.7 km in the 20 × 20 field.
- Today's solver is right in its own model: `tests/kepler.test.ts` closes the track within 1 km by the first-order rates, and the playground draws by those rates. An orbit from a new solver, drawn by the playground's first-order motion, would miss by the same 10 km the other way. This is a point for the brief (§6, item 6).
- **The rate this needs is not in the repository.** The nodal period is 2π over the rate of the mean argument of latitude. The propagator's modules give the second-order and zonal rates of the node, the perigee and the eccentricity vector, and its mean-element front advances the mean anomaly at the two-body rate (`src/astro/propagate/front.ts`, the last line of `advance`), which a lifetime does not need better. A closed solver needs Brouwer's second-order rate of the mean anomaly and the zonals' averaged rate of the argument of latitude, which are new code with their own reference; or the solver finishes its answer on a Cowell run as this section did, which took about 0.3 s a run here, a few runs for the axis alone and some fifteen for both unknowns.
- **A closed rate alone does not give the axis.** In a field of J2 only, Brouwer's closed rate of the mean argument of latitude was set against a 16-day Cowell run started through `oscFromMean` (`latrate.mjs`, `raw/latrate.txt`; the second-order rate of the perigee written there agrees with the repository's `j2SecondRates` to rounding, and the second-order rate of the mean anomaly is from the same paper, written from memory and not checked against a second source). At 705 km and 98.2° the first-order rate is 6.1e-6 low and the second-order rate 5.5e-6 low, which is 29 m and 26 m of axis; at 420 km and 51.6°, 12 m and 7 m; at 1,336 km and 66°, 13 m and 12 m. The second order closes little of the gap. The run's own mean axis, read back by `meanFromOsc`, averages 19 m, 3 m and 9 m below the axis it was started from: the conversion between mean and osculating elements is of the first order, and what it leaves is of the size of the second-order rates. An axis is good to tens of metres only together with the conversion that turns it into a state, so a closed solver would need that conversion at the second order as well (`short-period.ts`, a hashed file), or the finish on a Cowell run.
- The element sets' axes are SGP4's, 34 to 63 m below the zonal-field figures and 9 to 41 m above today's. NASA's measured range for Landsat 5, 7,077.44 to 7,077.95 km (VALIDATION), holds every figure of the first row. Neither can judge an axis to tens of metres; the nodal period can, because it is exact.

## 5. Not tried

- **Vallado's Example 11-2.** The book was not at hand, and no page found states the example's inputs and answer. S14 asks that it be reproduced.
- The zonals' part of the rate of the mean argument of latitude in closed form, and a conversion between mean and osculating elements at the second order (§4), and so a closed solver's own axis.
- Build's requirement trades, the designer, the presets and Launch, which call the same solvers ([S20-phase3](../plan/S20-phase3.md) §2, point 13); the owner's answer of 2026-12-16 puts the new solver in all of them.
- An eccentric sun-synchronous orbit, and the long-period terms that come with it.
- The Sun's rate: 2π in 365.2422 days is against the equinox of date, and the runs here measure the node in a frame held fixed; the two differ by 0.004 % of the rate (0.0003° of inclination).

## 6. What this would change in a brief

1. The first check names its published figure: for Landsat the design figure 98.2096° with the nodal period 5,933.0472 s, where 0.01° tells the solvers apart with room; for Sentinel-2 the satellites' own element sets, since the page's 98.62° cannot be met, with the bound set after the operator's control band is looked up.
2. The third check is tightened until the old solver fails it, with the bound registered before the solver is written: in the zonal field the third model is within 0.003 % and the first is 0.28 % out. The elements are those of the true equator.
3. The solver takes the zonals' rate as well as J2 at the second order: the zonals are 0.017° of the 0.024°, and at 51.6° the second order alone is worse than today's.
4. The constants: the new rates are the field's; today's solver uses the app's older GM, radius and J2. A solver that mixes them is to be avoided, and the choice moves the first-order figure by itself.
5. A check of the axis is added, which S14 does not have: the nodal period of the answer on a Cowell run against D days over N. Today's solver fails it by 75 m of axis, 10 km of track a cycle. Of the 75 m, about 26 m is there in a field of J2 alone and is mostly the first-order conversion, not a missing rate (§4).
6. With the owner's answer "everywhere" (question 8 of [S20-phase3](../plan/S20-phase3.md) §6, 2026-12-16), the brief says what draws and flies each caller's orbit: a truer orbit drawn by first-order motion does not close its track either, so the solver and the motion that shows its answer have to move together or the difference has to be said beside the figure.

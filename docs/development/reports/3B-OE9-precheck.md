# OE-9 pre-check: the repeat and sun-synchronous solver's three acceptance checks, tried before a brief is written

> **What this is.** The acceptance of M-ORBIT-019 that [S20 §5.4](../plan/S20-physics-foundation.md) takes over for OE-9 ([S20-phase3](../plan/S20-phase3.md) §1), tried with what the repository already holds, before any brief sets a bound ([HANDOVER-S20](../HANDOVER-S20.md) §5, rule 1). Made on 2026-12-16 at main `f72179e` by the session on `claude/project-thread-ogqyf6`, which the owner gave OE-7 to OE-9 that day ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-16, night"). Nothing of the app changed. This report sets no bound and decides nothing; §5 says what it would change in a brief. The scripts and their output are in [`tests/fixtures/astro/evidence/oe9-precheck/`](../../../tests/fixtures/astro/evidence/oe9-precheck/).

## สรุปสำหรับเจ้าของ

- ตัวหาความเอียงแบบ sun-synchronous ของแอปวันนี้ให้ค่าต่ำกว่าแบบที่รวม J2 อันดับสองและ zonal ถึง J20 อยู่ 0.024° ทั้งที่ 705 และ 786 km ส่วนที่มาจาก J2 อันดับสองคือ 0.0065° ที่เหลือ 0.017° มาจาก zonal ตัวอื่น (ส่วนใหญ่คือ J4) งาน OE-9 จึงต้องมีทั้งสองส่วนตามที่แผนเขียน
- **เกณฑ์รับข้อแรกของแผนเดิมตัดสินไม่ได้ตามที่เขียน** ("ต่างจากความเอียงที่ตีพิมพ์ไม่เกิน 0.01°"): ค่าที่ตีพิมพ์ของ Landsat 8 คือ 98.2° ซึ่งละเอียดแค่ 0.1° และของ Sentinel-2 คือ 98.62° ซึ่งห่างจากทุกแบบจำลองที่ความสูงที่ตีพิมพ์ 0.05° ขึ้นไป แต่เมื่อเทียบกับความเอียงเฉลี่ยใน TLE ของดาวเทียมจริงห้าดวง แบบจำลองเต็มต่างเพียง 0.001° ถึง 0.011° ขณะที่ตัวหาวันนี้ต่ำไป 0.022° ถึง 0.034°
- **เกณฑ์ข้อสามไม่แยกของเก่ากับของใหม่** ("อัตราโหนด 30 วันต่างจาก Cowell ไม่เกิน 0.5 %"): ตัวหาวันนี้ก็ผ่านแล้ว (ต่างมากสุด 0.25 %) แบบจำลองเต็มต่าง 0.04 ถึง 0.06 % บนวงโคจร sun-synchronous
- เกณฑ์ข้อสอง (ตัวอย่าง 11-2 ของ Vallado) ยังไม่ได้ลอง เพราะไม่มีหนังสืออยู่ในมือ
- ขอบเขตใหม่ที่จะเสนอมากับแผนลงมือของ OE-9 พร้อมคำถามว่าตัวหาใหม่ใช้ที่ไหนบ้าง (แผนเฟส 3 ข้อ 8)

The English text below says everything this summary says.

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

| Satellite | Published (the operator's page) | Its element sets in the committed snapshot (CelesTrak, as of 2026-09-26): mean inclination, Brouwer semi-major axis | zonals at that axis | Today's solver at that axis |
|---|---|---|---:|---:|
| Landsat 8 | 705 km, 98.2° ([USGS](https://www.usgs.gov/landsat-missions/landsat-8)) | 98.2207°, 7,077.759 km | 98.2101° (0.0106° below the set) | 98.1865° (0.0342° below) |
| Landsat 9 | the same orbit | 98.2188°, 7,077.763 km | 98.2101° (0.0087° below) | 98.1865° (0.0323° below) |
| Sentinel-2A | 786 km, 98.62° ([Copernicus](https://sentiwiki.copernicus.eu/web/s2-mission)) | 98.5668°, 7,164.267 km | 98.5681° (0.0013° above) | 98.5446° (0.0222° below) |
| Sentinel-2B | the same orbit | 98.5713°, 7,164.271 km | 98.5682° (0.0031° below) | 98.5447° (0.0266° below) |
| Sentinel-2C | the same orbit | 98.5715°, 7,164.278 km | 98.5682° (0.0033° below) | 98.5447° (0.0268° below) |

The last two columns are the table above moved to each set's own axis at 0.0041° a kilometre (37 to 41 m for Landsat, 9 to 20 m for Sentinel-2); they were not run again at those axes.

- The operator's 98.2° is given to 0.1°. The operator's 98.62° is 0.05° above the third model at 786 km and 0.05° above the three satellites' own element sets; what element it is (an osculating value, another frame, a design figure) is not established here.
- Against the element sets the third model is within 0.011° on five satellites, and today's solver is 0.022° to 0.034° low. A real satellite is not held exactly at the sun-synchronous inclination: its operator keeps it inside a band, whose width for these missions was not looked up. An element set's mean inclination is SGP4's, which is not Brouwer's to the last digit.
- Today's `repeatOrbit` puts the 233-in-16 and 143-in-10 orbits 37 to 41 m and 9 to 20 m below the satellites' own Brouwer axes.

## 3. The node's rate against a 30-day Cowell run

Each orbit started from mean elements through `oscFromMean`, flown 30 days by `propagateCowell` at the default tolerance with the field alone (no Sun, Moon, radiation or drag), read every hour, turned back to mean elements by `meanFromOsc`, and the node's rate taken as the slope of a straight line through the 721 values. The difference between that slope and the rate from the two ends, in the last column, is the size of what a straight line leaves out.

| Orbit | Field | Cowell, °/day | first | second | zonals | Slope against ends |
|---|---|---:|---:|---:|---:|---:|
| 705 km, 98.2° | zonals to J20 | 0.982188 | +0.251 % | +0.171 % | −0.036 % | 0.0002 % |
| 705 km, 98.2° | 20 × 20 | 0.982401 | +0.229 % | +0.149 % | −0.058 % | 0.0007 % |
| 786 km, 98.6° | zonals to J20 | 0.989685 | +0.239 % | +0.162 % | −0.035 % | 0.0002 % |
| 786 km, 98.6° | 20 × 20 | 0.989878 | +0.219 % | +0.143 % | −0.055 % | 0.0001 % |
| 420 km, 51.6° | zonals to J20 | −4.958760 | −0.156 % | −0.077 % | −0.152 % | 0.019 % |
| 420 km, 51.6° | 20 × 20 | −4.958842 | −0.158 % | −0.079 % | −0.154 % | 0.021 % |
| 1,336 km, 66.04° | zonals to J20 | −2.078314 | +0.064 % | +0.048 % | −0.048 % | 0.001 % |
| 1,336 km, 66.04° | 20 × 20 | −2.078254 | +0.067 % | +0.051 % | −0.045 % | 0.002 % |

- Every model is inside S14's 0.5 % on every row, today's first-order rate included. The check as written cannot tell the new solver from the old.
- On the two sun-synchronous orbits the third model is four to seven times nearer than the first. At 51.6° it is not nearer than the first, and the second is nearer than both; why was not looked into, and the 30 days there hold a longer-period part two orders larger than on the other orbits (last column).
- The Cowell run is the app's own propagator, which PF-16 holds to the reference trajectories; it is not a second tool.

## 4. Not tried

- **Vallado's Example 11-2.** The book was not at hand, and no page found states the example's inputs and answer. S14 asks that it be reproduced.
- The repeat condition with second-order rates in the nodal period. Only the inclination was solved here; the axis came from today's solver.
- Build's requirement trades, which call the same solver ([S20-phase3](../plan/S20-phase3.md) §2, point 13).
- An eccentric sun-synchronous orbit, and the long-period terms that come with it.

## 5. What this would change in a brief

1. The first check names its published figure: the mean inclination of an element set at the set's own Brouwer axis, not an operator's rounded page. Its bound is set after the operators' control bands are looked up; 0.01° is at the edge on Landsat 8 (0.0106°).
2. The third check is tightened on the sun-synchronous cases until the old solver fails it, with the bound registered before the solver is written, or it is replaced by the difference of the two solvers held to this table.
3. The solver takes the zonals' rate as well as J2 at the second order: the zonals are 0.017° of the 0.024°.
4. The constants: the new rates are the field's; today's solver uses the app's older GM, radius and J2. A solver that mixes them is to be avoided, and the choice moves the first-order figure by itself.
5. Question 8 of [S20-phase3](../plan/S20-phase3.md) §6 (the playground only, or everywhere) goes to the owner with the table of §2 as the size of what moves.

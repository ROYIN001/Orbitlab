# 3B reference pre-checks for OE-7, OE-8 and OE-9, made with the reference tool

> **What this is.** The pre-checks that the three draft briefs list as owed and that need the reference tool: [OE-7's draft](../plan/S20-3B-OE7.md) §4 items 1 to 3, [OE-8's draft](../plan/S20-3B-OE8.md) §4 item 1 and [OE-9's draft](../plan/S20-3B-OE9.md) §6 item 1 (the three drafts are in pull request 328, on `claude/project-thread-ogqyf6`, not on main). Made on 2026-12-16 at main `f72179e` by the session of the project thread "Make Orekit reference values for OE-7 to OE-9" (`session_01TKnZLJVCz997dkBrxHS4mZ`, branch `claude/project-thread-z6yurr`), which was started at the request of the session that carries OE-7 to OE-9, in the project's new cloud environment, whose network reaches `gitlab.orekit.org`. The owner gave that session the three tools on 2026-12-16 at 20:24Z, verbatim: "C ผมเข้าใจว่างานในเซสชั่นอื่นปิดหมดเรียบร้อยแล้ว" (recorded in DECISIONS, "Decided 2026-12-16, night", on pull request 328). Nothing of the app changed: no file under `src`, no test, no fixture a test reads. **This report sets no bound and decides nothing.** It gives measurements; §8 lists the figures a brief can take.
>
> **Tools.** Python 3.13.18 with the packages of `tests/fixtures/astro/trajectories/requirements-orekit.txt` (Orekit 13.1.9 through orekit_jpype 13.1.9.0 and jpype1 1.7.1; numpy 2.5.5, sgp4 2.27), Java 21.0.13.1, the `orekit-data` archive at commit `2d6edc91…` fetched on the day, Node v22.23.5 and the repository's rolldown. Four cores. Every script and its output is in [`tests/fixtures/astro/evidence/3b-reference/`](../../../tests/fixtures/astro/evidence/3b-reference/), whose `README.md` gives the commands.
>
> **Who made what.** One session wrote and ran everything here. No second reader has read the scripts or this report.

## สรุปสำหรับเจ้าของ

- **สภาพแวดล้อมอ้างอิงใช้ได้แล้ว** เซสชันนี้ดึงชุดข้อมูลของ Orekit ได้ และรันสคริปต์ของการตรวจล่วงหน้าเฟส 3 ซ้ำทั้งหมด (ยกเว้นส่วน Lambert ซึ่งไม่เกี่ยวกับสามเครื่องมือนี้) ได้ตัวเลขเท่าเดิมทุกตัว ต่างเฉพาะคอลัมน์เวลาที่ใช้รันและวันที่สร้างไฟล์
- **OE-7 (ความไม่แน่นอนตามวงโคจร)** วัดครบสามเรื่อง: (1) กฎเลือกระยะขยับสำหรับตัวคำนวณ transition matrix ที่ใช้ได้กับวงโคจรทั้งหกแบบ (2) แบบจำลองเชิงเส้นของ covariance ตรงกับการสุ่ม 4,000 ตัวอย่างในแนวตามวงโคจรและแนวขวาง แต่ค่าแนวรัศมีเพี้ยนเมื่อความไม่แน่นอนตามวงโคจรโตถึงระดับหลายสิบกิโลเมตร และขนาดที่เพี้ยนทำนายได้ด้วยสูตรง่าย ๆ ที่เครื่องมือแสดงข้างคำตอบได้ (3) วิธีหา covariance จากประวัติ TLE ได้ค่าอ้างอิงจากโปรแกรม SGP4 สองตัวที่ไม่ใช้โค้ดร่วมกัน ซึ่งให้ผลตรงกันถึงทศนิยมตำแหน่งที่เก้า
- **OE-8 (หาวงโคจรจากข้อมูลการวัด)** ลองการวัดระยะทางและอัตราเร็วแนวเล็งของ Orekit แล้ว ใช้เป็นค่าอ้างอิงได้ สิ่งที่ brief ต้องรู้: Orekit คิดเวลาเดินทางของสัญญาณเสมอ ซึ่งต่างจากเรขาคณิตล้วนที่ร่างเสนอไว้ได้ถึง 37 เมตรและ 0.18 m/s ถ้าเครื่องมือไม่คิดเรื่องนี้ วงโคจรที่ได้จะคลาดราว 46 เมตร และการวัดระยะหรืออัตราเร็วจากสถานีเดียวเพียงหนึ่งรอบผ่าน โดยไม่มีมุม กำหนดวงโคจรไม่ได้
- **OE-9 (ตัวคำนวณ sun-synchronous และรอยทางวนซ้ำ)** Orekit ยืนยันตัวเลขของการตรวจล่วงหน้าของ OE-9 โดยวัดจากจังหวะที่ดาวเทียมข้ามเส้นศูนย์สูตรจริง ไม่ผ่านการแปลงองค์ประกอบวงโคจรใด ๆ: อัตราการหมุนของระนาบวงโคจร (node rate) ทั้งแปดกรณีตรงกับของแอปถึง 0.0001 % คาบระหว่างการข้ามเส้นศูนย์สูตรตรงกันภายใน 0.001 วินาที และยืนยันว่าตัวคำนวณวันนี้ทำให้รอยทางคลาด 10.2 km (รอบ 16 วัน) และ 6.1 km (รอบ 10 วัน) ส่วนคำตอบที่การตรวจล่วงหน้าหาไว้วนกลับมาบรรจบภายใน 60 เมตร ข้อควรรู้สำหรับ brief: การเลือกกรอบอ้างอิงของเส้นศูนย์สูตร (ตรึงไว้ หรือเคลื่อนตามวัน) ทำให้ node rate ต่างกัน 0.004 % ซึ่งใหญ่กว่าความคลาดของแบบจำลองเต็ม (0.003 %)
- **รายงานนี้ไม่ตั้งขอบเขตของเทสต์และไม่ตัดสินใจแทนคุณ** ให้เฉพาะค่าที่วัดได้ ไม่มีไฟล์ใดที่แอปหรือเทสต์อ่านเปลี่ยน
- **ยังไม่ได้ทำ:** ทั้งหมดเขียนและรันโดยเซสชันเดียว ยังไม่มีผู้ตรวจคนที่สอง และรายการในข้อ 9

The English text below says everything this summary says.

## Summary

| Owed by | Question | Answer |
|---|---|---|
| OE-7 §4.1 | Does the reference environment run here as before? | Yes. Every number of PF-16's seven fixtures and of the Phase 3 pre-check's reference and web-side scripts comes out equal (§1) |
| OE-7 §4.2 | E-3 by differences, with the displacement rule written down | A rule that sizes the displacement by the phase it causes at the end of the arc, used as an extrapolated pair, gives 2e-9 or better on levels A to C on all six orbits, 1e-9 to 8e-8 on level D and 1e-8 and 1.5e-7 on level G. A single fixed displacement cannot serve all six (§2) |
| OE-7 §4.2 | E-5 against a Monte Carlo at several spans and sizes | Along-track and cross-track sigmas of the linear model agree with 4,000 samples within the sampling error up to an along-track sigma of about 1,000 km. The radial sigma does not, once the along-track sigma squared over twice the radius is no longer small beside it; the size of the departure follows a closed form to a few per cent on the near-circular orbits (§3) |
| OE-7 §4.2 | Radiation pressure through the shadow | Not held by this reference, as the Phase 3 pre-check found; nothing here changes that (§2) |
| OE-7 §4.3 | A reference for the history's covariance | Two SGP4s that share no code agree on the covariance of a 15-set history to 4e-9 of a sigma. A known scatter comes back to 1 to 5 %, the difference being the two-line text's rounding. Fourteen earlier sets give a sigma good to about 20 %; three give 50 % (§4) |
| OE-8 §4.1 | The reference's `Range` and `RangeRate`: defaults, one-way and two-way | No correction is on by default except the time of flight, which is always on. One-way is the satellite at emission against the site at reception; two-way is within 2.6 m and 0.009 m/s of one-way. Against plain geometry at reception: up to 37 m and 0.18 m/s (§5) |
| OE-8 §4.1 | What its estimator recovers from them, alone and with angles | With two passes or more: the truth to 1e-3 m or better without noise from every combination. With one pass and no angles: no usable answer. Noise statistics are consistent with the formal covariance (§6) |
| OE-9 §6.1 | An independent reference for the node's rate and the nodal period | On the eight 30-day rows the reference's rate of the node, read from the equator crossings themselves, equals the app's Cowell figure to 0.0001 %, and the nodal period to 0.001 s. On the two cycles it confirms the misses of 10.2 and 6.1 km at today's axis and closes the pre-check's answers within 0.06 km. Which equator the node is read on moves the rate by 0.004 % (§7) |

## 1. The reference runs here as it did

The pinned environment was made again and the data archive fetched (21,179,824 bytes; its comment is the commit id).

- **PF-16's generator** (`make_trajectories.py`, 27 s) on a copy of `tests/fixtures/astro`: in each of the seven JSON files three lines differ from the committed ones, the archive's bytes, the archive's hash and `data.contentSha256` (`cef4a23d…`, the value the Phase 3 pre-check found on 2026-12-09 and the fixtures' README explains). Every state, tie and constant is equal.
- **The Phase 3 pre-check's reference scripts** (`cov.py`, `od.py`, `burn.py`, `params.py` at both half-widths, `drag_check.py`): output identical to `p3-precheck/raw/`, byte for byte. `stm.py`: identical but for its last column, the seconds each row took. `ccsds.py`: identical but for the creation date the reference writes into the file.
- **Its web-side scripts** (`gradient-check.mjs`, `drag_check.mjs`): identical. `cd.mjs` and `var.mjs`: identical but for their columns of milliseconds.
- **Not run again:** the Lambert scripts of that pre-check (its §9), which need a second environment and bear on none of the three tools here.

The comparison is in `raw/reproduce.txt`.

## 2. OE-7, E-3: the transition matrix by differences, with a rule for the displacement

The draft proposes E-3 first by differences of `propagateCowell` at two displacements, extrapolated. The Phase 3 pre-check measured fixed displacements of 1, 10 and 100 m and found that no one of them serves every orbit. Here three rules are measured, each alone ("single", twelve runs) and as a pair at d and d/2 extrapolated, (4 M(d/2) − M(d)) / 3 ("pair", twenty-four runs), against the reference's matrix on PF-16's six orbits, with the reference's constants and Earth orientation passed in, at the default tolerance of 1e-13. Each figure is the largest difference in a 3 × 3 block over that block's largest entry, the worst block, the worst of the end of the span and every 6 h (`node/e3_rule.mjs`, `raw/e3-rule.txt`).

**The rules.** dr displaces each position component, dv each velocity component.

- *fixed:* dr in metres, dv = dr · n (the Phase 3 pre-check's).
- *size:* dr = ε · r₀, dv = ε · v₀.
- *phase:* the displacement that moves the mean anomaly by θ radians at the end of the arc: dr = θ r₀² / (3 n T a), dv = θ GM / (3 n T a v₀), neither larger than 1e-4 of r₀ or v₀. (A radial dr changes the axis by 2a² dr / r₀², an along-track dv by 2a² v₀ dv / GM, and an axis changed by da moves the mean anomaly by 1.5 n T da / a after the span T.) It needs the arc's length, so one matrix asked at several instants uses the displacement of the last.

**The worst of each rule over the six orbits.**

| Rule | A to C, single | A to C, pair | D, single | D, pair | G, single | G, pair |
|---|---:|---:|---:|---:|---:|---:|
| fixed 10 m | 4.3e-6 | 9.6e-8 | 4.4e-6 | 1.2e-7 | 4.3e-6 | 1.5e-7 |
| fixed 100 m | 4.3e-4 | 4.5e-8 | 4.3e-4 | 1.2e-7 | 4.3e-4 | 1.8e-7 |
| size, ε = 1.5e-7 | 1.8e-7 | 3.2e-7 | 1.8e-7 | 4.6e-7 | 1.5e-7 | 1.5e-7 |
| size, ε = 1.5e-6 | 1.0e-5 | 4.0e-8 | 1.0e-5 | 8.2e-8 | 1.0e-5 | 1.5e-7 |
| phase, θ = 1e-5 | 9.6e-8 | 1.8e-7 | 1.0e-7 | 1.6e-7 | 1.9e-7 | 2.3e-7 |
| phase, θ = 3e-5 | 3.4e-8 | 6.5e-8 | 1.1e-7 | 8.4e-8 | 1.5e-7 | 1.6e-7 |
| phase, θ = 1e-4 | 1.9e-7 | 2.9e-8 | 2.7e-7 | 8.2e-8 | 2.2e-7 | 1.5e-7 |
| phase, θ = 3e-4 | 1.7e-6 | 8.5e-9 | 1.8e-6 | 8.0e-8 | 1.7e-6 | 1.5e-7 |
| phase, θ = 1e-3 | 1.9e-5 | 2.1e-9 | 1.9e-5 | 8.1e-8 | 1.9e-5 | 1.5e-7 |

**The phase rule as a pair at θ = 1e-3, orbit by orbit**, with the displacement it chose and, for level D, the Phase 3 pre-check's variational prototype beside it (its `raw/var.txt`):

| Orbit | dr, m | A to C | D | D, the variational prototype | G |
|---|---:|---:|---:|---:|---:|
| `station` (1 day) | 23 | 2.1e-9 | 2.3e-9 | 1.2e-9 | 1.4e-8 |
| `sun-synchronous` (1 day) | 26 | 1.5e-9 | 1.4e-9 | 2.6e-10 | |
| `gps` (3 days) | 230 | 6.5e-10 | 4.7e-9 | 4.6e-9 | |
| `geostationary` (3 days) | 744 | 2.3e-10 | 2.9e-8 | 2.8e-8 | |
| `transfer` (2 days) | 21 | 1.2e-9 | 8.1e-8 | 1.5e-8 | 1.5e-7 |
| `molniya` (2 days) | 1,040 | 1.1e-9 | 5.4e-8 | 4.8e-9 | |

- **A pair by the phase rule at θ between 3e-4 and 1e-3 is inside 1e-8 on levels A to C on all six orbits.** The single displacement that does best, the phase rule at θ = 3e-5, is 3.4e-8 there, and 1.1e-7 and 1.5e-7 on levels D and G.
- **On level D the figure stops falling with the displacement.** On `geostationary` it is the two models' difference (the base's Sun and Moon against the reference's), since the variational prototype shows the same 2.8e-8. On `transfer` and `molniya` it is not: the prototype is 5 and 11 times nearer the reference. What holds differences at 5e-8 to 8e-8 on the eccentric orbits with the Sun and the Moon on was not isolated.
- **Level G on `transfer` is the reference's own limit,** 1.4e-7 (the Phase 3 pre-check's §2): no rule goes below 1.5e-7 there, and the pairs give 1.5e-7 to 2.3e-7.
- **Levels E and F** (radiation pressure, and the orbits that cross the shadow) were not measured again. The Phase 3 pre-check found that the reference does not agree with itself beyond 1e-4 there, and that stands: this reference cannot hold them.
- A pair costs twenty-four runs. Times were not measured again; the Phase 3 pre-check gives 0.55 to 1.3 s for twelve runs at level D.

## 3. OE-7, E-5: the covariance

**The linear model against a Monte Carlo** (`e5_cov.py kepler`, `raw/e5-kepler.txt`). On each of the six orbits, a first covariance with the same sigma in each position component and in each velocity component (10 m and 0.01 m/s; 100 m and 0.1 m/s; 1 km and 1 m/s), carried 1.5 h (the two low orbits only), 6 h, 1 day, 3 days and 7 days. The linear answer is Φ P₀ Φᵀ with the reference's matrix, in radial, along-track and cross-track axes. The Monte Carlo is 4,000 seeded samples a case, each flown by the reference's exact Kepler propagator (two-body motion); the sampling error of a sigma is 1.1 %. 78 cases.

| What | Result over the 78 cases |
|---|---|
| Along-track sigma, samples over linear | 0.99 to 1.01 wherever the linear along-track sigma is under 1,000 km (70 cases). Beyond, 0.93 to 1.00 up to 2,750 km, and 0.76 on `transfer` at 7,780 km |
| Cross-track sigma, samples over linear | 0.98 to 1.05, except 1.31 on `transfer` at 1 km, 1 m/s and 7 days |
| Radial sigma, samples over linear | 1.00 to 1.03 while the along-track sigma is small; then it grows without limit: 1.04 (`station`, 100 m, 1 day), 3.2 (3 days), 28 (7 days), 255 (`station`, 1 km, 7 days), 825 (`sun-synchronous`, the same) |
| The samples' mean, radial | Inside the nominal orbit by the along-track sigma squared over twice the radius: −115 m against −114 m (`station`, 100 m, 1 day), −1,030 against −1,025 (3 days), −5,604 against −5,577 (7 days); on `gps` and `geostationary` at 3 and 7 days the same to 2 % |

- **What the linear model leaves out is the curve of the orbit.** A sample displaced along the track by T sits T² / 2r inside the straight axis. So the samples' mean is −σ_T² / 2r and their radial sigma is the linear one times √(1 + σ_T⁴ / (2 r² σ_R²)). That closed form gives 1.058, 3.195 and 27.6 for the three `station` rows above, against 1.044, 3.171 and 27.8 measured; on `gps` 1.590 against 1.586, on `geostationary` 2.935 against 2.907. Over the 24 near-circular cases where it predicts more than 1.05 it is within 3 % of the samples, except the two largest (1 km and 1 m/s over 7 days on the low orbits), where it is 8 % high. It is the figure a tool can show beside its answer, and it needs nothing but the linear answer itself.
- **On the two eccentric orbits the closed form does not hold in that shape.** On `transfer` the linear radial sigma is itself hundreds of kilometres and the samples follow it (1.01 to 1.02 until 7 days at 1 km); the samples' mean is off the nominal orbit by up to twice the closed form's figure, with either sign. It was not pursued.
- **With forces on, the same** (`e5_cov.py forces`, `raw/e5-forces.txt`): `station`, 1 day, 1,000 samples flown by the reference's numerical propagator (sampling error 2.2 %). At 100 m and 0.1 m/s the ratios are 1.025, 1.000, 1.006 at level A, 1.021, 1.000, 1.006 at level B and 1.021, 1.000, 1.006 at level D, and the mean sits 117 m inside at all three. At 1 km and 1 m/s the radial ratio is 3.46 at level A, 3.34 at level B and 3.32 at level D. The curve is the two-body orbit's; J2, the field, the Sun and the Moon do not change it at this accuracy.

**The reference's turn into the satellite's axes, and the velocity part** (`e5_cov.py axes`, `raw/e5-axes.txt`). The position block of a covariance in radial, along-track and cross-track axes is the same whatever is done with the velocity. The velocity block is not. Three turns were written out and set against the reference's `changeCovarianceFrame(orbit, LOFType.QSW)` at level D at the end of each orbit's span:

| Turn | Against the reference, whole matrix | Velocity sigmas on `station` after 1 day, m/s (radial, along-track, cross-track) |
|---|---:|---|
| Axes held still at the instant: position and velocity turned by the same matrix | 3e-5 to 1e-3 | 44.25, 0.357, 0.145 |
| The axes' rotation in the orbit's plane, h / r², taken out of the velocity | 2e-10 to 2e-6 | 0.151, 0.906, 0.145 |
| The plane's own turn about the radius taken out as well, r (a·N) / h, with the acceleration the state carries | 4e-17 to 4e-16 | 0.151, 0.906, 0.110 |
| The reference | | 0.151, 0.906, 0.110 |

- **The reference gives the velocity relative to axes that turn with the orbit, the plane's precession included.** A radial velocity sigma of 44 m/s (axes held) and one of 0.15 m/s (axes turning) describe the same covariance. An engine that shows rates, takes typed rates, or reads the velocity rows of a conjunction message has to say which it means; the app's reader takes the position block only today (`cdmCovariances`, `src/orbit/cdm.ts`). Which convention a conjunction message's velocity rows follow was not looked up here.
- As the Phase 3 pre-check found, the reference's covariance is Φ P₀ Φᵀ of its own matrix; these runs did not look at that again.

## 4. OE-7: the covariance from the object's own earlier element sets

The draft's §2 words the method: each earlier set carried to the newest set's epoch by SGP4, its difference from the newest set's state taken in the newest set's radial, along-track and cross-track axes, and the covariance of those differences. `tle_history.py` is that sentence as a reference, and a synthetic check of it. **It follows neither of the two papers the draft names beyond that sentence, and neither paper was read here;** which of them the tool follows is still to settle.

**The check.** For three committed element sets (the station, `tests/fixtures/gp/iss.tle`; from `tests/fixtures/sgp4/SGP4-VER.TLE`, a sun-synchronous satellite with an eccentricity under 1e-4, and a navigation satellite, which takes SDP4), a history is made in which the scatter is known: for each of 14 epochs spread over the two weeks before the truth's, a set is found, by Newton's method on SGP4, whose state at the newest epoch is the truth's state plus a draw from a known 6 × 6 covariance (sigmas 80, 900 and 60 m and 0.9, 0.08 and 0.07 m/s, with the correlations an orbit's motion makes); the newest set is made the same way with its own draw. The 15 sets are written as two-line text and read back by two SGP4s that share no code: the reference tool's `TLEPropagator` (Java, the tool's own implementation of the same published SGP4 and SDP4 theory; it is a separate code base, not a separate derivation, and whether its authors worked with Vallado's code in view was not checked, because the tool's documentation site refused an automated read) and the `sgp4` package 2.27 (Vallado's C++; the app's `src/orbit/sgp4.ts` is a port of the same code, so the package alone would not be an independent reference for it).

| | station | sun-synchronous | navigation |
|---|---:|---:|---:|
| The two SGP4s on the same text, states at the newest epoch | 1.8e-6 m | 1.9e-5 m | 1.0e-6 m |
| The two SGP4s, a sigma of the method against the other's | 1.7e-10 | 3.6e-9 | 5.5e-10 |
| The two SGP4s, a correlation against the other's | 2.5e-10 | 7.5e-9 | 2.8e-10 |
| The method against the 14 draws' own sigmas, worst of six | 1.2 % | 2.2 % | 4.8 % |
| A set's difference against its own draw, worst of 14 | 17 m | 15 m | 82 m |

- **As a reference for the arithmetic, the two tools agree to 4e-9 of a sigma or better.** A tool's own implementation, given the same file, can be held to the reference at a bound of that order plus its own SGP4's difference from the reference's, which `tests/sgp4.test.ts` already holds elsewhere. `raw/tle-make.txt` holds the three files, and `raw/tle-check.txt` the reference's 6 × 6 covariance for each.
- **The known scatter comes back to 1 to 5 %, and the remainder is the text.** Two-line text rounds the angles to 1e-4°, which is 12 m at the station's radius and 46 m at the navigation satellite's. A history's covariance has that floor whatever the method.
- **The correlations come back:** along-track position with radial velocity −0.887 against −0.887 of the draws, radial position with along-track velocity −0.971 against −0.971.
- **About the mean, or about zero.** The differences' mean is the newest set's own error with its sign turned (−88, −552, −118 m against a draw of +91, +321, +116 m, plus the earlier draws' own mean). The covariance about the mean gives the earlier sets' scatter. The second moment about zero adds the newest set's error and is up to twice as large in a sigma here (0.97 to 1.97 times on the station). The draft does not say which; they answer different questions.

**How many sets** (`tle_history.py least`, `raw/tle-least.txt`; 200 seeded histories for each count, at full precision, every set with the same scatter):

| Earlier sets | Along-track sigma returned over the one put in: median (5th to 95th percentile) | Radial, the same | 1 / √(2(n − 1)) |
|---:|---|---|---:|
| 3 | 0.83 (0.28 to 1.75) | 0.85 (0.26 to 1.64) | 0.50 |
| 5 | 0.92 (0.45 to 1.54) | 0.95 (0.45 to 1.39) | 0.35 |
| 8 | 0.98 (0.57 to 1.35) | 0.98 (0.51 to 1.35) | 0.27 |
| 14 | 0.97 (0.65 to 1.32) | 1.00 (0.74 to 1.37) | 0.20 |
| 30 | 1.01 (0.78 to 1.22) | 0.97 (0.80 to 1.18) | 0.13 |

The spread is what the count alone gives. A history of three sets returns a sigma anywhere from a quarter to nearly twice the truth; the least history the tool accepts is a choice between those rows.

**What it cannot show** (`tle_history.py bias`, `raw/tle-bias.txt`): with every set, the newest included, moved 500 m along the track and 50 m up, the sigmas returned are the same to 0.01 m and the mean of the differences the same to 0.05 m. An error common to all the sets is invisible to their differences.

**What this check is not.** Every synthetic set has the same scatter at the newest epoch whatever its age, and SGP4 carries each one exactly. Real sets are fitted to tracking, and a set two weeks old is further off at the newest epoch than one a day old; the differences of a real history measure SGP4's error over the span as well as the sets'. Whether the covariance this method returns for a real object is the newest set's true error was not tested here: that needs a truth orbit (the papers used GPS and laser ranging), and it is what the choice between the two papers is about.

## 5. OE-8: what the reference's `Range` and `RangeRate` are

`station`, level D, one site at 13.7° N, 100.5° E, 10 m (the Phase 3 pre-check's), observations every 10 s above 5° over one day: four passes of 360 to 410 s, the highest reaching 18.8° (`od_range.py models`, `raw/od-models.txt`).

**As constructed.** `Range(station, twoWay, date, value, sigma, weight, satellite)` and `RangeRate(station, date, value, sigma, weight, twoWay, satellite)` carry no modifier: no troposphere, no ionosphere, no bias. The station's twelve drivers (clock offset, drift and acceleration; three offsets of position; the prime meridian and the pole) are zero and none is selected for estimation. The date is the instant of reception at the site.

**The time of flight is always on.** It is not a modifier and has no switch.

| Quantity | Against the plain geometry at the instant of reception, largest over the day's passes | Along the highest pass |
|---|---:|---|
| One-way range | 37.3 m | +37 m at rise, +0.8 m at the nearest point, −31 m at set: the range times its rate over the speed of light |
| Two-way range less one-way | 2.6 m | −2.6 m at rise to +0.2 m at set |
| One-way range rate | 0.176 m/s | −0.05 m/s at 5° to −0.18 m/s at the nearest point |
| Two-way range rate less one-way | 0.009 m/s | |
| Azimuth (on the sky), elevation | 5.3″, 1.6″ | the satellite's motion during the flight time |

- **One-way is the satellite at the instant the signal left it against the site at reception.** A time-of-flight form written in the script from that sentence equals the reference's one-way range to 1e-8 m and its one-way range rate to 4e-11 m/s.
- **Two-way** is the mean of the up and down legs; the value is still a one-way distance in metres, not twice it.
- **The draft's first proposal, plain geometry at reception, is 37 m and 0.18 m/s from the reference's models** on this orbit. Against sigmas of 10 m and 0.1 m/s, which a radar reaches, that is not a correction to leave out by name.

**The corrections the reference can add, for their size** (the highest pass):

| Elevation | Troposphere on the range (`RangeTroposphericDelayModifier`, modified Saastamoinen, standard atmosphere) | On the range rate | Refraction on the elevation (`AngularRadioRefractionModifier`, ITU-R P.834) |
|---:|---:|---:|---:|
| 7° | +18 m | 0.30 to 0.35 m/s | +480″ to +490″ |
| 12° | +11 m | 0.14 to 0.17 m/s | +270″ |
| 19° | +7.4 m | 0.01 m/s | +143″ |

The refraction is 30 to 100 times the 5″ the time of flight makes in the angles, and 7 to 24 times the 1e-4 rad (20.6″) sigma used here.

## 6. OE-8: the reference's batch estimator on range and range rate

`BatchLSEstimator` with a `NumericalPropagatorBuilder` at level D, Gauss–Newton, on observations made by the reference's own models (two-way unless said), with sigmas of 10 m, 0.1 m/s and 1e-4 rad given to the estimator (`od_range.py fits`, `raw/od-fits.txt`). "Off the truth" is the distance of the fitted position from the true one. The formal sigma is the root of the summed position variances, with its along-track part in brackets. The condition number is that of the fitted state's correlation matrix.

**No noise.**

| Observations | One pass (42 instants), state fitted at the pass's first instant, started 100 m off | The first two passes (81 instants, 1.7 h apart), state fitted at the epoch, started 1 km off | Every pass of a day (4 passes, 160 instants), the same |
|---|---|---|---|
| Range | no convergence in 25 iterations | 3.6e-5 m; sigma 247 m (228); 1.4e8 | 5.1e-5 m; sigma 20.0 m (19.4); 7.2e6 |
| Range rate | no convergence | 1.4e-4 m; sigma 680 m (542); 7.0e8 | 8.8e-5 m; sigma 29.7 m (27.7); 8.9e6 |
| Range and range rate | no convergence | 1.2e-3 m; sigma 123 m (113); 5.1e7 | 1.2e-4 m; sigma 15.9 m (15.3); 7.2e6 |
| Azimuth and elevation | 3.0e-6 m; sigma 641 m; 4.8e3 | 1.6e-5 m; sigma 313 m (259); 2.7e6 | 5.0e-5 m; sigma 119 m (107); 4.2e6 |
| Range with azimuth and elevation | 3.1e-7 m; sigma 50 m; 1.1e3 | 2.5e-5 m; sigma 157 m (145); 5.4e7 | 4.8e-5 m; sigma 19.7 m (19.1); 7.1e6 |
| All three | 3.7e-6 m; sigma 42 m; 8.4e2 | 9.5e-4 m; sigma 106 m (97); 3.7e7 | 1.1e-4 m; sigma 15.7 m (15.1); 7.1e6 |

- **The reference serves for range and range rate.** From two passes or more it recovers the truth to 1e-3 m or better from every combination, one-way as well as two-way (one day, one-way: 4.9e-5 m).
- **One pass from one site without angles is not an orbit.** Gauss–Newton does not converge. The Levenberg–Marquardt optimizer returns a state 0.07 to 0.2 m from the truth from range rate alone and from both together, with a formal sigma of 3,200 to 3,500 km and a condition number of 5e12 to 2e13, and fails on range alone ("matrix is singular"). The answer it returns is the start it was given. This is the case the tool has to name, beside the one pass of angles the Phase 3 pre-check found.
- **One pass with angles is an orbit at the pass.** The formal sigma is 641 m from angles alone and 42 to 50 m with range; the Phase 3 pre-check's 380 km was one pass of 7 observations fitted at an epoch hours earlier.
- **The condition number does not separate the cases by itself.** It is 1e3 for the one pass with angles fitted at the pass, and 1e7 to 1e9 for the well-determined fits at an epoch hours before the data, where position and velocity at the epoch are strongly tied. A threshold on it has to be read with where the state is fitted.

**With noise** (`od_range.py noise`, `raw/od-noise.txt`): every pass of the day, seeded noise at the sigmas given, thirty draws a case.

| Observations | The error against the whole formal covariance, dᵀ C⁻¹ d / 6, mean of thirty (1 expected, spread 0.11) | Error over formal sigma, RMS of 180 | Largest | Residual RMS |
|---|---:|---:|---:|---|
| Range | 0.95 | 1.01 | 2.3 | 9.83 m |
| Range rate | 0.95 | 0.96 | 2.7 | 0.0983 m/s |
| Range and range rate | 0.94 | 0.90 | 2.2 | 9.97 m, 0.0996 m/s |
| All three | 1.07 | 1.19 | 3.1 | 9.82 m, 0.0979 m/s, 1.005e-4 rad |

The errors are the size the formal covariance says, and the residuals give back the noise put in. The first draw of the range fit is 12 m from the truth with a formal sigma of 20 m. The six components of one fit are strongly tied to one another, so the measure against the whole covariance is the one to read.

**Observations made by plain geometry, fitted by the reference** (`od_range.py mismatch`, `raw/od-mismatch.txt`): every pass of the day, no noise, the observations computed with no time of flight and the estimator's models left as they are.

| Observations | Off the truth | Formal sigma | Residual RMS |
|---|---:|---:|---|
| Range and range rate, two-way | 46.3 m | 15.9 m | 2.8 m, 0.023 m/s |
| Range and range rate, one-way | 48.9 m | 15.9 m | 2.9 m, 0.024 m/s |
| Azimuth and elevation | 43.6 m | 119 m | 2.3e-6 rad |
| All three | 46.3 m | 15.7 m | 2.8 m, 0.023 m/s, 2.6e-6 rad |

A model without the time of flight moves the fitted orbit by 44 to 49 m, three times the formal sigma of the range fits, and the residuals do not show it: they stay under the noise a user would give. The shift is of the size of the satellite's travel during the flight time (7.7 km/s for 3 to 6 ms).

**Not tried:** the drag and radiation coefficients as fitted parameters; a second site; range and range rate with the troposphere on in the estimator; noise on one or two passes; an eccentric or a high orbit.

## 7. OE-9: the node's rate and the nodal period by the reference

The draft's §6 item 1 asks for a tool that shares no code with the engine. The OE-9 pre-check's own figures are the app's Cowell runs, read through the app's conversion to mean elements. Here each of its orbits is written out as a first state in GCRF (`node/oe9_cases.mjs`: mean elements with e = 0.001 and the perigee at 90°, through `oscFromMean`, set on the true equator of the run's middle instant, epoch 2025-01-01 00:00 UTC, as the pre-check did), flown by the reference's numerical propagator in PF-16's field (zonals to J20, or 20 × 20; no Sun, Moon, radiation or drag), and measured with **no conversion to mean elements at all**: the instants and right ascensions of the upward crossings of the true equator, found by a cubic through states 10 s apart (`oe9_reference.py`, `raw/oe9-run.txt`). The node's rate is a straight line through the crossings' right ascensions, and the nodal period a straight line through their instants. **The elements and the crossings are on the true equator of the run's middle instant, held fixed** (the reference's TEME of that instant, frozen), not on GCRF.

The app's side was run again from main with the pre-check's method (`meanFromOsc`, a straight line), and its figures here equal the pre-check's printed ones to the last digit.

**The four orbits, 30 days.** Models: the three closed rates of the pre-check's §1, against the reference.

| Orbit | Field | Node rate, reference, °/day | The app's Cowell run | first | second | zonals | Nodal period, reference, s | The app's less the reference's, s |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 705 km, 98.2° | zonals to J20 | 0.981867 | 0.981868 | +0.2833 % | +0.2038 % | −0.0032 % | 5,939.7551 | −0.0009 |
| 705 km, 98.2° | 20 × 20 | 0.982084 | 0.982084 | +0.2611 % | +0.1816 % | −0.0253 % | 5,939.7324 | −0.0009 |
| 786 km, 98.6° | zonals to J20 | 0.989368 | 0.989369 | +0.2711 % | +0.1942 % | −0.0031 % | 6,041.7102 | −0.0007 |
| 786 km, 98.6° | 20 × 20 | 0.989566 | 0.989566 | +0.2511 % | +0.1742 % | −0.0230 % | 6,041.6882 | −0.0007 |
| 420 km, 51.6° | zonals to J20 | −4.951212 | −4.951212 | −0.0041 % | +0.0753 % | +0.0004 % | 5,573.8905 | +0.0003 |
| 420 km, 51.6° | 20 × 20 | −4.951295 | −4.951294 | −0.0058 % | +0.0736 % | −0.0013 % | 5,573.7291 | +0.0002 |
| 1,336 km, 66.04° | zonals to J20 | −2.077333 | −2.077333 | +0.1114 % | +0.0953 % | −0.0010 % | 6,745.3411 | +0.0001 |
| 1,336 km, 66.04° | 20 × 20 | −2.077272 | −2.077273 | +0.1143 % | +0.0982 % | +0.0019 % | 6,745.2071 | +0.0002 |

- **The reference confirms the pre-check's table.** The two tools' node rates differ by at most 1e-6 °/day, 0.0001 %, and the three models' percentages are the pre-check's to 0.0001 %.
- **The two tools agree state by state.** With the reference's own Earth orientation given to the app, the largest distance between the two trajectories over the 30 days is 0.06 to 0.28 m. As the pre-check flew them, with PF-16's Earth orientation of March 2024 held for January 2025, it is 4 to 35 m; no rate above changes at the digits shown.
- **Three ways of reading the reference's rate agree** in the zonal field to 2e-6 °/day: the line through the crossings, the first crossing to the last, and a line through the osculating node at every state. In the 20 × 20 field the first crossing to the last is up to 0.004 % (up to 0.00016 °/day) from the line, which is what a rate read from two instants carries there.
- **The nodal period.** The app's figure is the rate of its mean argument of latitude; the reference's is the crossings themselves. They differ by 0.0001 to 0.0009 s a revolution. Over a 16-day cycle 0.0005 s is 0.12 s of the Earth's turn, 50 m of track. What makes the difference was not looked into; the crossings are what a track that repeats is made of.

**The equator the node is read on** (the eight 30-day rows; the two fields give the same figures to the digits shown, and 98.6° reads +0.0084 % in the first row).

| Read on | 98.2° and 98.6° | 51.6° | 66.04° |
|---|---:|---:|---:|
| GCRF in place of the held true equator (the same crossings' rate) | +0.008 % | +0.158 % | +0.056 % |
| The true equator of each instant in place of the one held | +0.0039 % | −0.0006 % | −0.0014 % |

- The first row is the error the pre-check's first issue made, measured here on one trajectory: 0.16 % at 51.6°.
- **The second row is larger than the third model's own miss on the sun-synchronous orbits** (0.0039 % against 0.0032 %). It is the precession of the equinox: the Sun's rate the app uses, 2π in 365.2422 days, is the rate against the equinox of date, and a node read on an equator held still keeps the Sun's rate against the stars, 2π in 365.2564 days, which is 0.0039 % less. The draft's §6 item 5 names this; a bound "near 0.003 %" has to say which equator, and the solver which Sun.

**The two cycles**, one cycle long and a little more, with the pre-check's axes and inclinations as its report prints them (to 0.1 m and 0.0001°). The miss is given two ways: by the pre-check's measure, N nodal periods of the Earth's turn against the node less D turns, with the reference's rates; and directly, the Earth-fixed longitude of crossing N + 1 against crossing 1 in the reference's Earth-fixed frame. The two have opposite signs by their definitions; the sizes are given.

| Cycle | Orbit | Field | Nodal period, reference less D days over N, s | Node rate, reference, less the Sun's 0.985647, °/day | Miss, the pre-check's measure | Miss, longitudes | The app's run, its measure |
|---|---|---|---:|---:|---:|---:|---:|
| 233 in 16 days | today's axis 7,077.7216 km, 98.2099° | zonals | −0.0937 | +0.000032 | 10.18 km | 10.25 km | 10.24 km |
| 233 in 16 days | the pre-check's 7,077.7966 km, 98.2099° | zonals | +0.0004 | −0.000004 | 0.06 km | 0.01 km | 0.00 km |
| 233 in 16 days | the pre-check's 7,077.8145 km, 98.2082° | 20 × 20 | +0.0005 | +0.000002 | 0.05 km | 0.02 km | 0.00 km |
| 143 in 10 days | today's axis 7,164.2577 km, 98.5682° | zonals | −0.0908 | +0.000033 | 6.06 km | 6.10 km | 6.07 km |
| 143 in 10 days | the pre-check's 7,164.3298 km, 98.5682° | zonals | +0.0003 | −0.000002 | 0.02 km | 0.02 km | 0.00 km |
| 143 in 10 days | the pre-check's 7,164.3470 km, 98.5667° | 20 × 20 | +0.0002 | +0.000012 | 0.00 km | 0.04 km | 0.00 km |

- **Today's axis misses by 10.2 km and 6.1 km a cycle by the reference too,** and its nodal period is 0.09 s short.
- **The pre-check's answers close within 0.06 km and keep the Sun's rate within 0.000012 °/day** (0.0012 %, 0.0001° of inclination) by a tool and a measure that share nothing with the run that solved them. What is left, 0.00 to 0.06 km, is of the size of the difference between the two readings of the nodal period.
- **In the 20 × 20 field over one cycle the node's rate depends on how it is read** at 0.001 %: for 143 in 10 days the line through the crossings gives 0.985659, the first crossing to the last 0.985664, the line through the osculating node 0.985653, and the app's mean elements 0.985649, on trajectories 2 cm apart. In the zonal field the same four agree to 0.0004 %.

**What "the axis" is.** For the first state of each of the four orbits, three of the reference's own theories were asked for the mean semi-major axis (`FixedPointConverter`):

| Orbit, the mean axis the app started from | Brouwer–Lyddane (J2 to J5) | Eckstein–Hechler (J2 to J6) | DSST (zonals to J20) |
|---|---:|---:|---:|
| 7,083.1370 km, 98.2° | −148.7 m | −54.2 m | −38.8 m |
| 7,164.1370 km, 98.6° | −143.4 m | −52.4 m | −37.3 m |
| 6,798.1370 km, 51.6° | −49.4 m | −2.7 m | +0.6 m |
| 7,714.1370 km, 66.04° | −71.4 m | −25.0 m | −15.3 m |

The mean inclinations agree with the app's to 0.0001°. The mean axis does not: one state's mean axis spans 50 to 150 m over the four conversions. Why each differs was not looked into. It bears out the pre-check's §4: an axis is a figure of the conversion that made it, and a solver's answer can be judged to metres only as a state, by the nodal period and the node's rate of the orbit it flies.

## 8. Figures a brief can take

None of these is a bound. Each is what was measured, with the section it comes from.

1. **OE-7, §4 item 1** is done: the environment is made and reproduces (§1).
2. **OE-7, E-3:** the phase rule as a pair, with its formula (§2); 2e-9 on levels A to C, 8e-8 on level D and 1.5e-7 on level G as the worst measured; `geostationary` D and `transfer` G are the references' own limits; levels E and F are not held.
3. **OE-7, E-5:** the arithmetic's reference is the reference's matrix (the Phase 3 pre-check); the Monte Carlo holds the along-track and cross-track sigmas to the sampling error up to 1,000 km; the radial sigma and the mean have a closed form for what the linear model leaves out, good to a few per cent on near-circular orbits and not on eccentric ones (§3). The convention of the velocity block has to be named (§3).
4. **OE-7, the history:** the reference and its three files (§4); 4e-9 between two SGP4s that share no code; the text's rounding, 12 to 46 m for one angle and 15 to 82 m a set as measured; the table of counts; the two things the method does not measure (a common error; whether the scatter is the true error).
5. **OE-8:** the reference's definitions of one-way and two-way range and range rate, and the sizes of the time of flight, the troposphere and the refraction (§5); recovery of the truth to 1e-3 m without noise; the unusable one-pass cases; the 46 m a model without time of flight costs (§6).
6. **OE-9:** the reference's node rates and nodal periods of §7's two tables; the two tools' agreement (0.0001 % in rate, 0.001 s in period, 0.3 m in 30 days); the dependence on the equator (0.0039 % between held and of date on sun-synchronous orbits) and, in the 20 × 20 field over one cycle, on the reading (0.001 %); a way to judge an answer that needs no conversion (crossings), for the proposed check of the axis. The reference does not supply Vallado's Example 11-2, and it was not looked for here.

## 9. Not tried

- Levels E and F for E-3; a browser; times.
- A Monte Carlo with forces at more than one orbit and span; a first covariance that is not the same in every component; the closed form for the curve on eccentric orbits.
- The two papers on element-set histories; a real history; sets whose scatter grows with their age.
- The items listed at the end of §6.
- For OE-9: an eccentric sun-synchronous orbit; a cycle solved by the reference itself from mean elements (it would be a figure of the reference's conversion, §7); the Sun and the Moon, drag and radiation on the cycles; why the mean axes of §7's last table differ; Vallado's Example 11-2.

## 10. What could make this wrong

- **One session, one machine, one day, and no second reader.** The scripts are new code. What stands for them is said in each section: the reproduction of the earlier figures (§1), the agreement of two SGP4s (§4), the time-of-flight form that equals the reference's value (§5), and the agreement of the reference's crossings with the app's run (§7).
- **The Monte Carlo and the fits use one seed each.** The sampling errors are given beside the figures.
- **The synthetic history is made with the `sgp4` package and checked with it and with the reference.** A fault in the way the sets are made that both read alike would not show.
- **One site, one orbit and one day for OE-8.** The passes are low (under 19°); a high pass has a larger range rate change and a smaller troposphere.
- **The reference is one tool.** For OE-9 the two tools agree, which is not the same as both being right; the measurement by crossings shares no element conversion with either, which is why it was chosen.

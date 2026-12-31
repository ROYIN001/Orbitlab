# S20 Phase 5, topic 7: how far off an element set may be, and what a close approach is worth

> **สรุปสำหรับเจ้าของ (ภาษาไทย)**
> - หน้าเว็บบอกว่าดาวเทียมอาจคลาดจากตำแหน่งที่คำนวณได้เท่าใด โดยใช้ตารางปี 2008 กับการโตวันละ 1.5 กม. ตามแนวโคจร งานนี้เทียบตารางนั้นกับวงโคจรจริงที่วัดได้แม่นยำของดาวเทียม 18 ดวงเป็นครั้งแรก (4 ดวงใช้ชุดค่าของปี 2026 อีก 14 ดวงใช้ชุดค่าของปี 2012-13)
> - ตารางเดิมใกล้ค่าจริงภายในสองเท่าเพียง 28 จาก 100 จุดตรวจ ส่วนวิธีใหม่ซึ่งดูจากชุดค่าย้อนหลัง 30 วันของวัตถุนั้นเองได้ 80 จาก 100 เฉพาะดาวเทียมปี 2026 ได้ 36 จาก 36 (ตารางเดิม 17 จาก 36)
> - เศษซาก Fengyun-1C: ตามเกณฑ์ที่เขียนไว้ครั้งแรก (นับวันที่ 1 ด้วย) ไม่มีวิธีใดผ่าน ที่ 3 และ 7 วันวิธีใหม่ได้ 73 จาก 100 ตารางเดิม 48
> - เกณฑ์ที่เขียนไว้ครั้งแรกต้องผ่านทั้งสองกลุ่ม **ถ้าตัดสินตามนั้นตรง ๆ คำตอบคือ "ยังไม่แสดงว่าดีกว่า" และงานต้องหยุดที่การบอกบนหน้าเว็บว่าตารางเดิมพลาดเท่าไร** งานเดินต่อโดยอ้างข้อแก้ไขเกณฑ์ข้อที่ 4 ซึ่งเขียนหลังเห็นข้อมูลครึ่งที่เปิด แต่ก่อนเปิดครึ่งที่ปิดไว้ (เหตุผลอยู่ในข้อ 3) ข้อแก้ไขนั้นไม่ได้เขียนว่ายกเลิกการหยุด การทำต่อเป็นการตีความของผู้ทำงานเอง เจ้าของได้รับแจ้งเรื่องนี้บนการ์ดก่อนรวม และตอบ "ให้ขึ้นเว็บ" (31 ธันวาคม 2026)
> - วิธีใหม่ใกล้ค่าจริงกว่า แต่ไม่ได้แปลว่าเผื่อไว้ปลอดภัยกว่า และยังแคบกว่าความจริงอยู่บ้าง จึงคงชั้น D (ค่าประมาณ) ไว้
> - ความน่าจะเป็นที่จะชนกันจากข้อมูลสาธารณะไม่นิ่ง การเข้าใกล้ครั้งเดียวกันที่คำนวณล่วงหน้า 7 วันกับ 3 วันต่างกันเกินสิบเท่าใน 84 % ของ 44 กรณี หน้าเว็บจึงให้ "โอกาสผ่านใกล้กว่า 2 กม." เป็นตัวเลขหลัก และบอกความน่าจะเป็นที่จะชนกันเป็นช่วง
> - ยังไม่ได้ตรวจ: ดาวเทียมค้างฟ้า (รวมไทยคม) วงโคจรที่รีมาก สถานีอวกาศและดาวเทียมที่ต่ำกว่า 890 กม. ในปี 2026 วัตถุที่เพิ่งปล่อย และชุดค่าที่เก่ากว่าราวหนึ่งสัปดาห์

| Field | Value |
|---|---|
| Package | S20 Phase 5, topic 7 (the last open item of stage 3C: collision probability from an object's own history) |
| Authorization | Owner's answer "ครบเจ็ดข้อ" on the Phase 5 card, 2026-12-29T09:26Z; the merge, asked separately because figures, wording and one group of assertions change: "ให้ขึ้นเว็บ", 2026-12-31T00:02Z |
| Class | D before and after: an estimate. The rule for leaving class D was not met |
| Files | `src/orbit/uncertainty.ts`, `set-scatter.ts`, `pass-odds.ts`, `src/provider/set-scatter.ts`, `scripts/refresh-scatter.ts` |

## 1. The question, and the rule fixed beforehand

The page gave every object a one-sigma box from Flohrer's table of 2008 by
class of orbit, plus 1.5 km a day along the track. Two questions, in this order:

- **A.** How far is that box from the real error?
- **B.** Is a box made from the object's own earlier element sets nearer? If
  not, no probability is built on it.

The groups, the split into an open and a closed half, the measures and the rule
were written before any error was computed; fifteen amendments were added
before the closed half was opened (once, 2026-12-29T10:00Z), with the SHA-256
of every program that scored it. The rule: over 1, 3 and 7 days and the three
axes, at least two thirds of the cells **near** (the 68.3 % error between half
and twice the stated sigma) and 10 points more than the table; a better log
score for two thirds of the objects; and **cover** (the share of errors within
two sigma, 95 % if all were right) between 85 and 99 %. The first two without
the third is "better than the table, still class D". **Both groups, low orbit
and debris, had to pass.** Otherwise the answer was "not shown to be better":
stop there, and say on the page how far off the table was.

## 2. The data

| Group | Objects judged (closed half) | Taken as the truth |
|---|---|---|
| Low orbit, sets of 2026 | Jason-3, Sentinel-6A, Sentinel-6B, SWOT | first 24 hours of the operators' laser-ranging predictions (CPF) |
| Low orbit, sets of October 2012 to April 2013 | Ajisai, Stella, Starlette, LARES, Larets, BLITS, Beacon-C, Jason-1 and 2, HY-2A (CPF); GRACE-A and B, TerraSAR-X, TanDEM-X (GFZ) | as named |
| Debris of Fengyun-1C, sets of 2026 | 682 (648 at 3 and 7 days) | the object's own newer set: no precise orbit of debris exists, so an error that both sets share cannot be seen |
| Navigation satellites (reported, not decisive) | 14 GPS and 14 BeiDou below 25,000 km; 2 BeiDou at 36,000 km | ESA's final multi-GNSS orbits |
| Passive satellites higher up, sets of 2012-13 (reported, not decisive) | LAGEOS-1 and 2, Etalon-1 and 2 | CPF |

- The sets of 2026 are the ones this site published: 144,456 sets of 2,466
  objects in the 270 builds that GitHub still keeps. From 3 to 23
  November 2026 those builds carried almost no new sets.
- CryoSat-2 was left out before the opening (its predictions differ from the
  next day's by 538 m). Envisat and ZY-3 have no prediction files for the dates.
- TerraSAR-X, TanDEM-X and SARAL of 2026 and half of the debris and navigation
  satellites were the open half, on which the method was chosen.

## 3. What was found

**The table's box against the real error** (error over box, median over
objects; 1 is right, 3 is three times too narrow, 0.1 ten times too wide):

| | 1 day R / T / N | 3 days | 7 days |
|---|---|---|---|
| 4 satellites, sets of 2026 | 0.95 / 0.28 / 1.28 | 1.18 / 0.13 / 1.68 | 2.79 / 0.11 / 3.16 |
| 14 satellites, sets of 2012-13 | 2.37 / 0.47 / 2.14 | 2.52 / 0.25 / 2.48 | 3.53 / 0.30 / 3.52 |
| debris (differences, so a lower bound) | 0.36 / 0.12 / 0.24 | 1.00 / 0.19 / 0.62 | 2.32 / 0.50 / 1.28 |

Debris along the track at 7 days depends on the height: 18 times too narrow
below 450 km (7 objects), about right at 600 to 700 km, 6 times too wide above
800 km.

**The boxes judged.** *Formula* is the usual growth (§4) without a history;
*own* multiplies it by the object's own factor.

| Closed half | near: table / formula / own | cover: table / formula / own | own better than the table for (score) |
|---|---|---|---|
| Low orbit, 18 satellites | 0.28 / 0.65 / **0.80** | 0.64 / 0.68 / 0.79 | 18 of 18 (16 if errors count without a cap) |
| of these, 4 with sets of 2026 | 17, 33 and **36** of 36 | 0.84 / 0.91 / 0.92 | 4 of 4 |
| of these, 14 with sets of 2012-13 | 0.23 / 0.57 / **0.75** | 0.63 / 0.66 / 0.78 | 14 of 14 |
| Debris, rule as first written (1, 3, 7 days) | 0.34 / 0.54 / 0.54 | 0.92 / 0.99 / 0.99 | 97 % of 682 |
| Debris at 3 and 7 days | 0.48 / 0.72 / 0.73 | 0.87 / 0.98 / 0.99 | 94 % of 648 |
| Debris at 1, 3, 7 days, an epoch error put back | 0.59 / 0.94 / 0.95 | 0.88 / 0.96 / 0.96 | 98 % of 682 |

- **Low orbit: better than the table, still class D** (cover 0.79 where 0.85
  was asked).
- **Debris: as first written the rule is not met** by any box: near 0.54 where
  two thirds are asked. The two other lines were fixed after the open half was
  seen and before the closed half was opened; under both, own history is better
  than the table (at 3 and 7 days still class D: cover 0.991 against at most 0.99).
- **So by the rule as first written the answer to B is "not shown to be
  better", and the work would have stopped there.** It went on under amendment
  4, whose reason is this: a difference between two sets of one object does not
  hold the error both share, and one day after the epoch that is most of the
  box, so a box that is right about the real error must look too wide there.
  The open half had shown the same failure. The amendment says when "better than
  the table on debris" may be said; it does not say that the stop is lifted.
  Going on was a reading of it by those who did the work, and whether it is
  right was the owner's to decide with the merge. Told so on the card, the owner
  answered "ให้ขึ้นเว็บ", put it on the site (2026-12-31,
  [DECISIONS](../../DECISIONS.md)).
- **History itself helps** on the 18 satellites (+15 points over the formula),
  chiefly on sets from before March 2013, when the archive's sets changed in
  kind. On the four satellites of 2026 the difference is too small to tell (a
  better score for 2 of 4); for debris it is not shown (+0.5 points).
- **Nearer is not safer.** Along the track, low-orbit errors beyond twice the
  box came in 22 % of the cases with the own box, 42 % with the formula and
  12 % with the old, wider one.
- **Navigation satellites** at the epoch are 2.8 / 2.4 / 1.4 times farther off
  than the table says (closed half; 3.0 / 5.1 / 1.7 in the open one). The new
  box is better for all 28 below 25,000 km: near 0.89 where the table has 0.29,
  cover 0.97 where it has 0.69.
- **LAGEOS and Etalon**, passive satellites at 5,900 and 19,100 km: near 0.53
  against the table's 0.31, cover 0.89 against 0.71. The box is too wide in
  height there and too narrow across the track.

**Close approaches** (3,287 closed ones of satellites at 550 to 1,000 km with
the debris, of 5 November to 21 December 2026, against the sets nearest the pass):

- A collision probability from such sets is not stable. For one approach, the
  values worked out 7 and 3 days ahead differ more than tenfold in 84 % of 44
  cases, more than a thousandfold in 75 %. Halving and doubling the box changes
  it by a median factor of 296 at 3 days and 951 at 7. The largest value over
  all box sizes (Alfano's maximum) is no bound either: at 7 days it lay below
  the value from the newest sets in 8 of 11 cases (both halves).
- Of 71 approaches listed 7 days ahead as nearer than 5 km, 28 passed farther
  away. Of 32 that came within 2 km (both halves), 15 were not on such a list.

**The chance of passing within 2 km** (`src/orbit/pass-odds.ts`). This check was
made after the closed half was spent and was not registered, so it is
exploratory. It holds 3,142 approaches of 25 November to 20 December 2026
nearer than 10 km as predicted, 2,741 of them with the debris; 99 came within
2 km (92 with debris), by the sets nearest the pass, not by a measurement. Each
was predicted up to three times, 1, 3 and 7 days ahead: 5,580 predictions, whose
chances add up to 209, and 200 came true.

| It said | 5 to 20 % | 20 to 50 % | 50 to 80 % | 80 to 99 % | over 99 % |
|---|---|---|---|---|---|
| predictions | 313 | 139 | 65 | 48 | 38 |
| said, on average | 0.11 | 0.31 | 0.66 | 0.92 | 1.00 |
| seen | 0.09 | 0.29 | 0.72 | 0.92 | 0.97 |

- Between two satellites it said more than was seen: from 5 to 80 % 13 passes
  against 5 (59 predictions).
- Pairs slower than 500 m/s against each other were left out, here and in the
  approaches above, and for that reason the app gives them no odds. Some of
  them fly together, and the integral takes the errors of the two as
  independent: with the sets of 29 December 2026 TerraSAR-X and TanDEM-X, 250
  to 600 m apart, would have got 73 to 90 % on the first day and 16 to 20 % a
  week ahead, for a distance they always keep. The straight line that the integral
  takes holds for most of the others: against motion bent with the orbit (12,000
  draws a case) it agrees down to 10 m/s for two in crossing planes, and fails
  for two in one plane below some 100 m/s (0.09 where 0.14 is right, at 50 m/s
  with 20 km of error along the track). In the week from 28 December 2026 the
  230 low satellites of the catalogue have 1,670 approaches within 10 km to any
  object in it, most of them debris; 19 are at 20 to 500 m/s, 18 of these with
  debris.
- The first draft of this report counted some passes twice (both satellites of
  a pair, and each of the three predictions as a pass): it said 223 of 3,303.

## 4. What the app does now

- **The box** (`uncertainty.ts`): at the epoch Flohrer's table as before, with
  264 / 1,707 / 160 m measured for near-circular orbits of 2,000 to 25,000 km.
  Then a growth, added as squares: 38 / 120 / 38 m a day R / T / N below
  2,000 km (88 / 276 / 34 above), and along the track 0.23 of the displacement
  that the set's own drag terms make by then, with the height that goes with it.
- **Where those figures come from:** the growth below 2,000 km and the share of
  the drag were fitted on the open half of the Fengyun-1C debris, each object
  against its own later sets, not on precise orbits; those for 2,000 to
  25,000 km on ESA's precise orbits of the open half. Precise orbits of low
  satellites only judged them.
- **The object's own factor** (`set-scatter.ts`): how far its earlier sets of
  the last 30 days, carried to the epochs of later ones, scattered against that
  growth, one factor per axis. The sets must reach back 30 days, with eight of
  them in the 30 days before the last; after a gap in the sets the factors can
  rest on one to two weeks.
- **Where nothing was judged** (geostationary, eccentric, perigee above
  25,000 km) the old 1.5 km a day stays, and the page says it is not checked.
  Three inclined BeiDou satellites at 36,000 km were compared: the old box is
  mostly 2 to 10 times too narrow for them in height and across the track, about
  right along it from the third day, and the new one did not fit either (cover
  0.73), so the page says that it is too small there.
- **What differs from the program that was judged,** all of it added after the
  opening:
  - the height that goes with the drag, because objects with a perigee below
    350 km were off in height by 6.7 times the box at 7 days (68.3 % of 423
    cases, 20 objects); with it by 1.5 times, and by 1.2 with the object's own
    factor (14 objects);
  - the radial part of the history as a difference of heights, not along a
    straight axis: on that axis two objects 100 km apart on one orbit differ by
    700 m in height, and those coming down got a far too large factor. Never more
    in height than the perigee's own height;
  - along the track no wider than not knowing where on the orbit the object is;
  - no new growth above 25,000 km or at an eccentricity of 0.1 and more, where
    the judged program had one; factors rounded to two decimals.

  Low orbit and debris were scored again with the app's code: no verdict of §3
  changes and no figure moves by more than 0.002. Navigation satellites have no
  drag term. The probabilities 7 and 3 days ahead were not worked out again; the
  chance of passing within 2 km was, and stands as printed.
- **The factors are made at publishing.** `npm run scatter` reads the
  `data/satellites.json` of the last 64 days' builds from GitHub's own store,
  one small range of each archive, and writes `data/set-scatter.json` (50 kB,
  2,011 of 2,466 objects, 45 seconds). It looks back twice as far as a factor
  needs because of times without new sets: with 34 days, the hole of November
  would have left 121 factors on the 8th. Nothing is kept between runs. When
  the store cannot be read, or gives fewer than 100 factors, the file already
  there stays. A factor is used only for a set within 45 days of it, and without
  one the usual growth stands: so it is in a build that keeps the committed
  catalogue of September.
- **The approach list** gives the chance of passing within 2 km first, and the
  probability of a collision from the lowest to the highest value over half to
  twice the uncertainty. Both are worked out with the screening, for the size it
  was run with.
- **Position uncertainty** (OE-7) starts from this estimate, with the growth of
  the first day; it takes one growth a day, so for a low orbit it falls behind
  the page's estimate, which stands beside its result. For a geostationary or an
  eccentric orbit nothing changes: it starts from the same figures as before.

## 5. Before and after

The catalogue of 28 December 2026. One sigma, m, R / T / N:

| | set's age | before | after |
|---|---|---|---|
| THEOS-2 | 1 day | 115 / 2,017 / 137 | 122 / 534 / 138 |
| | 7 days | 115 / 11,017 / 137 | 302 / 2,106 / 173 |
| THEOS | 7 days | 91 / 10,928 / 114 | 234 / 4,297 / 241 |
| Landsat 8 | 7 days | 115 / 11,017 / 137 | 270 / 1,755 / 178 |
| ISS | 1 day | 107 / 1,808 / 169 | 114 / 1,006 / 221 |
| | 7 days | 107 / 10,808 / 169 | 294 / 45,935 / 1,014 |
| THAICOM 8 | 7 days | 357 / 10,932 / 83 | the same |

THEOS-2's nearest approaches of the following week, radius 10 m:

| | miss | before: probability of a collision | after: within 2 km | after: probability of a collision |
|---|---|---|---|---|
| COSMO-SkyMed 4, 4 January 13:33 (Bangkok time) | 2.08 km | below 10⁻¹⁰ | 10 % | below 10⁻¹⁰ to 6.8 × 10⁻⁷ |
| Fengyun-1C debris 31384, 1 January | 2.66 km | below 10⁻¹⁰ | 2 % | below 10⁻¹⁰ to 1.9 × 10⁻⁸ |
| COSMO-SkyMed 4, 4 January 11:07 (Bangkok time) | 2.87 km | below 10⁻¹⁰ | 17 % | 7.2 × 10⁻¹⁰ to 2.0 × 10⁻⁶ |

Which approaches are found, when and how near does not change.

## 6. Limits

- Not checked at all: geostationary satellites, eccentric orbits, stations or
  any satellite below 890 km with sets of 2026, rocket bodies, new objects,
  other debris, GLONASS and Galileo, sets older than about a week (the chart
  runs to 14 days), times before the epoch, and correlation between the axes.
- Two geostationary satellites get no odds: nearly every pair of them (95 %)
  passes at less than 500 m/s, and their uncertainty was not checked.
- The four satellites of 2026 are well-tracked, controlled ones; three share
  one height (1,336 km).
- A satellite that manoeuvres is worse than its box. TerraSAR-X and TanDEM-X
  were raised every 4 to 5 days in 2012-13 and are 53 and 55 km (68.3 %) from
  the prediction after a week. In 2026 the 7-day along-track box held every case of theirs
  without a burn between, and 60 to 71 % of those with one.
- For a low satellite without a usable history the formula is too small along
  the track: at 7 days the error is 2.4 times the box (median), up to 10.
- Sets with a negative drag term (72 of 2,466 objects, 2.9 %) do not follow the
  law of the drag's share: at 7 days their difference along the track is 2.2
  times the box (68.3 %), and 34 % are beyond twice the box, against 3 % for
  other low objects. The page does not mark them.
- For an object within weeks of re-entry the box is rough. Its height is read
  as a height above the ground (68.3 % within 1.5 times at 7 days, §4), but the
  odds of an approach use it as a box with straight sides, which does not bend
  with an orbit along which the error is thousands of kilometres.
- At an eccentricity near 0.1 the drag's displacement is up to 20 % off.
- Space-Track's user agreement warns that a public element set "should not be
  used for conjunction assessment prediction", and NASA's handbook of 2026 says
  that such sets, taken alone, should not be the basis of a decision about a
  risk. The page says that these are approaches worth a closer look and that a
  small figure does not mean safe.

## 7. How it was reviewed

- **Before the opening:** the open half computed again in another language, and
  an adversarial review of the reading (amendments 1 to 15 come from them).
- **After it:** the results for low orbit and debris computed again from the raw
  files by a second agent (own readers, frames, SGP4 runs and scoring): the same
  verdicts and printed figures, positions within 6 m at worst. The navigation
  satellites, the approaches and the check of the 2 km were not in it. It found broken predictions of BLITS
  after 22 January 2013 and of Larets on four days (no verdict changes) and the
  change of kind of the older sets.
- **The claims** were attacked by a third agent; §3 and the page's words follow
  its findings: the debris verdict as first written stands first, the eras are
  given apart, "nearer" is not called "safer".
- **The code, the words and the publishing** were then reviewed by four agents:
  the double count, the slow pairs, the height of objects coming down, the
  origin of the constants and the rule's consequence (§1, §3) are their findings.
  They found the app's boxes and factors equal to an independent computation
  (2,048 boxes, 475 objects; before the height that goes with the drag was added,
  which `tests/set-scatter.test.ts` holds) and the chance within 2 km equal to a simulation
  with 40,000 draws for 22 approaches faster than 750 m/s.
- **What was mended after that** was reviewed by three more agents, and three
  others checked their findings, which all stood: the radial part of the history,
  the builds looked back over, the true reason for giving slow pairs no odds, the
  wording on the amendment (§3), and gaps in the tests. Two more read those mends
  (another two checked them): no fault in the code; five statements in the words
  and two tests were put right.
- **The app's own code** is held by `tests/set-scatter.test.ts` to an independent
  Python program with the public `sgp4` package
  (`tests/fixtures/uncertainty/make_fixture.py`), by `tests/uncertainty.test.ts`
  to Flohrer's tables, and by `tests/pass-odds.test.ts` to closed forms.

## 8. Sources

- T. Flohrer, H. Krag, H. Klinkrad, *Assessment and Categorization of TLE Orbit
  Errors for the US SSN Catalogue*, AMOS 2008.
- C. Levit, W. Marshall, *Improved orbit predictions using two-line elements*,
  Adv. Space Res. 47, 2011. T. S. Kelso, AAS 07-127, 2007.
- NASA, *Spacecraft Conjunction Assessment and Collision Avoidance Best Practices
  Handbook*, NASA-SP-20205011318, Rev. 2, August 2026, vol. 1 §1.0 and vol. 2
  App. E. Space-Track, User Agreement (as of 1 August 2019), warning on element sets.
- Element sets of 2026: the 18th Space Defense Squadron's catalogue by way of
  CelesTrak, as this site published them. Sets of 2012-13: J. McDowell's
  archive (planet4589.org), read for the check, not stored here.
- Precise orbits: GFZ rapid science orbits (Schreiner, Neumayer,
  Koenig 2022, doi:10.5880/GFZ_ORBIT/RSO); laser-ranging predictions of the ILRS by way of
  EDC (DGFI-TUM); ESA's final multi-GNSS orbits for the IGS. None of these
  files is stored here; only error statistics are given.

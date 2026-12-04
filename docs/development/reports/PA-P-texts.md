# PA-P: the fixed texts on the page that are no longer true. Drafts for the owner

> **Nothing here is applied.** No string file, lesson or test was changed to make this document. The wording of every text below is the owner's decision ([DECISIONS.md](../../DECISIONS.md), "Decided 2026-12-02", the row of 2026-12-04: "Still the owner's before the merge: the wording of the four fixed texts in three languages"). These are proposals, each kept as close to the present wording, length and register as the truth allows.

**Where the list comes from.** The first edition of the re-record table ([PA-P-rerecord.md](PA-P-rerecord.md), §1.10 and §5 item 5) names four fixed texts: `reentry.note`, the debrief of the case lesson `case-cz5b`, `life.methodNote` and `life.f.j3j4`. The independent reviews of Tasks 6 and 7 add `life.method.mean`. A search of `src/` for the old figures and for "J2 and drag" found one more that states a figure which moved, `reentry.historyNote`. That makes six.

**Where the figures come from.** The second edition of the table ([PA-P-rerecord-2.md](PA-P-rerecord-2.md), measured on `8fbfc50`), §4 item 5 and rows 23 to 30: the sheet's prediction 8.08 d (9.32 before PA-P); the window's ends 6.47 and 9.70 d; the error −16.8 %; the stage outside its window by 17 minutes; the seven spheres all early, by 0.9 to 25.6 % (read as "1 to 26"); 31 of 66 stages inside the window; the coefficient fitted from two sets under the spheres' known C_D·A/m on all seven, by 0.421 to 28.446 % (row 23 (a)).

**Vocabulary.** The Russian and Thai proposals use the words the app already uses for the same things: "поле сверх J2" and "สนามโน้มถ่วงเหนือ J2" (`life.f.j3j4`), "сопротивление" and "แรงต้าน", "Притяжение Солнца", "Притяжение Луны", "Давление солнечного света" and "แรงดึงของดวงอาทิตย์", "แรงดึงของดวงจันทร์", "แรงดันแสงอาทิตย์" (`life.f.sun`, `life.f.moon`, `life.f.srp`), "вне окна" and "อยู่นอกช่วง" (`reentry.case.outside`), "วิธีค่าเฉลี่ย", "ทรงกลมที่รู้ขนาด", "ท่อนจรวด", "виток" and "รอบวงโคจร". **The app has no word for a zonal term in Russian or Thai** (no string holds "зональн…" or "โซนัล"), so none is introduced: the proposals say "the part of the field that does not depend on longitude" ("долгота" and "ลองจิจูด" are in the app). If the owner prefers the textbook terms, they are "зональные гармоники" and "ฮาร์มอนิกโซนัล".

## 1. `reentry.note`

Files: `src/i18n/en.ts` line 1748, `src/i18n/ru.ts` line 1724, `src/i18n/th.ts` line 1725. Only the last sentence changes.

Present:

- en: An estimate. Agencies that predict re-entries take ±20 % of the time left as the window, and a later element set narrows it; with the ballistic coefficient fitted to the tracking, ESA's own predictions fell outside it about one time in twenty. This model brought six of seven spheres of known size down 8 to 23 % early and one 2 % late, and 33 of 66 rocket stages of 2023–2025 inside the window from their first element set.
- ru: Это оценка. Организации, прогнозирующие сход с орбиты, берут окно ±20 % оставшегося времени, и более поздний набор элементов его сужает; при баллистическом коэффициенте, подобранном по наблюдениям, собственные прогнозы ЕКА выходили за него примерно в одном случае из двадцати. Эта модель свела шесть из семи сфер известного размера на 8–23 % раньше и одну на 2 % позже, а 33 из 66 ступеней 2023–2025 годов — внутри окна по их первому набору элементов.
- th: เป็นค่าประมาณ หน่วยงานที่ทำนายการตกกลับใช้ช่วงเวลา ±20 % ของเวลาที่เหลือ และชุดข้อมูลวงโคจรที่ใหม่กว่าจะทำให้ช่วงแคบลง เมื่อปรับค่าสัมประสิทธิ์ขีปนวิถีจากข้อมูลการติดตาม การทำนายของ ESA เองหลุดนอกช่วงนี้ราวหนึ่งในยี่สิบครั้ง แบบจำลองนี้ทำนายทรงกลมที่รู้ขนาดหกในเจ็ดลูกให้ตกเร็วกว่าจริง 8 ถึง 23 % และอีกหนึ่งลูกช้าไป 2 % และทำนายท่อนจรวด 33 จาก 66 ท่อนของปี 2023–2025 ได้ภายในช่วงเวลาจากชุดข้อมูลวงโคจรชุดแรก

Proposed (the first two sentences unchanged):

- en: … This model brought all seven spheres of known size down early, by 1 to 26 %, and 31 of 66 rocket stages of 2023–2025 inside the window from their first element set.
- ru: … Эта модель свела все семь сфер известного размера раньше срока, на 1–26 %, а 31 из 66 ступеней 2023–2025 годов — внутри окна по их первому набору элементов.
- th: … แบบจำลองนี้ทำนายทรงกลมที่รู้ขนาดทั้งเจ็ดลูกให้ตกเร็วกว่าจริง 1 ถึง 26 % และทำนายท่อนจรวด 31 จาก 66 ท่อนของปี 2023–2025 ได้ภายในช่วงเวลาจากชุดข้อมูลวงโคจรชุดแรก

Why: all seven spheres are now early, by 0.9 to 25.6 % (`tests/activity.test.ts`; table rows 28 to 30), where six were 8 to 23 % early and one 1.5 % late; the count inside the window is 31 of 66 (`tests/ballistic.test.ts`; row 20), was 33.

## 2. `reentry.historyNote` (found by the search; not on the first edition's list)

Files: `src/i18n/en.ts` line 1761, `src/i18n/ru.ts` line 1737, `src/i18n/th.ts` line 1738. Only the second sentence changes.

Present:

- en: C_D·A/m is fitted so that the orbit carried from the earliest set falls to the latest set's height by the latest set's epoch; the prediction starts from the latest set. Fitted so to their first and last sets, six of seven spheres of known size came out 8 to 26 % under their true C_D·A/m and one 2 % over: the fit takes in the air model's own error.
- ru: C_x·A/m подбирается так, чтобы орбита от самого раннего набора опустилась до высоты последнего к его эпохе; прогноз начинается с последнего набора. Так подобранный по первому и последнему наборам коэффициент шести из семи сфер известного размера вышел на 8–26 % меньше истинного, а одной — на 2 % больше: подбор вбирает и ошибку модели атмосферы.
- th: C_D·A/m ปรับให้วงโคจรที่คำนวณจากชุดแรกสุดลดระดับลงถึงความสูงของชุดล่าสุด ณ เวลาของชุดล่าสุด แล้วทำนายต่อจากชุดล่าสุด เมื่อปรับแบบนี้จากชุดแรกและชุดสุดท้าย ทรงกลมหกในเจ็ดลูกที่รู้ขนาดได้ค่าต่ำกว่า C_D·A/m จริง 8 ถึง 26 % และอีกหนึ่งลูกสูงกว่า 2 % เพราะการปรับรวมความคลาดเคลื่อนของแบบจำลองบรรยากาศไว้ด้วย

Proposed (the first sentence unchanged):

- en: … Fitted so to their first and last sets, all seven spheres of known size came out under their true C_D·A/m, by 0.4 to 28 %: the fit takes in the air model's own error.
- ru: … Так подобранный по первому и последнему наборам коэффициент всех семи сфер известного размера вышел меньше истинного, на 0,4–28 %: подбор вбирает и ошибку модели атмосферы.
- th: … เมื่อปรับแบบนี้จากชุดแรกและชุดสุดท้าย ทรงกลมที่รู้ขนาดทั้งเจ็ดลูกได้ค่าต่ำกว่า C_D·A/m จริง 0.4 ถึง 28 % เพราะการปรับรวมความคลาดเคลื่อนของแบบจำลองบรรยากาศไว้ด้วย

Why: the fitted coefficients are now −10.015, −0.421, −12.186, −24.733, −25.323, −28.446 and −21.969 % from the known values (`tests/ballistic.test.ts`, which holds them within 30 %; row 23 (a)); before PA-P they were −8.25 to −26.29 % and one at +1.63 %.

## 3. `life.method.mean`

Files: `src/i18n/en.ts` line 1873, `src/i18n/ru.ts` line 1849, `src/i18n/th.ts` line 1850. (A code comment at `src/ui/lifetime.ts` line 200 quotes the English label.)

Present:

- en: Mean elements (fast; J2 and drag)
- ru: Средние элементы (J2 и сопротивление)
- th: ค่าเฉลี่ยของวงโคจร (J2 และแรงต้าน)

Proposed:

- en: Mean elements (fast; gravity field and drag)
- ru: Средние элементы (поле Земли и сопротивление)
- th: ค่าเฉลี่ยของวงโคจร (สนามโน้มถ่วงและแรงต้าน)

Why: the method now also carries J2 to the second order and, when the box of the field beyond J2 is ticked, the field's terms of degree 3 to 20 that do not depend on longitude (`src/astro/propagate/j2-second.ts`, `zonal-rates.ts`); "J2 and drag" names less than it does.

## 4. `life.f.j3j4`

Files: `src/i18n/en.ts` line 1855, `src/i18n/ru.ts` line 1831, `src/i18n/th.ts` line 1832.

Present:

- en: Pear shape and beyond (the field beyond J2, to degree and order 20)
- ru: Грушевидность и выше (поле сверх J2, до степени и порядка 20)
- th: รูปทรงลูกแพร์และพจน์สูงกว่า (สนามโน้มถ่วงเหนือ J2 ถึงดีกรีและออร์เดอร์ 20)

Proposed, form A (the label says it):

- en: Pear shape and beyond (the field beyond J2, to degree and order 20; the mean elements take its part that does not depend on longitude)
- ru: Грушевидность и выше (поле сверх J2, до степени и порядка 20; средние элементы берут его часть, не зависящую от долготы)
- th: รูปทรงลูกแพร์และพจน์สูงกว่า (สนามโน้มถ่วงเหนือ J2 ถึงดีกรีและออร์เดอร์ 20 โดยวิธีค่าเฉลี่ยคิดเฉพาะส่วนที่ไม่ขึ้นกับลองจิจูด)

Proposed, form B: leave the label as it is and let `life.methodNote` (section 5) say it. The label is one check box for both methods, and form A makes it long.

Why: finding M2 of the audit. For the full equations the box is the whole field beyond J2 to degree and order 20, as the label says. For the mean elements, the default method, the box was ignored before PA-P and is now the zonal terms of degree 3 to 20 and no tesseral term (`src/astro/propagate/zonal-rates.ts`).

## 5. `life.methodNote`

Files: `src/i18n/en.ts` line 1875, `src/i18n/ru.ts` line 1851, `src/i18n/th.ts` line 1852. The first sentence and the last change; the middle is unchanged.

Present:

- en: Mean elements average each revolution and cover decades in seconds, with J2 and drag only. The full equations include every force and every short-period wobble, but take a minute or more per simulated year; use them for months. The air is NRLMSISE-00's, the model ECSS names for orbit decay, for each day's solar flux and geomagnetic activity; ECSS puts its own uncertainty at about 15 %. Drag depends on the area, mass and C_D; the values offered are estimates for the payload class. With the Sun's activity as measured, the model brings satellites of known shape down within 25 % of their actual re-entry, usually early; a fixed level can be off threefold or more.
- ru: Средние элементы усредняют каждый виток и охватывают десятилетия за секунды, но учитывают только J2 и сопротивление. Полные уравнения учитывают все силы и все короткопериодические колебания, но требуют минуты и больше на моделируемый год; используйте их для месяцев. Плотность воздуха — по модели NRLMSISE-00, которую ECSS рекомендует для расчёта торможения орбит, для солнечного потока и геомагнитной активности каждого дня; её погрешность ECSS оценивает примерно в 15 %. Сопротивление зависит от площади, массы и C_x; предложенные значения — оценки для класса полезной нагрузки. С измеренной солнечной активностью модель сводит с орбиты спутники известной формы в пределах 25 % от действительного времени входа, обычно раньше; постоянный уровень может ошибаться втрое и больше.
- th: วิธีค่าเฉลี่ยจะเฉลี่ยทีละรอบวงโคจร คำนวณได้หลายสิบปีในไม่กี่วินาที แต่คิดเฉพาะ J2 และแรงต้าน สมการเต็มรูปแบบคิดทุกแรงและทุกการแกว่งคาบสั้น แต่ใช้เวลาหนึ่งนาทีขึ้นไปต่อปีที่จำลอง เหมาะกับช่วงหลายเดือน ความหนาแน่นของอากาศมาจากแบบจำลอง NRLMSISE-00 ที่ ECSS กำหนดให้ใช้คำนวณการลดระดับวงโคจร ตามฟลักซ์ดวงอาทิตย์และกิจกรรมสนามแม่เหล็กโลกของแต่ละวัน ECSS ประเมินความไม่แน่นอนของแบบจำลองนี้ไว้ราว 15 % แรงต้านขึ้นกับพื้นที่ มวล และ C_D ค่าที่ให้ไว้เป็นค่าประมาณตามประเภทของดาวเทียม เมื่อใช้กิจกรรมของดวงอาทิตย์ที่วัดได้จริง แบบจำลองให้ดาวเทียมที่รู้รูปทรงแน่นอนตกคลาดจากวันจริงไม่เกิน 25 % ส่วนใหญ่ตกเร็วกว่าจริง ส่วนระดับคงที่อาจคลาดได้สามเท่าหรือมากกว่า

Proposed:

- en: Mean elements average each revolution and cover decades in seconds. They carry drag and the part of the Earth's field that does not depend on longitude (J2, and the field beyond it to degree 20 when that box is ticked), and leave out the pull of the Sun and the Moon and sunlight pressure. The full equations include every force and every short-period wobble, but take a minute or more per simulated year; use them for months. The air is NRLMSISE-00's, the model ECSS names for orbit decay, for each day's solar flux and geomagnetic activity; ECSS puts its own uncertainty at about 15 %. Drag depends on the area, mass and C_D; the values offered are estimates for the payload class. With the Sun's activity as measured, the model brought seven spheres of known size down 1 to 26 % before their actual re-entry; a fixed level can be off threefold or more.
- ru: Средние элементы усредняют каждый виток и охватывают десятилетия за секунды. Они учитывают сопротивление и ту часть поля Земли, которая не зависит от долготы (J2, а при отмеченном поле сверх J2 — до степени 20), но не учитывают притяжение Солнца и Луны и давление солнечного света. Полные уравнения учитывают все силы и все короткопериодические колебания, но требуют минуты и больше на моделируемый год; используйте их для месяцев. Плотность воздуха — по модели NRLMSISE-00, которую ECSS рекомендует для расчёта торможения орбит, для солнечного потока и геомагнитной активности каждого дня; её погрешность ECSS оценивает примерно в 15 %. Сопротивление зависит от площади, массы и C_x; предложенные значения — оценки для класса полезной нагрузки. С измеренной солнечной активностью модель свела с орбиты семь сфер известного размера на 1–26 % раньше действительного времени входа; постоянный уровень может ошибаться втрое и больше.
- th: วิธีค่าเฉลี่ยจะเฉลี่ยทีละรอบวงโคจร คำนวณได้หลายสิบปีในไม่กี่วินาที โดยคิดแรงต้านและส่วนของสนามโน้มถ่วงโลกที่ไม่ขึ้นกับลองจิจูด (J2 และเมื่อเลือกสนามโน้มถ่วงเหนือ J2 จะคิดถึงดีกรี 20) แต่ไม่คิดแรงดึงของดวงอาทิตย์ แรงดึงของดวงจันทร์ และแรงดันแสงอาทิตย์ สมการเต็มรูปแบบคิดทุกแรงและทุกการแกว่งคาบสั้น แต่ใช้เวลาหนึ่งนาทีขึ้นไปต่อปีที่จำลอง เหมาะกับช่วงหลายเดือน ความหนาแน่นของอากาศมาจากแบบจำลอง NRLMSISE-00 ที่ ECSS กำหนดให้ใช้คำนวณการลดระดับวงโคจร ตามฟลักซ์ดวงอาทิตย์และกิจกรรมสนามแม่เหล็กโลกของแต่ละวัน ECSS ประเมินความไม่แน่นอนของแบบจำลองนี้ไว้ราว 15 % แรงต้านขึ้นกับพื้นที่ มวล และ C_D ค่าที่ให้ไว้เป็นค่าประมาณตามประเภทของดาวเทียม เมื่อใช้กิจกรรมของดวงอาทิตย์ที่วัดได้จริง แบบจำลองทำนายทรงกลมที่รู้ขนาดเจ็ดลูกให้ตกเร็วกว่าจริง 1 ถึง 26 % ส่วนระดับคงที่อาจคลาดได้สามเท่าหรือมากกว่า

Why: "with J2 and drag only" is untrue since the zonal terms of degree 3 to 20 and J2's second order are in the method (PHYSICS.md §9.3), and what is still left out is now named; "within 25 % … usually early" is untrue since two of the seven spheres are 25.28 and 25.60 % early and all seven are early, 0.9 to 25.6 % (`tests/activity.test.ts`; rows 28 to 30). "Threefold or more" was not measured again and is left: the mean absolute log ratio with a fixed moderate Sun is 0.907, was 0.896 (row 31).

## 6. The debrief of the case lesson `case-cz5b`

File: `src/lessons/builtin/track6.ts`, lines 56 to 58 (`debrief.en`, `debrief.ru`, `debrief.th`). No copy was found under `src/lessons/pack-sources/` or elsewhere in `src/`. Only the second sentence changes.

Present:

- en: Check whether the actual re-entry falls inside the ±20 % window calculated from your frozen prediction. Even ±20 % of a nine-day prediction is nearly two days, some thirty orbits, and the stage could fall anywhere under them. The drag depends on the upper air, which the Sun heats and swells, and on how the stage tumbles; neither is known exactly in advance. Now run the case study in the re-entry tool: it predicts all four Long March 5B stages the same way.
- ru: Проверьте, попадает ли фактический момент схода в окно ±20 %, рассчитанное по вашему зафиксированному прогнозу. Даже ±20 % от прогноза на девять суток — это почти двое суток, около тридцати витков, и ступень могла упасть где угодно под ними. Сопротивление зависит от верхней атмосферы, которую нагревает и раздувает Солнце, и от того, как кувыркается ступень; ни то, ни другое заранее точно не известно. Теперь запустите разбор случая в инструменте прогноза схода: он так же прогнозирует все четыре ступени «Чанчжэн-5B».
- th: ตรวจว่าเวลาที่ตกจริงอยู่ในช่วง ±20 % ที่คำนวณจากค่าพยากรณ์ซึ่งตรึงไว้ของคุณหรือไม่ แม้เพียง ±20 % ของเวลาพยากรณ์เก้าวันก็เท่ากับเกือบสองวัน ราวสามสิบรอบวงโคจร และท่อนจรวดอาจตกที่ใดก็ได้ใต้แนวโคจรเหล่านั้น แรงต้านขึ้นกับบรรยากาศชั้นบนที่ดวงอาทิตย์ทำให้ร้อนและขยายตัว และขึ้นกับการหมุนคว้างของท่อนจรวด ซึ่งรู้ล่วงหน้าได้ไม่แน่นอนทั้งคู่ ตอนนี้ลองเปิดกรณีศึกษาในเครื่องมือทำนายการตก ซึ่งทำนายท่อนจรวด Long March 5B ทั้งสี่ท่อนด้วยวิธีเดียวกัน

Proposed (the other sentences unchanged):

- en: … Even ±20 % of an eight-day prediction is more than a day and a half, some twenty-six orbits, and the stage could fall anywhere under them. …
- ru: … Даже ±20 % от прогноза на восемь суток — это больше полутора суток, около двадцати шести витков, и ступень могла упасть где угодно под ними. …
- th: … แม้เพียง ±20 % ของเวลาพยากรณ์แปดวันก็เท่ากับกว่าหนึ่งวันครึ่ง ราวยี่สิบหกรอบวงโคจร และท่อนจรวดอาจตกที่ใดก็ได้ใต้แนวโคจรเหล่านั้น …

Why: the sheet's prediction is 8.08 d, was 9.32 d (`tests/case-worksheets.test.ts`, the figures of `cz5bNumbers`; row 27), so ±20 % is 1.62 d, was 1.86 d. The count of orbits is this draft's arithmetic, not a figure of the table: the present text's own rate (thirty orbits in 1.86 d, 16 a day) times 1.62 d.

For the owner to decide, and not in the proposal: the first sentence asks the student to check the window, and the answer is now "no". With the sheet's own figures the actual re-entry (9.71 d) is after the window's end (9.70 d), by 17 minutes; before PA-P it was inside. The debrief does not say which, before or now. If the owner wants it said, one sentence after the second would do:

- en: With this app's prediction the stage came down just outside the window, 17 minutes after its end.
- ru: По прогнозу приложения ступень сошла чуть вне окна — через 17 минут после его конца.
- th: จากการทำนายของแอปนี้ ท่อนจรวดตกอยู่นอกช่วงเพียงเล็กน้อย คือหลังปลายช่วง 17 นาที

## Texts that state these figures and need no change

They are written from the numbers at run time, or hold a figure that did not move:

- `wsc.cz5b.predictedValue`, `wsc.cz5b.quiet`, `wsc.cz5b.storm` and the answers of `wsc.cz5b.q.early`, `q.late`, `q.error`, `q.broadside`, `q.storm` (the worksheet): computed from the prediction and from `CZ5B_STORM_DAYS`, which is a constant the re-record replaces (rows 26 and 27), not a string. They now read 8.08 d, 8.07 d and 6.14 d; 6.47 and 9.70 d; −16.8 %; 6.8 d; 1.93 d.
- `wsc.cz5b.w.error`: says how to check the window and does not say the outcome. Unchanged.
- `reentry.case.inside`, `reentry.case.outside`, `reentry.napa.in`, `reentry.napa.out`: chosen at run time. CZ-5B Y2 now reads "Outside the window", and NAPA-2's box run +18.4 %.
- `reentry.decayNote` ("7 of 13 rocket stages … came down inside the window"): the arm fitted from the decay rate is unchanged, 14 fitted, 13 predicted, 7 inside (row 23 (e)).
- `build.sat.life.lead` ("by the mean-element method, at a fixed level of solar activity"): still true.

## Not strings, and not this document's to change

Comments and titles in tests that state the old figures, listed by the first edition for whoever re-records: the header of `tests/ballistic.test.ts` ("+8 %", "−28 %", 33 and 29); the comment of `tests/reentry.test.ts` ("measured: 7.6 % on average; moderate: 23 %": now 9.76 % and 24.97 %); the comment of `tests/activity.test.ts` ("measured about 0.18, fixed about 0.9": now 0.21 and 0.91); the title "(+8.0 %)" in `tests/d06-satellite-area.test.ts` (now +18.4 %); the header comment of `tests/recheck.test.ts`. `docs/VALIDATION.md` §6a lists the figures of its older sections that PA-P supersedes.

## What this draft is unsure of

1. `life.f.j3j4`, form A or B. Form A is correct and long for a check box; form B leaves a label that is true for one of the two methods only.
2. `life.method.mean`: "gravity field and drag" is short and true but does not say that the Sun, the Moon and sunlight are left out; the note beside the menu (`life.methodNote`) says it.
3. Whether to say "the part of the field that does not depend on longitude" or to introduce the term for a zonal harmonic in Russian and Thai, which the app does not have.
4. The debrief's "some twenty-six orbits" (this draft's arithmetic), and whether the debrief should say that the stage is now outside its window.
5. "1 to 26 %" follows the table's own rounding of 0.9 to 25.6 %. A reader may ask how 26 % squares with a test bound of 25 %: two spheres are beyond the bound and are pinned by name as known misses.
6. The Russian and Thai were written by the drafting seat and not read by a native speaker.

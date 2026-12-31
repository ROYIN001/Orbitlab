# S20 Phase 5 · The add-ons. Plan

> **Status, 2026-12-29: started.** The owner chose all seven topics on 29 December, 09:26Z ([DECISIONS](../../DECISIONS.md), "Decided 2026-12-29 (Phase 5; chat)"). Written on `claude/project-thread-0xzjac` from a survey of main `1fdf8023`: a reader for each topic, then checkers who re-measured what the readers said. This is the plan that [S20-physics-foundation](S20-physics-foundation.md) §5.6 leaves to the gate. The owner read it in Thai, as [a document of 28 December](https://claude.ai/artifact/21gi7W9Rahr54MmGyo5sia); this file follows it.

## สรุปสำหรับเจ้าของ

- **สิ่งที่คุณเลือก (29 ธ.ค.):** ครบเจ็ดหัวข้อ เดินสามสายพร้อมกัน คือการบิน การออกแบบ และวงโคจร
- **สายการบิน ทำทีละข้อ:** ชุดแก้หกจุด, Falcon 9 ขาลง, ลมตอนปล่อย, การแตกตัวกับ Monte Carlo
- **สายการออกแบบ:** ดาวเทียม แล้วน้ำหนักบรรทุกและจรวดที่ผู้ใช้ออกแบบ
- **สายวงโคจร:** วัดตารางความคลาดเคลื่อนเดิมกับวงโคจรจริงก่อน แล้วจึงทำโอกาสชนจากประวัติของวัตถุเอง ถ้าวิธีใหม่ไม่แม่นกว่าจะหยุดแค่บอกค่าคลาดของตารางเดิม
- **ระดับความแม่นที่คุณรับ:** ระดับ C แทน B สำหรับ Falcon 9 ขาลง ดาวเทียม และน้ำหนักบรรทุก
- **ที่ยังต้องถามคุณ:** การรวมงานที่เปลี่ยนตัวเลข หน้าตา หรือถ้อยคำบนเว็บ การรันชุดทดสอบหนักเกินหนึ่งรอบต่อหัวข้อ และมวลตอนปล่อยของ NAPA-2
- **ไม่ทำในเฟสนี้:** ระบบหนีภัย Soyuz ให้แม่นขึ้น (ไม่เหลือเที่ยวบินจริงไว้ตรวจ), แผนที่พื้นที่เสี่ยง, งบมวลและความร้อนของดาวเทียม

The English text below says everything this summary says.

## 1. Where each topic stands

The classes are S20 §2's: B is an error of about 1 to 5 %, C about 5 to 20 %, D is a picture that predicts nothing. The target of an add-on is B, and C where public data is the limit, with nothing left at D. This phase may not reach that everywhere: see the column "Hoped for", and §6 for the one model that stays D.

| Topic | The app on main `1fdf8023` | Now | Target | Hoped for | Checked against |
|---|---|---|---|---|---|
| Falcon 9's descent | with a landing place chosen, touchdown within about 9 % of the flown time; the landing burn lit at 0.6 to 1.6 km, about 2 to 3.5 km in flight; with no place chosen, at about 20 km | C; the burns D | B | C | the webcast speeds and heights of [74 flights](https://github.com/egnaro9/flight-replay) |
| Wind at launch | invented scenarios of 21 m/s at most, 23 with the gusts; the median of the strongest wind over the Cape from December to February is 48 m/s | D | C | C | [NOAA's weather balloons](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ncdc:C00975) |
| Failures and break-up | a rocket that breaks up leaves no debris; Proton-M of 2013 breaks up at T+12.7 s, 23 s in flight | D | C | perhaps still D | [a report made for the FAA](https://www.faa.gov/media/86231); [the Ariane 501 inquiry](https://www-users.cse.umn.edu/~arnold/disasters/ariane5rep.html) |
| Monte Carlo | the dispersions are agreed figures with no source | D | C | C for the vehicle's own | [a NASA example table](https://ntrs.nasa.gov/api/citations/20100038453/downloads/20100038453.pdf) and makers' guides |
| Satellite designer | five of seven class templates have no source; the solar array gives 19 to 39 % too much on three of four satellites compared | mostly B to C; the array and the five templates D | B | C | [GOES-R's data book](https://www.ospo.noaa.gov/resources/documents/GOES-RSeriesDataBook.pdf), [eoPortal](https://www.eoportal.org/satellite-missions/copernicus-sentinel-2) |
| Payload, and rockets of one's own | 22 % over the makers' guides on average at 35 points, cause unknown; none of six rockets sized on the page reaches orbit | C to D | B | C | the guides of Atlas V, Vulcan, Ariane 6 and three more |
| Collision probability from element sets | a table of errors by class of orbit, not the object's own | D | C | perhaps still D | precise orbits of [GFZ](https://isdc-data.gfz.de/orbit/) and [IGS](https://igs.bkg.bund.de/root_ftp/IGS/products/) |

## 2. The order

Three lanes at once. A lane that changes the flight does one topic at a time, because two such changes made together need the heavy suite twice.

- **Flight:** 1. the fix set (§3); 2. Falcon 9's descent; 3. wind at launch; 4. break-up and Monte Carlo.
- **Design:** 5. satellites; 6. payload and rockets of one's own.
- **Orbit:** 7. collision probability. The table in use is measured against precise orbits first. If an object's own history does no better, the work stops at saying how far off the table is.

By the author's estimate, 33 to 47 pull requests, 15 to 22 of them in the flight lane.

The flight lane's first topic waited for Phase 4 (#374), merged on 29 December, since both change `src/physics/rigid/escape.ts` and the i18n record.

## 3. The fix set

Six places where the site answers wrongly or invites a wrong reading.

1. **Falcon 9 turns over after its first stage is cut off**, on the ascent the app designs, with recovery on: up to about once round in calm air and twice in wind, and the flight is still called a success. Phase 4 mended it (#376, taken into #374). Flown with the two together, 15 flights (1 to 11.4 t, to 500 km and to a transfer orbit, the first stage home at sea, on a ship and on its pad, in calm air, crosswind and shear): the nose sweeps 7 to 25° in the 40 s after the cut-off, 94 to 731° before, and every flight reaches its orbit.
2. **Craft docked to a station were counted as close approaches**, with a probability of collision.
3. **The Ariane 501 accident** began 6.7 s late: the app counts from lift-off and the inquiry from the main engine's ignition. It also flew on Ariane 6, which climbs faster: at the right second that still broke up 4.65 km up, against 3.7 to 4 in flight. The owner asked on 31 December for that to be mended before the set goes on the site; the first Ariane 5 is now a vehicle of its own ([PHYSICS](../../PHYSICS.md) §13.15), and it breaks up 4.1 km up.
4. **The Soyuz escape said that the crew was safe** at every landing, whatever load they took.
5. **The Monte Carlo page** did not say that its dispersions are assumed, nor that the share of runs lost is not the rocket's failure rate.
6. **Electron in Watch**, opened within about four minutes after the day's launch time, flew about 1° out of its plane.

Points 2 to 6 are this plan's first pull request.

## 4. Rules that hold for every topic

- **What the owner's choice covers:** starting the topics; class C in place of B for Falcon 9's descent, satellites and payload; one heavy and fleet run for each topic. On rockets outside Soyuz, Angara, Falcon 9 and Electron only the methods that all rockets share may change, not their data.
- **What is still asked:** the merge of anything that changes a figure, the look or the wording of the site, once for each topic with a table of before and after; a second heavy or fleet run, with its cause; what a topic itself raises when it starts; and NAPA-2's launch mass, 10 kg in the app and 7.6 kg in its builders' paper, which the document asked and the owner has not yet answered.
- **From Phases 1 to 4:** a flight used to set a number is not used to prove it, and a closed set is opened once. Sources come before the model, and the bounds are written before the result. Changes that move a flight share one run.

## 5. What may not come out

- **Break-up.** The published loads at which rockets broke up differ by a factor of 19 between eight vehicles that the source does not name. The app can show debris and where it falls; the place may be wrong.
- **Collision probability.** The new method was tried on one satellite: with an element set 7 days old the stated error was right, with one 3 days old the real error was 2.5 times the stated.
- **Falcon Heavy** may be touched by the change to Falcon 9's entry and landing burns: on 25 December a burn lit lower lost some of its side boosters.
- **Solar arrays** can be checked on few satellites; most publish one figure, without the array's area or its power at the end of life.
- **Payload.** The cause of the 22 % is looked for. The figures are not scaled to the guides; if no cause is found, the page says how far off they are.

## 6. Left out of this phase

- The Soyuz escape made closer to flight: the three real aborts are already compared with, so none is left to prove a change on. It stays C to D.
- Maps of risk on the ground, the escape systems of other spacecraft, a satellite's mass and heat budgets, and the reason why the test spheres come down 1 to 26 % early.
- Six-DOF for a rocket of one's own stays D and keeps its "experimental" label: there is nothing real to hold it to.

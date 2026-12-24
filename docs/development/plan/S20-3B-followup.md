# OE-7 and OE-8 · What Phase 3 left: drag as a fitted value, and two sources for the uncertainty

> **Status: to be built, 24 December 2026.** The owner closed Phase 3 on the four proposals of [its gate report](../reports/S20-gate-phase-3.md) ("ทำให้เสร็จเลย", [DECISIONS](../../DECISIONS.md), "Decided 2026-12-24 (Phase 3)"). The second proposal is this package. The acceptance set of §4 was written before any code.

## สรุปสำหรับเจ้าของ

- **OE-8 หาแรงต้านได้เอง:** เพิ่มช่องเลือก "หาแรงต้านจากข้อมูลด้วย" ปิดไว้เป็นค่าเริ่มต้น เมื่อเปิด คำตอบมีค่าแรงต้านพร้อมความไม่แน่นอน ถ้าข้อมูลบอกแรงต้านไม่ได้ เครื่องมือจะบอกตรง ๆ
- **OE-7 เริ่มจากผลของ OE-8 ได้:** ใช้ความไม่แน่นอนเต็มรูปของวงโคจรที่หาได้ และถ้าหาแรงต้านมาด้วย ก็พาความไม่แน่นอนของแรงต้านไปด้วย
- **OE-7 เริ่มจาก CDM ได้:** ใช้ไฟล์ที่เปิดไว้แล้วในหน้า Sky เมื่อข้อความนั้นเป็นของวัตถุที่เลือก
- **ไม่ทำในชุดนี้:** แรงดันแสงอาทิตย์เป็นค่าที่หาจากข้อมูล เพราะยังไม่มีค่าอ้างอิงที่เชื่อได้ตรงขอบเงาโลก

The English text below says everything this summary says.

## 1. Drag as a fitted value (OE-8)

- **The value** is b = C_D A / m, in m²/kg. It starts at 2.2 times the area per unit mass chosen on the form. The acceleration of drag is proportional to b, so one number carries the coefficient, the area, the mass and any constant error of the air's density. The page says so.
- **The engine.** `src/astro/tools/drag.ts`: `dragSensitivity`, the derivative of the state at each instant with respect to b, by central differences of the flown arc at h and h / 2, extrapolated as `transitionMatrices` does: (4 D_h/2 − D_h) / 3. Four runs. h is a tenth of the starting b and stays fixed through a fit.
- **The fit.** `determine` takes an option `drag: { start }`. Its unknowns are then seven, b last. Without the option every bit of every answer is as before. `covariance` stays the 36 numbers of the state, now with b's uncertainty in them, and `drag` gives `b`, `sigma` and the six covariances of b with the state.
- **What is refused:** a start not finite or not above 0, or a flight without drag.
- **When the data cannot tell.** b is called resolved when it is above twice its sigma. Otherwise the answer's tone is weak and the page says the data do not tell the drag, and to fit without it.
- **The row that stands out** (`odd`) is formed with seven columns when b is fitted.

## 2. OE-8's answer as a source (OE-7)

- The page keeps the last usable answer of each object while it is open: a title of "found", no misfit, and b resolved if it was fitted. Nothing is stored on the device.
- The arc starts at the fit's own instant, from the fitted state, with the fitted covariance in GCRF.
- With a fitted b the arc is flown with that b when drag is on. The covariance carried is that of seven unknowns: P(t) = Φ P Φᵀ + Φ c sᵀ + s cᵀ Φᵀ + σ² s sᵀ, with c the covariances of b with the state, σ its sigma and s `dragSensitivity`. With drag off, b plays no part.
- **Added in the review round.** An arc whose object comes down within the span with two sigma more of b, or a fiftieth more, has no cloud: the page says from when it may come down. The step of `dragSensitivity` is there one sigma of b, between b / 200 and b / 10.

## 3. A conjunction message as a source (OE-7)

- The message is the one opened in Sky under close approaches. It is offered when one of its two objects has the catalogue number of the object picked.
- `parseCdm` also reads the 15 numbers of the velocity rows (`CRDOT_R` to `CNDOT_NDOT`). A message without all of them still gives its probability as before, and is not offered here.
- The arc starts at the time of closest approach, from the message's state, turned to GCRF from EME2000, GCRF or ITRF. The covariance is in the object's own axes, axes held, as `covariance.ts` records of the standard.
- A covariance that is not positive definite is refused with its reason.

## 4. Acceptance, fixed before any code

| Row | What | Bound |
|---|---|---|
| G1 | `dragSensitivity` against an independent integration of the variational equations in Python (SciPy, ERFA's pole, no code of the app): three orbits, central field, an exponential atmosphere that turns with the Earth, up to 24 h | 1e-5 of the length of the position part and of the velocity part, at every instant after the first |
| G2 | No noise, b of the truth 1.6 times the start: positions, and angles with range | the state within 1e-2 m and 1e-5 m/s, b within 1e-5 of itself |
| G3 | With noise, 60 draws: the error of b over its sigma, root mean square | 0.75 to 1.25 (three standard errors of 60 draws are 0.27) |
| G4 | The truth has three times the drag assumed, a day of positions at 300 to 400 km | without the option a misfit (RMS above 2); with it, RMS below 1.3 and b within 4 sigma |
| G5 | Without the option | every existing test of OE-7 and OE-8 passes with no assertion changed |
| G6 | An orbit whose drag cannot be seen (geostationary) | b not resolved; no throw |
| F1 | OE-7 from a fit, at the start | the sigmas equal OE-8's to 1e-9 of themselves |
| F2 | The carried covariance of seven unknowns against 2,000 samples flown one by one, 12 h | each position sigma within 6 % (three standard errors are 4.7 %) |
| F3 | The same with σ = 0 and c = 0 | equal to the carrying of six unknowns to 1e-12 |
| M1 | A message's 21 numbers read, in SI units and in the right places | exact |
| M2 | OE-7 from a message, at the start | the sigmas equal the roots of the message's diagonal to 1e-9; the state equals the message's in its own frame to 1e-6 m |
| M3 | A message without velocity rows, one about another object, one not positive definite | not offered, or refused with its reason; the probability unchanged |
| P1 | The page, in Thai, English and Russian at 1366, 1024 and 320 px | the journeys `oe7-uncertainty` and `oe8-determine`, extended |

## 5. What this does not settle

The radiation coefficient as a fitted value: the reference tool's own matrix disagrees with itself by more than 1 part in 10⁴ through the shadow. The collision probability from element sets, which stays on the table by class of orbit (the owner's third answer). Real tracking data: every row above is on made-up observations.

## CHANGELOG

- Docs (S20 3B, OE-8 Task 2, plan only): §7 of `docs/development/plan/S20-3B-OE8.md` gets the rulings on the reference author's send-back before any code: the range rates' position block against the reference tool is held at 1e-4 (the tool's derivatives leave out the gradient of the satellite's acceleration over the time of flight, which costs 3.4e-5 there; the gradient itself stays held at 1e-12 by O2 and O3), the generator's self-check of the one-way range at 1e-7 m, and `V3` imported from `../base/geodesy`. No code of the app changes.

## PROGRESS

| S20 3B, OE-8 Task 2: rulings on the reference values (the brief's §7; no code yet) | Merged, waiting for publish (PR #338) | The reference tool's range-rate derivatives hold the satellite's acceleration over the signal's flight; the text keeps its gradient, and the comparison says what leaving it out costs. Everything else met its bound on the reference author's coding. | [S20-3B-OE8.md](plan/S20-3B-OE8.md) §7 |

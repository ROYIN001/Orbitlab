## CHANGELOG

- Physics (S20 Phase 4, LV-3a): `src/physics/ascent-design.ts` designs the ascent of a flight nobody has flown: a search over the pitch-over, flown with a gravity turn into thin air and the app's own PEG, on the launch azimuth the operator publishes (`src/data/launch-azimuths.ts`), straight to the target's own perigee where the vehicle can. A mission carries it as `guidance.design`. Nothing calls it yet: every flight of the app is unchanged.

## PROGRESS

| S20 Phase 4, LV-3a: the designed ascent, off by default | In review | On the 13 published flights used for development, on sourced data in the point mass, the mean height error is 9.8 % against 15.8 % for today's guidance, and the speed error 9.1 against 15.2 %. Tuned on these flights, so no proof; eleven more stay closed. Ten missions without a design fly bit for bit as before. | [S20-LV.md](plan/S20-LV.md) |

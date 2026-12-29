## CHANGELOG

- Launch: Electron climbs as its webcasts show. Its first stage flies at 69 to 84 % of its thrust on the ascent searched for, its second burns its 2,000 kg for 390 s at 72 % and then 59 % after the spent batteries are dropped (a new event), and its kick stage carries 20 kg of propellant, not 150. On eight flights kept closed until the method was frozen the height is 8.4 % off, from 43.8 %, and the speed 10.9 %, from 83.3 %. Build now rates Electron at 442 kg to a low orbit, against 300 published (346 before). On an ascent that throttles its first stage (Electron, Falcon 9) the other engines now make up the thrust of one that fails.

## PROGRESS

| Electron against its webcasts (S20-LV, F7) | Merged, waiting for publish (its pull request and CI run, which the merge names) | `src/data/vehicles.ts` (engine levels, battery drop, ignition 4 s after separation), `src/data/parts.ts` (Curie's propellant), `src/data/insertion-practice.ts`, `src/physics/ascent-design.ts`, `src/design/remix.ts`. 20 flights graded, 12 to shape it and 8 closed: height 8.4 % (bound 10) holds, speed 10.9 % (bound 10) missed, six-DOF 8.7 and 10.4 %. Reviewed independently before the merge; what was mended is in VALIDATION §10. F7 closed. The rating's miss is recorded, not tuned. Heavy and fleet runs: see the PR | [VALIDATION §3](../VALIDATION.md) |

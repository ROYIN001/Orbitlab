## CHANGELOG

- Orbit (S20 Phase 5, topic 7): how far off an element set may be is now estimated from a growth measured on precise orbits and scaled by how far the object's own sets of the last 30 days scattered, instead of 1.5 km a day for everything. Judged once on closed data, it was within a factor of two of the real error in 80 of 100 checks on 18 low satellites, the old estimate in 28. Close approaches give the chance of passing within 2 km first, and the probability of a collision as a range, because from public element sets that number is not stable. The factors are made at each publish (`npm run scatter`) from the site's own daily element sets. Geostationary and eccentric orbits keep the old estimate, marked as not checked.

## PROGRESS

| S20 Phase 5, topic 7: collision odds from an object's own history (closes stage 3C) | Merged, waiting for publish (the pull request of branch `claude/project-thread-cmg36z` and its CI run) | The old uncertainty table was checked on precise orbits by a rule written beforehand; own history was nearer the real error, so the odds were built on it; class D stays. The rule as first written was not met for debris | [S20-P5-uncertainty.md](reports/S20-P5-uncertainty.md) |

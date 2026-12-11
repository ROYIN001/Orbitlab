## CHANGELOG

- Data: a dataset's "data as of" is never later than the moment its data were fetched. CelesTrak can answer with an element set dated ahead of its own answer; on 2026-12-10 and 2026-12-11 one such set, of epoch 2026-12-11T11:01:08Z, stopped three Pages runs at the check of the refreshed data, since the catalogue was dated by its newest epoch, hours after the fetch. Reading a snapshot now dates it no later than its `fetched`, and online mode dates an answer no later than the moment it loaded. Where no set is dated ahead, the date shown is the same as before. The snapshot script and the files it writes are unchanged.

## PROGRESS

| Data: the satellite catalogue's "data as of" and a set dated ahead of its fetch (outside the waves; the owner's answers of 2026-12-10 and 2026-12-11) | Draft, to merge after W-L's PR #304 (it moves the D-64 hash) | `src/provider/data-provider.ts` dates a snapshot no later than its fetch and an online answer no later than its loading. Two new cases in `tests/satellite-catalogue.test.ts` fail without the change and pass with it; the bundled catalogue's case expects the earlier of the newest epoch and the fetch. The change map's commands and 87 unit files pass | [DECISIONS](../DECISIONS.md), "Decided 2026-12-11" |

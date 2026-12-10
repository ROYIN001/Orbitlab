## CHANGELOG

- CI (browser jobs): before `npx playwright install --with-deps chromium`, the browser jobs of `ci.yml` and `deploy.yml` now run `.github/scripts/apt-lists.sh`. On some runners of image version 20261207.23.1 `apt-get update` read no Ubuntu list and the install failed before any journey ran (four times on 2026-12-10). The script checks that apt knows a package of Ubuntu's lists; where it does not, it prints the state of `/etc/apt` with a warning, adds the archive by a sources file of its own, updates again, and fails with the reason if that does not help. A healthy runner gets the same packages as before. Why a runner lacks the lists is not known; the fallback has run only against stubbed apt commands.

## PROGRESS

| CI: the browser jobs' install step and a runner without Ubuntu's package lists (outside the waves; the owner's order of 2026-12-10) | Merged, waiting for publish (PR #N, CI run N on `<sha>`) | A script before the install step in the two gates. Its three paths run against stubbed `apt-get` and `apt-cache`; the workflow tests (132) and repository hygiene pass. Not shown: the fallback on a runner that has the fault, which cannot be provoked | [DECISIONS](../DECISIONS.md), "Decided 2026-12-10, night" |

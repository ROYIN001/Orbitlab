#!/usr/bin/env bash
# Run before `npx playwright install --with-deps chromium` in the browser jobs.
#
# That step installs system packages with apt. On some runners of image ubuntu-26.04, version 20261207.23.1,
# `apt-get update` read only packages.microsoft.com and never Ubuntu's own lists (no `apt-mirrors.txt Mirrorlist`
# line in its output), so the font packages Playwright asks for could not be located and the job failed with exit
# code 100 before any journey ran: four times on 2026-12-10 (Pages run 48579544112; CI runs 48570058484, 48613623150
# and 48651861182; a fifth, CI run 48658229428). Other runners of the same image version read the lists.
#
# What a faulty runner looks like, from this script's first run on one (CI run 48654678953, browser-smoke (1)):
# /etc/apt/sources.list.d/ubuntu.sources is there and empty, 0 bytes, written when the runner started, and
# /etc/apt/apt-mirrors.txt beside it names another cloud's mirror than a healthy runner's. Why the runner's own
# set-up leaves the file empty is not known and is not this repository's to mend. With the sources file below added,
# apt read the lists and the browser was installed.
#
# What it does:
#   1. apt-get update, then asks apt whether it knows a package that is only in Ubuntu's lists.
#   2. If it does, nothing more: the runner is as usual.
#   3. If not, it prints /etc/apt as it is (a warning annotation and the files), writes one deb822 sources file that
#      names the archive healthy runners use, updates again, and fails with the reason if the package is still unknown.
# It installs nothing itself, so a healthy runner gets the same packages as before.
set -euo pipefail

PROBE="${APT_LISTS_PROBE:-fonts-unifont}"
ARCHIVE="${APT_LISTS_ARCHIVE:-http://azure.archive.ubuntu.com/ubuntu/}"
FALLBACK="${APT_LISTS_FALLBACK:-/etc/apt/sources.list.d/orbitlab-ubuntu-archive.sources}"

known() { apt-cache policy "$PROBE" 2>/dev/null | grep -Eq 'Candidate: *[0-9]'; }

sudo apt-get update
if known; then
  echo "apt lists: $PROBE has a candidate; Ubuntu's lists were read."
  exit 0
fi

echo "::warning title=apt lists::apt-get update read no list that holds $PROBE on this runner; /etc/apt is printed below and Ubuntu's archive is added by a sources file of this job."
echo "--- ImageVersion=${ImageVersion:-unknown} ImageOS=${ImageOS:-unknown}"
ls -la /etc/apt /etc/apt/sources.list.d 2>&1 || true
for f in /etc/apt/sources.list /etc/apt/sources.list.d/* /etc/apt/apt-mirrors.txt; do
  echo "--- $f"
  cat "$f" 2>&1 || true
done

CODENAME="$(. /etc/os-release && echo "${VERSION_CODENAME:-}")"
if [ -z "$CODENAME" ]; then
  echo "::error title=apt lists::/etc/os-release names no VERSION_CODENAME; no sources file can be written."
  exit 1
fi
sudo tee "$FALLBACK" >/dev/null <<SOURCES
Types: deb
URIs: $ARCHIVE
Suites: $CODENAME $CODENAME-updates $CODENAME-backports $CODENAME-security
Components: main universe restricted multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
SOURCES
echo "--- wrote $FALLBACK"
cat "$FALLBACK"

sudo apt-get update
if known; then
  echo "apt lists: $PROBE has a candidate after the added sources file."
  exit 0
fi
echo "::error title=apt lists::$PROBE is still unknown to apt after Ubuntu's archive was added; the browser cannot be installed with its system packages on this runner."
exit 1

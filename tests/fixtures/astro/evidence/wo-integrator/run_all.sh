#!/bin/bash
# Runs the sweep for the six orbits and levels A to D, one after the other (no two timed runs at once).
cd "$(dirname "$0")"
for o in station sun-synchronous gps geostationary transfer molniya; do
  for l in A B C D; do
    env=both; [ "$l" = A ] && env=full
    node sweep.mjs $o $l sweep/$o-$l.json --env=$env --runs=5 > sweep/$o-$l.log 2>&1 || echo "FAILED $o $l" >> sweep/failures.txt
    echo "done $o $l $(date +%T)" >> sweep/progress.txt
  done
done
echo ALLDONE >> sweep/progress.txt

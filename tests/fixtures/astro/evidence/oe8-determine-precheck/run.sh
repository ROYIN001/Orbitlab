#!/bin/sh
# bundle scratch/$1.ts and run it
cd /home/claude/wt-oe8-det && node_modules/.bin/rolldown scratch/$1.ts --format esm --platform node --file /tmp/e8det-$1.mjs >/dev/null 2>&1 || node_modules/.bin/rolldown scratch/$1.ts --format esm --platform node --file /tmp/e8det-$1.mjs
node /tmp/e8det-$1.mjs

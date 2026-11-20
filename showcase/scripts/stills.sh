#!/usr/bin/env bash
# Review stills at third scale: scripts/stills.sh <Composition> <frame> [frame...]
# Writes out/stills/<Composition>-<frame>.png.
set -euo pipefail
comp=$1; shift
mkdir -p out/stills
for f in "$@"; do
  npx remotion still src/index.ts "$comp" "out/stills/$comp-$f.png" --frame="$f" --scale=0.333 --log=error
done

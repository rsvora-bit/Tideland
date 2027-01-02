#!/usr/bin/env bash
# Packs the raw models of v0.22 into the game and its source folder.   bash tools/world-art/publish-v22.sh <dir with raw .glb/.json> <pack>...
set -euo pipefail
raw=$1; shift
for pack in "$@"; do
  node tools/world-art/pack-glb.mjs assets-qa/env-art/models-v22 "$raw/$pack.glb"
  mkdir -p public/assets/world-art/models-v22; cp "assets-qa/env-art/models-v22/$pack.glb" public/assets/world-art/models-v22/
  if [ -f "$raw/$pack.json" ]; then cp "$raw/$pack.json" assets-qa/env-art/models-v22/; fi
done

#!/usr/bin/env bash
# Builds contributions.gif from data.json: records the pond once per seed, keeps the shortest loop
# (the koi's paths are random, and eating every crumb takes 75-145 s depending on the seed), encodes it.
#   generator/build_contributions.sh DATA.json OUT.gif
# env: SEEDS, FPS, COLORS (see the defaults below), CHROME, FONT_DIR (see widget/capture4.js)
set -euo pipefail
data=$(realpath "$1"); out=$(realpath "$2")
SEEDS=${SEEDS:-"21 7 99 1234"}
FPS=${FPS:-15}
COLORS=${COLORS:-32}
cd "$(dirname "$0")/widget"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
best=""; best_n=999999
for seed in $SEEDS; do
  # a seed whose koi don't finish within 300 s (or that crashes) is skipped, not fatal
  if ! SEED=$seed FPS=$FPS DATA=$data node capture4.js w3-contrib.html "$work/fr" 1520 900 contrib 0 300; then
    echo "seed $seed failed, skipping"; rm -rf "$work/fr"; continue
  fi
  n=$(ls "$work/fr" | wc -l)
  if [ "$n" -lt "$best_n" ]; then rm -rf "$work/best"; mv "$work/fr" "$work/best"; best=$seed; best_n=$n; fi
done
[ -n "$best" ] || { echo "every seed failed"; exit 1; }
echo "seed $best: $best_n frames"
python3 encode_clean.py "$work/best" "$out" --colors "$COLORS" --fps "$FPS"

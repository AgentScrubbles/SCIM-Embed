#!/bin/bash
# Downloads map tiles from satisfactory-calculator.com
set -uo pipefail

TILES_DIR="${1:-tiles}"

echo "Downloading map tiles to ${TILES_DIR}..."
mkdir -p "${TILES_DIR}/gameLayer/Stable"
cd "${TILES_DIR}/gameLayer/Stable"

for z in 3 4 5 6 7 8; do
  max=$(( (1 << z) - 1 ))
  for x in $(seq 0 "$max"); do
    for y in $(seq 0 "$max"); do
      mkdir -p "${z}/${x}"
      curl -sf "https://static.satisfactory-calculator.com/imgMap/gameLayer/Stable/${z}/${x}/${y}.webp" \
        -o "${z}/${x}/${y}.webp" &
      if [ "$(jobs -p | wc -l)" -ge 30 ]; then wait; fi
    done
  done
  wait
  count=$(find "${z}" -name "*.webp" -size +0 2>/dev/null | wc -l)
  echo "  z${z}: ${count} tiles"
done

echo "Tile download complete!"

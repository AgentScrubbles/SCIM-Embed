#!/bin/bash
# Downloads all static assets from satisfactory-calculator.com for local serving.
# Run once after cloning, or when the game updates.
set -uo pipefail

ASSETS_DIR="${1:-assets}"
REFERER="https://satisfactory-calculator.com/en/interactive-map"

echo "Downloading assets to ${ASSETS_DIR}..."
mkdir -p "${ASSETS_DIR}"/{data,img/signIcons,img/mapMarkerIcons,js/InteractiveMap/img,imgMap/gameLayer/Stable,imgMap/realisticLayer/Stable}

# --- JSON data ---
echo "Fetching JSON data..."
curl -sL -H "Referer: ${REFERER}" -H "Cookie: PHPSESSID=dl" \
  "https://satisfactory-calculator.com/en/interactive-map/index/json" -o "${ASSETS_DIR}/data/map-data.json"
curl -sL -H "Referer: ${REFERER}" -H "Cookie: PHPSESSID=dl" \
  "https://satisfactory-calculator.com/en/api/game" -o "${ASSETS_DIR}/data/game-data.json"
curl -sL -H "Referer: ${REFERER}" -H "Cookie: PHPSESSID=dl" \
  "https://satisfactory-calculator.com/en/mods/index/json" -o "${ASSETS_DIR}/data/mods-data.json"
curl -sL -H "Referer: ${REFERER}" -H "Cookie: PHPSESSID=dl" \
  "https://satisfactory-calculator.com/en/api/map/translation" -o "${ASSETS_DIR}/data/translation.json"

# Rewrite CDN URLs in JSON to local /assets/ paths
sed -i 's|https:\\/\\/static\.satisfactory-calculator\.com\\/|/assets/|g' \
  "${ASSETS_DIR}/data/map-data.json" "${ASSETS_DIR}/data/game-data.json"

# --- Misc assets ---
echo "Fetching misc assets..."
curl -sL "https://static.satisfactory-calculator.com/img/depthMapStable.json" -o "${ASSETS_DIR}/img/depthMapStable.json"
curl -sL "https://static.satisfactory-calculator.com/img/mapUnknownIcon.png" -o "${ASSETS_DIR}/img/mapUnknownIcon.png"
curl -sL "https://static.satisfactory-calculator.com/img/bolt.png" -o "${ASSETS_DIR}/img/bolt.png"
curl -sL "https://static.satisfactory-calculator.com/img/mapPlayerIcon.png" -o "${ASSETS_DIR}/img/mapPlayerIcon.png"
curl -sL "https://static.satisfactory-calculator.com/img/mapMonstersIcon.png" -o "${ASSETS_DIR}/img/mapMonstersIcon.png"
curl -sL "https://static.satisfactory-calculator.com/img/mapLootCrateIcon.png" -o "${ASSETS_DIR}/img/mapLootCrateIcon.png"
curl -sL "https://static.satisfactory-calculator.com/img/signIcons/TXUI_MIcon_Factory.png" -o "${ASSETS_DIR}/img/signIcons/TXUI_MIcon_Factory.png"
curl -sL "https://static.satisfactory-calculator.com/img/mapMarkerIcons/TXUI_Cave_Map.png" -o "${ASSETS_DIR}/img/mapMarkerIcons/TXUI_Cave_Map.png"
curl -sL "https://static.satisfactory-calculator.com/img/mapMarkerIcons/TXUI_QMark_Map.png" -o "${ASSETS_DIR}/img/mapMarkerIcons/TXUI_QMark_Map.png"
curl -sL "https://static.satisfactory-calculator.com/js/InteractiveMap/img/genericTooltipBackground.png" \
  -o "${ASSETS_DIR}/js/InteractiveMap/img/genericTooltipBackground.png"

# --- Icon images from JSON data ---
echo "Extracting and downloading icon images..."
# URLs have been rewritten to /assets/ paths — extract and reconstruct original URLs
grep -oE '/assets/[^"?]+' \
  "${ASSETS_DIR}/data/map-data.json" "${ASSETS_DIR}/data/game-data.json" 2>/dev/null | \
  sort -u > /tmp/asset-urls.txt
count=0
while read -r url; do
    orig="https://static.satisfactory-calculator.com/${url#/assets/}"
    path="${url#/assets/}"
    mkdir -p "${ASSETS_DIR}/$(dirname "${path}")"
    curl -sfL "${orig}" -o "${ASSETS_DIR}/${path}" &
    count=$((count + 1))
    if [ "$count" -ge 20 ]; then wait; count=0; fi
done < /tmp/asset-urls.txt
wait
echo "Icons done."

# --- Map tiles (webp, zoom 3-8) ---
echo "Downloading map tiles (this takes a while)..."
cd "${ASSETS_DIR}/imgMap/gameLayer/Stable"
for z in 3 4 5 6 7 8; do
  max=$(( (1 << z) - 1 ))
  for x in $(seq 0 "$max"); do
    for y in $(seq 0 "$max"); do
      mkdir -p "${z}/${x}"
      curl -sf "https://static.satisfactory-calculator.com/imgMap/gameLayer/Stable/${z}/${x}/${y}.webp" \
        -o "${z}/${x}/${y}.webp" &
      [ "$(jobs -r | wc -l)" -ge 30 ] && wait -n
    done
  done
  wait
  count=$(find "${z}" -name "*.webp" -size +0 2>/dev/null | wc -l)
  echo "  z${z}: ${count} tiles"
done

echo "Asset download complete!"
echo "Total size: $(du -sh "${ASSETS_DIR}" | cut -f1)"

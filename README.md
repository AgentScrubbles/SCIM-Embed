# Satisfactory Interactive Map

Self-hosted [SC-InteractiveMap (SCIM)](https://github.com/AnthorNet/SC-InteractiveMap) — the same interactive Leaflet map from satisfactory-calculator.com, served locally with save file auto-loading and optional PNG snapshots.

## How It Works

- **Express server** serves the SCIM Leaflet map viewer, local game assets, and your latest `.sav` file
- **SCIM** (built from source with patches) parses the save entirely client-side via Web Workers
- **All assets are local** — map tiles, icons, game data JSON — no external requests
- **Playwright watcher** (optional) monitors the saves directory and takes 4096x4096 PNG screenshots on changes

## Quick Start

```bash
# 1. Clone SCIM source
git clone https://github.com/AnthorNet/SC-InteractiveMap.git scim

# 2. Apply patches (missing Modal/Player/Equipments.js stub, Sentry removal,
#    webp tiles, local asset URLs, disable analytics/version check)
# See scim/ patches in this repo's history

# 3. Build SCIM
cd scim && npm install && npm run build && cd ..

# 4. Download all static assets (~500MB)
bash download-assets.sh

# 5. Install and run
npm install
SAVEGAME_LOCATION=/path/to/saves ENABLE_SNAPSHOTS=false npm run dev
```

Open http://localhost:8090

## Docker

```bash
docker compose up --build
```

Mount your saves directory in `docker-compose.yml`. Default points to the Steam Proton save location.

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8090` | Server port |
| `SAVEGAME_LOCATION` | `/savegames` | Directory containing `.sav` files |
| `SNAPSHOT_DIR` | `/snapshots` | PNG screenshot output directory |
| `ENABLE_SNAPSHOTS` | `true` | Enable Playwright screenshot watcher |
| `CHECK_INTERVAL_MS` | `120000` | Save file check interval (ms) |
| `SCIM_BUILD_DIR` | `scim/build` | Path to built SCIM bundle |
| `PUBLIC_DIR` | `public` | Path to HTML host page |
| `ASSETS_DIR` | `assets` | Path to local static assets |
| `VIEWPORT_SIZE` | `4096` | Screenshot viewport dimensions |

## SCIM Patches

The SCIM source requires these modifications to run self-hosted:

- **`Modal/Player/Equipments.js`**: Stub for missing file (WIP feature in upstream)
- **`webpack.config.js`**: Remove Sentry plugin (no auth token needed)
- **`GameMap.js`**: `.png` → `.webp` tile extension (CDN switched formats)
- **`SCIM.js`**: All URLs rewritten to local `/assets/` paths, version check disabled, analytics disabled
- **`SubSystem/Statistics.js`**, **`SubSystem/GameState.js`**: Guard analytics POST calls
- **`BaseLayout.js`**, **`GameMap.js`**, **`Modal/Schematics.js`**: Hardcoded CDN URLs → `/assets/`
- **`index.html`**: Global shims for `HardDrives`, `Schematics`, `HeatmapOverlay` classes

## Architecture

```
satisfactory-map (port 8090)
├── Express server (TypeScript)
│   ├── GET /              — host HTML page (loads SCIM + auto-fetches save)
│   ├── GET /build/*       — SCIM JS bundle + web workers
│   ├── GET /assets/*      — local tiles, icons, game data JSON
│   ├── GET /saves/latest.sav — latest .sav by mtime from mounted dir
│   └── GET /snapshots/*   — PNG screenshots
├── Save watcher (optional)
│   ├── Polls for newest .sav by mtime
│   └── On change: Playwright screenshot → /snapshots/
└── Mounts
    ├── /savegames:ro      — save files
    └── /snapshots         — PNG output
```

## Embeddable as iframe

```html
<iframe src="http://192.168.1.77:8090" style="width:100%;height:100%;border:none"></iframe>
```

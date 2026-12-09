import path from 'path';
import fs from 'fs/promises';
import { EventEmitter } from 'events';
import { chromium } from 'playwright';
import { findLatestSave } from './find-save.js';

const SAVEGAME_LOCATION = process.env.SAVEGAME_LOCATION || '/savegames';
const SNAPSHOT_DIR = process.env.SNAPSHOT_DIR || '/snapshots';
const CHECK_INTERVAL_MS = parseInt(process.env.CHECK_INTERVAL_MS || '120000', 10);
const PORT = parseInt(process.env.PORT || '8090', 10);
const VIEWPORT_SIZE = parseInt(process.env.VIEWPORT_SIZE || '4096', 10);

let lastSavePath = '';
let lastSaveMtime = 0;

async function takeScreenshot() {
  console.log('Taking screenshot...');
  const browser = await chromium.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage({
      viewport: { width: VIEWPORT_SIZE, height: VIEWPORT_SIZE },
    });

    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });

    // Wait for Leaflet tiles to load
    await page.waitForSelector('.leaflet-tile-loaded', { timeout: 120000 });

    // Wait for save data to parse and render on the map
    await page.waitForFunction(() => {
      const loader = document.querySelector('.loader') as HTMLElement | null;
      return loader && loader.style.display === 'none';
    }, { timeout: 300000 });

    // Re-fit bounds to fill the full 4096 viewport with no padding
    await page.evaluate(() => {
      const map = (window as any).SCIM?.baseLayout?.satisfactoryMap?.leafletMap;
      const sm = (window as any).SCIM?.baseLayout?.satisfactoryMap;
      if (map && sm) {
        map.invalidateSize();
        const bounds = sm.getBounds();
        const fitZoom = map.getBoundsZoom(bounds, false);
        map.setView(bounds.getCenter(), fitZoom + 0.6, { animate: false });
      }
    });
    await page.waitForTimeout(5000);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outFile = path.join(SNAPSHOT_DIR, `map-${timestamp}Z.png`);
    await page.screenshot({ path: outFile, fullPage: false });

    console.log(`Screenshot saved: ${outFile}`);
  } finally {
    await browser.close();
  }
}

export async function startWatcher(emitter: EventEmitter, enableSnapshots: boolean) {
  console.log(`Watcher started: checking ${SAVEGAME_LOCATION} every ${CHECK_INTERVAL_MS / 1000}s`);
  if (!enableSnapshots) {
    console.log('Snapshots disabled (ENABLE_SNAPSHOTS=false)');
  }

  while (true) {
    try {
      const latest = await findLatestSave(SAVEGAME_LOCATION);
      if (latest) {
        const stat = await fs.stat(latest);
        if (latest !== lastSavePath || stat.mtimeMs !== lastSaveMtime) {
          lastSavePath = latest;
          lastSaveMtime = stat.mtimeMs;
          const filename = path.basename(latest);
          console.log(`New save detected: ${filename}`);

          // Notify SSE clients before taking screenshot
          emitter.emit('saveChange', { mtime: stat.mtimeMs, filename });

          if (enableSnapshots) {
            takeScreenshot().catch(err => console.error('Screenshot error:', err));
          }
        }
      }
    } catch (err) {
      console.error('Watcher error:', err);
    }
    await new Promise(r => setTimeout(r, CHECK_INTERVAL_MS));
  }
}

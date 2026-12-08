import fs from 'fs/promises';
import path from 'path';

export async function findLatestSave(dir: string): Promise<string | null> {
  let latestPath: string | null = null;
  let latestMtime = 0;

  async function walk(current: string) {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.sav')) {
        try {
          const stat = await fs.stat(full);
          if (stat.mtimeMs > latestMtime) {
            latestMtime = stat.mtimeMs;
            latestPath = full;
          }
        } catch {
          // skip unreadable files
        }
      }
    }
  }

  await walk(dir);
  return latestPath;
}

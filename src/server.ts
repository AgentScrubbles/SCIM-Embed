import express, { Response } from 'express';
import path from 'path';
import { EventEmitter } from 'events';
import { findLatestSave } from './find-save.js';

const SCIM_BUILD_DIR = path.resolve(process.env.SCIM_BUILD_DIR || 'scim/build');
const PUBLIC_DIR = path.resolve(process.env.PUBLIC_DIR || 'public');
const ASSETS_DIR = path.resolve(process.env.ASSETS_DIR || 'assets');
const SAVEGAME_LOCATION = process.env.SAVEGAME_LOCATION || '/savegames';
const SNAPSHOT_DIR = process.env.SNAPSHOT_DIR || '/snapshots';

export function createServer(emitter: EventEmitter) {
  const app = express();
  const sseClients = new Set<Response>();

  // Serve built SCIM files
  app.use('/build', express.static(SCIM_BUILD_DIR));

  // Serve host HTML page
  app.get('/', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

  // SSE endpoint for save change notifications
  app.get('/api/watch', (_req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    sseClients.add(res);
    res.on('close', () => sseClients.delete(res));
  });

  emitter.on('saveChange', (data: { mtime: number; filename: string }) => {
    const payload = `data: ${JSON.stringify(data)}\n\n`;
    for (const client of sseClients) {
      client.write(payload);
    }
  });

  // Serve latest save file
  app.get('/saves/latest.sav', async (_req, res) => {
    try {
      const latest = await findLatestSave(SAVEGAME_LOCATION);
      if (!latest) {
        res.status(404).send('No save found');
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/octet-stream');
      res.sendFile(latest);
    } catch (err) {
      console.error('Error serving save:', err);
      res.status(500).send('Error reading save file');
    }
  });

  // CORS preflight for save endpoint
  app.options('/saves/latest.sav', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'accept');
    res.status(204).end();
  });

  // Serve local assets (JSON data, icons, tiles — all pulled from upstream once)
  app.use('/assets', express.static(ASSETS_DIR, { maxAge: '7d' }));

  // Serve snapshots
  app.use('/snapshots', express.static(SNAPSHOT_DIR));

  return app;
}

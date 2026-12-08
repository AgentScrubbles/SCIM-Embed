import { EventEmitter } from 'events';
import { createServer } from './server.js';
import { startWatcher } from './watcher.js';

const PORT = parseInt(process.env.PORT || '8090', 10);
const ENABLE_SNAPSHOTS = process.env.ENABLE_SNAPSHOTS !== 'false';

const emitter = new EventEmitter();
const app = createServer(emitter);

app.listen(PORT, () => {
  console.log(`Satisfactory Map server on :${PORT}`);
  console.log(`  Map:       http://localhost:${PORT}/`);
  console.log(`  Save:      http://localhost:${PORT}/saves/latest.sav`);
  console.log(`  Snapshots: http://localhost:${PORT}/snapshots/latest.png`);
});

// Always start watcher — save detection feeds SSE clients
// Screenshots remain optional behind ENABLE_SNAPSHOTS
startWatcher(emitter, ENABLE_SNAPSHOTS).catch(err => {
  console.error('Watcher fatal error:', err);
  process.exit(1);
});

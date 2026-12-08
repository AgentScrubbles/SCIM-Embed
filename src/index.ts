import { createServer } from './server.js';
import { startWatcher } from './watcher.js';

const PORT = parseInt(process.env.PORT || '8090', 10);
const ENABLE_SNAPSHOTS = process.env.ENABLE_SNAPSHOTS !== 'false';

const app = createServer();

app.listen(PORT, () => {
  console.log(`Satisfactory Map server on :${PORT}`);
  console.log(`  Map:       http://localhost:${PORT}/`);
  console.log(`  Save:      http://localhost:${PORT}/saves/latest.sav`);
  console.log(`  Snapshots: http://localhost:${PORT}/snapshots/latest.png`);
});

if (ENABLE_SNAPSHOTS) {
  startWatcher().catch(err => {
    console.error('Watcher fatal error:', err);
    process.exit(1);
  });
} else {
  console.log('Snapshots disabled (ENABLE_SNAPSHOTS=false)');
}

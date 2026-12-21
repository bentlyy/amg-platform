import { resolve } from 'node:path';
import { loadIntegrations } from '../integrations.mjs';
import { createControlCenterStore } from './store.mjs';

const env = process.env;
const integrations = loadIntegrations(env);
const dbPath = env.CONTROL_CENTER_DB_PATH || resolve(process.cwd(), 'data/control-center.sqlite');
const store = createControlCenterStore({
  dbPath, integrations,
  secret: env.AMG_CONTROL_CENTER_METRICS_SECRET || '',
  intervalMs: Number(env.CONTROL_CENTER_POLL_MS || 60000),
  concurrency: Number(env.CONTROL_CENTER_CONCURRENCY || 4),
  staleAfterMs: Number(env.CONTROL_CENTER_STALE_MS || 180000),
});

store.prune();
store.collector.start();
const pruneMs = Math.max(300000, Number(env.CONTROL_CENTER_PRUNE_MS || 3600000));
const pruneTimer = setInterval(() => { try { store.prune(); } catch {} }, pruneMs);
pruneTimer.unref?.();
console.log(`AMG Control Center collector activo: ${integrations.length} integraciones, ${dbPath}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { try { clearInterval(pruneTimer); } catch {} store.close(); process.exit(0); });
}

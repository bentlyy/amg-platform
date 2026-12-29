import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openControlCenterDb(path) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;`);
  db.exec(`
    CREATE TABLE IF NOT EXISTS integration_state (
      integration_key TEXT PRIMARY KEY, slug TEXT NOT NULL, installation_id TEXT NOT NULL,
      environment TEXT, adapter_kind TEXT, origin TEXT, enabled INTEGER NOT NULL DEFAULT 1,
      last_checked_at TEXT, last_ok_at TEXT, last_status TEXT, last_error TEXT,
      last_latency_ms INTEGER, last_summary_json TEXT, last_runtime_json TEXT
    );
    CREATE TABLE IF NOT EXISTS metric_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT, integration_key TEXT NOT NULL, slug TEXT NOT NULL,
      installation_id TEXT NOT NULL, captured_at TEXT NOT NULL, status TEXT NOT NULL,
      latency_ms INTEGER, summary_json TEXT, runtime_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_metric_snapshots_key_time ON metric_snapshots(integration_key, captured_at DESC);
    CREATE TABLE IF NOT EXISTS integration_incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT, integration_key TEXT NOT NULL, opened_at TEXT NOT NULL,
      closed_at TEXT, severity TEXT NOT NULL, message TEXT NOT NULL,
      acknowledged_at TEXT, acknowledged_by TEXT, acknowledgement_note TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_integration_incidents_key_open ON integration_incidents(integration_key, closed_at, opened_at DESC);
    CREATE TABLE IF NOT EXISTS product_alert_ack (
      actor_user_id TEXT NOT NULL, installation_key TEXT NOT NULL, alert_key TEXT NOT NULL, acknowledged_at TEXT NOT NULL,
      PRIMARY KEY(actor_user_id,installation_key,alert_key)
    );
    CREATE TABLE IF NOT EXISTS command_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, actor_user_id TEXT,
      actor_name TEXT, action TEXT NOT NULL, target TEXT, status TEXT NOT NULL, detail_json TEXT
    );
    CREATE TABLE IF NOT EXISTS command_results (
      actor_user_id TEXT NOT NULL, idempotency_key TEXT NOT NULL, action_id TEXT NOT NULL,
      target TEXT NOT NULL, status TEXT NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL,
      PRIMARY KEY(actor_user_id, idempotency_key)
    );
    CREATE INDEX IF NOT EXISTS idx_command_results_time ON command_results(created_at DESC);
    CREATE TABLE IF NOT EXISTS command_locks (
      lock_key TEXT PRIMARY KEY, owner TEXT NOT NULL, command_id TEXT NOT NULL,
      acquired_at TEXT NOT NULL, expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS organization_usage_rollups (
      id INTEGER PRIMARY KEY AUTOINCREMENT, integration_key TEXT NOT NULL, local_org_id TEXT NOT NULL,
      captured_at TEXT NOT NULL, status TEXT, metrics_json TEXT,
      UNIQUE(integration_key, local_org_id, captured_at)
    );
    CREATE INDEX IF NOT EXISTS idx_org_usage_rollups_key_time ON organization_usage_rollups(integration_key, captured_at DESC);
    CREATE TABLE IF NOT EXISTS collector_runs (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, owner TEXT NOT NULL, started_at TEXT NOT NULL,
      finished_at TEXT, total INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT 0,
      failed INTEGER NOT NULL DEFAULT 0, skipped INTEGER NOT NULL DEFAULT 0, duration_ms INTEGER
    );
    CREATE TABLE IF NOT EXISTS collector_jobs (
      id TEXT PRIMARY KEY, run_id TEXT NOT NULL, integration_key TEXT NOT NULL, slug TEXT NOT NULL,
      kind TEXT NOT NULL, status TEXT NOT NULL, state TEXT, reason TEXT, started_at TEXT NOT NULL,
      finished_at TEXT, duration_ms INTEGER, correlation_id TEXT NOT NULL, error TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_collector_jobs_run ON collector_jobs(run_id, started_at);
    CREATE INDEX IF NOT EXISTS idx_collector_jobs_key_time ON collector_jobs(integration_key, started_at DESC);
    CREATE TABLE IF NOT EXISTS collector_schedule (
      integration_key TEXT PRIMARY KEY, failures INTEGER NOT NULL DEFAULT 0, next_at TEXT NOT NULL,
      last_run_id TEXT, last_status TEXT, last_error TEXT, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collector_locks (
      integration_key TEXT PRIMARY KEY, owner TEXT NOT NULL, run_id TEXT NOT NULL,
      acquired_at TEXT NOT NULL, expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collector_gaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT, integration_key TEXT NOT NULL, owner TEXT NOT NULL,
      started_at TEXT NOT NULL, ended_at TEXT NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_collector_gaps_time ON collector_gaps(ended_at DESC);
    CREATE TABLE IF NOT EXISTS metric_observations (
      integration_key TEXT NOT NULL, slug TEXT NOT NULL, metric_key TEXT NOT NULL,
      captured_at TEXT NOT NULL, value REAL, status TEXT NOT NULL, unit TEXT, period TEXT,
      coverage TEXT, window_start TEXT, window_end TEXT, correlation_id TEXT NOT NULL,
      PRIMARY KEY(integration_key, metric_key, captured_at)
    );
    CREATE INDEX IF NOT EXISTS idx_metric_observations_time ON metric_observations(integration_key, captured_at DESC);
  `);
  const incidentColumns = new Set(db.prepare('PRAGMA table_info(integration_incidents)').all().map((c) => c.name));
  for (const [name, definition] of Object.entries({
    acknowledged_at: 'TEXT', acknowledged_by: 'TEXT', acknowledgement_note: 'TEXT',
  })) {
    if (!incidentColumns.has(name)) db.exec(`ALTER TABLE integration_incidents ADD COLUMN ${name} ${definition}`);
  }
  return db;
}

export function upsertIntegrationState(db, row) {
  db.prepare(`INSERT INTO integration_state (integration_key,slug,installation_id,environment,adapter_kind,origin,enabled,last_checked_at,last_ok_at,last_status,last_error,last_latency_ms,last_summary_json,last_runtime_json)
    VALUES (@integration_key,@slug,@installation_id,@environment,@adapter_kind,@origin,@enabled,@last_checked_at,@last_ok_at,@last_status,@last_error,@last_latency_ms,@last_summary_json,@last_runtime_json)
    ON CONFLICT(integration_key) DO UPDATE SET slug=excluded.slug,installation_id=excluded.installation_id,environment=excluded.environment,adapter_kind=excluded.adapter_kind,origin=excluded.origin,enabled=excluded.enabled,
      last_checked_at=excluded.last_checked_at,last_ok_at=COALESCE(excluded.last_ok_at,integration_state.last_ok_at),last_status=excluded.last_status,last_error=excluded.last_error,last_latency_ms=excluded.last_latency_ms,last_summary_json=excluded.last_summary_json,last_runtime_json=excluded.last_runtime_json`).run(row);
}
export function insertSnapshot(db, row) {
  db.prepare(`INSERT INTO metric_snapshots (integration_key,slug,installation_id,captured_at,status,latency_ms,summary_json,runtime_json)
    VALUES (@integration_key,@slug,@installation_id,@captured_at,@status,@latency_ms,@summary_json,@runtime_json)`).run(row);
}
export function listIntegrationStates(db) {
  return db.prepare(`SELECT * FROM integration_state ORDER BY slug, installation_id`).all();
}
export function getLatestSnapshot(db, integrationKey) {
  return db.prepare(`SELECT * FROM metric_snapshots WHERE integration_key=? ORDER BY captured_at DESC, id DESC LIMIT 1`).get(integrationKey);
}

export function getLatestValidSnapshot(db, integrationKey) {
  return db.prepare(`SELECT * FROM metric_snapshots WHERE integration_key=? AND summary_json IS NOT NULL ORDER BY captured_at DESC, id DESC LIMIT 1`).get(integrationKey);
}
export function getSnapshotSeries(db, integrationKey, limit = 30) {
  return db.prepare(`SELECT captured_at,status,latency_ms,summary_json,runtime_json FROM metric_snapshots WHERE integration_key=? ORDER BY captured_at DESC LIMIT ?`).all(integrationKey, limit).reverse();
}
export function recordCommandAudit(db, row) {
  db.prepare(`INSERT INTO command_audit (created_at,actor_user_id,actor_name,action,target,status,detail_json) VALUES (@created_at,@actor_user_id,@actor_name,@action,@target,@status,@detail_json)`).run(row);
}
export function listCommandAudit(db, limit=50) {
  return db.prepare(`SELECT * FROM command_audit ORDER BY id DESC LIMIT ?`).all(limit);
}
export function getCommandResult(db, actorUserId, idempotencyKey) {
  return db.prepare(`SELECT * FROM command_results WHERE actor_user_id=? AND idempotency_key=?`).get(actorUserId, idempotencyKey) || null;
}
export function saveCommandResult(db, row) {
  db.prepare(`INSERT OR IGNORE INTO command_results (actor_user_id,idempotency_key,action_id,target,status,result_json,created_at)
    VALUES (@actor_user_id,@idempotency_key,@action_id,@target,@status,@result_json,@created_at)`).run(row);
  return getCommandResult(db, row.actor_user_id, row.idempotency_key);
}
export function acquireCommandLock(db, { lock_key, owner, command_id, acquired_at, expires_at, now = new Date().toISOString() }) {
  const current = db.prepare(`SELECT * FROM command_locks WHERE lock_key=?`).get(lock_key);
  if (current && current.expires_at > now) return false;
  db.prepare(`INSERT INTO command_locks (lock_key,owner,command_id,acquired_at,expires_at)
    VALUES (@lock_key,@owner,@command_id,@acquired_at,@expires_at)
    ON CONFLICT(lock_key) DO UPDATE SET owner=excluded.owner,command_id=excluded.command_id,acquired_at=excluded.acquired_at,expires_at=excluded.expires_at`).run({ lock_key, owner, command_id, acquired_at, expires_at });
  return true;
}
export function releaseCommandLock(db, lockKey, owner) {
  db.prepare(`DELETE FROM command_locks WHERE lock_key=? AND owner=?`).run(lockKey, owner);
}

export function acknowledgeIncident(db, { integration_key, at, actor_user_id, actor_name, note }) {
  const open = db.prepare(`SELECT * FROM integration_incidents WHERE integration_key=? AND closed_at IS NULL ORDER BY id DESC LIMIT 1`).get(integration_key);
  if (!open) return null;
  if (!open.acknowledged_at) {
    db.prepare(`UPDATE integration_incidents SET acknowledged_at=?, acknowledged_by=?, acknowledgement_note=? WHERE id=?`)
      .run(at, actor_user_id, String(note || '').slice(0, 300), open.id);
  }
  return { ...open, acknowledged_at: open.acknowledged_at || at, acknowledged_by: open.acknowledged_by || actor_user_id, acknowledgement_note: open.acknowledgement_note || String(note || '').slice(0, 300), actor_name };
}

export function recordIncidentTransition(db, { integration_key, at, state, message }) {
  const open = db.prepare(`SELECT * FROM integration_incidents WHERE integration_key=? AND closed_at IS NULL ORDER BY id DESC LIMIT 1`).get(integration_key);
  const bad = state === 'down' || state === 'degraded' || state === 'error';
  if (bad) {
    const severity = state === 'down' ? 'high' : 'medium';
    const msg = String(message || state);
    if (!open) {
      db.prepare(`INSERT INTO integration_incidents (integration_key,opened_at,closed_at,severity,message) VALUES (?,?,?,?,?)`).run(integration_key, at, null, severity, msg);
    } else if (open.severity !== severity || open.message !== msg) {
      db.prepare(`UPDATE integration_incidents SET severity=?, message=?, acknowledged_at=NULL, acknowledged_by=NULL, acknowledgement_note=NULL WHERE id=?`).run(severity, msg, open.id);
    }
    return;
  }
  if (open && (state === 'up' || state === 'ok' || state === 'configured' || state === 'not_configured' || state === 'unavailable')) {
    db.prepare(`UPDATE integration_incidents SET closed_at=? WHERE id=?`).run(at, open.id);
  }
}

export function listIncidents(db, limit=50) {
  return db.prepare(`SELECT * FROM integration_incidents ORDER BY id DESC LIMIT ?`).all(limit);
}

export function upsertOrgUsageRollup(db, row) {
  db.prepare(`INSERT INTO organization_usage_rollups (integration_key,local_org_id,captured_at,status,metrics_json)
    VALUES (@integration_key,@local_org_id,@captured_at,@status,@metrics_json)
    ON CONFLICT(integration_key, local_org_id, captured_at) DO UPDATE SET status=excluded.status, metrics_json=excluded.metrics_json`).run(row);
}
export function listOrgUsageRollups(db, integrationKey, limit=100) {
  return db.prepare(`SELECT * FROM organization_usage_rollups WHERE integration_key=? ORDER BY captured_at DESC, local_org_id ASC LIMIT ?`).all(integrationKey, limit);
}

export function getCollectorSchedule(db, integrationKey) {
  return db.prepare(`SELECT * FROM collector_schedule WHERE integration_key=?`).get(integrationKey) || null;
}
export function setCollectorSchedule(db, row) {
  db.prepare(`INSERT INTO collector_schedule (integration_key,failures,next_at,last_run_id,last_status,last_error,updated_at)
    VALUES (@integration_key,@failures,@next_at,@last_run_id,@last_status,@last_error,@updated_at)
    ON CONFLICT(integration_key) DO UPDATE SET failures=excluded.failures,next_at=excluded.next_at,
      last_run_id=excluded.last_run_id,last_status=excluded.last_status,last_error=excluded.last_error,updated_at=excluded.updated_at`).run(row);
}
export function acquireCollectorLock(db, { integration_key, owner, run_id, acquired_at, expires_at }) {
  db.prepare(`INSERT INTO collector_locks (integration_key,owner,run_id,acquired_at,expires_at)
    VALUES (@integration_key,@owner,@run_id,@acquired_at,@expires_at)
    ON CONFLICT(integration_key) DO UPDATE SET owner=excluded.owner,run_id=excluded.run_id,
      acquired_at=excluded.acquired_at,expires_at=excluded.expires_at
    WHERE collector_locks.expires_at <= excluded.acquired_at`).run({ integration_key, owner, run_id, acquired_at, expires_at });
  const row = db.prepare(`SELECT owner,run_id FROM collector_locks WHERE integration_key=?`).get(integration_key);
  return Boolean(row && row.owner === owner && row.run_id === run_id);
}
export function releaseCollectorLock(db, { integration_key, owner, run_id }) {
  db.prepare(`DELETE FROM collector_locks WHERE integration_key=? AND owner=? AND run_id=?`).run(integration_key, owner, run_id);
}
export function startCollectorRun(db, row) {
  db.prepare(`INSERT INTO collector_runs (id,kind,owner,started_at,finished_at,total,ok,failed,skipped,duration_ms)
    VALUES (@id,@kind,@owner,@started_at,NULL,0,0,0,0,NULL)`).run(row);
}
export function finishCollectorRun(db, { id, finished_at, total, ok, failed, skipped, duration_ms }) {
  db.prepare(`UPDATE collector_runs SET finished_at=?,total=?,ok=?,failed=?,skipped=?,duration_ms=? WHERE id=?`).run(finished_at, total, ok, failed, skipped, duration_ms, id);
}
export function recordCollectorJob(db, row) {
  db.prepare(`INSERT INTO collector_jobs (id,run_id,integration_key,slug,kind,status,state,reason,started_at,finished_at,duration_ms,correlation_id,error)
    VALUES (@id,@run_id,@integration_key,@slug,@kind,@status,@state,@reason,@started_at,@finished_at,@duration_ms,@correlation_id,@error)`).run(row);
}
export function listCollectorRuns(db, limit = 20) {
  return db.prepare(`SELECT * FROM collector_runs ORDER BY started_at DESC LIMIT ?`).all(limit);
}
export function listCollectorJobs(db, { runId = '', limit = 50 } = {}) {
  return runId
    ? db.prepare(`SELECT * FROM collector_jobs WHERE run_id=? ORDER BY started_at DESC LIMIT ?`).all(runId, limit)
    : db.prepare(`SELECT * FROM collector_jobs ORDER BY started_at DESC LIMIT ?`).all(limit);
}
export function markCollectorGap(db, { integration_key, owner, at, thresholdMs = 180000, reason = 'collector_gap' }) {
  const last = db.prepare(`SELECT finished_at FROM collector_runs WHERE owner=? AND finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 1`).get(owner);
  if (!last) return null;
  const gapMs = Date.parse(at) - Date.parse(last.finished_at);
  if (!Number.isFinite(gapMs) || gapMs <= thresholdMs) return null;
  const key = integration_key || '*';
  const duplicate = db.prepare(`SELECT 1 FROM collector_gaps WHERE integration_key=? AND owner=? AND started_at=? AND reason=? LIMIT 1`).get(key, owner, last.finished_at, reason);
  if (duplicate) return null;
  db.prepare(`INSERT INTO collector_gaps (integration_key,owner,started_at,ended_at,reason,created_at) VALUES (?,?,?,?,?,?)`)
    .run(key, owner, last.finished_at, at, reason, at);
  return { integration_key: key, started_at: last.finished_at, ended_at: at, gapMs };
}
export function listCollectorGaps(db, limit = 20) {
  return db.prepare(`SELECT * FROM collector_gaps ORDER BY ended_at DESC LIMIT ?`).all(limit);
}
export function recordMetricObservation(db, row) {
  db.prepare(`INSERT INTO metric_observations (integration_key,slug,metric_key,captured_at,value,status,unit,period,coverage,window_start,window_end,correlation_id)
    VALUES (@integration_key,@slug,@metric_key,@captured_at,@value,@status,@unit,@period,@coverage,@window_start,@window_end,@correlation_id)
    ON CONFLICT(integration_key,metric_key,captured_at) DO UPDATE SET value=excluded.value,status=excluded.status,
      unit=excluded.unit,period=excluded.period,coverage=excluded.coverage,window_start=excluded.window_start,
      window_end=excluded.window_end,correlation_id=excluded.correlation_id`).run(row);
}
export function getMetricCoverage(db, integrationKey, { windowMs = 86400000, now = Date.now() } = {}) {
  const from = new Date(now - windowMs).toISOString();
  const rows = db.prepare(`SELECT metric_key, COUNT(*) samples, SUM(CASE WHEN value IS NOT NULL THEN 1 ELSE 0 END) measured,
      MIN(value) min_value, MAX(value) max_value, AVG(value) avg_value
    FROM metric_observations WHERE integration_key=? AND captured_at>=? GROUP BY metric_key ORDER BY metric_key`).all(integrationKey, from);
  return rows.map(r => {
    const last = db.prepare(`SELECT value,captured_at,unit,period,coverage,window_start,window_end FROM metric_observations
      WHERE integration_key=? AND metric_key=? AND captured_at>=? ORDER BY captured_at DESC LIMIT 1`).get(integrationKey, r.metric_key, from);
    return { ...r, key: r.metric_key, measured: Number(r.measured) || 0, coverageRatio: r.samples ? Number(r.measured) / r.samples : 0, ...(last || {}) };
  });
}
export function collectorStats(db, { staleAfterMs = 180000, now = Date.now(), windowMs = 3600000 } = {}) {
  const lastRun = db.prepare(`SELECT * FROM collector_runs ORDER BY started_at DESC LIMIT 1`).get() || null;
  const counts = db.prepare(`SELECT status, COUNT(*) total FROM collector_jobs WHERE started_at>=? GROUP BY status`)
    .all(new Date(now - windowMs).toISOString());
  const byStatus = Object.fromEntries(counts.map(r => [r.status, Number(r.total)]));
  const states = db.prepare(`SELECT integration_key,last_status,last_checked_at FROM integration_state`).all();
  const fresh = states.filter(s => s.last_checked_at && now - Date.parse(s.last_checked_at) <= staleAfterMs).length;
  const stale = states.filter(s => s.last_checked_at && now - Date.parse(s.last_checked_at) > staleAfterMs).length;
  const unmeasured = states.filter(s => !s.last_checked_at).length;
  const next = db.prepare(`SELECT MIN(next_at) next_at, COUNT(*) pending FROM collector_schedule WHERE next_at>?`).get(new Date(now).toISOString());
  const avgDuration = db.prepare(`SELECT AVG(duration_ms) avg FROM collector_jobs WHERE started_at>=? AND status!='skipped'`).get(new Date(now - windowMs).toISOString());
  return {
    lastRun, ok: byStatus.ok || 0, failed: byStatus.failed || 0, skipped: byStatus.skipped || 0,
    fresh, stale, unmeasured, nextRetryAt: next?.next_at || null, pendingRetries: Number(next?.pending) || 0,
    avgDurationMs: Math.round(avgDuration?.avg || 0), windowMs, staleAfterMs,
  };
}
export function pruneOldData(db, { snapshotDays = 90, incidentDays = 90, auditDays = 180, rollupDays = 120 } = {}) {
  const snapCutoff = new Date(Date.now() - snapshotDays * 86400000).toISOString();
  const incidentCutoff = new Date(Date.now() - incidentDays * 86400000).toISOString();
  const auditCutoff = new Date(Date.now() - auditDays * 86400000).toISOString();
  const rollupCutoff = new Date(Date.now() - rollupDays * 86400000).toISOString();
  db.prepare(`DELETE FROM metric_snapshots WHERE captured_at < ?`).run(snapCutoff);
  db.prepare(`DELETE FROM integration_incidents WHERE COALESCE(closed_at, opened_at) < ?`).run(incidentCutoff);
  db.prepare(`DELETE FROM command_audit WHERE created_at < ?`).run(auditCutoff);
  db.prepare(`DELETE FROM command_results WHERE created_at < ?`).run(auditCutoff);
  db.prepare(`DELETE FROM organization_usage_rollups WHERE captured_at < ?`).run(rollupCutoff);
  db.prepare(`DELETE FROM metric_observations WHERE captured_at < ?`).run(rollupCutoff);
  db.prepare(`DELETE FROM collector_jobs WHERE started_at < ?`).run(auditCutoff);
  db.prepare(`DELETE FROM collector_runs WHERE started_at < ?`).run(auditCutoff);
  db.prepare(`DELETE FROM collector_gaps WHERE ended_at < ?`).run(auditCutoff);
  db.prepare(`DELETE FROM collector_locks WHERE expires_at < ?`).run(new Date().toISOString());
  db.prepare(`DELETE FROM command_locks WHERE expires_at < ?`).run(new Date().toISOString());
}



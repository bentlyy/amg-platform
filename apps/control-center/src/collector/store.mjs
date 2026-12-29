import { createCollectorRunner } from './runner.mjs';
import { probeIntegration, emptyRuntime } from './probe.mjs';
import { openControlCenterDb, upsertIntegrationState, insertSnapshot, listIntegrationStates, getLatestSnapshot, getLatestValidSnapshot, getSnapshotSeries, recordCommandAudit, listCommandAudit, recordIncidentTransition, listIncidents, pruneOldData, upsertOrgUsageRollup, listOrgUsageRollups, recordMetricObservation, getMetricCoverage, collectorStats, listCollectorRuns, listCollectorJobs, listCollectorGaps } from '../db/store.mjs';
import { integrationKey, resolveSecret } from '../integrations.mjs';

export function createControlCenterStore({
  dbPath, integrations, secret, env = process.env, fetcher = fetch, intervalMs = 60000,
  concurrency = 4, staleAfterMs = 180000, dedupeMs = 4000,
}) {
  const db = openControlCenterDb(dbPath);
  const resolve = slug => {
    const list = typeof integrations === 'function' ? integrations() : integrations;
    return list.find(x => x.slug === slug && x.enabled !== false) || null;
  };
  const freshness = checkedAt => {
    if (!checkedAt) return 'not_measured';
    const age = Date.now() - Date.parse(checkedAt);
    return Number.isFinite(age) && age <= staleAfterMs ? 'fresh' : 'stale';
  };

  function persist(integration, result, meta = {}) {
    const key = integrationKey(integration);
    const now = result.checkedAt || new Date().toISOString();
    const runtimeJson = JSON.stringify({ version: result.version || 1, summaryError: result.summaryError || null, v2: result.v2 || null, organizations: result.organizations || null, usage: result.usage || null, sections: result.sections || null, organizationPage: result.organizationPage || null });
    upsertIntegrationState(db, {
      integration_key: key, slug: integration.slug, installation_id: integration.installationId,
      environment: integration.environment || null, adapter_kind: integration.adapterKind || null,
      origin: integration.origin || null, enabled: integration.enabled ? 1 : 0,
      last_checked_at: now, last_ok_at: result.state === 'up' || result.state === 'degraded' ? now : null,
      last_status: result.state, last_error: result.summaryError || null,
      last_latency_ms: result.latencyMs ?? null,
      last_summary_json: result.summary ? JSON.stringify(result.summary) : null,
      last_runtime_json: runtimeJson,
    });
    const latest = getLatestSnapshot(db, key);
    const duplicate = latest && latest.status === result.state && Boolean(latest.summary_json) === Boolean(result.summary) && now && (Date.parse(now) === Date.parse(latest.captured_at) || (Date.now() - Date.parse(latest.captured_at) < dedupeMs));
    if (!duplicate) {
      insertSnapshot(db, {
        integration_key: key, slug: integration.slug, installation_id: integration.installationId,
        captured_at: now, status: result.state, latency_ms: result.latencyMs ?? null,
        summary_json: result.summary ? JSON.stringify(result.summary) : null, runtime_json: runtimeJson,
      });
    }
    try { recordIncidentTransition(db, { integration_key: key, at: now, state: result.state, message: result.summaryError || result.state }); } catch {}
    try {
      const orgs = Array.isArray(result.organizations) ? result.organizations : [];
      for (const o of orgs.slice(0, 200)) {
        const localOrgId = String(o?.localOrgId || o?.id || o?.organizationId || '');
        if (!localOrgId) continue;
        upsertOrgUsageRollup(db, { integration_key: key, local_org_id: localOrgId, captured_at: now, status: o?.status || null, metrics_json: JSON.stringify(o?.metrics || {}) });
      }
    } catch {}
    try {
      const catalog = Array.isArray(result.v2?.metricCatalog) ? result.v2.metricCatalog : [];
      const entries = catalog.length
        ? catalog.map(m => ({ key: m.key, value: Object.prototype.hasOwnProperty.call(m, 'value') ? m.value : (result.summary?.[m.key] ?? null), unit: m.unit, period: m.period, coverage: m.coverage }))
        : Object.entries(result.summary || {}).map(([metric, value]) => ({ key: metric, value, unit: 'count', period: 'snapshot', coverage: value === null ? 'not_available' : 'measured' }));
      for (const m of entries) {
        const periodMs = /30d|month|mes/i.test(String(m.period || '')) ? 30 * 86400000 : /day|día|diario/i.test(String(m.period || '')) ? 86400000 : null;
        recordMetricObservation(db, {
          integration_key: key, slug: integration.slug, metric_key: String(m.key).slice(0, 80),
          captured_at: now, value: typeof m.value === 'number' && Number.isFinite(m.value) ? m.value : null,
          status: result.state, unit: m.unit || 'count', period: m.period || 'snapshot',
          coverage: m.coverage || (m.value === null ? 'not_available' : 'measured'),
          window_start: periodMs ? new Date(Date.parse(now) - periodMs).toISOString() : null,
          window_end: periodMs ? now : null, correlation_id: meta.correlationId || '',
        });
      }
    } catch {}
  }

  const collector = createCollectorRunner({
    db, integrations, secret, fetcher, intervalMs, concurrency,
    secretFor: (integration) => resolveSecret(integration, env) || secret,
    onResult: persist,
  });

  function getRuntime(slug) {
    const i = resolve(slug);
    if (!i) return emptyRuntime('not_configured');
    const key = integrationKey(i);
    const row = getLatestSnapshot(db, key);
    if (!row) return { ...emptyRuntime(i.origin ? 'not_measured' : 'not_configured'), freshness: freshness(null) };
    const dataRow = row.summary_json ? row : getLatestValidSnapshot(db, key);
    const summary = safeJson(dataRow?.summary_json);
    const dataMeta = safeJson(dataRow?.runtime_json) || {};
    let runtimeMeta = {}; try { runtimeMeta = row.runtime_json ? JSON.parse(row.runtime_json) : {}; } catch {}
    return {
      state: row.status, checkedAt: row.captured_at, latencyMs: row.latency_ms, summary,
      summaryError: runtimeMeta.summaryError || null, refreshing: false, version: dataMeta.version || 1,
      v2: dataMeta.v2 || null, organizations: Array.isArray(dataMeta.organizations) ? dataMeta.organizations : null, organizationPage: dataMeta.organizationPage || null, usage: dataMeta.usage || null,
      sections: dataMeta.sections || null,
      dataCheckedAt: dataRow?.captured_at || null,
      freshness: dataRow && (!row.summary_json || freshness(dataRow.captured_at) === 'stale') ? 'stale' : freshness(row.captured_at),
    };
  }
  function getStates() {
    return listIntegrationStates(db).map(r => ({ ...r, summary: safeJson(r.last_summary_json), runtime: safeJson(r.last_runtime_json), freshness: freshness(r.last_checked_at) }));
  }
  function audit(entry) {
    recordCommandAudit(db, {
      created_at: new Date().toISOString(), actor_user_id: entry.actorUserId || null,
      actor_name: entry.actorName || null, action: entry.action, target: entry.target || null,
      status: entry.status || 'ok', detail_json: entry.detail ? JSON.stringify(entry.detail) : null,
    });
  }
  function audits(limit = 50) { return listCommandAudit(db, limit).map(r => ({ ...r, detail: safeJson(r.detail_json) })); }
  function incidents(limit = 50) { return listIncidents(db, limit); }
  function series(slug, limit = 30) {
    const i = resolve(slug); if (!i) return [];
    return getSnapshotSeries(db, integrationKey(i), limit).map(r => ({ ...r, summary: safeJson(r.summary_json), runtime: safeJson(r.runtime_json) }));
  }
  function probeOne(slug) {
    const i = resolve(slug); if (!i) return Promise.resolve(null);
    return collector.runOne(i, 'manual');
  }
  function prune() { try { pruneOldData(db); } catch {} }
  function orgRollups(slug, limit = 100) {
    const i = resolve(slug); if (!i) return [];
    return listOrgUsageRollups(db, integrationKey(i), limit).map(r => ({ ...r, metrics: safeJson(r.metrics_json) }));
  }
  function metricCoverage(slug, options = {}) {
    const i = resolve(slug); if (!i) return [];
    return getMetricCoverage(db, integrationKey(i), options);
  }
  function stats(options = {}) { return collectorStats(db, { staleAfterMs, ...options }); }
  function runs(limit = 20) { return listCollectorRuns(db, limit); }
  function jobs(options = {}) { return listCollectorJobs(db, options); }
  function gaps(limit = 20) { return listCollectorGaps(db, limit); }

  return {
    db, collector, getRuntime, getStates, audit, audits, incidents, series, orgRollups,
    probeOne, prune, stats, runs, jobs, gaps, metricCoverage, staleAfterMs,
    close() { try { collector.stop(); } catch {} try { db.close(); } catch {} },
  };
}
function safeJson(s) { try { return s ? JSON.parse(s) : null; } catch { return null; } }

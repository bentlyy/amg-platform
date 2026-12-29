import { randomUUID } from 'node:crypto';
import { probeIntegration } from './probe.mjs';
import { integrationKey } from '../integrations.mjs';
import { acquireCollectorLock, finishCollectorRun, getCollectorSchedule, markCollectorGap, recordCollectorJob, releaseCollectorLock, setCollectorSchedule, startCollectorRun } from '../db/store.mjs';

const DEFAULTS = {
  intervalMs: 60000, concurrency: 4, baseBackoffMs: 30000, maxBackoffMs: 600000,
  jitterRatio: 0.2, lockTtlMs: 90000, dedupeMs: 4000,
};

export function backoffDelay({ failures = 0, base = DEFAULTS.baseBackoffMs, max = DEFAULTS.maxBackoffMs, jitterRatio = DEFAULTS.jitterRatio, rand = Math.random } = {}) {
  const exponent = Math.max(0, failures - 1);
  const raw = Math.min(max, base * (2 ** exponent));
  const jitter = raw * ((rand() * 2 - 1) * jitterRatio);
  return Math.max(1000, Math.round(raw + jitter));
}

export function successDelay({ intervalMs = DEFAULTS.intervalMs, jitterRatio = DEFAULTS.jitterRatio, rand = Math.random } = {}) {
  const jitter = intervalMs * ((rand() * 2 - 1) * jitterRatio);
  return Math.max(1000, Math.round(intervalMs + jitter));
}

export function createCollectorRunner({
  db, integrations, secret, secretFor, fetcher = fetch, onResult,
  intervalMs = DEFAULTS.intervalMs, concurrency = DEFAULTS.concurrency,
  baseBackoffMs = DEFAULTS.baseBackoffMs, maxBackoffMs = DEFAULTS.maxBackoffMs,
  jitterRatio = DEFAULTS.jitterRatio, lockTtlMs = DEFAULTS.lockTtlMs,
  owner = 'cc', now = () => Date.now(), rand = Math.random, onEvent,
}) {
  const getList = () => (typeof integrations === 'function' ? integrations() : integrations);
  const iso = ms => new Date(ms).toISOString();
  let timer = null, running = false, stopped = false;

  function markGaps() {
    const at = iso(now());
    try { markCollectorGap(db, { integration_key: '*', owner, at, reason: 'restart' }); } catch {}
  }

  async function runOne(integration, runId = randomUUID(), kind = 'scheduled') {
    const key = integrationKey(integration);
    const correlationId = randomUUID();
    const startedAt = now();
    const startedAtIso = iso(startedAt);
    let resultState = null;

    const finish = outcome => {
      try {
        recordCollectorJob(db, {
          id: correlationId, run_id: runId, integration_key: key, slug: integration.slug,
          kind, status: outcome.status, state: outcome.state ?? resultState ?? null,
          reason: outcome.reason ?? null, started_at: startedAtIso, finished_at: iso(now()),
          duration_ms: now() - startedAt, correlation_id: correlationId, error: outcome.error ?? null,
        });
      } catch {}
      onEvent?.({ type: 'job', runId, correlationId, slug: integration.slug, ...outcome });
      return outcome;
    };

    if (integration.enabled === false || !integration.origin) return finish({ status: 'skipped', reason: 'not_configured', state: 'not_configured' });

    const schedule = getCollectorSchedule(db, key);
    if (schedule?.next_at && now() < Date.parse(schedule.next_at)) return finish({ status: 'skipped', reason: 'backoff', state: schedule.last_status || null });

    const lockId = randomUUID();
    const acquired = acquireCollectorLock(db, {
      integration_key: key, owner, run_id: lockId,
      acquired_at: startedAtIso, expires_at: iso(now() + lockTtlMs),
    });
    if (!acquired) return finish({ status: 'skipped', reason: 'locked', state: schedule?.last_status || null });

    try {
      const result = await probeIntegration(integration, typeof secretFor === 'function' ? secretFor(integration) : secret, fetcher);
      resultState = result.state;
      await onResult?.(integration, result, { runId, correlationId, kind, checkedAt: result.checkedAt });
      const success = result.state !== 'down' && !result.summaryError;
      const failures = success ? 0 : Number(schedule?.failures || 0) + 1;
      const delay = success
        ? successDelay({ intervalMs, jitterRatio, rand })
        : backoffDelay({ failures, base: baseBackoffMs, max: maxBackoffMs, jitterRatio, rand });
      setCollectorSchedule(db, {
        integration_key: key, failures, next_at: iso(now() + delay), last_run_id: runId,
        last_status: success ? 'ok' : 'failed', last_error: success ? null : (result.summaryError || result.state),
        updated_at: iso(now()),
      });
      return finish({ status: success ? 'ok' : 'failed', state: result.state, error: success ? null : (result.summaryError || result.state) });
    } catch (err) {
      const failures = Number(schedule?.failures || 0) + 1;
      const delay = backoffDelay({ failures, base: baseBackoffMs, max: maxBackoffMs, jitterRatio, rand });
      setCollectorSchedule(db, {
        integration_key: key, failures, next_at: iso(now() + delay), last_run_id: runId,
        last_status: 'failed', last_error: String(err?.message || err), updated_at: iso(now()),
      });
      resultState = 'down';
      return finish({ status: 'failed', state: 'down', error: String(err?.message || err) });
    } finally {
      try { releaseCollectorLock(db, { integration_key: key, owner, run_id: lockId }); } catch {}
    }
  }

  async function runTick(kind = 'scheduled', onlySlug = null) {
    if (running) return { status: 'skipped', reason: 'busy' };
    running = true;
    try {
    const runId = randomUUID();
    const started = now();
    startCollectorRun(db, { id: runId, kind, owner, started_at: iso(started) });
    const counts = { runId, total: 0, ok: 0, failed: 0, skipped: 0 };
    const queue = getList().filter(i => !onlySlug || i.slug === onlySlug);
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length && !stopped) {
        const integration = queue[cursor++];
        const outcome = await runOne(integration, runId, kind);
        counts.total++;
        counts[outcome.status] = (counts[outcome.status] || 0) + 1;
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
    finishCollectorRun(db, { id: runId, finished_at: iso(now()), total: counts.total, ok: counts.ok, failed: counts.failed, skipped: counts.skipped, duration_ms: now() - started });
    onEvent?.({ type: 'run', ...counts, durationMs: now() - started });
    return counts;
    } finally { running = false; }
  }

  return {
    start() {
      if (timer || stopped) return;
      markGaps();
      void runTick('scheduled').catch(err=>console.error('Collector tick failed:',err.message));
      timer = setInterval(() => void runTick('scheduled').catch(err=>console.error('Collector tick failed:',err.message)), intervalMs);
      timer.unref?.();
    },
    stop() { stopped = true; if (timer) { clearInterval(timer); timer = null; } },
    tick: () => runTick('scheduled'),
    runOne: (slugOrIntegration, kind = 'manual') => {
      const integration = typeof slugOrIntegration === 'string'
        ? getList().find(i => i.slug === slugOrIntegration)
        : slugOrIntegration;
      if (!integration) return Promise.resolve({ status: 'skipped', reason: 'not_configured' });
      return runOne(integration, randomUUID(), kind);
    },
    isRunning: () => running,
  };
}

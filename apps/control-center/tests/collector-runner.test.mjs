import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { backoffDelay, successDelay, createCollectorRunner } from '../src/collector/runner.mjs';
import { createControlCenterStore } from '../src/collector/store.mjs';
import { openControlCenterDb, startCollectorRun, finishCollectorRun, markCollectorGap, listCollectorGaps, getCollectorSchedule } from '../src/db/store.mjs';

const secret = 'x'.repeat(40);
const integration = (slug, origin = `https://${slug}.test`) => ({ slug, origin, installationId: `${slug}-default`, environment: 'production', adapterKind: 'generic' });

function fakeFetcher({ delay = 0, down = false } = {}) {
  return async url => {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const slug = new URL(url).hostname.split('.')[0];
    const status = down ? 500 : 200;
    let body = { status: 'ok' };
    if (url.includes('/v2/summary')) {
      body = {
        version: 2, product: slug, status: 'ok', generatedAt: '2026-12-17T00:00:00.000Z',
        capabilities: [], sections: [],
        metrics: [
          { key: 'total', value: 3, unit: 'count', period: 'all_time', label: 'Total', coverage: 'measured' },
          { key: 'active', value: null, unit: 'count', period: 'current', label: 'Activas', coverage: 'not_available' },
        ],
      };
    } else if (url.includes('/v2/organizations')) body = { items: [] };
    return { status, ok: status >= 200 && status < 300, json: async () => body };
  };
}

test('collector firma con secreto por instalacion y conserva fallback compartido', async () => {
  const db = openControlCenterDb(':memory:');
  const ownSecret = 'b'.repeat(40);
  const secrets = { 'secret-installation': ownSecret };
  let verified = 0;
  const fetcher = async url => {
    const u = new URL(url);
    const slug = u.hostname.split('.')[0];
    if (u.searchParams.has('sig')) {
      const expected = createHmac('sha256', secrets[slug] || secret)
        .update(`${slug}.${u.searchParams.get('ts')}.${u.searchParams.get('nonce')}.${u.pathname}`)
        .digest('base64url');
      assert.equal(u.searchParams.get('sig'), expected);
      verified++;
    }
    const body = u.pathname.endsWith('/health')
      ? { status: 'ok' }
      : u.pathname.endsWith('/summary')
        ? { version: 2, product: slug, status: 'ok', generatedAt: '2026-12-17T00:00:00.000Z', capabilities: [], metrics: [{ key: 'total', value: 1, unit: 'count', period: 'all_time', coverage: 'measured' }] }
        : { items: [] };
    return { status: 200, ok: true, json: async () => body };
  };
  const runner = createCollectorRunner({
    db, integrations: [integration('secret-installation')], secret,
    secretFor: i => secrets[i.slug] || secret, fetcher, rand: () => 0.5,
  });
  const [result] = await Promise.all([runner.runOne(integration('secret-installation'))]);
  assert.equal(result.status, 'ok');
  assert.equal(verified > 0, true);
});

test('backoff con jitter determinista crece, aplica techo y el éxito vuelve al intervalo', () => {
  const rand = () => 0.5;
  assert.equal(backoffDelay({ failures: 0, base: 10000, max: 60000, jitterRatio: 0.2, rand }), 10000);
  assert.equal(backoffDelay({ failures: 1, base: 10000, max: 60000, jitterRatio: 0.2, rand }), 10000);
  assert.equal(backoffDelay({ failures: 2, base: 10000, max: 60000, jitterRatio: 0.2, rand }), 20000);
  assert.equal(backoffDelay({ failures: 8, base: 10000, max: 60000, jitterRatio: 0.2, rand }), 60000);
  assert.equal(successDelay({ intervalMs: 5000, jitterRatio: 0.2, rand }), 5000);
});

test('collector limita concurrencia, registra corrida y evita solapamiento por lock', async () => {
  const db = openControlCenterDb(':memory:');
  const list = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].map(slug => integration(slug));
  let active = 0, maxActive = 0, completed = 0;
  const fetcher = async url => {
    active++; maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, 15));
    active--; completed++;
    const slug = new URL(url).hostname.split('.')[0];
    const body = url.includes('/v2/summary')
      ? { version: 2, product: slug, status: 'ok', metrics: [{ key: 'total', value: 1, unit: 'count', period: 'all_time' }] }
      : { status: 'ok' };
    return { status: 200, ok: true, json: async () => body };
  };
  const events = [];
  const runner = createCollectorRunner({ db, integrations: list, secret, fetcher, concurrency: 2, rand: () => 0.5, onEvent: e => events.push(e) });
  const result = await runner.tick();
  assert.equal(maxActive, 2);
  assert.equal(completed, list.length * 3);
  assert.equal(result.ok, list.length);
  assert.equal(events.some(e => e.type === 'run'), true);

  const one = integration('lock-test');
  const [first, second] = await Promise.all([runner.runOne(one, 'manual'), runner.runOne(one, 'manual')]);
  assert.equal(first.status, 'ok');
  assert.equal(second.status, 'skipped');
  assert.equal(second.reason, 'locked');
  db.close();
});

test('fallo aplica backoff: el siguiente job se omite hasta la ventana de reintento', async () => {
  const db = openControlCenterDb(':memory:');
  const one = integration('down-test');
  const runner = createCollectorRunner({ db, integrations: [one], secret, fetcher: fakeFetcher({ down: true }), rand: () => 0.5 });
  const first = await runner.runOne(one, 'manual');
  assert.equal(first.status, 'failed');
  const schedule = getCollectorSchedule(db, 'down-test::down-test-default');
  assert.equal(schedule?.failures, 1);
  assert.ok(Date.parse(schedule.next_at) > Date.now());
  const second = await runner.runOne(one, 'manual');
  assert.equal(second.status, 'skipped');
  assert.equal(second.reason, 'backoff');
  db.close();
});

test('brecha de medición se marca al reiniciar y se persiste', () => {
  const db = openControlCenterDb(':memory:');
  const at = Date.now();
  startCollectorRun(db, { id: 'run-1', kind: 'scheduled', owner: 'cc', started_at: new Date(at - 600000).toISOString() });
  finishCollectorRun(db, { id: 'run-1', finished_at: new Date(at - 590000).toISOString(), total: 1, ok: 1, failed: 0, skipped: 0, duration_ms: 10000 });
  const gap = markCollectorGap(db, { integration_key: '*', owner: 'cc', at: new Date(at).toISOString(), thresholdMs: 60000 });
  assert.ok(gap);
  assert.ok(gap.gapMs >= 590000);
  assert.equal(listCollectorGaps(db).length, 1);
  assert.equal(markCollectorGap(db, { integration_key: '*', owner: 'cc', at: new Date(at).toISOString(), thresholdMs: 60000 }), null);
  db.close();
});

test('store expone cobertura por métrica, null no medido y frescura', async () => {
  const store = createControlCenterStore({ dbPath: ':memory:', integrations: [integration('m1')], secret, fetcher: fakeFetcher(), intervalMs: 999999, staleAfterMs: 1000, dedupeMs: 0 });
  await store.collector.tick();
  const coverage = store.metricCoverage('m1');
  const active = coverage.find(c => c.key === 'active');
  const total = coverage.find(c => c.key === 'total');
  assert.equal(active?.measured, 0);
  assert.equal(active?.coverageRatio, 0);
  assert.equal(total?.measured, 1);
  assert.equal(store.getRuntime('m1').freshness, 'fresh');
  const stats = store.stats();
  assert.equal(stats.fresh, 1);
  assert.equal(stats.unmeasured, 0);
  assert.equal(stats.ok >= 1, true);
  store.close();
});

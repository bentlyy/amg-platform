import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { createControlCenterStore } from '../src/collector/store.mjs';
import { createCommandService, CommandError } from '../src/actions/commands.mjs';
import { acquireCommandLock, recordIncidentTransition, releaseCommandLock } from '../src/db/store.mjs';

const secret = '0123456789abcdef0123456789abcdef';
const actions = [
  { id: 'collector.refresh', capability: 'summary', label: 'Refrescar', risk: 'read', requiredRole: 'operator', confirmation: false, handler: 'local', targetScope: 'integration' },
  { id: 'incident.acknowledge', capability: 'summary', label: 'Confirmar', risk: 'write', requiredRole: 'admin', confirmation: true, handler: 'local', targetScope: 'integration' },
];
const integration = { slug: 'demo', productId: 'demo', installationId: 'demo-default', environment: 'production', enabled: true, adapterKind: 'generic', contractVersion: 2, capabilities: ['summary', 'actions'], origin: 'https://demo.test', metricsPath: '/api/control-center/v1/summary', v2BasePath: '/api/control-center/v2', actions };
const actor = { userId: 'user-1', organizationId: 'org-1', role: 'owner', platformAdmin: true, name: 'Operador' };

function fetcherFactory(calls = []) {
  return async (url) => {
    calls.push(String(url));
    if (String(url).includes('/health')) return new Response(JSON.stringify({ ok: true, status: 'ok' }), { status: 200, headers: { 'content-type': 'application/json' } });
    if (String(url).includes('/v2/summary')) return new Response(JSON.stringify({ version: 2, product: 'demo', status: 'ok', metrics: [{ key: 'users.total', value: 3, unit: 'count', period: 'all_time' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    if (String(url).includes('/v2/organizations')) return new Response(JSON.stringify({ version: 2, product: 'demo', items: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
    return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  };
}

function setup(env = {}) {
  const calls = [];
  const store = createControlCenterStore({ dbPath: ':memory:', integrations: [integration], secret, fetcher: fetcherFactory(calls), intervalMs: 999999 });
  const commands = createCommandService({ store, env, integrations: [integration] });
  return { store, commands, calls };
}

function stepUp({ userId = actor.userId, actionId, target = 'demo', mfaSecret = secret, expiresAt = Date.now() + 60000 } = {}) {
  const payload = Buffer.from([userId, String(expiresAt), actionId, target].join('|')).toString('base64url');
  return payload + '.' + createHmac('sha256', mfaSecret).update(payload).digest('hex');
}

test('command service ejecuta collector.refresh y respeta idempotencia por operador', async () => {
  const { store, commands, calls } = setup();
  try {
    const input = { actionId: 'collector.refresh', target: 'demo', body: { idempotencyKey: 'refresh-key-0001', reason: 'verificación' }, headers: {}, actor };
    const first = await commands.execute(input);
    const second = await commands.execute(input);
    assert.equal(first.status, 'ok');
    assert.equal(second.status, 'replayed');
    assert.equal(first.idempotencyKey, 'refresh-key-0001');
    assert.equal(calls.filter((u) => u.includes('/v2/summary')).length, 1);
    assert.equal(commands.listActions('demo').length, 2);
  } finally { store.close(); }
});

test('command service bloquea acciones no permitidas por capability o rol', async () => {
  const { store, commands } = setup();
  try {
    await assert.rejects(
      commands.execute({ actionId: 'incident.acknowledge', target: 'demo', body: { idempotencyKey: 'role-key-0001', confirm: 'CONFIRMAR incident.acknowledge demo' }, headers: {}, actor: { ...actor, role: 'member' } }),
      (err) => err instanceof CommandError && err.code === 'role-required',
    );
    await assert.rejects(
      commands.execute({ actionId: 'collector.refresh', target: 'demo', body: { idempotencyKey: 'admin-key-0001' }, headers: {}, actor: { ...actor, platformAdmin: false } }),
      (err) => err instanceof CommandError && err.code === 'admin-required',
    );
    await assert.rejects(
      commands.execute({ actionId: 'drop.table', target: 'demo', body: { idempotencyKey: 'unknown-key-001' }, headers: {}, actor }),
      (err) => err instanceof CommandError && err.code === 'unknown-action',
    );
  } finally { store.close(); }
});

test('command service exige confirmación y MFA externo para escritura en producción', async () => {
  const { store, commands } = setup({ NODE_ENV: 'production', CONTROL_CENTER_MFA_MODE: 'stepup', CONTROL_CENTER_MFA_SECRET: secret });
  try {
    recordIncidentTransition(store.db, { integration_key: 'demo::demo-default', at: new Date().toISOString(), state: 'down', message: 'sin health' });
    const base = { actionId: 'incident.acknowledge', target: 'demo', body: { idempotencyKey: 'ack-key-00001' }, actor };

    await assert.rejects(
      commands.execute({ ...base, headers: {} }),
      (err) => err instanceof CommandError && err.code === 'confirmation-required',
    );
    await assert.rejects(
      commands.execute({ ...base, body: { ...base.body, confirm: 'CONFIRMAR incident.acknowledge demo' }, headers: {} }),
      (err) => err instanceof CommandError && err.code === 'mfa-required',
    );

    const result = await commands.execute({
      ...base,
      body: { ...base.body, confirm: 'CONFIRMAR incident.acknowledge demo', reason: 'incidente verificado' },
      headers: { 'x-amg-stepup': stepUp({ actionId: 'incident.acknowledge' }) },
    });
    assert.equal(result.status, 'ok');
    assert.equal(result.data.incidentId, 1);
    const incident = store.incidents()[0];
    assert.equal(incident.acknowledged_by, actor.userId);
    assert.equal(incident.acknowledgement_note, 'incidente verificado');
  } finally { store.close(); }
});


test('command service despacha handler product firmado y audita resultado', async () => {
  const productIntegration = { slug: 'citas', installationId: 'citas-default', enabled: true, origin: 'https://citas.test', v2BasePath: '/api/control-center/v2', capabilities: ['summary', 'actions'], actions: [{ id: 'collector.health.check', capability: 'summary', label: 'Health remoto', risk: 'read', requiredRole: 'operator', confirmation: false, handler: 'product', targetScope: 'integration' }] };
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ actionId: 'collector.health.check', target: 'citas', status: 'ok', correlationId: 'corr-remote', idempotencyKey: 'idem-product-1', message: 'Producto OK', data: { state: 'up' }, completedAt: new Date().toISOString() }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const store = createControlCenterStore({ dbPath: ':memory:', integrations: [productIntegration], secret, fetcher: fetcherFactory(), intervalMs: 999999 });
  const commands = createCommandService({ store, env: { AMG_CONTROL_CENTER_METRICS_SECRET: secret }, integrations: [productIntegration], fetcher });
  const result = await commands.execute({
    actionId: 'collector.health.check', target: 'citas', headers: {}, actor,
    body: { reason: 'verificacion remota', idempotencyKey: 'idem-product-1' },
  });
  assert.equal(result.status, 'ok');
  assert.equal(result.data.state, 'up');
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /https:\/\/citas\.test\/api\/control-center\/v2\/actions\/collector.health.check\?/);
  assert.match(calls[0].url, /ts=/);
  assert.match(calls[0].url, /bodySha256=[a-f0-9]{64}/);
  assert.match(calls[0].url, /sig=/);
  const sent = JSON.parse(calls[0].options.body);
  const signedUrl = new URL(calls[0].url);
  const canonical = Object.fromEntries(Object.keys(sent).sort().map((key) => [key, sent[key]]));
  const bodySha256 = createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  assert.equal(signedUrl.searchParams.get('bodySha256'), bodySha256);
  const expectedSig = createHmac('sha256', secret)
    .update(`citas.${signedUrl.searchParams.get('ts')}.${signedUrl.searchParams.get('nonce')}.${bodySha256}.${signedUrl.pathname}`)
    .digest('base64url');
  assert.equal(signedUrl.searchParams.get('sig'), expectedSig);
  assert.equal(sent.actionId, 'collector.health.check');
  assert.equal(sent.target, 'citas');
  assert.equal(sent.idempotencyKey, 'idem-product-1');
  const audit = store.audits(10).find((row) => row.action === 'collector.health.check' && row.status === 'ok');
  assert.ok(audit);
  assert.equal(audit.detail.result.data.state, 'up');

  // replay: no segunda llamada remota
  const replay = await commands.execute({
    actionId: 'collector.health.check', target: 'citas', headers: {}, actor,
    body: { reason: 'verificacion remota', idempotencyKey: 'idem-product-1' },
  });
  assert.equal(replay.status, 'replayed');
  assert.equal(calls.length, 1);
  store.close();
});
test('command service rechaza ejecución concurrente de la misma acción', async () => {
  const { store, commands } = setup();
  const lockKey = 'collector.refresh:demo::demo-default';
  const owner = 'otra-ejecucion';
  const now = new Date().toISOString();
  try {
    assert.equal(acquireCommandLock(store.db, { lock_key: lockKey, owner, command_id: 'collector.refresh', acquired_at: now, expires_at: new Date(Date.now() + 60000).toISOString(), now }), true);
    await assert.rejects(
      commands.execute({ actionId: 'collector.refresh', target: 'demo', body: { idempotencyKey: 'lock-key-00001' }, headers: {}, actor }),
      (err) => err instanceof CommandError && err.code === 'in-progress',
    );
  } finally {
    releaseCommandLock(store.db, lockKey, owner);
    store.close();
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTRACT_VERSION,
  validateContract,
  parseSummaryV2,
  parseOrganizationsV2,
  parseUsageV2,
  parseSectionV2,
  parseHealthV2,
  parseRegistryV2,
  parseIntegrationManifest,
  metricMap,
  metricCatalog,
  capabilitySet,
  actionCatalog,
  parseCommandRequestV2,
  parseCommandResultV2,
} from '../src/index.mjs';

const generatedAt = '2026-12-16T20:00:00Z';

const summaryFixture = (product, overrides = {}) => ({
  version: 2,
  product,
  installationId: `${product}-default`,
  environment: 'production',
  generatedAt,
  status: 'ok',
  organizations: { provisioned: null, withData: 5, active30d: null, linked: 5, unlinked: 0 },
  metrics: [
    { key: 'appointments.total', value: 120, unit: 'count', period: 'all_time' },
    { key: 'appointments.created_30d', value: 30, unit: 'count', period: 'rolling_30d' },
  ],
  capabilities: ['summary', 'organizations'],
  ...overrides,
});

const manifestEntry = (slug, i) => ({
  productId: slug,
  slug,
  installationId: `${slug}-default`,
  environment: i === 12 ? 'demo' : 'production',
  enabled: true,
  adapterKind: i < 3 ? 'suite' : 'generic',
  contractVersion: 2,
  capabilities: ['summary', 'organizations'],
  name: `Sistema ${slug}`,
  category: 'AMG Suite',
  originRef: `env:PRODUCT_PROBE_ORIGINS.${slug}`,
  secretRef: `env:CC_${slug.toUpperCase()}_METRICS_SECRET`,
  healthPath: '/health',
  metricsPath: '/api/control-center/v1/summary',
  v2BasePath: '/api/control-center/v2',
  metrics: [{ key: 'records.total', value: 0, unit: 'count', period: 'all_time' }].map(({ value, ...m }) => m),
});

test('contrato v2: version compartida y summary del ejemplo de diseno es valido', () => {
  assert.equal(CONTRACT_VERSION, 2);
  const parsed = parseSummaryV2(summaryFixture('citas'));
  assert.ok(parsed);
  assert.equal(parsed.product, 'citas');
  assert.equal(metricMap(parsed)['appointments.created_30d'], 30);
  assert.equal(validateContract('summary', parsed).valid, true);
});

test('contrato v2: acepta las formas reales de suite, taller, agrobot y vitaria', () => {
  const suite = summaryFixture('inventario', {
    contractVersion: 2,
    organizations: { provisioned: null, withData: 2, active30d: null, linked: null, unlinked: null },
    metrics: [{ key: 'table.citas.count', label: 'citas', value: 7, unit: 'count', period: 'all_time' }],
    sections: ['overview', 'organizations', 'usage'],
  });
  const taller = summaryFixture('taller', {
    metrics: [{ key: 'repairs.open', value: 0, unit: 'count', period: 'current' }],
    capabilities: ['summary', 'organizations'],
  });
  const agrobot = summaryFixture('agrobot', {
    capabilities: ['summary'],
    organizations: { applicability: 'not_applicable', note: 'Sin multi-tenant por empresa' },
  });
  const vitaria = summaryFixture('vitaria', {
    organizations: { provisioned: 3, withData: null, active30d: null, linked: null, unlinked: null },
    metrics: [{ key: 'clinics.active', value: Number(2), unit: 'count', period: 'current' }],
  });
  for (const payload of [suite, taller, agrobot, vitaria]) assert.ok(parseSummaryV2(payload));
});

test('contrato v2: Health, organizations, usage y registry validan y rechazan shapes incorrectos', () => {
  assert.ok(parseHealthV2({ version: 2, product: 'citas', status: 'ok', generatedAt }));
  assert.equal(parseHealthV2({ version: 2, product: 'citas', status: 'down' }), null);

  const orgs = parseOrganizationsV2({ version: 2, product: 'citas', generatedAt, items: [{ localOrgId: 'org_1', coreOrgId: 'org_1', status: 'active', metrics: { records: 2 } }], limit: 50, offset: 0, nextCursor: null });
  assert.equal(orgs?.items[0].metrics?.records, 2);
  assert.equal(parseOrganizationsV2({ version: 2, product: 'citas', items: [{ coreOrgId: 'org_1' }] }), null);

  assert.ok(parseUsageV2({ version: 2, product: 'citas', window: 'last_90_days', coverage: 'partial_table_timestamps', series: [{ date: '2026-12-16', value: 3, unit: 'count' }] }));
  assert.equal(parseUsageV2({ version: 2, product: 'citas', coverage: 'none', series: [{ date: '16-12-2026', value: 3 }] }), null);

  const registry = parseRegistryV2({ generatedAt, products: [{ slug: 'citas', name: 'Citas', category: 'AMG Suite', catalogStatus: 'active', ssoStatus: 'active', contractVersionPreferred: 2, capabilities: ['summary', 'organizations'] }] });
  assert.equal(registry?.products[0].slug, 'citas');
  assert.equal(parseRegistryV2({ products: [{ slug: 'citas', name: 'Citas', category: 'AMG Suite', catalogStatus: 'active', ssoStatus: 'active', contractVersionPreferred: 1, capabilities: ['summary'] }] }), null);
});

test('contrato v2: sections/:sectionId valida bloques registrados sin HTML ni codigo', () => {
  const section = parseSectionV2({
    version: 2,
    product: 'citas',
    installationId: 'citas-default',
    generatedAt,
    sectionId: 'agenda',
    title: 'Agenda agregada',
    coverage: 'partial',
    blocks: [
      { id: 'citas-totales', kind: 'kpi', metricKey: 'appointments.total', value: 120, unit: 'count', period: 'all_time' },
      { id: 'tendencia', kind: 'trend', metricKey: 'appointments.created_30d', series: [{ date: '2026-12-16', value: 3, unit: 'count' }] },
      { id: 'estados', kind: 'table', columns: [{ key: 'status', label: 'Estado' }, { key: 'total', label: 'Total', unit: 'count' }], rows: [{ status: 'done', total: 90 }] },
      { id: 'salud', kind: 'health', status: 'ok' },
    ],
  });
  assert.ok(section);
  assert.equal(section.blocks[0].value, 120);
  assert.equal(validateContract('section', section).valid, true);
  assert.equal(parseSectionV2({ ...section, sectionId: '../sql' }), null);
  assert.equal(parseSectionV2({ ...section, blocks: [{ id: 'x', kind: 'kpi' }] }), null);
  assert.equal(parseSectionV2({ ...section, blocks: [{ id: 'x', kind: 'table', columns: [], rows: [] }] }), null);
});

test('contrato v2: null/no medido no se convierte en cero y metricas invalidas se rechazan', () => {
  const parsed = parseSummaryV2(summaryFixture('citas', {
    organizations: { provisioned: null, withData: null, active30d: null, linked: null, unlinked: null },
    metrics: [{ key: 'active30d', value: null, unit: 'count', period: 'rolling_30d', coverage: 'not_available' }],
  }));
  assert.ok(parsed);
  assert.equal(metricMap(parsed).active30d, null);
  assert.equal(parseSummaryV2(summaryFixture('citas', { metrics: [{ key: 'bad-key', value: Number.NaN, unit: 'count', period: 'all_time' }] })), null);
  assert.equal(parseSummaryV2({ ...summaryFixture('citas'), version: 1 }), null);
});

test('manifest: producto 13 se agrega solo por configuracion y se valida', () => {
  const slugs = ['vitaria', 'taller', 'agrobot', 'citas', 'espacios', 'solicitudes', 'inventario', 'cotizaciones', 'crm', 'activos', 'checklists', 'pagos', 'fixture13'];
  const manifest = { version: 1, integrations: slugs.map(manifestEntry) };
  const parsed = parseIntegrationManifest(manifest);
  assert.equal(parsed?.integrations.length, 13);
  assert.equal(parsed?.integrations[0].secretRef, 'env:CC_VITARIA_METRICS_SECRET');
  assert.equal(capabilitySet(parsed?.integrations[12]).has('summary'), true);
  assert.equal(metricCatalog(parsed?.integrations[12])[0].key, 'records.total');
  const duplicated = { version: 1, integrations: [...manifest.integrations, { ...manifestEntry('fixture13', 13) }] };
  assert.equal(parseIntegrationManifest(duplicated), null);
  assert.equal(parseIntegrationManifest({ version: 2, integrations: manifest.integrations }), null);
});

test('contrato v2: catalogo de acciones seguro y comandos con idempotencia', () => {
  const actions = [
    { id: 'collector.refresh', capability: 'summary', label: 'Refrescar', risk: 'read', requiredRole: 'operator', confirmation: false, handler: 'local', targetScope: 'integration' },
    { id: 'incident.acknowledge', capability: 'summary', label: 'Confirmar', risk: 'write', requiredRole: 'admin', confirmation: true, handler: 'local', targetScope: 'integration' },
  ];
  const integration = { ...manifestEntry('citas', 1), capabilities: ['summary', 'actions'], actions };
  const parsed = parseIntegrationManifest({ version: 1, integrations: [integration] });
  assert.ok(parsed);
  assert.equal(actionCatalog(parsed.integrations[0]).length, 2);

  const action = parseCommandRequestV2({ actionId: 'collector.refresh', target: 'citas', idempotencyKey: 'req-20261217-001', reason: 'verificacion' });
  assert.equal(action?.actionId, 'collector.refresh');
  assert.equal(parseCommandRequestV2({ actionId: '../sql', target: 'citas', idempotencyKey: 'req-20261217-001' }), null);
  assert.equal(parseCommandRequestV2({ actionId: 'collector.refresh', target: 'citas', idempotencyKey: 'x' }), null);

  const result = parseCommandResultV2({ actionId: 'collector.refresh', target: 'citas', status: 'ok', correlationId: 'corr-1', idempotencyKey: 'req-20261217-001', completedAt: generatedAt, data: { status: 'ok' } });
  assert.equal(result?.status, 'ok');
  assert.equal(parseCommandResultV2({ actionId: 'collector.refresh', target: 'citas', status: 'unknown', correlationId: 'corr-1', idempotencyKey: 'req-20261217-001', completedAt: generatedAt }), null);
});

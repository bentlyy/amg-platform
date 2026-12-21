import test from 'node:test';
import assert from 'node:assert/strict';
import { renderDashboard, renderSystem } from '../src/view.mjs';

function baseData() {
  return {
    mode: 'demo',
    generatedAt: '2026-01-01T00:00:00.000Z',
    operator: '<script>alert(1)</script>',
    metrics: { activeOrganizations: 1, totalOrganizations: 2, activeUsers: 2, totalUsers: 2, activeSessions: 1, totalSubscriptions: 0 },
    products: [{ slug: 'vitaria', name: 'Vitaria', category: 'Salud', catalogStatus: 'active', ssoStatus: 'active', activeSubscriptions: 1, runtime: { state: 'up', checkedAt: '2026-01-01T00:00:00Z', summary: { clinicsTotal: 3, clinicsActive: 2 }, version: 2 } }],
    organizations: [{name:'Cliente',slug:'cliente-test',kind:'customer',status:'active',members:2,created_at:'2026-01-01T00:00:00Z'}],
    users: [], subscriptions: [], payments: [], audit: [],
    integrations: [{ slug: 'vitaria', installation_id: 'vitaria-prod', environment: 'production', last_checked_at: '2026-01-01T00:00:00Z', last_status: 'up', last_latency_ms: 12, origin: 'https://vitaria.test', freshness: 'stale' }],
    collector: {
      dbPath: ':memory:', pollMs: 300000,
      stats: { lastRun: { id: 'run-12345678', kind: 'scheduled', started_at: '2026-01-01T00:00:00Z', finished_at: '2026-01-01T00:00:10Z', total: 1, ok: 1, failed: 0, skipped: 0, duration_ms: 10000 }, ok: 3, failed: 1, skipped: 2, fresh: 1, stale: 1, unmeasured: 0, avgDurationMs: 1200, nextRetryAt: '2026-01-01T00:01:00Z' },
      runs: [{ id: 'run-12345678', kind: 'scheduled', started_at: '2026-01-01T00:00:00Z', finished_at: '2026-01-01T00:00:10Z', total: 1, ok: 1, failed: 0, skipped: 0, duration_ms: 10000 }],
      gaps: [],
    }, listLimit: 100,
    organizationKinds: [{kind:'customer',total:1},{kind:'demo',total:1},{kind:'internal',total:2}],
    pagination: {organizations:{q:'',limit:25,offset:0,total:4,nextCursor:'25'},products:{q:'',limit:50,offset:0,total:1,nextCursor:null}},
  };
}

test('overview renders internal system links and no product-admin launch form', () => {
  const html = renderDashboard(baseData(), { section: 'overview', q: '', csrf: 'x', coreUrl: 'https://auth.amgdeveloper.cl' });
  assert.doesNotMatch(html, /method="post" action="\/launch\/vitaria"/);
  assert.match(html, /href="\/systems\/vitaria"/);
  assert.match(html, /Sistemas configurados/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
});

test('system detail renders Administrar actions and contract info', () => {
  const html = renderSystem({
    product: { slug: 'vitaria', name: 'Vitaria', runtime: { state: 'up', checkedAt: '2026-01-01T00:00:00Z', summary: { clinicsTotal: 3 }, version: 2 }, integration: { installationId: 'vitaria-prod', environment: 'production' } },
    states: [{ installation_id: 'vitaria-prod', environment: 'production', last_status: 'ok', last_checked_at: '2026-01-01T00:00:00Z', last_error: null }],
    actions: [{ id: 'collector.refresh', capability: 'summary', label: 'Refrescar recolección', risk: 'read', requiredRole: 'operator', confirmation: false, handler: 'local', targetScope: 'integration' }, { id: 'incident.acknowledge', capability: 'summary', label: 'Confirmar incidente local', risk: 'write', requiredRole: 'admin', confirmation: true, handler: 'local', targetScope: 'integration' }],
    idempotencyKey: 'idem-1234', actionState: { action: 'collector.refresh', status: 'ok', message: 'Recolección actualizada.' },
    operator: 'Op', generatedAt: '2026-01-01T00:00:00Z', mode: 'demo', csrf: 'csrf', coreUrl: 'https://auth.amgdeveloper.cl',
  });
  assert.match(html, /Administrar/);
  assert.match(html, /action="\/api\/control-center\/v2\/actions\/collector.refresh"/);
  assert.match(html, /action="\/api\/control-center\/v2\/actions\/incident.acknowledge"/);
  assert.match(html, /name="idempotencyKey" value="idem-1234-collector.refresh"/);
  assert.match(html, /CONFIRMAR incident.acknowledge vitaria/);
  assert.match(html, /Recolección actualizada/);
  assert.match(html, /sin historia clínica individual/);
  assert.match(html, /Contrato v2|contrato v2|v2 preferido/);
  assert.match(html, /clinicsTotal/);
  assert.doesNotMatch(html, /\/launch\/vitaria/);
});

test('ficha muestra secciones v2 con bloques y escapa contenido', () => {
  const html = renderSystem({
    product: { slug:'demo', name:'Demo', runtime: { state:'up', checkedAt:'2026-01-01T00:00:00Z', summary:{'users.total':3}, version:2, sections:[{version:2,product:'demo',sectionId:'overview',title:'Resumen de usuarios',description:'Sin PII.',coverage:'partial',blocks:[{kind:'kpi',id:'k1',metricKey:'users.total',label:'Usuarios',value:3,unit:'count',period:'all_time',coverage:'measured'},{kind:'table',id:'t1',columns:[{key:'label',label:'Etiqueta'}],rows:[{label:'<script>alert(1)</script>'}],coverage:'partial'}]}] } },
    states: [], operator:'Op', generatedAt:'2026-01-01T00:00:00Z', mode:'demo', csrf:'csrf', coreUrl:'https://auth.amgdeveloper.cl',
  });
  assert.match(html,/href="#section-overview"/);
  assert.match(html,/Resumen de usuarios/);
  assert.match(html,/Usuarios/);
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
});

test('all main sections render', () => {
  for (const section of ['overview', 'products', 'operations', 'organizations', 'users', 'subscriptions', 'payments', 'audit']) {
    const html = renderDashboard(baseData(), { section, q: '', csrf: 'x', coreUrl: 'https://auth.amgdeveloper.cl' });
    assert.match(html, /AMG Control Center/);
  }
});

test('clasificación demo/cliente y paginación/filtros del servidor se muestran en la UI', () => {
  const html = renderDashboard(baseData(), { section:'organizations', q:'cliente', cursor:'25', limit:25, csrf:'x', coreUrl:'https://auth.amgdeveloper.cl' });
  assert.match(html,/Clasificación/);
  assert.match(html,/name="limit"/);
  assert.match(html,/name="q"/);
  assert.match(html,/cursor=25/);
  assert.match(html,/Siguiente/);
  const overview = renderDashboard(baseData(), { section:'overview', q:'', csrf:'x', coreUrl:'https://auth.amgdeveloper.cl' });
  assert.match(overview,/Clasificación de organizaciones/);
  assert.match(overview,/Cliente/);
});

test('ficha de sistema muestra inventario y cobertura de métricas declaradas', () => {
  const html = renderSystem({
    product: { slug:'vitaria', name:'Vitaria', runtime: { state:'up', checkedAt:'2026-01-01T00:00:00Z', summary: { 'clinics.total':3, 'clinics.active':null }, version:2 }, integration: { installationId:'vitaria-prod', environment:'production', metrics:[{key:'clinics.total',unit:'count',period:'all_time',label:'Clínicas',coverage:'measured'},{key:'clinics.active',unit:'count',period:'current',label:'Activas',coverage:'measured'}] } },
    states: [], operator:'Op', generatedAt:'2026-01-01T00:00:00Z', mode:'demo', csrf:'csrf', coreUrl:'https://auth.amgdeveloper.cl',
  });
  assert.match(html,/Cobertura de métricas declaradas/);
  assert.match(html,/config\/integrations.json/);
  assert.match(html,/sin medición/);
  assert.doesNotMatch(html,/>null</);
});

test('operación muestra observabilidad del collector y frescura de integraciones', () => {
  const html = renderDashboard(baseData(), { section:'operations', q:'', csrf:'x', coreUrl:'https://auth.amgdeveloper.cl' });
  assert.match(html,/Observabilidad del collector/);
  assert.match(html,/Obsoleto/);
  assert.match(html,/Próximo reintento/);
  assert.match(html,/Backoff\+jitter/);
});

test('ficha muestra cobertura observada por métrica en ventana', () => {
  const html = renderSystem({
    product: { slug:'vitaria', name:'Vitaria', runtime: { state:'up', checkedAt:'2026-01-01T00:00:00Z', summary:{ total:3, active:null }, version:2 }, integration: { installationId:'vitaria-prod', environment:'production' } },
    states: [], coverage: [{ key:'active', samples:5, measured:2, coverageRatio:0.4, min_value:1, max_value:4, avg_value:2.5, value:null, period:'current', window_start:'2026-01-01T00:00:00Z', window_end:'2026-01-02T00:00:00Z' }],
    operator:'Op', generatedAt:'2026-01-01T00:00:00Z', mode:'demo', csrf:'csrf', coreUrl:'https://auth.amgdeveloper.cl',
  });
  assert.match(html,/Cobertura observada por métrica \(ventana\)/);
  assert.match(html,/40%/);
  assert.match(html,/sin medición/);
});


test('ficha muestra uso/actividad cuando el adapter expone usage', () => {
  const html = renderSystem({
    product: { slug:'vitaria', name:'Vitaria', runtime: { state:'up', checkedAt:'2026-01-01T00:00:00Z', summary:{ total:3 }, version:2, usage:{ coverage:'partial_table_timestamps', window:'last_90_days', generatedAt:'2026-01-02T00:00:00Z', series:[{date:'2026-12-16',value:2,unit:'count'}], note:'Serie parcial.' } }, integration: { installationId:'vitaria-prod', environment:'production' } },
    states: [], operator:'Op', generatedAt:'2026-01-01T00:00:00Z', mode:'demo', csrf:'csrf', coreUrl:'https://auth.amgdeveloper.cl',
  });
  assert.match(html,/Uso \/ actividad \(serie\)/);
  assert.match(html,/partial_table_timestamps/);
  assert.match(html,/2026-12-16/);
  assert.match(html,/Serie parcial/);
});
test('unmeasured metrics labeled and refresh keeps filter', () => {
  const data = baseData();
  data.products = [{ slug: 'vitaria', name: 'Vitaria', category: 'Salud', catalogStatus: 'active', ssoStatus: 'active', activeSubscriptions: 0, runtime: { state: 'not_measured', checkedAt: null, summary: { clinicsTotal: 3 } } }];
  const html = renderDashboard(data, { section: 'products', q: 'Vitaria', csrf: 'x', coreUrl: 'https://auth.amgdeveloper.cl' });
  assert.match(html, /Sin medición|Sin medicion|not_measured|Pendiente/);
  assert.match(html, /action="\/dashboard"/);
  assert.match(html, /name="q"/);
  assert.match(html, /value="Vitaria"/);
  assert.match(html, /href="\/dashboard\?section=products&amp;q=Vitaria"/);
});



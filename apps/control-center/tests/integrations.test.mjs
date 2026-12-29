import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadIntegrations, loadIntegrationManifest, resolveOrigin, resolveSecret, DEFAULT_MANIFEST_PATH } from '../src/integrations.mjs';
import { parseIntegrationManifest } from '../../../packages/control-center-contract/src/index.mjs';
import { renderDashboard } from '../src/view.mjs';

const base = () => ({
  productId: 'fixture13', slug: 'fixture13', installationId: 'fixture13-demo',
  environment: 'demo', enabled: true, adapterKind: 'generic', contractVersion: 2,
  capabilities: ['summary', 'organizations'], name: 'Sistema 13', category: 'Prueba',
  originRef: 'env:CC_FIXTURE13_URL', secretRef: 'env:CC_FIXTURE13_METRICS_SECRET', healthPath: '/health',
  metricsPath: '/api/control-center/v1/summary', v2BasePath: '/api/control-center/v2',
  metrics: [{key:'records.total',unit:'count',period:'all_time',label:'Registros'}],
});

function withManifest(integrations) {
  const dir = mkdtempSync(join(tmpdir(), 'amg-cc-manifest-'));
  const path = join(dir, 'integrations.json');
  writeFileSync(path, JSON.stringify({version:1, integrations}, null, 2), 'utf8');
  return {path, cleanup:()=>rmSync(dir,{recursive:true,force:true})};
}

test('manifest por defecto: 12 integraciones sin listas hardcodeadas en el loader', () => {
  const integrations = loadIntegrations({});
  assert.equal(integrations.length, 12);
  assert.equal(DEFAULT_MANIFEST_PATH.endsWith('config\\integrations.json') || DEFAULT_MANIFEST_PATH.endsWith('config/integrations.json'), true);
  assert.equal(integrations.find(i=>i.slug==='vitaria').capabilities.includes('usage'), false);
  assert.equal(integrations.find(i=>i.slug==='vitaria').actions.some(a=>a.id==='collector.health.check'), true);
  assert.equal(integrations.find(i=>i.slug==='agrobot').capabilities.includes('organizations'), false);
  assert.equal(parseIntegrationManifest({version:1,integrations:[]}), null);
});

test('producto #13 se incorpora solo por configuracion y aparece en la UI sin tocar router/vista', () => {
  const canonical = JSON.parse(readFileSync(DEFAULT_MANIFEST_PATH,'utf8'));
  const fixture = withManifest([...canonical.integrations, base()]);
  try {
    const env = {CONTROL_CENTER_INTEGRATIONS_FILE:fixture.path, CC_FIXTURE13_URL:'https://fixture13.amgdeveloper.cl/', CC_FIXTURE13_METRICS_SECRET:'secreto-de-prueba'};
    const integrations = loadIntegrations(env);
    assert.equal(integrations.length, 13);
    const thirteenth = integrations.find(i=>i.slug==='fixture13');
    assert.equal(thirteenth.installationId,'fixture13-demo');
    assert.equal(thirteenth.origin,'https://fixture13.amgdeveloper.cl');
    assert.equal(thirteenth.capabilities.length,2);
    assert.equal(thirteenth.secretRef,'env:CC_FIXTURE13_METRICS_SECRET');
    assert.equal(Object.hasOwn(thirteenth,'secret'),false);
    assert.equal(thirteenth.metrics[0].key,'records.total');
    assert.equal(loadIntegrationManifest({...env, AMG_CONTROL_CENTER_PRODUCTS:'fixture13'}).length,1);

    const html = renderDashboard({
      mode:'demo', generatedAt:new Date().toISOString(), operator:'Op', metrics:{},
      products:integrations.map(i=>({slug:i.slug,name:i.name,category:i.category,catalogStatus:'active',ssoStatus:'active',activeSubscriptions:0,runtime:{state:'not_measured'}})),
      organizations:[], users:[], subscriptions:[], payments:[], audit:[], integrations:[], listLimit:50,
    }, {section:'products',q:'',csrf:'x',coreUrl:'https://auth.amgdeveloper.cl'});
    assert.match(html,/href="\/systems\/fixture13"/);
    assert.match(html,/Sistema 13/);
  } finally { fixture.cleanup(); }
});

test('origen: solo refs confiables y URLs permitidas (sin SSRF por usuario)', () => {
  assert.equal(resolveOrigin(base(), {CC_FIXTURE13_URL:'https://fixture13.amgdeveloper.cl'}),'https://fixture13.amgdeveloper.cl');
  assert.equal(resolveOrigin(base(), {CC_FIXTURE13_URL:'https://user:pass@fixture13.amgdeveloper.cl'}),'');
  assert.equal(resolveOrigin({...base(),originRef:'env:PRODUCT_PROBE_ORIGINS.fixture13'},{PRODUCT_PROBE_ORIGINS:'fixture13=http://localhost:3099/'}),'http://localhost:3099');
  assert.equal(resolveOrigin({...base(),originRef:'env:PRODUCT_PROBE_ORIGINS.fixture13'},{PRODUCT_PROBE_ORIGINS:'fixture13=http://evil.example.com'}),'');
});

test('secreto: secretRef por instalacion y nunca se expone en el registro cargado', () => {
  const env = {CC_FIXTURE13_METRICS_SECRET:'secreto-de-prueba'};
  assert.equal(resolveSecret(base(), env), 'secreto-de-prueba');
  assert.equal(resolveSecret(base(), {}), '');
  assert.equal(resolveSecret({...base(), secretRef:'env:123-INVALIDO'}, env), '');
  assert.equal(resolveSecret({...base(), secretRef:'manifest:inline'}, env), '');
});

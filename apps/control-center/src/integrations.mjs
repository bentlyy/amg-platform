import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseIntegrationManifest } from '../../../packages/control-center-contract/src/index.mjs';

export const DEFAULT_MANIFEST_PATH = fileURLToPath(new URL('../../../config/integrations.json', import.meta.url));

function probeOrigins(env) {
  const out = Object.create(null);
  for (const entry of String(env.PRODUCT_PROBE_ORIGINS || '').split(',')) {
    const i = entry.indexOf('=');
    if (i > 0) out[entry.slice(0, i).trim()] = entry.slice(i + 1).trim();
  }
  return out;
}

export function resolveOrigin(entry, env = process.env) {
  const override = env['CC_'+entry.slug.toUpperCase().replace(/[^A-Z0-9]/g,'_')+'_URL'];
  if (override) return validOrigin(override, env);
  const ref = entry.originRef;
  if (!ref && entry.origin) return validOrigin(entry.origin, env);
  if (typeof ref !== 'string' || !ref.startsWith('env:')) return '';
  const key = ref.slice(4);
  if (key.startsWith('PRODUCT_PROBE_ORIGINS.')) return validOrigin(probeOrigins(env)[key.slice('PRODUCT_PROBE_ORIGINS.'.length)] || '', env);
  return validOrigin(String(env[key.replace(/[^A-Z0-9_]/g, '_')] || '').trim(), env);
}

function validOrigin(raw, env = {}) {
  try {
    const u = new URL(String(raw));
    if (u.username || u.password || u.pathname !== '/' || u.search || u.hash) return '';
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (['localhost', '127.0.0.1'].includes(u.hostname) || (env.CONTROL_CENTER_ALLOW_HOST_HTTP === '1' && u.hostname === 'host.docker.internal')))) return '';
    return u.origin;
  } catch { return ''; }
}

export function resolveSecret(entry, env = process.env) {
  const ref = entry.secretRef;
  if (typeof ref !== 'string' || !ref.startsWith('env:')) return '';
  const key = ref.slice(4).replace(/[^A-Z0-9_]/g, '_');
  if (!/^[A-Z][A-Z0-9_]*$/.test(key)) return '';
  return String(env[key] || '').trim();
}

export function loadIntegrationManifest(env = process.env) {
  const path = env.CONTROL_CENTER_INTEGRATIONS_FILE || DEFAULT_MANIFEST_PATH;
  let raw;
  try { raw = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/,'')); }
  catch (err) { throw new Error(`No se pudo leer el registro de integraciones (${path}): ${err.message}`); }
  const manifest = parseIntegrationManifest(raw);
  if (!manifest) throw new Error(`Registro de integraciones inválido (${path}). No se usan listas hardcodeadas.`);
  const allowed = String(env.AMG_CONTROL_CENTER_PRODUCTS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return allowed.length ? manifest.integrations.filter((i) => allowed.includes(i.slug)) : manifest.integrations;
}

export function loadIntegrations(env = process.env) {
  return loadIntegrationManifest(env).map((entry) => {
    const origin = resolveOrigin(entry, env);
    return {
      productId: entry.productId,
      slug: entry.slug,
      installationId: entry.installationId,
      environment: ['demo','staging','production','development'].includes(env.CONTROL_CENTER_ENVIRONMENT) ? env.CONTROL_CENTER_ENVIRONMENT : entry.environment,
      enabled: entry.enabled,
      adapterKind: entry.adapterKind,
      contractVersion: entry.contractVersion,
      capabilities: [...entry.capabilities],
      name: entry.name || entry.slug,
      category: entry.category || 'Sistema',
      metrics: Array.isArray(entry.metrics) ? entry.metrics.map((m) => ({ ...m })) : [],
      actions: Array.isArray(entry.actions) ? entry.actions.map((a) => ({ ...a })) : [],
      origin,
      originRef: entry.originRef || (entry.origin ? 'manifest:origin' : null),
      secretRef: entry.secretRef || null,
      healthPath: entry.healthPath || '/health',
      metricsPath: entry.metricsPath || '/api/control-center/v1/summary',
      v2BasePath: entry.v2BasePath || '/api/control-center/v2',
    };
  });
}

export function integrationKey(i) { return `${i.slug}::${i.installationId}`; }

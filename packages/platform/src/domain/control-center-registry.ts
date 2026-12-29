import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseIntegrationManifest, type IntegrationManifestEntry } from '../../../control-center-contract/src/index.mjs';

export const DEFAULT_CC_MANIFEST = fileURLToPath(new URL('../../../../config/integrations.json', import.meta.url));

const cache = new Map<string, {mtimeMs:number; entries:IntegrationManifestEntry[]}>();

/**
 * Registro confiable y versionado de integraciones. Core no repite nombres,
 * categorias ni capacidades en codigo: solo consume el manifiesto validado.
 */
export function controlCenterIntegrations(env: NodeJS.ProcessEnv = process.env): IntegrationManifestEntry[] {
  const path = env.CONTROL_CENTER_INTEGRATIONS_FILE || DEFAULT_CC_MANIFEST;
  try {
    const mtimeMs = statSync(path).mtimeMs;
    const hit = cache.get(path);
    if (hit && hit.mtimeMs === mtimeMs) return hit.entries;
    const raw: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/,''));
    const entries = parseIntegrationManifest(raw)?.integrations ?? [];
    cache.set(path, {mtimeMs, entries});
    return entries;
  } catch {
    cache.delete(path);
    return [];
  }
}

export function controlCenterSlugs(env: NodeJS.ProcessEnv = process.env): string[] {
  const configured = (env.AMG_CONTROL_CENTER_PRODUCTS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const fromManifest = controlCenterIntegrations(env).map((i) => i.slug);
  const source = configured.length ? configured : fromManifest;
  return [...new Set(source)];
}

import { findProductBySlug } from './products.js';
import { platformConfig } from '../config.js';
import { createRuntimeCache, emptyRuntime, type ProductRuntime } from './runtime-probe.js';
export type { ProductRuntime } from './runtime-probe.js';

function validOrigin(raw: string | undefined): string | undefined {
  if (!raw) return;
  try {
    const u = new URL(raw);
    if (u.username || u.password || u.pathname !== '/' || u.search || u.hash) return;
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost', '127.0.0.1', 'host.docker.internal'].includes(u.hostname))) return;
    return u.origin;
  } catch { return; }
}
function probeOrigins(): Record<string,string> {
  const origins: Record<string,string> = Object.create(null);
  for (const entry of (process.env.PRODUCT_PROBE_ORIGINS ?? '').split(',')) {
    const [key,value,...rest] = entry.trim().split('=');
    if (key && value && !rest.length) origins[key.trim()] = value.trim();
  }
  return origins;
}
export function productOrigin(slug: string): string | undefined {
  const product = findProductBySlug(slug);
  if (!product) return;
  return validOrigin(probeOrigins()[slug] ?? platformConfig.localApps[slug] ?? product.app_url);
}
const cache = createRuntimeCache();
export function getProductRuntimes(slugs: readonly string[]): Record<string,ProductRuntime> {
  const secret=process.env.AMG_CONTROL_CENTER_METRICS_SECRET || '';
  return Object.fromEntries(slugs.map(slug=>{
    const origin=productOrigin(slug);
    return [slug,origin?cache.get({slug,origin,secret}):emptyRuntime('not_configured')];
  }));
}

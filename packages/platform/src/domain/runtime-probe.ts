// Pure monitoring helpers. No database, credentials persistence or user-session cache.
import { createHmac, randomBytes } from 'node:crypto';

export type ProductRuntime = {
  state: 'up' | 'degraded' | 'down' | 'not_configured' | 'not_measured';
  checkedAt: string | null;
  latencyMs: number | null;
  summary: Record<string, number> | null;
  summaryError: 'unavailable' | 'not_configured' | null;
  refreshing: boolean;
};

type ProbeInput = {slug: string; origin: string; secret: string};
type Fetcher = typeof fetch;
const PATH = '/api/control-center/v1/summary';

export function emptyRuntime(state: 'not_configured' | 'not_measured'): ProductRuntime {
  return {state, checkedAt:null, latencyMs:null, summary:null, summaryError:null, refreshing:false};
}

function signedPath(slug: string, secret: string) {
  const ts = Math.floor(Date.now() / 1000).toString();
  const nonce = randomBytes(12).toString('base64url');
  const sig = createHmac('sha256', secret).update(`${slug}.${ts}.${nonce}.${PATH}`).digest('base64url');
  return `${PATH}?ts=${ts}&nonce=${nonce}&sig=${sig}`;
}
async function readEndpoint(url: string, fetcher: Fetcher) {
  const start = Date.now();
  try {
    const r = await fetcher(url,{headers:{accept:'application/json','cache-control':'no-cache'},signal:AbortSignal.timeout(4000),redirect:'error'});
    const body: unknown = await r.json().catch(()=>null);
    const value = body && typeof body==='object' && !Array.isArray(body) ? body as Record<string,unknown> : null;
    return {status:r.status, ok:r.ok, body:value, latency:Date.now()-start};
  } catch { return {status:0,ok:false,body:null,latency:Date.now()-start}; }
}
function healthy(body: Record<string,unknown> | null): boolean {
  if (!body || body.ok === false) return false;
  const status = typeof body.status === 'string' ? body.status.toLowerCase() : undefined;
  return status ? status === 'ok' : body.ok === true;
}
function validSummary(body: Record<string,unknown> | null, slug: string): Record<string,number> | null {
  if (!body || body.slug !== slug || !healthy(body) || !body.summary ||
      typeof body.summary !== 'object' || Array.isArray(body.summary)) return null;
  const entries = Object.entries(body.summary);
  if (!entries.length || entries.length > 30 || entries.some(([k,v])=>k.length>80 || typeof v!=='number' || !Number.isFinite(v) || v<0)) return null;
  return Object.fromEntries(entries) as Record<string,number>;
}
export async function probeProduct(input: ProbeInput, fetcher: Fetcher = fetch): Promise<ProductRuntime> {
  const configured = input.secret.length >= 32;
  // Health and summary are independent. Missing/denied metrics do not by themselves imply a service outage.
  const [health, detail] = await Promise.all([
    readEndpoint(input.origin+'/health',fetcher),
    configured ? readEndpoint(input.origin+signedPath(input.slug,input.secret),fetcher) : Promise.resolve(null),
  ]);
  const summary = detail?.ok ? validSummary(detail.body,input.slug) : null;
  const healthOk = health.ok && healthy(health.body);
  const summaryFailed = Boolean(detail && (detail.status === 0 || detail.status === 429 || detail.status >= 500 ||
    (detail.ok && !summary)));
  const state = healthOk ? (summaryFailed?'degraded':'up') :
    summary || (health.status > 0 && health.status < 500) ? 'degraded' : 'down';
  return {state,checkedAt:new Date().toISOString(),latencyMs:health.latency,summary,
    summaryError:configured?(summary?null:'unavailable'):'not_configured',refreshing:false};
}

/** Stale-while-revalidate with single-flight per product. Never waits on networks in a page request. */
export function createRuntimeCache(
  probe: (input: ProbeInput)=>Promise<ProductRuntime> = probeProduct,
  now: ()=>number = Date.now,
  ttl = 30_000,
) {
  const entries = new Map<string,{origin:string; result:ProductRuntime; expires:number; pending:boolean}>();
  return {
    get(input: ProbeInput): ProductRuntime {
      let entry = entries.get(input.slug);
      if (!entry || entry.origin !== input.origin) {
        entry = {origin:input.origin,result:emptyRuntime('not_measured'),expires:0,pending:false};
        entries.set(input.slug,entry);
      }
      const current = entry;
      if (!current.pending && now() >= current.expires) {
        current.pending = true;
        // Deferred to a microtask: no product request blocks rendering or SSO.
        void Promise.resolve().then(()=>probe(input)).then(result=>{
          current.result=result;
        }).catch(()=>{
          current.result={...emptyRuntime('not_measured'),state:'down',checkedAt:new Date().toISOString(),summaryError:'unavailable'};
        }).finally(()=>{
          current.expires=now()+ttl;
          current.pending=false;
        });
      }
      return {...current.result,refreshing:current.pending};
    }
  };
}

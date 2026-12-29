import { createHmac, randomBytes } from 'node:crypto';
import { parseSummaryV2, parseSectionV2, parseOrganizationsV2, parseUsageV2, metricMap } from '../../../../packages/control-center-contract/src/index.mjs';

const V1_PATH = '/api/control-center/v1/summary';
export function emptyRuntime(state='not_measured'){ return {state,checkedAt:null,latencyMs:null,summary:null,summaryError:null,refreshing:false,version:1}; }

function signedPath(slug, secret, path=V1_PATH) {
  const ts = Math.floor(Date.now() / 1000).toString();
  const nonce = randomBytes(12).toString('base64url');
  const sig = createHmac('sha256', secret).update(`${slug}.${ts}.${nonce}.${path}`).digest('base64url');
  return `${path}?ts=${ts}&nonce=${nonce}&sig=${sig}`;
}
async function readJson(url, fetcher, timeout=4000) {
  const start=Date.now();
  try {
    const r=await fetcher(url,{headers:{accept:'application/json','cache-control':'no-cache'},signal:AbortSignal.timeout(timeout),redirect:'error'});
    const body=await r.json().catch(()=>null);
    return {status:r.status,ok:r.ok,body: body && typeof body==='object' && !Array.isArray(body)?body:null,latencyMs:Date.now()-start};
  } catch { return {status:0,ok:false,body:null,latencyMs:Date.now()-start}; }
}
function healthy(body){ if(!body || body.ok===false) return false; const s=typeof body.status==='string'?body.status.toLowerCase():undefined; return s? (s==='ok'||s==='up') : body.ok===true; }
function validSummary(body, slug){ if(!body || body.slug!==slug || !healthy(body) || !body.summary || typeof body.summary!=='object' || Array.isArray(body.summary)) return null;
  const entries=Object.entries(body.summary); if(!entries.length||entries.length>40||entries.some(([k,v])=>k.length>80||typeof v!=='number'||!Number.isFinite(v)||v<0)) return null; return Object.fromEntries(entries); }
function normalizeV2(body, slug){
  const parsed = parseSummaryV2(body);
  if (!parsed || parsed.product !== slug || parsed.status === "down" || parsed.status === "degraded") return null;
  const metrics = metricMap(parsed);
  const summary = (Array.isArray(parsed.metrics) && parsed.metrics.length)
    ? (validSummary({slug,ok:true,status:'ok',summary:metrics},slug) || metrics)
    : metrics;
  return {
    version: 2,
    summary,
    organizationCounts: parsed.organizations || null,
    capabilities: parsed.capabilities || [],
    generatedAt: parsed.generatedAt || null,
    installationId: parsed.installationId || null,
    environment: parsed.environment || null,
    sections: parsed.sections || [],
    metricCatalog: Array.isArray(parsed.metrics) ? parsed.metrics : [],
  };
}

export async function probeIntegration(integration, secret, fetcher=fetch) {
  const origin = integration.origin;
  if (!origin) return {...emptyRuntime('not_configured'), summaryError:'not_configured', integration};
  const configured = typeof secret==='string' && secret.length>=32;
  const v2Base = integration.v2BasePath||'/api/control-center/v2';
  let health = null;
  if (configured) {
    health = await readJson(origin + signedPath(integration.slug, secret, `${v2Base}/health`), fetcher, 4000);
    if (!health.ok) health = null;
  }
  const readiness = await readJson(origin + (integration.healthPath||'/health'), fetcher, 4000);
  if (!health || readiness.status !== 404) health = readiness;
  let detail=null, v2=null, organizations=null, organizationPage=null, usage=null, sections=[];
  let mismatch=false;
  const missing = [];
  if (configured) {
    // prefer v2, fallback to v1
    const v2path = signedPath(integration.slug, secret, `${v2Base}/summary`);
    detail = await readJson(origin + v2path, fetcher, 5000);
    v2 = detail.ok ? normalizeV2(detail.body, integration.slug) : null;
    mismatch=Boolean(detail.ok && detail.body && ((detail.body.product && detail.body.product !== integration.slug) || (detail.body.environment && integration.environment && detail.body.environment !== integration.environment) || (detail.body.installationId && integration.installationId && detail.body.installationId !== integration.installationId)));
    if (mismatch) v2=null;
    if (v2) {
      const declared = Array.isArray(integration.capabilities) && integration.capabilities.length ? integration.capabilities
        : (Array.isArray(v2.capabilities) && v2.capabilities.length ? v2.capabilities : null);
      const caps = declared || ['organizations']; // compat: v2 sin capabilities declaradas intenta organizations
      if (caps.includes('organizations')) {
        const orgRes = await readJson(origin + signedPath(integration.slug, secret, `${v2Base}/organizations`) + '&limit=200', fetcher, 5000);
        const page=orgRes.ok ? parseOrganizationsV2(orgRes.body) : null;
        if (page && page.product===integration.slug) {
          organizations=page.items.slice(0,200).map(({localOrgId,coreOrgId,status,lastBusinessActivityAt,metrics,plan,note})=>({localOrgId,coreOrgId,status,lastBusinessActivityAt,metrics,plan,note}));
          organizationPage={total:page.total??null,nextCursor:page.nextCursor??null,shown:organizations.length,coverage:page.total===organizations.length && !page.nextCursor?'complete':'partial'};
        } else if (declared) missing.push('organizations');
      }
      if (caps.includes('usage')) {
        const usageRes = await readJson(origin + signedPath(integration.slug, secret, `${v2Base}/usage`), fetcher, 5000);
        const parsed=usageRes.ok ? parseUsageV2(usageRes.body) : null;
        if (parsed && parsed.product===integration.slug) usage = {coverage:parsed.coverage, window:parsed.window||null, series:parsed.series, generatedAt:parsed.generatedAt||null, note:parsed.note||null};
        else missing.push('usage');
      }
      if (caps.includes('sections')) {
        const declaredSections = Array.isArray(v2.sections) ? v2.sections.slice(0,8) : [];
        if (!declaredSections.length) missing.push("sections");
        for (const sectionId of declaredSections) {
          if (typeof sectionId !== 'string' || !/^[a-z][a-z0-9_-]{1,60}$/.test(sectionId)) continue;
          const sectionRes = await readJson(origin + signedPath(integration.slug, secret, `${v2Base}/sections/${sectionId}`), fetcher, 5000);
          const parsedSection = sectionRes.ok ? parseSectionV2(sectionRes.body) : null;
          if (parsedSection && parsedSection.product === integration.slug && parsedSection.sectionId === sectionId && Array.isArray(parsedSection.blocks)) sections.push(parsedSection);
          else missing.push('sections/'+sectionId);
        }
      }
    } else if (!mismatch) {
      const v1 = await readJson(origin + signedPath(integration.slug, secret, integration.metricsPath||V1_PATH), fetcher, 5000);
      detail = v1;
    }
  }

  if (v2 && usage) v2.usage = usage;

  const summary = mismatch ? null : (v2?.summary || (detail?.ok ? validSummary(detail.body, integration.slug) : null));
  const healthOk = health.ok && healthy(health.body);
  const summaryError = !configured ? 'not_configured' : mismatch ? 'integration_mismatch' : !summary ? 'unavailable' : missing.length ? 'incomplete:' + missing.join(',') : integration.contractVersion === 2 && !v2 ? 'legacy_v1' : null;
  const state = healthOk ? (summaryError?'degraded':'up') : (summary || (health.status>0 && health.status<500) ? 'degraded' : 'down');
  return {
    state,
    checkedAt: new Date().toISOString(),
    latencyMs: health.latencyMs,
    summary,
    summaryError,
    refreshing:false,
    version: v2?2:1,
    v2,
    organizations, organizationPage,
    usage: usage || v2?.usage || null,
    sections,
    integration,
  };
}

export function createCollector({integrations, secret, fetcher=fetch, onResult, intervalMs=60000}) {
  let timer=null; let running=false;
  async function tick(){
    if(running) return; running=true;
    try {
      const list = typeof integrations==='function'?integrations():integrations;
      for (const integration of list) {
        try { const result = await probeIntegration(integration, secret, fetcher); await onResult?.(integration, result); }
        catch (err) { await onResult?.(integration, { ...emptyRuntime('down'), checkedAt:new Date().toISOString(), summaryError:'unavailable', error:String(err), integration }); }
      }
    } finally { running=false; }
  }
  return { start(){ if(!timer){ tick(); timer=setInterval(tick, intervalMs); timer.unref?.(); } }, stop(){ if(timer){clearInterval(timer); timer=null;} }, tick };
}




import test from 'node:test';
import assert from 'node:assert/strict';
import { probeIntegration } from '../src/collector/probe.mjs';
import { createControlCenterStore } from '../src/collector/store.mjs';

const secret = '0123456789abcdef0123456789abcdef';

test('probeIntegration prefers v2 summary and falls back to v1', async () => {
  const calls = [];
  const fetcher = async (url) => {
    calls.push(String(url));
    if (url.includes('/health')) return new Response(JSON.stringify({ok:true,status:'ok'}), {status:200, headers:{'content-type':'application/json'}});
    if (url.includes('/v2/summary')) return new Response(JSON.stringify({version:2,product:'demo',capabilities:['summary','organizations','usage'],metrics:[{key:'users.total',value:3,unit:'count',period:'all_time'}],status:'ok'}), {status:200, headers:{'content-type':'application/json'}});
    if (url.includes('/v2/organizations')) return new Response(JSON.stringify({version:2,product:'demo',items:[{localOrgId:'org1',coreOrgId:'org_1',status:'active',metrics:{records:2}}]}), {status:200, headers:{'content-type':'application/json'}});
    if (url.includes('/v2/usage')) return new Response(JSON.stringify({version:2,product:'demo',coverage:'partial_table_timestamps',window:'last_90_days',series:[{date:'2026-12-16',value:2,unit:'count'}],generatedAt:'2026-12-17T00:00:00Z'}), {status:200, headers:{'content-type':'application/json'}});
    return new Response('{}', {status:404, headers:{'content-type':'application/json'}});
  };
  const res = await probeIntegration({slug:'demo',origin:'https://demo.test',v2BasePath:'/api/control-center/v2',capabilities:['summary','organizations','usage']}, secret, fetcher);
  assert.equal(res.state,'up');
  assert.equal(res.version,2);
  assert.equal(res.summary['users.total'],3);
  assert.equal(res.organizations[0].localOrgId,'org1');
  assert.equal(res.usage.coverage,'partial_table_timestamps');
  assert.equal(res.usage.series[0].value,2);
  assert(calls.some(u=>u.includes('/v2/summary')));
  assert(calls.some(u=>u.includes('/v2/health')));
  assert(calls.some(u=>u.includes('/v2/usage')));
});

test('probeIntegration validates and keeps v2 sections when capability is declared', async () => {
  const calls=[];
  const fetcher=async(url)=>{
    calls.push(String(url));
    if(String(url).includes('/health')) return new Response(JSON.stringify({ok:true,status:'ok'}),{status:200,headers:{'content-type':'application/json'}});
    if(String(url).includes('/v2/summary')) return new Response(JSON.stringify({version:2,product:'demo',status:'ok',capabilities:['summary','sections'],sections:['overview'],metrics:[{key:'users.total',value:3,unit:'count',period:'all_time'}]}),{status:200,headers:{'content-type':'application/json'}});
    if(String(url).includes('/v2/sections/overview')) return new Response(JSON.stringify({version:2,product:'demo',sectionId:'overview',title:'Resumen',coverage:'partial',blocks:[{kind:'kpi',id:'k1',metricKey:'users.total',label:'Usuarios',value:3,unit:'count',period:'all_time',coverage:'measured'}]}),{status:200,headers:{'content-type':'application/json'}});
    return new Response('{}',{status:404,headers:{'content-type':'application/json'}});
  };
  const res=await probeIntegration({slug:'demo',origin:'https://demo.test',v2BasePath:'/api/control-center/v2',capabilities:['summary','sections']},secret,fetcher);
  assert(calls.some(u=>u.includes('/v2/sections/overview')));
  assert.equal(res.sections[0].sectionId,'overview');
  assert.equal(res.sections[0].blocks[0].value,3);
});

test('probeIntegration falls back to v1 when v2 invalid', async () => {
  const fetcher = async (url) => {
    if (url.includes('/health')) return new Response(JSON.stringify({ok:true,status:'ok'}), {status:200, headers:{'content-type':'application/json'}});
    if (url.includes('/v2/summary')) return new Response(JSON.stringify({nope:true}), {status:200, headers:{'content-type':'application/json'}});
    if (url.includes('/v1/summary')) return new Response(JSON.stringify({status:'ok',slug:'demo',summary:{users:2}}), {status:200, headers:{'content-type':'application/json'}});
    return new Response('{}', {status:404, headers:{'content-type':'application/json'}});
  };
  const res = await probeIntegration({slug:'demo',origin:'https://demo.test'}, secret, fetcher);
  assert.equal(res.version,1);
  assert.equal(res.summary.users,2);
});

test('store persists snapshot and returns runtime', async () => {
  const fetcher = async (url) => {
    if (String(url).includes('/health')) return new Response(JSON.stringify({ok:true,status:'ok'}), {status:200, headers:{'content-type':'application/json'}});
    if (String(url).includes('/v2/summary')) return new Response(JSON.stringify({version:2,product:'demo',metrics:[{key:'x',value:1,unit:'count',period:'all_time'}],status:'ok'}), {status:200, headers:{'content-type':'application/json'}});
    if (String(url).includes('/v2/organizations')) return new Response(JSON.stringify({version:2,product:'demo',items:[]}), {status:200, headers:{'content-type':'application/json'}});
    return new Response('{}', {status:404});
  };
  const store = createControlCenterStore({dbPath:':memory:', integrations:[{slug:'demo',origin:'https://demo.test',installationId:'demo-default'}], secret, fetcher, intervalMs:999999});
  await store.collector.tick();
  const rt = store.getRuntime('demo');
  assert.equal(rt.state,'up');
  assert.equal(rt.summary.x,1);
  store.close();
});


test('wrong installation/environment cannot be mixed with the configured product', async () => {
  let fallback = false;
  const fetcher = async url => {
    if (url.includes('/v1/summary')) fallback = true;
    const body = url.includes('/v2/summary')
      ? {version:2,product:'demo',installationId:'demo-other',environment:'production',metrics:[{key:'total',value:9,unit:'count',period:'current'}],status:'ok'}
      : {status:'ok'};
    return new Response(JSON.stringify(body),{status:200});
  };
  const result=await probeIntegration({slug:'demo',origin:'https://demo.test',environment:'demo',installationId:'demo-default'},secret,fetcher);
  assert.equal(fallback,false);
  assert.equal(result.summary,null);
  assert.equal(result.summaryError,'integration_mismatch');
  assert.equal(result.state,'degraded');
});
test('snapshot retains the last valid measurement when the product is unavailable', async () => {
  let down=false;
  const fetcher=async url=>{
    const body=url.includes('/summary')?{version:2,product:'demo',status:'ok',metrics:[{key:'total',value:5,unit:'count',period:'current'}],capabilities:['summary']}:{status:'ok'};
    return new Response(JSON.stringify(down?{status:'down'}:body),{status:down?503:200});
  };
  const store=createControlCenterStore({dbPath:':memory:',integrations:[{slug:'demo',installationId:'demo-default',origin:'https://demo.test',capabilities:['summary']}],secret,fetcher});
  try {
    await store.collector.tick();
    down=true; store.db.prepare('UPDATE collector_schedule SET next_at=?').run('2000-01-01T00:00:00Z');
    await store.collector.tick();
    const runtime=store.getRuntime('demo');
    assert.equal(runtime.state,'down');
    assert.equal(runtime.summary.total,5);
    assert.equal(runtime.freshness,'stale');
    assert.ok(runtime.dataCheckedAt);
  } finally {store.close();}
});
